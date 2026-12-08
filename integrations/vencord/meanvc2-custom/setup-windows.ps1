param(
    [Parameter(Mandatory=$true)][string]$ModelSource,
    [Parameter(Mandatory=$true)][string]$ProfileSource,
    [string]$Python = 'py'
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:APPDATA 'discord\flamingo\meanvc2-custom'
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
New-Item -ItemType Directory -Force -Path $root,(Join-Path $root 'checkpoints') | Out-Null
foreach ($file in @('backend.py','stdio_server.py','onnx_stream.py')) {
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $root -Force
}
foreach ($voice in @('skye','harper','sebastien','axel','quinn','justus','solara')) {
    Copy-Item -LiteralPath (Join-Path $ProfileSource ($voice + '_speaker.npy')) -Destination $root -Force
}
foreach ($model in @('fbank','asr','gtm','dit','vocos')) {
    Copy-Item -LiteralPath (Join-Path $ModelSource ('checkpoints\' + $model + '.onnx')) -Destination (Join-Path $root 'checkpoints') -Force
}
$venv = Join-Path $root '.venv'
if ($Python -eq 'py') { & py -3 -m venv $venv } else { & $Python -m venv $venv }
if ($LASTEXITCODE -ne 0) { throw 'Python venv creation failed' }
$exe = Join-Path $venv 'Scripts\python.exe'
& $exe -m pip install --disable-pip-version-check 'numpy>=1.26,<3' 'scipy>=1.11,<2' 'onnxruntime>=1.19,<2'
if ($LASTEXITCODE -ne 0) { throw 'Python dependencies installation failed' }
& $exe -c "import numpy, scipy, onnxruntime; print('MeanVC2 dependencies OK')"
if ($LASTEXITCODE -ne 0) { throw 'Python dependency verification failed' }
Write-Host "Installed MeanVC2 in $root"
Write-Host "Set FLAMINGO_MEANVC2_PYTHON=$exe before starting Discord."
