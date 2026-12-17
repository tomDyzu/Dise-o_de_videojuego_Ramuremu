# Dibuja las maquetas 3D de la caja (mockup.html) con Microsoft Edge, en src\Export\Caja:
#   Maqueta_caja.png             tapa y laterales impresos enteros
#   Maqueta_caja_pegatinas.png   caja negra sin imprimir, todo en pegatinas (16, 8, 6 y 4 cm)
# Antes hay que exportar las caras (generar_caja.ps1) y las pegatinas (generar_pegatinas.ps1 y generar_pegatinas_sueltas.ps1).
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$out = Join-Path (Split-Path (Split-Path $here -Parent) -Parent) 'Export\Caja'
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
foreach ($v in @(@{ v = 'impresa'; f = 'Maqueta_caja.png' }, @{ v = 'pegatinas'; f = 'Maqueta_caja_pegatinas.png' })) {
  $png = Join-Path $out $v.f
  if (Test-Path $png) { Remove-Item $png -Force -Confirm:$false }
  $url = 'file:///' + ((Join-Path $here 'mockup.html') -replace '\\', '/') + "?v=$($v.v)"
  $p = Start-Process -FilePath $edge -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new', '--hide-scrollbars', '--allow-file-access-from-files',
    "--user-data-dir=$(Join-Path $env:TEMP 'mc_caja_edge')", '--window-size=2400,1300', '--force-device-scale-factor=1',
    '--virtual-time-budget=10000', '--run-all-compositor-stages-before-draw', "--screenshot=$png", $url)
  if (-not $p.WaitForExit(180000)) { try { $p.Kill() } catch {}; throw 'Edge no terminó.' }
  Write-Host "$($v.f): $(if (Test-Path $png) { 'OK' } else { 'ERROR' })"
}
