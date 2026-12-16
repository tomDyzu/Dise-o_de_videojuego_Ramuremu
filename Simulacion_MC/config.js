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
    ak47:     { name: 'AK-47', name_zh: 'AK-47', range: 3, shots: 3, hitOn: [3, 4, 5, 6], dmg: 3, ammo: 'light', move: 0 },
    mk46:     { name: 'MK46', name_zh: 'MK46', range: 2, shots: 6, hitOn: [4, 5, 6],    dmg: 3, ammo: 'light', move: -2 },
    mossberg: { name: 'Mossberg 500', name_zh: '莫斯伯格 500', range: 2, shots: 2, hitOn: [5, 6], autoHitWithin: 1, dmg: 6, ammo: 'heavy', move: 0 },
    awm:      { name: 'AWM', name_zh: 'AWM', range: 99, minRange: 3, shots: 1, hitOn: null, dmg: 8, ammo: 'heavy', move: -3, pierce: 1 },
    daga:     { name: 'Daga', name_zh: '匕首', range: 1, shots: 1, hitOn: null, dmg: 5, ammo: null, move: 2, ignoreVest: true },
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
      name: 'Baraquiel', name_zh: '巴拉基尔', hp: 20,
      healBonus: 2, healAura: 1, dmgDealtMod: -2, dmgTakenMod: 1,
      desc: ['Bendición: tus curaciones curan +2 y todos los enemigos pierden 1 HP directo. Al entrar busca un botiquín.',
             'Pacifista: tu daño causado −2. Daño recibido +1.'],
      desc_zh: ['祝福：你的治疗额外 +2，并且所有敌人直接失去 1 HP。出场时检索一个医疗包。',
                '和平主义者：你造成的伤害 −2，受到的伤害 +1。'],
      duo: 'Orar (dúo): puedes usar tus cartas de curación en tu aliado, a cualquier distancia.',
      duo_zh: '祈祷（双人）：你可以对队友使用治疗牌，不限距离。',
    },
    rino: {
      name: 'Rino', name_zh: '里诺', hp: 35, fixedMove: 5, doubleOn: [6], doubleMult: 2, atlasReduce: 2,
      desc: ['Vanguardia: no tira dados, mueve hasta 5 cada ronda. No puede equipar la daga.',
             'Atlas: sus chalecos no se gastan. Al recibir daño tira un dado: con 6, daño ×2; si no, daño −2.',
             'Corazón de acero: no puede curarse ni usar curaciones (sí revivir).'],
      desc_zh: ['先锋：不掷骰子，每轮最多移动 5 格。不能装备匕首。',
                '阿特拉斯：防弹衣不会损耗。受到伤害时掷一颗骰子：掷出 6 则伤害 ×2，否则伤害 −2。',
                '钢铁之心：无法接受治疗，也不能使用治疗牌（可以复活）。'],
    },
    nocturne: {
      name: 'Nocturne', name_zh: '夜曲', hp: 16, dagaDmg: 8,
      desc: ['Sangre fría: solo daga, que hace 8. Al entrar busca una daga.',
             'Disfraz: al recibir daño vuelve a uno de sus spawns.',
             'Camuflaje: no puede equipar mochila. Solo roba 1 carta por turno.'],
      desc_zh: ['冷血：只能用匕首，匕首造成 8 点伤害。出场时检索一把匕首。',
                '伪装：受到伤害后回到自己的一个出生点。',
                '迷彩：不能装备背包。每回合只抽 1 张牌。'],
    },
    captain: {
      name: 'Captain', name_zh: '队长', hp: 20, gladiadorHp: 10, heroDraw: { eq: 3, obj: 3 },
      desc: ['Gladiador (1 vez): a 0 HP sigue vivo hasta acabar su siguiente turno; si se cura o deja a un rival a 0, revive con 10. No revive con botiquín.',
             'Héroe: al matar, cura todo y roba 3 equip. + 3 objetos.',
             'Visión: al entrar actúa el último. Elige dónde caen los drops.'],
      desc_zh: ['角斗士（1 次）：HP 降到 0 时仍存活到自己下个回合结束；期间若获得治疗或将对手打到 0 HP，则以 10 HP 复活。不能用医疗包复活。',
                '英雄：击杀后回满 HP，并抽 3 张装备牌 + 3 张道具牌。',
                '远见：出场后最后一个行动。决定空投的落点。'],
    },
    heartbeat: {
      name: 'Heartbeat', name_zh: '心跳', hp: 12, dmgMult: 2,
      desc: ['666: para acertar tira 3 dados; acierta si la suma es múltiplo de 6. Un acierto vale para el resto del turno.',
             'Pacto de almas: paga HP para completar la suma (mín. 1 HP).',
             'Condenación: daño causado ×2.'],
      desc_zh: ['666：命中时掷 3 颗骰子，总和为 6 的倍数即命中。命中一次后，本回合剩余攻击都算命中。',
                '灵魂契约：可支付 HP 补足点数（至少保留 1 HP）。',
                '诅咒：造成的伤害 ×2。'],
    },
    lowtea: {
      name: 'LowTea', name_zh: '下午茶', hp: 12, dodgeOn: [5, 6], dodgeHeal: 5,
      desc: ['Clasista: no equipa chalecos ni mochilas de nivel 1.',
             'Elegancia suprema: al recibir daño tira un dado; con 5–6 lo esquiva y cura 5.',
             'Mano oculta: gasta un dado guardado para poner su valor en tu otro dado o en un dado de un rival.'],
      desc_zh: ['阶级主义：不装备 1 级防弹衣或 1 级背包。',
                '极致优雅：受到伤害时掷一颗骰子；掷出 5–6 则闪避并回复 5 HP。',
                '暗手：消耗一颗保留的骰子，把它的点数放到你的另一颗骰子或对手的一颗骰子上。'],
      duo: 'Gentileza (dúo): cuando esquivas un ataque, tu aliado también se cura +5.',
      duo_zh: '温柔（双人）：你闪避攻击时，你的队友也回复 5 HP。',
    },
    showmaker: {
      name: 'ShowMaker', name_zh: '许秀', hp: 20, dominioCost: 2,
      desc: ['Dominio: 1 vez por turno, descarta 2 cartas y busca un objeto a elegir.',
             'Secreto: su equipamiento está oculto para los rivales hasta que se usa o se descarta. Sus armas se gastan tras usarlas una vez.',
             'Luces y acción: se mueve atravesando paredes y ventanas (acaba en casilla libre).'],
      desc_zh: ['支配：每回合 1 次，弃掉 2 张牌并检索一张指定的道具牌。',
                '秘密：装备对其他玩家隐藏，使用或弃掉时才公开。武器使用一次后即消耗。',
                '灯光与动作：移动时可穿过墙壁和窗户（须停在空格子上）。'],
      duo: '¡¡¡Sorpresa!!! (dúo): 1 vez por partida, cambias tu posición con la de tu compañero. No acaba tu turno.',
      duo_zh: '惊喜！！！（双人）：每局 1 次，与队友交换位置。不结束回合。',
    },
    powder: {
      name: 'Powder', name_zh: '炮炮', hp: 16, dmgTakenMod: 1, killDrawObj: 5, extraObj: 2,
      desc: ['Fuegos artificiales: sin límite de granadas por turno (lanzarlas no acaba su turno). Al entrar busca una granada.',
             'Coleccionista: +2 objetos al inicio de su turno. Al matar (rival o aliado) roba 5 objetos.',
             'Rebelde: daño recibido +1. Al entrar actúa la primera.'],
      desc_zh: ['烟花：每回合投掷手雷不限次数（投掷不会结束回合）。出场时检索一枚手雷。',
                '收藏家：回合开始时额外抽 2 张道具牌。击杀（敌人或队友）后抽 5 张道具牌。',
                '叛逆：受到的伤害 +1。出场后第一个行动。'],
    },
    mauvesmog: {
      name: 'MauveSmog', name_zh: '紫霾', hp: 16, extraEq: 1,
      desc: ['Arsenal: +1 equipamiento al inicio de su turno.',
             'Recarga: 1 vez por turno, descarta equipamiento y roba el mismo nº de objetos.',
             'Lealtad: la primera arma que equipe es la única que puede usar en toda la partida.'],
      desc_zh: ['军火库：回合开始时额外抽 1 张装备牌。',
                '换装：每回合 1 次，弃掉若干装备牌并抽同样数量的道具牌。',
                '忠诚：第一次装备的武器是整局唯一能使用的武器。'],
      duo: 'Experiencia madura (dúo): puedes pasar una carta de equipamiento a tu aliado a cualquier distancia (sigue siendo 1 carta por turno).',
      duo_zh: '老练经验（双人）：可将一张装备牌传给队友，不限距离（仍然每回合只能传 1 张牌）。',
    },
  },
};
