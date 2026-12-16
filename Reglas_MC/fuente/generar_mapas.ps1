# Genera los mapas en PNG a tamaño real (casilla = 3 × 3 cm, tablero = 39 × 39 cm) a partir de maps.js, con Microsoft Edge.
# Uso: powershell -File generar_mapas.ps1      (salida: Reglas_MC\Mapas\*.png)
# Cada mapa sale en dos versiones:
#   Mapa_N_Nombre.png            39 × 39 cm exactos (el tablero llega al borde)
#   Mapa_N_Nombre_sangrado.png   39,6 × 39,6 cm: 3 mm de sangrado por lado, por si la imprenta lo pide
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$out = Join-Path (Split-Path $src -Parent) 'Mapas'
New-Item -ItemType Directory -Force $out | Out-Null
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_pdf_edge'
$names = @('Mapa_1_La_Plaza', 'Mapa_2_El_Metro', 'Mapa_3_El_Foso')
$versions = @(@{ b = 0; suffix = '' }, @{ b = 30; suffix = '_sangrado' })   # b en px de la página (10 px = 1 mm)
for ($i = 0; $i -lt $names.Count; $i++) {
  foreach ($v in $versions) {
    $png = Join-Path $out ($names[$i] + $v.suffix + '.png')
    $side = 3900 + 2 * $v.b
    $url = 'file:///' + ((Join-Path $src 'mapa.html') -replace '\\', '/') + "?m=$i&b=$($v.b)"
    if (Test-Path $png) { Remove-Item $png -Force -Confirm:$false }
    $p = Start-Process -FilePath $edge -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', "--user-data-dir=$profile",
      "--window-size=$side,$side", '--force-device-scale-factor=2', '--virtual-time-budget=8000', '--run-all-compositor-stages-before-draw', "--screenshot=$png", $url)
    # Edge a veces se queda colgado con imágenes tan grandes: máximo 3 minutos por mapa
    if (-not $p.WaitForExit(180000)) {
      Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match 'mc_pdf_edge' } | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -Confirm:$false -ErrorAction Stop } catch {} }
      Write-Host "$(Split-Path $png -Leaf): ERROR (Edge no terminó)"; continue
    }
    # Escribe la resolución en el PNG (600 px por casilla de 3 cm = 20000 px/m ≈ 508 ppp) para que se imprima a tamaño real
    python -I (Join-Path $src 'ppp_png.py') $png 20000
    Write-Host "$(Split-Path $png -Leaf): $(if (Test-Path $png) { 'OK' } else { 'ERROR' })"
  }
}
