# Genera las cartas de juego en src/Cartas.psd con Photoshop y las exporta a src/Export/Cartas_juego.
# Uso: .\generar_cartas.ps1                       (todas)
#      .\generar_cartas.ps1 Municion_ligera        (solo las indicadas)
# Antes de tocar el PSD guarda una copia en src/_backup.
param([string[]]$Ids = @('Municion_ligera', 'Municion_pesada', 'Botiquin', 'Venda', 'Granada',
  'Persecutor', 'Cavalier', 'Lifer', 'Adjudicator', 'Daga', 'Chaleco_1', 'Chaleco_2', 'Chaleco_3', 'Mochila_1', 'Mochila_2', 'Mochila_3',
  'Dorso_Objeto', 'Dorso_Equipamiento'))
$ErrorActionPreference = 'Stop'
$src = (Resolve-Path "$PSScriptRoot\..\..").Path
$psd = Join-Path $src 'Cartas.psd'
New-Item -ItemType Directory -Force (Join-Path $src '_backup') | Out-Null
Copy-Item $psd (Join-Path $src ("_backup\Cartas_{0}.psd" -f (Get-Date -Format 'yyyyMMdd_HHmmss')))

$ps = $null
try { $ps = New-Object -ComObject Photoshop.Application } catch {}
if (-not $ps -or -not ($ps | Get-Member -Name DoJavaScript)) {
  Start-Process 'C:\Program Files\Adobe\Adobe Photoshop 2027\Photoshop.exe'
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 3
    try { $ps = New-Object -ComObject Photoshop.Application; if ($ps | Get-Member -Name DoJavaScript) { break } } catch {}
  }
}
$root = ($src -replace '\\', '/') + '/'
$ids = ($Ids | ForEach-Object { "'$_'" }) -join ','
$js = "var ROOT='$root'; var IDS=[$ids];`n" + [IO.File]::ReadAllText("$PSScriptRoot\carta_juego.jsx")
$ps.DoJavaScript($js)
