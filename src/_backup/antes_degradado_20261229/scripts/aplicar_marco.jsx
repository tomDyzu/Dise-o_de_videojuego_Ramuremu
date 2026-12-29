// Pone el marco de personaje (PNG de marco_personaje.py) en las caras de una carta de personaje
// de src/Cartas_Ramuremu.psd, sin tocar el resto de capas:
//   - oculta (no borra) el marco simple: capas «Filete interior», «Filete exterior» y «Esquina»;
//   - añade la capa «Marco personaje» justo encima de ese marco (debajo del arte, el panel y el pie);
//   - exporta cada cara a src/Export/<grupo>.png y deja visibles los grupos como estaban.
// Se ejecuta desde PowerShell con ROOT (carpeta src/), PJ (p. ej. 'LowTea') y MARCO (PNG) definidos.
(function () {
  app.displayDialogs = DialogModes.NO;
  var oldRU = app.preferences.rulerUnits; app.preferences.rulerUnits = Units.PIXELS;
  var path = new File(ROOT + 'Cartas_Ramuremu.psd');
  for (var i = 0; i < app.documents.length; i++) {
    try { if (app.documents[i].fullName.fsName.toLowerCase() === path.fsName.toLowerCase()) return 'ERROR: Cartas_Ramuremu.psd está abierto en Photoshop; ciérralo (guardando tus cambios) y repite.'; } catch (e) {}
  }
  var doc = app.open(path);
  var faces = ['Carta_' + PJ + '_delante', 'Carta_' + PJ + '_detras'], out = [];
  for (var f = 0; f < faces.length; f++) {
    var G; try { G = doc.layerSets.getByName(faces[f]); } catch (e) { out.push('no existe ' + faces[f]); continue; }
    var top = null;
    for (var i = G.artLayers.length - 1; i >= 0; i--) {
      var l = G.artLayers[i];
      if (l.name === 'Marco personaje') { l.remove(); continue; }
      if (l.name === 'Filete interior' || l.name === 'Filete exterior' || l.name === 'Esquina') { l.visible = false; top = l; }
    }
    // el PNG a la resolución del PSD (sin remuestrear: 1 px = 1 px) y copiado en su sitio
    var src = app.open(new File(MARCO));
    src.resizeImage(undefined, undefined, doc.resolution, ResampleMethod.NONE);
    var d = src.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
    src.close(SaveOptions.DONOTSAVECHANGES);
    app.activeDocument = doc;
    d.name = 'Marco personaje';
    if (top) d.move(top, ElementPlacement.PLACEBEFORE); else d.move(G, ElementPlacement.INSIDE);
    var b = d.bounds;
    out.push(faces[f] + ': marco en [' + b[0].as('px') + ',' + b[1].as('px') + ' → ' + b[2].as('px') + ',' + b[3].as('px') + ']');
  }
  doc.save();
  // exportar cada cara
  var sets = []; for (var i = 0; i < doc.layers.length; i++) if (doc.layers[i].typename === 'LayerSet' && doc.layers[i].name.indexOf('Carta_') === 0) sets.push(doc.layers[i]);
  for (var f = 0; f < faces.length; f++) {
    for (var k = 0; k < sets.length; k++) sets[k].visible = (sets[k].name === faces[f]);
    doc.saveAs(new File(ROOT + 'Export/' + faces[f] + '.png'), new PNGSaveOptions(), true, Extension.LOWERCASE);
  }
  doc.close(SaveOptions.DONOTSAVECHANGES);   // ya guardado con la visibilidad original
  app.preferences.rulerUnits = oldRU;
  return 'ok\n' + out.join('\n');
})();
