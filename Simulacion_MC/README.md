# Modern Coliseum — Simulador 1v1 / 2v2

Dos herramientas para probar cambios de equilibrio, en modo **1 vs 1** o **2 vs 2**:

- **`index.html` — Jugar.** En 1v1: Humano vs Humano (hotseat), Humano vs Bot o Bot vs Bot (para mirar). En 2v2: 4 humanos, Equipo A humanos vs bots, tú + bot aliado vs 2 bots, o 4 bots.
- **`sim.html` — Simulador automático.** Los bots juegan cientos o miles de partidas y da estadísticas: % de victorias por personaje, daño, bajas, armas, mapas, ventaja de quien empieza y una tabla de enfrentamientos personaje contra personaje. Elige el modo (1v1 / 2v2), selección aleatoria o equipos fijos. «Copiar resultados» copia todo en formato para pegar en Excel / Google Sheets.

## Cómo abrirlo

Doble clic en `index.html` o `sim.html` (Chrome, Edge o Firefox). No hace falta instalar nada.

## Flujo recomendado para equilibrar

1. Abre `sim.html`, deja la semilla fija y simula 1000 partidas. Copia los resultados.
2. Cambia un número en `config.js` y guarda.
3. Recarga `sim.html` (F5) y simula otra vez con la **misma semilla**. Compara.

Los bots usan una estrategia sencilla (ver `bots.js`): equipan lo mejor, se curan, buscan la casilla con más daño esperado y menos riesgo, disparan, lanzan granadas y recogen drops. No juegan como un humano experto: usa los resultados para comparar *antes / después*, no como verdad absoluta.

## Cómo cambiar el equilibrio

Todo está en **`config.js`**: HP de personajes, daño, alcance, disparos y acierto de cada arma, copias de cada carta, chalecos, mochilas, curación, drops, granada… Cambia el número, guarda y recarga la página (F5).

Los mapas están en **`maps.js`** como texto (`#` pared, `W` ventana, `D` drop, `A`/`B` spawns).

## Idioma (español / 中文)

Arriba a la derecha de las dos páginas hay un selector **Idioma / 语言**. La elección se guarda en el navegador y se recuerda la próxima vez.

- Los textos de la interfaz y del registro están en **`i18n.js`** (bloque `es` y bloque `zh`), con la misma clave en los dos.
- Los nombres y habilidades en chino de los personajes están en `config.js` (`name_zh`, `desc_zh`); los de las armas, en `WEAPONS.*.name_zh`; los de los mapas, en `maps.js` (`name_zh`).
- Si cambias una habilidad en `desc`, cambia también `desc_zh`. Los nombres de las habilidades en chino los he traducido yo: revísalos.

## Archivos

| Archivo | Qué es |
|---|---|
| `config.js` | Números de equilibrio (y nombres/habilidades en chino) |
| `i18n.js` | Textos en español y chino |
| `maps.js` | Los 3 mapas |
| `engine.js` | Motor de reglas (sin interfaz; lo usan las dos páginas) |
| `bots.js` | Inteligencia de los bots |
| `ui.js`, `index.html`, `style.css` | Interfaz para jugar |
| `sim.js`, `sim.html`, `sim.css` | Simulador automático |

## Cómo se juega en pantalla

- **Moverse:** elige dado 1, dado 2 o la suma; luego haz clic en las casillas verdes (puedes moverte en varios tramos hasta gastar los pasos).
- **Disparar:** si el rival está en alcance y con línea de tiro, se activa el botón (elige cuántas balas). La zona roja muestra dónde puede disparar tu arma.
- Para depurar desde la consola del navegador (F12): `MC_UI.game` es la partida en curso.
- **Granada:** botón *Lanzar* en la carta y clic en una casilla naranja.
- **Curar / Equipar / Descartar:** botones de cada carta de la mano.
- Las decisiones (robo, dados que guardas, revivir, Pacto de almas, descartes…) salen en un panel abajo a la izquierda; el botón «–» lo minimiza si tapa algo.

### En 2 vs 2

- Jugadores **A1, B1, A2, B2** (en ese orden de turno). Las fichas llevan una etiqueta con el jugador; el color es el del equipo.
- Si hay dos rivales a tiro, aparece un desplegable para elegir **objetivo**.
- **Pasar:** botón en cada carta cuando tu compañero está en tu 3×3 (1 carta por turno, no acaba el turno).
- Habilidades de dúo: **Curar a…** (Baraquiel, Orar), **Enviar** en las cartas de equipamiento cuando el compañero está lejos (MauveSmog, Experiencia madura; cuenta como el pase del turno), botón **¡¡¡Sorpresa!!!** (ShowMaker). Gentileza (LowTea) es automática.
- Simulador con equipos fijos: 4 personajes por equipo; los 2 primeros son de A1/B1 y los 2 últimos de A2/B2.

## Interpretaciones de reglas (revisar)

Acordadas contigo:
- Munición: solo ligera (AK‑47, MK46) y pesada (Mossberg, AWM). 1 carta = 1 bala.
- Mazos, chalecos (−2/−4/−6) y mochilas (+2/+3/+5) según el PDF de componentes.
- Ventanas: bloquean movimiento, no disparos. Máximo 2 drops en el tablero.
- AWM: alcance infinito, pero no puede disparar si el rival está dentro de su 5×5. Atraviesa 1 pared.
- Granada: necesita línea de tiro hasta la casilla destino; las paredes cortan la explosión.
- Al cambiar de equipo, el anterior va al descarte. Drop: se recoge desde una casilla adyacente (no diagonal).
- Personajes según el PDF de personajes actualizado (2026-12-16): Eagle pasa a llamarse **MauveSmog** (16 HP); Nocturne 16 HP; LowTea 12 HP; ShowMaker 20 HP y Dominio cuesta 2 cartas; Baraquiel recibe +1; Powder recibe +1 y roba 2 objetos extra; Rino: con 6 el daño ×2, si no −2; Heartbeat ya puede curarse (el PDF nuevo no lo prohíbe).
- Heartbeat: 3 dados por disparo, acierta con suma múltiplo de 6; un acierto vale para el resto del turno; Pacto de almas paga la diferencia en HP.
- Orden del daño: impactos → atacante (Heartbeat ×2, Baraquiel −2) → chaleco → defensor (Baraquiel +1, Powder +1, Rino: 6 = ×2, si no −2) → esquiva de LowTea.

Decididas por mí (dímelo si alguna está mal):
- La línea de tiro que solo roza la esquina de una pared no se bloquea. Los personajes no bloquean la línea de tiro.
- Las granadas también dañan al que las lanza si está en el área (`GRENADE.selfDamage` en `config.js`).
- El chaleco solo se gasta si llega algún daño (si fallas todas las balas, no se gasta).
- Baraquiel +1 / Powder +1 / Atlas de Rino / esquiva de LowTea solo se aplican si queda daño tras el chaleco.
- ShowMaker (Secreto): «sus armas se gastan al usarlas una vez» = cada ataque dispara las balas normales del arma y después el arma se descarta. Su equipo se ve como «equipo oculto» en la pantalla salvo en su turno, y el registro no dice qué equipa; los bots rivales no cuentan su chaleco.
- LowTea (Mano oculta): sin límite por turno, pero cada uso gasta un dado guardado (ya no sirve para moverse ni se puede volver a guardar). Su valor va a su otro dado (si no lo ha usado) o a un dado de un rival: de un rival que aún no ha jugado en la ronda, cualquiera de sus 2 dados; de uno que ya ha jugado, los que se ha guardado. Rino no usa dados, así que no se le puede cambiar.
- MauveSmog (Lealtad): solo puede usar armas del mismo tipo que la primera que equipe.
- El robo de la ronda se hace al empezar el turno de cada jugador (mismo efecto que hacerlo todos antes).
- Powder (Coleccionista) y MauveSmog (Arsenal) roban sus cartas extra automáticamente.
- Powder: sin límite de granadas por turno, porque lanzarlas no acaba su turno (disparar sí).
- Los cambios de orden de Captain y Powder se aplican desde la ronda siguiente.
- Revivir con botiquín deja a 2 HP y no activa la Bendición de Baraquiel.
- Gladiador: si Captain llega a 0 HP en su propio turno, aguanta hasta el final de su siguiente turno.
- El drop cae en la casilla libre más cercana (distancia en pasos) al personaje con menos HP; empate al azar. Cae al terminar las rondas 5, 10, 15…
- Quien elige personaje en segundo lugar decide si juega primero o segundo.

Reglas del 2 vs 2 (manual, pág. 2, y PDF de personajes):
- Cada equipo elige 4 personajes en orden A, B, B, A, A, B, B, A; cada jugador lleva 2. Orden de turno A1, B1, A2, B2. Cada equipo sale por su lado del mapa (spawns A o B).
- Pasar cartas: compañero dentro de tu 3×3, 1 carta por turno, nunca una equipada, no acaba el turno; si se pasa del límite, descarta al final de **su** turno.
- Fuego amigo: las granadas dañan al compañero. Gana el equipo que elimina los 4 personajes rivales.
- Habilidades de dúo (solo 2v2): Orar (Baraquiel), Gentileza (LowTea), ¡¡¡Sorpresa!!! (ShowMaker), Experiencia madura (MauveSmog).
- Experiencia madura (MauveSmog): su pase puede ser un equipamiento a cualquier distancia, pero sigue siendo 1 sola carta por turno en total (confirmado contigo).

Decididas por mí para el 2 vs 2 (dímelo si alguna está mal):
- Los disparos solo pueden apuntar a rivales; el fuego amigo es solo de granadas.
- En el draft, el equipo elige en conjunto: el programa pregunta cada elección por turnos a A1 y A2 (o B1 y B2). Después, A1 / B1 decide qué 2 personajes lleva; los otros 2 son de su compañero.
- El equipo que elige en segundo lugar decide si su equipo juega primero.
- Cuando un jugador se queda sin personajes (pero su compañero sigue vivo), se salta sus turnos y su mano vuelve a los mazos.
- Orar: la curación al aliado también lleva el +2 y la Bendición (−1 HP a todos los rivales). No se puede curar a Rino (Corazón de acero); a Heartbeat sí.
- Gentileza: el aliado se cura +5 aunque esté lejos (solo si está en el tablero y no es Rino). Si el aliado es Captain con Gladiador activo, cuenta como curarse y revive con 10.
- ¡¡¡Sorpresa!!!: solo con el compañero en el tablero, a cualquier distancia.
- Las estadísticas de daño y bajas solo cuentan lo hecho a rivales; matar a un aliado (granada) sí da a Powder sus 5 objetos (Coleccionista), pero no activa Héroe de Captain.
