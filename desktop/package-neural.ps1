# Build a self-contained Windows MeanVC2 runtime for the portable artifact.
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'dist-portable/meanvc2-custom'
$python = Join-Path $root 'python/python.exe'
New-Item -ItemType Directory -Force $root | Out-Null
$models = Join-Path $env:RUNNER_TEMP 'flamingo-meanvc2-assets-v2.zip'
$modelsUrl = 'https://github.com/fox3000foxy/Flamingo/releases/download/v1.0.0/flamingo-meanvc2-assets-v2.zip'
Invoke-WebRequest -Uri $modelsUrl -OutFile $models
$expected = '65628c94d36452ca211e64f372a458edd3868c872a92d22a1d4ac0d955438c53'
if ((Get-FileHash $models -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'MeanVC2 archive SHA256 mismatch' }
Add-Type -AssemblyName System.IO.Compression
$zip = [IO.Compression.ZipFile]::OpenRead($models)
try {
    $onnx = @('fbank.onnx','asr.onnx','gtm.onnx','dit.onnx','vocos.onnx')
    $speakers = @('skye','harper','sebastien','axel','quinn','justus','solara') | ForEach-Object { "${_}_speaker.npy" }
    $other = @('backend.py','stdio_server.py','onnx_stream.py','NOTICE','Apache-2.0.txt')
    $allowed = @($onnx) + @($speakers) + @($other)
    if ($zip.Entries.Count -ne $allowed.Count) { throw 'Unexpected MeanVC2 archive entry count' }
    New-Item -ItemType Directory -Force (Join-Path $root 'checkpoints') | Out-Null
    foreach ($entry in $zip.Entries) {
        if ($entry.FullName -notin $allowed -or $entry.Length -gt 100MB) { throw "Unexpected archive entry: $($entry.FullName)" }
        $destination = if ($entry.FullName -in $onnx) { Join-Path $root 'checkpoints' } else { $root }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $destination $entry.FullName), $true)
    }
} finally { $zip.Dispose() }
# Python embeddable distribution is portable; no system Python required on the user's PC.
$pythonZip = Join-Path $env:RUNNER_TEMP 'python-3.11.9-embed-amd64.zip'
Invoke-WebRequest -Uri 'https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip' -OutFile $pythonZip
New-Item -ItemType Directory -Force (Split-Path $python) | Out-Null
Expand-Archive -LiteralPath $pythonZip -DestinationPath (Split-Path $python) -Force
$pth = Join-Path (Split-Path $python) 'python311._pth'
Add-Content -LiteralPath $pth -Value 'Lib/site-packages'
Add-Content -LiteralPath $pth -Value 'import site'
$packages = Join-Path (Split-Path $python) 'Lib/site-packages'
New-Item -ItemType Directory -Force $packages | Out-Null
# Install compatible binary wheels using runner Python, into the embedded runtime.
& py -3.11 -m pip install --disable-pip-version-check --only-binary=:all: --target $packages 'numpy>=1.26,<2' 'scipy>=1.11,<2' 'onnxruntime>=1.19,<2'
if ($LASTEXITCODE -ne 0) { throw 'MeanVC2 wheel installation failed' }
& $python -c 'import numpy, scipy, onnxruntime; print("MeanVC2 runtime OK")'
if ($LASTEXITCODE -ne 0) { throw 'Embedded MeanVC2 verification failed' }
Write-Host 'Self-contained MeanVC2 runtime packaged successfully'
