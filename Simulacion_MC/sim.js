// ============================================================
//  MODERN COLISEUM — SIMULACIÓN POR LOTES (bot contra bot)
// ============================================================
(function () {
  'use strict';
  const CFG = window.MC_CONFIG, MAPS = window.MC_MAPS, { Game } = window.MC, Bot = window.MCBot;
  const $ = s => document.querySelector(s);
  const CHARS = Object.keys(CFG.CHARACTERS);
  const cname = k => CFG.CHARACTERS[k].name;
  const WNAME = k => k === 'granada' ? 'Granada' : k === 'bendicion' ? 'Bendición (Baraquiel)' : CFG.WEAPONS[k].name;
  const pct = (a, b) => b ? (100 * a / b) : 0;
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);

  // ---------- formulario ----------
  $('#map').append(new Option('Todos (rotando)', 'all'));
  MAPS.forEach((m, i) => $('#map').append(new Option(m.name, i)));
  function charSelect(def) {
    const s = document.createElement('select');
    CHARS.forEach(k => s.append(new Option(cname(k), k)));
    s.value = def;
    return s;
  }
  ['captain', 'rino', 'eagle'].forEach(k => $('#teamA').append(charSelect(k)));
  ['powder', 'lowtea', 'nocturne'].forEach(k => $('#teamB').append(charSelect(k)));
  $('#draft').onchange = () => $('#fixedTeams').classList.toggle('hidden', $('#draft').value !== 'fixed');

  let stopFlag = false, lastText = '';
  $('#stop').onclick = () => { stopFlag = true; };
  $('#copy').onclick = () => { navigator.clipboard.writeText(lastText); $('#status').textContent = 'Resultados copiados (se pegan bien en Excel / Sheets).'; };

  // ---------- simulación ----------
  $('#run').onclick = async () => {
    const n = Math.max(1, +$('#nGames').value | 0), seed0 = +$('#seed').value | 0, mapSel = $('#map').value;
    let rosters = null;
    if ($('#draft').value === 'fixed') {
      const a = [...$('#teamA').querySelectorAll('select')].map(s => s.value);
      const b = [...$('#teamB').querySelectorAll('select')].map(s => s.value);
      if (new Set([...a, ...b]).size !== 6) { alert('Cada personaje solo puede aparecer una vez entre los dos equipos.'); return; }
      rosters = [a, b];
    }
    $('#run').disabled = true; $('#stop').disabled = false; $('#copy').disabled = true;
    stopFlag = false;
    const A = newAgg();
    const t0 = performance.now();
    for (let i = 0; i < n && !stopFlag; i++) {
      const map = mapSel === 'all' ? MAPS[i % MAPS.length] : MAPS[+mapSel];
      const bots = [new Bot({ roster: rosters && rosters[0] }), new Bot({ roster: rosters && rosters[1] })];
      const g = new Game({ config: CFG, map, controllers: bots, seed: seed0 * 100003 + i });
      g.quiet = true;
      try { await g.run(); addGame(A, g); }
      catch (e) { A.errors.push(`Partida ${i + 1}: ${e.message}`); console.error(e); }
      if (i % 10 === 9 || i === n - 1) {
        $('#bar').style.width = pct(i + 1, n) + '%';
        $('#status').textContent = `Simulando… ${i + 1}/${n}`;
        await new Promise(r => setTimeout(r, 0));
      }
    }
    const secs = (performance.now() - t0) / 1000;
    $('#status').textContent = `${A.games} partidas en ${f1(secs)} s${stopFlag ? ' (parado)' : ''}.`;
    render(A, !!rosters, rosters);
    $('#run').disabled = false; $('#stop').disabled = true; $('#copy').disabled = false;
  };

  function newAgg() {
    const byChar = {}, matrix = {};
    for (const k of CHARS) {
      byChar[k] = { games: 0, wins: 0, draws: 0, dmg: 0, kills: 0, deaths: 0, turns: 0, dmgTaken: 0 };
      matrix[k] = {}; for (const j of CHARS) matrix[k][j] = { g: 0, w: 0 };
    }
    return { games: 0, wins: [0, 0], draws: 0, firstWins: 0, rounds: 0, byChar, byWeapon: {}, byMap: {}, matrix, errors: [], dmg: 0 };
  }
  function addGame(A, g) {
    const w = g.winner;
    A.games++; A.rounds += g.round;
    if (w < 0) A.draws++; else { A.wins[w]++; if (w === g.firstPid) A.firstWins++; }
    const m = A.byMap[g.map.name] || (A.byMap[g.map.name] = { games: 0, draws: 0, rounds: 0, firstWins: 0 });
    m.games++; m.rounds += g.round; if (w < 0) m.draws++; else if (w === g.firstPid) m.firstWins++;
    g.players.forEach(p => {
      for (const k of p.roster) {
        const c = A.byChar[k], s = g.stats.byChar[k] || {};
        c.games++;
        if (w === p.id) c.wins++; else if (w < 0) c.draws++;
        c.dmg += s.dmg || 0; c.kills += s.kills || 0; c.deaths += s.deaths || 0; c.turns += s.turns || 0; c.dmgTaken += s.dmgTaken || 0;
      }
    });
    for (const a of g.players[0].roster) for (const b of g.players[1].roster) {
      A.matrix[a][b].g++; A.matrix[b][a].g++;
      if (w === 0) A.matrix[a][b].w++; else if (w === 1) A.matrix[b][a].w++;
    }
    for (const [k, s] of Object.entries(g.stats.byWeapon)) {
      const t = A.byWeapon[k] || (A.byWeapon[k] = { uses: 0, shots: 0, hits: 0, dmg: 0, kills: 0 });
      for (const f of Object.keys(t)) t[f] += s[f] || 0;
    }
  }

  // ---------- resultados ----------
  function el(html) { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function table(head, rows) {
    return `<table class="t"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  const mark = (v, lo, hi) => v >= hi ? `<span class="hi">${f1(v)}%</span>` : v <= lo ? `<span class="lo">${f1(v)}%</span>` : `${f1(v)}%`;

  function render(A, fixed, rosters) {
    const R = $('#results'); R.innerHTML = '';
    const G = A.games || 1, decided = A.games - A.draws;
    const txt = [];
    R.append(el(`<div class="panel"><h3>Resumen</h3><div class="kpis">
      <div class="kpi"><b>${A.games}</b><span>partidas</span></div>
      <div class="kpi"><b>${f1(pct(A.wins[0], G))}%</b><span>gana Jugador A${fixed ? ' (' + rosters[0].map(cname).join(', ') + ')' : ''}</span></div>
      <div class="kpi"><b>${f1(pct(A.wins[1], G))}%</b><span>gana Jugador B${fixed ? ' (' + rosters[1].map(cname).join(', ') + ')' : ''}</span></div>
      <div class="kpi"><b>${f1(pct(A.draws, G))}%</b><span>empates (${CFG.MAX_ROUNDS} rondas)</span></div>
      <div class="kpi"><b>${f1(pct(A.firstWins, decided))}%</b><span>gana quien juega primero</span></div>
      <div class="kpi"><b>${f1(A.rounds / G)}</b><span>rondas por partida</span></div>
    </div>${A.errors.length ? `<p class="lo">${A.errors.length} partida(s) con error: ${A.errors.slice(0, 3).join(' · ')}</p>` : ''}</div>`));
    txt.push(`Partidas\t${A.games}`, `Gana A %\t${f1(pct(A.wins[0], G))}`, `Gana B %\t${f1(pct(A.wins[1], G))}`, `Empates %\t${f1(pct(A.draws, G))}`, `Gana el primero %\t${f1(pct(A.firstWins, decided))}`, `Rondas medias\t${f1(A.rounds / G)}`, '');

    // personajes
    const chars = CHARS.filter(k => A.byChar[k].games).sort((a, b) => pct(A.byChar[b].wins, A.byChar[b].games) - pct(A.byChar[a].wins, A.byChar[a].games));
    const chHead = ['Personaje', 'Partidas', '% victorias', '% empates', 'Daño hecho / partida', 'Daño recibido / partida', 'Bajas / partida', 'Muertes / partida', 'Turnos en juego / partida'];
    const chRows = chars.map(k => {
      const c = A.byChar[k], g = c.games;
      return [cname(k), g, mark(pct(c.wins, g), 42, 58), f1(pct(c.draws, g)) + '%', f1(c.dmg / g), f1(c.dmgTaken / g), (c.kills / g).toFixed(2), (c.deaths / g).toFixed(2), f1(c.turns / g)];
    });
    R.append(el(`<div class="panel"><h3>Personajes</h3>${table(chHead, chRows)}
      <p class="muted">% victorias = partidas que ganó el equipo que lo llevaba. Con selección aleatoria lo esperable es ~${f1(50 - pct(A.draws, G) / 2)}%; en verde ≥ 58%, en rojo ≤ 42%.</p></div>`));
    txt.push(chHead.join('\t'), ...chars.map(k => { const c = A.byChar[k], g = c.games; return [cname(k), g, f1(pct(c.wins, g)), f1(pct(c.draws, g)), f1(c.dmg / g), f1(c.dmgTaken / g), (c.kills / g).toFixed(2), (c.deaths / g).toFixed(2), f1(c.turns / g)].join('\t'); }), '');

    // armas
    const ws = Object.keys(A.byWeapon).sort((a, b) => A.byWeapon[b].dmg - A.byWeapon[a].dmg);
    const wHead = ['Arma', 'Usos (ataques)', 'Balas', '% acierto', 'Daño total', 'Daño / ataque', 'Bajas'];
    const wRows = ws.map(k => { const w = A.byWeapon[k]; return [WNAME(k), w.uses, w.shots, w.shots ? f1(pct(w.hits, w.shots)) + '%' : '—', w.dmg, w.uses ? f1(w.dmg / w.uses) : '—', w.kills]; });
    R.append(el(`<div class="panel"><h3>Armas</h3>${table(wHead, wRows)}<p class="muted">Daño final, después de chalecos y habilidades. "Daño / ataque" = daño medio cada vez que se usa.</p></div>`));
    txt.push(wHead.join('\t'), ...wRows.map(r => r.join('\t')), '');

    // mapas
    const mHead = ['Mapa', 'Partidas', 'Rondas medias', '% empates', '% gana quien empieza'];
    const mRows = Object.entries(A.byMap).map(([n, m]) => [n, m.games, f1(m.rounds / m.games), f1(pct(m.draws, m.games)) + '%', f1(pct(m.firstWins, m.games - m.draws)) + '%']);
    R.append(el(`<div class="panel"><h3>Mapas</h3>${table(mHead, mRows)}</div>`));
    txt.push(mHead.join('\t'), ...mRows.map(r => r.join('\t')), '');

    // matriz
    if (!fixed) {
      const head = ['Fila vs columna', ...CHARS.map(cname)];
      const rows = CHARS.map(a => [cname(a), ...CHARS.map(b => {
        if (a === b) return '—';
        const m = A.matrix[a][b];
        if (m.g < 5) return `<span class="muted">${m.g ? f1(pct(m.w, m.g)) : '·'}</span>`;
        return mark(pct(m.w, m.g), 40, 60);
      })]);
      R.append(el(`<div class="panel"><h3>Enfrentamientos</h3>${table(head, rows).replace('class="t"', 'class="t matrix"')}
        <p class="muted">% de partidas que gana el equipo con el personaje de la fila cuando el rival lleva el de la columna. En gris: menos de 5 partidas.</p></div>`));
      txt.push(['Fila vs columna', ...CHARS.map(cname)].join('\t'), ...CHARS.map(a => [cname(a), ...CHARS.map(b => a === b ? '' : f1(pct(A.matrix[a][b].w, A.matrix[a][b].g)))].join('\t')));
    }
    lastText = txt.join('\n');
  }
})();
