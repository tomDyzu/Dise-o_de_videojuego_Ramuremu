// ============================================================
//  MODERN COLISEUM — INTERFAZ HOTSEAT
//  Los textos salen de i18n.js (t('clave')).
// ============================================================
(function () {
  'use strict';
  const CFG = window.MC_CONFIG, MAPS = window.MC_MAPS, { Game, CARD_INFO, coord, SIZE, COLS } = window.MC;
  const I = window.MC_I18N, t = I.t, cn = k => I.charName(k);
  const $ = s => document.querySelector(s);
  I.applyStatic();

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : String(k));
    return e;
  }

  let game = null;
  let mode = null;          // { type: 'grenade', uid }
  let hover = null;         // { x, y }
  let showRange = true;
  let showBoth = false;
  let reachCache = null;

  // ---------------- modal ----------------
  let modalOpen = false;
  function ask(o) {
    return new Promise(res => {
      modalOpen = true;
      const close = v => { $('#modal').classList.add('hidden'); modalOpen = false; res(v); };
      $('#mTitle').textContent = o.title;
      const body = $('#mBody'); body.innerHTML = '';
      if (o.text) body.append(h('p', {}, o.text));
      if (o.node) body.append(o.node);
      const btns = $('#mBtns'); btns.innerHTML = '';
      if (o.multi) {
        const sel = new Set(o.multi.items.filter(i => i.checked).map(i => i.value));
        const info = h('div', { class: 'muted' });
        const ok = h('button', { class: 'primary' }, o.multi.okLabel || t('u.ok'));
        const upd = () => {
          const n = sel.size, { min = 0, max = Infinity } = o.multi;
          ok.disabled = n < min || n > max;
          info.textContent = min === max ? t('u.selOf', { n, m: min }) : t('u.sel', { n });
        };
        for (const it of o.multi.items) {
          const cb = h('input', { type: 'checkbox', checked: it.checked });
          cb.addEventListener('change', () => { cb.checked ? sel.add(it.value) : sel.delete(it.value); upd(); });
          body.append(h('label', { class: 'chk' }, cb, ' ', it.label));
        }
        body.append(info);
        ok.onclick = () => close([...sel]);
        btns.append(ok);
        if (o.multi.cancel) btns.append(h('button', { onclick: () => close(null) }, t('u.cancel')));
        upd();
      } else {
        for (const op of o.options) {
          const b = h('button', { class: 'opt' + (op.primary ? ' primary' : '') }, h('div', {}, h('b', {}, op.label)), op.desc ? h('div', { class: 'od' }, op.desc) : null);
          b.onclick = () => close(op.value);
          btns.append(b);
        }
      }
      $('#modal .box').classList.remove('min');
      $('#mToggle').textContent = '–';
      $('#modal').classList.remove('hidden');
    });
  }
  $('#mToggle').onclick = () => {
    const box = $('#modal .box'); box.classList.toggle('min');
    $('#mToggle').textContent = box.classList.contains('min') ? '+' : '–';
  };

  function charOption(key, extra) {
    const c = CFG.CHARACTERS[key];
    return { label: `${cn(key)} — ${c.hp} HP${extra || ''}`, value: key, desc: h('div', {}, ...I.charDesc(key, game && game.duo).map(d => h('div', {}, '• ' + d))) };
  }

  // ---------------- controlador humano ----------------
  const Human = {
    playTurn(g) { return new Promise(r => { g._turnResolve = r; render(); }); },
    async decide(g, pid, kind, data) {
      render();
      const P = g.players[pid].name;
      switch (kind) {
        case 'draftPick': {
          const node = h('div', { class: 'muted' }, ...g.teams.map(T => h('div', {}, `${g.teamName(T.id)}: ${T.roster.map(cn).join(', ') || '—'}`)));
          const title = g.duo ? t('u.draftPickTeam', { team: g.teamName(data.team), p: P }) : t('u.draftPick', { p: P });
          return ask({ title, node, options: data.available.map(k => charOption(k)) });
        }
        case 'assignChars':
          return ask({
            title: t('u.assignT', { team: g.teamName(g.teamOf(pid)), p: P }), text: t('u.assignX', { p2: g.players[data.mate].name }),
            multi: { items: data.options.map(k => ({ label: `${cn(k)} — ${CFG.CHARACTERS[k].hp} HP`, value: k })), min: 2, max: 2 },
          });
        case 'goFirst':
          return ask({ title: t('u.goFirstT', { p: g.duo ? g.teamName(g.teamOf(pid)) : P }), text: t(g.duo ? 'u.goFirstTeamX' : 'u.goFirstX'), options: [{ label: t('u.playFirst'), value: true }, { label: t('u.playSecond'), value: false }] });
        case 'firstChar':
          await ask({ title: t('u.secretT', { p: P }), text: t('u.secretX', { p: P }), options: [{ label: t('u.ready'), value: 1, primary: true }] });
          return ask({ title: t('u.firstCharT', { p: P }), options: data.options.map(k => charOption(k)) });
        case 'nextChar':
          return ask({ title: t('u.nextCharT', { p: P }), options: data.options.map(k => charOption(k)) });
        case 'spawn': {
          const why = data.reason === 'Disfraz' ? t('u.spawnDisfraz') : t('u.spawnWhere', { c: cn(data.char) });
          return ask({ title: `${P}: ${why}`, options: data.cells.map(c => ({ label: coord(c.x, c.y), value: c })) });
        }
        case 'draw': {
          const ch = g.activeChar(pid);
          return ask({ title: t('u.drawT', { p: P, c: ch.name }), text: t('u.drawX', { o: g.decks.obj.length, e: g.decks.eq.length }), options: data.options.map(o => ({ label: t('u.d.' + o), value: o })) });
        }
        case 'keepDice':
          return ask({
            title: t('u.keepT', { p: P }),
            text: t('u.keepX'),
            multi: { items: data.dice.map(d => ({ label: t('u.die', { i: d.i + 1, v: d.v }), value: d.i, checked: d.v >= 4 })), min: 0, max: 2 },
          });
        case 'discardDown': {
          const p = g.players[pid];
          return ask({
            title: t('u.discardT', { p: P, n: data.n }), text: t('u.discardX', { n: data.limit }),
            multi: { items: p.hand.map(c => ({ label: g.cardLabel(c), value: c.uid })), min: data.n, max: data.n },
          });
        }
        case 'revive': {
          const c = g.players[pid].chars[data.char];
          // una opción por carta con la que puede revivir (Baraquiel: botiquín o venda)
          const opts = data.options.map((o, i) => ({ label: t('u.reviveWith', { card: g.cardLabel({ kind: o.kind }), hp: o.hp }), value: o.kind, primary: i === 0 }));
          return ask({ title: t('u.reviveT', { p: P, c: c.name }), text: t('u.reviveX'), options: opts.concat([{ label: t('u.no'), value: false }]) });
        }
        case 'pacto':
          return ask({ title: t('u.pactoT', { p: P, dice: data.dice.join('+'), sum: data.sum }), text: t('u.pactoX', { need: data.need, cost: data.cost, hp: data.hp, tot: data.sum + data.need }), options: [{ label: t('u.pactoYes', { cost: data.cost }), value: true, primary: true }, { label: t('u.pactoNo'), value: false }] });
        case 'manoOculta': {
          // LowTea: una opción por cambio distinto, primero los que le convienen
          const seen = new Set(), list = data.swaps.slice().sort((a, b) => b.gain - a.gain).filter(s => { const k = s.old + '>' + s.v; return !seen.has(k) && seen.add(k); });
          const opts = list.map(s => ({ label: t('u.swapOpt', { old: s.old, v: s.v, eff: s.effect }), value: s, primary: s.gain > 0 }));
          return ask({ title: t('u.swapT', { p: P, who: data.who, what: data.what, dice: data.dice.join(' · '), now: data.now }), text: t('u.swapX'), options: opts.concat([{ label: t('u.swapNo'), value: null }]) });
        }
        case 'dropCell':
          return ask({ title: t('u.dropCellT', { p: P }), options: data.cells.map(c => ({ label: coord(c.x, c.y), value: c })) });
      }
      return null;
    },
  };

  // ---------------- acciones ----------------
  function flash(msg) {
    const f = $('#flash');
    f.textContent = msg; f.classList.add('show');
    clearTimeout(flash.t); flash.t = setTimeout(() => { f.textContent = ''; f.classList.remove('show'); }, 3500);
  }
  async function doAct(p) { const r = await p; if (r && r.ok === false) flash(r.reason); render(); return r; }
  const myTurn = () => game && game.turn && !game.turn.ended && game.winner == null && !game.busy && !modalOpen && game.controllers[game.turn.pid] === Human;

  async function onCellClick(x, y) {
    if (!myTurn()) return;
    if (mode && mode.type === 'grenade') {
      if (game.grenadeCells().some(c => c.x === x && c.y === y)) { const uid = mode.uid; mode = null; await doAct(game.throwGrenade(uid, x, y)); }
      else flash(t('u.grenadeBad'));
      return;
    }
    if (reachCache && reachCache.has(x + ',' + y)) await doAct(game.moveTo(x, y));
  }

  async function useDominio() {
    const p = game.players[game.turn.pid], cost = CFG.CHARACTERS.showmaker.dominioCost;
    const uids = await ask({ title: t('u.dominioT', { n: cost }), multi: { items: p.hand.map(c => ({ label: game.cardLabel(c), value: c.uid })), min: cost, max: cost, cancel: true } });
    if (!uids) return;
    const kind = await ask({ title: t('u.dominioK'), options: Object.keys(CFG.DECK_OBJ).map(k => ({ label: game.cardLabel({ kind: k }) + t('u.left', { n: game.decks.obj.filter(c => c.kind === k).length }), value: k })) });
    await doAct(game.dominio(uids, kind));
  }
  async function useManoEnemy(from) {
    const p = game.players[game.turn.pid], v = p.dice[from];
    const opts = game.manoOcultaTargets(game.turn.pid).map(o => ({
      label: t('u.manoEnemyOpt', { p: game.players[o.pid].name, i: o.i + 1, v: o.v, k: o.kept ? t('u.manoKeptTag') : '' }), value: o.pid + ':' + o.i }));
    const pick = await ask({ title: t('u.manoEnemyT', { v }), options: opts.concat([{ label: t('u.cancel'), value: null }]) });
    if (!pick) return;
    const [tp, ti] = pick.split(':').map(Number);
    await doAct(game.manoOculta(from, { pid: tp, i: ti }));
  }
  async function useRecarga() {
    const p = game.players[game.turn.pid];
    const eq = p.hand.filter(c => CARD_INFO[c.kind].deck === 'eq');
    const uids = await ask({ title: t('u.recargaT'), multi: { items: eq.map(c => ({ label: game.cardLabel(c), value: c.uid })), min: CFG.CHARACTERS.calamity.recargaCost, max: CFG.CHARACTERS.calamity.recargaCost, cancel: true } });
    if (uids) await doAct(game.recarga(uids));
  }

  // ---------------- render ----------------
  function render() {
    if (!game) return;
    const tu = game.turn, cur = game.cur();
    reachCache = (tu && !tu.ended && !game.busy) ? game.reachable() : null;
    // estado
    $('#status').textContent = game.winner != null
      ? (game.winner < 0 ? t('u.drawRes') : t('u.wins', { p: game.teamName(game.winner) }))
      : (tu && cur
        ? t('u.status', { r: game.round, p: game.players[tu.pid].name, c: cur.name, n: CFG.DROP_EVERY - (game.round % CFG.DROP_EVERY) })
        : t('u.statusIdle', { r: game.round || '—', map: game.map.name }));
    renderBoard();
    paintGrenadeArea();
    renderTurnPanel();
    renderPlayers();
  }

  let cellEls = {};
  // Pinta el área 3x3 de la granada bajo el ratón sin reconstruir el tablero
  function paintGrenadeArea() {
    for (const el of Object.values(cellEls)) el.classList.remove('garea');
    if (!mode || mode.type !== 'grenade' || !hover || !game.cur()) return;
    if (!game.grenadeCells().some(c => c.x === hover.x && c.y === hover.y)) return;
    const r = CFG.GRENADE.radius;
    for (let y = hover.y - r; y <= hover.y + r; y++) for (let x = hover.x - r; x <= hover.x + r; x++)
      if (x >= 0 && y >= 0 && x < SIZE && y < SIZE && game.tile(x, y) !== '#' && game.losClear(hover.x, hover.y, x, y, 0)) {
        const el = cellEls[x + ',' + y]; if (el) el.classList.add('garea');
      }
  }

  // Abreviatura de la ficha: 3 letras en español, 2 caracteres en chino
  const tokenLabel = name => (/^[㐀-鿿]/.test(name) ? name.slice(0, 2) : name.slice(0, 3));

  function renderBoard() {
    const b = $('#board'); b.innerHTML = '';
    const tu = game.turn, cur = game.cur();
    // alcance del arma
    const rangeSet = new Set();
    if (showRange && cur && cur.equip.weapon && tu && !tu.ended) {
      const w = CFG.WEAPONS[cur.equip.weapon.kind];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const d = Math.max(Math.abs(x - cur.x), Math.abs(y - cur.y));
        if (d === 0 || d > w.range || (w.minRange && d < w.minRange)) continue;
        if (game.tile(x, y) === '#') continue;
        if (game.losClear(cur.x, cur.y, x, y, w.pierce || 0)) rangeSet.add(x + ',' + y);
      }
    }
    let gCells = null;
    if (mode && mode.type === 'grenade' && cur) gCells = new Set(game.grenadeCells().map(c => c.x + ',' + c.y));
    cellEls = {};
    const spawnSet = [new Set(game.map.spawns[0].map(s => s.x + ',' + s.y)), new Set(game.map.spawns[1].map(s => s.x + ',' + s.y))];
    const dropCellSet = new Set(game.map.dropCells.map(s => s.x + ',' + s.y));
    b.append(h('div', { class: 'hd' }));
    for (let x = 0; x < SIZE; x++) b.append(h('div', { class: 'hd' }, COLS[x]));
    for (let y = 0; y < SIZE; y++) {
      b.append(h('div', { class: 'hd' }, y + 1));
      for (let x = 0; x < SIZE; x++) {
        const k = x + ',' + y, tl = game.tile(x, y), cls = ['cell'];
        if (tl === '#') cls.push('wall'); else if (tl === 'W') cls.push('window');
        if (spawnSet[0].has(k)) cls.push('spawnA');
        if (spawnSet[1].has(k)) cls.push('spawnB');
        if (dropCellSet.has(k)) cls.push('dropcell');
        const reach = !mode && reachCache && reachCache.get(k);
        if (reach) cls.push('reach');
        if (rangeSet.has(k) && !mode) cls.push('range');
        if (gCells && gCells.has(k)) cls.push('gtarget');
        // OJO: no redibujar el tablero al pasar el ratón, o se pierde el clic
        const cell = h('div', { class: cls.join(' '), title: coord(x, y), onclick: () => onCellClick(x, y), onmouseenter: () => { if (mode) { hover = { x, y }; paintGrenadeArea(); } } });
        cellEls[k] = cell;
        if (reach) cell.append(h('span', { class: 'dist' }, reach));
        if (game.dropAt(x, y)) cell.append(h('span', { class: 'drop', title: 'Drop' }, '📦'));
        const ch = game.charAt(x, y);
        if (ch) {
          const isCur = cur && ch === cur;
          const owner = game.players[ch.owner];
          cell.append(h('div', { class: `token p${owner.team}${isCur ? ' current' : ''}`, title: `${ch.name} (${owner.name}) ${ch.hp}/${ch.maxHp} HP` },
            tokenLabel(ch.name), h('span', { class: 'hp' }, ch.hp), game.duo ? h('span', { class: 'tag' }, owner.tag) : null));
        }
        b.append(cell);
      }
    }
  }

  function charBlock(ch, detailed) {
    // ShowMaker — Secreto: su equipo solo lo ve su dueño (en su turno)
    const hidden = ch.key === 'showmaker' && game.winner == null && !(game.turn && game.turn.pid === ch.owner);
    const eq = hidden ? (['weapon', 'vest', 'backpack'].some(s => ch.equip[s]) ? [h('span', {}, t('u.hidden'))] : [])
      : ['weapon', 'vest', 'backpack'].map(s => ch.equip[s] ? h('span', {}, game.cardLabel(ch.equip[s])) : null).filter(Boolean);
    return h('div', {},
      h('div', {}, h('b', {}, ch.name), ` — ${ch.hp}/${ch.maxHp} HP`, ch.gladiadorActive ? h('b', { style: 'color:#ff6' }, t('u.gladActive')) : null, ch.onBoard ? h('span', { class: 'muted' }, ` · ${coord(ch.x, ch.y)}`) : null),
      h('div', { class: 'hpbar' }, h('div', { style: `width:${100 * ch.hp / ch.maxHp}%` })),
      h('div', { class: 'equip' }, eq.length ? eq : h('span', { class: 'muted' }, t('u.noEquip'))),
      detailed ? I.charDesc(ch.key, game.duo).map(d => h('div', { class: 'abil' }, '• ' + d)) : null);
  }

  function handList(pid, interactive) {
    const p = game.players[pid], cur = game.activeChar(pid), box = h('div', {});
    const sorted = p.hand.slice().sort((a, b) => (CARD_INFO[a.kind].deck + a.kind).localeCompare(CARD_INFO[b.kind].deck + b.kind));
    // 2v2: acciones con el compañero
    const ally = interactive && game.duo ? game.allyChar(pid) : null;
    const orar = ally && cur.key === 'baraquiel' && game.canBeHealed(ally);
    const canPass = interactive && game.duo ? game.canPassCard(pid) : null;
    const canSend = interactive && game.duo && cur.key === 'calamity' ? game.canSendEquip(pid) : null;
    for (const c of sorted) {
      const info = CARD_INFO[c.kind], btns = [];
      if (interactive) {
        if (info.cat === 'heal') btns.push(h('button', { onclick: () => doAct(game.heal(c.uid)) }, t('u.heal')));
        if (info.cat === 'heal' && orar) btns.push(h('button', { onclick: () => doAct(game.heal(c.uid, ally.owner)) }, t('u.healAlly', { a: ally.name })));
        if (canPass && canPass.ok) btns.push(h('button', { title: t('u.passTitle', { a: canPass.ally.name }), onclick: () => doAct(game.passCard(c.uid)) }, t('u.passCard')));
        // Calamity: si el compañero está lejos, puede pasarle equipamiento igualmente (sigue siendo 1 carta por turno)
        if (canSend && canSend.ok && info.deck === 'eq' && !(canPass && canPass.ok)) btns.push(h('button', { title: t('u.sendTitle', { a: canSend.ally.name }), onclick: () => doAct(game.sendEquip(c.uid)) }, t('u.sendEq')));
        if (['weapon', 'vest', 'backpack'].includes(info.cat)) {
          const can = game.canEquip(cur, c);
          btns.push(h('button', { disabled: !can.ok, title: can.ok ? '' : can.reason, onclick: () => doAct(game.equip(c.uid)) }, t('u.equip')));
        }
        if (info.cat === 'grenade') btns.push(h('button', { onclick: () => { mode = { type: 'grenade', uid: c.uid }; hover = null; render(); } }, t('u.throw')));
        btns.push(h('button', { onclick: () => doAct(game.discard(c.uid)) }, t('u.discard')));
      }
      box.append(h('div', { class: 'card ' + info.deck }, h('span', { class: 'nm' }, game.cardLabel(c)), btns));
    }
    if (!p.hand.length) box.append(h('div', { class: 'muted' }, t('u.emptyHand')));
    return box;
  }

  function renderTurnPanel() {
    const panel = $('#turnPanel'); panel.innerHTML = '';
    const tu = game.turn, cur = game.cur();
    if (game.winner != null) {
      panel.append(h('div', { class: 'panel' }, h('h3', {}, game.winner < 0 ? t('u.drawRes') : t('u.winsBig', { p: game.teamName(game.winner) })),
        h('div', { class: 'muted' }, t('u.rounds', { n: game.round })), h('button', { class: 'primary', onclick: newGame }, t('u.newGame'))));
      return;
    }
    if (!tu || !cur) { panel.append(h('div', { class: 'panel muted' }, t('u.preparing'))); return; }
    const p = game.players[tu.pid], can = myTurn();
    const box = h('div', { class: 'panel' });
    box.append(h('h3', { class: 'p' + p.team + 'c' }, t('u.turnOf', { p: p.name }),
      game.duo ? h('span', { class: 'muted', style: 'font-weight:normal;font-size:12px' }, ' · ' + t('u.mate', { p: game.players[game.allyPid(tu.pid)].name })) : null));
    box.append(charBlock(cur, true));

    // dados / movimiento
    box.append(h('h4', {}, t('u.movement')));
    const mi = game.moveInfo();
    const mod = game.moveMod(cur), modTxt = mod ? t('u.weaponMod', { m: (mod > 0 ? '+' : '') + mod }) : '';
    if (cur.key === 'rino') {
      if (!tu.mode) box.append(h('div', { class: 'row' }, h('button', { disabled: !can, onclick: () => doAct(game.chooseMove('fixed')) }, t('u.rinoMove', { n: CFG.CHARACTERS.rino.fixedMove, mod: modTxt }))));
    } else {
      const dice = h('div', { class: 'row' });
      p.dice.forEach((v, i) => dice.append(h('span', { class: 'die' + (p.keptFromLast[i] ? ' kept' : '') + (tu.diceUsed[i] ? ' used' : ''), title: p.keptFromLast[i] ? t('u.keptPrev') : '' }, v)));
      box.append(dice);
      if (!tu.mode) {
        const M = CFG.MAX_STEPS, row = h('div', { class: 'row' });
        const du = tu.diceUsed;   // un dado gastado con Mano oculta ya no sirve para moverse
        row.append(h('button', { disabled: !can || du[0], onclick: () => doAct(game.chooseMove('d0')) }, t('u.die1', { n: Math.min(M, p.dice[0]) })));
        row.append(h('button', { disabled: !can || du[1], onclick: () => doAct(game.chooseMove('d1')) }, t('u.die2', { n: Math.min(M, p.dice[1]) })));
        row.append(h('button', { disabled: !can || du[0] || du[1], onclick: () => doAct(game.chooseMove('sum')) }, t('u.sum', { n: Math.min(M, p.dice[0] + p.dice[1]) })));
        box.append(row);
        if (modTxt) box.append(h('div', { class: 'muted' }, t('u.modNote', { m: modTxt })));
      }
      // LowTea — Mano oculta: gastar un dado guardado (en el propio otro dado o en uno de un rival)
      if (cur.key === 'lowtea') {
        const r = h('div', { class: 'row' }), targets = game.manoOcultaTargets(tu.pid);
        [0, 1].forEach(i => {
          if (!p.keptFromLast[i] || tu.diceUsed[i]) return;
          if (!tu.diceUsed[1 - i]) r.append(h('button', { disabled: !can, onclick: () => doAct(game.manoOculta(i)) }, t('u.manoBtn', { i: i + 1, v: p.dice[i] })));
          if (targets.length) r.append(h('button', { disabled: !can, onclick: () => useManoEnemy(i) }, t('u.manoEnemy', { i: i + 1, v: p.dice[i] })));
        });
        if (r.childNodes.length) box.append(r);
      }
    }
    if (mi) box.append(h('div', {}, t('u.steps', { l: mi.left, t: mi.total }), h('span', { class: 'muted' }, t('u.clickGreen'))));

    // acciones
    box.append(h('h4', {}, t('u.actions')));
    if (mode && mode.type === 'grenade') box.append(h('div', { class: 'banner' }, t('u.grenadeBanner'), h('button', { onclick: () => { mode = null; render(); } }, t('u.cancel'))));
    const opts = game.shootOptions(tu.pid);
    const shootRow = h('div', { class: 'row' });
    if (opts.length) {
      const si = opts[0];
      const sel = h('select', {}, ...Array.from({ length: si.maxShots }, (_, i) => h('option', { value: i + 1, selected: i + 1 === si.maxShots }, t('u.bullets', { n: i + 1 }))));
      const chanceOf = o => { const w = o.weapon; return cur.key === 'heartbeat' ? '666' : (!w.hitOn || (w.autoHitWithin && o.dist <= w.autoHitWithin)) ? '100%' : t('u.hitWith', { v: w.hitOn.join(',') }); };
      const info = h('span', { class: 'muted' });
      // con 2 rivales a tiro (2v2) se elige el objetivo
      const tsel = opts.length > 1 ? h('select', { title: t('u.target') }, ...opts.map(o => h('option', { value: o.tpid }, `${o.target.name} (${o.target.hp} HP)`))) : null;
      const curOpt = () => (tsel ? opts.find(o => o.tpid === +tsel.value) : si);
      const upd = () => { const o = curOpt(); info.textContent = tsel ? chanceOf(o) : t('u.at', { t: o.target.name, c: chanceOf(o) }); };
      if (tsel) tsel.onchange = upd;
      upd();
      shootRow.append(...[h('button', { class: 'danger', disabled: !can, onclick: () => doAct(game.shoot(+sel.value, curOpt().tpid)) }, t('u.shootW', { w: si.wname })), tsel, sel, info].filter(Boolean));
    } else shootRow.append(h('button', { disabled: true }, t('u.shoot')), h('span', { class: 'muted' }, game.shootInfo(tu.pid).reason));
    box.append(shootRow);
    const r2 = h('div', { class: 'row' });
    if (game.adjacentDrop(tu.pid) >= 0) r2.append(h('button', { class: 'primary', disabled: !can, onclick: () => doAct(game.pickupDrop()) }, t('u.pickup')));
    if (cur.key === 'showmaker') r2.append(h('button', { disabled: !can || tu.dominio || p.hand.length < CFG.CHARACTERS.showmaker.dominioCost, onclick: useDominio }, t('u.dominio')));
    if (cur.key === 'calamity') r2.append(h('button', { disabled: !can || tu.recarga || p.hand.filter(c => CARD_INFO[c.kind].deck === 'eq').length < CFG.CHARACTERS.calamity.recargaCost, onclick: useRecarga }, t('u.recarga')));
    if (game.duo && cur.key === 'showmaker') {
      const cs = game.canSorpresa(tu.pid);
      r2.append(h('button', { disabled: !can || !cs.ok, title: cs.ok ? t('u.sorpresaTitle', { a: cs.ally.name }) : cs.reason, onclick: () => doAct(game.sorpresa()) }, t('u.sorpresa')));
    }
    r2.append(h('button', { disabled: !can, onclick: () => doAct(game.pass()) }, t('u.pass')));
    box.append(r2);
    const rangeCb = h('input', { type: 'checkbox', checked: showRange });
    rangeCb.onchange = () => { showRange = rangeCb.checked; render(); };
    box.append(h('label', { class: 'muted' }, rangeCb, t('u.showRange')));

    // mano
    box.append(h('h4', {}, t('u.hand', { n: p.hand.length, m: game.handLimit(tu.pid) })));
    box.append(handList(tu.pid, can));
    panel.append(box);
  }

  function renderPlayers() {
    const wrap = $('#players'); wrap.innerHTML = '';
    // por equipos: A (A1, A2) y luego B (B1, B2)
    for (const p of game.teams.flatMap(T => T.pids).map(id => game.players[id])) {
      const box = h('div', { class: 'panel' });
      const act = game.activeChar(p.id);
      box.append(h('h3', { class: 'p' + p.team + 'c' }, t('u.order', { p: p.name, n: p.order }), p.out ? h('span', { class: 'muted' }, ' · ' + t('u.out')) : null));
      box.append(h('div', { class: 'roster' }, ...p.roster.map(k => {
        const c = p.chars[k];
        return h('span', { class: c.dead ? 'dead' : (p.active === k ? 'act' : '') }, `${c.name} ${c.dead ? '☠' : c.hp + '/' + c.maxHp}`);
      })));
      if (act) box.append(charBlock(act, false));
      const diceTxt = p.dice.map((v, i) => v + (p.kept[i] || (p.keptFromLast[i] && !(game.turn && game.turn.pid === p.id && game.turn.diceUsed[i])) ? '*' : '')).join(' · ');
      box.append(h('div', { class: 'muted' }, t('u.handInfo', { n: p.hand.length, d: diceTxt })));
      if (showBoth && !(game.turn && game.turn.pid === p.id)) box.append(handList(p.id, false));
      wrap.append(box);
    }
    const cb = h('input', { type: 'checkbox', checked: showBoth });
    cb.onchange = () => { showBoth = cb.checked; render(); };
    wrap.append(h('label', { class: 'muted' }, cb, t('u.showBoth')));
    wrap.append(h('div', { class: 'muted' }, t('u.decks', { o: game.decks.obj.length, e: game.decks.eq.length, d: game.drops.length })));
  }

  function addLog(line) {
    const log = $('#log');
    const cls = line.text.startsWith('=====') ? 'round' : line.text.startsWith('—') ? 'turnl' : '';
    log.append(h('div', { class: cls }, line.text));
    log.scrollTop = log.scrollHeight;
  }

  // ---------------- nueva partida ----------------
  async function newGame() {
    if (game && game.winner == null && !confirm(t('u.abandon'))) return;
    if (game) { game.onChange = null; game.onLog = null; game.controllers = [DeadCtl, DeadCtl]; }
    game = null; mode = null;
    $('#log').innerHTML = '';
    const mapIdx = await ask({ title: t('u.chooseMap'), options: MAPS.map((m, i) => ({ label: I.mapName(m), value: i, desc: t('u.dropCells', { n: m.rows.join('').split('D').length - 1 }) })) });
    const gm = await ask({ title: t('u.mode'), options: [
      { label: t('u.m1v1'), value: '1v1', desc: t('u.m1v1D') },
      { label: t('u.m2v2'), value: '2v2', desc: t('u.m2v2D') },
    ] });
    const vs = await ask({ title: t('u.whoPlays'), options: gm === '1v1' ? [
      { label: t('u.hh'), value: 'hh', desc: t('u.hhD') },
      { label: t('u.hb'), value: 'hb', desc: t('u.hbD') },
      { label: t('u.bb'), value: 'bb', desc: t('u.bbD') },
    ] : [
      { label: t('u.h4'), value: 'hhhh', desc: t('u.h4D') },
      { label: t('u.hhbb'), value: 'hbhb', desc: t('u.hhbbD') },
      { label: t('u.hbbb'), value: 'hbbb', desc: t('u.hbbbD') },
      { label: t('u.b4'), value: 'bbbb', desc: t('u.b4D') },
    ] });
    let speed = 450;
    if (vs.includes('b')) speed = await ask({ title: t('u.speed'), options: [{ label: t('u.slow'), value: 900 }, { label: t('u.normal'), value: 450 }, { label: t('u.fast'), value: 120 }] });
    let ctl, names;
    if (gm === '1v1') {
      ctl = { hh: [Human, Human], hb: [Human, new window.MCBot({ delay: speed })], bb: [new window.MCBot({ delay: speed }), new window.MCBot({ delay: speed })] }[vs];
      names = { hh: [t('u.pA'), t('u.pB')], hb: [t('u.you'), t('u.botVs')], bb: [t('u.botA'), t('u.botB')] }[vs];
    } else {
      // jugadores 0..3 = A1, B1, A2, B2; cada letra de `vs` dice si es humano (h) o bot (b)
      const tags = ['A1', 'B1', 'A2', 'B2'];
      const humans = vs.split('').filter(c => c === 'h').length;
      ctl = vs.split('').map(c => (c === 'h' ? Human : new window.MCBot({ delay: speed })));
      names = vs.split('').map((c, i) => (c === 'b' ? t('u.botN', { x: tags[i] }) : humans === 1 ? t('u.youN', { x: tags[i] }) : t('u.player', { x: tags[i] })));
    }
    const g = new Game({ config: CFG, map: MAPS[mapIdx], controllers: ctl, names, mode: gm });
    game = g;
    g.onChange = render;
    g.onLog = addLog;
    render();
    await g.run();
    if (game === g) render();
  }
  // Controlador vacío para partidas abandonadas (nunca resuelve)
  const DeadCtl = { decide: () => new Promise(() => {}), playTurn: () => new Promise(() => {}) };

  // Para depurar desde la consola del navegador: MC_UI.game
  window.MC_UI = { get game() { return game; }, render: () => render() };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mode) { mode = null; render(); } });
  $('#btnNew').onclick = newGame;
  newGame();
})();
