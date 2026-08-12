<#
.SYNOPSIS
  把 cadence-code 的 config 包套到目标项目。
.PARAMETER Target
  目标项目根目录（绝对路径）。默认当前目录。
.PARAMETER Force
  覆盖目标里已存在的 CLAUDE.md / README（默认不覆盖）。
.EXAMPLE
  .\install\install.ps1 -Target C:\code\my-app
#>
param(
  [string]$Target = (Get-Location).Path,
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$src = (Join-Path $PSScriptRoot '..\config') | Resolve-Path | Select-Object -ExpandProperty Path
if (-not (Test-Path $src)) { throw "找不到 config 源：$src" }
if (-not (Test-Path $Target)) { throw "目标目录不存在：$Target" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "需要 node 在 PATH 里（hooks 是 .mjs）" }

$claudeDir = Join-Path $Target '.claude'
$cadenceDir = Join-Path $Target '.cadence'
$agentsDir = Join-Path $cadenceDir 'agents'
New-Item -ItemType Directory -Force $claudeDir, $agentsDir | Out-Null

# 1. 方法论 base 提示词 -> 目标根
Copy-Item (Join-Path $src 'CLAUDE.md') (Join-Path $Target 'CLAUDE.md') -Force:$Force

# 2. commands / skills / hooks -> 目标 .claude/（重装时先清后拷，避免嵌套）
foreach ($d in 'commands', 'skills', 'hooks') {
  $td = Join-Path $claudeDir $d
  if (Test-Path $td) { Remove-Item $td -Recurse -Force }
  Copy-Item (Join-Path $src $d) $td -Recurse -Force
}

# 3. 名册 -> 目标 .cadence/
Copy-Item (Join-Path $src 'cadence\README.md') (Join-Path $cadenceDir 'README.md') -Force:$Force
Copy-Item (Join-Path $src 'cadence\agents\_template.md') (Join-Path $agentsDir '_template.md') -Force:$Force

# 4. settings.json：用 node 合并 hooks 进目标（JSON 合并比 PS 对象稳）
$tplPath = Join-Path $src 'settings.template.json'
$settingsPath = Join-Path $claudeDir 'settings.json'
$merger = Join-Path $PSScriptRoot 'merge-settings.mjs'
node $merger "$tplPath" "$settingsPath"
if ($LASTEXITCODE -ne 0) { throw "settings.json 合并失败（node）" }

Write-Host "cadence-code 已安装到 $Target" -ForegroundColor Green
Write-Host "  CLAUDE.md / .claude/{commands,skills,hooks,settings.json} / .cadence/agents"
Write-Host ""
Write-Host "下一步："
Write-Host "  1) 在目标 .gitignore 加："
Write-Host "       .claude/settings.local.json"
Write-Host "       .cadence/agents/*.md"
Write-Host "       !.cadence/agents/_template.md"
Write-Host "  2) 在目标项目根 CLAUDE.md 顶部加一句项目自己的业务/栈说明，下方是 cadence 方法论"
Write-Host "  3) 复制 .cadence/agents/_template.md 建第一个 agent（如 frontend）"
