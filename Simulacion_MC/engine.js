// ============================================================
//  MODERN COLISEUM — MOTOR DE REGLAS (1 vs 1 y 2 vs 2)
//  No depende de la interfaz: lo usan tanto el modo hotseat
//  como el simulador automático.
//
//  Un "controlador" por jugador decide por él:
//    controller.decide(game, pid, kind, data) -> Promise<respuesta>
//    controller.playTurn(game, pid)           -> Promise (acaba cuando acaba el turno)
//
//  Jugadores: 1v1 -> 0 = A, 1 = B.  2v2 -> 0 = A1, 1 = B1, 2 = A2, 3 = B2.
//  Equipo de un jugador = id % 2 (0 = A, 1 = B). game.winner es un EQUIPO.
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
  const fail = (key, p) => ({ ok: false, reason: T(key, p) });
  const I18N = () => global.MC_I18N;
  const T = (k, p) => (I18N() ? I18N().t(k, p) : k);
  const charName = (key, cfg) => (I18N() ? I18N().charName(key) : cfg.CHARACTERS[key].name);
  const wName = (kind, cfg) => (I18N() ? I18N().weaponName(kind) : cfg.WEAPONS[kind].name);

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
    return { name: I18N() ? I18N().mapName(def) : def.name, key: def.name, tiles, dropCells, spawns };
  }

  class Game {
    // mode: '1v1' (2 controladores) o '2v2' (4 controladores: A1, B1, A2, B2)
    constructor({ config, map, controllers, names, seed, mode }) {
      this.cfg = config;
      this.map = parseMap(map);
      this.controllers = controllers;
      this.mode = mode || (controllers.length === 4 ? '2v2' : '1v1');
      this.duo = this.mode === '2v2';
      const N = this.duo ? 4 : 2;
      this.rng = seed == null ? Math.random : mulberry32(seed);
      this.uidc = 1;
      this.logLines = [];
      this.onChange = null;
      this.onLog = null;
      this.round = 0;
      this.drops = [];
      this.winner = null;      // equipo ganador (0 = A, 1 = B), -1 = empate
      this.turn = null;
      this.roundOrder = [];
      this.acted = new Set();
      this.busy = false;
      this._turnResolve = null;
      this.players = Array.from({ length: N }, (_, i) => ({
        id: i, team: i % 2, tag: (i % 2 ? 'B' : 'A') + (this.duo ? Math.floor(i / 2) + 1 : ''),
        name: (names && names[i]) || null,
        roster: [], chars: {}, active: null, hand: [], out: false,
        dice: [1, 1], kept: [false, false], keptFromLast: [false, false], spent: [false, false], order: i + 1,
      }));
      for (const p of this.players) if (!p.name) p.name = this.duo ? T('u.player', { x: p.tag }) : T(p.team ? 'u.pB' : 'u.pA');
      this.teams = [0, 1].map(t => ({ id: t, pids: this.players.filter(p => p.team === t).map(p => p.id), roster: [] }));
      this.decks = { obj: [], eq: [] };
      const zeros = () => Array(N).fill(0);
      this.stats = { dmgDealt: zeros(), kills: zeros(), shots: zeros(), hits: zeros(), drops: zeros(), heals: zeros(), byChar: {}, byWeapon: {} };
      this.quiet = false;      // true = no guardar registro (simulaciones)
      this.firstPid = null;
      this.firstTeam = null;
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
    activeChar(pid) { const p = this.players[pid]; return p && p.active ? p.chars[p.active] : null; }
    cur() { return this.turn ? this.activeChar(this.turn.pid) : null; }
    orderedPids() { return this.players.slice().sort((a, b) => a.order - b.order).map(p => p.id); }
    coord(x, y) { return coord(x, y); }
    charCfg(key) { return this.cfg.CHARACTERS[key]; }
    // equipos
    teamOf(pid) { return this.players[pid].team; }
    teamName(t) { return this.duo ? T(t ? 'u.teamB' : 'u.teamA') : this.players[this.teams[t].pids[0]].name; }
    allyPid(pid) { return this.duo ? (pid + 2) % 4 : null; }
    enemyPids(pid) { const t = this.teamOf(pid); return this.players.filter(p => p.team !== t).map(p => p.id); }
    enemyChars(pid) { return this.enemyPids(pid).map(e => this.activeChar(e)).filter(c => c && c.onBoard); }
    allyChar(pid) { const a = this.allyPid(pid); const c = a == null ? null : this.activeChar(a); return c && c.onBoard ? c : null; }
    sameTeam(a, b) { return this.teamOf(a.owner) === this.teamOf(b.owner); }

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
        case 'venda': return T('c.venda', { n: C.HEAL.venda });
        case 'botiquin': return T('c.botiquin', { n: C.HEAL.botiquin });
        case 'ammo_light': return T('c.ammo_light');
        case 'ammo_heavy': return T('c.ammo_heavy');
        case 'granada': return T('c.granada');
      }
      if (info.cat === 'vest') return T('c.vest', { l: info.level, v: C.VESTS[info.level] });
      if (info.cat === 'backpack') return T('c.backpack', { l: info.level, v: C.BACKPACKS[info.level] });
      return wName(k, C);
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
      if (i < 0) { this.log(T('l.noCard', { card: this.cardLabel({ kind }) })); return false; }
      const card = d.splice(i, 1)[0];
      this.players[pid].hand.push(card);
      this.shuffle(d);
      this.log(T('l.search', { card: this.cardLabel(card) }));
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
        key, owner: pid, name: charName(key, this.cfg), hp: cc.hp, maxHp: cc.hp, x: -1, y: -1,
        onBoard: false, dead: false, deployed: false,
        equip: { weapon: null, vest: null, backpack: null },
        gladiadorUsed: false, gladiadorActive: false, gladiadorTurnStarted: false, firstWeapon: null, sorpresaUsed: false,
      };
    }
    giveChar(pid, key) {
      this.players[pid].roster.push(key);
      this.players[pid].chars[key] = this.newChar(key, pid);
    }

    // ---------------- bucle principal ----------------
    async run() {
      await this.setup();
      while (this.winner == null) {
        this.startRound();
        // El drop cae al empezar las rondas 5, 10, 15… (antes de que juegue nadie)
        if (this.round % this.cfg.DROP_EVERY === 0) await this.spawnDrop();
        for (const pid of this.roundOrder) {
          if (this.winner != null) break;
          if (!this.activeChar(pid)) continue;
          await this.beginTurn(pid);
          if (!this.turn.ended && this.winner == null) await this.controllers[pid].playTurn(this, pid);
          await this.endTurn(pid);
        }
        if (this.winner != null) break;
        await this.endRound();
        if (this.round > this.cfg.MAX_ROUNDS) { this.winner = -1; this.log(T('l.drawGame')); }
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
      const f = r0 > r1 ? 0 : 1, s = 1 - f;     // equipos
      this.log(T('l.map', { map: this.map.name }));
      this.log(T('l.initRoll', { p0: this.teamName(0), r0, p1: this.teamName(1), r1, f: this.teamName(f) }));
      this.emit();
      // Draft: 1v1 A,B,B,A,A,B · 2v2 A,B,B,A,A,B,B,A (el equipo elige en conjunto;
      // en 2v2 cada elección se la pregunta por turnos a un jugador del equipo)
      const seq = this.duo ? [f, s, s, f, f, s, s, f] : [f, s, s, f, f, s];
      const taken = new Set();
      for (const team of seq) {
        const T_ = this.teams[team];
        const pid = T_.pids[T_.roster.length % T_.pids.length];
        const available = Object.keys(C.CHARACTERS).filter(k => !taken.has(k));
        let key = await this.decide(pid, 'draftPick', { available, team });
        if (!available.includes(key)) key = available[0];
        taken.add(key);
        T_.roster.push(key);
        if (!this.duo) this.giveChar(pid, key);
        this.log(T('l.pick', { p: this.teamName(team), c: charName(key, C) }));
        this.emit();
      }
      // 2v2: cada equipo reparte sus 4 personajes (2 por jugador)
      if (this.duo) {
        for (const T_ of this.teams) {
          const [p1, p2] = T_.pids;
          let mine = await this.decide(p1, 'assignChars', { options: T_.roster.slice(), mate: p2 });
          mine = [...new Set((mine || []).filter(k => T_.roster.includes(k)))].slice(0, 2);
          for (const k of T_.roster) if (mine.length < 2 && !mine.includes(k)) mine.push(k);
          for (const k of T_.roster) this.giveChar(mine.includes(k) ? p1 : p2, k);
          for (const pid of T_.pids) this.log(T('l.assign', { p: this.players[pid].name, c: this.players[pid].roster.map(k => charName(k, C)).join(', ') }));
        }
      }
      const goFirst = await this.decide(this.teams[s].pids[0], 'goFirst', {});
      const first = goFirst ? s : f;
      this.firstTeam = first;
      this.firstPid = this.teams[first].pids[0];
      // orden alterno: 1v1 X, Y · 2v2 X1, Y1, X2, Y2
      const order = [];
      for (let i = 0; i < this.teams[0].pids.length; i++) order.push(this.teams[first].pids[i], this.teams[1 - first].pids[i]);
      order.forEach((pid, i) => { this.players[pid].order = i + 1; });
      this.log(T('l.goesFirst', { p: this.teamName(first) }));
      const firsts = [];
      for (const p of this.players) {
        const roster = p.roster;
        let k = await this.decide(p.id, 'firstChar', { options: roster.slice() });
        if (!roster.includes(k)) k = roster[0];
        firsts[p.id] = k;
      }
      for (const pid of this.orderedPids()) await this.deploy(pid, firsts[pid]);
      for (const p of this.players) { this.draw(p.id, 'eq', C.INITIAL_DRAW.eq); this.draw(p.id, 'obj', C.INITIAL_DRAW.obj); }
      this.round = 1;
      this.emit();
    }

    startRound() {
      for (const p of this.players) {
        for (let i = 0; i < 2; i++) {
          p.spent[i] = false;             // gastado con Mano oculta: no sirve para nada más esta ronda
          p.keptFromLast[i] = p.kept[i];
          if (!p.kept[i]) p.dice[i] = this.d6();
        }
        p.kept = [false, false];
      }
      this.acted = new Set();          // jugadores que ya han jugado esta ronda (Mano oculta)
      this.roundOrder = this.orderedPids();
      this.log(T('l.round', { n: this.round }));
      this.emit();
    }

    async endRound() {
      this.round++;
    }

    async beginTurn(pid) {
      const p = this.players[pid], ch = this.activeChar(pid);
      this.turn = {
        pid, ended: false, mode: null, base: 0, used: 0, diceUsed: p.spent.slice(),
        dominio: false, recarga: false, manoOculta: false, hbSuccess: false, passCard: false,
      };
      if (ch.gladiadorActive) ch.gladiadorTurnStarted = true;
      this.acted.add(pid);
      this.charStat(ch.key).turns++;
      this.log(T('l.turn', { p: p.name, c: ch.name, hp: ch.hp }));
      this.emit();
      const single = ch.key === 'nocturne';
      const options = single ? ['obj1', 'eq1'] : ['obj2', 'eq2', 'mix'];
      let choice = await this.decide(pid, 'draw', { options });
      if (!options.includes(choice)) choice = options[0];
      const plan = { obj2: [2, 0], eq2: [0, 2], mix: [1, 1], obj1: [1, 0], eq1: [0, 1] }[choice];
      const go = this.draw(pid, 'obj', plan[0]), ge = this.draw(pid, 'eq', plan[1]);
      this.log(T('l.draws', { o: go, e: ge }));
      if (ch.key === 'powder') { const n = this.draw(pid, 'obj', this.charCfg('powder').extraObj); if (n) this.log(T('l.collector1', { n })); }
      if (ch.key === 'calamity' && this.draw(pid, 'eq', this.charCfg('calamity').extraEq)) this.log(T('l.arsenal'));
      this.emit();
    }

    async endTurn(pid) {
      const p = this.players[pid], t = this.turn;
      if (this.winner == null) {
        const ch = this.activeChar(pid);
        if (ch && ch.gladiadorActive && ch.gladiadorTurnStarted) {
          this.log(T('l.gladFail', { c: ch.name }));
          await this.killChar(ch, null);
        }
      }
      if (this.winner != null) { this.turn = null; return; }
      const ch = this.activeChar(pid);
      p.kept = [false, false];
      p.keptFromLast = [false, false];
      if (ch && ch.key !== 'rino' && t) {
        const unused = [0, 1].filter(i => !t.diceUsed[i]);
        if (unused.length) {
          const keep = await this.decide(pid, 'keepDice', { dice: unused.map(i => ({ i, v: p.dice[i] })) });
          for (const i of keep || []) if (unused.includes(i)) p.kept[i] = true;
          const k = [0, 1].filter(i => p.kept[i]).map(i => p.dice[i]);
          if (k.length) this.log(T('l.keepDice', { d: k.join(', ') }));
        }
      }
      const lim = this.handLimit(pid);
      if (p.hand.length > lim) {
        const n = p.hand.length - lim;
        let uids = await this.decide(pid, 'discardDown', { n, limit: lim });
        uids = (uids || []).filter(u => p.hand.some(c => c.uid === u)).slice(0, n);
        while (uids.length < n) { const c = p.hand.find(c => !uids.includes(c.uid)); uids.push(c.uid); }
        for (const u of uids) this.discardCard(this.takeFromHand(pid, u));
        this.log(T('l.discardLimit', { n, lim }));
      }
      this.turn = null;
      this.emit();
    }

    // Envoltorio de las acciones del jugador activo
    async act(fn) {
      if (this.busy) return fail('e.wait');
      if (!this.turn || this.turn.ended || this.winner != null) return fail('e.notNow');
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
        if (t.mode) return fail('e.moveChosen');
        if (ch.key === 'rino') { t.mode = 'fixed'; t.base = this.charCfg('rino').fixedMove; }
        else if (mode === 'd0' || mode === 'd1') {
          const i = +mode[1];
          if (t.diceUsed[i]) return fail('e.dieUsed');
          t.mode = mode; t.base = Math.min(M, p.dice[i]); t.diceUsed[i] = true;
        }
        else if (mode === 'sum') {
          if (t.diceUsed[0] || t.diceUsed[1]) return fail('e.dieUsed');
          t.mode = 'sum'; t.base = Math.min(M, p.dice[0] + p.dice[1]); t.diceUsed = [true, true];
        }
        else return fail('e.badMode');
        const mi = this.moveInfo();
        this.log(T('l.movement', { base: t.base, mod: mi.mod ? (mi.mod > 0 ? ' +' : ' ') + mi.mod : '', total: mi.total }));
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
        if (!t.mode) return fail('e.chooseDice');
        const d = this.reachable().get(x + ',' + y);
        if (!d) return fail('e.cantReach');
        t.used += d;
        this.log(T('l.move', { c: ch.name, from: coord(ch.x, ch.y), to: coord(x, y), d }));
        ch.x = x; ch.y = y;
      });
    }
    // LowTea — Mano oculta. Tiene dos usos y cada uno gasta un dado guardado:
    //  a) swapRoll: cambiar un dado recién tirado, suyo o de un rival (disparo o habilidad), en cualquier turno.
    //  b) manoOculta: en su turno, cambiar un dado de movimiento. Pone el valor
    // en su otro dado (sin usar) o en un dado de un rival que todavía cuente:
    //  - rival que aún no ha jugado esta ronda: cualquiera de sus 2 dados;
    //  - rival que ya ha jugado: los dados que se ha guardado para la ronda siguiente.
    manoOcultaTargets(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const res = [];
      for (const e of this.players) {
        if (this.teamOf(e.id) === this.teamOf(pid) || e.out) continue;
        const ec = this.activeChar(e.id);
        if (!ec || ec.key === 'rino') continue;          // Rino no usa dados
        for (const i of [0, 1]) if (!this.acted.has(e.id) || e.kept[i]) res.push({ pid: e.id, i, v: e.dice[i], kept: this.acted.has(e.id) });
      }
      return res;
    }
    manoOculta(from, target) {
      return this.act(async () => {
        const t = this.turn, ch = this.cur(), p = this.players[t.pid];
        if (ch.key !== 'lowtea') return fail('e.onlyLowtea');
        if (from !== 0 && from !== 1 || !p.keptFromLast[from] || t.diceUsed[from]) return fail('e.notKept');
        const v = p.dice[from];
        if (target == null) {
          if (t.diceUsed[1 - from]) return fail('e.dieUsed');
          p.dice[1 - from] = v;
          this.log(T('l.manoOculta', { v }));
        } else {
          const ok = this.manoOcultaTargets(t.pid).find(o => o.pid === target.pid && o.i === target.i);
          if (!ok) return fail('e.badEnemyDie');
          const e = this.players[target.pid], old = e.dice[target.i];
          e.dice[target.i] = v;
          this.log(T('l.manoOcultaEnemy', { p: e.name, old, v }));
        }
        // el dado guardado se gasta
        this.spendKept(t.pid, from);
        t.manoOculta = true;
      });
    }
    spendKept(pid, i) {
      const p = this.players[pid];
      p.kept[i] = p.keptFromLast[i] = false;
      p.spent[i] = true;
      if (this.turn && this.turn.pid === pid) this.turn.diceUsed[i] = true;
    }
    // Dados guardados que LowTea todavía puede gastar, sea el turno de quien sea
    hiddenDice(pid) {
      const ch = this.activeChar(pid), p = this.players[pid];
      if (!ch || ch.key !== 'lowtea' || !ch.onBoard || ch.dead) return [];
      const mine = this.turn && this.turn.pid === pid;
      return [0, 1].filter(i => p.kept[i] || (p.keptFromLast[i] && !(mine && this.turn.diceUsed[i])));
    }
    // Justo después de una tirada, LowTea puede cambiar uno de los dados por uno guardado.
    //  - dice se modifica; effect(dice) = texto del resultado; value(dice) = cuánto le gusta a quien tira.
    //  - No se aplica a las tiradas de un compañero. Solo se pregunta si algún cambio le conviene.
    async swapRoll(who, dice, what, effect, value) {
      for (const p of this.players) {
        for (;;) {
          const kept = this.hiddenDice(p.id);
          if (!kept.length) break;
          const lt = this.activeChar(p.id);
          if (lt !== who && this.sameTeam(lt, who)) break;
          const now = effect(dice), swaps = [];
          for (let k = 0; k < dice.length; k++) for (const i of kept) {
            const nd = dice.slice(); nd[k] = p.dice[i];
            const eff = effect(nd);
            if (eff !== now) swaps.push({ k, i, old: dice[k], v: p.dice[i], effect: eff, gain: (value(nd) - value(dice)) * (lt === who ? 1 : -1) });
          }
          if (!swaps.some(s => s.gain > 0)) break;
          const ans = await this.decide(p.id, 'manoOculta', { who: who.name, what, dice: dice.slice(), now, swaps });
          const s = ans && swaps.find(s => s.k === ans.k && s.i === ans.i);
          if (!s) break;
          dice[s.k] = s.v;
          this.spendKept(p.id, s.i);
          this.log(T('l.manoSwap', { c: lt.name, old: s.old, v: s.v, who: who.name, what, eff: s.effect }));
          this.emit();
        }
      }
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
    // Comprueba si `pid` puede disparar a `tgt` (un personaje rival en el tablero)
    shootCheck(pid, tgt) {
      const ch = this.activeChar(pid);
      if (!ch) return fail('e.noTarget');
      const wc = ch.equip.weapon;
      if (!wc) return fail('e.noWeapon');
      if (!tgt || !tgt.onBoard) return fail('e.noTarget');
      const w = this.cfg.WEAPONS[wc.kind], wn = wName(wc.kind, this.cfg), dist = cheb(ch, tgt);
      if (dist > w.range) return fail('e.outRange');
      if (w.minRange && dist < w.minRange) return fail('e.tooClose', { w: wn });
      if (!this.losClear(ch.x, ch.y, tgt.x, tgt.y, w.pierce || 0)) return fail('e.noLos');
      let max = w.shots;
      if (w.ammo) max = Math.min(max, this.countAmmo(pid, w.ammo));
      if (max < 1) return fail('e.noAmmo' + w.ammo);
      return { ok: true, maxShots: max, dist, target: tgt, tpid: tgt.owner, weapon: w, wname: wn };
    }
    // Todos los objetivos a los que se puede disparar ahora
    shootOptions(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      return this.enemyChars(pid).map(e => this.shootCheck(pid, e)).filter(r => r.ok);
    }
    // Info de disparo: a `tpid` si se indica; si no, al primer objetivo válido (o el motivo por el que no se puede)
    shootInfo(pid, tpid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid);
      if (ch && !ch.equip.weapon) return fail('e.noWeapon');
      if (tpid != null) {
        if (this.teamOf(tpid) === this.teamOf(pid)) return fail('e.noTarget');
        return this.shootCheck(pid, this.activeChar(tpid));
      }
      const enemies = this.enemyChars(pid);
      if (!enemies.length) return fail('e.noTarget');
      let first = null;
      for (const e of enemies) { const r = this.shootCheck(pid, e); if (r.ok) return r; first = first || r; }
      return first;
    }
    shoot(n, tpid) {
      return this.act(async () => {
        const pid = this.turn.pid, info = this.shootInfo(pid, tpid);
        if (!info.ok) return info;
        n = Math.max(1, Math.min((n | 0) || info.maxShots, info.maxShots));
        const ch = this.cur(), w = info.weapon, tgt = info.target, wkind = ch.equip.weapon.kind;
        let hits = 0; const rolls = [];
        for (let i = 0; i < n; i++) {
          if (w.ammo) this.consumeAmmo(pid, w.ammo);
        }
        for (const r of await this.rollShots(ch, w, info.dist, n)) { rolls.push(r.txt); if (r.hit) hits++; }
        const per = (ch.key === 'nocturne' && wkind === 'daga') ? this.charCfg('nocturne').dagaDmg : w.dmg;
        this.stats.shots[pid] += n; this.stats.hits[pid] += hits;
        const ws = this.weaponStat(wkind); ws.uses++; ws.shots += n; ws.hits += hits;
        this.log(T('l.shoot', { c: ch.name, w: info.wname, n, t: tgt.name, rolls: rolls.join(' '), hits, dmg: hits * per }));
        // ShowMaker — Secreto: el arma se gasta al usarla una vez (se descarta tras el disparo)
        if (ch.key === 'showmaker' && ch.equip.weapon && ch.equip.weapon.kind === wkind) {
          const wc = ch.equip.weapon; ch.equip.weapon = null; this.discardCard(wc);
          this.log(T('l.smSpent', { w: info.wname }));
        }
        if (hits > 0) await this.dealDamage(ch, tgt, hits * per, { ignoreVest: !!w.ignoreVest, weapon: wkind });
        this.turn.ended = true;
      });
    }
    // Tira todos los disparos del ataque (juntos, para que Mano oculta pueda elegir cuál cambiar)
    async rollShots(ch, w, dist, n) {
      const res = [];
      if (ch.key === 'heartbeat') { for (let i = 0; i < n; i++) res.push(await this.rollHeartbeat(ch)); return res; }
      if (!w.hitOn || (w.autoHitWithin && dist <= w.autoHitWithin)) { for (let i = 0; i < n; i++) res.push({ hit: true, txt: 'auto' }); return res; }
      const dice = []; for (let i = 0; i < n; i++) dice.push(this.d6());
      const count = l => l.filter(r => w.hitOn.includes(r)).length;
      await this.swapRoll(ch, dice, T('m.shoot', { w: wName(ch.equip.weapon.kind, this.cfg) }),
        l => (n === 1 ? T(count(l) ? 'm.hit' : 'm.miss') : T('m.hits', { h: count(l), n })), count);
      return dice.map(r => ({ hit: w.hitOn.includes(r), txt: String(r) + (w.hitOn.includes(r) ? '✓' : '✗') }));
    }
    async rollHeartbeat(ch) {
      const t = this.turn;
      if (t.hbSuccess) return { hit: true, txt: '666↺' };
      const dice = [this.d6(), this.d6(), this.d6()], rest = l => (l[0] + l[1] + l[2]) % 6;
      await this.swapRoll(ch, dice, T('m.666'), l => T(rest(l) ? 'm.miss' : 'm.hit'), l => (rest(l) ? rest(l) - 6 : 10));
      const [a, b, c] = dice, sum = a + b + c;
      if (sum % 6 === 0) { t.hbSuccess = true; return { hit: true, txt: `${a}+${b}+${c}=${sum}✓` }; }
      // Pacto de almas: cada `pactoRate` HP pagados suman +1; siempre le queda al menos 1 HP
      const need = 6 - (sum % 6), cost = need * this.charCfg('heartbeat').pactoRate;
      if (ch.hp - cost >= 1) {
        const pay = await this.decide(ch.owner, 'pacto', { dice: [a, b, c], sum, need, cost, hp: ch.hp });
        if (pay) {
          ch.hp -= cost; t.hbSuccess = true;
          this.log(T('l.pacto', { need, cost, sum, tot: sum + need }));
          return { hit: true, txt: `${sum}+${need}(${cost}HP)✓` };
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
    // Afecta a todos los personajes del área (también al compañero: fuego amigo)
    grenadeVictims(x, y, thrower) {
      const G = this.cfg.GRENADE;
      return this.allOnBoard().filter(c => cheb(c, { x, y }) <= G.radius && this.losClear(x, y, c.x, c.y, 0) && (G.selfDamage || c !== thrower));
    }
    throwGrenade(uid, x, y) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), G = this.cfg.GRENADE;
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card || card.kind !== 'granada') return fail('e.notGrenade');
        if (!this.grenadeCells(pid).some(c => c.x === x && c.y === y)) return fail('e.cantThrow');
        this.discardCard(this.takeFromHand(pid, uid));
        let hit = true, txt = '';
        if (ch.key === 'heartbeat') { const r = await this.rollHeartbeat(ch); hit = r.hit; txt = ` [${r.txt}]`; }
        const gs = this.weaponStat('granada'); gs.uses++; gs.shots++; if (hit) gs.hits++;
        this.log(T('l.grenade', { c: ch.name, cell: coord(x, y), txt: txt + (hit ? '' : T('l.grenadeMiss')) }));
        if (hit) {
          for (const v of this.grenadeVictims(x, y, ch)) {
            if (this.winner != null) break;
            if (v.onBoard && !v.dead) await this.dealDamage(ch, v, G.dmg, { ignoreVest: G.ignoreVest, weapon: 'granada' });
          }
        }
        if (ch.key !== 'powder') this.turn.ended = true;
      });
    }

    // Curación recibida desde fuera (Orar, Gentileza). Devuelve lo curado.
    // No curan: Heartbeat (Pacto de almas) ni Captain en Gladiador (solo revive matando). Rino sí recibe curación de otros.
    canBeHealed(tgt) { return tgt.key !== 'heartbeat' && !tgt.gladiadorActive; }
    healChar(tgt, amount) {
      if (!this.canBeHealed(tgt)) return 0;
      const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + amount);
      return tgt.hp - before;
    }

    // Daño: impactos → atacante → chaleco → defensor → esquiva
    async dealDamage(src, tgt, raw, opts = {}) {
      const CH = this.cfg.CHARACTERS, parts = [String(raw)];
      let d = raw;
      if (d <= 0) return 0;
      if (src) {
        if (src.key === 'heartbeat') { d *= CH.heartbeat.dmgMult; parts.push(T('p.condena', { n: CH.heartbeat.dmgMult })); }
        if (src.key === 'baraquiel') { d += CH.baraquiel.dmgDealtMod; parts.push(T('p.pacifista', { n: (CH.baraquiel.dmgDealtMod > 0 ? '+' : '') + CH.baraquiel.dmgDealtMod })); }
      }
      d = Math.max(0, d);
      if (d > 0 && !opts.ignoreVest && tgt.equip.vest) {
        const v = this.cfg.VESTS[CARD_INFO[tgt.equip.vest.kind].level];
        d = Math.max(0, d - v); parts.push(T('p.vest', { v }));
        if (tgt.key !== 'rino') { this.discardCard(tgt.equip.vest); tgt.equip.vest = null; }
      }
      if (d > 0) {
        if (tgt.key === 'powder') { d += CH.powder.dmgTakenMod; parts.push(T('p.rebelde', { n: CH.powder.dmgTakenMod })); }
        d = Math.max(0, d);
      }
      if (d > 0 && tgt.key === 'rino') {
        const dice = [this.d6()], dbl = l => CH.rino.doubleOn.includes(l[0]);
        await this.swapRoll(tgt, dice, T('m.atlas'), l => (dbl(l) ? T('m.mult', { n: CH.rino.doubleMult }) : T('m.less', { n: CH.rino.atlasReduce })), l => (dbl(l) ? 0 : 1));
        const r = dice[0];
        if (CH.rino.doubleOn.includes(r)) { d *= CH.rino.doubleMult; parts.push(T('p.atlas2', { n: CH.rino.doubleMult, r })); }
        else { d = Math.max(0, d - CH.rino.atlasReduce); parts.push(T('p.atlas', { r, n: CH.rino.atlasReduce })); }
      }
      if (d > 0 && tgt.key === 'lowtea') {
        const dice = [this.d6()], dod = l => CH.lowtea.dodgeOn.includes(l[0]);
        await this.swapRoll(tgt, dice, T('m.eleg'), l => T(dod(l) ? 'm.dodge' : 'm.noDodge'), l => (dod(l) ? 1 : 0));
        const r = dice[0];
        if (CH.lowtea.dodgeOn.includes(r)) {
          const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + CH.lowtea.dodgeHeal);
          this.log(T('l.dodge', { t: tgt.name, r, h: tgt.hp - before, parts: parts.join(' ') }));
          // Gentileza (dúo): el aliado también se cura
          const ally = this.duo ? this.allyChar(tgt.owner) : null;
          if (ally && !ally.dead && this.canBeHealed(ally)) {
            const h = this.healChar(ally, CH.lowtea.gentilezaHeal);
            this.log(T('l.gentileza', { a: ally.name, h }));
          }
          return 0;
        }
        parts.push(T('p.dodgeFail', { r }));
      }
      if (d <= 0) { this.log(T('l.nullified', { parts: parts.join(' ') })); return 0; }
      const before = tgt.hp;
      tgt.hp = Math.max(0, tgt.hp - d);
      this.recordDamage(src, tgt, before - tgt.hp, opts.weapon);
      this._lastWeapon = opts.weapon;
      this.log(T('l.takes', { t: tgt.name, d, b: before, a: tgt.hp, parts: parts.join(' ') }));
      // Heartbeat — Condenación: se cura tanto como el daño final que causa (no por dañarse a sí misma)
      if (src && src.key === 'heartbeat' && src !== tgt && !src.dead && src.hp > 0) {
        const lost = before - tgt.hp, hb = src.hp;
        src.hp = Math.min(src.maxHp, src.hp + lost);
        if (src.hp > hb) this.log(T('l.condenaHeal', { c: src.name, h: src.hp - hb, hp: src.hp }));
      }
      await this.afterHpLoss(tgt, src, before);
      if (tgt.onBoard && !tgt.dead && tgt.hp > 0 && tgt.key === 'nocturne') await this.disfraz(tgt);
      if (tgt.onBoard && !tgt.dead && tgt.hp > 0 && tgt.key === 'showmaker') await this.capaMagica(tgt, src, opts.weapon);
      return d;
    }
    // ShowMaker — Capa mágica: si recibe daño de un arma equipada de un rival y sigue vivo, tira un dado;
    // con 4–6 le roba esa arma (va a su mano). No cuenta la granada ni la Bendición (no son armas equipadas).
    async capaMagica(sm, src, wkind) {
      if (!src || src === sm || this.sameTeam(src, sm) || this.winner != null) return;
      const wc = src.equip.weapon;
      if (!wc || wc.kind !== wkind) return;
      const dice = [this.d6()], ok = l => this.charCfg('showmaker').capaOn.includes(l[0]);
      await this.swapRoll(sm, dice, T('m.capa'), l => T(ok(l) ? 'm.steal' : 'm.noSteal'), l => (ok(l) ? 1 : 0));
      const r = dice[0], wn = wName(wc.kind, this.cfg);
      if (!this.charCfg('showmaker').capaOn.includes(r)) { this.log(T('l.capaFail', { c: sm.name, r })); return; }
      src.equip.weapon = null;
      this.players[sm.owner].hand.push(wc);
      this.log(T('l.capaOk', { c: sm.name, r, w: wn, t: src.name }));
    }
    // Las estadísticas solo cuentan el daño a rivales (no el fuego amigo)
    recordDamage(src, tgt, amount, weapon) {
      if (!src || this.sameTeam(src, tgt) || amount <= 0) return;
      this.stats.dmgDealt[src.owner] += amount;
      this.charStat(src.key).dmg += amount;
      this.charStat(tgt.key).dmgTaken += amount;
      if (weapon) this.weaponStat(weapon).dmg += amount;
    }
    async directDamage(src, tgt, n) {
      const before = tgt.hp;
      tgt.hp = Math.max(0, tgt.hp - n);
      this.recordDamage(src, tgt, before - tgt.hp, 'bendicion');
      this._lastWeapon = 'bendicion';
      this.log(T('l.bendicion', { t: tgt.name, n: before - tgt.hp, hp: tgt.hp }));
      await this.afterHpLoss(tgt, src, before);
    }
    async afterHpLoss(tgt, src, before) {
      if (tgt.hp > 0 || before <= 0) return;
      if (src && src.gladiadorActive && !this.sameTeam(src, tgt)) this.reviveGladiador(src, 'l.gladReviveKill');
      await this.handleZero(tgt, src);
    }
    async disfraz(ch) {
      const cells = this.freeSpawns(ch.owner);
      if (!cells.length) return;
      const cell = cells.length === 1 ? cells[0] : await this.decide(ch.owner, 'spawn', { cells, reason: 'Disfraz' });
      const c = cells.find(s => s.x === cell.x && s.y === cell.y) || cells[0];
      this.log(T('l.disfraz', { c: ch.name, cell: coord(c.x, c.y) }));
      ch.x = c.x; ch.y = c.y;
    }
    reviveGladiador(ch, why) {
      ch.gladiadorActive = false;
      ch.hp = this.charCfg('captain').gladiadorHp;
      this.log(T(why, { c: ch.name, hp: ch.hp }));
    }
    async handleZero(tgt, src) {
      if (tgt.gladiadorActive) return;
      if (tgt.key === 'captain' && !tgt.gladiadorUsed) {
        tgt.gladiadorUsed = true; tgt.gladiadorActive = true; tgt.gladiadorTurnStarted = false;
        this.log(T('l.gladHold', { c: tgt.name }));
        return;
      }
      const owner = this.players[tgt.owner];
      // Revivir: botiquín (2 HP). Baraquiel (Pureza): botiquín 6 HP o venda 4 HP. Captain y Heartbeat no pueden.
      const opts = [];
      if (tgt.key !== 'captain' && tgt.key !== 'heartbeat') {
        const pz = tgt.key === 'baraquiel' ? this.charCfg('baraquiel').revive : { botiquin: this.cfg.REVIVE_HP };
        for (const kind of ['botiquin', 'venda']) if (pz[kind] && owner.hand.some(c => c.kind === kind)) opts.push({ kind, hp: pz[kind] });
      }
      if (opts.length) {
        let ans = await this.decide(owner.id, 'revive', { char: tgt.key, options: opts });
        const pick = ans === true ? opts[0] : opts.find(o => o.kind === ans);
        if (pick) {
          const card = owner.hand.find(c => c.kind === pick.kind);
          this.discardCard(this.takeFromHand(owner.id, card.uid));
          tgt.hp = Math.min(tgt.maxHp, pick.hp);
          this.log(T('l.revive', { c: tgt.name, card: this.cardLabel(card), hp: tgt.hp }));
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
      this.log(T('l.killed', { c: tgt.name, p: owner.name }));
      this.charStat(tgt.key).deaths++;
      const enemyKill = src && !this.sameTeam(src, tgt);
      if (enemyKill) {
        this.stats.kills[src.owner]++;
        this.charStat(src.key).kills++;
        if (this._lastWeapon) this.weaponStat(this._lastWeapon).kills++;
      }
      if (src && !src.dead && src !== tgt) {
        if (src.key === 'captain' && enemyKill) {
          const hd = this.charCfg('captain').heroDraw;
          src.hp = src.maxHp;
          this.draw(src.owner, 'eq', hd.eq); this.draw(src.owner, 'obj', hd.obj);
          this.log(T('l.hero', { c: src.name, e: hd.eq, o: hd.obj }));
        }
        // Coleccionista: también al matar a un aliado
        if (src.key === 'powder') {
          const n = this.draw(src.owner, 'obj', this.charCfg('powder').killDrawObj);
          this.log(T('l.collectorKill', { c: src.name, n }));
        }
      }
      const team = owner.team;
      const teamAlive = this.teams[team].pids.some(pid => { const p = this.players[pid]; return p.roster.some(k => !p.chars[k].dead); });
      if (!teamAlive) {
        this.winner = 1 - team;
        this.log(T('l.win', { p: this.teamName(this.winner) }));
        return;
      }
      if (this.turn && this.turn.pid === tgt.owner) this.turn.ended = true;
      const left = owner.roster.filter(k => !owner.chars[k].dead && !owner.chars[k].deployed);
      if (left.length) await this.deployNext(tgt.owner);
      else {
        // 2v2: el jugador se queda sin personajes; su mano vuelve a los mazos
        owner.out = true;
        for (const c of owner.hand.splice(0)) this.discardCard(c);
        this.log(T('l.playerOut', { p: owner.name }));
      }
    }
    async deployNext(pid) {
      const p = this.players[pid];
      const options = p.roster.filter(k => !p.chars[k].dead && !p.chars[k].deployed);
      let key = options.length === 1 ? options[0] : await this.decide(pid, 'nextChar', { options });
      if (!options.includes(key)) key = options[0];
      await this.deploy(pid, key);
    }
    freeSpawns(pid) {
      return this.map.spawns[this.teamOf(pid)].filter(s => !this.charAt(s.x, s.y) && !this.dropAt(s.x, s.y));
    }
    async deploy(pid, key) {
      const p = this.players[pid], ch = p.chars[key];
      let cells = this.freeSpawns(pid);
      if (!cells.length) {
        const all = [];
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (this.tile(x, y) === '.' && !this.charAt(x, y) && !this.dropAt(x, y)) all.push({ x, y });
        const dist = c => Math.min(...this.map.spawns[p.team].map(s => manh(s, c)));
        all.sort((a, b) => dist(a) - dist(b));
        cells = [all[0]];
      }
      const pickCell = cells.length === 1 ? cells[0] : await this.decide(pid, 'spawn', { cells, reason: 'entrada', char: key });
      const c = cells.find(s => s.x === pickCell.x && s.y === pickCell.y) || cells[0];
      ch.x = c.x; ch.y = c.y; ch.onBoard = true; ch.deployed = true;
      p.active = key;
      this.log(T('l.deploy', { p: p.name, c: ch.name, cell: coord(c.x, c.y) }));
      if (key === 'baraquiel') this.searchDeck(pid, 'obj', 'botiquin');
      if (key === 'nocturne') this.searchDeck(pid, 'eq', 'daga');
      if (key === 'powder') this.searchDeck(pid, 'obj', 'granada');
      this.emit();
    }

    // ---------------- cartas ----------------
    // targetPid: en 2v2, Baraquiel puede curar a su aliado (Orar)
    heal(uid, targetPid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), CH = this.cfg.CHARACTERS;
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card || CARD_INFO[card.kind].cat !== 'heal') return fail('e.notHeal');
        let tgt = ch;
        if (targetPid != null && targetPid !== pid) {
          if (!this.duo) return fail('e.only2v2');
          if (ch.key !== 'baraquiel') return fail('e.orar');
          if (targetPid !== this.allyPid(pid)) return fail('e.noAlly');
          tgt = this.allyChar(pid);
          if (!tgt) return fail('e.noAlly');
        } else if (ch.key === 'rino') return fail('e.rinoHeal');   // Corazón de acero: tampoco usa curaciones
        if (tgt.key === 'heartbeat') return fail('e.hbHeal');
        if (tgt.gladiadorActive) return fail('e.gladHeal');
        this.discardCard(this.takeFromHand(pid, uid));
        const amount = this.cfg.HEAL[card.kind] + (ch.key === 'baraquiel' ? CH.baraquiel.healBonus : 0);
        this.stats.heals[pid]++;
        const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + amount);
        if (tgt === ch) this.log(T('l.heal', { c: ch.name, card: this.cardLabel(card), b: before, a: ch.hp }));
        else this.log(T('l.healAlly', { c: ch.name, card: this.cardLabel(card), t: tgt.name, b: before, a: tgt.hp }));
        if (ch.key === 'baraquiel') {
          for (const e of this.enemyChars(pid)) {
            if (this.winner != null) break;
            if (e.onBoard && !e.dead) await this.directDamage(ch, e, CH.baraquiel.healAura);
          }
        }
      });
    }
    canEquip(ch, card) {
      const info = CARD_INFO[card.kind];
      if (info.cat === 'weapon') {
        if (ch.key === 'nocturne' && card.kind !== 'daga') return fail('e.nocWeapon');
        if (ch.key === 'rino' && card.kind === 'daga') return fail('e.rinoDaga');
        if (ch.key === 'calamity' && ch.firstWeapon && ch.firstWeapon !== card.kind) return fail('e.eagleLoyal');
        return { ok: true, slot: 'weapon' };
      }
      if (info.cat === 'vest') {
        if (ch.key === 'lowtea' && info.level === 1) return fail('e.clasista');
        if (ch.key === 'powder') return fail('e.powderVest');   // Rebelde
        return { ok: true, slot: 'vest' };
      }
      if (info.cat === 'backpack') {
        if (ch.key === 'nocturne') return fail('e.nocBag');
        if (ch.key === 'lowtea' && info.level === 1) return fail('e.clasista');
        return { ok: true, slot: 'backpack' };
      }
      return fail('e.notEquip');
    }
    equip(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur();
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card) return fail('e.noCard');
        const can = this.canEquip(ch, card);
        if (!can.ok) return can;
        this.takeFromHand(pid, uid);
        const old = ch.equip[can.slot];
        if (old) this.discardCard(old);
        ch.equip[can.slot] = card;
        if (ch.key === 'calamity' && can.slot === 'weapon' && !ch.firstWeapon) ch.firstWeapon = card.kind;
        // ShowMaker — Secreto: lo que equipa no se anuncia (lo reemplazado sí, porque se descarta)
        const label = ch.key === 'showmaker' ? T('l.hiddenCard') : this.cardLabel(card);
        this.log(old ? T('l.equipSwap', { c: ch.name, card: label, old: this.cardLabel(old) }) : T('l.equip', { c: ch.name, card: label }));
      });
    }
    discard(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, card = this.takeFromHand(pid, uid);
        if (!card) return fail('e.noCard');
        this.discardCard(card);
        this.log(T('l.discard', { card: this.cardLabel(card) }));
      });
    }
    dominio(uids, kind) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), p = this.players[pid], cost = this.charCfg('showmaker').dominioCost;
        if (ch.key !== 'showmaker') return fail('e.onlySM');
        if (this.turn.dominio) return fail('e.dominioUsed');
        if (!uids || new Set(uids).size !== cost || !uids.every(u => p.hand.some(c => c.uid === u))) return fail('e.chooseN', { n: cost });
        if (CARD_INFO[kind] == null || CARD_INFO[kind].deck !== 'obj') return fail('e.chooseObj');
        for (const u of uids) this.discardCard(this.takeFromHand(pid, u));
        this.turn.dominio = true;
        this.log(T('l.dominio', { n: cost }));
        this.searchDeck(pid, 'obj', kind);
      });
    }
    recarga(uids) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), p = this.players[pid];
        if (ch.key !== 'calamity') return fail('e.onlyEagle');
        if (this.turn.recarga) return fail('e.recargaUsed');
        const cards = (uids || []).map(u => p.hand.find(c => c.uid === u)).filter(Boolean);
        const RC = this.charCfg('calamity');
        if (cards.length !== RC.recargaCost || new Set(cards).size !== cards.length || cards.some(c => CARD_INFO[c.kind].deck !== 'eq')) return fail('e.recargaN', { n: RC.recargaCost });
        for (const c of cards) this.discardCard(this.takeFromHand(pid, c.uid));
        const n = this.draw(pid, 'obj', RC.recargaDraw);
        this.turn.recarga = true;
        this.log(T('l.recarga', { n: cards.length, m: n }));
      });
    }

    // ---------------- 2v2: compañero ----------------
    // Pasar 1 carta por turno al compañero dentro de tu 3×3 (no acaba el turno)
    canPassCard(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      if (!this.duo) return fail('e.only2v2');
      if (this.turn && this.turn.passCard) return fail('e.passUsed');
      const me = this.activeChar(pid), ally = this.allyChar(pid);
      if (!ally || !me) return fail('e.noAlly');
      if (cheb(me, ally) > 1) return fail('e.allyFar');
      return { ok: true, ally };
    }
    passCard(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), can = this.canPassCard(pid);
        if (!can.ok) return can;
        const card = this.takeFromHand(pid, uid);
        if (!card) return fail('e.noCard');
        this.players[can.ally.owner].hand.push(card);
        this.turn.passCard = true;
        this.log(T('l.passCard', { c: ch.name, a: can.ally.name }));
      });
    }
    // Calamity — Experiencia madura: su pase de carta puede ser un equipamiento a cualquier distancia.
    // Sigue siendo el único pase del turno (comparte el límite de 1 carta por turno).
    canSendEquip(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid);
      if (!this.duo) return fail('e.only2v2');
      if (!ch || ch.key !== 'calamity') return fail('e.onlyEagle');
      if (this.turn && this.turn.passCard) return fail('e.passUsed');
      const ally = this.allyChar(pid);
      if (!ally) return fail('e.noAlly');
      return { ok: true, ally };
    }
    sendEquip(uid) {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), can = this.canSendEquip(pid);
        if (!can.ok) return can;
        const card = this.players[pid].hand.find(c => c.uid === uid);
        if (!card) return fail('e.noCard');
        if (CARD_INFO[card.kind].deck !== 'eq') return fail('e.chooseEq');
        this.players[can.ally.owner].hand.push(this.takeFromHand(pid, uid));
        this.turn.passCard = true;
        this.log(T('l.expMadura', { c: ch.name, a: can.ally.name }));
      });
    }
    // ShowMaker — ¡¡¡Sorpresa!!!: 1 vez por partida, cambia de posición con el compañero (no acaba el turno)
    canSorpresa(pid) {
      if (pid == null) pid = this.turn ? this.turn.pid : 0;
      const ch = this.activeChar(pid);
      if (!this.duo) return fail('e.only2v2');
      if (!ch || ch.key !== 'showmaker') return fail('e.onlySM');
      if (ch.sorpresaUsed) return fail('e.sorpresaUsed');
      const ally = this.allyChar(pid);
      if (!ally) return fail('e.noAlly');
      return { ok: true, ally };
    }
    sorpresa() {
      return this.act(async () => {
        const pid = this.turn.pid, ch = this.cur(), can = this.canSorpresa(pid);
        if (!can.ok) return can;
        const a = can.ally;
        [ch.x, ch.y, a.x, a.y] = [a.x, a.y, ch.x, ch.y];
        ch.sorpresaUsed = true;
        this.log(T('l.sorpresa', { c: ch.name, a: a.name, cell: coord(ch.x, ch.y) }));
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
        if (i < 0) return fail('e.noDrop');
        const d = this.drops.splice(i, 1)[0];
        const ge = this.draw(pid, 'eq', R.eq), go = this.draw(pid, 'obj', R.obj);
        this.stats.drops[pid]++;
        this.log(T('l.pickup', { c: ch.name, cell: coord(d.x, d.y), e: ge, o: go }));
        this.turn.ended = true;
      });
    }
    async spawnDrop() {
      if (this.drops.length >= this.cfg.MAX_DROPS) { this.log(T('l.dropMax')); return; }
      const cells = this.map.dropCells.filter(c => !this.dropAt(c.x, c.y) && !this.charAt(c.x, c.y));
      if (!cells.length) return;
      let cell;
      const capt = this.allOnBoard().find(c => c.key === 'captain');
      if (capt && cells.length > 1) {
        const pc = await this.decide(capt.owner, 'dropCell', { cells });
        cell = cells.find(c => pc && c.x === pc.x && c.y === pc.y) || cells[0];
        this.log(T('l.visionDrop', { c: capt.name }));
      } else {
        const chars = this.allOnBoard();
        const minHp = Math.min(...chars.map(c => c.hp));
        const low = this.pick(chars.filter(c => c.hp === minHp));
        const best = Math.min(...cells.map(c => manh(c, low)));
        cell = this.pick(cells.filter(c => manh(c, low) === best));
      }
      this.drops.push({ x: cell.x, y: cell.y });
      this.log(T('l.dropFalls', { cell: coord(cell.x, cell.y) }));
      this.emit();
    }

    pass() {
      return this.act(async () => { this.log(T('l.pass', { c: this.cur().name })); this.turn.ended = true; });
    }
  }

  global.MC = { Game, CARD_INFO, coord, cheb, manh, SIZE, COLS };
})(typeof window !== 'undefined' ? window : globalThis);
