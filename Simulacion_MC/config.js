// ============================================================
//  MODERN COLISEUM — CONFIGURACIÓN DE EQUILIBRIO
//  Cambia aquí los números y recarga la página (F5).
//  Alcance: 1 = 3x3, 2 = 5x5, 3 = 7x7 (distancia contando diagonales), 99 = infinito.
// ============================================================
window.MC_CONFIG = {
  HAND_LIMIT: 7,            // límite de mano base
  MAX_STEPS: 8,             // máximo de pasos con los dados (antes de modificadores)
  INITIAL_DRAW: { eq: 3, obj: 3 },
  DROP_EVERY: 5,            // cae un drop cada N rondas
  MAX_DROPS: 2,             // drops a la vez en el tablero
  DROP_REWARD: { eq: 5, obj: 5 },
  HEAL: { venda: 2, botiquin: 5 },
  REVIVE_HP: 2,             // HP al revivir con botiquín
  MAX_ROUNDS: 200,          // tope de seguridad (empate)

  GRENADE: { range: 3, radius: 1, dmg: 3, ignoreVest: true, selfDamage: true },

  VESTS: { 1: 2, 2: 4, 3: 6 },        // nivel -> daño que resta
  BACKPACKS: { 1: 2, 2: 3, 3: 5 },    // nivel -> cartas extra de mano

  // hitOn: resultados del dado que aciertan (null = acierto automático)
  // autoHitWithin: acierto automático si el objetivo está a esa distancia o menos
  // minRange: distancia mínima para poder disparar
  // pierce: paredes que puede atravesar la línea de tiro
  // move: modificador de pasos mientras está equipada
  WEAPONS: {
    ak47:     { name: 'AK-47',        range: 3, shots: 3, hitOn: [3, 4, 5, 6], dmg: 3, ammo: 'light', move: 0 },
    mk46:     { name: 'MK46',         range: 2, shots: 6, hitOn: [4, 5, 6],    dmg: 3, ammo: 'light', move: -2 },
    mossberg: { name: 'Mossberg 500', range: 2, shots: 2, hitOn: [5, 6], autoHitWithin: 1, dmg: 6, ammo: 'heavy', move: 0 },
    awm:      { name: 'AWM',          range: 99, minRange: 3, shots: 1, hitOn: null, dmg: 8, ammo: 'heavy', move: -3, pierce: 1 },
    daga:     { name: 'Daga',         range: 1, shots: 1, hitOn: null, dmg: 5, ammo: null, move: 2, ignoreVest: true },
  },

  // Copias de cada carta en los mazos
  DECK_OBJ: { venda: 8, botiquin: 6, ammo_light: 18, ammo_heavy: 8, granada: 8 },
  DECK_EQ: {
    vest1: 3, vest2: 3, vest3: 2,
    backpack1: 2, backpack2: 2, backpack3: 2,
    ak47: 3, awm: 2, mossberg: 3, mk46: 3, daga: 5,
  },

  CHARACTERS: {
    baraquiel: {
      name: 'Baraquiel', hp: 20,
      healBonus: 2, healAura: 1, dmgDealtMod: -2, dmgTakenMod: -2,
      desc: ['Bendición: tus curaciones curan +2 y todos los enemigos pierden 1 HP directo. Al entrar busca un botiquín.',
             'Pacifista: tu daño causado −2. Daño recibido −2.'],
    },
    rino: {
      name: 'Rino', hp: 35, fixedMove: 5, doubleOn: [6], doubleMult: 2,
      desc: ['Vanguardia: no tira dados, mueve hasta 5 cada ronda. No puede equipar la daga.',
             'Atlas: sus chalecos no se gastan. Al recibir daño tira un dado: con 6, daño ×2.',
             'Corazón de acero: no puede curarse (sí revivir).'],
    },
    nocturne: {
      name: 'Nocturne', hp: 12, dagaDmg: 8,
      desc: ['Sangre fría: solo daga, que hace 8. Al entrar busca una daga.',
             'Disfraz: al recibir daño vuelve a uno de sus spawns.',
             'Camuflaje: no puede equipar mochila. Solo roba 1 carta por turno.'],
    },
    captain: {
      name: 'Captain', hp: 20, gladiadorHp: 10, heroDraw: { eq: 3, obj: 3 },
      desc: ['Gladiador (1 vez): a 0 HP sigue vivo hasta acabar su siguiente turno; si se cura o deja a un rival a 0, revive con 10. No revive con botiquín.',
             'Héroe: al matar, cura todo y roba 3 equip. + 3 objetos.',
             'Visión: al entrar actúa el último. Elige dónde caen los drops.'],
    },
    heartbeat: {
      name: 'Heartbeat', hp: 12, dmgMult: 2,
      desc: ['666: para acertar tira 3 dados; acierta si la suma es múltiplo de 6. Un acierto vale para el resto del turno.',
             'Pacto de almas: paga HP para completar la suma (mín. 1 HP). No puede curarse.',
             'Condenación: daño causado ×2.'],
    },
    lowtea: {
      name: 'LowTea', hp: 16, dodgeOn: [5, 6], dodgeHeal: 5,
      desc: ['Clasista: no equipa chalecos ni mochilas de nivel 1.',
             'Elegancia suprema: al recibir daño tira un dado; con 5–6 lo esquiva y cura 5.',
             'Mano oculta: 1 vez por turno, copia el valor de un dado guardado en el otro.'],
    },
    showmaker: {
      name: 'ShowMaker', hp: 16, dominioCost: 3,
      desc: ['Dominio: 1 vez por turno, descarta 3 cartas y busca un objeto a elegir.',
             'Instantáneo: sus armas solo disparan 1 bala por turno.',
             'Luces y acción: se mueve atravesando paredes y ventanas (acaba en casilla libre).'],
    },
    powder: {
      name: 'Powder', hp: 16, dmgTakenMod: 2, killDrawObj: 5, extraObj: 1,
      desc: ['Fuegos artificiales: lanzar granadas no acaba su turno. Al entrar busca una granada.',
             'Coleccionista: +1 objeto al inicio de su turno. Al matar roba 5 objetos.',
             'Rebelde: daño recibido +2. Al entrar actúa la primera.'],
    },
    eagle: {
      name: 'Eagle', hp: 20, extraEq: 1,
      desc: ['Arsenal: +1 equipamiento al inicio de su turno.',
             'Recarga: 1 vez por turno, descarta equipamiento y roba el mismo nº de objetos.',
             'Lealtad: solo puede usar el tipo de la primera arma que equipe.'],
    },
  },
};
