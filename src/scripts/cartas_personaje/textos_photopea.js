// Añade las capas de texto EDITABLES de las cartas de personaje. Se pega en la pestaña del puente de Photopea
// (src/scripts/photopea/puente.html) con el PSD de montar_cartas.py ya abierto:
// Antes hay que cargar Tahoma con postMessage directo al iframe (/fuentes/tahoma.ttf y tahomabd.ttf); con PP.open la
// cola se queda bloqueada, y sin la fuente los textos salen con otra más ancha.
//   const T = await (await fetch('/src/_photopea/personajes/textos.json')).json();
//   for (const g in T) await PP.run(textosScript(g, T[g]));
window.textosScript = (grupo, textos) => `
var d = app.activeDocument, G = null, TX = ${JSON.stringify(textos)};
for (var i = 0; i < d.layers.length; i++) if (d.layers[i].name == ${JSON.stringify(grupo)}) G = d.layers[i];
if (!G) throw 'no existe el grupo';
G.visible = true;
function color(h) { var c = new SolidColor(); c.rgb.hexValue = h.slice(1); return c; }
for (var i = 0; i < TX.length; i++) {
  var t = TX[i], l;
  if (t.borde) {                       // HP: ya está (copia de la de LowTea, con su borde como estilo); duplicate() cuelga Photopea
    for (var j = 0; j < G.layers.length; j++) if (G.layers[j].name == 'HP') G.layers[j].textItem.contents = t.s;
  } else {
    d.activeLayer = G.layers[0];
    l = d.artLayers.add(); l.kind = LayerKind.TEXT; l.name = t.name;
    var x = l.textItem; x.contents = t.s; x.font = t.bold ? 'Tahoma-Bold' : 'Tahoma'; x.size = t.size; x.color = color(t.color);
    x.justification = t.center ? Justification.CENTER : Justification.LEFT;
    x.tracking = t.tracking || 0;      // siempre: si no, hereda el del último texto creado
    x.position = [t.x, t.y];
  }
}
app.echoToOE(G.name + ': ' + G.layers.length + ' capas');`;
