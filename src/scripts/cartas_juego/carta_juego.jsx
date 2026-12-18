// ============================================================
//  Modern Coliseum — Cartas de juego (objetos y equipamiento) en Photoshop
//  Usa como PLANTILLA un grupo ya diseñado a mano en src/Cartas.psd (por defecto
//  "Carta_Municion_pesada") y lo duplica para cada carta, cambiando solo:
//    - el título ("Nombre 1" / "Nombre 2") y su color,
//    - los dos iconos de arriba a la derecha (el de la izquierda = mazo, el de la derecha = qué es),
//    - el arte (capa "Arte ...").
//  Todo lo demás (marco, logos de XuanXi y Ramuremu, sombra, halo, pie) sale tal cual de la plantilla.
//  La plantilla no se toca. Si una carta ya existe, se rehace a partir de la plantilla.
//  Se ejecuta desde PowerShell (generar_cartas.ps1) con ROOT (carpeta src/) e IDS definidos.
// ============================================================

var TEMPLATE = 'Municion_pesada';

var DECKS = {
  obj: { icon: 'Items' },
  eq:  { icon: 'Equipment' },
};

var CARDS = {
  Municion_ligera: { deck: 'obj', type: 'Bullet', title: ['Munición', 'ligera'], accent: '3f7d22', art: 'Cartas_arte/Municion_ligera.png' },
  Municion_pesada: { deck: 'obj', type: 'Bullet', title: ['Munición', 'pesada'], accent: 'b5661a', art: 'Cartas_arte/Municion_pesada.png' },
};

var ART_MAX_W = 960, ART_MAX_H = 680;   // caja máxima del arte (px a tamaño de carta)

function buildCards(ROOT, IDS) {
  app.displayDialogs = DialogModes.NO;
  var oldRU = app.preferences.rulerUnits;
  app.preferences.rulerUnits = Units.PIXELS;
  var doc = app.open(new File(ROOT + 'Cartas.psd'));

  function col(hex) { var c = new SolidColor(); c.rgb.hexValue = hex; return c; }
  function B(l) { var b = l.bounds; return [b[0].as('px'), b[1].as('px'), b[2].as('px'), b[3].as('px')]; }
  function findSet(name) { try { return doc.layerSets.getByName(name); } catch (e) { return null; } }
  function findLayer(set, test) {
    for (var i = 0; i < set.artLayers.length; i++) if (test(set.artLayers[i])) return set.artLayers[i];
    return null;
  }
  // Copia un PNG como capa de píxeles justo encima de `ref`
  function openCopyAt(file, ref) {
    var src = app.open(new File(file));
    if (src.layers.length > 1) src.flatten();
    var d = src.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
    src.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
    d.move(ref, ElementPlacement.PLACEBEFORE);
    return d;
  }
  // Escala (vecino más próximo: pixel art nítido) para caber en w×h
  function scaleTo(l, w, h) {
    var b = B(l), sc = Math.min(w / (b[2] - b[0]), h / (b[3] - b[1])) * 100;
    try { l.resize(sc, sc, AnchorPosition.TOPLEFT, ResampleMethod.NEARESTNEIGHBOR); } catch (e) { l.resize(sc, sc, AnchorPosition.TOPLEFT); }
  }
  // Sustituye una capa por otro PNG, centrado en el mismo sitio
  function replaceIcon(old, file, name) {
    var b = B(old), size = Math.max(b[2] - b[0], b[3] - b[1]), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    var l = openCopyAt(file, old); l.name = name;
    scaleTo(l, size, size);
    var nb = B(l); l.translate(Math.round(cx - (nb[0] + nb[2]) / 2), Math.round(cy - (nb[1] + nb[3]) / 2));
    old.remove();
    return l;
  }

  var tpl = findSet('Carta_' + TEMPLATE);
  if (!tpl) { doc.close(SaveOptions.DONOTSAVECHANGES); return 'ERROR: no está la plantilla Carta_' + TEMPLATE; }
  var res = [];
  for (var n = 0; n < IDS.length; n++) {
    var id = IDS[n], C = CARDS[id];
    if (!C) { res.push('sin datos: ' + id); continue; }
    if (id === TEMPLATE) { res.push(id + ' (plantilla, sin cambios)'); continue; }
    var old = findSet('Carta_' + id); if (old) old.remove();

    var tv = tpl.visible; tpl.visible = true;
    var G = tpl.duplicate(tpl, ElementPlacement.PLACEAFTER);
    tpl.visible = tv;
    G.name = 'Carta_' + id;
    // Photoshop añade « copia» / « copy» a las capas duplicadas: se quita para conservar los nombres
    (function strip(set) {
      for (var i = 0; i < set.layers.length; i++) {
        var l = set.layers[i];
        l.name = l.name.replace(/ (copia|copy)( \d+)?$/, '');
        if (l.typename === 'LayerSet') strip(l);
      }
    })(G);

    // Título
    var n1 = findLayer(G, function (l) { return l.name === 'Nombre 1'; });
    var n2 = findLayer(G, function (l) { return l.name === 'Nombre 2'; });
    // (se conserva el borde izquierdo de cada línea, como en la plantilla)
    function setTitle(l, str) {
      if (!l) return;
      var left = B(l)[0];
      l.textItem.contents = str; l.textItem.color = col(C.accent);
      if (str) l.translate(Math.round(left - B(l)[0]), 0);
    }
    setTitle(n1, C.title[0]);
    setTitle(n2, C.title[1] || '');

    // Iconos: el de más a la izquierda es el del mazo; el otro, el de qué es
    var icons = [];
    for (var i = 0; i < G.artLayers.length; i++) if (G.artLayers[i].name.indexOf('icono ') === 0) icons.push(G.artLayers[i]);
    icons.sort(function (a, b) { return B(a)[0] - B(b)[0]; });
    var deckIcon = DECKS[C.deck].icon;
    if (icons[0]) replaceIcon(icons[0], ROOT + 'Elements/' + deckIcon + '.png', 'icono ' + deckIcon);
    if (icons[1]) replaceIcon(icons[1], ROOT + 'Elements/' + C.type + '.png', 'icono ' + C.type);

    // Arte: mismo centro horizontal y misma base que en la plantilla
    var oldArt = findLayer(G, function (l) { return l.name.indexOf('Arte ') === 0; });
    var ob = B(oldArt), cx = (ob[0] + ob[2]) / 2, base = ob[3];
    var art = openCopyAt(ROOT + C.art, oldArt); art.name = 'Arte ' + id;
    scaleTo(art, ART_MAX_W, ART_MAX_H);
    var ab = B(art); art.translate(Math.round(cx - (ab[0] + ab[2]) / 2), Math.round(base - ab[3]));
    oldArt.remove();

    G.visible = false;   // en el PSD se ve la plantilla; cada carta se exporta por separado
    res.push(id);
  }
  doc.save();

  // Exportar cada carta (con sangrado) a Export/Cartas_juego
  var outDir = new Folder(ROOT + 'Export/Cartas_juego'); if (!outDir.exists) outDir.create();
  var sets = []; for (var i = 0; i < doc.layerSets.length; i++) sets.push(doc.layerSets[i]);
  var out = [];
  for (var i = 0; i < sets.length; i++) {
    if (sets[i].name.indexOf('Carta_') !== 0) continue;
    for (var k = 0; k < sets.length; k++) sets[k].visible = (k === i);
    var png = new File(ROOT + 'Export/Cartas_juego/' + sets[i].name.replace('Carta_', '') + '.png');
    doc.saveAs(png, new PNGSaveOptions(), true, Extension.LOWERCASE);
    out.push(png.fsName);
  }
  doc.close(SaveOptions.DONOTSAVECHANGES);   // el PSD ya está guardado
  app.preferences.rulerUnits = oldRU;
  return 'ok ' + res.join(', ') + '\n' + out.join('\n');
}

function closePsd(ROOT) {
  var target = new File(ROOT + 'Cartas.psd').fsName.toLowerCase();
  for (var i = app.documents.length - 1; i >= 0; i--) {
    try { if (app.documents[i].fullName.fsName.toLowerCase() === target) app.documents[i].close(SaveOptions.DONOTSAVECHANGES); } catch (e) {}
  }
}
closePsd(ROOT);
var RESULT;
try { RESULT = buildCards(ROOT, IDS); } catch (e) { closePsd(ROOT); RESULT = 'ERROR linea ' + e.line + ': ' + e.message; }
RESULT;
