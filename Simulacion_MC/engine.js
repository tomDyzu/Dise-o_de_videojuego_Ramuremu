// ============================================================
//  MODERN COLISEUM — MOTOR DE REGLAS (1 vs 1)
//  No depende de la interfaz: lo usan tanto el modo hotseat
//  como el simulador automático.
//
//  Un "controlador" por jugador decide por él:
//    controller.decide(game, pid, kind, data) -> Promise<respuesta>
//    controller.playTurn(game, pid)           -> Promise (acaba cuando acaba el turno)
// ============================================================
(function (global) {
  'use strict';

  const COLS = 'ABCDEFGHIJKLM';
  const SIZE = 13;
  const EPS = 1e-6;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const coord = (x, y) => COLS[x] + (y + 1);
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const manh = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const inB = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
  const fail = reason => ({ ok: false, reason });

  // Segmento contra rectángulo (Liang–Barsky)
  function segHitsBox(x0, y0, x1, y1, minx, miny, maxx, maxy) {
    let t0 = 0, t1 = 1;
    const dx = x1 - x0, dy = y1 - y0;
    const p = [-dx, dx, -dy, dy];
    const q = [x0 - minx, maxx - x0, y0 - miny, maxy - y0];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; }
      else {
        const r = q[i] / p[i];
        if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
        else { if (r < t0) return false; if (r < t1) t1 = r; }
      }
    }
    return true;
  }

  const CARD_INFO = {
    venda: { deck: 'obj', cat: 'heal' },
    botiquin: { deck: 'obj', cat: 'heal' },
    ammo_light: { deck: 'obj', cat: 'ammo', ammo: 'light' },
    ammo_heavy: { deck: 'obj', cat: 'ammo', ammo: 'heavy' },
    granada: { deck: 'obj', cat: 'grenade' },
    vest1: { deck: 'eq', cat: 'vest', level: 1 },
    vest2: { deck: 'eq', cat: 'vest', level: 2 },
    vest3: { deck: 'eq', cat: 'vest', level: 3 },
    backpack1: { deck: 'eq', cat: 'backpack', level: 1 },
    backpack2: { deck: 'eq', cat: 'backpack', level: 2 },
    backpack3: { deck: 'eq', cat: 'backpack', level: 3 },
    ak47: { deck: 'eq', cat: 'weapon' },
    awm: { deck: 'eq', cat: 'weapon' },
    mossberg: { deck: 'eq', cat: 'weapon' },
    mk46: { deck: 'eq', cat: 'weapon' },
    daga: { deck: 'eq', cat: 'weapon' },
  };

  function parseMap(def) {
    const tiles = [], dropCells = [], spawns = [[], []];
    for (let y = 0; y < SIZE; y++) {
      const row = [];
      for (let x = 0; x < SIZE; x++) {
        const c = def.rows[y][x];
        if (c === 'D') dropCells.push({ x, y });
        if (c === 'A') spawns[0].push({ x, y });
        if (c === 'B') spawns[1].push({ x, y });
        row.push(c === '#' || c === 'W' ? c : '.');
      }
      tiles.push(row);
    }
    return { name: def.name, tiles, dropCells, spawns };
  }

  class Game {
    constructor({ config, map, controllers, names, seed }) {
      this.cfg = config;
      this.map = parseMap(map);
      this.controllers = controllers;
      this.rng = seed == null ? Math.random : mulberry32(seed);
      this.uidc = 1;
      this.logLines = [];
      this.onChange = null;
      this.onLog = null;
      this.round = 0;
      this.drops = [];
      this.winner = null;      // pid ganador, -1 = empate
      this.turn = null;
      this.roundOrder = [];
      this.busy = false;
      this._turnResolve = null;
      this.players = [0, 1].map(i => ({
        id: i, name: (names && names[i]) || (i ? 'Jugador B' : 'Jugador A'),
        roster: [], chars: {}, active: null, hand: [],
        dice: [1, 1], kept: [false, false], keptFromLast: [false, false], order: i + 1,
      }));
      this.decks = { obj: [], eq: [] };
      this.stats = { dmgDealt: [0, 0], kills: [0, 0], shots: [0, 0], hits: [0, 0], drops: [0, 0], heals: [0, 0], byChar: {}, byWeapon: {} };
      this.quiet = false;      // true = no guardar registro (simulaciones)
      this.firstPid = null;
    }
    charStat(key) { return this.stats.byChar[key] || (this.stats.byChar[key] = { dmg: 0, kills: 0, deaths: 0, turns: 0, dmgTaken: 0 }); }
    weaponStat(kind) { return this.stats.byWeapon[kind] || (this.stats.byWeapon[kind] = { uses: 0, shots: 0, hits: 0, dmg: 0, kills: 0 }); }

    // ---------------- utilidades ----------------
    d6() { return 1 + Math.floor(this.rng() * 6); }
    pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    tile(x, y) { return inB(x, y) ? this.map.tiles[y][x] : '#'; }
    dropAt(x, y) { return this.drops.some(d => d.x === x && d.y === y); }
    allOnBoard() { const r = []; for (const p of this.players) { const c = this.activeChar(p.id); if (c && c.onBoard) r.push(c); } return r; }
    charAt(x, y) { return this.allOnBoard().find(c => c.x === x && c.y === y) || null; }
    activeChar(pid) { const p = this.players[pid]; return p.active ? p.chars[p.active] : null; }
    cur() { return this.turn ? this.activeChar(this.turn.pid) : null; }
    orderedPids() { return this.players.slice().sort((a, b) => a.order - b.order).map(p => p.id); }
    coord(x, y) { return coord(x, y); }
    charCfg(key) { return this.cfg.CHARACTERS[key]; }

    log(text) {
      if (this.quiet) return;
      const line = { round: this.round, text };
      this.logLines.push(line);
      if (this.onLog) this.onLog(line);
    }
    emit() { if (this.onChange) this.onChange(); }
    decide(pid, kind, data) { return this.controllers[pid].decide(this, pid, kind, data || {}); }

    cardLabel(card) {
      const k = card.kind, C = this.cfg, info = CARD_INFO[k];
      switch (k) {
        case 'venda': return `Venda (+${C.HEAL.venda})`;
        case 'botiquin': return `Botiquín (+${C.HEAL.botiquin})`;
        case 'ammo_light': return 'Munición ligera';
        case 'ammo_heavy': return 'Munición pesada';
        case 'granada': return 'Granada';
      }
      if (info.cat === 'vest') return `Chaleco Nv${info.level} (−${C.VESTS[info.level]})`;
      if (info.cat === 'backpack') return `Mochila Nv${info.level} (+${C.BACKPACKS[info.level]})`;
      return C.WEAPONS[k].name;
    }
    cardInfo(card) { return CARD_INFO[card.kind]; }

    makeDecks() {
      for (const [deck, table] of [['obj', this.cfg.DECK_OBJ], ['eq', this.cfg.DECK_EQ]]) {
        this.decks[deck] = [];
        for (const [kind, n] of Object.entries(table)) for (let i = 0; i < n; i++) this.decks[deck].push({ uid: this.uidc++, kind });
        this.shuffle(this.decks[deck]);
      }
    }
    draw(pid, deck, n) {
      const p = this.players[pid]; let got = 0;
      for (let i = 0; i < n; i++) { const c = this.decks[deck].shift(); if (!c) break; p.hand.push(c); got++; }
      return got;
    }
    discardCard(card) { this.decks[CARD_INFO[card.kind].deck].push(card); }
    takeFromHand(pid, uid) {
      const h = this.players[pid].hand, i = h.findIndex(c => c.uid === uid);
      return i < 0 ? null : h.splice(i, 1)[0];
    }
    searchDeck(pid, deck, kind) {
      const d = this.decks[deck], i = d.findIndex(c => c.kind === kind);
      if (i < 0) { this.log(`  No queda ninguna carta "${kind}" en el mazo.`); return false; }
      const card = d.splice(i, 1)[0];
      this.players[pid].hand.push(card);
      this.shuffle(d);
      this.log(`  Busca en el mazo: ${this.cardLabel(card)}.`);
      return true;
    }
    countAmmo(pid, type) { return this.players[pid].hand.filter(c => c.kind === 'ammo_' + type).length; }
    consumeAmmo(pid, type) {
      const h = this.players[pid].hand, i = h.findIndex(c => c.kind === 'ammo_' + type);
      if (i >= 0) this.discardCard(h.splice(i, 1)[0]);
    }
    handLimit(pid) {
      const ch = this.activeChar(pid);
      const bp = ch && ch.equip.backpack ? this.cfg.BACKPACKS[CARD_INFO[ch.equip.backpack.kind].level] : 0;
      return this.cfg.HAND_LIMIT + bp;
    }
    setOrder(pid, pos) {
      const others = this.orderedPids().filter(p => p !== pid);
      const list = pos === 'first' ? [pid, ...others] : [...others, pid];
      list.forEach((p, i) => { this.players[p].order = i + 1; });
    }

    newChar(key, pid) {
      const cc = this.charCfg(key);
      return {
        key, owner: pid, name: cc.name, hp: cc.hp, maxHp: cc.hp, x: -1, y: -1,
        onBoard: false, dead: false, deployed: false,
        equip: { weapon: null, vest: null, backpack: null },
        gladiadorUsed: false, gladiadorActive: false, gladiadorTurnStarted: false, firstWeapon: null,
      };
    }

    // ---------------- bucle principal ----------------
    async run() {
      await this.setup();
      while (this.winner == null) {
        this.startRound();
        for (const pid of this.roundOrder) {
          if (this.winner != null) break;
          if (!this.activeChar(pid)) continue;
          await this.beginTurn(pid);
          if (!this.turn.ended && this.winner == null) await this.controllers[pid].playTurn(this, pid);
          await this.endTurn(pid);
        }
        if (this.winner != null) break;
        await this.endRound();
        if (this.round > this.cfg.MAX_ROUNDS) { this.winner = -1; this.log('Límite de rondas: empate.'); }
      }
      this.turn = null;
      this.emit();
      return this.winner;
    }

    async setup() {
      const C = this.cfg;
      this.makeDecks();
      let r0, r1;
      do { r0 = this.d6(); r1 = this.d6(); } while (r0 === r1);
      const f = r0 > r1 ? 0 : 1, s = 1 - f;
      this.log(`Mapa: ${this.map.name}.`);
      this.log(`Tirada inicial: ${this.players[0].name} ${r0} – ${this.players[1].name} ${r1}. Elige primero ${this.players[f].name}.`);
      this.emit();
      const taken = new Set();
      for (const pid of [f, s, s, f, f, s]) {
        const available = Object.keys(C.CHARACTERS).filter(k => !taken.has(k));
        let key = await this.decide(pid, 'draftPick', { available });
        if (!available.includes(key)) key = available[0];
        taken.add(key);
        this.players[pid].roster.push(key);
        this.players[pid].chars[key] = this.newChar(key, pid);
        this.log(`${this.players[pid].name} elige a ${C.CHARACTERS[key].name}.`);
        this.emit();
      }
      const goFirst = await this.decide(s, 'goFirst', {});
      const first = goFirst ? s : f;
      this.players[first].order = 1; this.players[1 - first].order = 2;
      this.firstPid = first;
      this.log(`${this.players[first].name} juega primero.`);
      const firsts = [];
      for (const pid of [0, 1]) {
        const roster = this.players[pid].roster;
        let k = await this.decide(pid, 'firstChar', { options: roster.slice() });
        if (!roster.includes(k)) k = roster[0];
        firsts[pid] = k;
      }
      for (const pid of this.orderedPids()) await this.deploy(pid, firsts[pid]);
      for (const p of this.players) { this.draw(p.id, 'eq', C.INITIAL_DRAW.eq); this.draw(p.id, 'obj', C.INITIAL_DRAW.obj); }
      this.round = 1;
      this.emit();
    }

    startRound() {
      for (const p of this.players) {
        for (let i = 0; i < 2; i++) {
          p.keptFromLast[i] = p.kept[i];
          if (!p.kept[i]) p.dice[i] = this.d6();
        }
        p.kept = [false, false];
      }
      this.roundOrder = this.orderedPids();
      this.log(`===== Ronda ${this.round} =====`);
      this.emit();
    }

    async endRound() {
      if (this.round % this.cfg.DROP_EVERY === 0) await this.spawnDrop();
      this.round++;
    }

    async beginTurn(pid) {
      const p = this.players[pid], ch = this.activeChar(pid);
      this.turn = {
        pid, ended: false, mode: null, base: 0, used: 0, diceUsed: [false, false],
        dominio: false, recarga: false, manoOculta: false, hbSuccess: false,
      };
      if (ch.gladiadorActive) ch.gladiadorTurnStarted = true;
      this.charStat(ch.key).turns++;
      this.log(`— Turno de ${p.name} (${ch.name}, ${ch.hp} HP) —`);
      this.emit();
      const single = ch.key === 'nocturne';
      const options = single ? ['obj1', 'eq1'] : ['obj2', 'eq2', 'mix'];
      let choice = await this.decide(pid, 'draw', { options });
      if (!options.includes(choice)) choice = options[0];
      const plan = { obj2: [2, 0], eq2: [0, 2], mix: [1, 1], obj1: [1, 0], eq1: [0, 1] }[choice];
      const go = this.draw(pid, 'obj', plan[0]), ge = this.draw(pid, 'eq', plan[1]);
      this.log(`  Roba ${go} objeto(s) y ${ge} equipamiento(s).`);
      if (ch.key === 'powder' && this.draw(pid, 'obj', this.charCfg('powder').extraObj)) this.log('  Coleccionista: +1 objeto.');
      if (ch.key === 'eagle' && this.draw(pid, 'eq', this.charCfg('eagle').extraEq)) this.log('  Arsenal: +1 equipamiento.');
      this.emit();
    }

    async endTurn(pid) {
      const p = this.players[pid], t = this.turn;
      if (this.winner == null) {
        const ch = this.activeChar(pid);
        if (ch && ch.gladiadorActive && ch.gladiadorTurnStarted) {
          this.log(`  Gladiador: ${ch.name} no lo consigue y cae.`);
          await this.killChar(ch, null);
        }
      }
      if (this.winner != null) { this.turn = null; return; }
      const ch = this.activeChar(pid);
      p.kept = [false, false];
      if (ch && ch.key !== 'rino' && t) {
        const unused = [0, 1].filter(i => !t.diceUsed[i]);
        if (unused.length) {
          const keep = await this.decide(pid, 'keepDice', { dice: unused.map(i => ({ i, v: p.dice[i] })) });
          for (const i of keep || []) if (unused.includes(i)) p.kept[i] = true;
          const k = [0, 1].filter(i => p.kept[i]).map(i => p.dice[i]);
          if (k.length) this.log(`  Guarda dado(s): ${k.join(', ')}.`);
        }
      }
      const lim = this.handLimit(pid);
      if (p.hand.length > lim) {
        const n = p.hand.length - lim;
        let uids = await this.decide(pid, 'discardDown', { n, limit: lim });
        uids = (uids || []).filter(u => p.hand.some(c => c.uid === u)).slice(0, n);
        while (uids.length < n) { const c = p.hand.find(c => !uids.includes(c.uid)); uids.push(c.uid); }
        for (const u of uids) this.discardCard(this.takeFromHand(pid, u));
        this.log(`  Descarta ${n} carta(s) por límite de mano (${lim}).`);
      }
      this.turn = null;
      this.emit();
    }

    // Envoltorio de las acciones del jugador activo
    async act(fn) {
      if (this.busy) return fail('Espera a que termine la acción anterior');
      if (!this.turn || this.turn.ended || this.winner != null) return fail('No es momento de actuar');
      this.busy = true;
      let res;
      try { res = (await fn()) || { ok: true }; }
      finally {
        this.busy = false;
        this.emit();
        if (this.turn && (this.turn.ended || this.winner != null) && this._turnResolve) {
          const r = this._turnResolve; this._turnResolve = null; r();
        }
      }
      return res;
    }

    // ---------------- movimiento ----------------
    moveMod(ch) { const w = ch.equip.weapon; return w ? (this.cfg.WEAPONS[w.kind].move || 0) : 0; }
    moveInfo() {
      const t = this.turn, ch = this.cur();
      if (!t || !t.mode || !ch) return null;
      const total = Math.max(0, t.base + this.moveMod(ch));
      return { total, used: t.used, left: Math.max(0, total - t.used), mod: this.moveMod(ch), base: t.base };
    }
    chooseMove(mode) {
      return this.act(async () => {
        const t = this.turn, ch = this.cur(), p = this.players[t.pid], M = this.cfg.MAX_STEPS;
        if (t.mode) return fail('Ya has elegido tu movimiento');
        if (ch.key === 'rino') { t.mode = 'fixed'; t.base = this.charCfg('rino').fixedMove; }
        else if (mode === 'd0' || mode === 'd1') { const i = +mode[1]; t.mode = mode; t.base = Math.min(M, p.dice[i]); t.diceUsed[i] = true; }
        else if (mode === 'sum') { t.mode = 'sum'; t.base = Math.min(M, p.dice[0] + p.dice[1]); t.diceUsed = [true, true]; }
        else return fail('Modo no válido');
        const mi = this.moveInfo();
        this.log(`  Movimiento: ${t.base}${mi.mod ? (mi.mod > 0 ? ' +' : ' ') + mi.mod : ''} = ${mi.total} pasos.`);
      });
    }
    reachable() {
      const t = this.turn, ch = this.cur();
      if (!t || !t.mode || !ch || t.ended) return new Map();
      return this.reachableWith(ch, this.moveInfo().left);
    }
    // Casillas a las que llega `ch` con `left` pasos: Map "x,y" -> pasos
    reachableWith(ch, left) {
      const res = new Map(), sm = ch.key === 'showmaker';
      const dist = new Map(), K = (x, y) => x + ',' + y, q = [[ch.x, ch.y]];
      dist.set(K(ch.x, ch.y), 0);
      while (q.length) {
        const [x, y] = q.shift(), d = dist.get(K(x, y));
        if (d >= left) continue;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy, k = K(nx, ny);
          if (!inB(nx, ny) || dist.has(k)) continue;
          if (this.dropAt(nx, ny) || this.charAt(nx, ny)) continue;
          const tl = this.tile(nx, ny);
          if ((tl === '#' || tl === 'W') && !sm) continue;
          dist.set(k, d + 1); q.push([nx, ny]);
        }
      }
      for (const [k, d] of dist) {
        if (!d) continue;
        const [x, y] = k.split(',').map(Number);
        if (this.tile(x, y) !== '.') continue;
        res.set(k, d);
      }
      return res;
    }
    moveTo(x, y) {
      return this.act(async () => {
        const t = this.turn, ch = this.cur();
        if (!t.mode) return fail('Primero elige qué dados usar');
        const d = this.reachable().get(x + ',' + y);
        if (!d) return fail('No puedes llegar a esa casilla');
        t.used += d;
        this.log(`  ${ch.name} se mueve ${coord(ch.x, ch.y)} → ${coord(x, y)} (${d} pasos).`);
        ch.x = x; ch.y = y;
      });
    }
    manoOculta(from) {
      return this.act(async () => {
        const t = this.turn, ch = this.cur(), p = this.players[t.pid];
        if (ch.key !== 'lowtea') return fail('Solo LowTea');
        if (t.manoOculta) return fail('Ya la usaste este turno');
        if (t.mode) return fail('Úsala antes de moverte');
        if (!p.keptFromLast[from]) return fail('Ese dado no estaba guardado');
        p.dice[1 - from] = p.dice[from];
        t.manoOculta = true;
        this.log(`  Mano oculta: el otro dado pasa a valer ${p.dice[from]}.`);
      });
    }

    // ---------------- línea de tiro ----------------
    losClear(x0, y0, x1, y1, pierce = 0) {
      const ax = x0 + 0.5, ay = y0 + 0.5, bx = x1 + 0.5, by = y1 + 0.5;
      let blocks = 0;
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
          if ((x === x0 && y === y0) || (x === x1 && y === y1)) continue;
          if (this.tile(x, y) !== '#' && !this.dropAt(x, y)) continue;
          if (segHitsBox(ax, ay, bx, by, x + EPS, y + EPS, x + 1 - EPS, y + 1 - EPS)) {
            if (++blocks > pierce) return false;
          }
        }
      }
      return true;
    }

    // ---------------- combate ----------------
    shootInfo(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid), tgt = this.activeChar(1 - pid);
      if (!ch || !tgt || !tgt.onBoard) return fail('Sin objetivo');
      const wc = ch.equip.weapon;
      if (!wc) return fail('Sin arma equipada');
      const w = this.cfg.WEAPONS[wc.kind], dist = cheb(ch, tgt);
      if (dist > w.range) return fail('Rival fuera de alcance');
      if (w.minRange && dist < w.minRange) return fail(`Demasiado cerca para el ${w.name}`);
      if (!this.losClear(ch.x, ch.y, tgt.x, tgt.y, w.pierce || 0)) return fail('Sin línea de tiro');
      let max = w.shots;
      if (w.ammo) max = Math.min(max, this.countAmmo(pid, w.ammo));
      if (ch.key === 'showmaker') max = Math.min(max, 1);
      if (max < 1) return fail(`Sin munición ${w.ammo === 'light' ? 'ligera' : 'pesada'}`);
      return { ok: true, maxShots: max, dist, target: tgt, weapon: w };
    }
    shoot(n) {
      return this.act(async () => {
        const pid = this.turn.pid, info = this.shootInfo(pid);
        if (!info.ok) return info;
        n = Math.max(1, Math.min((n | 0) || info.maxShots, info.maxShots));
        const ch = this.cur(), w = info.weapon, tgt = info.target, wkind = ch.equip.weapon.kind;
        let hits = 0; const rolls = [];
        for (let i = 0; i < n; i++) {
          if (w.ammo) this.consumeAmmo(pid, w.ammo);
          const r = await this.rollHit(ch, w, info.dist);
          rolls.push(r.txt); if (r.hit) hits++;
        }
        const per = (ch.key === 'nocturne' && wkind === 'daga') ? this.charCfg('nocturne').dagaDmg : w.dmg;
        this.stats.shots[pid] += n; this.stats.hits[pid] += hits;
        const ws = this.weaponStat(wkind); ws.uses++; ws.shots += n; ws.hits += hits;
        this.log(`  ${ch.name} dispara ${w.name} ×${n} a ${tgt.name} → [${rolls.join(' ')}] ${hits} impacto(s) = ${hits * per} daño.`);
        if (hits > 0) await this.dealDamage(ch, tgt, hits * per, { ignoreVest: !!w.ignoreVest, weapon: wkind });
        this.turn.ended = true;
      });
    }
    async rollHit(ch, w, dist) {
      if (ch.key === 'heartbeat') return this.rollHeartbeat(ch);
      if (!w.hitOn || (w.autoHitWithin && dist <= w.autoHitWithin)) return { hit: true, txt: 'auto' };
      const r = this.d6();
      return { hit: w.hitOn.includes(r), txt: String(r) + (w.hitOn.includes(r) ? '✓' : '✗') };
    }
    async rollHeartbeat(ch) {
      const t = this.turn;
      if (t.hbSuccess) return { hit: true, txt: '666↺' };
      const a = this.d6(), b = this.d6(), c = this.d6(), sum = a + b + c;
      if (sum % 6 === 0) { t.hbSuccess = true; return { hit: true, txt: `${a}+${b}+${c}=${sum}✓` }; }
      const need = 6 - (sum % 6);
      if (ch.hp - need >= 1) {
        const pay = await this.decide(ch.owner, 'pacto', { dice: [a, b, c], sum, need, hp: ch.hp });
        if (pay) {
          ch.hp -= need; t.hbSuccess = true;
          this.log(`  Pacto de almas: paga ${need} HP (${sum}+${need}=${sum + need}).`);
          return { hit: true, txt: `${sum}+${need}HP✓` };
        }
      }
      return { hit: false, txt: `${a}+${b}+${c}=${sum}✗` };
    }

    grenadeCells(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid), r = this.cfg.GRENADE.range, res = [];
      if (!ch) return res;
      for (let y = ch.y - r; y <= ch.y + r; y++) for (let x = ch.x - r; x <= ch.x + r; x++) {
        if (!inB(x, y) || this.tile(x, y) === '#' || this.dropAt(x, y)) continue;
        if (this.losClear(ch.x, ch.y, x, y, 0)) res.push({ x, y });
      }
      return res;
    }
    grenadeVictims(x, y, thrower) {
      const G = this.cfg.GRENADE;
      return this.allOnBoard().filter(c => cheb(c, { x, y }) <= G.radius && this.losClear(x, y, c.x, c.y, 0) && (G.selfDamage || c !== thrower));
    }
    throwGrenade(uid, x, y) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), G = this.cfg.GRENADE;
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card || card.kind !== 'granada') return fail('Esa carta no es una granada');
        if (!this.grenadeCells(pid).some(c => c.x === x && c.y === y)) return fail('No puedes lanzar ahí');
        this.discardCard(this.takeFromHand(pid, uid));
        let hit = true, txt = '';
        if (ch.key === 'heartbeat') { const r = await this.rollHeartbeat(ch); hit = r.hit; txt = ` [${r.txt}]`; }
        const gs = this.weaponStat('granada'); gs.uses++; gs.shots++; if (hit) gs.hits++;
        this.log(`  ${ch.name} lanza una granada a ${coord(x, y)}${txt}${hit ? '' : ' → falla'}.`);
        if (hit) {
          for (const v of this.grenadeVictims(x, y, ch)) {
            if (this.winner != null) break;
            if (v.onBoard && !v.dead) await this.dealDamage(ch, v, G.dmg, { ignoreVest: G.ignoreVest, weapon: 'granada' });
          }
        }
        if (ch.key !== 'powder') this.turn.ended = true;
      });
    }

    // Daño: impactos → atacante → chaleco → defensor → esquiva
    async dealDamage(src, tgt, raw, opts = {}) {
      const CH = this.cfg.CHARACTERS, parts = [String(raw)];
      let d = raw;
      if (d <= 0) return 0;
      if (src) {
        if (src.key === 'heartbeat') { d *= CH.heartbeat.dmgMult; parts.push(`×${CH.heartbeat.dmgMult} Condenación`); }
        if (src.key === 'baraquiel') { d += CH.baraquiel.dmgDealtMod; parts.push(`${CH.baraquiel.dmgDealtMod} Pacifista`); }
      }
      d = Math.max(0, d);
      if (d > 0 && !opts.ignoreVest && tgt.equip.vest) {
        const v = this.cfg.VESTS[CARD_INFO[tgt.equip.vest.kind].level];
        d = Math.max(0, d - v); parts.push(`−${v} chaleco`);
        if (tgt.key !== 'rino') { this.discardCard(tgt.equip.vest); tgt.equip.vest = null; }
      }
      if (d > 0) {
        if (tgt.key === 'baraquiel') { d += CH.baraquiel.dmgTakenMod; parts.push(`${CH.baraquiel.dmgTakenMod} Pacifista`); }
        if (tgt.key === 'powder') { d += CH.powder.dmgTakenMod; parts.push(`+${CH.powder.dmgTakenMod} Rebelde`); }
        d = Math.max(0, d);
      }
      if (d > 0 && tgt.key === 'rino') {
        const r = this.d6();
        if (CH.rino.doubleOn.includes(r)) { d *= CH.rino.doubleMult; parts.push(`×${CH.rino.doubleMult} Atlas(${r})`); }
        else parts.push(`Atlas(${r})`);
      }
      if (d > 0 && tgt.key === 'lowtea') {
        const r = this.d6();
        if (CH.lowtea.dodgeOn.includes(r)) {
          const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + CH.lowtea.dodgeHeal);
          this.log(`  ${tgt.name} esquiva (dado ${r}) y se cura ${tgt.hp - before}. [${parts.join(' ')}]`);
          return 0;
        }
        parts.push(`esquiva falla(${r})`);
      }
      if (d <= 0) { this.log(`  Daño anulado. [${parts.join(' ')}]`); return 0; }
      const before = tgt.hp;
      tgt.hp = Math.max(0, tgt.hp - d);
      this.recordDamage(src, tgt, before - tgt.hp, opts.weapon);
      this._lastWeapon = opts.weapon;
      this.log(`  ${tgt.name} recibe ${d} daño (${before}→${tgt.hp} HP). [${parts.join(' ')} = ${d}]`);
      await this.afterHpLoss(tgt, src, before);
      if (tgt.onBoard && !tgt.dead && tgt.hp > 0 && tgt.key === 'nocturne') await this.disfraz(tgt);
      return d;
    }
    recordDamage(src, tgt, amount, weapon) {
      if (!src || src.owner === tgt.owner || amount <= 0) return;
      this.stats.dmgDealt[src.owner] += amount;
      this.charStat(src.key).dmg += amount;
      this.charStat(tgt.key).dmgTaken += amount;
      if (weapon) this.weaponStat(weapon).dmg += amount;
    }
    async directDamage(src, tgt, n, why) {
      const before = tgt.hp;
      tgt.hp = Math.max(0, tgt.hp - n);
      this.recordDamage(src, tgt, before - tgt.hp, 'bendicion');
      this._lastWeapon = 'bendicion';
      this.log(`  ${why}: ${tgt.name} pierde ${before - tgt.hp} HP (${tgt.hp}).`);
      await this.afterHpLoss(tgt, src, before);
    }
    async afterHpLoss(tgt, src, before) {
      if (tgt.hp > 0 || before <= 0) return;
      if (src && src.gladiadorActive && src.owner !== tgt.owner) this.reviveGladiador(src, 'deja a un rival a 0 HP');
      await this.handleZero(tgt, src);
    }
    async disfraz(ch) {
      const cells = this.freeSpawns(ch.owner);
      if (!cells.length) return;
      const cell = cells.length === 1 ? cells[0] : await this.decide(ch.owner, 'spawn', { cells, reason: 'Disfraz' });
      const c = cells.find(s => s.x === cell.x && s.y === cell.y) || cells[0];
      this.log(`  Disfraz: ${ch.name} vuelve a ${coord(c.x, c.y)}.`);
      ch.x = c.x; ch.y = c.y;
    }
    reviveGladiador(ch, why) {
      ch.gladiadorActive = false;
      ch.hp = this.charCfg('captain').gladiadorHp;
      this.log(`  Gladiador: ${ch.name} ${why} y revive con ${ch.hp} HP.`);
    }
    async handleZero(tgt, src) {
      if (tgt.gladiadorActive) return;
      if (tgt.key === 'captain' && !tgt.gladiadorUsed) {
        tgt.gladiadorUsed = true; tgt.gladiadorActive = true; tgt.gladiadorTurnStarted = false;
        this.log(`  Gladiador: ${tgt.name} sigue en pie con 0 HP hasta el final de su próximo turno.`);
        return;
      }
      const owner = this.players[tgt.owner];
      if (tgt.key !== 'captain' && owner.hand.some(c => c.kind === 'botiquin')) {
        const yes = await this.decide(owner.id, 'revive', { char: tgt.key });
        if (yes) {
          const card = owner.hand.find(c => c.kind === 'botiquin');
          this.discardCard(this.takeFromHand(owner.id, card.uid));
          tgt.hp = Math.min(tgt.maxHp, this.cfg.REVIVE_HP);
          this.log(`  ${tgt.name} usa un botiquín y revive con ${tgt.hp} HP.`);
          return;
        }
      }
      await this.killChar(tgt, src);
    }
    async killChar(tgt, src) {
      const owner = this.players[tgt.owner];
      tgt.dead = true; tgt.onBoard = false; tgt.hp = 0; tgt.gladiadorActive = false;
      for (const slot of ['weapon', 'vest', 'backpack']) if (tgt.equip[slot]) { this.discardCard(tgt.equip[slot]); tgt.equip[slot] = null; }
      owner.active = null;
      this.log(`  ☠ ${tgt.name} (${owner.name}) queda eliminado.`);
      this.charStat(tgt.key).deaths++;
      if (src && src.owner !== tgt.owner) {
        this.stats.kills[src.owner]++;
        this.charStat(src.key).kills++;
        if (this._lastWeapon) this.weaponStat(this._lastWeapon).kills++;
      }
      if (src && !src.dead && src !== tgt) {
        if (src.key === 'captain' && src.owner !== tgt.owner) {
          const hd = this.charCfg('captain').heroDraw;
          src.hp = src.maxHp;
          this.draw(src.owner, 'eq', hd.eq); this.draw(src.owner, 'obj', hd.obj);
          this.log(`  Héroe: ${src.name} se cura del todo y roba ${hd.eq}+${hd.obj} cartas.`);
        }
        if (src.key === 'powder') {
          const n = this.draw(src.owner, 'obj', this.charCfg('powder').killDrawObj);
          this.log(`  Coleccionista: ${src.name} roba ${n} objetos.`);
        }
      }
      const alive = owner.roster.filter(k => !owner.chars[k].dead);
      if (!alive.length) {
        this.winner = 1 - tgt.owner;
        this.log(`🏆 ¡${this.players[this.winner].name} gana la partida!`);
        return;
      }
      if (this.turn && this.turn.pid === tgt.owner) this.turn.ended = true;
      await this.deployNext(tgt.owner);
    }
    async deployNext(pid) {
      const p = this.players[pid];
      const options = p.roster.filter(k => !p.chars[k].dead && !p.chars[k].deployed);
      let key = options.length === 1 ? options[0] : await this.decide(pid, 'nextChar', { options });
      if (!options.includes(key)) key = options[0];
      await this.deploy(pid, key);
    }
    freeSpawns(pid) {
      return this.map.spawns[pid].filter(s => !this.charAt(s.x, s.y) && !this.dropAt(s.x, s.y));
    }
    async deploy(pid, key) {
      const p = this.players[pid], ch = p.chars[key];
      let cells = this.freeSpawns(pid);
      if (!cells.length) {
        const all = [];
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (this.tile(x, y) === '.' && !this.charAt(x, y) && !this.dropAt(x, y)) all.push({ x, y });
        const dist = c => Math.min(...this.map.spawns[pid].map(s => manh(s, c)));
        all.sort((a, b) => dist(a) - dist(b));
        cells = [all[0]];
      }
      const pickCell = cells.length === 1 ? cells[0] : await this.decide(pid, 'spawn', { cells, reason: 'entrada', char: key });
      const c = cells.find(s => s.x === pickCell.x && s.y === pickCell.y) || cells[0];
      ch.x = c.x; ch.y = c.y; ch.onBoard = true; ch.deployed = true;
      p.active = key;
      this.log(`${p.name} saca a ${ch.name} en ${coord(c.x, c.y)}.`);
      if (key === 'baraquiel') this.searchDeck(pid, 'obj', 'botiquin');
      if (key === 'nocturne') this.searchDeck(pid, 'eq', 'daga');
      if (key === 'powder') { this.searchDeck(pid, 'obj', 'granada'); this.setOrder(pid, 'first'); this.log('  Rebelde: pasa a actuar el primero (desde la próxima ronda).'); }
      if (key === 'captain') { this.setOrder(pid, 'last'); this.log('  Visión: pasa a actuar el último (desde la próxima ronda).'); }
      this.emit();
    }

    // ---------------- cartas ----------------
    heal(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), CH = this.cfg.CHARACTERS;
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card || CARD_INFO[card.kind].cat !== 'heal') return fail('No es una carta de curación');
        if (ch.key === 'rino') return fail('Corazón de acero: Rino no puede curarse');
        if (ch.key === 'heartbeat') return fail('Pacto de almas: Heartbeat no puede curarse a sí misma');
        this.discardCard(this.takeFromHand(pid, uid));
        const amount = this.cfg.HEAL[card.kind] + (ch.key === 'baraquiel' ? CH.baraquiel.healBonus : 0);
        this.stats.heals[pid]++;
        if (ch.gladiadorActive) this.reviveGladiador(ch, 'se cura');
        else {
          const before = ch.hp; ch.hp = Math.min(ch.maxHp, ch.hp + amount);
          this.log(`  ${ch.name} usa ${this.cardLabel(card)}: ${before}→${ch.hp} HP.`);
        }
        if (ch.key === 'baraquiel') {
          for (const e of this.allOnBoard().filter(c => c.owner !== pid)) {
            if (this.winner != null) break;
            await this.directDamage(ch, e, CH.baraquiel.healAura, 'Bendición');
          }
        }
      });
    }
    canEquip(ch, card) {
      const info = CARD_INFO[card.kind];
      if (info.cat === 'weapon') {
        if (ch.key === 'nocturne' && card.kind !== 'daga') return fail('Sangre fría: Nocturne solo puede usar la daga');
        if (ch.key === 'rino' && card.kind === 'daga') return fail('Vanguardia: Rino no puede equipar la daga');
        if (ch.key === 'eagle' && ch.firstWeapon && ch.firstWeapon !== card.kind) return fail('Lealtad: Eagle solo puede usar su primera arma');
        return { ok: true, slot: 'weapon' };
      }
      if (info.cat === 'vest') {
        if (ch.key === 'lowtea' && info.level === 1) return fail('Clasista: nada de nivel 1');
        return { ok: true, slot: 'vest' };
      }
      if (info.cat === 'backpack') {
        if (ch.key === 'nocturne') return fail('Camuflaje: Nocturne no puede llevar mochila');
        if (ch.key === 'lowtea' && info.level === 1) return fail('Clasista: nada de nivel 1');
        return { ok: true, slot: 'backpack' };
      }
      return fail('Esa carta no se equipa');
    }
    equip(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur();
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card) return fail('Carta no encontrada');
        const can = this.canEquip(ch, card);
        if (!can.ok) return can;
        this.takeFromHand(pid, uid);
        const old = ch.equip[can.slot];
        if (old) this.discardCard(old);
        ch.equip[can.slot] = card;
        if (ch.key === 'eagle' && can.slot === 'weapon' && !ch.firstWeapon) ch.firstWeapon = card.kind;
        this.log(`  ${ch.name} equipa ${this.cardLabel(card)}${old ? ` (descarta ${this.cardLabel(old)})` : ''}.`);
      });
    }
    discard(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, card = this.takeFromHand(pid, uid);
        if (!card) return fail('Carta no encontrada');
        this.discardCard(card);
        this.log(`  Descarta ${this.cardLabel(card)}.`);
      });
    }
    dominio(uids, kind) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), p = this.players[pid], cost = this.charCfg('showmaker').dominioCost;
        if (ch.key !== 'showmaker') return fail('Solo ShowMaker');
        if (this.turn.dominio) return fail('Dominio ya usado este turno');
        if (!uids || new Set(uids).size !== cost || !uids.every(u => p.hand.some(c => c.uid === u))) return fail(`Elige ${cost} cartas de tu mano`);
        if (CARD_INFO[kind] == null || CARD_INFO[kind].deck !== 'obj') return fail('Elige un tipo de objeto');
        for (const u of uids) this.discardCard(this.takeFromHand(pid, u));
        this.turn.dominio = true;
        this.log(`  Dominio: descarta ${cost} cartas.`);
        this.searchDeck(pid, 'obj', kind);
      });
    }
    recarga(uids) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), p = this.players[pid];
        if (ch.key !== 'eagle') return fail('Solo Eagle');
        if (this.turn.recarga) return fail('Recarga ya usada este turno');
        const cards = (uids || []).map(u => p.hand.find(c => c.uid === u)).filter(Boolean);
        if (!cards.length || cards.some(c => CARD_INFO[c.kind].deck !== 'eq')) return fail('Elige cartas de equipamiento');
        for (const c of cards) this.discardCard(this.takeFromHand(pid, c.uid));
        const n = this.draw(pid, 'obj', cards.length);
        this.turn.recarga = true;
        this.log(`  Recarga: descarta ${cards.length} equipamiento(s) y roba ${n} objeto(s).`);
      });
    }

    // ---------------- drops ----------------
    adjacentDrop(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid);
      if (!ch) return -1;
      return this.drops.findIndex(d => manh(d, ch) === 1);
    }
    pickupDrop() {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), i = this.adjacentDrop(pid), R = this.cfg.DROP_REWARD;
        if (i < 0) return fail('No hay ningún drop adyacente');
        const d = this.drops.splice(i, 1)[0];
        const ge = this.draw(pid, 'eq', R.eq), go = this.draw(pid, 'obj', R.obj);
        this.stats.drops[pid]++;
        this.log(`  ${ch.name} recoge el drop de ${coord(d.x, d.y)}: +${ge} equipamiento, +${go} objetos.`);
        this.turn.ended = true;
      });
    }
    async spawnDrop() {
      if (this.drops.length >= this.cfg.MAX_DROPS) { this.log('Drop: ya hay el máximo en el tablero.'); return; }
      const cells = this.map.dropCells.filter(c => !this.dropAt(c.x, c.y) && !this.charAt(c.x, c.y));
      if (!cells.length) return;
      let cell;
      const capt = this.allOnBoard().find(c => c.key === 'captain');
      if (capt && cells.length > 1) {
        const pc = await this.decide(capt.owner, 'dropCell', { cells });
        cell = cells.find(c => pc && c.x === pc.x && c.y === pc.y) || cells[0];
        this.log(`Visión: ${capt.name} decide dónde cae el drop.`);
      } else {
        const chars = this.allOnBoard();
        const minHp = Math.min(...chars.map(c => c.hp));
        const low = this.pick(chars.filter(c => c.hp === minHp));
        const best = Math.min(...cells.map(c => manh(c, low)));
        cell = this.pick(cells.filter(c => manh(c, low) === best));
      }
      this.drops.push({ x: cell.x, y: cell.y });
      this.log(`📦 Cae un drop en ${coord(cell.x, cell.y)}.`);
      this.emit();
    }

    pass() {
      return this.act(async () => { this.log(`  ${this.cur().name} pasa.`); this.turn.ended = true; });
    }
  }

  global.MC = { Game, CARD_INFO, coord, cheb, manh, SIZE, COLS };
})(typeof window !== 'undefined' ? window : globalThis);
