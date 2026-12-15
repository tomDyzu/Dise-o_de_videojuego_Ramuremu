# Genera los mapas en PNG a tamaño real (casilla = 3 × 3 cm) a partir de maps.js, con Microsoft Edge.
# Uso: powershell -File generar_mapas.ps1      (salida: Reglas_MC\Mapas\*.png)
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$out = Join-Path (Split-Path $src -Parent) 'Mapas'
New-Item -ItemType Directory -Force $out | Out-Null
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_pdf_edge'
$names = @('Mapa_1_La_Plaza.png', 'Mapa_2_El_Metro.png', 'Mapa_3_El_Foso.png')
for ($i = 0; $i -lt $names.Count; $i++) {
  $png = Join-Path $out $names[$i]
  $url = 'file:///' + ((Join-Path $src 'mapa.html') -replace '\\', '/') + "?m=$i"
  Start-Process -FilePath $edge -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', "--user-data-dir=$profile",
    '--window-size=4040,4150', '--force-device-scale-factor=2', '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw', "--screenshot=$png", $url) -Wait -WindowStyle Hidden
  # Escribe la resolución en el PNG (600 px por casilla de 3 cm = 20000 px/m ≈ 508 ppp) para que se imprima a tamaño real
  python -I (Join-Path $src 'ppp_png.py') $png 20000
  Write-Host "$($names[$i]): $(if (Test-Path $png) { 'OK' } else { 'ERROR' })"
}
