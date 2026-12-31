# Dibuja la caja con todas las pegatinas (mockup.html) con Microsoft Edge, en src\Export\Caja:
#   Maqueta_caja.png       maqueta 3D, delante y detrás
#   Plano_pegatinas.png    las 6 caras de frente, con el sitio de cada pegatina
# Usa las pegatinas de Pegatinas_base y Pegatinas_sueltas: si cambias alguna, vuelve a ejecutarlo.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$out = Join-Path (Split-Path (Split-Path $here -Parent) -Parent) 'Export\Caja'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$url = 'file:///' + ((Join-Path $here 'mockup.html') -replace '\\', '/')
# Las dos a la vez, al doble de resolución (4800 px de ancho)
$vistas = @(@{ v = '3d'; f = 'Maqueta_caja.png'; t = '2400,1300' }, @{ v = 'plano'; f = 'Plano_pegatinas.png'; t = '2400,1340' })
$inicio = Get-Date
$procs = foreach ($v in $vistas) {
  Start-Process -FilePath $edge -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new', '--hide-scrollbars', '--allow-file-access-from-files',
    "--user-data-dir=$(Join-Path $env:TEMP "mc_caja_edge_$($v.v)")", "--window-size=$($v.t)", '--force-device-scale-factor=2',
    '--virtual-time-budget=10000', '--run-all-compositor-stages-before-draw', "--screenshot=$(Join-Path $out $v.f)", "$url`?v=$($v.v)")
}
$procs | ForEach-Object { if (-not $_.WaitForExit(120000)) { try { $_.Kill() } catch {}; throw 'Edge no terminó.' } }
foreach ($v in $vistas) { $p = Join-Path $out $v.f; Write-Host "$($v.f): $(if ((Test-Path $p) -and (Get-Item $p).LastWriteTime -ge $inicio) { 'OK' } else { 'ERROR' })" }
