// NBA: games, lines, player props, same-game parlays, live betting, cash out and auto settlement.
// Self-contained: bets live in state.bets with market 'nba' and share the same bankroll and ledger.
(function () {
  const SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
  const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';
  const ATHLETES = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?limit=600&sort=offensive.avgPoints%3Adesc';

  const HOUSE = 0.93;          // payout factor on fair odds
  const SGP_FACTOR = 0.85;     // discount for each extra leg from the same game
  const HOME_ADV = 2.5;
  const MARGIN_SD = 12;
  const TOTAL_SD = 18;

  const games = {};            // eventId -> game
  const summaries = {};        // eventId -> { at, data }
  let ratings = {};            // teamId -> { pf, pa }
  let athletes = null;         // [{ id, name, teamId, gp, min, pts, reb, ast, threes, stl, blk, dd }]
  const FORM_WEIGHT = 0.35;     // share of the last 5 games in team and player numbers
  const teamForm = {};          // teamId -> { at, pf, pa }
  const playerForm = {};        // athleteId -> { at, pts, reb, ast, threes, stl, blk }
  const view = { gameId: null, tab: 'game', team: 'away', legs: [], stake: 50, loading: false, error: '', busy: false };

  // ---------- math ----------
  function phi(z) {
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  // P(X > line) for a normal variable
  function over(line, mean, sd) { return sd <= 0 ? (mean > line ? 1 : 0) : 1 - phi((line - mean) / sd); }
  // Null = not offered (too certain or too unlikely to price fairly)
  function price(p) {
    if (!(p >= 0.035 && p <= 0.9)) return null;
    return Math.round((HOUSE / p) * 100) / 100;
  }
  const halfLine = (x) => Math.floor(x) + 0.5;
  const signed = (x) => (x > 0 ? '+' : '') + x;

  // ---------- data ----------
  async function getJson(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  function espnDate(offsetDays) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(d).replace(/-/g, '');
  }

  const scoreOf = (c) => Number(c && c.score) || 0;
  const periodsOf = (c) => ((c && c.linescores) || []).map(l => Number(l.value ?? l.displayValue) || 0);

  function parseGame(id, date, comp) {
    const home = comp.competitors.find(c => c.homeAway === 'home');
    const away = comp.competitors.find(c => c.homeAway === 'away');
    const st = comp.status || {};
    const type = st.type || {};
    const team = (c) => ({
      id: String(c.id || c.team.id),
      name: c.team.displayName,
      short: c.team.shortDisplayName || c.team.abbreviation || c.team.displayName,
      logo: c.team.logo || (c.team.logos && c.team.logos[0] && c.team.logos[0].href) || '',
      score: scoreOf(c),
      periods: periodsOf(c)
    });
    let status = type.state === 'in' ? 'live' : type.completed ? 'final' : type.state === 'pre' ? 'pre' : 'off';
    if (/POSTPONED|CANCELED|FORFEIT/.test(type.name || '')) status = 'off';
    return {
      id, date, status,
      detail: type.shortDetail || '',
      period: Number(st.period) || 0,
      clock: Number(st.clock) || 0,
      home: team(home),
      away: team(away)
    };
  }

  async function loadGames() {
    const days = [-1, 0, 1, 2].map(espnDate);
    const results = await Promise.allSettled(days.map(d => getJson(`${SITE}/scoreboard?dates=${d}`)));
    let ok = false;
    results.forEach(r => {
      if (r.status !== 'fulfilled') return;
      ok = true;
      (r.value.events || []).forEach(ev => {
        try { games[ev.id] = parseGame(ev.id, ev.date, ev.competitions[0]); } catch (e) {}
      });
    });
    view.error = ok ? '' : 'לא הצלחנו לטעון את משחקי ה-NBA. נסה לרענן.';
  }

  async function loadRatings() {
    const data = await getJson(STANDINGS);
    const map = {};
    (data.children || []).forEach(conf => ((conf.standings || {}).entries || []).forEach(e => {
      const stat = (n) => Number((e.stats.find(s => s.name === n) || {}).value);
      const pf = stat('avgPointsFor'), pa = stat('avgPointsAgainst');
      if (pf > 0 && pa > 0) map[String(e.team.id)] = { pf, pa };
    }));
    ratings = map;
  }

  async function loadAthletes() {
    if (athletes) return;
    const data = await getJson(ATHLETES);
    const index = {};
    (data.categories || []).forEach(c => { index[c.name] = c.names; });
    athletes = (data.athletes || []).map(row => {
      const val = (cat, name) => {
        const c = row.categories.find(x => x.name === cat);
        const i = (index[cat] || []).indexOf(name);
        return c && i >= 0 ? Number(c.values[i]) || 0 : 0;
      };
      return {
        id: String(row.athlete.id),
        name: row.athlete.displayName,
        teamId: String(row.athlete.teamId || ''),
        gp: val('general', 'gamesPlayed'),
        min: val('general', 'avgMinutes'),
        reb: val('general', 'avgRebounds'),
        dd: val('general', 'doubleDouble'),
        pts: val('offensive', 'avgPoints'),
        ast: val('offensive', 'avgAssists'),
        threes: val('offensive', 'avgThreePointFieldGoalsMade'),
        stl: val('defensive', 'avgSteals'),
        blk: val('defensive', 'avgBlocks')
      };
    });
  }

  async function loadSummary(id, maxAgeMs) {
    const hit = summaries[id];
    if (hit && Date.now() - hit.at < maxAgeMs) return hit.data;
    const data = await getJson(`${SITE}/summary?event=${encodeURIComponent(id)}`);
    summaries[id] = { at: Date.now(), data };
    const comp = data.header && data.header.competitions && data.header.competitions[0];
    if (comp) {
      const old = games[id];
      try {
        const fresh = parseGame(id, comp.date || (old && old.date), comp);
        // The scoreboard is the authority on live state. A summary may lag behind it,
        // so it only fills in unknown games or closes a finished one.
        if (!old) games[id] = fresh;
        else if (fresh.status === 'final' || fresh.status === 'off') {
          ['home', 'away'].forEach(s => { fresh[s].logo = old[s].logo || fresh[s].logo; fresh[s].short = old[s].short; });
          games[id] = fresh;
        }
      } catch (e) {}
    }
    return data;
  }

  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const stale = (hit) => !hit || Date.now() - hit.at > 3600000;

  async function loadTeamForm(teamId) {
    if (!stale(teamForm[teamId])) return;
    try {
      const data = await getJson(`${SITE}/teams/${teamId}/schedule`);
      const last = (data.events || []).filter(e => e.competitions[0].status.type.completed).slice(-5);
      if (!last.length) return;
      const points = (c) => Number(c.score && (c.score.value ?? c.score)) || 0;
      const pf = [], pa = [];
      last.forEach(e => e.competitions[0].competitors.forEach(c => (String(c.team.id) === teamId ? pf : pa).push(points(c))));
      if (pf.length && pa.length) teamForm[teamId] = { at: Date.now(), pf: mean(pf), pa: mean(pa) };
    } catch (e) {}
  }

  async function loadPlayerForm(id) {
    if (!stale(playerForm[id])) return;
    try {
      const data = await getJson(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${id}/gamelog`);
      const rows = [];
      (data.seasonTypes || []).forEach(s => (s.categories || []).forEach(c => (c.events || []).forEach(e => rows.push(e))));
      rows.sort((a, b) => new Date((data.events[b.eventId] || {}).gameDate || 0) - new Date((data.events[a.eventId] || {}).gameDate || 0));
      const last = rows.slice(0, 5);
      if (!last.length) return;
      const avg = (name) => {
        const i = data.names.findIndex(n => n === name || n.startsWith(name + '-'));
        return i < 0 ? null : mean(last.map(r => parseFloat(r.stats[i]) || 0));
      };
      playerForm[id] = { at: Date.now(), pts: avg('points'), reb: avg('totalRebounds'), ast: avg('assists'), threes: avg('threePointFieldGoalsMade'), stl: avg('steals'), blk: avg('blocks') };
    } catch (e) {}
  }

  const blend = (season, recent) => recent === null || recent === undefined ? season : season * (1 - FORM_WEIGHT) + recent * FORM_WEIGHT;
  function rating(teamId) {
    const r = ratings[teamId] || { pf: 115, pa: 115 };
    const f = teamForm[teamId];
    return f ? { pf: blend(r.pf, f.pf), pa: blend(r.pa, f.pa) } : r;
  }

  const rosterOf = (teamId, out) => (athletes || []).filter(a => a.teamId === teamId && a.gp >= 3 && !(out && out.has(a.id))).sort((a, b) => b.min - a.min).slice(0, 10);

  // Everything needed to price one game
  async function loadForm(g) {
    await Promise.allSettled([loadTeamForm(g.home.id), loadTeamForm(g.away.id), ...[...rosterOf(g.home.id), ...rosterOf(g.away.id)].map(p => loadPlayerForm(p.id))]);
  }

  // Player box score line for one athlete, or null if they are not listed
  function boxLine(data, athleteId) {
    for (const t of ((data && data.boxscore && data.boxscore.players) || [])) {
      const block = t.statistics && t.statistics[0];
      if (!block) continue;
      const a = (block.athletes || []).find(x => x.athlete && String(x.athlete.id) === athleteId);
      if (!a) continue;
      if (a.didNotPlay || !a.stats || !a.stats.length) return { dnp: true };
      const get = (key) => {
        const i = block.keys.findIndex(k => k === key || k.startsWith(key + '-'));
        return i >= 0 ? parseInt(a.stats[i], 10) || 0 : 0;
      };
      const s = {
        pts: get('points'), reb: get('rebounds'), ast: get('assists'),
        threes: get('threePointFieldGoalsMade'), stl: get('steals'), blk: get('blocks')
      };
      s.pra = s.pts + s.reb + s.ast;
      s.pa = s.pts + s.ast;
      s.dd = [s.pts, s.reb, s.ast, s.stl, s.blk].filter(v => v >= 10).length >= 2 ? 1 : 0;
      return s;
    }
    return null;
  }

  function injuredIds(data) {
    const out = new Set();
    ((data && data.injuries) || []).forEach(t => (t.injuries || []).forEach(i => {
      if (/out|doubtful/i.test(i.status || '') && i.athlete) out.add(String(i.athlete.id));
    }));
    return out;
  }

  // ---------- model ----------
  const remainingFraction = (g) => {
    if (g.status === 'pre') return 1;
    if (g.status !== 'live') return 0;
    if (g.period > 4) return Math.max(0, g.clock) / 2880;
    return Math.max(0, ((4 - g.period) * 720 + g.clock) / 2880);
  };
  // No new bets in the last two minutes, in overtime, or without a clock
  const gameLocked = (g) => g.status === 'final' || g.status === 'off'
    || (g.status === 'live' && (g.period > 4 || (g.period === 4 && g.clock < 120)))
    || (g.status === 'pre' && Date.now() >= new Date(g.date).getTime());

  function expected(g) {
    const h = rating(g.home.id);
    const a = rating(g.away.id);
    const homePts = (h.pf + a.pa) / 2 + HOME_ADV / 2;
    const awayPts = (a.pf + h.pa) / 2 - HOME_ADV / 2;
    return { home: homePts, away: awayPts, margin: homePts - awayPts, total: homePts + awayPts };
  }

  const PERIODS = {
    full: { label: 'משחק מלא', q: [0, 1, 2, 3], share: 1 },
    q1: { label: 'רבע 1', q: [0], share: 0.25 },
    q2: { label: 'רבע 2', q: [1], share: 0.25 },
    q3: { label: 'רבע 3', q: [2], share: 0.25 },
    q4: { label: 'רבע 4', q: [3], share: 0.25 },
    h1: { label: 'מחצית 1', q: [0, 1], share: 0.5 },
    h2: { label: 'מחצית 2 (בלי הארכה)', q: [2, 3], share: 0.5 }
  };

  function distribution(g, key) {
    const e = expected(g);
    const P = PERIODS[key];
    if (key === 'full') {
      const f = remainingFraction(g);
      const live = g.status === 'live';
      return {
        margin: (live ? g.home.score - g.away.score : 0) + e.margin * f,
        total: (live ? g.home.score + g.away.score : 0) + e.total * f,
        home: (live ? g.home.score : 0) + e.home * f,
        away: (live ? g.away.score : 0) + e.away * f,
        k: Math.sqrt(Math.max(f, 0.01))
      };
    }
    return { margin: e.margin * P.share, total: e.total * P.share, home: e.home * P.share, away: e.away * P.share, k: Math.sqrt(P.share) };
  }

  function periodOpen(g, key) {
    if (gameLocked(g)) return false;
    if (key === 'full' || g.status === 'pre') return true;
    return g.period < PERIODS[key].q[0] + 1;
  }

  // Probability of one game leg
  function gameProb(g, leg) {
    const d = distribution(g, leg.period);
    if (leg.type === 'win') {
      const sd = MARGIN_SD * d.k;
      if (leg.period === 'full') return leg.side === 'home' ? over(0, d.margin, sd) : 1 - over(0, d.margin, sd);
      if (leg.side === 'home') return over(0.5, d.margin, sd);
      if (leg.side === 'away') return 1 - over(-0.5, d.margin, sd);
      return over(-0.5, d.margin, sd) - over(0.5, d.margin, sd);
    }
    if (leg.type === 'spread') {
      // leg.line is the handicap added to the picked side
      const m = leg.side === 'home' ? d.margin : -d.margin;
      return over(-leg.line, m, MARGIN_SD * d.k);
    }
    if (leg.type === 'total') {
      const p = over(leg.line, d.total, TOTAL_SD * d.k);
      return leg.side === 'over' ? p : 1 - p;
    }
    if (leg.type === 'teamTotal') {
      const p = over(leg.line, d[leg.team], TOTAL_SD * 0.7 * d.k);
      return leg.side === 'over' ? p : 1 - p;
    }
    if (leg.type === 'band') {
      const m = leg.side === 'home' ? d.margin : -d.margin;
      return over(leg.lo - 0.5, m, MARGIN_SD * d.k) - over(leg.hi + 0.5, m, MARGIN_SD * d.k);
    }
    if (leg.type === 'oddEven') return 0.5;
    if (leg.type === 'ot') return leg.side === 'yes' ? 0.06 : 0.94;
    return 0;
  }

  const PROPS = {
    pts: { label: 'נקודות', min: 6, k: 2.2 },
    reb: { label: 'ריבאונדים', min: 2.5, k: 1.5 },
    ast: { label: 'אסיסטים', min: 2, k: 1.5 },
    threes: { label: 'שלשות', min: 0.8, k: 1.1 },
    pa: { label: 'נקודות+אסיסטים', min: 9, k: 2.4 },
    pra: { label: 'נק׳+ריב׳+אס׳', min: 12, k: 2.5 },
    stl: { label: 'חטיפות', min: 0.8, k: 1.0 },
    blk: { label: 'חסימות', min: 0.8, k: 1.0 }
  };

  const avgOf = (pl, stat) => {
    const f = playerForm[pl.id] || {};
    const one = (k) => blend(pl[k], f[k]);
    return stat === 'pra' ? one('pts') + one('reb') + one('ast') : stat === 'pa' ? one('pts') + one('ast') : one(stat);
  };

  // current = box score line during a live game, otherwise null
  function propProb(g, pl, leg, current) {
    if (leg.type === 'dd') {
      const p = Math.min(0.9, Math.max(0.02, pl.gp ? pl.dd / pl.gp : 0));
      return leg.side === 'yes' ? p : 1 - p;
    }
    const avg = avgOf(pl, leg.stat);
    let have = 0, f = 1;
    if (g.status === 'live') { have = current ? current[leg.stat] : 0; f = remainingFraction(g); }
    const mean = have + avg * f;
    const sd = Math.sqrt(Math.max(avg * PROPS[leg.stat].k * f, 0.05));
    const p = over(leg.line, mean, sd);
    return leg.side === 'over' ? p : 1 - p;
  }

  // Current probability of any stored or selected leg (null = cannot be priced now)
  function legProb(leg) {
    const g = games[leg.gameId];
    if (!g) return null;
    if (leg.type === 'prop' || leg.type === 'dd') {
      const pl = athletes && athletes.find(a => a.id === leg.athleteId);
      if (!pl) return null;
      let current = null;
      if (g.status === 'live') {
        const s = summaries[g.id];
        current = s ? boxLine(s.data, leg.athleteId) : null;
        if (!current || current.dnp) return null;
      }
      return propProb(g, pl, leg, current);
    }
    return gameProb(g, leg);
  }

  function legOpen(leg) {
    const g = games[leg.gameId];
    if (!g) return false;
    return leg.period ? periodOpen(g, leg.period) : !gameLocked(g);
  }

  // Legs that move together and cannot be combined
  function conflictKey(leg) {
    if (leg.type === 'prop') return `${leg.gameId}|prop|${leg.athleteId}|${leg.stat}`;
    if (leg.type === 'dd') return `${leg.gameId}|dd|${leg.athleteId}`;
    if (['win', 'spread', 'band'].includes(leg.type)) return `${leg.gameId}|side|${leg.period}`;
    if (leg.type === 'teamTotal') return `${leg.gameId}|team|${leg.period}|${leg.team}`;
    return `${leg.gameId}|${leg.type}|${leg.period}`;
  }

  function combinedOdds(legs) {
    const perGame = {};
    let odds = 1;
    legs.forEach(l => { odds *= l.odds; perGame[l.gameId] = (perGame[l.gameId] || 0) + 1; });
    Object.values(perGame).forEach(n => { odds *= Math.pow(SGP_FACTOR, n - 1); });
    return Math.max(1.01, Math.round(Math.min(odds, 500) * 100) / 100);
  }

  // ---------- settlement ----------
  // true = won, false = lost, 'void' = refund, null = still open
  function gradeLeg(leg, g, data) {
    if (g.status === 'off') return 'void';
    const final = g.status === 'final';
    if (leg.type === 'prop' || leg.type === 'dd') {
      if (!final || !data) return null;
      const line = boxLine(data, leg.athleteId);
      if (!data.boxscore || !data.boxscore.players) return null;
      if (!line || line.dnp) return 'void';
      if (leg.type === 'dd') return leg.side === 'yes' ? line.dd === 1 : line.dd === 0;
      return leg.side === 'over' ? line[leg.stat] > leg.line : line[leg.stat] < leg.line;
    }
    let home, away;
    if (leg.period === 'full') {
      if (!final) return null;
      home = g.home.score; away = g.away.score;
    } else {
      const q = PERIODS[leg.period].q;
      const last = q[q.length - 1];
      if (!final && g.period <= last + 1) return null;
      if (g.home.periods.length <= last || g.away.periods.length <= last) return null;
      home = q.reduce((s, i) => s + g.home.periods[i], 0);
      away = q.reduce((s, i) => s + g.away.periods[i], 0);
    }
    const margin = leg.side === 'home' ? home - away : away - home;
    if (leg.type === 'win') return leg.side === 'draw' ? home === away : margin > 0;
    if (leg.type === 'spread') return margin + leg.line > 0;
    if (leg.type === 'total') return leg.side === 'over' ? home + away > leg.line : home + away < leg.line;
    if (leg.type === 'teamTotal') {
      const pts = leg.team === 'home' ? home : away;
      return leg.side === 'over' ? pts > leg.line : pts < leg.line;
    }
    if (leg.type === 'band') return margin >= leg.lo && margin <= leg.hi;
    if (leg.type === 'oddEven') return (home + away) % 2 === (leg.side === 'odd' ? 1 : 0);
    if (leg.type === 'ot') {
      const went = Math.max(g.home.periods.length, g.period) > 4;
      return leg.side === 'yes' ? went : !went;
    }
    return null;
  }

  const openNbaBets = () => (state.bets || []).filter(b => b.sport === 'nba' && !b.settled);
  const ledgerEntry = (id, uid, type, amount, note, actor) => ({ id, uid, type, amount, note, actor, createdAt: new Date().toISOString() });

  async function settle() {
    if (ui.syncMode === 'cloud' && !ui.cloudHydrated) return;
    const due = openNbaBets().filter(b => (b.nbaLegs || []).some(l => Date.now() > new Date(l.date).getTime()));
    const duels = openDuelDue();
    if (!due.length && !duels.length) return;
    await Promise.allSettled(duels.map(c => loadSummary(c.gameId, 25000)));
    const ids = [...new Set(due.flatMap(b => b.nbaLegs.map(l => l.gameId)))];
    await Promise.allSettled(ids
      .filter(id => { const l = due.flatMap(b => b.nbaLegs).find(x => x.gameId === id); return Date.now() > new Date(l.date).getTime(); })
      .map(id => loadSummary(id, 25000)));

    const patch = { betsMap: {}, membersMap: {}, ledgerMap: {}, h2hMap: {} };
    let changed = settleDuels(patch);
    // re-read after the awaits: a cloud snapshot may have replaced state
    openNbaBets().forEach(bet => {
      const grades = bet.nbaLegs.map(leg => {
        const g = games[leg.gameId];
        return g ? gradeLeg(leg, g, summaries[leg.gameId] && summaries[leg.gameId].data) : null;
      });
      const lost = grades.includes(false);
      if (!lost && grades.includes(null)) return;
      const member = state.members.find(m => m.uid === bet.uid);
      if (!member) return;
      const live = bet.nbaLegs.filter((_, i) => grades[i] !== 'void');
      bet.settled = true;
      bet.settledAt = new Date().toISOString();
      if (lost) {
        bet.won = false;
        bet.payout = 0;
        member.misses = (member.misses || 0) + 1;
        member.streak = 0;
      } else if (!live.length) {
        bet.won = false;
        bet.voided = true;
        bet.payout = bet.stake;
        member.balance = (member.balance || 0) + bet.stake;
        member.totalStaked = Math.max(0, (member.totalStaked || 0) - bet.stake);
      } else {
        const odds = live.length === bet.nbaLegs.length ? bet.odds : combinedOdds(live);
        bet.won = true;
        bet.payout = Math.round(bet.stake * odds);
        member.balance = (member.balance || 0) + bet.payout;
        member.totalWon = (member.totalWon || 0) + bet.payout;
        member.hits = (member.hits || 0) + 1;
        member.streak = (member.streak || 0) + 1;
        if (odds >= 3) member.upsetHits = (member.upsetHits || 0) + 1;
      }
      if (bet.payout > 0) {
        const led = ledgerEntry('led_nba_' + bet.id, member.uid, bet.voided ? 'refund' : 'payout', bet.payout,
          `${bet.voided ? 'החזר' : 'זכייה'} NBA: ${bet.matchLabel}`, 'מערכת');
        if (!state.ledger.some(l => l.id === led.id)) state.ledger.unshift(led);
        patch.ledgerMap[led.id] = led;
        const me = getActiveMember();
        if (bet.won && me && me.uid === member.uid) {
          showToast(`🏀 זכית ב-${fmtMoney(bet.payout)} על ${bet.matchLabel}`, 'green');
          if (!hasWinBeenNotified(bet.id)) {
            markWinNotified(bet.id);
            sendPersonalNotification('🏆 זכית ב-NBA!', `${fmtMoney(bet.payout)} • ${bet.matchLabel}`, 'win_' + bet.id);
          }
        }
      }
      patch.betsMap[bet.id] = bet;
      patch.membersMap[member.uid] = member;
      changed++;
    });
    if (changed) { saveCloudPatch(patch); render(); }
  }

  // ---------- duels (head to head) ----------
  const nbaDuels = () => (state.h2hChallenges || []).filter(c => c.sport === 'nba');
  const duel = { side: 'home', opponent: '', stake: 50 };
  const memberName = (uid) => (state.members.find(m => m.uid === uid) || {}).name || 'חבר ליגה';
  const started = (c) => Date.now() >= new Date(c.date).getTime();

  function sendDuel() {
    const me = getActiveMember();
    const g = games[view.gameId];
    if (!me || !g || gameLocked(g) || g.status !== 'pre') { showToast('אפשר לאתגר רק לפני תחילת המשחק', 'red'); return; }
    const opponent = state.members.find(m => m.uid === duel.opponent && m.status === 'approved' && m.uid !== me.uid);
    const stake = Math.floor(Number(duel.stake) || 0);
    if (!opponent) { showToast('בחר חבר לאתגר', 'red'); return; }
    if (stake < 10 || stake > (me.balance || 0)) { showToast('סכום לאתגר: מ-10 ₪ ועד היתרה שלך', 'red'); return; }
    const c = {
      id: 'h2h_nba_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      sport: 'nba', matchId: 'nba_' + g.id, gameId: g.id, date: g.date,
      matchLabel: `${g.away.short} @ ${g.home.short}`,
      challengerUid: me.uid, opponentUid: opponent.uid, lastProposerUid: me.uid,
      challengerPick: duel.side, opponentPick: duel.side === 'home' ? 'away' : 'home',
      pickName: g[duel.side].short, otherName: g[duel.side === 'home' ? 'away' : 'home'].short,
      stake, pot: stake * 2, status: 'pending', winnerUid: null, createdAt: new Date().toISOString()
    };
    if (!Array.isArray(state.h2hChallenges)) state.h2hChallenges = [];
    state.h2hChallenges.unshift(c);
    saveCloudPatch({ h2hMap: { [c.id]: c } });
    sendPushToUsers([opponent.uid], `⚔️ אתגר NBA מ-${me.name}`, `${c.matchLabel} • ${fmtMoney(stake)}`, 'h2h_p_' + c.id, 'h2h', 'dashboard');
    showToast(`האתגר נשלח ל-${opponent.name}`, 'green');
    render();
  }

  function answerDuel(id, accept) {
    const me = getActiveMember();
    const c = nbaDuels().find(x => x.id === id && x.status === 'pending');
    if (!me || !c || (me.uid !== c.opponentUid && me.uid !== c.challengerUid)) return;
    if (!accept) {
      c.status = 'declined';
      c.settledAt = new Date().toISOString();
      saveCloudPatch({ h2hMap: { [c.id]: c } });
      render();
      return;
    }
    if (me.uid !== c.opponentUid) return;
    if (started(c)) { showToast('המשחק כבר התחיל — האתגר פג', 'red'); return; }
    const both = [c.challengerUid, c.opponentUid].map(uid => state.members.find(m => m.uid === uid));
    if (both.some(m => !m || (m.balance || 0) < c.stake)) { showToast('לאחד הצדדים אין מספיק כסף', 'red'); return; }
    const patch = { h2hMap: { [c.id]: c }, membersMap: {}, ledgerMap: {} };
    both.forEach(m => {
      m.balance -= c.stake;
      m.totalStaked = (m.totalStaked || 0) + c.stake;
      const led = ledgerEntry(`led_lock_${c.id}_${m.uid}`, m.uid, 'h2h_lock', -c.stake, `אתגר NBA: ${c.matchLabel}`, m.name);
      state.ledger.unshift(led);
      patch.membersMap[m.uid] = m;
      patch.ledgerMap[led.id] = led;
    });
    c.status = 'accepted';
    c.acceptedAt = new Date().toISOString();
    saveCloudPatch(patch);
    showToast(`🤝 קופה נעולה: ${fmtMoney(c.pot)}`, 'green');
    render();
  }

  function settleDuels(patch) {
    let changed = 0;
    const pay = (c, uid, amount, type, note) => {
      const m = state.members.find(x => x.uid === uid);
      if (!m) return;
      m.balance = (m.balance || 0) + amount;
      if (type === 'h2h_win') { m.totalWon = (m.totalWon || 0) + amount; m.hits = (m.hits || 0) + 1; }
      const led = ledgerEntry(`led_${type}_${c.id}_${uid}`, uid, type, amount, note, 'מערכת');
      if (!state.ledger.some(l => l.id === led.id)) state.ledger.unshift(led);
      patch.membersMap[uid] = m;
      patch.ledgerMap[led.id] = led;
    };
    nbaDuels().forEach(c => {
      const g = games[c.gameId];
      if (c.status === 'pending' && started(c)) c.status = 'declined';
      else if (c.status === 'accepted' && g && g.status === 'off') {
        [c.challengerUid, c.opponentUid].forEach(uid => pay(c, uid, c.stake, 'h2h_refund', `החזר אתגר NBA: ${c.matchLabel}`));
        c.status = 'settled';
        c.winnerUid = 'draw_refund';
      } else if (c.status === 'accepted' && g && g.status === 'final' && g.home.score !== g.away.score) {
        const side = g.home.score > g.away.score ? 'home' : 'away';
        c.winnerUid = c.challengerPick === side ? c.challengerUid : c.opponentUid;
        pay(c, c.winnerUid, c.pot, 'h2h_win', `זכייה באתגר NBA: ${c.matchLabel}`);
        c.status = 'settled';
      } else return;
      c.settledAt = new Date().toISOString();
      patch.h2hMap[c.id] = c;
      changed++;
    });
    return changed;
  }

  const openDuelDue = () => nbaDuels().filter(c => (c.status === 'accepted' || c.status === 'pending') && started(c));

  function duelForm(g) {
    const me = getActiveMember();
    if (!me || g.status !== 'pre') return '';
    const others = state.members.filter(m => m.status === 'approved' && m.uid !== me.uid);
    if (!others.length) return '';
    const sides = ['away', 'home'].map(s => `<button type="button" onclick="window.__nbaDuelSide('${s}')" class="min-h-[44px] rounded-xl border text-xs font-bold ${duel.side === s ? 'bg-[#00E701] border-[#00E701] text-[#071A12]' : 'bg-[#1B2330] border-[#2F4553] text-ink'}">${esc(g[s].short)}</button>`).join('');
    return box('⚔️ אתגר חבר', `${sides}
      <select onchange="window.__nbaDuelSet('opponent', this.value)" class="min-w-0 min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-2 text-base text-ink"><option value="">מי היריב?</option>${others.map(m => `<option value="${esc(m.uid)}" ${duel.opponent === m.uid ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>
      <input type="number" inputmode="numeric" min="10" value="${duel.stake}" oninput="window.__nbaDuelSet('stake', this.value)" class="min-w-0 min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3 text-base font-bold text-ink" />
      <button type="button" onclick="window.__nbaDuelSend()" class="min-h-[44px] rounded-xl rose-btn text-sm font-black" style="grid-column:1/-1">שלח אתגר</button>`, 2,
      'אתה בוחר מי תנצח, החבר מקבל את הקבוצה השנייה. שניכם שמים אותו סכום והמנצח לוקח הכל.');
  }

  function duelList(member) {
    const list = nbaDuels().filter(c => (c.challengerUid === member.uid || c.opponentUid === member.uid) && (c.status === 'pending' || c.status === 'accepted'));
    if (!list.length) return '';
    return `<div class="card-surface rounded-2xl p-3 sm:p-4 space-y-2"><div class="text-sm font-black">⚔️ אתגרי NBA</div>${list.map(c => {
      const mine = member.uid === c.challengerUid ? c.pickName : c.otherName;
      const rival = memberName(member.uid === c.challengerUid ? c.opponentUid : c.challengerUid);
      const buttons = c.status === 'accepted' ? '<span class="text-xs font-bold text-amber-300">נעול</span>'
        : `${member.uid === c.opponentUid ? `<button type="button" onclick="window.__nbaDuelAnswer('${c.id}', true)" class="rose-btn rounded-lg px-3 py-2 text-xs font-bold">קבל</button>` : ''}
           <button type="button" onclick="window.__nbaDuelAnswer('${c.id}', false)" class="rounded-lg border border-[#2F4553] text-muted px-3 py-2 text-xs font-bold">${member.uid === c.opponentUid ? 'דחה' : 'בטל'}</button>`;
      return `<div class="flex items-center justify-between gap-2 border-t border-[#242E3D] pt-2"><div class="min-w-0 text-xs"><div class="font-bold text-ink">${esc(c.matchLabel)} • מול ${esc(rival)}</div><div class="text-muted">שלך: ${esc(mine)} • ${fmtMoney(c.stake)}</div></div><div class="flex gap-2 shrink-0">${buttons}</div></div>`;
    }).join('')}</div>`;
  }

  // ---------- reminders ----------
  function remind() {
    const me = getActiveMember();
    if (!me) return;
    const mine = [
      ...openNbaBets().filter(b => b.uid === me.uid).flatMap(b => b.nbaLegs),
      ...nbaDuels().filter(c => c.status === 'accepted' && (c.challengerUid === me.uid || c.opponentUid === me.uid))
    ];
    mine.forEach(x => {
      const ahead = new Date(x.date).getTime() - Date.now();
      if (ahead <= 0 || ahead > 45 * 60000) return;
      const key = 'rs_nba_reminded_' + me.uid + '_' + x.gameId;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      sendPersonalNotification('🏀 המשחק שלך מתחיל בקרוב', x.matchLabel, 'pre45_nba_' + x.gameId);
    });
  }

  // ---------- betting ----------
  async function refreshGames(ids) {
    await loadGames();
    await Promise.allSettled(ids.filter(id => games[id]).map(id => loadForm(games[id])));
    await Promise.allSettled(ids.filter(id => games[id] && games[id].status === 'live').map(id => loadSummary(id, 0)));
  }

  async function place() {
    if (view.busy) return;
    const member = getActiveMember();
    if (!member || member.status !== 'approved') return;
    if (!view.legs.length) return;
    view.busy = true;
    try {
      // fresh scores before accepting, so nobody bets on a stale price
      await refreshGames([...new Set(view.legs.map(l => l.gameId))]);
      let moved = false;
      for (const leg of view.legs) {
        const p = legOpen(leg) ? legProb(leg) : null;
        const odds = p === null ? null : price(p);
        if (!odds) { showToast(`נסגר להימורים: ${leg.label}`, 'red'); view.legs = view.legs.filter(l => l !== leg); return; }
        if (Math.abs(odds - leg.odds) / leg.odds > 0.03) moved = true;
        leg.odds = odds;
      }
      if (moved) { showToast('היחסים השתנו — בדוק ואשר שוב', 'red'); return; }
      const stake = Math.floor(Number(view.stake) || 0);
      if (stake <= 0) { showToast('סכום ההימור חייב להיות גדול מ-0', 'red'); return; }
      const me = getActiveMember();
      if (!me || stake > (me.balance || 0)) { showToast('אין מספיק כסף בקופה — בצע קריאת שירות למנהל', 'red'); return; }

      me.balance = Math.round((me.balance || 0) - stake);
      me.totalStaked = (me.totalStaked || 0) + stake;
      const matchLabel = [...new Set(view.legs.map(l => l.matchLabel))].join(' + ');
      const bet = {
        id: 'nba_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        uid: me.uid,
        sport: 'nba',
        market: 'nba',
        matchId: 'nba_' + view.legs[0].gameId,
        matchLabel,
        pick: 'nba_' + view.legs.length,
        label: view.legs.map(l => l.label).join(' • '),
        odds: combinedOdds(view.legs),
        stake,
        nbaLegs: view.legs.map(l => ({ ...l })),
        createdAt: new Date().toISOString(),
        reactions: {},
        trashTalk: '',
        settled: false,
        won: null,
        payout: 0
      };
      bet.entryProb = winProbOf(bet.nbaLegs) || HOUSE / bet.odds;
      state.bets.push(bet);
      const led = ledgerEntry('led_' + bet.id, me.uid, 'bet', -stake, `הימור NBA: ${matchLabel}`, me.name);
      state.ledger.unshift(led);
      saveCloudPatch({ membersMap: { [me.uid]: me }, betsMap: { [bet.id]: bet }, ledgerMap: { [led.id]: led } });
      view.legs = [];
      playTone('click');
      showToast(`הימור NBA נשמר על ${fmtMoney(stake)} ביחס ${bet.odds.toFixed(2)} 🏀`, 'green');
    } finally {
      view.busy = false;
      render();
    }
  }

  function removeBet(bet, amount, type, note) {
    const member = getActiveMember();
    member.balance = (member.balance || 0) + amount;
    const led = ledgerEntry(`led_${type}_${bet.id}`, member.uid, type, amount, note, member.name);
    state.ledger.unshift(led);
    return { member, led };
  }

  function cancel(betId) {
    const member = getActiveMember();
    const bet = openNbaBets().find(b => b.id === betId && member && b.uid === member.uid);
    if (!bet) return;
    if (bet.nbaLegs.some(l => Date.now() >= new Date(l.date).getTime())) { showToast('לא ניתן לבטל אחרי תחילת המשחק', 'red'); return; }
    const { led } = removeBet(bet, bet.stake, 'refund', `ביטול הימור NBA: ${bet.matchLabel}`);
    member.totalStaked = Math.max(0, (member.totalStaked || 0) - bet.stake);
    state.bets.splice(state.bets.indexOf(bet), 1);
    const patch = { membersMap: { [member.uid]: member }, ledgerMap: { [led.id]: led } };
    if (fbStoreMod) patch.betsMap = { [bet.id]: fbStoreMod.deleteField() };
    saveCloudPatch(patch);
    showToast(`ההימור בוטל והוחזרו ${fmtMoney(bet.stake)}`, 'gold');
    render();
  }

  // Current win probability of a set of legs, with the same-game adjustment
  function winProbOf(legs) {
    const perGame = {};
    let p = 1;
    for (const leg of legs) {
      const lp = legProb(leg);
      if (lp === null) return 0;
      p *= lp;
      perGame[leg.gameId] = (perGame[leg.gameId] || 0) + 1;
    }
    Object.values(perGame).forEach(n => { p /= Math.pow(SGP_FACTOR, n - 1); });
    return Math.min(p, 0.97);
  }

  function cashOutValue(bet) {
    let anyLive = false, p = 1;
    const perGame = {};
    for (const leg of bet.nbaLegs) {
      const g = games[leg.gameId];
      if (!g) return 0;
      const grade = gradeLeg(leg, g, summaries[leg.gameId] && summaries[leg.gameId].data);
      if (grade === false || grade === 'void') return 0;
      if (grade === true) continue;
      if (g.status === 'live') anyLive = true;
      if (!legOpen(leg)) return 0;
      const lp = legProb(leg);
      if (lp === null) return 0;
      p *= lp;
      perGame[leg.gameId] = (perGame[leg.gameId] || 0) + 1;
    }
    if (!anyLive) return 0;
    Object.values(perGame).forEach(n => { p /= Math.pow(SGP_FACTOR, n - 1); });
    return Math.floor(cashOutFromProb(bet.stake, bet.odds, Math.min(p, 0.99), bet.entryProb || HOUSE / bet.odds));
  }

  async function cashOut(betId) {
    if (view.busy) return;
    view.busy = true;
    try {
      const first = openNbaBets().find(b => b.id === betId);
      if (!first) return;
      await refreshGames([...new Set(first.nbaLegs.map(l => l.gameId))]);
      const member = getActiveMember();
      const bet = openNbaBets().find(b => b.id === betId && member && b.uid === member.uid);
      if (!bet) return;
      const value = cashOutValue(bet);
      if (value <= 0) { showToast('אין הצעת Cash Out זמינה כרגע', 'red'); return; }
      bet.settled = true;
      bet.cashedOut = true;
      bet.settledAt = new Date().toISOString();
      bet.won = value >= bet.stake;
      bet.payout = value;
      if (bet.won) member.totalWon = (member.totalWon || 0) + value;
      const { led } = removeBet(bet, value, 'cashout', `Cash Out NBA: ${bet.matchLabel}`);
      saveCloudPatch({ membersMap: { [member.uid]: member }, betsMap: { [bet.id]: bet }, ledgerMap: { [led.id]: led } });
      showToast(`💰 Cash Out: נכנסו ${fmtMoney(value)}`, 'green');
    } finally {
      view.busy = false;
      render();
    }
  }

  // ---------- selection ----------
  // Every option rendered gets registered here; the button only carries its key
  let options = {};
  function option(g, leg, text, label) {
    const full = { ...leg, gameId: g.id, date: g.date, matchLabel: `${g.away.short} @ ${g.home.short}`, label };
    const p = legOpen(full) ? legProb(full) : null;
    const odds = p === null ? null : price(p);
    const key = [full.gameId, full.type, full.period, full.side, full.team, full.line, full.lo, full.athleteId, full.stat].join('|');
    const chosen = view.legs.some(l => l.key === key);
    if (odds) options[key] = { ...full, key, odds };
    return `<button type="button" ${odds ? `onclick="window.__nbaPick('${key}')"` : 'disabled'}
      class="min-h-[48px] rounded-xl border px-2 py-1.5 text-center transition ${chosen ? 'bg-[#00E701] border-[#00E701] text-[#071A12]' : 'bg-[#1B2330] border-[#2F4553] text-ink hover:border-[#00E701]'} disabled:opacity-35">
      <span class="block text-[11px] font-bold leading-tight">${esc(text)}</span>
      <span class="block text-sm font-black tabular-nums" dir="ltr">${odds ? odds.toFixed(2) : '—'}</span>
    </button>`;
  }

  function pick(key) {
    const i = view.legs.findIndex(l => l.key === key);
    if (i >= 0) view.legs.splice(i, 1);
    else {
      const leg = options[key];
      if (!leg) return;
      view.legs = view.legs.filter(l => conflictKey(l) !== conflictKey(leg));
      if (view.legs.length >= 8) { showToast('עד 8 סימונים בטופס', 'red'); return; }
      view.legs.push({ ...leg });
    }
    playTone('click');
    render();
  }

  // ---------- views ----------
  const note = (text) => `<div class="text-[11px] text-muted font-semibold leading-relaxed">ℹ️ ${esc(text)}</div>`;
  const box = (title, body, cols, help) => `
    <div class="card-surface rounded-2xl p-3 sm:p-4 space-y-2">
      <div class="text-xs font-black text-muted">${esc(title)}</div>
      ${help ? note(help) : ''}
      <div class="grid gap-2" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${body}</div>
    </div>`;

  function periodMarkets(g, key) {
    const d = distribution(g, key);
    const P = PERIODS[key];
    const suffix = key === 'full' ? '' : ` • ${P.label}`;
    const spread = halfLine(-d.margin);          // home handicap
    const total = halfLine(d.total);
    const win = (side, text) => option(g, { type: 'win', period: key, side }, text, `${text} מנצחת${suffix}`);
    const spr = (side, line) => {
      const name = g[side].short;
      return option(g, { type: 'spread', period: key, side, line }, `${name} ${signed(line)}`, `הפרש ${name} ${signed(line)}${suffix}`);
    };
    const tot = (side, line) => {
      const text = `${side === 'over' ? 'מעל' : 'מתחת'} ${line}`;
      return option(g, { type: 'total', period: key, side, line }, text, `סה״כ ${text}${suffix}`);
    };
    const winners = key === 'full'
      ? win('away', g.away.short) + win('home', g.home.short)
      : win('away', g.away.short) + option(g, { type: 'win', period: key, side: 'draw' }, 'תיקו', `תיקו${suffix}`) + win('home', g.home.short);
    const steps = key === 'full' ? [0, -5, 5] : [0];
    return box(`מנצחת${suffix}${key === 'full' ? ' (כולל הארכה)' : ''}`, winners, key === 'full' ? 2 : 3,
      key === 'full' ? 'מי תנצח את המשחק, גם אם ההכרעה בהארכה.' : 'מי תקלע יותר נקודות בחלק הזה בלבד. אפשר גם לבחור תיקו.')
      + box(`הפרש נקודות${suffix}`, steps.map(s => spr('away', -(spread + s)) + spr('home', spread + s)).join(''), 2,
        'פתיח או חיסרון לקבוצה. -4.5 = צריכה לנצח ב-5 נקודות או יותר. +4.5 = מספיק שתנצח או תפסיד בעד 4.')
      + box(`סך נקודות${suffix}`, steps.map(s => tot('over', total + s) + tot('under', total + s)).join(''), 2,
        'כמה נקודות שתי הקבוצות יקלעו ביחד: מעל המספר או מתחתיו.');
  }

  function extraMarkets(g) {
    const d = distribution(g, 'full');
    const teamTotals = ['away', 'home'].map(team => {
      const line = halfLine(d[team]);
      const name = g[team].short;
      return ['over', 'under'].map(side => {
        const text = `${name} ${side === 'over' ? 'מעל' : 'מתחת'} ${line}`;
        return option(g, { type: 'teamTotal', period: 'full', team, side, line }, text, `נקודות קבוצה: ${text}`);
      }).join('');
    }).join('');
    const bands = [[1, 5], [6, 10], [11, 15], [16, 99]].map(([lo, hi]) => ['away', 'home'].map(side => {
      const text = `${g[side].short} ב-${hi === 99 ? lo + '+' : lo + '–' + hi}`;
      return option(g, { type: 'band', period: 'full', side, lo, hi }, text, `טווח ניצחון: ${text}`);
    }).join('')).join('');
    const parity = option(g, { type: 'oddEven', period: 'full', side: 'odd' }, 'אי-זוגי', 'סה״כ נקודות אי-זוגי')
      + option(g, { type: 'oddEven', period: 'full', side: 'even' }, 'זוגי', 'סה״כ נקודות זוגי');
    // overtime odds are a fixed pre-game estimate, so it closes at tip-off
    const ot = g.status === 'pre'
      ? box('תהיה הארכה?', option(g, { type: 'ot', period: 'full', side: 'yes' }, 'כן', 'תהיה הארכה')
        + option(g, { type: 'ot', period: 'full', side: 'no' }, 'לא', 'לא תהיה הארכה'), 2, 'האם המשחק ייגמר בתיקו אחרי ארבעה רבעים וילך להארכה.')
      : '';
    return box('נקודות לקבוצה', teamTotals, 2, 'כמה נקודות תקלע קבוצה אחת בלבד: מעל או מתחת.')
      + box('טווח ניצחון', bands, 2, 'מי תנצח ובכמה נקודות הפרש.')
      + (g.status === 'pre' ? box('זוגי / אי-זוגי', parity, 2, 'האם סך הנקודות של שתי הקבוצות ביחד יצא זוגי או אי-זוגי.') : '') + ot;
  }

  function playerMarkets(g) {
    const data = summaries[g.id] && summaries[g.id].data;
    if (!athletes || !data) return `<div class="card-surface rounded-2xl p-6 text-center text-sm font-bold text-muted">טוען שחקנים...</div>`;
    const out = injuredIds(data);
    const team = g[view.team];
    const roster = rosterOf(team.id, out);
    const chips = ['away', 'home'].map(s => `<button type="button" onclick="window.__nbaTeam('${s}')" class="flex-1 min-h-[40px] rounded-lg text-xs font-bold ${view.team === s ? 'rose-btn' : 'bg-cream text-muted border border-[#2F4553]'}">${esc(g[s].short)}</button>`).join('');
    const cards = roster.map(pl => {
      const current = g.status === 'live' ? boxLine(data, pl.id) : null;
      if (g.status === 'live' && (!current || current.dnp)) return '';
      const rows = Object.entries(PROPS).filter(([stat, P]) => avgOf(pl, stat) >= P.min).map(([stat, P]) => {
        const avg = avgOf(pl, stat);
        const line = current ? halfLine(current[stat] + avg * remainingFraction(g)) : halfLine(avg);
        const have = current ? ` (כרגע ${current[stat]})` : '';
        return `<div class="text-[11px] font-bold text-muted pt-1">${P.label} • ממוצע משוקלל ${avg.toFixed(1)}${have}</div>
          <div class="grid grid-cols-2 gap-2">${['over', 'under'].map(side => {
    const text = `${side === 'over' ? 'מעל' : 'מתחת'} ${line}`;
    return option(g, { type: 'prop', athleteId: pl.id, stat, side, line }, text, `${pl.name}: ${P.label} ${text}`);
  }).join('')}</div>`;
      }).join('');
      const dd = g.status === 'pre' && pl.gp && pl.dd / pl.gp >= 0.1
        ? `<div class="text-[11px] font-bold text-muted pt-1">דאבל-דאבל</div><div class="grid grid-cols-2 gap-2">
            ${option(g, { type: 'dd', athleteId: pl.id, side: 'yes' }, 'כן', `${pl.name}: דאבל-דאבל`)}
            ${option(g, { type: 'dd', athleteId: pl.id, side: 'no' }, 'לא', `${pl.name}: בלי דאבל-דאבל`)}</div>`
        : '';
      return rows || dd ? `<div class="card-surface rounded-2xl p-3 space-y-1.5"><div class="text-sm font-black text-ink" dir="ltr">${esc(pl.name)}</div>${rows}${dd}</div>` : '';
    }).join('');
    return `<div class="card-surface rounded-2xl p-3 space-y-1">${note('בוחרים אם השחקן יעבור את המספר (מעל) או לא (מתחת). ריבאונדים = כדורים חוזרים, אסיסטים = בישולים, שלשות = קליעות מחוץ לקשת.')}${note('נקודות+אסיסטים או נק׳+ריב׳+אס׳ = סכום המספרים ביחד. דאבל-דאבל = 10 ומעלה בשתי קטגוריות. חטיפות = לקיחת כדור מהיריבה, חסימות = עצירת זריקה.')}</div>
      <div class="flex gap-2">${chips}</div>${cards || '<div class="card-surface rounded-2xl p-6 text-center text-sm font-bold text-muted">אין הימורי שחקנים זמינים.</div>'}
      <div class="text-[11px] text-muted text-center">שחקן שלא משחק — ההימור עליו מוחזר.</div>`;
  }

  const logo = (t) => t.logo ? `<img src="${esc(t.logo)}" alt="" class="w-9 h-9 object-contain" />` : '🏀';

  function gameRow(g) {
    const when = g.status === 'pre'
      ? new Date(g.date).toLocaleString('he-IL', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      : g.detail;
    const side = (t) => `<div class="flex items-center gap-2 min-w-0">${logo(t)}<span class="flex-1 truncate font-bold text-ink text-sm" dir="ltr">${esc(t.name)}</span>${g.status === 'pre' ? '' : `<span class="font-black tabular-nums text-base">${t.score}</span>`}</div>`;
    return `<button type="button" onclick="window.__nbaOpen('${g.id}')" class="card-surface rounded-2xl p-3 w-full text-right space-y-1.5 hover:border-[#00E701]">
      <div class="flex justify-between text-[11px] font-bold ${g.status === 'live' ? 'text-rose-300' : 'text-muted'}"><span>${g.status === 'live' ? '🔴 ' : ''}${esc(when)}</span><span>${g.status === 'off' ? 'נדחה' : gameLocked(g) ? 'סגור' : 'להימורים ←'}</span></div>
      ${side(g.away)}${side(g.home)}
    </button>`;
  }

  function myBets(member) {
    const list = (state.bets || []).filter(b => b.sport === 'nba' && b.uid === member.uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 12);
    if (!list.length) return '';
    const rows = list.map(b => {
      let right;
      if (!b.settled) {
        const value = cashOutValue(b);
        const canCancel = b.nbaLegs.every(l => Date.now() < new Date(l.date).getTime());
        right = value > 0
          ? `<button type="button" onclick="window.__nbaCashOut('${b.id}')" class="rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-2.5 py-1.5 text-xs font-bold">Cash Out ${fmtMoney(value)}</button>`
          : canCancel ? `<button type="button" onclick="window.__nbaCancel('${b.id}')" class="rounded-lg border border-[#2F4553] text-muted px-2.5 py-1.5 text-xs font-bold">ביטול</button>`
            : '<span class="text-xs font-bold text-muted">פתוח</span>';
      } else {
        const net = (b.payout || 0) - b.stake;
        right = `<span class="text-sm font-black tabular-nums ${net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${b.voided ? 'הוחזר' : signed(net) + ' ₪'}</span>`;
      }
      return `<div class="flex items-center justify-between gap-2 border-t border-[#242E3D] pt-2">
        <div class="min-w-0"><div class="text-xs font-bold text-ink" dir="ltr">${esc(b.matchLabel)}</div>
        <div class="text-[11px] text-muted">${esc(b.label)}</div>
        <div class="text-[11px] text-muted tabular-nums">${fmtMoney(b.stake)} ביחס ${Number(b.odds).toFixed(2)}</div></div>${right}</div>`;
    }).join('');
    return `<div class="card-surface rounded-2xl p-3 sm:p-4 space-y-2"><div class="text-sm font-black">ההימורים שלי ב-NBA</div>${rows}</div>`;
  }

  function slip(member) {
    if (!view.legs.length) return '';
    const odds = combinedOdds(view.legs);
    const rows = view.legs.map(l => `<div class="flex items-center justify-between gap-2 text-xs">
      <span class="min-w-0 truncate font-bold">${esc(l.label)}</span>
      <span class="shrink-0 flex items-center gap-2"><b class="tabular-nums">${l.odds.toFixed(2)}</b><button type="button" onclick="window.__nbaRemove('${l.key}')" class="text-rose-300 font-black px-1">✕</button></span></div>`).join('');
    const sameGame = new Set(view.legs.map(l => l.gameId)).size < view.legs.length;
    return `<div style="bottom:calc(0.5rem + env(safe-area-inset-bottom, 0px))" class="sticky z-30 rounded-2xl border border-[#00E701]/50 bg-[#10161E] p-3 space-y-2 shadow-lg">
      <div class="max-h-32 overflow-y-auto space-y-1">${rows}</div>
      ${sameGame ? '<div class="text-[10px] text-muted">שילוב מאותו משחק — היחס המשולב מותאם.</div>' : ''}
      <div class="flex items-center gap-2">
        <input type="number" inputmode="numeric" min="1" max="${Math.round(member.balance || 0)}" value="${view.stake}" oninput="window.__nbaStake(this.value)" class="w-24 min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3 text-base font-bold text-ink" />
        <button type="button" onclick="window.__nbaPlace()" class="flex-1 min-h-[44px] rounded-xl rose-btn text-sm font-black">שלח • יחס ${odds.toFixed(2)} • זכייה <span id="nba-win">${fmtMoney(view.stake * odds)}</span></button>
      </div>
    </div>`;
  }

  const DAY = 86400000;
  const dayFilters = [['today', 'הלילה'], ['tomorrow', 'מחר בלילה'], ['all', 'כל הקרובים']];
  // NBA tips off overnight in Israel, so "tonight" means the next 24 hours
  function inDay(g, mode) {
    if (g.status === 'live') return true;
    if (g.status === 'final') return false;
    const ahead = new Date(g.date).getTime() - Date.now();
    if (mode === 'today') return ahead < DAY;
    if (mode === 'tomorrow') return ahead >= DAY && ahead < 2 * DAY;
    return true;
  }
  const byTime = (a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || new Date(a.date) - new Date(b.date);
  const emptyCard = (text) => `<div class="card-surface rounded-2xl p-6 text-center text-sm font-bold text-muted">${esc(text)}</div>`;
  const loadIfNeeded = () => { if (!Object.keys(games).length && !view.loading && !view.error) refresh(); };

  window.renderNbaLeague = function (member) {
    options = {};
    const g = view.gameId && games[view.gameId];
    let body;
    if (g) {
      const tabs = [['game', 'משחק'], ['periods', 'רבעים ומחציות'], ['players', 'שחקנים']]
        .map(([id, label]) => `<button type="button" onclick="window.__nbaSub('${id}')" class="flex-1 min-h-[40px] rounded-lg text-xs font-bold ${view.tab === id ? 'rose-btn' : 'text-muted'}">${label}</button>`).join('');
      let markets;
      if (gameLocked(g)) markets = emptyCard('ההימורים למשחק הזה סגורים.');
      else if (view.tab === 'periods') markets = ['q1', 'h1', 'q2', 'q3', 'h2', 'q4'].filter(k => periodOpen(g, k)).map(k => periodMarkets(g, k)).join('') || emptyCard('כל הרבעים כבר התחילו.');
      else if (view.tab === 'players') markets = playerMarkets(g);
      else markets = periodMarkets(g, 'full') + extraMarkets(g) + duelForm(g);
      body = `<button type="button" onclick="window.__nbaOpen('')" class="text-xs font-bold text-muted">→ לכל המשחקים</button>
        ${gameRow(g)}<div class="flex gap-1 rounded-xl bg-cream p-1 border border-[#2F4553]">${tabs}</div>${markets}${slip(member)}`;
    } else {
      let mode = dayFilters.some(d => d[0] === ui.selectedDayFilter) ? ui.selectedDayFilter : 'all';
      if (!ui.dayChosen && mode === 'today' && !Object.values(games).some(x => inDay(x, mode))) mode = 'all';
      const chips = dayFilters.map(([id, label]) => `<button type="button" onclick="window.__setDayFilter('${id}')" class="shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-bold ${mode === id ? 'bg-[#10B981] text-[#0D1117]' : 'text-muted'}">${label} (${Object.values(games).filter(x => inDay(x, id)).length})</button>`).join('');
      const list = Object.values(games).filter(x => inDay(x, mode)).sort(byTime);
      const empty = view.loading ? 'טוען משחקים...' : (view.error || 'אין משחקי NBA בסינון הזה.');
      body = `<div class="flex items-center gap-1.5 overflow-x-auto bg-[#1B2330]/80 border border-[#242E3D] rounded-xl p-2">${chips}</div>
        ${duelList(member)}${myBets(member)}${slip(member)}${list.length ? `<div class="grid gap-2 lg:grid-cols-2">${list.map(gameRow).join('')}</div>` : emptyCard(empty)}`;
    }
    loadIfNeeded();
    return `<div id="nba-section" class="space-y-3">${body}<div class="text-[11px] text-muted text-center">היחסים מחושבים באתר • הנתונים מ-ESPN</div></div>`;
  };

  // Games listed under the soccer matches in the "all" view
  window.renderNbaInAll = function (dayFilter) {
    loadIfNeeded();
    const mode = dayFilters.some(d => d[0] === dayFilter) ? dayFilter : 'all';
    const list = Object.values(games).filter(x => inDay(x, mode)).sort(byTime);
    if (!list.length) return '';
    return `<div class="space-y-2"><div class="text-sm font-black flex items-center gap-2">${renderLeagueIcon('nba', 'w-5 h-5 shrink-0')}<span>NBA</span></div><div class="grid gap-2 lg:grid-cols-2">${list.map(gameRow).join('')}</div></div>`;
  };

  // ---------- refresh ----------
  const onNbaScreen = () => ui.tab === 'dashboard' && (ui.selectedLeague === 'nba' || ui.selectedLeague === 'all');
  const rerender = () => { if (onNbaScreen() && isSafeToBackgroundRender()) render(); };

  async function refresh() {
    if (view.loading) return;
    view.loading = true;
    try {
      await Promise.allSettled([loadGames(), Object.keys(ratings).length ? null : loadRatings()]);
      const g = view.gameId && games[view.gameId];
      if (g) {
        await Promise.allSettled([loadAthletes(), loadSummary(g.id, 20000)]);
        await loadForm(g);
      }
      if (openNbaBets().some(b => b.nbaLegs.some(l => l.athleteId))) await loadAthletes().catch(() => {});
      await Promise.allSettled(openNbaBets().flatMap(b => b.nbaLegs).filter(l => games[l.gameId] && games[l.gameId].status === 'live').map(l => loadSummary(l.gameId, 20000)));
      // live prices move: bring the slip up to date
      view.legs.forEach(l => { const p = legOpen(l) ? legProb(l) : null; const o = p === null ? null : price(p); if (o) l.odds = o; });
    } finally {
      view.loading = false;
    }
    rerender();
  }

  window.__nbaOpen = (id) => {
    view.gameId = id || null; view.tab = 'game'; view.team = 'away';
    ui.selectedLeague = 'nba';
    render();
    const el = document.getElementById('nba-section');
    if (el) el.scrollIntoView({ block: 'start' });
    if (id) refresh();
  };
  window.__nbaSub = (tab) => { view.tab = tab; render(); };
  window.__nbaTeam = (team) => { view.team = team; render(); };
  window.__nbaPick = pick;
  window.__nbaRemove = (key) => { view.legs = view.legs.filter(l => l.key !== key); render(); };
  window.__nbaStake = (v) => {
    view.stake = Math.max(0, Math.floor(Number(v) || 0));
    const el = document.getElementById('nba-win');
    if (el) el.textContent = fmtMoney(view.stake * combinedOdds(view.legs));
  };
  window.__nbaPlace = place;
  window.__nbaDuelSide = (side) => { duel.side = side; render(); };
  window.__nbaDuelSet = (key, value) => { duel[key] = value; };
  window.__nbaDuelSend = sendDuel;
  window.__nbaDuelAnswer = answerDuel;
  window.__nbaCancel = cancel;
  window.__nbaCashOut = cashOut;

  setInterval(async () => {
    if (document.visibilityState !== 'visible' || !ui.currentUser) return;
    if (onNbaScreen()) await refresh();
    else if (openNbaBets().length || nbaDuels().some(c => c.status === 'accepted')) await loadGames();
    remind();
    settle().catch(() => {});
  }, 30000);
})();
