// ============================================================
//  MODERN COLISEUM — INTERFAZ HOTSEAT
// ============================================================
(function () {
  'use strict';
  const CFG = window.MC_CONFIG, MAPS = window.MC_MAPS, { Game, CARD_INFO, coord, SIZE, COLS } = window.MC;
  const $ = s => document.querySelector(s);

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
        const ok = h('button', { class: 'primary' }, o.multi.okLabel || 'Aceptar');
        const upd = () => {
          const n = sel.size, { min = 0, max = Infinity } = o.multi;
          ok.disabled = n < min || n > max;
          info.textContent = min === max ? `Seleccionadas ${n} de ${min}` : `Seleccionadas ${n}`;
        };
        for (const it of o.multi.items) {
          const cb = h('input', { type: 'checkbox', checked: it.checked });
          cb.addEventListener('change', () => { cb.checked ? sel.add(it.value) : sel.delete(it.value); upd(); });
          body.append(h('label', { class: 'chk' }, cb, ' ', it.label));
        }
        body.append(info);
        ok.onclick = () => close([...sel]);
        btns.append(ok);
        if (o.multi.cancel) btns.append(h('button', { onclick: () => close(null) }, 'Cancelar'));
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
    return { label: `${c.name} — ${c.hp} HP${extra || ''}`, value: key, desc: h('div', {}, ...c.desc.map(d => h('div', {}, '• ' + d))) };
  }

  // ---------------- controlador humano ----------------
  const Human = {
    playTurn(g) { return new Promise(r => { g._turnResolve = r; render(); }); },
    async decide(g, pid, kind, data) {
      render();
      const P = g.players[pid].name;
      switch (kind) {
        case 'draftPick': {
          const node = h('div', { class: 'muted' }, ...g.players.map(p => h('div', {}, `${p.name}: ${p.roster.map(k => CFG.CHARACTERS[k].name).join(', ') || '—'}`)));
          return ask({ title: `${P}: elige un personaje`, node, options: data.available.map(k => charOption(k)) });
        }
        case 'goFirst':
          return ask({ title: `${P}: ¿quieres jugar primero?`, text: 'Elegiste personaje en segundo lugar, así que decides el orden de turno.', options: [{ label: 'Jugar primero', value: true }, { label: 'Jugar segundo', value: false }] });
        case 'firstChar':
          await ask({ title: `Turno secreto de ${P}`, text: `Que el otro jugador no mire. ${P}, pulsa para elegir tu primer personaje.`, options: [{ label: 'Estoy listo', value: 1, primary: true }] });
          return ask({ title: `${P}: primer personaje (secreto)`, options: data.options.map(k => charOption(k)) });
        case 'nextChar':
          return ask({ title: `${P}: elige tu siguiente personaje`, options: data.options.map(k => charOption(k)) });
        case 'spawn': {
          const why = data.reason === 'Disfraz' ? 'Disfraz: ¿a qué spawn vuelves?' : `¿Dónde aparece ${CFG.CHARACTERS[data.char].name}?`;
          return ask({ title: `${P}: ${why}`, options: data.cells.map(c => ({ label: coord(c.x, c.y), value: c })) });
        }
        case 'draw': {
          const L = { obj2: '2 objetos', eq2: '2 equipamiento', mix: '1 objeto + 1 equipamiento', obj1: '1 objeto', eq1: '1 equipamiento' };
          const ch = g.activeChar(pid);
          return ask({ title: `${P} (${ch.name}): robo de la ronda`, text: `Mazo de objetos: ${g.decks.obj.length} · Mazo de equipamiento: ${g.decks.eq.length}`, options: data.options.map(o => ({ label: L[o], value: o })) });
        }
        case 'keepDice':
          return ask({
            title: `${P}: ¿qué dados sin usar guardas para la próxima ronda?`,
            text: 'Los que no guardes se vuelven a tirar.',
            multi: { items: data.dice.map(d => ({ label: `Dado ${d.i + 1}: ${d.v}`, value: d.i, checked: d.v >= 4 })), min: 0, max: 2 },
          });
        case 'discardDown': {
          const p = g.players[pid];
          return ask({
            title: `${P}: descarta ${data.n} carta(s)`, text: `Tu límite de mano es ${data.limit}.`,
            multi: { items: p.hand.map(c => ({ label: g.cardLabel(c), value: c.uid })), min: data.n, max: data.n },
          });
        }
        case 'revive': {
          const c = g.players[pid].chars[data.char];
          return ask({ title: `${P}: ${c.name} ha llegado a 0 HP`, text: `¿Usar un botiquín para revivir con ${CFG.REVIVE_HP} HP?`, options: [{ label: 'Sí, revivir', value: true, primary: true }, { label: 'No', value: false }] });
        }
        case 'pacto':
          return ask({ title: `${P}: 666 — tirada ${data.dice.join('+')} = ${data.sum}`, text: `Pacto de almas: ¿pagar ${data.need} HP (tienes ${data.hp}) para llegar a ${data.sum + data.need} y acertar?`, options: [{ label: `Pagar ${data.need} HP`, value: true, primary: true }, { label: 'No pagar (falla)', value: false }] });
        case 'dropCell':
          return ask({ title: `${P}: Visión — ¿dónde cae el drop?`, options: data.cells.map(c => ({ label: coord(c.x, c.y), value: c })) });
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
      else flash('Ahí no llega la granada: elige una casilla naranja (alcance 7×7 y línea de tiro), o pulsa Cancelar / Esc.');
      return;
    }
    if (reachCache && reachCache.has(x + ',' + y)) await doAct(game.moveTo(x, y));
  }

  async function useDominio() {
    const p = game.players[game.turn.pid], cost = CFG.CHARACTERS.showmaker.dominioCost;
    const uids = await ask({ title: `Dominio: elige ${cost} cartas para descartar`, multi: { items: p.hand.map(c => ({ label: game.cardLabel(c), value: c.uid })), min: cost, max: cost, cancel: true } });
    if (!uids) return;
    const kind = await ask({ title: 'Dominio: ¿qué objeto buscas?', options: Object.keys(CFG.DECK_OBJ).map(k => ({ label: game.cardLabel({ kind: k }) + ` (quedan ${game.decks.obj.filter(c => c.kind === k).length})`, value: k })) });
    await doAct(game.dominio(uids, kind));
  }
  async function useRecarga() {
    const p = game.players[game.turn.pid];
    const eq = p.hand.filter(c => CARD_INFO[c.kind].deck === 'eq');
    const uids = await ask({ title: 'Recarga: descarta equipamiento para robar objetos', multi: { items: eq.map(c => ({ label: game.cardLabel(c), value: c.uid })), min: 1, max: eq.length, cancel: true } });
    if (uids) await doAct(game.recarga(uids));
  }

  // ---------------- render ----------------
  function render() {
    if (!game) return;
    const t = game.turn, cur = game.cur();
    reachCache = (t && !t.ended && !game.busy) ? game.reachable() : null;
    // estado
    $('#status').textContent = game.winner != null
      ? (game.winner < 0 ? 'Empate' : `🏆 Gana ${game.players[game.winner].name}`)
      : (t && cur ? `Ronda ${game.round} · Turno de ${game.players[t.pid].name} (${cur.name}) · Drops en ${CFG.DROP_EVERY - ((game.round - 1) % CFG.DROP_EVERY) } ronda(s)` : `Ronda ${game.round || '—'} · ${game.map.name}`);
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

  function renderBoard() {
    const b = $('#board'); b.innerHTML = '';
    const t = game.turn, cur = game.cur();
    // alcance del arma
    const rangeSet = new Set();
    if (showRange && cur && cur.equip.weapon && t && !t.ended) {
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
          cell.append(h('div', { class: `token p${ch.owner}${isCur ? ' current' : ''}`, title: `${ch.name} (${game.players[ch.owner].name}) ${ch.hp}/${ch.maxHp} HP` },
            ch.name.slice(0, 3), h('span', { class: 'hp' }, ch.hp)));
        }
        b.append(cell);
      }
    }
  }

  function charBlock(ch, detailed) {
    const cc = CFG.CHARACTERS[ch.key];
    const eq = ['weapon', 'vest', 'backpack'].map(s => ch.equip[s] ? h('span', {}, game.cardLabel(ch.equip[s])) : null).filter(Boolean);
    return h('div', {},
      h('div', {}, h('b', {}, ch.name), ` — ${ch.hp}/${ch.maxHp} HP`, ch.gladiadorActive ? h('b', { style: 'color:#ff6' }, ' (Gladiador activo)') : null, ch.onBoard ? h('span', { class: 'muted' }, ` · ${coord(ch.x, ch.y)}`) : null),
      h('div', { class: 'hpbar' }, h('div', { style: `width:${100 * ch.hp / ch.maxHp}%` })),
      h('div', { class: 'equip' }, eq.length ? eq : h('span', { class: 'muted' }, 'Sin equipo')),
      detailed ? cc.desc.map(d => h('div', { class: 'abil' }, '• ' + d)) : null);
  }

  function handList(pid, interactive) {
    const p = game.players[pid], cur = game.activeChar(pid), box = h('div', {});
    const sorted = p.hand.slice().sort((a, b) => (CARD_INFO[a.kind].deck + a.kind).localeCompare(CARD_INFO[b.kind].deck + b.kind));
    for (const c of sorted) {
      const info = CARD_INFO[c.kind], btns = [];
      if (interactive) {
        if (info.cat === 'heal') btns.push(h('button', { onclick: () => doAct(game.heal(c.uid)) }, 'Curar'));
        if (['weapon', 'vest', 'backpack'].includes(info.cat)) {
          const can = game.canEquip(cur, c);
          btns.push(h('button', { disabled: !can.ok, title: can.ok ? '' : can.reason, onclick: () => doAct(game.equip(c.uid)) }, 'Equipar'));
        }
        if (info.cat === 'grenade') btns.push(h('button', { onclick: () => { mode = { type: 'grenade', uid: c.uid }; hover = null; render(); } }, 'Lanzar'));
        btns.push(h('button', { onclick: () => doAct(game.discard(c.uid)) }, 'Descartar'));
      }
      box.append(h('div', { class: 'card ' + info.deck }, h('span', { class: 'nm' }, game.cardLabel(c)), btns));
    }
    if (!p.hand.length) box.append(h('div', { class: 'muted' }, 'Mano vacía'));
    return box;
  }

  function renderTurnPanel() {
    const panel = $('#turnPanel'); panel.innerHTML = '';
    const t = game.turn, cur = game.cur();
    if (game.winner != null) {
      panel.append(h('div', { class: 'panel' }, h('h3', {}, game.winner < 0 ? 'Empate' : `🏆 ¡${game.players[game.winner].name} gana!`),
        h('div', { class: 'muted' }, `Rondas: ${game.round}`), h('button', { class: 'primary', onclick: newGame }, 'Nueva partida')));
      return;
    }
    if (!t || !cur) { panel.append(h('div', { class: 'panel muted' }, 'Preparando…')); return; }
    const p = game.players[t.pid], can = myTurn();
    const box = h('div', { class: 'panel' });
    box.append(h('h3', { class: 'p' + t.pid + 'c' }, `Turno de ${p.name}`));
    box.append(charBlock(cur, true));

    // dados / movimiento
    box.append(h('h4', {}, 'Movimiento'));
    const mi = game.moveInfo();
    const mod = game.moveMod(cur), modTxt = mod ? ` (${mod > 0 ? '+' : ''}${mod} arma)` : '';
    if (cur.key === 'rino') {
      if (!t.mode) box.append(h('div', { class: 'row' }, h('button', { disabled: !can, onclick: () => doAct(game.chooseMove('fixed')) }, `Moverse (${CFG.CHARACTERS.rino.fixedMove}${modTxt})`)));
    } else {
      const dice = h('div', { class: 'row' });
      p.dice.forEach((v, i) => dice.append(h('span', { class: 'die' + (p.keptFromLast[i] ? ' kept' : '') + (t.diceUsed[i] ? ' used' : ''), title: p.keptFromLast[i] ? 'Guardado de la ronda anterior' : '' }, v)));
      box.append(dice);
      if (!t.mode) {
        const M = CFG.MAX_STEPS, row = h('div', { class: 'row' });
        row.append(h('button', { disabled: !can, onclick: () => doAct(game.chooseMove('d0')) }, `Dado 1 → ${Math.min(M, p.dice[0])}`));
        row.append(h('button', { disabled: !can, onclick: () => doAct(game.chooseMove('d1')) }, `Dado 2 → ${Math.min(M, p.dice[1])}`));
        row.append(h('button', { disabled: !can, onclick: () => doAct(game.chooseMove('sum')) }, `Suma → ${Math.min(M, p.dice[0] + p.dice[1])}`));
        box.append(row);
        if (modTxt) box.append(h('div', { class: 'muted' }, 'Modificador' + modTxt + ' se suma al final.'));
        if (cur.key === 'lowtea' && !t.manoOculta) {
          const r = h('div', { class: 'row' });
          [0, 1].forEach(i => { if (p.keptFromLast[i]) r.append(h('button', { disabled: !can, onclick: () => doAct(game.manoOculta(i)) }, `Mano oculta: copiar dado ${i + 1} (${p.dice[i]})`)); });
          if (r.childNodes.length) box.append(r);
        }
      }
    }
    if (mi) box.append(h('div', {}, `Pasos: ${mi.left} de ${mi.total} restantes `, h('span', { class: 'muted' }, '(haz clic en una casilla verde)')));

    // acciones
    box.append(h('h4', {}, 'Acciones'));
    if (mode && mode.type === 'grenade') box.append(h('div', { class: 'banner' }, 'Elige la casilla de destino de la granada (naranja). ', h('button', { onclick: () => { mode = null; render(); } }, 'Cancelar')));
    const si = game.shootInfo(t.pid);
    const shootRow = h('div', { class: 'row' });
    if (si.ok) {
      const sel = h('select', {}, ...Array.from({ length: si.maxShots }, (_, i) => h('option', { value: i + 1, selected: i + 1 === si.maxShots }, `${i + 1} bala(s)`)));
      const w = si.weapon;
      const chance = cur.key === 'heartbeat' ? '666' : (!w.hitOn || (w.autoHitWithin && si.dist <= w.autoHitWithin)) ? '100%' : `acierta con ${w.hitOn.join(',')}`;
      shootRow.append(h('button', { class: 'danger', disabled: !can, onclick: () => doAct(game.shoot(+sel.value)) }, `Disparar ${w.name}`), sel, h('span', { class: 'muted' }, `a ${si.target.name} · ${chance}`));
    } else shootRow.append(h('button', { disabled: true }, 'Disparar'), h('span', { class: 'muted' }, si.reason));
    box.append(shootRow);
    const r2 = h('div', { class: 'row' });
    if (game.adjacentDrop(t.pid) >= 0) r2.append(h('button', { class: 'primary', disabled: !can, onclick: () => doAct(game.pickupDrop()) }, 'Recoger drop'));
    if (cur.key === 'showmaker') r2.append(h('button', { disabled: !can || t.dominio || p.hand.length < CFG.CHARACTERS.showmaker.dominioCost, onclick: useDominio }, 'Dominio'));
    if (cur.key === 'eagle') r2.append(h('button', { disabled: !can || t.recarga || !p.hand.some(c => CARD_INFO[c.kind].deck === 'eq'), onclick: useRecarga }, 'Recarga'));
    r2.append(h('button', { disabled: !can, onclick: () => doAct(game.pass()) }, 'Pasar turno'));
    box.append(r2);
    const rangeCb = h('input', { type: 'checkbox', checked: showRange });
    rangeCb.onchange = () => { showRange = rangeCb.checked; render(); };
    box.append(h('label', { class: 'muted' }, rangeCb, ' Mostrar alcance del arma (zona roja = puedes disparar ahí)'));

    // mano
    box.append(h('h4', {}, `Mano (${p.hand.length}/${game.handLimit(t.pid)})`));
    box.append(handList(t.pid, can));
    panel.append(box);
  }

  function renderPlayers() {
    const wrap = $('#players'); wrap.innerHTML = '';
    for (const p of game.players) {
      const box = h('div', { class: 'panel' });
      const act = game.activeChar(p.id);
      box.append(h('h3', { class: 'p' + p.id + 'c' }, `${p.name} · orden ${p.order}`));
      box.append(h('div', { class: 'roster' }, ...p.roster.map(k => {
        const c = p.chars[k];
        return h('span', { class: c.dead ? 'dead' : (p.active === k ? 'act' : '') }, `${c.name} ${c.dead ? '☠' : c.hp + '/' + c.maxHp}`);
      })));
      if (act) box.append(charBlock(act, false));
      const diceTxt = p.dice.map((v, i) => v + (p.kept[i] ? '*' : '')).join(' · ');
      box.append(h('div', { class: 'muted' }, `Mano: ${p.hand.length} cartas · Dados: ${diceTxt}`));
      if (showBoth && !(game.turn && game.turn.pid === p.id)) box.append(handList(p.id, false));
      wrap.append(box);
    }
    const cb = h('input', { type: 'checkbox', checked: showBoth });
    cb.onchange = () => { showBoth = cb.checked; render(); };
    wrap.append(h('label', { class: 'muted' }, cb, ' Mostrar también la mano del rival'));
    wrap.append(h('div', { class: 'muted' }, `Mazos — objetos: ${game.decks.obj.length} · equipamiento: ${game.decks.eq.length} · drops en mesa: ${game.drops.length}`));
  }

  function addLog(line) {
    const log = $('#log');
    const cls = line.text.startsWith('=====') ? 'round' : line.text.startsWith('—') ? 'turnl' : '';
    log.append(h('div', { class: cls }, line.text));
    log.scrollTop = log.scrollHeight;
  }

  // ---------------- nueva partida ----------------
  async function newGame() {
    if (game && game.winner == null && !confirm('¿Abandonar la partida actual?')) return;
    if (game) { game.onChange = null; game.onLog = null; game.controllers = [DeadCtl, DeadCtl]; }
    game = null; mode = null;
    $('#log').innerHTML = '';
    const mapIdx = await ask({ title: 'Elige un mapa', options: MAPS.map((m, i) => ({ label: m.name, value: i, desc: `${m.rows.join('').split('D').length - 1} casillas de drop` })) });
    const vs = await ask({ title: '¿Quién juega?', options: [
      { label: 'Humano vs Humano', value: 'hh', desc: 'Hotseat: dos personas en la misma pantalla.' },
      { label: 'Humano vs Bot', value: 'hb', desc: 'Tú eres el Jugador A; el bot es el Jugador B.' },
      { label: 'Bot vs Bot (ver)', value: 'bb', desc: 'Mira una partida entre bots, con pausas entre acciones.' },
    ] });
    let speed = 450;
    if (vs !== 'hh') speed = await ask({ title: 'Velocidad del bot', options: [{ label: 'Lenta', value: 900 }, { label: 'Normal', value: 450 }, { label: 'Rápida', value: 120 }] });
    const ctl = { hh: [Human, Human], hb: [Human, new window.MCBot({ delay: speed })], bb: [new window.MCBot({ delay: speed }), new window.MCBot({ delay: speed })] }[vs];
    const names = { hh: ['Jugador A', 'Jugador B'], hb: ['Tú (A)', 'Bot (B)'], bb: ['Bot A', 'Bot B'] }[vs];
    const g = new Game({ config: CFG, map: MAPS[mapIdx], controllers: ctl, names });
    game = g;
    g.onChange = render;
    g.onLog = addLog;
    render();
    await g.run();
    if (game === g) render();
  }
  // Controlador vacío para partidas abandonadas (nunca resuelve)
  const DeadCtl = { decide: () => new Promise(() => {}), playTurn: () => new Promise(() => {}) };

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mode) { mode = null; render(); } });
  $('#btnNew').onclick = newGame;
  newGame();
})();
