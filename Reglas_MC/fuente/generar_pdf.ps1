# Genera los PDF a partir de los HTML de esta carpeta, con Microsoft Edge.
# Uso: clic derecho > "Ejecutar con PowerShell", o en una terminal:  powershell -File generar_pdf.ps1
# Componentes, Personajes y la referencia rápida del manual leen config.js y maps.js del simulador:
# si cambias el equilibrio, vuelve a ejecutarlo.
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$out = Split-Path $src -Parent
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_pdf_edge'
$docs = @(
  @('manual.html', '', 'Manual_Modern_Coliseum.pdf'),
  @('manual.html', '?modo=imprimir', 'Manual_Modern_Coliseum_IMPRIMIR.pdf'),
  @('componentes.html', '', 'Componentes_Modern_Coliseum.pdf')
)
& (Join-Path $src 'generar_imagenes.ps1')   # imágenes del manual
# Los tres PDF se generan a la vez, cada uno con su perfil de Edge
$n = 0; $procs = foreach ($doc in $docs) {
  $n++; $html = Join-Path $src $doc[0]; $pdf = Join-Path $out $doc[2]
  $url = 'file:///' + ($html -replace '\\', '/') + $doc[1]
  Start-Process -FilePath $edge -ArgumentList @('--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files', "--user-data-dir=${profile}_$n", "--print-to-pdf=$pdf", $url) -PassThru -WindowStyle Hidden
}
$procs | ForEach-Object { if (-not $_.WaitForExit(120000)) { try { $_.Kill() } catch {}; throw 'Edge no terminó.' } }
foreach ($doc in $docs) {
  $pdf = Join-Path $out $doc[2]
  Write-Host "$($doc[2]): $(if (Test-Path $pdf) { 'OK' } else { 'ERROR' })"
}
