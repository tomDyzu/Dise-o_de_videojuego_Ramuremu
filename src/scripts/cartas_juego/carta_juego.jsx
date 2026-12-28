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

// frame: color del marco del mazo (null = el de la plantilla, verde azulado). Se aplica como «Superposición de color»
// en modo Color sobre las capas del marco: no se pintan los píxeles, se puede quitar en Photoshop.
var DECKS = {
  obj: { icon: 'Items',     name: 'OBJETO',       frame: '8b5a2b', text: '7a4a22' },
  eq:  { icon: 'Equipment', name: 'EQUIPAMIENTO', frame: null,     text: '1f7a6c' },
};
var FRAME_LAYERS = { 'Filete exterior': 1, 'Filete interior': 1, 'Esquina': 1, 'Línea cabecera': 1, 'Línea adorno': 1, 'Pie fondo': 1, 'Pie': 1, 'Fondo carta': 1, 'Halo': 1 };

// back: dorso del mazo indicado (logo de XuanXi un poco por encima del centro y el tipo de carta debajo).
// art: PNG relativo a src/. artMax: caja máxima del arte [ancho, alto] (por defecto 960 × 680).
// stats (opcional): una línea de datos bajo el arte; las cadenas son texto y {i:'Icono'} un PNG de Elements.
var CARDS = {
  Dorso_Objeto:       { back: 'obj' },
  Dorso_Equipamiento: { back: 'eq' },
  Municion_ligera: { deck: 'obj', type: 'Bullet', title: ['Munición', 'ligera'], accent: '3f7d22', art: 'Cartas_arte/Municion_ligera.png' },
  Municion_pesada: { deck: 'obj', type: 'Bullet', title: ['Munición', 'pesada'], accent: 'b5661a', art: 'Cartas_arte/Municion_pesada.png' },
  // Arte de botiquín, venda y granada: el de las cartas antiguas (PDF GDI-P2-TRS), recortado con preparar_arte.py
  // text (opcional): líneas de reglas, centradas bajo los datos. Solo cuando hace falta (las municiones no llevan).
  Botiquin: { deck: 'obj', type: 'Kit', title: ['Botiquín', ''], accent: 'a8343a', art: 'Cartas_arte/Botiquin.png', artMax: [560, 540],
              stats: ['+4', { i: 'Heart' }],
              text: [['Si llegas a 0', { i: 'Heart' }, ', úsalo'], 'aunque no sea tu turno:', ['revives con 2', { i: 'Heart' }, '.']] },
  Venda:    { deck: 'obj', type: 'Kit', title: ['Venda', ''], accent: 'c0505f', art: 'Cartas_arte/Venda.png', artMax: [640, 600],
              stats: ['+2', { i: 'Heart' }] },
  Granada:  { deck: 'obj', type: 'Granade', title: ['Granada', ''], accent: '4f6b2a', art: 'Cartas_arte/Granada.png', artMax: [540, 560],
              stats: ['3', { i: 'Attack' }, '   ', { i: 'Attack_range' }, '7×7'],
              text: ['Necesita línea de tiro.', ['Explota en 3×3:', { i: 'Attack' }, 'a todos.'], ['Las', { i: 'Wall' }, 'paran la explosión.']] },
  // ---- Equipamiento (armas: dibujar_armas.py; chalecos y mochilas: arte de las cartas antiguas) ----
  Persecutor:      { deck: 'eq', type: 'Weapons', title: ['Persecutor', ''], accent: '8a5a2b', art: 'Cartas_arte/Persecutor.png', artMax: [820, 440],
               stats: ['3', { i: 'Attack' }, '  ', { i: 'Attack_range' }, '7×7'],
               text: ['Hasta 3 disparos.', ['Acierta con', { i: 'Dice' }, '3, 4, 5 o 6.'], ['Munición ligera', { i: 'Bullet' }]] },
  Cavalier:      { deck: 'eq', type: 'Weapons', title: ['Cavalier', ''], accent: '4a4f57', art: 'Cartas_arte/Cavalier.png', artMax: [820, 440],
               stats: ['3', { i: 'Attack' }, '  ', { i: 'Attack_range' }, '5×5', '  ', '−2', { i: 'Traces' }],
               text: ['Hasta 6 disparos.', ['Acierta con', { i: 'Dice' }, '4, 5 o 6.'], ['Munición ligera', { i: 'Bullet' }]] },
  Lifer:  { deck: 'eq', type: 'Weapons', title: ['Lifer', ''], accent: '7a3b2e', art: 'Cartas_arte/Lifer.png', artMax: [820, 440],
               stats: ['6', { i: 'Attack' }, '  ', { i: 'Attack_range' }, '5×5'],
               text: ['Hasta 2 disparos.', ['Acierta con', { i: 'Dice' }, '5 o 6.'], 'En tu 3×3 acierta siempre.', ['Munición pesada', { i: 'Bullet' }]] },
  Adjudicator:       { deck: 'eq', type: 'Weapons', title: ['Adjudicator', ''], accent: '5d6e2f', art: 'Cartas_arte/Adjudicator.png', artMax: [860, 440],
               stats: ['8', { i: 'Attack' }, '  ', { i: 'Attack_range' }, '∞', '  ', '−2', { i: 'Traces' }],
               text: ['1 disparo: acierta siempre.', 'No dispara dentro de tu 5×5.', ['Atraviesa 1', { i: 'Wall' }, 'o 1', { i: 'Drop' }, '.'], ['Munición pesada', { i: 'Bullet' }]] },
  Daga:      { deck: 'eq', type: 'Weapons', title: ['Daga', ''], accent: '52606d', art: 'Cartas_arte/Daga.png', artMax: [760, 440],
               stats: ['4', { i: 'Attack' }, '  ', { i: 'Attack_range' }, '3×3', '  ', '+2', { i: 'Traces' }],
               text: ['1 golpe: acierta siempre.', ['Ignora el', { i: 'Vest' }, '.'], 'No usa munición.'] },
  Chaleco_1: { deck: 'eq', type: 'Vest', title: ['Chaleco', 'nivel 1'], accent: '6b7178', art: 'Cartas_arte/Chaleco_1.png', artMax: [520, 420],
               stats: ['−2', { i: 'Attack' }], text: ['Se gasta cuando recibes', 'daño, aunque quede en 0.'] },
  Chaleco_2: { deck: 'eq', type: 'Vest', title: ['Chaleco', 'nivel 2'], accent: 'a8862a', art: 'Cartas_arte/Chaleco_2.png', artMax: [520, 420],
               stats: ['−4', { i: 'Attack' }], text: ['Se gasta cuando recibes', 'daño, aunque quede en 0.'] },
  Chaleco_3: { deck: 'eq', type: 'Vest', title: ['Chaleco', 'nivel 3'], accent: '1f8ea6', art: 'Cartas_arte/Chaleco_3.png', artMax: [520, 420],
               stats: ['−6', { i: 'Attack' }], text: ['Se gasta cuando recibes', 'daño, aunque quede en 0.'] },
  Mochila_1: { deck: 'eq', type: 'Backbag', title: ['Mochila', 'nivel 1'], accent: '6a6259', art: 'Cartas_arte/Mochila_1.png', artMax: [460, 500],
               stats: ['+2', { i: 'Cards' }], text: ['Sube tu límite de mano.'] },
  Mochila_2: { deck: 'eq', type: 'Backbag', title: ['Mochila', 'nivel 2'], accent: '5b4e44', art: 'Cartas_arte/Mochila_2.png', artMax: [460, 500],
               stats: ['+3', { i: 'Cards' }], text: ['Sube tu límite de mano.'] },
  Mochila_3: { deck: 'eq', type: 'Backbag', title: ['Mochila', 'nivel 3'], accent: '4f6b3a', art: 'Cartas_arte/Mochila_3.png', artMax: [460, 500],
               stats: ['+5', { i: 'Cards' }], text: ['Sube tu límite de mano.'] },
};
var ART_MAX_W = 960, ART_MAX_H = 680;   // caja máxima del arte por defecto (px a tamaño de carta)

function buildCards(ROOT, IDS) {
  app.displayDialogs = DialogModes.NO;
  var oldRU = app.preferences.rulerUnits, oldTU = app.preferences.typeUnits;
  app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.PIXELS;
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
  // Color de acento aclarado hacia el blanco (k = 0 igual, 1 blanco)
  function tint(hex, k) {
    var o = '';
    for (var i = 0; i < 3; i++) {
      var v = parseInt(hex.substr(i * 2, 2), 16); v = Math.round(v + (255 - v) * k);
      o += (v < 16 ? '0' : '') + v.toString(16);
    }
    return o;
  }
  // Selección rectangular con esquinas redondeadas (px)
  function roundSel(l, t, r, b, rad) {
    var pts = [], N = 10;
    var C4 = [[r - rad, t + rad, -90], [r - rad, b - rad, 0], [l + rad, b - rad, 90], [l + rad, t + rad, 180]];
    for (var c = 0; c < 4; c++)
      for (var s = 0; s <= N; s++) {
        var a = (C4[c][2] + 90 * s / N) * Math.PI / 180;
        pts.push([C4[c][0] + rad * Math.cos(a), C4[c][1] + rad * Math.sin(a)]);
      }
    doc.selection.select(pts, SelectionType.REPLACE, 0, true);
  }

  // Color del marco del mazo: «Superposición de color» en modo Color (conserva luces y sombras), o se quita
  function cID(s) { return charIDToTypeID(s); }
  function tintFrame(set, hex) {
    for (var i = 0; i < set.artLayers.length; i++) {
      var l = set.artLayers[i];
      if (!FRAME_LAYERS[l.name]) continue;
      doc.activeLayer = l;
      var d = new ActionDescriptor(), r = new ActionReference();
      if (!hex) {
        r.putEnumerated(cID('Lyr '), cID('Ordn'), cID('Trgt')); d.putReference(cID('null'), r);
        try { executeAction(cID('dlfx'), d, DialogModes.NO); } catch (e) {}   // borrar estilo (si no tiene, nada)
        continue;
      }
      r.putProperty(cID('Prpr'), cID('Lefx')); r.putEnumerated(cID('Lyr '), cID('Ordn'), cID('Trgt'));
      d.putReference(cID('null'), r);
      var fx = new ActionDescriptor(), so = new ActionDescriptor(), c = new ActionDescriptor();
      fx.putUnitDouble(cID('Scl '), cID('#Prc'), 100);
      so.putBoolean(cID('enab'), true);
      so.putEnumerated(cID('Md  '), cID('BlnM'), cID('Clr '));
      so.putUnitDouble(cID('Opct'), cID('#Prc'), 100);
      c.putDouble(cID('Rd  '), parseInt(hex.substr(0, 2), 16));
      c.putDouble(cID('Grn '), parseInt(hex.substr(2, 2), 16));
      c.putDouble(cID('Bl  '), parseInt(hex.substr(4, 2), 16));
      so.putObject(cID('Clr '), cID('RGBC'), c);
      fx.putObject(cID('SoFi'), cID('SoFi'), so);
      d.putObject(cID('T   '), cID('Lefx'), fx);
      executeAction(cID('setd'), d, DialogModes.NO);
    }
  }

  var tpl = findSet('Carta_' + TEMPLATE);
  if (!tpl) { doc.close(SaveOptions.DONOTSAVECHANGES); return 'ERROR: no está la plantilla Carta_' + TEMPLATE; }
  // La plantilla es de objeto: su marco toma el color del mazo (solo el estilo de capa; sus píxeles no se tocan)
  tintFrame(tpl, DECKS[CARDS[TEMPLATE].deck].frame);
  var res = [];
  for (var n = 0; n < IDS.length; n++) {
    var id = IDS[n], C = CARDS[id]; CUR = id;
    if (!C) { res.push('sin datos: ' + id); continue; }
    if (id === TEMPLATE) { res.push(id + ' (plantilla, sin cambios)'); continue; }
    var old = findSet('Carta_' + id), wasVisible = old ? old.visible : false;
    if (old) {
      try { doc.activeLayer = old; } catch (e) {}
      try { old.remove(); } catch (e) {
        doc.activeLayer = old;
        var dd = new ActionDescriptor(), rr = new ActionReference();
        rr.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
        dd.putReference(charIDToTypeID('null'), rr);
        executeAction(charIDToTypeID('Dlt '), dd, DialogModes.NO);
      }
    }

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

    // Color del marco según el mazo
    var DK = DECKS[C.back || C.deck];
    tintFrame(G, DK.frame);

    // ---- Dorso: solo marco, logo de XuanXi un poco por encima del centro y el tipo de carta debajo ----
    if (C.back) {
      var KEEP = { 'Fondo carta': 1, 'Halo': 1, 'Filete exterior': 1, 'Filete interior': 1, 'Esquina': 1, 'Pie': 1, 'Pie fondo': 1,
                   'YiXuan_Logo': 1, 'Línea cabecera': 1, 'Línea adorno': 1 };
      for (var i = G.layers.length - 1; i >= 0; i--) if (!KEEP[G.layers[i].name]) G.layers[i].remove();
      var Wd = doc.width.as('px');
      var logo = findLayer(G, function (l) { return l.name === 'YiXuan_Logo'; });
      if (logo) {
        var lb = B(logo), pc = 560 / (lb[2] - lb[0]) * 100;
        logo.resize(pc, pc, AnchorPosition.MIDDLECENTER);
        lb = B(logo); logo.translate(Math.round(Wd / 2 - (lb[0] + lb[2]) / 2), Math.round(790 - (lb[1] + lb[3]) / 2));
      }
      var tl = G.artLayers.add(); tl.kind = LayerKind.TEXT; tl.name = 'Tipo de carta';
      var tt = tl.textItem; tt.contents = DK.name; tt.color = col(DK.text);
      tt.size = new UnitValue(92 * 72 / doc.resolution, 'pt');
      try { app.fonts.getByName('Tahoma-Bold'); tt.font = 'Tahoma-Bold'; } catch (e) {}
      tt.tracking = 220; tt.justification = Justification.CENTER; tt.position = [Wd / 2, 1255];
      var tb2 = B(tl); tl.translate(Math.round(Wd / 2 - (tb2[0] + tb2[2]) / 2), 0);
      // la línea con su adorno, por encima y por debajo del tipo
      var hl0 = findLayer(G, function (l) { return l.name === 'Línea cabecera'; });
      var or0 = findLayer(G, function (l) { return l.name === 'Línea adorno'; });
      if (hl0 && or0) {
        var hl1 = hl0.duplicate(), or1 = or0.duplicate();
        hl1.name = 'Línea cabecera'; or1.name = 'Línea adorno';
        var ly = B(hl0)[1];
        hl0.translate(0, Math.round(1110 - ly)); or0.translate(0, Math.round(1110 - ly));
        hl1.translate(0, Math.round(1310 - ly)); or1.translate(0, Math.round(1310 - ly));
      }
      G.visible = wasVisible;
      res.push(id);
      continue;
    }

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
    if (C.title[1]) setTitle(n2, C.title[1]); else if (n2) n2.remove();
    // Título de una línea: la línea de cabecera (y su adorno) sube justo debajo de las letras
    if (!C.title[1] && n1) {
      var hl = findLayer(G, function (l) { return l.name === 'Línea cabecera'; });
      var orn = findLayer(G, function (l) { return l.name === 'Línea adorno'; });
      if (hl) {
        // se mide desde la línea base (no desde el borde de las letras: la «q» o la «p» bajan más)
        var dy = Math.round(n1.textItem.position[1].as('px') + 40 - B(hl)[1]);
        hl.translate(0, dy); if (orn) orn.translate(0, dy);
      }
    }

    // Iconos arriba a la derecha: el del mazo y el que dice qué carta es (C.type).
    // Cada uno cabe en un cuadrado de la altura de los de la plantilla, alineados a la derecha.
    var icons = [];
    for (var i = 0; i < G.artLayers.length; i++) if (G.artLayers[i].name.indexOf('icono ') === 0) icons.push(G.artLayers[i]);
    icons.sort(function (a, b) { return B(a)[0] - B(b)[0]; });
    if (icons.length) {
      var ib0 = B(icons[0]), ib1 = B(icons[icons.length - 1]);
      var IH = ib0[3] - ib0[1], ICY = (ib0[1] + ib0[3]) / 2, RIGHT = ib1[2], IGAP = 12;
      var want = [DECKS[C.deck].icon, C.type], made = [];
      for (var i = 0; i < want.length; i++) {
        var nl = openCopyAt(ROOT + 'Elements/' + want[i] + '.png', icons[0]); nl.name = 'icono ' + want[i];
        scaleTo(nl, IH, IH); made.push(nl);
      }
      for (var i = 0; i < icons.length; i++) icons[i].remove();
      for (var i = made.length - 1, r = RIGHT; i >= 0; i--) {
        var mb = B(made[i]);
        made[i].translate(Math.round(r - mb[2]), Math.round(ICY - (mb[1] + mb[3]) / 2));
        r -= (mb[2] - mb[0]) + IGAP;
      }
    }

    // Arte: mismo centro horizontal y misma base que en la plantilla
    var oldArt = findLayer(G, function (l) { return l.name.indexOf('Arte ') === 0; });
    var ob = B(oldArt), cx = (ob[0] + ob[2]) / 2, base = ob[3];
    var art = openCopyAt(ROOT + C.art, oldArt); art.name = 'Arte ' + id;
    scaleTo(art, C.artMax ? C.artMax[0] : ART_MAX_W, C.artMax ? C.artMax[1] : ART_MAX_H);
    // Con texto de reglas el arte (y su sombra) suben para dejar sitio
    var ART_BASE = C.text ? 1000 : base;
    var ab = B(art); art.translate(Math.round(cx - (ab[0] + ab[2]) / 2), Math.round(ART_BASE - ab[3]));
    oldArt.remove();
    var shadow = findLayer(G, function (l) { return l.name === 'Sombra arte'; });
    if (shadow && ART_BASE !== base) shadow.translate(0, ART_BASE - base);

    // Texto de reglas, centrado, sobre un cuadro redondeado semitransparente del color de la carta
    if (C.text) {
      var TX = G.layerSets.add(); TX.name = 'Texto';
      var TSIZE = 52, LH = 76, BOX_TOP = 1290, PADX = 44, PADY = 30, Wd = doc.width.as('px');
      var T0 = BOX_TOP + PADY + 40;   // primera línea de base
      // Cada línea: una cadena, o una lista de cadenas e iconos {i:'Heart'} (PNG de Elements) en línea
      var ISZ_T = 66, SP = 13;
      for (var q = 0; q < C.text.length; q++) {
        var parts = C.text[q] instanceof Array ? C.text[q] : [C.text[q]];
        var LS = TX.layerSets.add(); LS.name = 'línea ' + (q + 1);
        var yb = T0 + q * LH, xx = 0;
        for (var k = 0; k < parts.length; k++) {
          var pt = parts[k];
          if (typeof pt === 'string') {
            var s = pt.replace(/^\s+|\s+$/g, ''); if (!s) continue;
            if (k > 0 && !/^[.,:;)]/.test(s)) xx += SP;
            var ll = LS.artLayers.add(); ll.kind = LayerKind.TEXT; ll.name = 'texto';
            var ti = ll.textItem; ti.contents = s; ti.color = col('2f3a38');
            ti.size = new UnitValue(TSIZE * 72 / doc.resolution, 'pt');
            try { app.fonts.getByName('Tahoma'); ti.font = 'Tahoma'; } catch (e) {}
            ti.position = [xx, yb];
            xx = B(ll)[2];
          } else {
            if (k > 0) xx += SP;
            var rf = LS.artLayers.add(); rf.name = 'tmp';
            var ic = openCopyAt(ROOT + 'Elements/' + pt.i + '.png', rf); rf.remove();
            ic.name = 'icono ' + pt.i;
            scaleTo(ic, ISZ_T, ISZ_T);
            var icb = B(ic);   // centrado en la altura de las minúsculas
            ic.translate(Math.round(xx - icb[0]), Math.round(yb - TSIZE * 0.36 - (icb[1] + icb[3]) / 2));
            xx += icb[2] - icb[0];
          }
        }
        var lb = B(LS); LS.translate(Math.round(Wd / 2 - (lb[0] + lb[2]) / 2), 0);
      }
      var tb = B(TX), bw = Math.max(760, tb[2] - tb[0] + 2 * PADX);
      var bx0 = Math.round(Wd / 2 - bw / 2), bx1 = Math.round(Wd / 2 + bw / 2);
      var by0 = BOX_TOP, by1 = Math.round(tb[3] + PADY + 6);
      roundSel(bx0, by0, bx1, by1, 30);
      var fillL = G.artLayers.add(); fillL.name = 'Cuadro texto';
      doc.activeLayer = fillL; doc.selection.fill(col(tint(C.accent, 0.85))); fillL.opacity = 70;
      var edgeL = G.artLayers.add(); edgeL.name = 'Cuadro borde';
      doc.activeLayer = edgeL; doc.selection.stroke(col(C.accent), 4, StrokeLocation.INSIDE); edgeL.opacity = 55;
      doc.selection.deselect();
      fillL.move(TX, ElementPlacement.PLACEAFTER);
      edgeL.move(TX, ElementPlacement.PLACEAFTER);
    }

    // Líneas de datos bajo el arte (texto + iconos), cada una centrada
    var ROWS = !C.stats ? [] : (C.stats[0] instanceof Array ? C.stats : [C.stats]);
    for (var r = 0; r < ROWS.length; r++) {
      var S = G.layerSets.add(); S.name = 'Datos ' + (r + 1);
      var x = 0, SIZE = 120, ISZ = 130, GAP = 16, W = doc.width.as('px');
      var BASE = (C.text ? 1230 : 1500) + (r - (ROWS.length - 1)) * 150 + (ROWS.length - 1) * 110;   // 1 fila: 1500 (1230 con texto)
      for (var k = 0; k < ROWS[r].length; k++) {
        var tk = ROWS[r][k];
        if (typeof tk === 'string' && /^\s+$/.test(tk)) { x += SIZE * 0.3 * tk.length; continue; }
        if (typeof tk === 'string') {
          var tl = S.artLayers.add(); tl.kind = LayerKind.TEXT; tl.name = 'dato';
          var t = tl.textItem; t.contents = tk; t.color = col(C.accent);
          t.size = new UnitValue(SIZE * 72 / doc.resolution, 'pt');   // el tamaño de texto va en puntos a la resolución del PSD
          try { app.fonts.getByName('Tahoma-Bold'); t.font = 'Tahoma-Bold'; } catch (e) {}
          t.position = [x + (k ? GAP : 0), BASE];
          x = B(tl)[2];
        } else {
          var ref = S.artLayers.add(); ref.name = 'tmp';
          var il = openCopyAt(ROOT + 'Elements/' + tk.i + '.png', ref); ref.remove();
          il.name = 'icono ' + tk.i;
          scaleTo(il, ISZ * 1.5, ISZ);   // misma altura para todos; los anchos (Cards) pueden ser más anchos
          var ib = B(il), ix = x + (k ? GAP : 0);
          // centrado en la altura de las cifras (los iconos anchos, como Cards, ya no quedan altos)
          il.translate(Math.round(ix - ib[0]), Math.round(BASE - SIZE * 0.36 - (ib[1] + ib[3]) / 2));
          x = ix + (ib[2] - ib[0]);
        }
      }
      var sb = B(S);
      if (sb[2] - sb[0] > 900) {
        var pc = 900 / (sb[2] - sb[0]) * 100;
        try { S.resize(pc, pc, AnchorPosition.BOTTOMCENTER, ResampleMethod.NEARESTNEIGHBOR); } catch (e) { S.resize(pc, pc, AnchorPosition.BOTTOMCENTER); }
        sb = B(S);
      }
      S.translate(Math.round(W / 2 - (sb[0] + sb[2]) / 2), 0);
    }

    G.visible = wasVisible;   // se respeta qué grupo tenías a la vista; cada carta se exporta por separado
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
  app.preferences.rulerUnits = oldRU; app.preferences.typeUnits = oldTU;
  return 'ok ' + res.join(', ') + '\n' + out.join('\n');
}

function closePsd(ROOT) {
  var target = new File(ROOT + 'Cartas.psd').fsName.toLowerCase();
  for (var i = app.documents.length - 1; i >= 0; i--) {
    try { if (app.documents[i].fullName.fsName.toLowerCase() === target) app.documents[i].close(SaveOptions.DONOTSAVECHANGES); } catch (e) {}
  }
}
closePsd(ROOT);
var RESULT, CUR = '';
try { RESULT = buildCards(ROOT, IDS); } catch (e) { closePsd(ROOT); RESULT = 'ERROR (' + CUR + ') linea ' + e.line + ': ' + e.message; }
RESULT;
