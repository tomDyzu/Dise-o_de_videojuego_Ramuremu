// ============================================================
//  Modern Coliseum — Carta de información de personaje (Photoshop)
//  Crea un grupo "Carta_<Nombre>" en Cartas_Ramuremu.psd con:
//  cara (icono), nombre, HP en el corazón y habilidades con iconos de src/Elements.
//  Se ejecuta desde PowerShell con DoJavaScript; antes se definen ROOT y CHAR.
// ============================================================

var CARDS = {
  LowTea: {
    hp: 16,
    face: { file: 'Personajes/LowTea.PNG', crop: [310, 285, 770, 745] },   // recorte cuadrado de la cara
    theme: { dark: '3b0a6e', mid: 'a070dd', light: 'f3eefa', line: 'cdb9ea', accent: 'c9a24a' },
    // Cada habilidad: título y líneas. En las líneas, {i:'Icono'} pone un PNG de Elements en lugar de una palabra.
    abilities: [
      { title: 'Clasista', lines: [['No equipa', { i: 'Vest' }, 'ni', { i: 'Backbag' }, 'de nivel 1.']] },
      { title: 'Elegancia suprema', lines: [['Al recibir', { i: 'Attack' }, 'tira un', { i: 'Dice' }, ': con 5–6'],
                                            ['lo esquiva y se cura 5', { i: 'Heart' }, '.']] },
      { title: 'Mano oculta', lines: [['1 vez por turno, copia el valor'],
                                      ['de un', { i: 'Dice' }, 'guardado en el otro', { i: 'Dice' }, '.']] },
    ],
    duo: { title: 'Gentileza', lines: [['Cuando esquivas, tu aliado también'],
                                       ['se cura 5', { i: 'Heart' }, '.']] },
  },
};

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

  try { doc.layerSets.getByName('Carta_' + CHAR).remove(); } catch (e) {}
  try { doc.layerSets.getByName('Ejemplo_P').visible = false; } catch (e) {}
  var G = doc.layerSets.add(); G.name = 'Carta_' + CHAR;
  var T = C.theme, W = doc.width.as('px'), H = doc.height.as('px');

  function col(hex) { var c = new SolidColor(); c.rgb.hexValue = hex; return c; }
  function B(l) { var b = l.bounds; return [b[0].as('px'), b[1].as('px'), b[2].as('px'), b[3].as('px')]; }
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
  // Estilo de capa: contorno exterior (queda editable en Photoshop)
  function strokeFx(layer, px, hex) {
    doc.activeLayer = layer;
    var s = function (k) { return charIDToTypeID(k); };
    var desc = new ActionDescriptor(), ref = new ActionReference();
    ref.putProperty(s('Prpr'), s('Lefx')); ref.putEnumerated(s('Lyr '), s('Ordn'), s('Trgt'));
    desc.putReference(s('null'), ref);
    var fx = new ActionDescriptor(); fx.putUnitDouble(s('Scl '), s('#Prc'), 100);
    var st = new ActionDescriptor();
    st.putBoolean(s('enab'), true);
    st.putEnumerated(s('Styl'), s('FStl'), s('OutF'));
    st.putEnumerated(s('PntT'), s('FrFl'), s('SClr'));
    st.putEnumerated(s('Md  '), s('BlnM'), s('Nrml'));
    st.putUnitDouble(s('Opct'), s('#Prc'), 100);
    st.putUnitDouble(s('Sz  '), s('#Pxl'), px);
    var c = new ActionDescriptor(), rgb = col(hex).rgb;
    c.putDouble(s('Rd  '), rgb.red); c.putDouble(s('Grn '), rgb.green); c.putDouble(s('Bl  '), rgb.blue);
    st.putObject(s('Clr '), s('RGBC'), c);
    fx.putObject(s('FrFX'), s('FrFX'), st);
    desc.putObject(s('T   '), s('Lefx'), fx);
    executeAction(s('setd'), desc, DialogModes.NO);
  }
  function placePng(file, name) {
    var src = app.open(new File(file));
    var d = src.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
    src.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
    d.move(G, ElementPlacement.PLACEATBEGINNING); d.name = name;
    return d;
  }
  function fit(l, x, y, size) {           // escala para que quepa en un cuadrado y lo centra
    var b = B(l), w = b[2] - b[0], h = b[3] - b[1], s = size / Math.max(w, h) * 100;
    l.resize(s, s, AnchorPosition.TOPLEFT);
    b = B(l);
    l.translate(x + (size - (b[2] - b[0])) / 2 - b[0], y + (size - (b[3] - b[1])) / 2 - b[1]);
  }
  function icon(name, x, y, size) { var l = placePng(ROOT + 'Elements/' + name + '.png', 'icono ' + name); fit(l, x, y, size); return l; }

  // ---------- Fondo y marco ----------
  box('Fondo carta', 0, 0, W, H, 'fffdf8');
  box('Marco', 10, 10, W - 10, H - 10, null, T.dark, 14, 40);
  box('Filete', 30, 30, W - 30, H - 30, null, T.accent, 3, 28);

  // ---------- Cabecera: cara, nombre, HP ----------
  var FX = 56, FY = 56, FS = 236, FB = 14;   // posición, tamaño y grosor del marco de la cara
  box('Cara marco', FX, FY, FX + FS, FY + FS, T.dark, null, 0, 26);
  var inner = box('Cara fondo', FX + FB, FY + FB, FX + FS - FB, FY + FS - FB, T.mid, null, 0, 18);
  var src = app.open(new File(ROOT + C.face.file));
  var cr = C.face.crop;
  src.crop([UnitValue(cr[0], 'px'), UnitValue(cr[1], 'px'), UnitValue(cr[2], 'px'), UnitValue(cr[3], 'px')]);
  var face = src.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
  src.close(SaveOptions.DONOTSAVECHANGES);
  app.activeDocument = doc;
  face.move(G, ElementPlacement.PLACEATBEGINNING); face.name = 'Cara ' + CHAR;
  fit(face, FX + FB, FY + FB, FS - 2 * FB);
  face.grouped = true;                        // máscara de recorte sobre "Cara fondo" (esquinas redondeadas)

  text('Nombre', CHAR, FX + FS + 34, 176, 104, true, T.dark);
  text('Subtítulo', 'MODERN COLISEUM', FX + FS + 38, 236, 26, false, '8a7aa3', { tracking: 400 });

  var HX = 800, HY = 50, HS = 232;
  icon('Heart', HX, HY, HS);
  var cx = HX + HS / 2;
  var hpL = text('HP', String(C.hp), cx + 4, HY + HS * 0.66, 96, true, 'ffffff', { center: true });
  strokeFx(hpL, 7, '2a0000');

  box('Línea cabecera', 56, 318, W - 56, 322, T.accent);

  // ---------- Panel de habilidades ----------
  var PX1 = 56, PY1 = 346, PX2 = W - 56, PY2 = H - 92;
  box('Panel', PX1, PY1, PX2, PY2, T.light, T.dark, 3, 30);

  var TS = 56, BS = 46, LH = 72, IS = 66, GAP = 14;   // título, texto, interlineado, icono, separación
  var X0 = PX1 + 40;
  function richLine(tokens, x, base) {
    var cx = x, prevIcon = false;
    for (var k = 0; k < tokens.length; k++) {
      var tk = tokens[k];
      if (typeof tk === 'string') {
        var punct = /^[:.,;]/.test(tk);
        var sx = (k === 0) ? cx : cx + (punct ? 2 : GAP);
        var l = text('texto', tk, sx, base, BS, false, '1e1530');
        cx = B(l)[2]; prevIcon = false;
      } else {
        var ix = (k === 0) ? cx : cx + GAP;
        icon(tk.i, ix, base - IS * 0.78, IS);
        cx = ix + IS; prevIcon = true;
      }
    }
  }
  function blockHeight(a, duo) { return (duo ? 62 : 0) + TS + a.lines.length * LH; }

  var blocks = C.abilities.slice(0);
  var total = 0; for (var i = 0; i < blocks.length; i++) total += blockHeight(blocks[i]);
  if (C.duo) total += blockHeight(C.duo, true);
  var n = blocks.length + (C.duo ? 1 : 0);
  var top = PY1 + 46, bottom = PY2 - 44;
  var gap = Math.max(40, (bottom - top - total) / (n - 1));

  var y = top;
  function drawAbility(a, duo) {
    if (duo) {
      box('Etiqueta 2v2', X0, y, X0 + 150, y + 46, T.dark, null, 0, 10);
      text('2 VS 2', '2 VS 2', X0 + 75, y + 33, 27, true, 'ffffff', { center: true, tracking: 120 });
      y += 62;
    }
    text('Habilidad ' + a.title, a.title, X0, y + TS * 0.82, TS, true, T.dark);
    y += TS;
    for (var j = 0; j < a.lines.length; j++) { richLine(a.lines[j], X0, y + LH * 0.72); y += LH; }
  }
  for (var i = 0; i < blocks.length; i++) {
    drawAbility(blocks[i]);
    if (i < n - 1) {
      var sy = Math.round(y + gap / 2);
      var isDuoNext = (i === blocks.length - 1 && C.duo);
      box('Separador', X0, sy - (isDuoNext ? 2 : 1), PX2 - 40, sy + (isDuoNext ? 2 : 1), isDuoNext ? T.dark : T.line);
      y += gap;
    }
  }
  if (C.duo) drawAbility(C.duo, true);

  // ---------- Pie ----------
  text('Pie', 'RAMUREMU', W / 2, H - 46, 24, true, '8a7aa3', { center: true, tracking: 600 });

  doc.resizeImage(undefined, undefined, RES, ResampleMethod.NONE);
  doc.save();
  var png = new File(ROOT + 'Export/Carta_' + CHAR + '.png');
  if (!png.parent.exists) png.parent.create();
  doc.saveAs(png, new PNGSaveOptions(), true, Extension.LOWERCASE);
  doc.close(SaveOptions.DONOTSAVECHANGES);
  app.preferences.rulerUnits = oldRU; app.preferences.typeUnits = oldTU;
  return 'ok ' + png.fsName;
}

try { buildCard(ROOT, CHAR); } catch (e) { 'ERROR linea ' + e.line + ': ' + e.message; }
