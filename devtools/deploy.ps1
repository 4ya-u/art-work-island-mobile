# 아일랜드 모바일 — GitHub Pages에 올리기
# 쓰는 법(이 폴더에서):  .\devtools\deploy.cmd            ← 그냥 올림
#                        .\devtools\deploy.cmd "바꾼 내용"  ← 커밋 설명을 붙여 올림
#   1) sw.js 앱 버전을 지금 시각으로 올림(폰이 새 파일을 받게)
#   2) 바뀐 파일을 모두 커밋(.gitignore에 든 CLAUDE.md · .claude · 비밀 파일은 빠짐)
#   3) GitHub로 올림 → 1~2분 뒤 사이트에 반영
# -NoPush: 커밋까지만(시험용)
param([string]$Message = '', [switch]$NoPush)
$ErrorActionPreference = 'Stop'
$Site = 'https://4ya-u.github.io/art-work-island-mobile/'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Invoke-Git {
  & git @args
  if ($LASTEXITCODE -ne 0) { throw ("git " + ($args -join ' ') + " 실패") }
}
function Stop-Deploy($msg) { Write-Host $msg -ForegroundColor Yellow; exit 1 }

if (-not (Test-Path (Join-Path $root '.git'))) { Stop-Deploy '이 폴더가 git 저장소가 아니에요.' }

$changed = @(git status --porcelain)
if ($changed.Count -gt 0) {
  # 1) 앱 버전 올리기
  $sw = Join-Path $root 'sw.js'
  $text = [IO.File]::ReadAllText($sw, $utf8)
  $ver = 'awi-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
  $new = [regex]::Replace($text, "const VERSION = '[^']*'", "const VERSION = '$ver'")
  if ($new -eq $text) { Stop-Deploy 'sw.js에서 VERSION 줄을 찾지 못했어요.' }
  [IO.File]::WriteAllText($sw, $new, $utf8)

  # 2) 커밋 — 올리면 안 되는 파일이 끼면 멈춤
  Invoke-Git add -A
  $bad = @(git diff --cached --name-only | Where-Object { $_ -match '(^|/)client_secret|(^|/)CLAUDE\.md$|^\.claude/|\.env$' })
  if ($bad.Count -gt 0) { git reset -q; Stop-Deploy ("올리면 안 되는 파일이 있어 멈췄어요: " + ($bad -join ', ')) }
  Write-Host '올릴 파일:' -ForegroundColor Cyan
  git diff --cached --name-status | ForEach-Object { Write-Host ('  ' + $_) }
  if (-not $Message) { $Message = '올림 ' + (Get-Date -Format 'yyyy-MM-dd HH:mm') }
  $tmp = [IO.Path]::GetTempFileName()
  [IO.File]::WriteAllText($tmp, $Message + "`n", $utf8)
  try { Invoke-Git commit -q -F $tmp } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
  Write-Host ('커밋함: ' + $Message + ' (앱 버전 ' + $ver + ')') -ForegroundColor Green
}

if ($NoPush) { Write-Host '-NoPush — 커밋까지만 했어요.'; exit 0 }

# 3) 올리기 — 웹에서 따로 올린 게 있으면 먼저 받아 합침
Invoke-Git fetch -q origin
$ahead = [int](git rev-list --count origin/main..HEAD)
$behind = [int](git rev-list --count HEAD..origin/main)
if ($ahead -eq 0 -and $behind -eq 0) { Write-Host '올릴 게 없어요 — 사이트와 같아요.'; exit 0 }
if ($behind -gt 0) {
  git pull -q --rebase origin main
  if ($LASTEXITCODE -ne 0) { git rebase --abort 2>$null; Stop-Deploy 'GitHub 쪽 변경과 겹쳐서 멈췄어요. 아무것도 올리지 않았어요.' }
}
Invoke-Git push -q origin main
Write-Host ('올렸어요. 1~2분 뒤 반영: ' + $Site) -ForegroundColor Green
Write-Host '폰에서는 앱을 완전히 닫았다가 다시 열면 새 버전을 받아요.'
