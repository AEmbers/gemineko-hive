<#
.SYNOPSIS
常驻启动《基米窝》桌面移动桥（28016 端口）并维持至腾讯云主机（tencent-main）的零暴露 SSH 反向隧道。
即使关闭桌面端 Antigravity GUI，手机端依然可通过 118.89.153.195 加密中继访问移动桥与远程唤醒桌面。
#>

[CmdletBinding()]
param(
    [int]$Port = 28016,
    [string]$SshHostAlias = 'tencent-main',
    [switch]$LanBind = $true,
    [switch]$NoTunnel
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Start-SidecarBackground {
    param([int]$ListenPort, [bool]$BindLan)

    $listening = Get-NetTCPConnection -LocalPort $ListenPort -State Listen -ErrorAction SilentlyContinue
    if ($listening) {
        Write-Host "[gemineko-relay] 端口 $ListenPort 已有 Sidecar 在监听，直接复用。" -ForegroundColor Cyan
        return $null
    }

    $envMap = @{}
    $envMap['PORT'] = "$ListenPort"
    $envMap['GEMINEKO_MOBILE_LAN'] = if ($BindLan) { '1' } else { '0' }

    $psCmd = "`$env:PORT='$ListenPort'; `$env:GEMINEKO_MOBILE_LAN='$($envMap['GEMINEKO_MOBILE_LAN'])'; Set-Location '$RepoRoot'; while (`$true) { node sidecars/hive_board/main.mjs --port $ListenPort; if (`$LASTEXITCODE -ne 75) { break }; Start-Sleep -Milliseconds 300 }"
    $proc = Start-Process -FilePath 'pwsh' -ArgumentList @('-NoLogo', '-NoProfile', '-WindowStyle', 'Hidden', '-Command', $psCmd) -PassThru
    Write-Host "[gemineko-relay] 已后台拉起桌面 Sidecar (PID=$($proc.Id), Port=$ListenPort, LAN=$BindLan)" -ForegroundColor Green
    return $proc
}

$sidecarProc = Start-SidecarBackground -ListenPort $Port -BindLan ([bool]$LanBind)

if ($NoTunnel) {
    Write-Host "[gemineko-relay] -NoTunnel 已指定，跳过公网 SSH 反向隧道。" -ForegroundColor Yellow
    exit 0
}

$backoffSec = 2
try {
    while ($true) {
        Write-Host "[gemineko-relay] 正在建立 SSH 反向隧道 127.0.0.1:$Port -> $SshHostAlias:127.0.0.1:$Port ..." -ForegroundColor Cyan
        $startedAt = Get-Date
        & ssh -N `
            -o ExitOnForwardFailure=yes `
            -o ServerAliveInterval=15 `
            -o ServerAliveCountMax=3 `
            -R "127.0.0.1:${Port}:127.0.0.1:${Port}" `
            $SshHostAlias
        $elapsed = ((Get-Date) - $startedAt).TotalSeconds
        if ($elapsed -gt 60) {
            $backoffSec = 2
        } else {
            $backoffSec = [Math]::Min(30, $backoffSec * 2)
        }
        Write-Warning "[gemineko-relay] SSH 反向隧道断开（exit=$LASTEXITCODE），${backoffSec}s 后自动重连..."
        Start-Sleep -Seconds $backoffSec
    }
} finally {
    if ($sidecarProc -and -not $sidecarProc.HasExited) {
        Write-Host "[gemineko-relay] 停止本次脚本拉起的后台 Sidecar (PID=$($sidecarProc.Id))..."
        Stop-Process -Id $sidecarProc.Id -Force -ErrorAction SilentlyContinue
    }
}
