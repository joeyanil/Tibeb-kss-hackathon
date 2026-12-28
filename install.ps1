# Tibeb KSS one-line installer for Windows (PowerShell).
#   irm https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.ps1 | iex
$ErrorActionPreference = 'Stop'
$url = if ($env:TIBEB_GET_URL) { $env:TIBEB_GET_URL } else { 'https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/get.mjs' }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "`n  Node.js is not installed.`n  Install it with this one command:`n`n    winget install -e --id OpenJS.NodeJS.24`n`n  Then close PowerShell, open it again and run the Tibeb command.`n" -ForegroundColor Yellow
  return
}
node -e 'const [a,b]=process.versions.node.split(`.`).map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)'
if ($LASTEXITCODE -ne 0) {
  Write-Host "`n  Node.js 22.12 or newer is needed (you have $(node -v)).`n  Install it with this one command:`n`n    winget install -e --id OpenJS.NodeJS.24`n`n  Then close PowerShell, open it again and run the Tibeb command.`n" -ForegroundColor Yellow
  return
}
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) 'tibeb-get.mjs'
try { Invoke-WebRequest -Uri $url -OutFile $tmp -UseBasicParsing }
catch {
  Write-Host "`n  Could not download the installer from GitHub.`n  Check your connection. If the repository is still private, ask Joey for access.`n" -ForegroundColor Yellow
  return
}
node $tmp
