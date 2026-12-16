// ============================================================
//  Modern Coliseum — Cartas de personaje (Photoshop)
//  Construye en Cartas_Ramuremu.psd dos grupos por personaje:
//    "Carta_<Nombre>_delante": arte, nombre y cita
//    "Carta_<Nombre>_detras":  cara (icono), nombre, HP y habilidades con iconos de src/Elements
//  Tamaño de imprenta: 62 × 87 mm al corte + 3 mm de sangrado por lado = 68 × 93 mm
//  (a 508 ppp = 1360 × 1860 px). Se dibujan guías de corte y de zona segura.
//  Se ejecuta desde PowerShell con DoJavaScript; antes se definen ROOT y CHAR.
//  Del frente se conservan el objeto inteligente del arte y la capa de texto de la cita
//  que ya haya en el PSD (con sus estilos); si no existen, se crean desde CARDS.
// ============================================================

var CARDS = {
  LowTea: {
    hp: 12,
    art: 'Personajes/LowTea.PNG',
    face: { file: 'Personajes/LowTea.PNG', crop: [310, 285, 770, 745] },   // recorte cuadrado de la cara
    quote: '« Quelle honte! Me he quedado\rcon ganas de más, seras mi\rsiguiente merveilleux dessert ? »',
    // Tema blanco con amarillo (el naranja es de Powder), acentos carmesí (vestido y rubíes)
    theme: {
      bg: 'ffffff', bg2: 'fbf3d2',          // degradado del fondo (arriba → abajo)
      gold: 'e6c012', goldSoft: 'faeaa0',   // filetes / rayos
      title: '7d1626', text: '2a2330',      // títulos y nombre / texto
      panel: 'ffffff', panelLine: 'efd772', sep: 'f4e9b8',
      faceBg: 'fdf6d8', foot: 'b89a0c'
    },
    // Cada habilidad: título y líneas. En las líneas, {i:'Icono'} pone un PNG de Elements en lugar de una palabra.
    abilities: [
      { title: 'Clasista', lines: [['No equipa', { i: 'Vest' }, 'ni', { i: 'Backbag' }, 'de nivel 1.']] },
      { title: 'Elegancia suprema', lines: [['Al recibir', { i: 'Attack' }, 'tira un', { i: 'Dice' }, ': con 5–6'],
                                            ['lo esquiva y se cura 5', { i: 'Heart' }, '.']] },
      { title: 'Mano oculta', lines: [['Gasta un', { i: 'Dice' }, 'guardado y pon su valor'],
                                      ['en tu otro', { i: 'Dice' }, 'o en uno de un rival.']] },
    ],
    duo: { title: 'Gentileza', lines: [['Cuando esquivas, tu aliado también'],
                                       ['se cura 5', { i: 'Heart' }, '.']] },
  },
};

// Medidas (px a 508 ppp: 20 px = 1 mm)
var CW = 1360, CH = 1860;       // con sangrado
var BLEED = 60;                 // 3 mm → línea de corte
var SAFE = 120;                 // 3 mm dentro del corte → zona segura
var F1 = 108, F2 = 124;         // filete exterior e interior (distancia al borde del documento)
var M = 150;                    // margen del contenido

function buildCard(ROOT, CHAR) {
  var C = CARDS[CHAR];
  if (!C) return 'No hay datos para ' + CHAR;
  app.displayDialogs = DialogModes.NO;
  var oldRU = app.preferences.rulerUnits, oldTU = app.preferences.typeUnits;
  app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.PIXELS;

  var doc = app.open(new File(ROOT + 'Cartas_Ramuremu.psd'));
  var RES = doc.resolution;
  // A 72 ppp, 1 pt de texto = 1 px: así los tamaños son exactos. Al final se vuelve a la resolución original (sin remuestrear).
  doc.resizeImage(undefined, undefined, 72, ResampleMethod.NONE);
  if (doc.width.as('px') !== CW || doc.height.as('px') !== CH)
    doc.resizeCanvas(UnitValue(CW, 'px'), UnitValue(CH, 'px'), AnchorPosition.MIDDLECENTER);
  var W = CW, H = CH, T = C.theme, G;

  function col(hex) { var c = new SolidColor(); c.rgb.hexValue = hex; return c; }
  function B(l) { var b = l.bounds; return [b[0].as('px'), b[1].as('px'), b[2].as('px'), b[3].as('px')]; }
  function findSet(name) { try { return doc.layerSets.getByName(name); } catch (e) { return null; } }
  function newLayer(name) { var l = G.artLayers.add(); l.name = name; doc.activeLayer = l; return l; }
  function selRect(x1, y1, x2, y2, radius) {
    doc.selection.select([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
    if (radius) doc.selection.smooth(radius);
  }
  function box(name, x1, y1, x2, y2, fill, stroke, sw, radius) {
    var l = newLayer(name);
    selRect(x1, y1, x2, y2, radius);
    if (fill) doc.selection.fill(col(fill));
    if (stroke) doc.selection.stroke(col(stroke), sw, StrokeLocation.INSIDE);
    doc.selection.deselect();
    return l;
  }
  function shadow(x1, y1, x2, y2, radius, blur, opacity, dy) {
    var l = box('Sombra', x1, y1 + dy, x2, y2 + dy, '3a2a10', null, 0, radius);
    l.applyGaussianBlur(blur); l.opacity = opacity;
    return l;
  }
  function diamond(name, cx, cy, r, fill, inner) {
    var l = newLayer(name);
    doc.selection.select([[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
    doc.selection.fill(col(fill));
    if (inner) {
      var q = r * 0.45;
      doc.selection.select([[cx, cy - q], [cx + q, cy], [cx, cy + q], [cx - q, cy]]);
      doc.selection.fill(col(inner));
    }
    doc.selection.deselect();
    return l;
  }
  function fontName(bold) {
    var n = bold ? 'Tahoma-Bold' : 'Tahoma';
    try { app.fonts.getByName(n); return n; } catch (e) { return 'Tahoma'; }
  }
  function text(name, str, x, y, size, bold, hex, opt) {
    var l = newLayer(name); l.kind = LayerKind.TEXT;
    var t = l.textItem;
    t.contents = str; t.font = fontName(bold); t.size = size; t.color = col(hex);
    if (opt && opt.center) t.justification = Justification.CENTER;
    if (opt && opt.tracking) t.tracking = opt.tracking;
    t.position = [x, y];
    return l;
  }
  // Texto que se reduce si no cabe en maxW
  function fitText(l, maxW) {
    var b = B(l), w = b[2] - b[0];
    if (w > maxW) l.textItem.size = l.textItem.size.as('px') * maxW / w;
  }
  // ---- Estilos de capa (quedan editables en Photoshop) ----
  function s(k) { return charIDToTypeID(k); }
  function rgbDesc(hex) {
    var c = new ActionDescriptor(), rgb = col(hex).rgb;
    c.putDouble(s('Rd  '), rgb.red); c.putDouble(s('Grn '), rgb.green); c.putDouble(s('Bl  '), rgb.blue);
    return c;
  }
  function setFx(layer, key, fxDesc) {
    doc.activeLayer = layer;
    var desc = new ActionDescriptor(), ref = new ActionReference();
    ref.putProperty(s('Prpr'), s('Lefx')); ref.putEnumerated(s('Lyr '), s('Ordn'), s('Trgt'));
    desc.putReference(s('null'), ref);
    var fx = new ActionDescriptor(); fx.putUnitDouble(s('Scl '), s('#Prc'), 100);
    fx.putObject(s(key), s(key), fxDesc);
    desc.putObject(s('T   '), s('Lefx'), fx);
    executeAction(s('setd'), desc, DialogModes.NO);
  }
  function strokeFx(layer, px, hex) {
    var st = new ActionDescriptor();
    st.putBoolean(s('enab'), true);
    st.putEnumerated(s('Styl'), s('FStl'), s('OutF'));
    st.putEnumerated(s('PntT'), s('FrFl'), s('SClr'));
    st.putEnumerated(s('Md  '), s('BlnM'), s('Nrml'));
    st.putUnitDouble(s('Opct'), s('#Prc'), 100);
    st.putUnitDouble(s('Sz  '), s('#Pxl'), px);
    st.putObject(s('Clr '), s('RGBC'), rgbDesc(hex));
    setFx(layer, 'FrFX', st);
  }
  function gradFx(layer, angle, hexA, hexB) {
    var g = new ActionDescriptor();
    g.putBoolean(s('enab'), true);
    g.putEnumerated(s('Md  '), s('BlnM'), s('Nrml'));
    g.putUnitDouble(s('Opct'), s('#Prc'), 100);
    var grad = new ActionDescriptor();
    grad.putString(s('Nm  '), 'Perla');
    grad.putEnumerated(s('GrdF'), s('GrdF'), s('CstS'));
    grad.putDouble(s('Intr'), 4096);
    var cl = new ActionList(), tl = new ActionList(), hexes = [hexA, hexB];
    for (var i = 0; i < 2; i++) {
      var st = new ActionDescriptor();
      st.putObject(s('Clr '), s('RGBC'), rgbDesc(hexes[i]));
      st.putEnumerated(s('Type'), s('Clry'), s('UsrS'));
      st.putInteger(s('Lctn'), i * 4096); st.putInteger(s('Mdpn'), 50);
      cl.putObject(s('Clrt'), st);
      var tr = new ActionDescriptor();
      tr.putUnitDouble(s('Opct'), s('#Prc'), 100);
      tr.putInteger(s('Lctn'), i * 4096); tr.putInteger(s('Mdpn'), 50);
      tl.putObject(s('TrnS'), tr);
    }
    grad.putList(s('Clrs'), cl); grad.putList(s('Trns'), tl);
    g.putObject(s('Grad'), s('Grdn'), grad);
    g.putUnitDouble(s('Angl'), s('#Ang'), angle);
    g.putEnumerated(s('Type'), s('GrdT'), s('Lnr '));
    g.putBoolean(s('Rvrs'), false); g.putBoolean(s('Algn'), true);
    g.putUnitDouble(s('Scl '), s('#Prc'), 100);
    setFx(layer, 'GrFl', g);
  }
  // ---- Imágenes ----
  function openCopy(file, crop) {
    var src = app.open(new File(file));
    if (crop) src.crop([UnitValue(crop[0], 'px'), UnitValue(crop[1], 'px'), UnitValue(crop[2], 'px'), UnitValue(crop[3], 'px')]);
    if (src.layers.length > 1) src.flatten();
    var d = src.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
    src.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
    d.move(G, ElementPlacement.PLACEATBEGINNING);
    return d;
  }
  function fit(l, x, y, size) {           // escala para que quepa en un cuadrado y lo centra
    var b = B(l), w = b[2] - b[0], h = b[3] - b[1], sc = size / Math.max(w, h) * 100;
    l.resize(sc, sc, AnchorPosition.TOPLEFT);
    b = B(l);
    l.translate(x + (size - (b[2] - b[0])) / 2 - b[0], y + (size - (b[3] - b[1])) / 2 - b[1]);
  }
  function icon(name, x, y, size) { var l = openCopy(ROOT + 'Elements/' + name + '.png'); l.name = 'icono ' + name; fit(l, x, y, size); return l; }
  function placeSmart(file) {             // coloca un PNG como objeto inteligente incrustado
    var d = new ActionDescriptor();
    d.putPath(s('null'), new File(file));
    d.putEnumerated(s('FTcs'), s('QCSt'), s('Qcsa'));
    executeAction(s('Plc '), d, DialogModes.NO);
    return doc.activeLayer;
  }

  // ---- Elementos comunes de las dos caras ----
  function background(extra) {
    var bg = box('Fondo carta', 0, 0, W, H, T.bg);
    gradFx(bg, -90, T.bg, T.bg2);
    if (extra) extra();
    box('Filete exterior', F1, F1, W - F1, H - F1, null, T.gold, 5, 0);
    box('Filete interior', F2, F2, W - F2, H - F2, null, T.gold, 2, 0);
    diamond('Esquina', F1 + 3, F1 + 3, 24, T.gold, T.bg);
    diamond('Esquina', W - F1 - 3, F1 + 3, 24, T.gold, T.bg);
    diamond('Esquina', F1 + 3, H - F1 - 3, 24, T.gold, T.bg2);
    diamond('Esquina', W - F1 - 3, H - F1 - 3, 24, T.gold, T.bg2);
  }
  function footer() {
    var fy = H - F1 - 2;                              // sobre el filete inferior
    var ft = text('Pie', 'MODERN COLISEUM', W / 2 + 7, fy + 9, 24, true, T.foot, { center: true, tracking: 600 });
    var b = B(ft), pad = 30;
    var pill = box('Pie fondo', b[0] - pad, fy - 22, b[2] - 14 + pad, fy + 22, 'ffffff', T.gold, 3, 22);
    pill.move(ft, ElementPlacement.PLACEAFTER);
  }

  // ---- Lo que se conserva del frente anterior (arte y cita del usuario) ----
  var oldFront = findSet('Carta_' + CHAR + '_delante');
  var keepArt = null, keepQuote = null;
  if (oldFront) {
    for (var i = oldFront.artLayers.length - 1; i >= 0; i--) {
      var l = oldFront.artLayers[i];
      if (!keepArt && l.kind === LayerKind.SMARTOBJECT) keepArt = l;
      else if (!keepQuote && l.kind === LayerKind.TEXT && l.name !== 'Nombre' && l.name !== 'Pie') keepQuote = l;
    }
    if (keepArt) keepArt.move(oldFront, ElementPlacement.PLACEBEFORE);
    if (keepQuote) keepQuote.move(oldFront, ElementPlacement.PLACEBEFORE);
    oldFront.remove();
  }
  var oldNames = ['Carta_' + CHAR + '_detras', 'Carta_' + CHAR, 'Ejemplo_P'];
  for (var i = 0; i < oldNames.length; i++) { var o = findSet(oldNames[i]); if (o) o.remove(); }

  // Capa "Fondo" del documento en blanco
  try { var bgl = doc.backgroundLayer; doc.activeLayer = bgl; doc.selection.selectAll(); doc.selection.fill(col('ffffff')); doc.selection.deselect(); } catch (e) {}

  // =================== DETRÁS: información ===================
  G = doc.layerSets.add(); G.name = 'Carta_' + CHAR + '_detras';
  background();

  var FX = M, FY = M, FS = 240, FB = 10;
  shadow(FX, FY, FX + FS, FY + FS, 26, 10, 22, 6);
  box('Cara marco', FX, FY, FX + FS, FY + FS, T.gold, null, 0, 26);
  box('Cara fondo', FX + FB, FY + FB, FX + FS - FB, FY + FS - FB, T.faceBg, null, 0, 18);
  var face = openCopy(ROOT + C.face.file, C.face.crop); face.name = 'Cara ' + CHAR;
  fit(face, FX + FB, FY + FB, FS - 2 * FB);
  face.grouped = true;                        // máscara de recorte sobre "Cara fondo" (esquinas redondeadas)

  var HS = 236, HX = W - M - HS + 6, HY = FY + 2;
  var nm = text('Nombre', CHAR, FX + FS + 40, FY + FS / 2 + 38, 108, true, T.title);
  fitText(nm, HX - (FX + FS + 40) - 20);
  icon('Heart', HX, HY, HS);
  var hpL = text('HP', String(C.hp), HX + HS / 2 + 4, HY + HS * 0.66, 98, true, 'ffffff', { center: true });
  strokeFx(hpL, 7, '2a0000');

  box('Línea cabecera', M, FY + FS + 32, W - M, FY + FS + 36, T.gold);
  diamond('Línea adorno', W / 2, FY + FS + 34, 14, T.gold, T.bg);

  var PX1 = M, PY1 = FY + FS + 62, PX2 = W - M, PY2 = H - F1 - 50;
  shadow(PX1, PY1, PX2, PY2, 28, 14, 18, 6);
  box('Panel', PX1, PY1, PX2, PY2, T.panel, T.panelLine, 3, 28);

  var TS = 58, BS = 48, LH = 76, IS = 68, GAP = 14;   // título, texto, interlineado, icono, separación
  var X0 = PX1 + 46;
  function richLine(tokens, x, base) {
    var cx = x;
    for (var k = 0; k < tokens.length; k++) {
      var tk = tokens[k];
      if (typeof tk === 'string') {
        var punct = /^[:.,;]/.test(tk);
        var sx = (k === 0) ? cx : cx + (punct ? 2 : GAP);
        var l = text('texto', tk, sx, base, BS, false, T.text);
        cx = B(l)[2];
      } else {
        var ix = (k === 0) ? cx : cx + GAP;
        icon(tk.i, ix, base - IS * 0.78, IS);
        cx = ix + IS;
      }
    }
  }
  function blockHeight(a, duo) { return (duo ? 64 : 0) + TS + a.lines.length * LH; }

  var blocks = C.abilities.slice(0);
  var total = 0; for (var i = 0; i < blocks.length; i++) total += blockHeight(blocks[i]);
  if (C.duo) total += blockHeight(C.duo, true);
  var n = blocks.length + (C.duo ? 1 : 0);
  var top = PY1 + 48, bottom = PY2 - 46;
  var gap = Math.max(40, (bottom - top - total) / (n - 1));

  var y = top;
  function drawAbility(a, duo) {
    if (duo) {
      box('Etiqueta 2v2', X0, y, X0 + 156, y + 48, T.title, null, 0, 10);
      text('2 VS 2', '2 VS 2', X0 + 78, y + 34, 28, true, 'ffffff', { center: true, tracking: 120 });
      y += 64;
    }
    text('Habilidad ' + a.title, a.title, X0, y + TS * 0.82, TS, true, T.title);
    y += TS;
    for (var j = 0; j < a.lines.length; j++) { richLine(a.lines[j], X0, y + LH * 0.72); y += LH; }
  }
  for (var i = 0; i < blocks.length; i++) {
    drawAbility(blocks[i]);
    if (i < n - 1) {
      var sy = Math.round(y + gap / 2);
      var isDuoNext = (i === blocks.length - 1 && C.duo);
      if (isDuoNext) {
        box('Separador dúo', X0, sy - 2, PX2 - 46, sy + 2, T.gold);
        diamond('Separador adorno', (X0 + PX2 - 46) / 2, sy, 12, T.gold, T.panel);
      } else box('Separador', X0, sy - 1, PX2 - 46, sy + 1, T.sep);
      y += gap;
    }
  }
  if (C.duo) drawAbility(C.duo, true);
  footer();

  // =================== DELANTE: arte ===================
  G = doc.layerSets.add(); G.name = 'Carta_' + CHAR + '_delante';
  var RX = W / 2, RY = 600;                     // centro de los rayos (detrás de la cabeza)
  background(function () {
    var r = newLayer('Rayos'), N = 32, R = 2400;
    for (var k = 0; k < N; k++) {
      var a1 = (k / N) * 2 * Math.PI, a2 = ((k + 0.5) / N) * 2 * Math.PI;
      doc.selection.select([[RX, RY], [RX + R * Math.cos(a1), RY + R * Math.sin(a1)], [RX + R * Math.cos(a2), RY + R * Math.sin(a2)]],
        k ? SelectionType.EXTEND : SelectionType.REPLACE);
    }
    doc.selection.fill(col(T.goldSoft));
    selRect(F2, F2, W - F2, H - F2); doc.selection.invert(); doc.selection.clear(); doc.selection.deselect();
    r.opacity = 55;
    var h = newLayer('Halo');
    var el = [];
    for (var k = 0; k < 72; k++) el.push([RX + 430 * Math.cos(k * Math.PI / 36), RY + 470 * Math.sin(k * Math.PI / 36)]);
    doc.selection.select(el); doc.selection.feather(150);
    doc.selection.fill(col('ffffff')); doc.selection.deselect();
    h.opacity = 90;
  });

  // Arte: se escala para caber en 1040 × 1310 apoyado abajo (el corte inferior queda bajo la placa)
  var art = keepArt;
  if (art) { art.move(G, ElementPlacement.PLACEATBEGINNING); }
  else { art = placeSmart(ROOT + C.art); art.move(G, ElementPlacement.PLACEATBEGINNING); }
  art.name = 'Arte ' + CHAR;
  var ab = B(art), aw = ab[2] - ab[0], ah = ab[3] - ab[1];
  var sc = Math.min(1040 / aw, 1310 / ah) * 100;
  art.resize(sc, sc, AnchorPosition.TOPLEFT);
  ab = B(art);
  art.translate(W / 2 - (ab[0] + ab[2]) / 2, 1480 - ab[3]);
  doc.activeLayer = art;

  // Insignia con el logo
  var LB = M, LS = 190;
  shadow(LB, LB, LB + LS, LB + LS, 24, 10, 22, 5);
  box('Logo fondo', LB, LB, LB + LS, LB + LS, 'ffffff', T.gold, 4, 24);
  var logo = openCopy(ROOT + 'Logos/MC_Logo.png', [120, 130, 960, 870]); logo.name = 'Logo MC';
  fit(logo, LB + 14, LB + 14, LS - 28);

  // Placa inferior con nombre y cita
  var PL1 = 168, PL2 = W - 168, PT = 1384, PB = H - F1 - 46;
  shadow(PL1, PT, PL2, PB, 26, 16, 22, 8);
  var plate = box('Placa', PL1, PT, PL2, PB, 'ffffff', T.gold, 3, 26);
  plate.opacity = 94;

  var nmF = text('Nombre', CHAR, W / 2, PT + 38, 104, true, T.title, { center: true });
  fitText(nmF, PL2 - PL1 - 200);
  var nb = B(nmF), bw = (nb[2] - nb[0]) / 2 + 70;
  var ban = box('Nombre fondo', W / 2 - bw, PT - 66, W / 2 + bw, PT + 66, 'ffffff', T.gold, 5, 18);
  var bsh = shadow(W / 2 - bw, PT - 66, W / 2 + bw, PT + 66, 18, 10, 20, 5);
  ban.move(nmF, ElementPlacement.PLACEAFTER); bsh.move(ban, ElementPlacement.PLACEAFTER);
  doc.activeLayer = nmF;
  diamond('Nombre adorno', W / 2 - bw - 30, PT, 16, T.gold, 'ffffff');
  diamond('Nombre adorno', W / 2 + bw + 30, PT, 16, T.gold, 'ffffff');
  box('Nombre línea', PL1 + 40, PT - 1, W / 2 - bw - 52, PT + 2, T.gold);
  box('Nombre línea', W / 2 + bw + 52, PT - 1, PL2 - 40, PT + 2, T.gold);

  var q = keepQuote;
  if (q) { q.move(G, ElementPlacement.PLACEATBEGINNING); }
  else {
    q = text('Cita', C.quote, W / 2, 0, 46, false, T.text, { center: true });
  }
  q.name = 'Cita';
  try { q.textItem.color = col(T.text); } catch (e) {}
  var qb = B(q), qcy = (PT + 70 + PB) / 2;
  q.translate(W / 2 - (qb[0] + qb[2]) / 2, qcy - (qb[1] + qb[3]) / 2);
  doc.activeLayer = q;
  footer();

  // ---- Guías: corte (3 mm) y zona segura ----
  try {
    doc.guides.removeAll();
    var gv = [BLEED, W - BLEED, SAFE, W - SAFE], gh = [BLEED, H - BLEED, SAFE, H - SAFE];
    for (var i = 0; i < 4; i++) {
      doc.guides.add(Direction.VERTICAL, UnitValue(gv[i], 'px'));
      doc.guides.add(Direction.HORIZONTAL, UnitValue(gh[i], 'px'));
    }
  } catch (e) {}

  // ---- Guardar y exportar cada cara (con sangrado) ----
  doc.resizeImage(undefined, undefined, RES, ResampleMethod.NONE);
  doc.save();
  var outDir = new Folder(ROOT + 'Export'); if (!outDir.exists) outDir.create();
  var faces = ['delante', 'detras'], sets = [], res = [];
  for (var i = 0; i < doc.layerSets.length; i++) sets.push(doc.layerSets[i]);
  for (var f = 0; f < faces.length; f++) {
    var want = 'Carta_' + CHAR + '_' + faces[f];
    for (var i = 0; i < sets.length; i++) sets[i].visible = (sets[i].name === want);
    var png = new File(ROOT + 'Export/Carta_' + CHAR + '_' + faces[f] + '.png');
    doc.saveAs(png, new PNGSaveOptions(), true, Extension.LOWERCASE);
    res.push(png.fsName);
  }
  doc.close(SaveOptions.DONOTSAVECHANGES);   // el PSD ya está guardado con las dos caras visibles
  app.preferences.rulerUnits = oldRU; app.preferences.typeUnits = oldTU;
  return 'ok\n' + res.join('\n');
}

// Si el PSD quedó abierto de una ejecución fallida, se cierra sin guardar antes de empezar
function closePsd(ROOT) {
  var target = new File(ROOT + 'Cartas_Ramuremu.psd').fsName.toLowerCase();
  for (var i = app.documents.length - 1; i >= 0; i--) {
    try { if (app.documents[i].fullName.fsName.toLowerCase() === target) app.documents[i].close(SaveOptions.DONOTSAVECHANGES); } catch (e) {}
  }
}
closePsd(ROOT);
try { buildCard(ROOT, CHAR); } catch (e) { closePsd(ROOT); 'ERROR linea ' + e.line + ': ' + e.message; }
