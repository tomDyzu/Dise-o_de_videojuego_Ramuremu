# Prepara las imágenes pequeñas del manual (carpeta img) a partir de las cartas, los mapas y las pegatinas ya exportados.
# Lo llama generar_pdf.ps1, así que si cambia una carta o un mapa basta con volver a generar los PDF.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$raiz = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$out = Join-Path $PSScriptRoot 'img'
New-Item -ItemType Directory -Force $out | Out-Null
$cartas = Join-Path $raiz 'src\Export'; $mapas = Join-Path $raiz 'Print&Play\Mapas'

# Recorta (x, y, ancho, alto) de una imagen y lo guarda con el ancho pedido
function Save-Recorte($archivo, $x, $y, $w, $h, $ancho, $nombre) {
  $m = [Drawing.Image]::FromFile($archivo)
  if ($w -eq 0) { $w = $m.Width; $h = $m.Height }
  $alto = [int][Math]::Round($ancho * $h / $w)
  $b = New-Object Drawing.Bitmap $ancho, $alto
  $g = [Drawing.Graphics]::FromImage($b); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $a = New-Object Drawing.Imaging.ImageAttributes; $a.SetWrapMode('TileFlipXY')
  $g.DrawImage($m, (New-Object Drawing.Rectangle 0, 0, $ancho, $alto), $x, $y, $w, $h, 'Pixel', $a)
  $b.Save((Join-Path $out $nombre), [Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose(); $m.Dispose()
}
Save-Recorte (Join-Path $cartas 'Caja\Pegatinas_base\Logo_16x16.png') 0 215 1890 1445 1500 'logo.png'   # solo el logo, sin los textos de la pegatina
Save-Recorte (Join-Path $cartas 'Caja\Pegatinas_sueltas\Ramuremu_4x4.png') 20 72 432 328 432 'ramuremu.png'
foreach ($n in 'Kardia', 'Nocturne', 'Baraquiel', 'Rino', 'Captain', 'ShowMaker', 'Calamity', 'Powder', 'LowTea') {
  Save-Recorte (Join-Path $cartas "Carta_${n}_detras.png") 150 150 240 240 240 "cara_$n.png"
}
Save-Recorte (Join-Path $cartas 'Carta_LowTea_delante.png') 36 36 1288 1788 300 'carta_personaje.png'
Save-Recorte (Join-Path $cartas 'Cartas_juego\Dorso_Objeto.png') 36 36 1288 1788 300 'carta_objeto.png'
Save-Recorte (Join-Path $cartas 'Cartas_juego\Dorso_Equipamiento.png') 36 36 1288 1788 300 'carta_equipamiento.png'
$i = 0; foreach ($n in 'Mapa_1_La_Plaza', 'Mapa_2_El_Metro', 'Mapa_3_El_Foso') { $i++; Save-Recorte (Join-Path $mapas "$n.png") 0 0 0 0 420 "mapa_$i.png" }
# Casillas sueltas de El Metro (600 px por casilla)
$metro = Join-Path $mapas 'Mapa_2_El_Metro.png'
foreach ($c in @(@('pared', 1, 1), @('ventana', 2, 1), @('casilla_drop', 6, 3), @('inicio_a', 0, 2), @('inicio_b', 12, 2))) {
  Save-Recorte $metro ($c[1] * 600) ($c[2] * 600) 600 600 200 "$($c[0]).png"
}
Write-Host "Imágenes del manual: $((Get-ChildItem $out -Filter *.png).Count)"
