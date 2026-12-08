# Install the verified MeanVC2 asset bundle next to Flamingo Desktop.
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'meanvc2-custom'
$uri = 'https://github.com/fox3000foxy/Flamingo/releases/download/v1.0.0/flamingo-meanvc2-assets-v2.zip'
$expected = '65628c94d36452ca211e64f372a458edd3868c872a92d22a1d4ac0d955438c53'
$archive = Join-Path $env:TEMP 'flamingo-meanvc2-assets-v2.zip'
Write-Host 'Downloading verified MeanVC2 assets...'
Invoke-WebRequest -Uri $uri -OutFile $archive
$actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw 'MeanVC2 archive SHA256 mismatch' }
Add-Type -AssemblyName System.IO.Compression
$zip = [System.IO.Compression.ZipFile]::OpenRead($archive)
$models = @('fbank','asr','gtm','dit','vocos') | ForEach-Object { "${_}.onnx" }
$voices = @('skye','harper','sebastien','axel','quinn','justus','solara') | ForEach-Object { "${_}_speaker.npy" }
$other = @('backend.py','stdio_server.py','onnx_stream.py','NOTICE','Apache-2.0.txt')
$allowed = @($models) + @($voices) + @($other)
try {
    $entries = @($zip.Entries)
    if ($entries.Count -ne $allowed.Count) { throw 'Unexpected MeanVC2 archive entry count' }
    foreach ($entry in $entries) {
        if ($entry.FullName -notin $allowed -or $entry.Length -gt 100MB) { throw "Unexpected MeanVC2 entry: $($entry.FullName)" }
    }
    New-Item -ItemType Directory -Force $root,(Join-Path $root 'checkpoints') | Out-Null
    foreach ($entry in $entries) {
        $directory = if ($entry.FullName -in $models) { Join-Path $root 'checkpoints' } else { $root }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $directory $entry.FullName), $true)
    }
} finally { $zip.Dispose() }
$venv = Join-Path $root '.venv'
if (-not (Test-Path (Join-Path $venv 'Scripts/python.exe'))) {
    & py -3 -m venv $venv
    if ($LASTEXITCODE -ne 0) { throw 'Python 3 is required; install it and rerun this script' }
}
$python = Join-Path $venv 'Scripts/python.exe'
& $python -m pip install --disable-pip-version-check 'numpy>=1.26,<3' 'scipy>=1.11,<2' 'onnxruntime>=1.19,<2'
if ($LASTEXITCODE -ne 0) { throw 'MeanVC2 Python dependencies failed' }
& $python -c 'import numpy, scipy, onnxruntime'
if ($LASTEXITCODE -ne 0) { throw 'MeanVC2 dependency check failed' }
Write-Host 'MeanVC2 is ready. Restart Flamingo Desktop.'
