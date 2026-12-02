$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $localNode = Join-Path $PSScriptRoot '.tools\node-v24.12.0-win-x64'
    if (Test-Path -LiteralPath (Join-Path $localNode 'node.exe')) { $env:PATH = "$localNode;$env:PATH" }
    if (!$env:JAVA_HOME -and (Test-Path -LiteralPath 'D:\New folder (6)\jbr\bin\java.exe')) { $env:JAVA_HOME = 'D:\New folder (6)\jbr' }
    if ($env:JAVA_HOME) { $env:PATH = "$env:JAVA_HOME\bin;$env:PATH" }
    $env:PATH = "$PSScriptRoot\node_modules\.bin;$env:PATH"
    $env:DEBUG = $null
    if (!(Get-Command java -ErrorAction SilentlyContinue)) { throw 'Java 21+ is required for Firebase emulators.' }
    & npm test
    if ($LASTEXITCODE -ne 0) { throw 'Backend checks failed; inspect the failed suite above.' }
} finally { Pop-Location }
