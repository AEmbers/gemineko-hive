<#
.SYNOPSIS
    构建 Gemineko Hive Bundle 并部署至 Google Antigravity 全局插件目录。
#>
param(
    [string]$TargetDir = $(Join-Path $env:USERPROFILE ".gemini\config\plugins\gemineko-hive")
)

$ErrorActionPreference = "Stop"
$SourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

Write-Host "[gemineko-hive] 正在构建单文件运行时 dist/gemineko-hive.js..."
Push-Location $SourceDir
try {
    node scripts/build-bundle.mjs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

Write-Host "[gemineko-hive] 正在部署至 $TargetDir ..."
New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null

$rootFiles = @("plugin.json", "mcp_config.json", "agy-market.json", "package.json", "LICENSE", "README.md", "CHANGELOG.md")
foreach ($file in $rootFiles) {
    $src = Join-Path $SourceDir $file
    if (Test-Path $src) {
        Copy-Item -Force $src (Join-Path $TargetDir $file)
    }
}

$copyDirs = @("assets", "bin", "dist", "docs", "rules", "scripts", "sidecars", "skills", "src", "themes", "widgets")
$copiedCount = 0
$lockedWarnings = @()
foreach ($dir in $copyDirs) {
    $srcSub = Join-Path $SourceDir $dir
    $dstSub = Join-Path $TargetDir $dir
    if (-not (Test-Path $srcSub)) { continue }
    New-Item -ItemType Directory -Force -Path $dstSub | Out-Null
    $expectedRelSet = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    Get-ChildItem -Path $srcSub -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($srcSub.Length).TrimStart('\', '/')
        if ($dir -eq "assets" -and $rel -match '^(?:triviews[\\/]|sprites[\\/]heroic[\\/]gif[\\/])') { return }
        [void]$expectedRelSet.Add($rel)
        $dstFile = Join-Path $dstSub $rel
        $dstParent = Split-Path -Parent $dstFile
        try {
            if (-not (Test-Path $dstParent)) {
                New-Item -ItemType Directory -Force -Path $dstParent | Out-Null
            }
            $needCopy = $true
            if (Test-Path $dstFile) {
                $dstItem = Get-Item -LiteralPath $dstFile -ErrorAction SilentlyContinue
                if ($dstItem -and $dstItem.Length -eq $_.Length -and $dstItem.LastWriteTimeUtc -eq $_.LastWriteTimeUtc) {
                    $needCopy = $false
                } elseif ($dstItem -and $dstItem.Length -eq $_.Length -and $_.Length -le 524288) {
                    $srcHash = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
                    $dstHash = (Get-FileHash -LiteralPath $dstFile -Algorithm SHA256).Hash
                    if ($srcHash -eq $dstHash) {
                        $needCopy = $false
                    }
                }
            }
            if ($needCopy) {
                Copy-Item -Force $_.FullName $dstFile
                $copiedCount++
            }
        } catch {
            $lockedWarnings += "$dir\$rel ($($_.Exception.Message))"
            Write-Warning "[gemineko-hive] 跳过被占用文件: $dir\$rel ($($_.Exception.Message))"
        }
    }
    if ($dir -in @("bin", "dist", "docs", "rules", "scripts", "skills", "src", "themes", "widgets")) {
        Get-ChildItem -Path $dstSub -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object {
            $dstRel = $_.FullName.Substring($dstSub.Length).TrimStart('\', '/')
            if ($dstRel -match '(?:^|[\\/])data[\\/]') { return }
            if (-not $expectedRelSet.Contains($dstRel)) {
                try {
                    Remove-Item -LiteralPath $_.FullName -Force -ErrorAction Stop
                } catch {
                    Write-Warning "[gemineko-hive] 清理失效文件失败: $dir\$dstRel ($($_.Exception.Message))"
                }
            }
        }
    }
    if ($dir -eq "assets") {
        $staleTriviews = Join-Path $dstSub "triviews"
        if (Test-Path $staleTriviews) {
            Remove-Item -Recurse -Force $staleTriviews
        }
    }
}

if ($lockedWarnings.Count -gt 0) {
    Write-Warning "[gemineko-hive] 有 $($lockedWarnings.Count) 个文件因被占用未能覆写，可能导致运行中的插件与源码不一致，建议关闭占用进程后重新运行本脚本。"
}
Write-Host "[gemineko-hive] 部署完成（本次更新 $copiedCount 个文件）！可执行 node `"$TargetDir\bin\gemineko-hive.mjs`" apply 为原生 Swarm 换肤。"

function Test-IsGeminekoSidecarProcess {
    param($Proc)
    if (-not $Proc -or -not $Proc.CommandLine) { return $false }
    $cmd = [string]$Proc.CommandLine
    return ($cmd -match '(?:sidecars[\\/])?hive_board[\\/]main\.mjs' -or ($cmd -match 'main\.mjs' -and $cmd -match '(?:gemineko-hive|sidecar_sdk)'))
}

# 后端核心模块清单：任意文件比当前 Sidecar 进程启动时间更新时自动平滑重启 Sidecar
$backendFiles = @(
    (Join-Path $TargetDir "sidecars\hive_board\main.mjs"),
    (Join-Path $TargetDir "src\sidecar\server.mjs"),
    (Join-Path $TargetDir "src\sidecar\desktop-clipboard-image.mjs"),
    (Join-Path $TargetDir "src\sidecar\desktop-live.mjs"),
    (Join-Path $TargetDir "src\sidecar\mobile-bridge.mjs"),
    (Join-Path $TargetDir "src\sidecar\mobile-commands.mjs"),
    (Join-Path $TargetDir "src\sidecar\plugin-marketplace.mjs"),
    (Join-Path $TargetDir "src\sidecar\proxy-fetch.mjs"),
    (Join-Path $TargetDir "src\sidecar\asset-pack-manager.mjs"),
    (Join-Path $TargetDir "src\sidecar\dev-hot-reload.mjs"),
    (Join-Path $TargetDir "src\sidecar\github-pulse.mjs"),
    (Join-Path $TargetDir "src\sidecar\self-updater.mjs"),
    (Join-Path $TargetDir "src\activity-tracker.mjs"),
    (Join-Path $TargetDir "src\native-patcher.mjs"),
    (Join-Path $TargetDir "src\host-asar-patcher.mjs"),
    (Join-Path $TargetDir "src\startup-asar-patcher.mjs"),
    (Join-Path $TargetDir "src\cdp\host-startup-runtime.mjs"),
    (Join-Path $TargetDir "src\cdp\cdp-port-discovery.mjs"),
    (Join-Path $TargetDir "src\cdp\host-injector.mjs"),
    (Join-Path $TargetDir "src\cdp\host-telemetry-deck-runtime.mjs"),
    (Join-Path $TargetDir "src\cdp\telemetry-holo\holo-optics-css.mjs"),
    (Join-Path $TargetDir "src\cdp\telemetry-holo\holo-renderers.mjs"),
    (Join-Path $TargetDir "src\meta\brand.mjs"),
    (Join-Path $TargetDir "src\mcp\lifecycle-tools.mjs"),
    (Join-Path $TargetDir "src\mcp\theme-studio-server.mjs"),
    (Join-Path $TargetDir "src\theme\host-theme-config.mjs"),
    (Join-Path $TargetDir "src\theme\theme-store.mjs"),
    (Join-Path $TargetDir "src\theme\widget-store.mjs"),
    (Join-Path $TargetDir "src\theme\quota-context-monitor.mjs"),
    (Join-Path $TargetDir "src\theme\theme-controls.mjs"),
    (Join-Path $TargetDir "src\theme\voice-catalog.mjs"),
    (Join-Path $TargetDir "src\theme\achievement-catalog.mjs"),
    (Join-Path $TargetDir "src\telemetry\model-pricing.mjs"),
    (Join-Path $TargetDir "src\telemetry\telemetry-aggregator.mjs"),
    (Join-Path $TargetDir "src\telemetry\ls-quota-poller.mjs"),
    (Join-Path $TargetDir "src\telemetry\ls-context-inspector.mjs")
)

$latestBackendWriteUtc = [DateTime]::MinValue
foreach ($bf in $backendFiles) {
    if (Test-Path $bf) {
        $wt = (Get-Item -LiteralPath $bf).LastWriteTimeUtc
        if ($wt -gt $latestBackendWriteUtc) { $latestBackendWriteUtc = $wt }
    }
}

# 若本机 Sidecar 正在运行：
# 1. 若仅前端脚本改动，调用 /api/dev/reload-host 触发 0 秒免重启热重载；
# 2. 若后端核心源码（server.mjs / widget-store.mjs 等）已更新，自动优雅重启旧 Sidecar 进程，
#    由 Antigravity sidecar.json (restart_policy=on-failure) 1 秒自动拉起全新新版 Sidecar，
#    并通过原生 ASAR 桥接器监听 runtime-endpoint.json 自动热重注入主窗口（全程免手动重启）。
$epFile = Join-Path $env:USERPROFILE ".gemini\antigravity\sidecar_data\gemineko-hive\runtime-endpoint.json"
if (Test-Path $epFile) {
    $needWaitNewSidecar = $false
    $oldPid = 0
    $oldOrigin = ""
    try {
        $ep = Get-Content $epFile -Raw | ConvertFrom-Json
        $oldPid = [int]($ep.pid)
        $oldOrigin = [string]($ep.origin)
        if ($ep.origin -and $ep.token) {
            $reloadBody = '{"restartSidecarIfStale":true}'
            $resp = Invoke-RestMethod -Method Post -Uri "$($ep.origin)/api/dev/reload-host" `
                -Headers @{ "X-Sidecar-Token" = $ep.token; "Content-Type" = "application/json" } `
                -Body $reloadBody -TimeoutSec 6 -ErrorAction Stop
            if ($resp.restartedSidecar) {
                Write-Host "[gemineko-hive] ♻️ 检测到后端引擎更新，旧 Sidecar (PID=$oldPid) 已优雅退出，正在等待宿主自动拉起新版 Sidecar..."
                $needWaitNewSidecar = $true
            } else {
                # 兼容尚未包含全量后端监控清单的历史旧 Sidecar：对比进程启动时间与刚部署的全部后端源码时间
                $proc = if ($oldPid -gt 0) { Get-CimInstance Win32_Process -Filter "ProcessId = $oldPid" -ErrorAction SilentlyContinue } else { $null }
                if (Test-IsGeminekoSidecarProcess $proc) {
                    $procStartUtc = $proc.CreationDate.ToUniversalTime()
                    if ($latestBackendWriteUtc -gt $procStartUtc.AddSeconds(1)) {
                        Write-Host "[gemineko-hive] ♻️ 检测到运行中的旧版 Sidecar (PID=$oldPid, 启动于 $($proc.CreationDate.ToString('HH:mm:ss'))) 落后于新版后端，正在平滑拉起新版 Sidecar..."
                        Stop-Process -Id $oldPid -Force -ErrorAction SilentlyContinue
                        $needWaitNewSidecar = $true
                    }
                }
                if (-not $needWaitNewSidecar) {
                    if ($resp.reloaded) {
                        Write-Host "[gemineko-hive] ♻️ 已自动触发主窗口 0 秒热重载（免重启 Antigravity，transport=$($resp.transport)）！"
                    } elseif ($resp.ok) {
                        Write-Host "[gemineko-hive] ♻️ 最新主窗口脚本已实时热编译就绪（$($resp.bytes) bytes）。"
                    }
                    Write-Host "[gemineko-hive] 🎬 本地实时启动动画预览页：$($ep.origin)/startup-preview"
                }
            }
        } else {
            Write-Warning "[gemineko-hive] runtime-endpoint.json 缺少有效的 origin 或 token，跳过热重载。"
        }
    } catch {
        Write-Warning "[gemineko-hive] 热重载接口请求失败（$($_.Exception.Message)），正在检查旧 Sidecar 进程状态并尝试自动拉起新版..."
        $proc = if ($oldPid -gt 0) { Get-CimInstance Win32_Process -Filter "ProcessId = $oldPid" -ErrorAction SilentlyContinue } else { $null }
        if (Test-IsGeminekoSidecarProcess $proc) {
            Write-Host "[gemineko-hive] ♻️ 检测到无响应或旧版 Sidecar 进程 (PID=$oldPid)，正在结束以触发宿主自动拉起新版..."
            try {
                Stop-Process -Id $oldPid -Force -ErrorAction Stop
                $needWaitNewSidecar = $true
            } catch {
                Write-Warning "[gemineko-hive] 结束旧 Sidecar (PID=$oldPid) 失败：$($_.Exception.Message)。请在插件列表中手动重启「Gemineko Hive」。"
            }
        } elseif ($oldPid -gt 0) {
            Write-Warning "[gemineko-hive] 名片记录的 Sidecar (PID=$oldPid) 当前未在运行，已跳过热重载；请确认 Antigravity 已开启并启用「Gemineko Hive」插件。"
        } else {
            Write-Warning "[gemineko-hive] 无法从 runtime-endpoint.json 解析有效 Sidecar PID，请稍后在插件列表重新开关一次「Gemineko Hive」。"
        }
    }

    if ($needWaitNewSidecar) {
        $newEp = $null
        for ($i = 0; $i -lt 24; $i++) {
            Start-Sleep -Milliseconds 350
            if (-not (Test-Path $epFile)) { continue }
            try {
                $cand = Get-Content $epFile -Raw | ConvertFrom-Json
                if ($cand.pid -and ([int]$cand.pid -ne $oldPid) -and $cand.origin) {
                    $health = Invoke-RestMethod -Method Get -Uri "$($cand.origin)/api/widgets/registry" -TimeoutSec 2 -ErrorAction Stop
                    if ($health.ok) {
                        $newEp = $cand
                        break
                    }
                }
            } catch {
                continue
            }
        }
        if ($newEp) {
            Write-Host "[gemineko-hive] ✅ 新版 Sidecar 已自动上线（PID=$($newEp.pid), origin=$($newEp.origin)），主窗口 ASAR 桥接器已同步热重注入！"
            Write-Host "[gemineko-hive] 🎬 本地实时启动动画预览页：$($newEp.origin)/startup-preview"
        } else {
            Write-Host "[gemineko-hive] ⚠️ 已结束旧 Sidecar (PID=$oldPid)，若 3 秒内宿主未自动拉起，请在插件列表重新开关一次「Gemineko Hive」。"
        }
    }
}
