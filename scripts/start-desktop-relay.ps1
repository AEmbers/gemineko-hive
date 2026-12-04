<#
.SYNOPSIS
常驻启动《基米窝》桌面移动桥（默认 28016 端口）并维持到远程服务器的零暴露 SSH 反向隧道。
自动读取 ~/.gemini/antigravity/sidecar_data/gemineko-hive/ 下的 mobile-connect-config.json 与 relay-config.json，
并支持配置变更热重连；即使关闭桌面端 Antigravity GUI，手机端依然可通过局域网或中继访问与远程唤醒桌面。
#>

[CmdletBinding()]
param(
    [int]$Port = 28016,
    [string]$SshHostAlias = '',
    [switch]$LanBind = $true,
    [switch]$NoTunnel
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$SidecarDataDir = Join-Path $env:USERPROFILE '.gemini\antigravity\sidecar_data\gemineko-hive'
$ConnectConfigPath = Join-Path $SidecarDataDir 'mobile-connect-config.json'
$RelayConfigPath = Join-Path $SidecarDataDir 'relay-config.json'
$DefaultKeyPath = Join-Path $SidecarDataDir 'relay_mobile_ed25519'

function Read-JsonSafe {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return $null }
    try {
        return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json)
    } catch {
        return $null
    }
}

function Get-DesiredBridgeSettings {
    $cfg = Read-JsonSafe -Path $ConnectConfigPath
    $listenPort = $Port
    $bindLan = [bool]$LanBind
    $enabled = $true
    if ($null -ne $cfg) {
        if ($null -ne $cfg.bridgeEnabled) { $enabled = [bool]$cfg.bridgeEnabled }
        if ($null -ne $cfg.bridgePort -and [int]$cfg.bridgePort -ge 1 -and [int]$cfg.bridgePort -le 65535) {
            $listenPort = [int]$cfg.bridgePort
        }
        if ($null -ne $cfg.lanEnabled) { $bindLan = [bool]$cfg.lanEnabled }
    }
    return @{
        Enabled = $enabled
        Port    = $listenPort
        BindLan = $bindLan
    }
}

function Get-DesiredRelaySpec {
    param([int]$LocalPort)
    $cfg = Read-JsonSafe -Path $RelayConfigPath
    if ($null -ne $cfg) {
        $enabled = ($cfg.enabled -ne $false) -and (-not [string]::IsNullOrWhiteSpace([string]$cfg.host))
        $hostAddr = ([string]$cfg.host).Trim()
        $sshPort = if ($null -ne $cfg.port -and [int]$cfg.port -ge 1 -and [int]$cfg.port -le 65535) { [int]$cfg.port } else { 22 }
        $user = if (-not [string]::IsNullOrWhiteSpace([string]$cfg.username)) { ([string]$cfg.username).Trim() } else { 'ubuntu' }
        $remotePort = if ($null -ne $cfg.remotePort -and [int]$cfg.remotePort -ge 1 -and [int]$cfg.remotePort -le 65535) { [int]$cfg.remotePort } else { $LocalPort }
        $keyPath = if (-not [string]::IsNullOrWhiteSpace([string]$cfg.privateKeyPath)) { ([string]$cfg.privateKeyPath).Trim() } else { $DefaultKeyPath }
        $updatedAt = [string]($cfg.updatedAt)
        if ($enabled -and (Test-Path -LiteralPath $keyPath)) {
            $sig = "$hostAddr|$sshPort|$user|$remotePort|$LocalPort|$keyPath|$updatedAt"
            return @{
                Active     = $true
                Signature  = $sig
                Host       = $hostAddr
                Port       = $sshPort
                Username   = $user
                RemotePort = $remotePort
                LocalPort  = $LocalPort
                KeyPath    = $keyPath
                Target     = "$user@$hostAddr"
                AliasMode  = $false
            }
        }
        return @{ Active = $false; Signature = '' }
    }

    if (-not [string]::IsNullOrWhiteSpace($SshHostAlias)) {
        return @{
            Active     = $true
            Signature  = "alias|$SshHostAlias|$LocalPort"
            Host       = $SshHostAlias
            Port       = 22
            Username   = ''
            RemotePort = $LocalPort
            LocalPort  = $LocalPort
            KeyPath    = ''
            Target     = $SshHostAlias
            AliasMode  = $true
        }
    }

    return @{ Active = $false; Signature = '' }
}

function Start-SidecarBackground {
    param([int]$ListenPort, [bool]$BindLan)

    $listening = Get-NetTCPConnection -LocalPort $ListenPort -State Listen -ErrorAction SilentlyContinue
    if ($listening) {
        Write-Host "[gemineko-relay] 端口 $ListenPort 已有 Sidecar 在监听，直接复用。" -ForegroundColor Cyan
        return $null
    }

    $lanVal = if ($BindLan) { '1' } else { '0' }
    $psCmd = "`$env:PORT='$ListenPort'; `$env:GEMINEKO_MOBILE_LAN='$lanVal'; `$env:GEMINEKO_EXTERNAL_RELAY_MANAGED='1'; Set-Location '$($RepoRoot.Replace("'", "''"))'; while (`$true) { node sidecars/hive_board/main.mjs --port $ListenPort; if (`$LASTEXITCODE -ne 75) { break }; Start-Sleep -Milliseconds 300 }"
    $proc = Start-Process -FilePath 'pwsh' -ArgumentList @('-NoLogo', '-NoProfile', '-WindowStyle', 'Hidden', '-Command', $psCmd) -WindowStyle Hidden -PassThru
    Write-Host "[gemineko-relay] 已后台拉起桌面 Sidecar (PID=$($proc.Id), Port=$ListenPort, LAN=$BindLan)" -ForegroundColor Green
    return $proc
}

function Stop-ProcSafely {
    param($Proc)
    if ($null -ne $Proc -and -not $Proc.HasExited) {
        try { Stop-Process -Id $Proc.Id -Force -ErrorAction SilentlyContinue } catch {}
    }
}

$bridgeSettings = Get-DesiredBridgeSettings
$activePort = $bridgeSettings.Port
$sidecarProc = if ($bridgeSettings.Enabled) {
    Start-SidecarBackground -ListenPort $activePort -BindLan $bridgeSettings.BindLan
} else {
    $null
}

if ($NoTunnel) {
    Write-Host "[gemineko-relay] -NoTunnel 已指定，跳过公网 SSH 反向隧道。" -ForegroundColor Yellow
    exit 0
}

$sshProc = $null
$activeSig = ''
$backoffSec = 2
$sshStartedAt = Get-Date
$nextConnectAt = Get-Date

try {
    while ($true) {
        # 1. 若配置开关或端口变化，平滑重建本地 Sidecar
        $nextBridge = Get-DesiredBridgeSettings
        if (-not $nextBridge.Enabled) {
            Stop-ProcSafely $sshProc
            $sshProc = $null
            $activeSig = ''
            Stop-ProcSafely $sidecarProc
            $sidecarProc = $null
            Start-Sleep -Seconds 3
            continue
        }
        if ($nextBridge.Port -ne $activePort) {
            Stop-ProcSafely $sshProc
            $sshProc = $null
            $activeSig = ''
            Stop-ProcSafely $sidecarProc
            $sidecarProc = $null
            $activePort = $nextBridge.Port
            $sidecarProc = Start-SidecarBackground -ListenPort $activePort -BindLan $nextBridge.BindLan
        } elseif ($null -ne $sidecarProc -and $sidecarProc.HasExited) {
            $sidecarProc = Start-SidecarBackground -ListenPort $activePort -BindLan $nextBridge.BindLan
        }

        # 2. 检查期望的远程中继隧道配置
        $spec = Get-DesiredRelaySpec -LocalPort $activePort
        if (-not $spec.Active) {
            if ($null -ne $sshProc) {
                Write-Host "[gemineko-relay] 远程中继已停用，断开当前 SSH 隧道。" -ForegroundColor Yellow
                Stop-ProcSafely $sshProc
                $sshProc = $null
                $activeSig = ''
            }
            Start-Sleep -Seconds 2
            continue
        }

        if ($null -ne $sshProc -and $spec.Signature -ne $activeSig) {
            Write-Host "[gemineko-relay] 检测到 relay-config.json 变更，重启 SSH 隧道..." -ForegroundColor Cyan
            Stop-ProcSafely $sshProc
            $sshProc = $null
            $activeSig = ''
            $backoffSec = 2
            $nextConnectAt = Get-Date
        }

        if ($null -ne $sshProc -and $sshProc.HasExited) {
            $elapsed = ((Get-Date) - $sshStartedAt).TotalSeconds
            if ($elapsed -gt 60) {
                $backoffSec = 2
            } else {
                $backoffSec = [Math]::Min(30, $backoffSec * 2)
            }
            Write-Warning "[gemineko-relay] SSH 反向隧道断开（exit=$($sshProc.ExitCode)），${backoffSec}s 后自动重连..."
            $sshProc = $null
            $activeSig = ''
            $nextConnectAt = (Get-Date).AddSeconds($backoffSec)
        }

        if ($null -eq $sshProc -and (Get-Date) -ge $nextConnectAt) {
            $sshArgs = @(
                '-N',
                '-T',
                '-o', 'BatchMode=yes',
                '-o', 'ExitOnForwardFailure=yes',
                '-o', 'ServerAliveInterval=15',
                '-o', 'ServerAliveCountMax=3',
                '-o', 'TCPKeepAlive=yes',
                '-o', 'StrictHostKeyChecking=accept-new'
            )
            if (-not $spec.AliasMode) {
                $sshArgs += @('-i', $spec.KeyPath, '-p', "$($spec.Port)")
            }
            $sshArgs += @('-R', "127.0.0.1:$($spec.RemotePort):127.0.0.1:$($spec.LocalPort)", $spec.Target)
            Write-Host "[gemineko-relay] 正在建立 SSH 反向隧道 127.0.0.1:$($spec.LocalPort) -> $($spec.Target):127.0.0.1:$($spec.RemotePort) ..." -ForegroundColor Cyan
            $sshStartedAt = Get-Date
            $sshProc = Start-Process -FilePath 'ssh' -ArgumentList $sshArgs -WindowStyle Hidden -PassThru
            $activeSig = $spec.Signature
        }

        Start-Sleep -Seconds 2
    }
} finally {
    Stop-ProcSafely $sshProc
    Stop-ProcSafely $sidecarProc
}
