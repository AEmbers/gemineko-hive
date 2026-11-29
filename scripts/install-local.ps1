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

$copyDirs = @("assets", "bin", "dist", "docs", "rules", "scripts", "sidecars", "skills", "src", "themes")
foreach ($dir in $copyDirs) {
    $srcSub = Join-Path $SourceDir $dir
    $dstSub = Join-Path $TargetDir $dir
    if (-not (Test-Path $srcSub)) { continue }
    New-Item -ItemType Directory -Force -Path $dstSub | Out-Null
    Get-ChildItem -Path $srcSub -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($srcSub.Length).TrimStart('\', '/')
        if ($dir -eq "assets" -and $rel -match '^triviews[\\/]') { return }
        $dstFile = Join-Path $dstSub $rel
        $dstParent = Split-Path -Parent $dstFile
        try {
            if (-not (Test-Path $dstParent)) {
                New-Item -ItemType Directory -Force -Path $dstParent | Out-Null
            }
            $needCopy = $true
            if (Test-Path $dstFile) {
                $dstItem = Get-Item -LiteralPath $dstFile -ErrorAction SilentlyContinue
                if ($dstItem -and $dstItem.Length -eq $_.Length -and $dstItem.LastWriteTimeUtc -ge $_.LastWriteTimeUtc) {
                    $needCopy = $false
                }
            }
            if ($needCopy) {
                Copy-Item -Force $_.FullName $dstFile
            }
        } catch {
            Write-Warning "[gemineko-hive] 跳过被占用文件: $rel ($($_.Exception.Message))"
        }
    }
    if ($dir -eq "assets") {
        $staleTriviews = Join-Path $dstSub "triviews"
        if (Test-Path $staleTriviews) {
            Remove-Item -Recurse -Force $staleTriviews
        }
    }
}

Write-Host "[gemineko-hive] 部署完成！可执行 node `"$TargetDir\bin\gemineko-hive.mjs`" apply 为原生 Swarm 换肤。"

# 若本机 Sidecar 正在运行且已支持热重载接口，自动触发主窗口 0 秒免重启热重载
$epFile = Join-Path $env:USERPROFILE ".gemini\antigravity\sidecar_data\gemineko-hive\runtime-endpoint.json"
if (Test-Path $epFile) {
    try {
        $ep = Get-Content $epFile -Raw | ConvertFrom-Json
        if ($ep.origin -and $ep.token) {
            $resp = Invoke-RestMethod -Method Post -Uri "$($ep.origin)/api/dev/reload-host" `
                -Headers @{ "X-Sidecar-Token" = $ep.token; "Content-Type" = "application/json" } `
                -Body "{}" -TimeoutSec 6 -ErrorAction Stop
            if ($resp.reloaded) {
                Write-Host "[gemineko-hive] ♻️ 已自动触发主窗口 0 秒热重载（免重启 Antigravity，transport=$($resp.transport)）！"
            } elseif ($resp.ok) {
                Write-Host "[gemineko-hive] ♻️ 最新主窗口脚本已实时热编译就绪（$($resp.bytes) bytes）。"
            }
            Write-Host "[gemineko-hive] 🎬 本地实时启动动画预览页：$($ep.origin)/startup-preview"
        }
    } catch {
        Write-Host "[gemineko-hive] 提示：当前运行中的旧版 Sidecar 尚未包含热重载接口，重启一次 Antigravity（或插件开关重开一次）后以后即可全程免重启热重载。"
    }
}
