// ============================================================
//  Modern Coliseum — utilidades comunes de los scripts de la caja (Photoshop)
//  Las usan caja.jsx y pegatinas_base.jsx; los .ps1 pegan este archivo delante.
//  Cada script define antes de usarlas: doc (documento), G (grupo activo), F (cara activa:
//  x, y = esquina con sangrado en la hoja, en cm) y GFX (carpeta de gráficos).
// ============================================================

var CM = 300 / 2.54;
function px(cm) { return Math.round(cm * CM); }
var BLEED = 0.3;
var COL = { ink: 'd6e6ff', teal: '3a8c99', tealL: '8fc7d1', navy: '0b1620', red: 'e0313b', black: '161616', paper: 'ebe6da', grey: '8fa9b8', body: 'c3d3e8' };
var G, F;

function col(hex) { var c = new SolidColor(); c.rgb.hexValue = hex; return c; }
function B(l) { var b = l.bounds; return [b[0].as('px'), b[1].as('px'), b[2].as('px'), b[3].as('px')]; }
function newLayer(name) { var l = G.artLayers.add(); l.name = name; doc.activeLayer = l; return l; }
function box(name, x1, y1, x2, y2, fill, opacity, radius) {
  var l = newLayer(name);
  doc.selection.select([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  if (radius) doc.selection.smooth(radius);
  doc.selection.fill(col(fill));
  doc.selection.deselect();
  if (opacity) l.opacity = opacity;
  return l;
}
// Círculo (cx, cy y radio en px). Bahnschrift no tiene el carácter «●», así que el punto se dibuja.
function dot(name, cx, cy, r, hex, opacity) {
  var l = newLayer(name), S = charIDToTypeID;
  var d = new ActionDescriptor(), ref = new ActionReference(), e = new ActionDescriptor();
  ref.putProperty(S('Chnl'), S('fsel')); d.putReference(S('null'), ref);
  e.putUnitDouble(S('Top '), S('#Pxl'), cy - r); e.putUnitDouble(S('Left'), S('#Pxl'), cx - r);
  e.putUnitDouble(S('Btom'), S('#Pxl'), cy + r); e.putUnitDouble(S('Rght'), S('#Pxl'), cx + r);
  d.putObject(S('T   '), S('Elps'), e); d.putBoolean(S('AntA'), true);
  executeAction(S('setd'), d, DialogModes.NO);
  doc.selection.fill(col(hex)); doc.selection.deselect();
  if (opacity) l.opacity = opacity;
  return l;
}
function frame(name, x1, y1, x2, y2, hex, w) {
  var l = newLayer(name);
  doc.selection.select([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  doc.selection.stroke(col(hex), w, StrokeLocation.INSIDE);
  doc.selection.deselect();
  return l;
}
function font(n) { try { app.fonts.getByName(n); return n; } catch (e) { return 'Tahoma'; } }
// Texto de punto. align: 'left' | 'center' | 'right'. (x, y) = línea base de la primera línea.
// maxW: si el texto es más ancho, se reduce el tamaño para que quepa.
function text(name, str, x, y, pt, fontName, hex, opt) {
  opt = opt || {};
  var l = newLayer(name); l.kind = LayerKind.TEXT;
  var t = l.textItem;
  t.contents = str; t.font = font(fontName); t.size = pt; t.color = col(hex);
  if (opt.align == 'center') t.justification = Justification.CENTER;
  if (opt.align == 'right') t.justification = Justification.RIGHT;
  if (opt.tracking) t.tracking = opt.tracking;
  if (opt.leading) { t.useAutoLeading = false; t.leading = opt.leading; }
  t.position = [x, y];
  if (opt.maxW) { var b = B(l), w = b[2] - b[0]; if (w > opt.maxW) { t.size = pt * opt.maxW / w; if (opt.leading) t.leading = opt.leading * opt.maxW / w; } }
  return l;
}
// Coloca una imagen (o una capa de un PSD) ajustada dentro de la caja (bx, by, bw, bh), centrada.
function place(name, file, layerName, bx, by, bw, bh) {
  var src = app.open(new File(file));
  var L;
  if (layerName) {
    L = src.artLayers.getByName(layerName);
  } else {
    if (src.layers.length > 1) src.flatten();
    L = src.layers[0];
    if (L.isBackgroundLayer) L.isBackgroundLayer = false;
  }
  var b = B(L), w = b[2] - b[0], h = b[3] - b[1];
  var s = Math.min(bw / w, bh / h);
  if (Math.abs(s - 1) > 0.001) {
    var m; try { m = s > 1 ? ResampleMethod.PRESERVEDETAILS : ResampleMethod.BICUBICSHARPER; } catch (e) { m = ResampleMethod.BICUBIC; }
    src.resizeImage(UnitValue(src.width.as('px') * s, 'px'), UnitValue(src.height.as('px') * s, 'px'), src.resolution, m);
    if (layerName) L = src.artLayers.getByName(layerName);
  }
  var d = L.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
  src.close(SaveOptions.DONOTSAVECHANGES);
  app.activeDocument = doc;
  d.move(G, ElementPlacement.PLACEATBEGINNING);
  d.name = name;
  var nb = B(d);
  d.translate(bx + (bw - (nb[2] - nb[0])) / 2 - nb[0], by + (bh - (nb[3] - nb[1])) / 2 - nb[1]);
  return d;
}
// Cara activa: convierte cm dentro del tamaño final (0..w, 0..h) a px de la hoja
function X(u) { return px(F.x + BLEED + u); }
function Y(v) { return px(F.y + BLEED + v); }
function icon(name, file, u, v, sizeCm) { return place(name, file, null, X(u), Y(v), px(sizeCm), px(sizeCm)); }
function beginFace(f) {
  F = f;
  G = doc.layerSets.add(); G.name = f.label;
  if (f.bg) place('Fondo', GFX + f.bg + '.png', null, px(f.x), px(f.y), px(f.w + 2 * BLEED), px(f.h + 2 * BLEED));
}
// Igual que exportCrop pero sin aplanar: lo que no tiene nada queda transparente (pegatinas sin fondo)
function exportCropAlpha(file, xCm, yCm, wCm, hCm) {
  var dup = doc.duplicate('export', true);
  dup.crop([UnitValue(px(xCm), 'px'), UnitValue(px(yCm), 'px'), UnitValue(px(xCm) + px(wCm), 'px'), UnitValue(px(yCm) + px(hCm), 'px')]);
  if (dup.layers.length > 1) dup.mergeVisibleLayers();
  dup.saveAs(new File(file), new PNGSaveOptions(), true, Extension.LOWERCASE);
  dup.close(SaveOptions.DONOTSAVECHANGES);
}
// Exporta a PNG el recorte [x, y, w, h] (cm) de la hoja visible, aplanado
function exportCrop(file, xCm, yCm, wCm, hCm) {
  var dup = doc.duplicate('export', true);
  dup.crop([UnitValue(px(xCm), 'px'), UnitValue(px(yCm), 'px'), UnitValue(px(xCm) + px(wCm), 'px'), UnitValue(px(yCm) + px(hCm), 'px')]);
  dup.flatten();
  dup.saveAs(new File(file), new PNGSaveOptions(), true, Extension.LOWERCASE);
  dup.close(SaveOptions.DONOTSAVECHANGES);
}
