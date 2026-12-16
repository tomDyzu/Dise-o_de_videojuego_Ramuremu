// ============================================================
//  MODERN COLISEUM — SIMULACIÓN POR LOTES (bot contra bot)
//  Los textos salen de i18n.js (t('clave')).
// ============================================================
(function () {
  'use strict';
  const CFG = window.MC_CONFIG, MAPS = window.MC_MAPS, { Game } = window.MC, Bot = window.MCBot;
  const I = window.MC_I18N, t = I.t;
  const $ = s => document.querySelector(s);
  I.applyStatic();
  const CHARS = Object.keys(CFG.CHARACTERS);
  const cname = k => I.charName(k);
  const WNAME = k => k === 'granada' ? t('c.granada') : k === 'bendicion' ? t('s.bendicion') : I.weaponName(k);
  const pct = (a, b) => b ? (100 * a / b) : 0;
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);

  // ---------- formulario ----------
  $('#map').append(new Option(t('s.allMaps'), 'all'));
  MAPS.forEach((m, i) => $('#map').append(new Option(I.mapName(m), i)));
  function charSelect(def) {
    const s = document.createElement('select');
    CHARS.forEach(k => s.append(new Option(cname(k), k)));
    s.value = def;
    return s;
  }
  // Equipos fijos: 3 personajes por jugador en 1v1; 4 por equipo en 2v2 (2 primeros = A1/B1, 2 últimos = A2/B2)
  const DEF = { A: ['captain', 'rino', 'mauvesmog', 'baraquiel'], B: ['powder', 'lowtea', 'nocturne', 'showmaker'] };
  function buildTeams() {
    const duo = $('#mode').value === '2v2', n = duo ? 4 : 3;
    for (const T of ['A', 'B']) {
      const box = $('#team' + T), prev = [...box.querySelectorAll('select')].map(s => s.value);
      box.innerHTML = '';
      for (let i = 0; i < n; i++) box.append(charSelect(prev[i] || DEF[T][i]));
    }
    $('#teamALabel').textContent = t(duo ? 'u.teamA' : 'u.pA');
    $('#teamBLabel').textContent = t(duo ? 'u.teamB' : 'u.pB');
    $('#fixed2v2Note').classList.toggle('hidden', !duo);
  }
  buildTeams();
  $('#mode').onchange = buildTeams;
  $('#draft').onchange = () => $('#fixedTeams').classList.toggle('hidden', $('#draft').value !== 'fixed');

  let stopFlag = false, lastText = '';
  $('#stop').onclick = () => { stopFlag = true; };
  $('#copy').onclick = () => { navigator.clipboard.writeText(lastText); $('#status').textContent = t('s.copied'); };

  // ---------- simulación ----------
  $('#run').onclick = async () => {
    const n = Math.max(1, +$('#nGames').value | 0), seed0 = +$('#seed').value | 0, mapSel = $('#map').value;
    const mode = $('#mode').value, duo = mode === '2v2';
    let rosters = null;
    if ($('#draft').value === 'fixed') {
      const a = [...$('#teamA').querySelectorAll('select')].map(s => s.value);
      const b = [...$('#teamB').querySelectorAll('select')].map(s => s.value);
      if (new Set([...a, ...b]).size !== a.length + b.length) { alert(t('s.unique')); return; }
      rosters = [a, b];
    }
    $('#run').disabled = true; $('#stop').disabled = false; $('#copy').disabled = true;
    stopFlag = false;
    const A = newAgg();
    A.duo = duo;
    const t0 = performance.now();
    for (let i = 0; i < n && !stopFlag; i++) {
      const map = mapSel === 'all' ? MAPS[i % MAPS.length] : MAPS[+mapSel];
      // 2v2: jugadores A1, B1, A2, B2; cada bot prefiere sus 2 personajes del equipo fijo
      const R = (T, s) => rosters && (duo ? rosters[T].slice(s * 2, s * 2 + 2) : rosters[T]);
      const bots = duo
        ? [R(0, 0), R(1, 0), R(0, 1), R(1, 1)].map(r => new Bot({ roster: r }))
        : [new Bot({ roster: R(0) }), new Bot({ roster: R(1) })];
      const g = new Game({ config: CFG, map, controllers: bots, seed: seed0 * 100003 + i, mode });
      g.quiet = true;
      try { await g.run(); addGame(A, g); }
      catch (e) { A.errors.push(t('s.gameErr', { i: i + 1, m: e.message })); console.error(e); }
      if (i % 10 === 9 || i === n - 1) {
        $('#bar').style.width = pct(i + 1, n) + '%';
        $('#status').textContent = t('s.running', { i: i + 1, n });
        await new Promise(r => setTimeout(r, 0));
      }
    }
    const secs = (performance.now() - t0) / 1000;
    $('#status').textContent = t('s.done', { n: A.games, s: f1(secs), stopped: stopFlag ? t('s.stopped') : '' });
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
    if (w < 0) A.draws++; else { A.wins[w]++; if (w === g.firstTeam) A.firstWins++; }
    const m = A.byMap[g.map.name] || (A.byMap[g.map.name] = { games: 0, draws: 0, rounds: 0, firstWins: 0 });
    m.games++; m.rounds += g.round; if (w < 0) m.draws++; else if (w === g.firstTeam) m.firstWins++;
    g.players.forEach(p => {
      for (const k of p.roster) {
        const c = A.byChar[k], s = g.stats.byChar[k] || {};
        c.games++;
        if (w === p.team) c.wins++; else if (w < 0) c.draws++;
        c.dmg += s.dmg || 0; c.kills += s.kills || 0; c.deaths += s.deaths || 0; c.turns += s.turns || 0; c.dmgTaken += s.dmgTaken || 0;
      }
    });
    for (const a of g.teams[0].roster) for (const b of g.teams[1].roster) {
      A.matrix[a][b].g++; A.matrix[b][a].g++;
      if (w === 0) A.matrix[a][b].w++; else if (w === 1) A.matrix[b][a].w++;
    }
    for (const [k, s] of Object.entries(g.stats.byWeapon)) {
      const tw = A.byWeapon[k] || (A.byWeapon[k] = { uses: 0, shots: 0, hits: 0, dmg: 0, kills: 0 });
      for (const f of Object.keys(tw)) tw[f] += s[f] || 0;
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
    R.append(el(`<div class="panel"><h3>${t('s.summary')}</h3><div class="kpis">
      <div class="kpi"><b>${A.games}</b><span>${t('s.kGames')}</span></div>
      <div class="kpi"><b>${f1(pct(A.wins[0], G))}%</b><span>${t(A.duo ? 's.kWinTA' : 's.kWinA')}${fixed ? ' (' + rosters[0].map(cname).join(', ') + ')' : ''}</span></div>
      <div class="kpi"><b>${f1(pct(A.wins[1], G))}%</b><span>${t(A.duo ? 's.kWinTB' : 's.kWinB')}${fixed ? ' (' + rosters[1].map(cname).join(', ') + ')' : ''}</span></div>
      <div class="kpi"><b>${f1(pct(A.draws, G))}%</b><span>${t('s.kDraws', { n: CFG.MAX_ROUNDS })}</span></div>
      <div class="kpi"><b>${f1(pct(A.firstWins, decided))}%</b><span>${t('s.kFirst')}</span></div>
      <div class="kpi"><b>${f1(A.rounds / G)}</b><span>${t('s.kRounds')}</span></div>
    </div>${A.errors.length ? `<p class="lo">${t('s.errors', { n: A.errors.length, list: A.errors.slice(0, 3).join(' · ') })}</p>` : ''}</div>`));
    txt.push(`${t('u.mode')}\t${A.duo ? '2v2' : '1v1'}`, `${t('s.kGames')}\t${A.games}`, `${t(A.duo ? 's.kWinTA' : 's.kWinA')} %\t${f1(pct(A.wins[0], G))}`, `${t(A.duo ? 's.kWinTB' : 's.kWinB')} %\t${f1(pct(A.wins[1], G))}`,
      `${t('s.kDraws', { n: CFG.MAX_ROUNDS })} %\t${f1(pct(A.draws, G))}`, `${t('s.kFirst')} %\t${f1(pct(A.firstWins, decided))}`, `${t('s.kRounds')}\t${f1(A.rounds / G)}`, '');

    // personajes
    const chars = CHARS.filter(k => A.byChar[k].games).sort((a, b) => pct(A.byChar[b].wins, A.byChar[b].games) - pct(A.byChar[a].wins, A.byChar[a].games));
    const chHead = ['s.hChar', 's.hGames', 's.hWin', 's.hDraw', 's.hDmg', 's.hTaken', 's.hKills', 's.hDeaths', 's.hTurns'].map(k => t(k));
    const chRows = chars.map(k => {
      const c = A.byChar[k], g = c.games;
      return [cname(k), g, mark(pct(c.wins, g), 42, 58), f1(pct(c.draws, g)) + '%', f1(c.dmg / g), f1(c.dmgTaken / g), (c.kills / g).toFixed(2), (c.deaths / g).toFixed(2), f1(c.turns / g)];
    });
    R.append(el(`<div class="panel"><h3>${t('s.chars')}</h3>${table(chHead, chRows)}
      <p class="muted">${t('s.charNote', { e: f1(50 - pct(A.draws, G) / 2) })}</p></div>`));
    txt.push(chHead.join('\t'), ...chars.map(k => { const c = A.byChar[k], g = c.games; return [cname(k), g, f1(pct(c.wins, g)), f1(pct(c.draws, g)), f1(c.dmg / g), f1(c.dmgTaken / g), (c.kills / g).toFixed(2), (c.deaths / g).toFixed(2), f1(c.turns / g)].join('\t'); }), '');

    // armas
    const ws = Object.keys(A.byWeapon).sort((a, b) => A.byWeapon[b].dmg - A.byWeapon[a].dmg);
    const wHead = ['s.wName', 's.wUses', 's.wShots', 's.wAcc', 's.wDmg', 's.wPer', 's.wKills'].map(k => t(k));
    const wRows = ws.map(k => { const w = A.byWeapon[k]; return [WNAME(k), w.uses, w.shots, w.shots ? f1(pct(w.hits, w.shots)) + '%' : '—', w.dmg, w.uses ? f1(w.dmg / w.uses) : '—', w.kills]; });
    R.append(el(`<div class="panel"><h3>${t('s.weapons')}</h3>${table(wHead, wRows)}<p class="muted">${t('s.wNote')}</p></div>`));
    txt.push(wHead.join('\t'), ...wRows.map(r => r.join('\t')), '');

    // mapas
    const mHead = ['s.mName', 's.hGames', 's.mRounds', 's.mDraws', 's.mFirst'].map(k => t(k));
    const mRows = Object.entries(A.byMap).map(([n, m]) => [n, m.games, f1(m.rounds / m.games), f1(pct(m.draws, m.games)) + '%', f1(pct(m.firstWins, m.games - m.draws)) + '%']);
    R.append(el(`<div class="panel"><h3>${t('s.maps')}</h3>${table(mHead, mRows)}</div>`));
    txt.push(mHead.join('\t'), ...mRows.map(r => r.join('\t')), '');

    // matriz
    if (!fixed) {
      const head = [t('s.rowVsCol'), ...CHARS.map(cname)];
      const rows = CHARS.map(a => [cname(a), ...CHARS.map(b => {
        if (a === b) return '—';
        const m = A.matrix[a][b];
        if (m.g < 5) return `<span class="muted">${m.g ? f1(pct(m.w, m.g)) : '·'}</span>`;
        return mark(pct(m.w, m.g), 40, 60);
      })]);
      R.append(el(`<div class="panel"><h3>${t('s.matrix')}</h3>${table(head, rows).replace('class="t"', 'class="t matrix"')}
        <p class="muted">${t('s.matrixNote')}</p></div>`));
      txt.push(head.join('\t'), ...CHARS.map(a => [cname(a), ...CHARS.map(b => a === b ? '' : f1(pct(A.matrix[a][b].w, A.matrix[a][b].g)))].join('\t')));
    }
    lastText = txt.join('\n');
  }
})();
