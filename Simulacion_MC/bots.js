// ============================================================
//  MODERN COLISEUM — BOT HEURÍSTICO (1v1 y 2v2)
//  Juega con las mismas acciones que un humano (usa el motor).
//  Estrategia sencilla:
//   1. Equipa lo mejor que tenga y se cura si le compensa.
//   2. Evalúa cada casilla alcanzable: daño esperado que puede hacer
//      desde ahí − amenaza de los rivales + valor de drops + acercarse.
//   3. Se mueve a la mejor y dispara / lanza granada / recoge drop.
//  En 2v2 además: elige el mejor objetivo, evita dañar a su compañero
//  con granadas, le pasa cartas útiles y usa las habilidades de dúo.
// ============================================================
(function (global) {
  'use strict';
  const { CARD_INFO } = global.MC;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const manh = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  class Bot {
    // opts.delay: ms entre acciones (para verlo jugar); opts.roster: personajes preferidos en orden
    constructor(opts = {}) {
      this.delay = opts.delay || 0;
      this.roster = opts.roster || null;
      this.isBot = true;
    }
    async pause(g) { if (this.delay) { g.emit(); await sleep(this.delay); } }

    // ---------- utilidades ----------
    nearestEnemy(g, pid, pos) {
      let best = null, bd = Infinity;
      for (const e of g.enemyChars(pid)) { const d = manh(e, pos); if (d < bd) { bd = d; best = e; } }
      return best;
    }

    // ---------- valoración ----------
    hitProb(ch, w, dist) {
      if (ch.key === 'heartbeat') return 0.4;             // 1/6 + Pacto de almas (3 HP por +1)
      if (!w.hitOn || (w.autoHitWithin && dist <= w.autoHitWithin)) return 1;
      return w.hitOn.length / 6;
    }
    perHit(g, ch, kind) {
      return (ch.key === 'nocturne' && kind === 'daga') ? g.charCfg('nocturne').dagaDmg : g.cfg.WEAPONS[kind].dmg;
    }
    // Daño esperado final contra `tgt` partiendo de un daño bruto esperado
    finalDamage(g, src, tgt, raw, ignoreVest) {
      const CH = g.cfg.CHARACTERS;
      let d = raw;
      if (src.key === 'heartbeat') d *= CH.heartbeat.dmgMult;
      if (src.key === 'baraquiel') d += CH.baraquiel.dmgDealtMod;
      // ShowMaker (Secreto): su chaleco no se ve, así que el bot rival no lo descuenta
      const vestSeen = tgt.equip.vest && !(tgt.key === 'showmaker' && !g.sameTeam(src, tgt));
      if (!ignoreVest && vestSeen) d -= g.cfg.VESTS[CARD_INFO[tgt.equip.vest.kind].level];
      if (d <= 0) return 0;
      if (tgt.key === 'powder') d += CH.powder.dmgTakenMod;
      if (tgt.key === 'rino') {
        const p6 = CH.rino.doubleOn.length / 6;
        d = p6 * d * CH.rino.doubleMult + (1 - p6) * Math.max(0, d - CH.rino.atlasReduce);
      }
      if (tgt.key === 'lowtea') d *= 1 - CH.lowtea.dodgeOn.length / 6;
      return Math.max(0, d);
    }
    // Valor de un disparo concreto (resultado de g.shootCheck)
    optionEV(g, pid, info) {
      const ch = g.activeChar(pid), kind = ch.equip.weapon.kind, w = info.weapon;
      const raw = info.maxShots * this.hitProb(ch, w, info.dist) * this.perHit(g, ch, kind);
      const tgt = info.target;
      let ev = this.finalDamage(g, ch, tgt, raw, !!w.ignoreVest);
      if (ev >= tgt.hp) ev += 6;                          // bonus por posible muerte
      // Gastar el chaleco del rival también tiene valor (el siguiente disparo entra entero)
      if (!w.ignoreVest && tgt.equip.vest && tgt.key !== 'rino' && raw > 0)
        ev += 0.7 * g.cfg.VESTS[CARD_INFO[tgt.equip.vest.kind].level];
      return ev;
    }
    // Mejor disparo posible ahora mismo (según posiciones actuales)
    shootEV(g, pid) {
      let best = { ev: 0 };
      for (const info of g.shootOptions(pid)) {
        const ev = this.optionEV(g, pid, info);
        if (best.n == null || ev > best.ev) best = { ev, n: info.maxShots, tpid: info.tpid };
      }
      return best;
    }
    // Granada directa a la casilla de un rival (cuenta el daño a mí, al compañero y al otro rival)
    grenadeEV(g, pid) {
      const me = g.players[pid], ch = g.activeChar(pid), G = g.cfg.GRENADE;
      const card = me.hand.find(c => c.kind === 'granada');
      if (!card) return { ev: 0 };
      const p = ch.key === 'heartbeat' ? 0.4 : 1, ally = g.duo ? g.allyChar(pid) : null;
      let best = { ev: 0 };
      for (const en of g.enemyChars(pid)) {
        if (cheb(ch, en) > G.range || !g.losClear(ch.x, ch.y, en.x, en.y, 0)) continue;
        let ev = this.finalDamage(g, ch, en, G.dmg * p, G.ignoreVest);
        if (G.selfDamage && cheb(ch, en) <= G.radius) ev -= this.finalDamage(g, ch, ch, G.dmg * p, true) * 1.5;
        if (ev >= en.hp) ev += 6;
        if (g.duo) {
          const hit = c => cheb(c, en) <= G.radius && g.losClear(en.x, en.y, c.x, c.y, 0);
          if (ally && hit(ally)) ev -= this.finalDamage(g, ch, ally, G.dmg * p, true) * 2;
          for (const o of g.enemyChars(pid)) if (o !== en && hit(o)) ev += this.finalDamage(g, ch, o, G.dmg * p, G.ignoreVest);
        }
        if (best.card == null || ev > best.ev) best = { ev, card, x: en.x, y: en.y };
      }
      return best.card ? best : { ev: 0 };
    }
    // Amenaza que sufre el personaje de `pid` desde los rivales (posición actual)
    threat(g, pid) {
      const me = g.activeChar(pid);
      let t = 0;
      for (const e of g.enemyPids(pid)) {
        const en = g.activeChar(e);
        if (!en || !en.onBoard || !en.equip.weapon) continue;
        const info = g.shootCheck(e, me);
        if (info.ok) t += this.optionEV(g, e, info);
      }
      return t;
    }
    needsResources(g, pid) {
      const ch = g.activeChar(pid), p = g.players[pid];
      if (!ch.equip.weapon) return 2;
      const w = g.cfg.WEAPONS[ch.equip.weapon.kind];
      if (w.ammo && g.countAmmo(pid, w.ammo) < 2) return 1.5;
      return p.hand.length < 4 ? 1 : 0.5;
    }
    evalCell(g, pid, x, y) {
      const ch = g.activeChar(pid);
      const ox = ch.x, oy = ch.y;
      ch.x = x; ch.y = y;
      const en = this.nearestEnemy(g, pid, ch);
      let score = 0;
      const atk = Math.max(this.shootEV(g, pid).ev, this.grenadeEV(g, pid).ev);
      score += atk;
      // en partidas largas se vuelve más agresivo para evitar bloqueos
      const caution = g.round > 40 ? 0.2 : 0.6;
      score -= caution * this.threat(g, pid);
      if (g.drops.some(d => manh(d, ch) === 1)) score += 4 * this.needsResources(g, pid);
      if (en && atk <= 0) {
        const w = ch.equip.weapon ? g.cfg.WEAPONS[ch.equip.weapon.kind] : null;
        if (w) {
          const d = cheb(ch, en);
          const ideal = Math.min(w.range, 3);
          score -= (g.round > 40 ? 0.6 : 0.35) * Math.max(0, manh(ch, en) - ideal);
          if (w.minRange && d < w.minRange) score -= 2;
        } else {
          // sin arma: buscar drops y no acercarse
          if (g.drops.length) score -= 0.3 * Math.min(...g.drops.map(dr => manh(dr, ch)));
          score += 0.1 * manh(ch, en);
        }
      }
      // 2v2: no alejarse demasiado del compañero (para pasarse cartas y cubrirse)
      if (g.duo) {
        const ally = g.allyChar(pid);
        if (ally) score -= 0.15 * Math.max(0, cheb(ch, ally) - 3);
      }
      ch.x = ox; ch.y = oy;
      return score;
    }

    // ---------- cartas ----------
    weaponScore(g, pid, ch, kind) {
      const w = g.cfg.WEAPONS[kind];
      const p = this.hitProb(ch, w, 2);
      const ammo = w.ammo ? g.countAmmo(pid, w.ammo) : 99;
      const raw = w.shots * p * this.perHit(g, ch, kind);
      // daño real contra el rival más cercano (el chaleco solo cuenta si es permanente: Rino)
      const en = this.nearestEnemy(g, pid, ch);
      let s = en ? this.finalDamage(g, ch, en, raw, w.ignoreVest || en.key !== 'rino') : raw;
      if (w.ammo && ammo === 0) s *= 0.3;
      s += Math.min(w.range, 4) * 1.2 + (w.move || 0) * 0.6;
      return s;
    }
    cardValue(g, pid, c) {
      const ch = g.activeChar(pid), info = CARD_INFO[c.kind];
      if (!ch) return 1;
      const cw = ch.equip.weapon ? g.cfg.WEAPONS[ch.equip.weapon.kind] : null;
      switch (info.cat) {
        case 'heal':
          if (ch.key === 'rino' || ch.key === 'heartbeat') return c.kind === 'botiquin' && ch.key === 'rino' ? 6 : 1;
          return c.kind === 'botiquin' ? 8 : 5;
        case 'grenade': return 6;
        case 'ammo':
          if (cw && cw.ammo === info.ammo) return 7;
          return g.players[pid].hand.some(h => CARD_INFO[h.kind].cat === 'weapon' && g.cfg.WEAPONS[h.kind].ammo === info.ammo) ? 4 : 1;
        case 'weapon': {
          if (!g.canEquip(ch, c).ok) return 0;
          const cur = ch.equip.weapon ? this.weaponScore(g, pid, ch, ch.equip.weapon.kind) : 0;
          return this.weaponScore(g, pid, ch, c.kind) > cur + 0.5 ? 7 : 1;
        }
        case 'vest': case 'backpack': {
          if (!g.canEquip(ch, c).ok) return 0;
          const cur = ch.equip[info.cat] ? CARD_INFO[ch.equip[info.cat].kind].level : 0;
          return info.level > cur ? (info.cat === 'vest' ? 6 : 3) : 1;
        }
      }
      return 1;
    }
    worstCards(g, pid, n) {
      return g.players[pid].hand.slice().sort((a, b) => this.cardValue(g, pid, a) - this.cardValue(g, pid, b)).slice(0, n).map(c => c.uid);
    }
    // Carta que más le sirve al compañero y menos a mí (o null)
    giftFor(g, pid, filter) {
      const ally = g.allyPid(pid);
      let best = null, bs = 0;
      for (const c of g.players[pid].hand) {
        if (filter && !filter(c)) continue;
        const mine = this.cardValue(g, pid, c), his = this.cardValue(g, ally, c);
        if (mine <= 2 && his >= 5 && his - mine > bs) { bs = his - mine; best = c; }
      }
      return best;
    }

    // ---------- decisiones ----------
    async decide(g, pid, kind, d) {
      switch (kind) {
        case 'draftPick': {
          if (this.roster) { const k = this.roster.find(k => d.available.includes(k)); if (k) return k; }
          return g.pick(d.available);
        }
        case 'assignChars': {
          if (this.roster) { const mine = this.roster.filter(k => d.options.includes(k)).slice(0, 2); if (mine.length === 2) return mine; }
          return g.shuffle(d.options.slice()).slice(0, 2);
        }
        case 'goFirst': return g.rng() < 0.5;
        case 'firstChar': case 'nextChar': {
          if (this.roster) { const k = this.roster.find(k => d.options.includes(k)); if (k) return k; }
          return g.pick(d.options);   // orden de salida al azar (para no sesgar estadísticas)
        }
        case 'spawn': {
          const ens = g.enemyChars(pid);
          if (!ens.length) return d.cells[0];
          const sc = c => ens.reduce((s, en) => s + (g.losClear(en.x, en.y, c.x, c.y, 0) ? -10 : 0) + manh(c, en), 0);
          return d.cells.slice().sort((a, b) => sc(b) - sc(a))[0];
        }
        case 'draw': return this.drawChoice(g, pid, d.options);
        case 'keepDice': {
          // a LowTea también le sirven los bajos, para estropear tiradas del rival (Mano oculta)
          const lt = (g.activeChar(pid) || {}).key === 'lowtea';
          return d.dice.filter(x => x.v >= 4 || (lt && x.v <= 2)).map(x => x.i);
        }
        case 'manoOculta': {
          const six = s => (g.charCfg('lowtea').dodgeOn.includes(s.v) ? 1 : 0);   // si da igual, se guarda el 6
          return d.swaps.filter(s => s.gain > 0).sort((a, b) => b.gain - a.gain || six(a) - six(b))[0] || null;
        }
        case 'discardDown': return this.worstCards(g, pid, d.n);
        case 'revive': return true;
        case 'pacto': return d.hp - d.cost >= 4;
        case 'dropCell': {
          const ch = g.activeChar(pid);
          return d.cells.slice().sort((a, b) => manh(a, ch) - manh(b, ch))[0];
        }
      }
      return null;
    }
    drawChoice(g, pid, options) {
      const ch = g.activeChar(pid), hand = g.players[pid].hand;
      const weaponInHand = hand.some(c => CARD_INFO[c.kind].cat === 'weapon' && g.canEquip(ch, c).ok);
      const noWeapon = !ch.equip.weapon && !weaponInHand;
      if (options.includes('obj1')) return noWeapon ? 'eq1' : 'obj1';
      if (noWeapon) return 'eq2';
      const wk = ch.equip.weapon ? ch.equip.weapon.kind : hand.find(c => CARD_INFO[c.kind].cat === 'weapon' && g.canEquip(ch, c).ok).kind;
      const w = g.cfg.WEAPONS[wk];
      if (w.ammo && g.countAmmo(pid, w.ammo) < 1) {
        // sin munición: si tengo munición del otro tipo, busco un arma que la use
        const other = w.ammo === 'light' ? 'heavy' : 'light';
        const otherWeapon = hand.some(c => CARD_INFO[c.kind].cat === 'weapon' && g.cfg.WEAPONS[c.kind].ammo === other && g.canEquip(ch, c).ok);
        if (g.countAmmo(pid, other) >= 2 && !otherWeapon && !(ch.key === 'calamity' && ch.firstWeapon)) return 'eq2';
        return 'obj2';
      }
      if (w.ammo && g.countAmmo(pid, w.ammo) < 3) return 'obj2';
      return 'mix';
    }

    // ---------- turno ----------
    async equipBest(g, pid) {
      const ch = g.cur(), p = g.players[pid];
      if (!ch) return;
      const weapons = p.hand.filter(c => CARD_INFO[c.kind].cat === 'weapon' && g.canEquip(ch, c).ok);
      if (weapons.length) {
        const cur = ch.equip.weapon ? this.weaponScore(g, pid, ch, ch.equip.weapon.kind) : -1;
        const best = weapons.map(c => ({ c, s: this.weaponScore(g, pid, ch, c.kind) })).sort((a, b) => b.s - a.s)[0];
        if (best.s > cur + 0.5) { await g.equip(best.c.uid); await this.pause(g); }
      }
      for (const cat of ['vest', 'backpack']) {
        const cur = ch.equip[cat] ? CARD_INFO[ch.equip[cat].kind].level : 0;
        const best = p.hand.filter(c => CARD_INFO[c.kind].cat === cat && g.canEquip(ch, c).ok && CARD_INFO[c.kind].level > cur)
          .sort((a, b) => CARD_INFO[b.kind].level - CARD_INFO[a.kind].level)[0];
        if (best) { await g.equip(best.uid); await this.pause(g); }
      }
    }
    async healPhase(g, pid) {
      const p = g.players[pid];
      for (let guard = 0; guard < 10; guard++) {
        const ch = g.cur();
        if (!ch || g.turn.ended || ch.key === 'rino' || ch.key === 'heartbeat') break;
        const bonus = ch.key === 'baraquiel' ? g.charCfg('baraquiel').healBonus : 0;
        const missing = ch.maxHp - ch.hp;
        const vendas = p.hand.filter(c => c.kind === 'venda'), botis = p.hand.filter(c => c.kind === 'botiquin');
        let use = null;
        if (ch.gladiadorActive) break;                 // Gladiador: solo revive matando
        if (vendas.length && missing >= g.cfg.HEAL.venda + bonus) use = vendas[0];
        else if (botis.length && missing >= g.cfg.HEAL.botiquin + bonus && (botis.length >= 2 || ch.hp <= ch.maxHp / 2)) use = botis[0];
        else if (ch.key === 'baraquiel' && vendas.length >= 2) use = vendas[0];   // Bendición: daño al rival
        if (!use) break;
        await g.heal(use.uid); await this.pause(g);
      }
      // 2v2 — Orar: Baraquiel cura a su aliado
      for (let guard = 0; g.duo && guard < 6; guard++) {
        const ch = g.cur(), ally = g.allyChar(pid);
        if (!ch || g.turn.ended || ch.key !== 'baraquiel' || !ally || !g.canBeHealed(ally)) return;
        const bonus = g.charCfg('baraquiel').healBonus, missing = ally.maxHp - ally.hp;
        const vendas = p.hand.filter(c => c.kind === 'venda'), botis = p.hand.filter(c => c.kind === 'botiquin');
        let use = null;
        if (vendas.length && missing >= g.cfg.HEAL.venda + bonus) use = vendas[0];
        else if (botis.length >= 2 && missing >= g.cfg.HEAL.botiquin + bonus) use = botis[0];
        if (!use) return;
        await g.heal(use.uid, ally.owner); await this.pause(g);
      }
    }
    async abilities(g, pid) {
      const ch = g.cur(), p = g.players[pid], t = g.turn;
      // Mano oculta: gastar un dado guardado alto en el otro dado propio (antes de moverse),
      // o uno bajo para estropear un dado alto de un rival
      if (ch.key === 'lowtea' && !t.mode) {
        for (const j of [0, 1]) {
          if (!p.keptFromLast[j] || t.diceUsed[j]) continue;
          if (g.charCfg('lowtea').dodgeOn.includes(p.dice[j])) continue;   // un 6 vale más para esquivar
          if (p.dice[j] > p.dice[1 - j] + 1) { await g.manoOculta(j); break; }
          if (p.dice[j] <= 2) {
            const best = g.manoOcultaTargets(pid).filter(o => o.v >= 5).sort((a, b) => b.v - a.v)[0];
            if (best) { await g.manoOculta(j, { pid: best.pid, i: best.i }); break; }
          }
        }
      }
      if (ch.key === 'showmaker' && !t.dominio && p.hand.length >= 5) {
        const cost = g.charCfg('showmaker').dominioCost;
        const junk = p.hand.filter(c => this.cardValue(g, pid, c) <= 2);
        if (junk.length >= cost) {
          const w = ch.equip.weapon ? g.cfg.WEAPONS[ch.equip.weapon.kind] : null;
          let kind = 'granada';
          if (w && w.ammo && g.countAmmo(pid, w.ammo) < 2) kind = 'ammo_' + w.ammo;
          else if (ch.hp < ch.maxHp * 0.6) kind = 'botiquin';
          if (g.decks.obj.some(c => c.kind === kind)) { await g.dominio(junk.slice(0, cost).map(c => c.uid), kind); await this.pause(g); }
        }
      }
      // 2v2 — Calamity pasa antes de Recarga, para no reciclar equipamiento que le sirve al aliado
      if (g.duo && ch.key === 'calamity') await this.passPhase(g, pid);
      if (ch.key === 'calamity' && !t.recarga) {
        // Recarga: 2 equipamientos que no le sirven → 1 objeto
        const need = g.charCfg('calamity').recargaCost;
        const junk = p.hand.filter(c => CARD_INFO[c.kind].deck === 'eq' && this.cardValue(g, pid, c) <= 1);
        if (junk.length >= need) { await g.recarga(junk.slice(0, need).map(c => c.uid)); await this.pause(g); }
      }
      // 2v2 — ¡¡¡Sorpresa!!!: rescatar a un compañero en apuros
      if (g.duo && ch.key === 'showmaker' && g.canSorpresa(pid).ok) {
        const ally = g.allyChar(pid);
        if (ally.hp <= 6 && ch.hp >= 10 && this.threat(g, ally.owner) >= ally.hp * 0.5) { await g.sorpresa(); await this.pause(g); }
      }
    }
    // 1 carta por turno: al compañero en el 3×3, o (Calamity) un equipamiento a cualquier distancia
    async passPhase(g, pid) {
      if (!g.duo || !g.turn || g.turn.ended) return;
      if (g.canPassCard(pid).ok) {
        const c = this.giftFor(g, pid);
        if (c) { await g.passCard(c.uid); await this.pause(g); }
      } else if (g.canSendEquip(pid).ok) {
        const c = this.giftFor(g, pid, c => CARD_INFO[c.kind].deck === 'eq');
        if (c) { await g.sendEquip(c.uid); await this.pause(g); }
      }
    }
    planMove(g, pid) {
      const ch = g.cur(), p = g.players[pid], M = g.cfg.MAX_STEPS, mod = g.moveMod(ch);
      const modes = ch.key === 'rino'
        ? [{ mode: 'fixed', steps: Math.max(0, g.charCfg('rino').fixedMove + mod), cost: 0 }]
        : [
          { mode: 'd0', steps: Math.max(0, Math.min(M, p.dice[0]) + mod), cost: 0.15 },
          { mode: 'd1', steps: Math.max(0, Math.min(M, p.dice[1]) + mod), cost: 0.15 },
          { mode: 'sum', steps: Math.max(0, Math.min(M, p.dice[0] + p.dice[1]) + mod), cost: 0.3 },
        ];
      let best = { score: this.evalCell(g, pid, ch.x, ch.y), mode: null, dest: null };
      const cache = new Map();
      const du = g.turn.diceUsed;     // un dado gastado con Mano oculta ya no sirve para moverse
      for (const m of modes) {
        if ((du[0] && (m.mode === 'd0' || m.mode === 'sum')) || (du[1] && (m.mode === 'd1' || m.mode === 'sum'))) continue;
        for (const [k, d] of g.reachableWith(ch, m.steps)) {
          if (!cache.has(k)) { const [x, y] = k.split(',').map(Number); cache.set(k, this.evalCell(g, pid, x, y)); }
          const s = cache.get(k) - m.cost - d * 0.01;
          if (s > best.score) { const [x, y] = k.split(',').map(Number); best = { score: s, mode: m.mode, dest: { x, y } }; }
        }
      }
      return best;
    }
    async playTurn(g, pid) {
      const alive = () => g.turn && !g.turn.ended && g.winner == null && g.cur();
      await this.pause(g);
      if (!alive()) return;
      await this.abilities(g, pid);
      if (!alive()) return;
      await this.passPhase(g, pid);
      await this.equipBest(g, pid);
      await this.healPhase(g, pid);
      if (!alive()) return;
      const plan = this.planMove(g, pid);
      if (plan.mode) {
        await g.chooseMove(plan.mode);
        if (plan.dest) { await this.pause(g); await g.moveTo(plan.dest.x, plan.dest.y); }
        await this.pause(g);
      }
      if (alive()) await this.passPhase(g, pid);
      for (let i = 0; i < 6 && alive(); i++) {
        await this.equipBest(g, pid);
        const sh = this.shootEV(g, pid), gr = this.grenadeEV(g, pid);
        const dropI = g.adjacentDrop(pid);
        const dropV = dropI >= 0 ? 4 * this.needsResources(g, pid) : 0;
        const best = Math.max(sh.ev, gr.ev, dropV);
        if (best <= 0) break;
        if (best === gr.ev) await g.throwGrenade(gr.card.uid, gr.x, gr.y);
        else if (best === sh.ev) await g.shoot(sh.n, sh.tpid);
        else await g.pickupDrop();
        await this.pause(g);
      }
      if (alive()) await g.pass();
    }
  }

  global.MCBot = Bot;
})(typeof window !== 'undefined' ? window : globalThis);
