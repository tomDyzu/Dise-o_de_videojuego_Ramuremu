// ============================================================
//  MODERN COLISEUM — CONFIGURACIÓN DE EQUILIBRIO
//  Cambia aquí los números y recarga la página (F5).
//  Alcance: 1 = 3x3, 2 = 5x5, 3 = 7x7 (distancia contando diagonales), 99 = infinito.
// ============================================================
window.MC_CONFIG = {
  HAND_LIMIT: 7,            // límite de mano base
  MAX_STEPS: 8,             // máximo de pasos con los dados (antes de modificadores)
  INITIAL_DRAW: { eq: 3, obj: 3 },
  DROP_EVERY: 5,            // cae un drop al empezar las rondas N, 2N, 3N…
  MAX_DROPS: 2,             // drops a la vez en el tablero
  DROP_REWARD: { eq: 5, obj: 5 },
  HEAL: { venda: 2, botiquin: 4 },
  REVIVE_HP: 2,             // HP al revivir con botiquín
  MAX_ROUNDS: 200,          // tope de seguridad (empate)

  GRENADE: { range: 3, radius: 1, dmg: 3, ignoreVest: false, selfDamage: true },

  VESTS: { 1: 2, 2: 4, 3: 6 },        // nivel -> daño que resta
  BACKPACKS: { 1: 2, 2: 3, 3: 5 },    // nivel -> cartas extra de mano

  // hitOn: resultados del dado que aciertan (null = acierto automático)
  // autoHitWithin: acierto automático si el objetivo está a esa distancia o menos
  // minRange: distancia mínima para poder disparar
  // pierce: obstáculos (pared o drop) que puede atravesar la línea de tiro
  // move: modificador de pasos mientras está equipada
  // Las claves (ak47, mk46, mossberg, awm; heartbeat en los personajes) son internas: el nombre visible es `name`
  WEAPONS: {
    ak47:     { name: 'Persecutor', name_zh: '追猎者', range: 3, shots: 3, hitOn: [3, 4, 5, 6], dmg: 3, ammo: 'light', move: 0 },
    mk46:     { name: 'Cavalier', name_zh: '骑士', range: 2, shots: 6, hitOn: [4, 5, 6],    dmg: 3, ammo: 'light', move: -2 },
    mossberg: { name: 'Lifer', name_zh: '无期者', range: 2, shots: 2, hitOn: [5, 6], autoHitWithin: 1, dmg: 6, ammo: 'heavy', move: 0 },
    awm:      { name: 'Adjudicator', name_zh: '裁决者', range: 99, minRange: 3, shots: 1, hitOn: null, dmg: 8, ammo: 'heavy', move: -2, pierce: 1 },
    daga:     { name: 'Daga', name_zh: '匕首', range: 1, shots: 1, hitOn: null, dmg: 4, ammo: null, move: 2, ignoreVest: true },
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
      healBonus: 2, healAura: 1, dmgDealtMod: -2,
      revive: { venda: 4, botiquin: 6 },   // Pureza: HP al revivir con cada carta
      desc: ['Bendición: tus curaciones curan +2 y todos los enemigos pierden 1 HP directo. Al entrar busca un botiquín.',
             'Pacifista: tu daño causado −2.',
             'Pureza: puede revivir con una venda (vuelve con 4 HP); con botiquín revive con 6 HP.'],
      desc_zh: ['祝福：你的治疗额外 +2，并且所有敌人直接失去 1 HP。出场时检索一个医疗包。',
                '和平主义者：你造成的伤害 −2。',
                '纯洁：可以用绷带复活（以 4 HP 复活）；用医疗包复活时为 6 HP。'],
      duo: 'Orar (dúo): puedes usar tus cartas de curación en tu aliado, a cualquier distancia.',
      duo_zh: '祈祷（双人）：你可以对队友使用治疗牌，不限距离。',
    },
    rino: {
      name: 'Rino', name_zh: '里诺', hp: 35, fixedMove: 5, doubleOn: [6], doubleMult: 2, atlasReduce: 1,
      desc: ['Vanguardia: no tira dados, mueve hasta 5 cada ronda. No puede equipar la daga.',
             'Atlas: sus chalecos no se gastan. Al recibir daño tira un dado: con 6, daño ×2; si no, daño −1.',
             'Corazón de acero: no puede usar cartas de curación, pero sí revivir y recibir curación de otros (Orar).'],
      desc_zh: ['先锋：不掷骰子，每轮最多移动 5 格。不能装备匕首。',
                '阿特拉斯：防弹衣不会损耗。受到伤害时掷一颗骰子：掷出 6 则伤害 ×2，否则伤害 −1。',
                '钢铁之心：不能使用治疗牌，但可以复活，也可以接受他人的治疗（祈祷）。'],
    },
    nocturne: {
      name: 'Nocturne', name_zh: '夜曲', hp: 20, dagaDmg: 8,
      desc: ['Sangre fría: solo daga, que hace 8. Al entrar busca una daga.',
             'Disfraz: al recibir daño vuelve a uno de sus spawns.',
             'Camuflaje: no puede equipar mochila. Solo roba 1 carta por turno.'],
      desc_zh: ['冷血：只能用匕首，匕首造成 8 点伤害。出场时检索一把匕首。',
                '伪装：受到伤害后回到自己的一个出生点。',
                '迷彩：不能装备背包。每回合只抽 1 张牌。'],
    },
    captain: {
      name: 'Captain', name_zh: '队长', hp: 16, gladiadorHp: 10, heroDraw: { eq: 3, obj: 3 },
      desc: ['Gladiador (1 vez): a 0 HP sigue vivo hasta acabar su siguiente turno; si deja a un rival a 0, revive con 10. No revive con botiquín.',
             'Héroe: al matar, cura todo y roba 3 equip. + 3 objetos.',
             'Visión: elige dónde caen los drops.'],
      desc_zh: ['角斗士（1 次）：HP 降到 0 时仍存活到自己下个回合结束；期间若将对手打到 0 HP，则以 10 HP 复活。不能用医疗包复活。',
                '英雄：击杀后回满 HP，并抽 3 张装备牌 + 3 张道具牌。',
                '远见：决定空投的落点。'],
    },
    heartbeat: {
      name: 'Kardia', name_zh: '卡迪亚', hp: 16, dmgMult: 2, pactoRate: 3,
      desc: ['666: para acertar tira 3 dados; acierta si la suma es múltiplo de 6. Un acierto vale para el resto del turno.',
             'Pacto de almas: cada 3 HP pagados suma +1 a la tirada (mín. 1 HP). No puede recibir curación ni revivir.',
             'Condenación: daño causado ×2. Se cura tanto como el daño final que causa.'],
      desc_zh: ['666：命中时掷 3 颗骰子，总和为 6 的倍数即命中。命中一次后，本回合剩余攻击都算命中。',
                '灵魂契约：每支付 3 HP 点数 +1（至少保留 1 HP）。不能接受治疗，也不能复活。',
                '诅咒：造成的伤害 ×2。回复与造成的最终伤害等量的 HP。'],
    },
    lowtea: {
      name: 'LowTea', name_zh: '下午茶', hp: 16, dodgeOn: [6], dodgeHeal: 5, gentilezaHeal: 3,
      desc: ['Clasista: no equipa chalecos ni mochilas de nivel 1.',
             'Elegancia suprema: al recibir daño tira un dado; con 6 lo esquiva y cura 5.',
             'Mano oculta: gasta un dado guardado para poner su valor en tu otro dado o en un dado de un rival.'],
      desc_zh: ['阶级主义：不装备 1 级防弹衣或 1 级背包。',
                '极致优雅：受到伤害时掷一颗骰子；掷出 6 则闪避并回复 5 HP。',
                '暗手：消耗一颗保留的骰子，把它的点数放到你的另一颗骰子或对手的一颗骰子上。'],
      duo: 'Gentileza (dúo): cuando esquivas un ataque, tu aliado también se cura +3.',
      duo_zh: '温柔（双人）：你闪避攻击时，你的队友也回复 3 HP。',
    },
    showmaker: {
      name: 'ShowMaker', name_zh: '许秀', hp: 20, dominioCost: 2, capaOn: [4, 5, 6],
      desc: ['Dominio: 1 vez por turno, descarta 2 cartas y busca un objeto a elegir.',
             'Secreto: su equipamiento está oculto para los rivales hasta que se usa o se descarta. Sus armas se gastan tras usarlas una vez.',
             'Luces y acción: se mueve atravesando paredes y ventanas (acaba en casilla libre).',
             'Capa mágica: si recibe daño de un arma de un rival y sigue vivo, tira un dado; con 4–6 le roba esa arma (a su mano).'],
      desc_zh: ['支配：每回合 1 次，弃掉 2 张牌并检索一张指定的道具牌。',
                '秘密：装备对其他玩家隐藏，使用或弃掉时才公开。武器使用一次后即消耗。',
                '灯光与动作：移动时可穿过墙壁和窗户（须停在空格子上）。',
                '魔术斗篷：被对手的武器造成伤害且仍存活时掷一颗骰子；掷出 4–6 则夺走那把武器（放入手牌）。'],
      duo: '¡¡¡Sorpresa!!! (dúo): 1 vez por partida, cambias tu posición con la de tu compañero. No acaba tu turno.',
      duo_zh: '惊喜！！！（双人）：每局 1 次，与队友交换位置。不结束回合。',
    },
    powder: {
      name: 'Powder', name_zh: '炮炮', hp: 20, dmgTakenMod: 1, killDrawObj: 5, extraObj: 1,
      desc: ['Fuegos artificiales: sin límite de granadas por turno (lanzarlas no acaba su turno). Al entrar busca una granada.',
             'Coleccionista: +1 objeto al inicio de su turno. Al matar (rival o aliado) roba 5 objetos.',
             'Rebelde: daño recibido +1. No puede equipar chalecos.'],
      desc_zh: ['烟花：每回合投掷手雷不限次数（投掷不会结束回合）。出场时检索一枚手雷。',
                '收藏家：回合开始时额外抽 1 张道具牌。击杀（敌人或队友）后抽 5 张道具牌。',
                '叛逆：受到的伤害 +1。不能装备防弹衣。'],
    },
    calamity: {
      name: 'Calamity', name_zh: '哑酗', hp: 16, extraEq: 1, recargaCost: 2, recargaDraw: 1,
      desc: ['Arsenal: +1 equipamiento al inicio de su turno.',
             'Recarga: 1 vez por turno, descarta 2 equipamientos a elegir y roba 1 objeto.',
             'Lealtad: la primera arma que equipe es la única que puede usar en toda la partida.'],
      desc_zh: ['军火库：回合开始时额外抽 1 张装备牌。',
                '换装：每回合 1 次，弃掉任意 2 张装备牌并抽 1 张道具牌。',
                '忠诚：第一次装备的武器是整局唯一能使用的武器。'],
      duo: 'Experiencia madura (dúo): puedes pasar una carta de equipamiento a tu aliado a cualquier distancia (sigue siendo 1 carta por turno).',
      duo_zh: '老练经验（双人）：可将一张装备牌传给队友，不限距离（仍然每回合只能传 1 张牌）。',
    },
  },
};
