# Modern Coliseum — Simulador 1v1

Dos herramientas para probar cambios de equilibrio:

- **`index.html` — Jugar.** Humano vs Humano (hotseat), Humano vs Bot o Bot vs Bot (para mirar).
- **`sim.html` — Simulador automático.** Los bots juegan cientos o miles de partidas y da estadísticas: % de victorias por personaje, daño, bajas, armas, mapas, ventaja de quien empieza y una tabla de enfrentamientos personaje contra personaje. Selección aleatoria o equipos fijos. «Copiar resultados» copia todo en formato para pegar en Excel / Google Sheets.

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
- **Granada:** botón *Lanzar* en la carta y clic en una casilla naranja.
- **Curar / Equipar / Descartar:** botones de cada carta de la mano.
- Las decisiones (robo, dados que guardas, revivir, Pacto de almas, descartes…) salen en un panel abajo a la izquierda; el botón «–» lo minimiza si tapa algo.

## Interpretaciones de reglas (revisar)

Acordadas contigo:
- Munición: solo ligera (AK‑47, MK46) y pesada (Mossberg, AWM). 1 carta = 1 bala.
- Mazos, chalecos (−2/−4/−6) y mochilas (+2/+3/+5) según el PDF de componentes.
- Ventanas: bloquean movimiento, no disparos. Máximo 2 drops en el tablero.
- AWM: alcance infinito, pero no puede disparar si el rival está dentro de su 5×5. Atraviesa 1 pared.
- Granada: necesita línea de tiro hasta la casilla destino; las paredes cortan la explosión.
- Al cambiar de equipo, el anterior va al descarte. Drop: se recoge desde una casilla adyacente (no diagonal).
- ShowMaker: 1 bala por turno con cualquier arma.
- Heartbeat: 3 dados por disparo, acierta con suma múltiplo de 6; un acierto vale para el resto del turno; Pacto de almas paga la diferencia en HP.
- Orden del daño: impactos → atacante (Heartbeat ×2, Baraquiel −2) → chaleco → defensor (Baraquiel −2, Powder +2, Rino 6 = ×2) → esquiva de LowTea.

Decididas por mí (dímelo si alguna está mal):
- La línea de tiro que solo roza la esquina de una pared no se bloquea. Los personajes no bloquean la línea de tiro.
- Las granadas también dañan al que las lanza si está en el área (`GRENADE.selfDamage` en `config.js`).
- El chaleco solo se gasta si llega algún daño (si fallas todas las balas, no se gasta).
- Powder +2 / Rino ×2 / esquiva de LowTea solo se aplican si queda daño tras el chaleco.
- El robo de la ronda se hace al empezar el turno de cada jugador (mismo efecto que hacerlo todos antes).
- Powder (Coleccionista) y Eagle (Arsenal) roban su carta extra automáticamente.
- Powder: lanzar granadas no acaba su turno (disparar sí).
- Los cambios de orden de Captain y Powder se aplican desde la ronda siguiente.
- Revivir con botiquín deja a 2 HP y no activa la Bendición de Baraquiel.
- Gladiador: si Captain llega a 0 HP en su propio turno, aguanta hasta el final de su siguiente turno.
- El drop cae en la casilla libre más cercana (distancia en pasos) al personaje con menos HP; empate al azar. Cae al terminar las rondas 5, 10, 15…
- Quien elige personaje en segundo lugar decide si juega primero o segundo.
