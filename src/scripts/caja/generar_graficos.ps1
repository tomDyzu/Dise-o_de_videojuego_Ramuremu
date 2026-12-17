# Dibuja los fondos y los iconos de la caja (graficos.html) en PNG a 300 ppp, con Microsoft Edge.
# Uso: powershell -File generar_graficos.ps1      (salida: src\Export\Caja\Caja\graficos\*.png)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$out = Join-Path (Split-Path (Split-Path $here -Parent) -Parent) 'Export\Caja\Caja\graficos'
New-Item -ItemType Directory -Force $out | Out-Null
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_caja_edge'
$ppp = Join-Path (Split-Path (Split-Path (Split-Path $here -Parent) -Parent) -Parent) 'Reglas_MC\fuente'   # ppp_png.py
$ppc = 300 / 2.54
function Get-Px($cm) { [int][Math]::Round($cm * $ppc) }
# nombre = ancho, alto (cm)
$items = [ordered]@{
  jugadores = 4, 4; edad = 4, 4; duracion = 4, 4; aviso = 4, 4
  luchadores = 6, 6; arenas = 6, 6; modos = 6, 6
  fondo_tapa = 25.6, 25.6; fondo_base = 25.6, 25.6; fondo_lateral = 25.6, 8.1; fondo_papel = 25.6, 8.1; fondo_pegatinas = 16.6, 16.6
  fondo_tapa16 = 16.6, 16.6; fondo_oscuro6 = 6.6, 6.6; fondo_oscuro4 = 4.6, 4.6; fondo_papel6 = 6.6, 6.6; fondo_papel16x8 = 16.6, 8.6
}
foreach ($name in $items.Keys) {
  $w = Get-Px $items[$name][0]; $h = Get-Px $items[$name][1]
  $png = Join-Path $out "$name.png"
  if (Test-Path $png) { Remove-Item $png -Force -Confirm:$false }
  $url = 'file:///' + ((Join-Path $here 'graficos.html') -replace '\\', '/') + "?g=$name"
  $p = Start-Process -FilePath $edge -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=$profile",
    "--window-size=$w,$h", '--force-device-scale-factor=1', '--default-background-color=00000000', '--virtual-time-budget=5000',
    '--run-all-compositor-stages-before-draw', "--screenshot=$png", $url)
  if (-not $p.WaitForExit(180000)) {
    Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match 'mc_caja_edge' } | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -Confirm:$false -ErrorAction Stop } catch {} }
    Write-Host "${name}: ERROR (Edge no terminó)"; continue
  }
  # Edge guarda los PNG a 96 ppp: se escribe 300 ppp (11811 px/m) para que la imprenta lea el tamaño en cm correcto
  if (Test-Path $png) { python -I (Join-Path $ppp 'ppp_png.py') $png 11811 | Out-Null }
  Write-Host "${name}: $(if (Test-Path $png) { "OK ($w x $h px, 300 ppp)" } else { 'ERROR' })"
}
