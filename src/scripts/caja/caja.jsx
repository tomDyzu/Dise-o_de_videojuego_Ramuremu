// ============================================================
//  Modern Coliseum — Caja (Photoshop)
//  Crea src/Caja_Modern_Coliseum.psd: las 6 caras de la caja de 25 × 25 × 7,5 cm como pegatinas,
//  a 300 ppp, cada una con 3 mm de sangrado por lado:
//    Tapa y Base: 25 × 25 cm (25,6 × 25,6 con sangrado)
//    Laterales 1–4: 25 × 7,5 cm (25,6 × 8,1 con sangrado)
//  Cada cara es un grupo con su fondo, logos, iconos y textos (los textos quedan editables).
//  El grupo «Guías (no imprimir)» lleva la línea de corte y la zona segura (5 mm) de cada cara.
//  Exporta cada cara a src/Export/Caja/*.png (con sangrado).
//  Iconos: solo en los tamaños permitidos (16, 8, 6 o 4 cm de lado).
//  Se ejecuta con generar_caja.ps1, que define ROOT (carpeta src con barras /).
// ============================================================

var CM = 300 / 2.54;
function px(cm) { return Math.round(cm * CM); }
var BLEED = 0.3;
var COL = { ink: 'd6e6ff', teal: '3a8c99', tealL: '8fc7d1', navy: '0b1620', red: 'e0313b', black: '161616', paper: 'ebe6da', grey: '8fa9b8' };

// Caras: posición de la caja con sangrado en la hoja (cm) y tamaño final
var FACES = [
  { key: 'tapa', label: 'TAPA', x: 1, y: 1, w: 25, h: 25, bg: 'fondo_tapa' },
  { key: 'base', label: 'BASE (DETRÁS)', x: 27.6, y: 1, w: 25, h: 25, bg: 'fondo_base' },
  { key: 'lateral1', label: 'LATERAL 1 · INFORMACIÓN', x: 1, y: 27.6, w: 25, h: 7.5, bg: 'fondo_lateral' },
  { key: 'lateral2', label: 'LATERAL 2 · XUANXI MEDIA PRESENTA', x: 27.6, y: 27.6, w: 25, h: 7.5, bg: 'fondo_lateral' },
  { key: 'lateral3', label: 'LATERAL 3 · DOCUMENTO FILTRADO', x: 1, y: 36.7, w: 25, h: 7.5, bg: 'fondo_papel' },
  { key: 'lateral4', label: 'LATERAL 4 · RAMUREMU', x: 27.6, y: 36.7, w: 25, h: 7.5, bg: 'fondo_lateral' }
];
var SHEET_W = 54.2, SHEET_H = 45.8;

var LOGO_PSD = ROOT + '/Logos/Logo.psd';
var XUANXI = ROOT + '/Logos/YiXuan_Logo.PNG';
var GFX = ROOT + '/Caja/graficos/';
var OUT_PSD = ROOT + '/Caja_Modern_Coliseum.psd';
var OUT_PNG = ROOT + '/Export/Caja/';

var oldRuler = app.preferences.rulerUnits, oldType = app.preferences.typeUnits;
app.preferences.rulerUnits = Units.PIXELS;
app.preferences.typeUnits = TypeUnits.POINTS;
app.displayDialogs = DialogModes.NO;

var doc = app.documents.add(UnitValue(px(SHEET_W), 'px'), UnitValue(px(SHEET_H), 'px'), 300, 'Caja_Modern_Coliseum', NewDocumentMode.RGB, DocumentFill.WHITE);
var G;   // grupo activo

// ---------- utilidades ----------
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
// Logo de XuanXi (azul oscuro) sobre un disco claro, para que se lea sobre el fondo negro
function xuanxi(u, v) {
  dot('Logo XuanXi · disco', X(u + 2), Y(v + 2), px(2), COL.ink, 92);
  return icon('Logo XuanXi Media (4 cm)', XUANXI, u, v, 4);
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
var F;
function X(u) { return px(F.x + BLEED + u); }
function Y(v) { return px(F.y + BLEED + v); }
function icon(name, file, u, v, sizeCm) { return place(name, file, null, X(u), Y(v), px(sizeCm), px(sizeCm)); }
function beginFace(f) {
  F = f;
  G = doc.layerSets.add(); G.name = f.label;
  place('Fondo', GFX + f.bg + '.png', null, px(f.x), px(f.y), px(f.w + 2 * BLEED), px(f.h + 2 * BLEED));
}

// ============================================================
//  TAPA
// ============================================================
beginFace(FACES[0]);
// Arriba: Ramuremu en la esquina izquierda y los 3 iconos de información a la derecha (4 cm)
place('Logo Ramuremu (4 cm)', LOGO_PSD, 'Logo_Ramuremu', X(1.3), Y(1.3), px(4), px(4));
var TOP = ['jugadores', 'edad', 'duracion'];
for (var t = 0; t < 3; t++) icon('Icono · ' + TOP[t] + ' (4 cm)', GFX + TOP[t] + '.png', 11.3 + t * 4.2, 1.3, 4);
place('Logo Modern Coliseum (16 cm)', LOGO_PSD, 'Logo_MC', X(4.5), Y(3.9), px(16), px(16));
text('Gancho', 'ELLOS LUCHAN. TÚ ELIGES QUIÉN. EL MUNDO MIRA.', X(12.5), Y(19.9), 25, 'Bahnschrift-SemiBoldCondensed', COL.ink, { align: 'center', tracking: 80, maxW: px(21.5) });
// Rótulo inferior de TV
box('Rótulo · barra', X(6.4), Y(21.5), X(23.7), Y(23.2), COL.navy, 92);
box('Rótulo · línea', X(6.4), Y(21.5), X(23.7), Y(21.5) + 8, COL.teal);
box('Rótulo · EN DIRECTO', X(1.3), Y(21.5), X(6.4), Y(23.2), COL.red);
dot('EN DIRECTO · punto', X(2.05), Y(22.35), px(0.17), 'ffffff');
text('EN DIRECTO', 'EN DIRECTO', X(2.45), Y(22.68), 17, 'Bahnschrift-Bold', 'ffffff', { tracking: 60, maxW: px(3.6) });
text('Rótulo · texto', 'XUANXI MEDIA PRESENTA  ·  TEMPORADA 1', X(7.0), Y(22.62), 14, 'Bahnschrift-SemiBold', COL.ink, { tracking: 120, maxW: px(16.2) });

// ============================================================
//  BASE (detrás)
// ============================================================
beginFace(FACES[1]);
dot('Cabecera · punto', X(1.75), Y(1.72), px(0.13), COL.red);
text('Cabecera', 'XUANXI MEDIA  ·  EMISIÓN 2061', X(2.2), Y(1.85), 11, 'Consolas-Bold', COL.tealL, { tracking: 100 });
text('Título', 'EL MUNDO YA NO VE SERIES NI DEPORTES.', X(1.6), Y(3.5), 34, 'Bahnschrift-BoldCondensed', COL.ink, { maxW: px(21.8) });
text('Lore',
  'Año 2061. Todo el planeta ve MODERN COLISEUM, el programa en directo más visto de la\r' +
  'historia. Cada temporada, nueve concursantes entran en arenas de hormigón y metal para\r' +
  'luchar ante millones de espectadores. Las balas son reales. Las muertes también.\r' +
  'Al ganador le esperan fama, fortuna y libertad.\r' +
  '\r' +
  'Tú eres un representante del programa: eliges a tus luchadores, los mandas a la arena\r' +
  'y decides cuándo arriesgar. Solo un equipo saldrá en la portada de mañana.',
  X(1.6), Y(4.9), 13, 'Bahnschrift-Regular', 'c3d3e8', { leading: 18, maxW: px(21.8) });
text('Misterio', 'Pero hay algo que nunca sale en pantalla…', X(1.6), Y(9.8), 14.5, 'Bahnschrift-SemiBold', COL.ink);
// Tira de «documento censurado»
var cens = text('Censurado · texto', 'NINGÚN CAMPEÓN HA ██████ A CASA.', X(1.95), Y(10.86), 12, 'Consolas-Bold', COL.black, { tracking: 40 });
var cb = B(cens);
var strip = box('Censurado · papel', X(1.6), Y(10.17), cb[2] + px(0.35), Y(11.17), COL.paper);
strip.move(cens, ElementPlacement.PLACEAFTER);
// Puntos fuertes: iconos de 6 cm
var SP = [
  { f: 'luchadores', t: '9 LUCHADORES', s: 'Cada uno con sus habilidades' },
  { f: 'arenas', t: '3 ARENAS', s: 'La Plaza, El Metro y El Foso' },
  { f: 'modos', t: 'DUELO Y DÚO', s: '1 contra 1 o 2 contra 2' }
];
for (var i = 0; i < 3; i++) {
  var ux = 1.6 + i * 7.9;
  icon('Icono · ' + SP[i].t + ' (6 cm)', GFX + SP[i].f + '.png', ux, 11.7, 6);
  text('Punto · ' + SP[i].t, SP[i].t, X(ux + 3), Y(18.55), 18, 'Bahnschrift-BoldCondensed', COL.ink, { align: 'center', tracking: 40 });
  text('Punto · detalle ' + (i + 1), SP[i].s, X(ux + 3), Y(19.15), 10.5, 'Bahnschrift-Regular', COL.tealL, { align: 'center' });
}
// Información (iconos de 4 cm) y contenido
var INFO = ['jugadores', 'edad', 'duracion'];
for (var j = 0; j < 3; j++) icon('Icono · ' + INFO[j] + ' (4 cm)', GFX + INFO[j] + '.png', 1.6 + j * 4.4, 19.9, 4);
box('Contenido · línea', X(14.9), Y(20.1), X(14.9) + 6, Y(23.7), COL.teal, 70);
text('Contenido · título', 'CONTENIDO', X(15.4), Y(20.55), 11, 'Bahnschrift-Bold', COL.tealL, { tracking: 150 });
text('Contenido · columna 1', '3 tableros (39 × 39 cm)\r91 cartas\r4 fichas de personaje\r10 dados de 6 caras', X(15.4), Y(21.35), 9.5, 'Bahnschrift-Regular', 'c3d3e8', { leading: 13.5, maxW: px(4.3) });
text('Contenido · columna 2', '4 contadores de vida\r1 contador de rondas\r2 marcadores de drop\r1 reglamento', X(19.65), Y(21.35), 9.5, 'Bahnschrift-Regular', 'c3d3e8', { leading: 13.5, maxW: px(4.0) });

// ============================================================
//  LATERAL 1 · información (se ve en la estantería)
// ============================================================
beginFace(FACES[2]);
place('Logo Modern Coliseum (6 cm)', LOGO_PSD, 'Logo_MC', X(1.0), Y(0.75), px(6), px(6));
box('Separador', X(8.2), Y(1.9), X(8.2) + 6, Y(5.6), COL.teal, 70);
for (var k = 0; k < 3; k++) icon('Icono · ' + INFO[k] + ' (4 cm)', GFX + INFO[k] + '.png', 9.6 + k * 4.8, 1.75, 4);

// ============================================================
//  LATERAL 2 · XuanXi Media presenta
// ============================================================
beginFace(FACES[3]);
xuanxi(1.2, 1.75);
text('Presenta', 'XUANXI MEDIA PRESENTA', X(6.0), Y(2.85), 13, 'Bahnschrift-SemiBold', COL.tealL, { tracking: 250 });
text('Eslogan', 'EL PROGRAMA MÁS VISTO DE LA HISTORIA', X(6.0), Y(4.5), 31, 'Bahnschrift-BoldCondensed', COL.ink, { maxW: px(17.6) });
dot('En directo · punto', X(6.15), Y(5.41), px(0.12), COL.red);
text('En directo', 'EN DIRECTO DESDE LA ARENA', X(6.45), Y(5.55), 12, 'Bahnschrift-Bold', COL.red, { tracking: 120 });

// ============================================================
//  LATERAL 3 · documento filtrado
// ============================================================
beginFace(FACES[4]);
text('Doc · cabecera', 'XUANXI MEDIA  ·  USO INTERNO  ·  NO EMITIR', X(1.2), Y(1.55), 10, 'Consolas-Bold', 'b3242c', { tracking: 60 });
box('Doc · línea', X(1.2), Y(1.85), X(16.6), Y(1.85) + 5, '6b6355');
text('Doc · texto',
  'ESTADO DE LOS CAMPEONES: ███████████████\r' +
  'DROPS: DECIDIDOS POR ██████████, NO POR EL PÚBLICO.\r' +
  'PROYECTO ███████: EN CURSO.',
  X(1.2), Y(3.15), 15, 'Consolas-Bold', COL.black, { leading: 24, maxW: px(15.4) });
var stampT = text('Sello · texto', 'CONFIDENCIAL', X(20.4), Y(4.2), 21, 'Bahnschrift-Bold', 'c0262e', { align: 'center', tracking: 120 });
var sb = B(stampT);
var stampF = frame('Sello · marco', sb[0] - px(0.35), sb[1] - px(0.3), sb[2] + px(0.35), sb[3] + px(0.3), 'c0262e', 12);
stampT.rotate(-8, AnchorPosition.MIDDLECENTER); stampF.rotate(-8, AnchorPosition.MIDDLECENTER);
stampT.opacity = 85; stampF.opacity = 85;

// ============================================================
//  LATERAL 4 · Ramuremu y advertencias
// ============================================================
beginFace(FACES[5]);
place('Logo Ramuremu (4 cm)', LOGO_PSD, 'Logo_Ramuremu', X(1.2), Y(1.75), px(4), px(4));
text('Nombre', 'MODERN COLISEUM', X(6.0), Y(3.15), 27, 'Bahnschrift-BoldCondensed', COL.ink, { tracking: 60 });
text('Autoría', 'Un juego de Ramuremu', X(6.0), Y(3.85), 11, 'Bahnschrift-Regular', COL.tealL);
text('Legal',
  'ADVERTENCIA: no apto para menores de 3 años. Contiene piezas pequeñas\r' +
  'que pueden ser ingeridas o inhaladas. Conserve esta información.\r' +
  'XuanXi Media y los hechos del juego son ficticios.  © 2026 Ramuremu.',
  X(6.0), Y(4.7), 7.5, 'Bahnschrift-Regular', COL.grey, { leading: 10, maxW: px(12.8) });
icon('Icono · aviso piezas pequeñas (4 cm)', GFX + 'aviso.png', 19.6, 1.75, 4);

// ============================================================
//  Guías (no imprimir)
// ============================================================
G = doc.layerSets.add(); G.name = 'Guías (no imprimir)';
for (var n = 0; n < FACES.length; n++) {
  F = FACES[n];
  frame('Corte · ' + F.label, X(0) - 2, Y(0) - 2, X(F.w) + 2, Y(F.h) + 2, 'ff00ff', 4);
  frame('Zona segura · ' + F.label, X(0.5), Y(0.5), X(F.w - 0.5), Y(F.h - 0.5), '00b7ff', 3);
  text('Etiqueta · ' + F.label, F.label + '  ·  ' + String(F.w).replace('.', ',') + ' × ' + String(F.h).replace('.', ',') + ' cm  (+3 mm de sangrado)', px(F.x), px(F.y) - px(0.25), 11, 'Bahnschrift-SemiBold', '777777');
}

// ---------- Guardar PSD y exportar cada cara ----------
doc.saveAs(new File(OUT_PSD), new PhotoshopSaveOptions(), false, Extension.LOWERCASE);
G.visible = false;
new Folder(OUT_PNG).create();
var NAMES = ['1_Tapa', '2_Base', '3_Lateral_1', '4_Lateral_2', '5_Lateral_3', '6_Lateral_4'];
for (var e = 0; e < FACES.length; e++) {
  var f = FACES[e];
  var dup = doc.duplicate('export', true);
  dup.crop([UnitValue(px(f.x), 'px'), UnitValue(px(f.y), 'px'), UnitValue(px(f.x) + px(f.w + 2 * BLEED), 'px'), UnitValue(px(f.y) + px(f.h + 2 * BLEED), 'px')]);
  dup.flatten();
  dup.saveAs(new File(OUT_PNG + 'Caja_' + NAMES[e] + '.png'), new PNGSaveOptions(), true, Extension.LOWERCASE);
  dup.close(SaveOptions.DONOTSAVECHANGES);
}
// Vista previa de toda la hoja (con guías)
G.visible = true;
var pv = doc.duplicate('preview', true);
pv.resizeImage(UnitValue(2400, 'px'), null, 300, ResampleMethod.BICUBIC);
var jo = new JPEGSaveOptions(); jo.quality = 9;
pv.saveAs(new File(OUT_PNG + 'Caja_hoja_completa.jpg'), jo, true, Extension.LOWERCASE);
pv.close(SaveOptions.DONOTSAVECHANGES);
doc.save();
doc.close(SaveOptions.DONOTSAVECHANGES);   // ya guardado; cerrado para poder regenerarlo sin conflictos

app.preferences.rulerUnits = oldRuler; app.preferences.typeUnits = oldType;
'ok';
