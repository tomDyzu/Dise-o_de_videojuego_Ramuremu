// ============================================================
//  Modern Coliseum — Pegatinas sueltas para una caja sin imprimir (Photoshop)
//  Solo tamaños de pegatina permitidos (16, 8, 6 y 4 cm de lado). Crea src/Caja_Pegatinas_Sueltas.psd:
//    Logo_16x16      tapa: logo, gancho y «EN DIRECTO»            · sin fondo (PNG transparente)
//                    también partido en 4 pegatinas de 8 × 8 (Logo_16x16_parte_N_*.png)
//    Logo_6x6        laterales: logo                              · sin fondo
//    XuanXi_6x6      lateral: logo de XuanXi Media en disco claro · sin fondo (pegatina redonda)
//    Ramuremu_4x4    tapa y lateral: logo de Ramuremu             · sin fondo
//    Documento 16×8  «documento filtrado» en 2 pegatinas de 8 × 8 que se juntan (con fondo de papel)
//  (Los iconos de 4 × 4 están en src/Export/Caja/Caja/graficos y el texto de detrás en las 4 pegatinas de 8 × 8.)
//  Exporta a src/Export/Caja/Pegatinas_sueltas/ (las del documento también con +3 mm en con_sangrado/).
//  Se ejecuta con generar_pegatinas_sueltas.ps1 (pega comun.jsx delante y define ROOT).
// ============================================================

var GFX = ROOT + '/Export/Caja/Caja/graficos/';
var LOGO_PSD = ROOT + '/Logos/Logo.psd';
var XUANXI = ROOT + '/Logos/YiXuan_Logo.PNG';
var OUT_PSD = ROOT + '/Caja_Pegatinas_Sueltas.psd';
var OUT = ROOT + '/Export/Caja/Pegatinas_sueltas/';

var oldRuler = app.preferences.rulerUnits, oldType = app.preferences.typeUnits;
app.preferences.rulerUnits = Units.PIXELS;
app.preferences.typeUnits = TypeUnits.POINTS;
app.displayDialogs = DialogModes.NO;

// x, y = esquina de la zona con sangrado en la hoja (cm). Sin bg = pegatina sin fondo.
var STK = [
  { key: 'Logo_16x16', label: 'LOGO · 16 × 16 cm (tapa) = 4 pegatinas de 8 × 8 · sin fondo', x: 1, y: 1, w: 16, h: 16 },
  { key: 'Documento_16x8', label: 'DOCUMENTO FILTRADO · 16 × 8 cm = 2 pegatinas de 8 × 8', x: 1, y: 18.6, w: 16, h: 8, bg: 'fondo_papel16x8' },
  { key: 'Logo_6x6', label: 'LOGO · 6 × 6 cm · sin fondo', x: 18.6, y: 1, w: 6, h: 6 },
  { key: 'XuanXi_6x6', label: 'XUANXI MEDIA · 6 × 6 cm · sin fondo', x: 18.6, y: 8.6, w: 6, h: 6 },
  { key: 'Ramuremu_4x4', label: 'RAMUREMU · 4 × 4 cm · sin fondo', x: 18.6, y: 16.2, w: 4, h: 4 }
];
var doc = app.documents.add(UnitValue(px(26.2), 'px'), UnitValue(px(28.2), 'px'), 300, 'Caja_Pegatinas_Sueltas', NewDocumentMode.RGB, DocumentFill.TRANSPARENT);

// Color de la caja, solo para ver las pegatinas sin fondo (no se exporta)
G = doc.layerSets.add(); G.name = 'Color de la caja (no imprimir)';
var CAJA = G;
box('Caja negra', 0, 0, px(26.2), px(28.2), '111418');

// ---------- Logo 16 × 16 (tapa) ----------
// Se pega como 4 pegatinas de 8 × 8, así que las uniones (u = 8 y v = 8) se colocan donde menos se notan:
// la horizontal cae en el hueco entre MODERN y COLISEUM (50 % del alto del logo) y la vertical en la
// columna con menos letra (51,2 % del ancho, medido en el PNG). Los textos se parten por un espacio.
beginFace(STK[0]);
var LOGO_H = 11.7, GAP_V = 0.50, GAP_U = 0.512;
var lgL = place('Logo Modern Coliseum', LOGO_PSD, 'Logo_MC', X(0.5), Y(2), px(15), px(LOGO_H));
var lb0 = B(lgL), sc = px(LOGO_H) / (lb0[3] - lb0[1]) * 100;
if (Math.abs(sc - 100) > 0.1) lgL.resize(sc, sc, AnchorPosition.TOPLEFT);
lb0 = B(lgL);
lgL.translate(X(8) - GAP_U * (lb0[2] - lb0[0]) - lb0[0], Y(8) - GAP_V * (lb0[3] - lb0[1]) - lb0[1]);
// «● EN | DIRECTO» arriba, como la mosca de «en directo» de la tele; la unión cae en el espacio
var enT = text('EN DIRECTO · EN', 'EN', X(7.88), Y(1.52), 11, 'Bahnschrift-Bold', 'ffffff', { align: 'right', tracking: 80 });
var drT = text('EN DIRECTO · DIRECTO', 'DIRECTO', X(8.12), Y(1.52), 11, 'Bahnschrift-Bold', 'ffffff', { tracking: 80 });
var eb = B(enT), db = B(drT);
var dotX = eb[0] - px(0.27);
var bg = box('EN DIRECTO · fondo', dotX - px(0.33), Y(0.85), db[2] + px(0.33), Y(1.7), COL.red);
var dl = dot('EN DIRECTO · punto', dotX, Y(1.275), px(0.11), 'ffffff');
bg.move(enT, ElementPlacement.PLACEAFTER);   // debajo de los dos textos (enT es el de más abajo)
// Gancho abajo, en dos mitades con la unión en el espacio entre «ELIGES» y «QUIÉN»
var g1 = text('Gancho · izq.', 'ELLOS LUCHAN. TÚ ELIGES', X(7.82), Y(15.05), 19, 'Bahnschrift-SemiBoldCondensed', COL.ink, { align: 'right', tracking: 60, maxW: px(7.2) });
var g2 = text('Gancho · der.', 'QUIÉN. EL MUNDO MIRA.', X(8.18), Y(15.05), 19, 'Bahnschrift-SemiBoldCondensed', COL.ink, { tracking: 60, maxW: px(7.2) });
var gs = Math.min(g1.textItem.size.as('pt'), g2.textItem.size.as('pt'));
g1.textItem.size = gs; g2.textItem.size = gs;

// ---------- Documento filtrado 16 × 8 (2 pegatinas de 8 × 8) ----------
// La unión queda en u = 8. El texto es monoespaciado (14 pt): en las tres líneas la unión cae
// dentro de un bloque tachado ███, así que si las dos mitades no casan al milímetro no se nota.
// La cabecera va partida (una parte en cada mitad) y el sello entero en la mitad derecha.
beginFace(STK[1]);
text('Doc · cabecera izq.', 'XUANXI MEDIA  ·  USO INTERNO', X(0.8), Y(1.3), 10, 'Consolas-Bold', 'b3242c', { tracking: 60 });
text('Doc · cabecera der.', 'NO EMITIR  ·  EXP. 2061-07', X(15.2), Y(1.3), 10, 'Consolas-Bold', 'b3242c', { align: 'right', tracking: 60 });
box('Doc · línea', X(0.8), Y(1.6), X(15.2), Y(1.6) + 5, '6b6355');
var DOC = [
  'ESTADO DE LOS CAMPEONES: ███████████████',
  'DROPS: DECIDIDOS POR ██████████, NO POR EL PÚBLICO.',
  'PROYECTO ████████████████████: EN CURSO.'
];
var docLines = [];
for (var i = 0; i < DOC.length; i++)
  docLines.push(text('Doc · línea ' + (i + 1), DOC[i], X(0.8), Y(2.95 + i * 1.06), 14, 'Consolas-Bold', COL.black));
text('Doc · pie', 'REF. MC-2061  ·  PÁG. 1/1', X(0.8), Y(7.0), 8, 'Consolas-Bold', '6b6355', { tracking: 40 });
var st = text('Sello · texto', 'CONFIDENCIAL', X(11.8), Y(6.55), 18, 'Bahnschrift-Bold', 'c0262e', { align: 'center', tracking: 120 });
var sb = B(st);
var sf = frame('Sello · marco', sb[0] - px(0.3), sb[1] - px(0.26), sb[2] + px(0.3), sb[3] + px(0.26), 'c0262e', 10);
st.rotate(-6, AnchorPosition.MIDDLECENTER); sf.rotate(-6, AnchorPosition.MIDDLECENTER);
st.opacity = 85; sf.opacity = 85;

// ---------- Logo 6 × 6 ----------
beginFace(STK[2]);
place('Logo Modern Coliseum', LOGO_PSD, 'Logo_MC', X(0.3), Y(0.3), px(5.4), px(5.4));

// ---------- XuanXi Media 6 × 6 (redonda) ----------
beginFace(STK[3]);
dot('Disco', X(3), Y(3), px(2.95), COL.ink);
place('Logo XuanXi Media', XUANXI, null, X(0.6), Y(0.6), px(4.8), px(4.8));

// ---------- Ramuremu 4 × 4 ----------
beginFace(STK[4]);
place('Logo Ramuremu', LOGO_PSD, 'Logo_Ramuremu', X(0.2), Y(0.2), px(3.6), px(3.6));

// ---------- Guías (no imprimir) ----------
G = doc.layerSets.add(); G.name = 'Guías (no imprimir)';
for (var n = 0; n < STK.length; n++) {
  F = STK[n];
  frame('Corte · ' + F.key, X(0) - 2, Y(0) - 2, X(F.w) + 2, Y(F.h) + 2, 'ff00ff', 4);
  text('Etiqueta · ' + F.key, F.label, px(F.x), px(F.y) - px(0.22), 9, 'Bahnschrift-SemiBold', 'aab4bf');
}
F = STK[0];
box('Logo · unión vertical', X(8) - 2, Y(0) - 2, X(8) + 2, Y(16) + 2, 'ff00ff');
box('Logo · unión horizontal', X(0) - 2, Y(8) - 2, X(16) + 2, Y(8) + 2, 'ff00ff');
F = STK[1];
box('Unión de las 2 pegatinas', X(8) - 2, Y(0) - 2, X(8) + 2, Y(8) + 2, 'ff00ff');
for (var h = 0; h < 2; h++)
  frame('Zona segura · documento ' + (h + 1), X(h * 8 + 0.4), Y(0.4), X(h * 8 + 7.6), Y(7.6), '00b7ff', 3);

// Comprobación: en qué carácter cae la unión en cada línea (debe ser un ███)
var seam = [];
for (var k = 0; k < docLines.length; k++) {
  var lb = B(docLines[k]), cw = (lb[2] - lb[0]) / DOC[k].length;
  var c = Math.floor((X(8) - lb[0]) / cw);
  seam.push('línea ' + (k + 1) + ': carácter ' + c + ' «' + DOC[k].charAt(c) + '»');
}

// ---------- Guardar y exportar ----------
doc.saveAs(new File(OUT_PSD), new PhotoshopSaveOptions(), false, Extension.LOWERCASE);
G.visible = false; CAJA.visible = false;
new Folder(OUT + 'con_sangrado').create();
for (var e = 0; e < STK.length; e++) {
  var s = STK[e];
  if (s.bg) continue;
  exportCropAlpha(OUT + s.key + '.png', s.x + BLEED, s.y + BLEED, s.w, s.h);
}
// Logo 16 × 16 también en 4 pegatinas de 8 × 8 (se juntan en la tapa)
var lg = STK[0], LP = [['1_arriba_izquierda', 0, 0], ['2_arriba_derecha', 8, 0], ['3_abajo_izquierda', 0, 8], ['4_abajo_derecha', 8, 8]];
for (var q = 0; q < 4; q++)
  exportCropAlpha(OUT + 'Logo_16x16_parte_' + LP[q][0] + '.png', lg.x + BLEED + LP[q][1], lg.y + BLEED + LP[q][2], 8, 8);
var d = STK[1];
exportCrop(OUT + 'Documento_16x8_completo.png', d.x + BLEED, d.y + BLEED, 16, 8);
exportCrop(OUT + 'Documento_1_izquierda.png', d.x + BLEED, d.y + BLEED, 8, 8);
exportCrop(OUT + 'Documento_2_derecha.png', d.x + BLEED + 8, d.y + BLEED, 8, 8);
exportCrop(OUT + 'con_sangrado/Documento_1_izquierda.png', d.x, d.y, 8 + 2 * BLEED, 8 + 2 * BLEED);
exportCrop(OUT + 'con_sangrado/Documento_2_derecha.png', d.x + 8, d.y, 8 + 2 * BLEED, 8 + 2 * BLEED);
G.visible = true; CAJA.visible = true;
var pv = doc.duplicate('preview', true);
pv.resizeImage(UnitValue(2000, 'px'), null, 300, ResampleMethod.BICUBIC);
var jo = new JPEGSaveOptions(); jo.quality = 9;
pv.saveAs(new File(OUT + 'Vista_previa_con_guias.jpg'), jo, true, Extension.LOWERCASE);
pv.close(SaveOptions.DONOTSAVECHANGES);
doc.save();
doc.close(SaveOptions.DONOTSAVECHANGES);

app.preferences.rulerUnits = oldRuler; app.preferences.typeUnits = oldType;
'ok · ' + seam.join(' · ');
