# Genera los dos PDF a partir de los HTML de esta carpeta, con Microsoft Edge.
# Uso: clic derecho > "Ejecutar con PowerShell", o en una terminal:  powershell -File generar_pdf.ps1
# El documento de componentes lee config.js y maps.js del simulador: si cambias el equilibrio, vuelve a ejecutarlo.
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$out = Split-Path $src -Parent
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_pdf_edge'
foreach ($doc in @(@('manual.html', 'Manual_Modern_Coliseum.pdf'), @('componentes.html', 'Componentes_Modern_Coliseum.pdf'))) {
  $html = Join-Path $src $doc[0]; $pdf = Join-Path $out $doc[1]
  $url = 'file:///' + ($html -replace '\\', '/')
  $p = Start-Process -FilePath $edge -ArgumentList @('--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files', "--user-data-dir=$profile", "--print-to-pdf=$pdf", $url) -Wait -PassThru -WindowStyle Hidden
  Write-Host "$($doc[1]): $(if (Test-Path $pdf) { 'OK' } else { 'ERROR' })"
}
