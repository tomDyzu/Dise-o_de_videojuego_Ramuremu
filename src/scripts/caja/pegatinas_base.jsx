// ============================================================
//  Modern Coliseum — Texto de detrás de la caja en pegatinas (Photoshop)
//  Crea src/Caja_Base_Pegatinas.psd: un cuadrado de 16 × 16 cm dividido en 4 pegatinas de 8 × 8 cm.
//  Sin fondo (PNG transparente): el texto va directamente sobre la caja negra.
//  Cada bloque de texto queda dentro de su pegatina (a 5 mm de sus bordes), así ninguna línea
//  se corta por la unión y no importa si se pegan un poco desalineadas.
//  Exporta a src/Export/Caja/Pegatinas_base/:
//    Pegatina_N_*.png   8 × 8 cm exactos, fondo transparente
//    Base_16x16.png     las 4 juntas, por si se imprime en una sola
//  Se ejecuta con generar_pegatinas.ps1 (pega comun.jsx delante y define ROOT).
// ============================================================

var GFX = ROOT + '/Export/Caja/Caja/graficos/';
var OUT_PSD = ROOT + '/Caja_Base_Pegatinas.psd';
var OUT = ROOT + '/Export/Caja/Pegatinas_base/';

var oldRuler = app.preferences.rulerUnits, oldType = app.preferences.typeUnits;
app.preferences.rulerUnits = Units.PIXELS;
app.preferences.typeUnits = TypeUnits.POINTS;
app.displayDialogs = DialogModes.NO;

// Hoja: 1 cm de margen alrededor del cuadrado con sangrado (16,6 cm)
var SHEET = 18.6;
var doc = app.documents.add(UnitValue(px(SHEET), 'px'), UnitValue(px(SHEET), 'px'), 300, 'Caja_Base_Pegatinas', NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
// Color de la caja, solo para ver el texto sin fondo (no se exporta)
G = doc.layerSets.add(); G.name = 'Color de la caja (no imprimir)';
var CAJA = G;
box('Caja negra', 0, 0, px(SHEET), px(SHEET), '111418');
F = { x: 1, y: 1 };

var TILES = [
  { n: 1, name: 'El_programa', label: 'PEGATINA 1 · EL PROGRAMA', tx: 0, ty: 0 },
  { n: 2, name: 'Tu_eliges', label: 'PEGATINA 2 · TÚ ELIGES QUIÉN', tx: 8, ty: 0 },
  { n: 3, name: 'Que_te_espera', label: 'PEGATINA 3 · QUÉ TE ESPERA', tx: 0, ty: 8 },
  { n: 4, name: 'Contenido', label: 'PEGATINA 4 · CONTENIDO', tx: 8, ty: 8 }
];
var T0;   // pegatina activa
function U(u) { return X(T0.tx + u); }   // cm dentro de la pegatina (0..8) → px de la hoja
function V(v) { return Y(T0.ty + v); }
function tile(i) { T0 = TILES[i]; G = doc.layerSets.add(); G.name = T0.label; }
var W = px(7);   // ancho útil: 8 cm menos 5 mm por lado

// ---------- 1 · El programa ----------
tile(0);
dot('Cabecera · punto', U(0.6), V(0.85), px(0.09), COL.red);
text('Cabecera', 'XUANXI MEDIA  ·  EMISIÓN 2061', U(0.8), V(0.95), 7, 'Consolas-Bold', COL.tealL, { tracking: 80, maxW: px(6.7) });
text('Título', 'EL MUNDO YA NO VE\rSERIES NI DEPORTES.', U(0.5), V(1.95), 22, 'Bahnschrift-BoldCondensed', COL.ink, { leading: 23, maxW: W });
text('Lore 1',
  'Año 2061. Todo el planeta ve MODERN\r' +
  'COLISEUM, el programa en directo más\r' +
  'visto de la historia. Cada temporada,\r' +
  'nueve concursantes entran en arenas\r' +
  'de hormigón y metal para luchar ante\r' +
  'millones de espectadores. Las balas son\r' +
  'reales. Las muertes también. Al ganador\r' +
  'le esperan fama, fortuna y libertad.',
  U(0.5), V(3.6), 9, 'Bahnschrift-Regular', COL.body, { leading: 12.2, maxW: W });

// ---------- 2 · Tú eliges quién ----------
tile(1);
dot('En directo · punto', U(0.6), V(0.85), px(0.09), COL.red);
text('En directo', 'EN DIRECTO', U(0.8), V(0.95), 7.5, 'Bahnschrift-Bold', COL.red, { tracking: 150 });
text('Título', 'TÚ ELIGES QUIÉN.', U(0.5), V(1.95), 22, 'Bahnschrift-BoldCondensed', COL.ink, { maxW: W });
text('Lore 2',
  'Eres un representante del programa:\r' +
  'eliges a tus luchadores, los mandas a\r' +
  'la arena y decides cuándo arriesgar.\r' +
  'Solo un equipo saldrá en la portada\r' +
  'de mañana.',
  U(0.5), V(2.85), 9, 'Bahnschrift-Regular', COL.body, { leading: 12.2, maxW: W });
text('Misterio', 'Pero hay algo que nunca\rsale en pantalla…', U(0.5), V(5.45), 13, 'Bahnschrift-SemiBold', COL.ink, { leading: 15, maxW: W });
var cens = text('Censurado · texto', 'NINGÚN CAMPEÓN HA ██████ A CASA.', U(0.75), V(6.93), 8.5, 'Consolas-Bold', COL.black, { tracking: 30, maxW: px(6.45) });
var cb = B(cens);
box('Censurado · papel', U(0.5), V(6.42), cb[2] + px(0.25), V(7.2), COL.paper).move(cens, ElementPlacement.PLACEAFTER);

// ---------- 3 · Qué te espera ----------
tile(2);
text('Cabecera', 'QUÉ TE ESPERA', U(0.5), V(0.95), 8, 'Bahnschrift-Bold', COL.tealL, { tracking: 220 });
var PTS = [
  ['9 LUCHADORES', 'Cada uno con sus propias habilidades.\rSe eligen por turnos en el draft.'],
  ['3 ARENAS', 'La Plaza, El Metro y El Foso:\rcada plató pide otra estrategia.'],
  ['DUELO Y DÚO', '1 contra 1 con 3 luchadores cada uno,\ro 2 contra 2 por equipos.']
];
for (var i = 0; i < 3; i++) {
  var b0 = 2.05 + i * 1.95;
  box('Marca · ' + PTS[i][0], U(0.5), V(b0 - 0.55), U(0.62), V(b0 + 0.98), COL.red);
  text('Punto · ' + PTS[i][0], PTS[i][0], U(0.85), V(b0), 17, 'Bahnschrift-BoldCondensed', COL.ink, { tracking: 40 });
  text('Punto · detalle ' + (i + 1), PTS[i][1], U(0.85), V(b0 + 0.5), 8.5, 'Bahnschrift-Regular', COL.body, { leading: 11.5, maxW: px(6.65) });
}

// ---------- 4 · Contenido ----------
tile(3);
text('Cabecera', 'CONTENIDO', U(0.5), V(0.95), 8, 'Bahnschrift-Bold', COL.tealL, { tracking: 220 });
box('Contenido · línea', U(0.5), V(1.4), U(0.5) + 5, V(5.1), COL.teal, 70);
text('Contenido · lista',
  '3 tableros de 39 × 39 cm\r91 cartas\r4 fichas de personaje\r10 dados de 6 caras\r' +
  '4 contadores de vida\r1 contador de rondas\r2 marcadores de drop\r1 reglamento',
  U(0.85), V(1.75), 9, 'Bahnschrift-Regular', COL.body, { leading: 13, maxW: px(6.65) });
box('Separador', U(0.5), V(5.6), U(7.5), V(5.6) + 4, COL.teal, 70);
text('Información', '2 o 4 jugadores  ·  14+ años  ·  40+ min', U(0.5), V(6.3), 9.5, 'Bahnschrift-Bold', COL.ink, { tracking: 40, maxW: W });
text('Autoría', 'Un juego de Ramuremu', U(0.5), V(6.95), 7.5, 'Bahnschrift-Regular', COL.tealL);

// ---------- Guías (no imprimir) ----------
G = doc.layerSets.add(); G.name = 'Guías (no imprimir)';
for (var k = 0; k < 4; k++) {
  T0 = TILES[k];
  frame('Corte · pegatina ' + T0.n, U(0) - 2, V(0) - 2, U(8) + 2, V(8) + 2, 'ff00ff', 4);
  frame('Zona segura · pegatina ' + T0.n, U(0.5), V(0.5), U(7.5), V(7.5), '00b7ff', 3);
}
F = { x: 1, y: 1 };
text('Etiqueta', 'TEXTO DE DETRÁS · 16 × 16 cm = 4 pegatinas de 8 × 8 cm · sin fondo', px(1), px(0.75), 10, 'Bahnschrift-SemiBold', 'aab4bf');

// ---------- Guardar y exportar ----------
doc.saveAs(new File(OUT_PSD), new PhotoshopSaveOptions(), false, Extension.LOWERCASE);
G.visible = false; CAJA.visible = false;
var O = 1 + BLEED;   // esquina del cuadrado de 16 cm en la hoja (cm)
for (var e = 0; e < 4; e++) {
  var t = TILES[e], fn = 'Pegatina_' + t.n + '_' + t.name + '.png';
  exportCropAlpha(OUT + fn, O + t.tx, O + t.ty, 8, 8);
}
exportCropAlpha(OUT + 'Base_16x16.png', O, O, 16, 16);
G.visible = true; CAJA.visible = true;
var pv = doc.duplicate('preview', true);
pv.resizeImage(UnitValue(2000, 'px'), null, 300, ResampleMethod.BICUBIC);
var jo = new JPEGSaveOptions(); jo.quality = 9;
pv.saveAs(new File(OUT + 'Vista_previa_con_guias.jpg'), jo, true, Extension.LOWERCASE);
pv.close(SaveOptions.DONOTSAVECHANGES);
doc.save();
doc.close(SaveOptions.DONOTSAVECHANGES);

app.preferences.rulerUnits = oldRuler; app.preferences.typeUnits = oldType;
'ok';
