# Dibuja el arte de Heartbeat (heartbeat.html) capa a capa con Edge y lo mete en el grupo «heartbeat»
# de src\Personajes\Carta_art_characters.psd (una capa de Photoshop por cada parte).
# Uso: powershell -File generar_heartbeat.ps1
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$src = Split-Path (Split-Path $here -Parent) -Parent
$repo = Split-Path $src -Parent
$psd = Join-Path $src 'Personajes\Carta_art_characters.psd'
$tmp = Join-Path $env:TEMP 'mc_heartbeat_capas'
New-Item -ItemType Directory -Force $tmp | Out-Null
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No encuentro Microsoft Edge.' }
$profile = Join-Path $env:TEMP 'mc_heartbeat_edge'
$ppp = Join-Path $repo 'Reglas_MC\fuente\ppp_png.py'

# de abajo arriba (mismos nombres que en heartbeat.html)
$capas = 'Abrigo', 'Capucha', 'Piel', 'Tatuajes', 'Mascara', 'Pelo', 'Capucha borde', 'Mano'
$retiradas = 'Cuernos', 'Orejas'   # capas de versiones anteriores que se borran del PSD
$files = @()
$i = 0
foreach ($c in $capas) {
  $i++
  $png = Join-Path $tmp ('{0:D2}_{1}.png' -f $i, ($c -replace ' ', '_'))
  if (Test-Path $png) { Remove-Item $png -Force -Confirm:$false }
  $url = 'file:///' + ((Join-Path $here 'heartbeat.html') -replace '\\', '/') + '?capa=' + [uri]::EscapeDataString($c)
  $p = Start-Process -FilePath $edge -PassThru -WindowStyle Hidden -ArgumentList @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=$profile",
    '--window-size=1360,1860', '--force-device-scale-factor=1', '--default-background-color=00000000', '--virtual-time-budget=5000',
    '--run-all-compositor-stages-before-draw', "--screenshot=$png", $url)
  if (-not $p.WaitForExit(180000) -or -not (Test-Path $png)) { throw "Edge no pudo dibujar la capa $c" }
  python -I $ppp $png 20000 | Out-Null   # 508 ppp, como el PSD
  $files += $png
  Write-Host "$c`: OK"
}

# copia de seguridad del PSD
$bk = Join-Path $src '_backup'
New-Item -ItemType Directory -Force $bk | Out-Null
Copy-Item $psd (Join-Path $bk ('Carta_art_characters_{0}.psd' -f (Get-Date -Format 'yyyyMMdd_HHmm')))

$list = ($files | ForEach-Object { '"' + ($_ -replace '\\', '/') + '"' }) -join ','
$names = ($capas | ForEach-Object { '"' + $_ + '"' }) -join ','
$old = ($retiradas | ForEach-Object { '"' + $_ + '"' }) -join ','
$js = @"
var FILES = [$list], NAMES = [$names], OLD = [$old];
var PSD = new File("$($psd -replace '\\', '/')");
"@ + @'
app.displayDialogs = DialogModes.NO;
var doc = null;
for (var i = 0; i < app.documents.length; i++) if (app.documents[i].fullName.fsName == PSD.fsName) doc = app.documents[i];
if (!doc) doc = app.open(PSD);
app.activeDocument = doc;
var grp = null;
for (var i = 0; i < doc.layerSets.length; i++) if (doc.layerSets[i].name.toLowerCase() == 'heartbeat') grp = doc.layerSets[i];
if (!grp) { grp = doc.layerSets.add(); grp.name = 'heartbeat'; }
// quita las capas de una pasada anterior (mismos nombres o retiradas); las demás capas del grupo se quedan
var DEL = NAMES.concat(OLD);
for (var i = grp.artLayers.length - 1; i >= 0; i--) {
  for (var k = 0; k < DEL.length; k++) if (grp.artLayers[i].name == DEL[k]) { grp.artLayers[i].remove(); break; }
}
for (var k = 0; k < FILES.length; k++) {
  var src = app.open(new File(FILES[k]));
  var l = src.artLayers[0].duplicate(doc, ElementPlacement.PLACEATBEGINNING);
  src.close(SaveOptions.DONOTSAVECHANGES);
  app.activeDocument = doc;
  l.name = NAMES[k];
  l.move(grp, ElementPlacement.PLACEATBEGINNING);
}
grp.visible = true;
doc.save();
var out = [];
for (var i = 0; i < grp.layers.length; i++) { var b = grp.layers[i].bounds; out.push(grp.layers[i].name + ' ' + b[0].as('px') + ',' + b[1].as('px') + ',' + b[2].as('px') + ',' + b[3].as('px')); }
'ok\n' + out.join('\n');
'@
$ps = New-Object -ComObject Photoshop.Application
$r = $ps.DoJavaScript($js)
Write-Host "Resultado: $r"
