// Weekly leaderboard and season-long bets (champion, MVP, top scorer).
(function () {
  // ---------- weekly leaderboard ----------
  function weekStart() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay()); // Sunday
    return d.getTime();
  }

  function weeklyRows() {
    const from = weekStart();
    const net = {}, count = {};
    const add = (uid, amount) => { net[uid] = (net[uid] || 0) + amount; count[uid] = (count[uid] || 0) + 1; };
    (state.bets || []).forEach(b => {
      if (!b.settled || b.voided) return;
      if (new Date(b.settledAt || b.createdAt || 0).getTime() < from) return;
      add(b.uid, (b.payout || 0) - (b.stake || 0));
    });
    (state.h2hChallenges || []).forEach(c => {
      if (c.status !== 'settled' || c.winnerUid === 'draw_refund' || !c.winnerUid) return;
      if (new Date(c.settledAt || 0).getTime() < from) return;
      [c.challengerUid, c.opponentUid].forEach(uid => add(uid, uid === c.winnerUid ? c.stake : -c.stake));
    });
    return state.members
      .filter(m => m.status === 'approved' && count[m.uid])
      .map(m => ({ name: m.name, avatar: m.avatar || '⚽', net: Math.round(net[m.uid]), count: count[m.uid] }))
      .sort((a, b) => b.net - a.net);
  }

  window.renderWeeklyBoard = function () {
    const rows = weeklyRows();
    const body = rows.length
      ? rows.map((r, i) => `<div class="flex items-center justify-between gap-2 border-t border-[#242E3D] pt-2 text-sm">
          <span class="min-w-0 truncate font-bold">${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} ${esc(r.avatar)} ${esc(r.name)}</span>
          <span class="shrink-0 font-black tabular-nums ${r.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}" dir="ltr">${r.net >= 0 ? '+' : ''}${fmtMoney(r.net)}</span>
        </div>`).join('')
      : '<div class="text-xs font-bold text-muted">עוד לא נסגרו הימורים השבוע.</div>';
    return `<section class="card-surface rounded-2xl p-4 sm:p-5 border border-amber-400/30 space-y-2">
      <h3 class="text-base font-semibold text-ink">📅 מובילי השבוע</h3>
      <div class="text-[11px] text-muted font-semibold">רווח נקי מהימורים שנסגרו מאז יום ראשון. מתאפס כל שבוע.</div>
      ${body}
    </section>`;
  };

  // ---------- season bets ----------
  const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';
  const ATHLETES = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?limit=60&sort=offensive.avgPoints%3Adesc';
  let nbaTeams = [], nbaStars = [], loading = false, loadError = false;
  const draft = { pick: null, stake: 50, settlePick: {}, confirm: null };

  async function loadNba() {
    if (loading) return;
    loading = true;
    try {
      const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };
      const [st, at] = await Promise.all([get(STANDINGS), get(ATHLETES)]);
      nbaTeams = [];
      (st.children || []).forEach(c => ((c.standings || {}).entries || []).forEach(e => {
        const stat = (n) => Number((e.stats.find(s => s.name === n) || {}).value) || 0;
        nbaTeams.push({ name: e.team.displayName, strength: stat('avgPointsFor') - stat('avgPointsAgainst') });
      }));
      const names = {};
      (at.categories || []).forEach(c => { names[c.name] = c.names; });
      nbaStars = (at.athletes || []).map(row => {
        const val = (cat, n) => {
          const c = row.categories.find(x => x.name === cat);
          const i = (names[cat] || []).indexOf(n);
          return c && i >= 0 ? Number(c.values[i]) || 0 : 0;
        };
        return { name: row.athlete.displayName, pts: val('offensive', 'avgPoints'), reb: val('general', 'avgRebounds'), ast: val('offensive', 'avgAssists'), gp: val('general', 'gamesPlayed') };
      }).filter(p => p.gp >= 10);
      loadError = false;
    } catch (e) {
      loadError = true;
    } finally {
      loading = false;
      if (ui.selectedLeague === 'season') render();
    }
  }

  // Softmax over strength scores, then price with a house margin
  function toOptions(list, spread, top) {
    if (!list.length) return [];
    const max = Math.max(...list.map(x => x.score));
    const weights = list.map(x => Math.exp((x.score - max) / spread));
    const sum = weights.reduce((a, b) => a + b, 0);
    return list
      .map((x, i) => ({ pick: x.name, odds: Math.round(Math.min(60, Math.max(1.2, 0.9 / (weights[i] / sum))) * 100) / 100 }))
      .sort((a, b) => a.odds - b.odds)
      .slice(0, top);
  }

  const soccerTable = (lg) => getStandingsList(lg).map(t => ({ name: t.team, score: (t.pts || 0) / Math.max(1, t.p || 1) * 10 + (parseInt(t.gd, 10) || 0) / Math.max(1, t.p || 1) * 2 }));

  const FUTURES = [
    { id: 'nba_champ', title: 'אלופת ה-NBA', help: 'הקבוצה שתזכה באליפות בסוף הפלייאוף.', closes: '2027-04-17', options: () => toOptions(nbaTeams.map(t => ({ name: t.name, score: t.strength })), 3, 30), nba: true },
    { id: 'nba_mvp', title: 'MVP של העונה ב-NBA', help: 'השחקן שייבחר לשחקן המצטיין של העונה הסדירה.', closes: '2027-04-11', options: () => toOptions(nbaStars.map(p => ({ name: p.name, score: p.pts + 0.8 * p.reb + p.ast })), 4, 12), nba: true },
    { id: 'nba_scoring', title: 'מלך הסלים של ה-NBA', help: 'השחקן עם ממוצע הנקודות הגבוה בסוף העונה הסדירה.', closes: '2027-04-01', options: () => toOptions(nbaStars.map(p => ({ name: p.name, score: p.pts })), 1.5, 10), nba: true },
    { id: 'ipl_champ', title: 'אלופת ליגת העל', help: 'הקבוצה שתסיים ראשונה בסוף העונה.', closes: '2027-03-01', options: () => toOptions(soccerTable('ipl'), 2.5, 14) },
    { id: 'ucl_champ', title: 'זוכת ליגת האלופות', help: 'הקבוצה שתניף את הגביע.', closes: '2027-02-16', options: () => toOptions(soccerTable('ucl'), 3, 16) },
    {
      id: 'ipl_scorer', title: 'מלך השערים של ליגת העל', help: 'השחקן שיבקיע הכי הרבה שערים בליגה העונה.', closes: '2027-03-01',
      options: () => {
        const list = [];
        soccerTable('ipl').forEach(t => (TEAM_SCORERS[t.name] || []).slice(0, 2).forEach(s => list.push({ name: s.name, score: t.score / 6 - (s.odds || 3) })));
        return toOptions(list, 1.2, 12);
      }
    }
  ];

  const betsOn = (id) => (state.bets || []).filter(b => b.sport === 'season' && b.futureId === id);
  const isSettled = (id) => betsOn(id).some(b => b.settled);
  const isClosed = (f) => Date.now() >= new Date(f.closes + 'T00:00:00').getTime() || isSettled(f.id);

  function place() {
    const member = getActiveMember();
    if (!member || member.status !== 'approved' || !draft.pick) return;
    const f = FUTURES.find(x => x.id === draft.pick.id);
    if (!f || isClosed(f)) { showToast('ההימור הזה סגור', 'red'); return; }
    const option = f.options().find(o => o.pick === draft.pick.pick);
    const stake = Math.floor(Number(draft.stake) || 0);
    if (!option) return;
    if (stake <= 0 || stake > (member.balance || 0)) { showToast('בדוק את הסכום — אין מספיק כסף בקופה', 'red'); return; }
    member.balance = Math.round(member.balance - stake);
    member.totalStaked = (member.totalStaked || 0) + stake;
    const bet = {
      id: 'season_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      uid: member.uid, sport: 'season', market: 'season', futureId: f.id,
      matchId: 'season_' + f.id, matchLabel: f.title, pick: option.pick, label: option.pick,
      odds: option.odds, stake, createdAt: new Date().toISOString(),
      reactions: {}, trashTalk: '', settled: false, won: null, payout: 0
    };
    state.bets.push(bet);
    const led = { id: 'led_' + bet.id, uid: member.uid, type: 'bet', amount: -stake, note: `הימור עונה: ${f.title} — ${option.pick}`, actor: member.name, createdAt: new Date().toISOString() };
    state.ledger.unshift(led);
    saveCloudPatch({ membersMap: { [member.uid]: member }, betsMap: { [bet.id]: bet }, ledgerMap: { [led.id]: led } });
    draft.pick = null;
    showToast(`נשמר: ${option.pick} ביחס ${option.odds.toFixed(2)}`, 'green');
    render();
  }

  // Admin declares the winner once the season is decided; two presses to confirm
  function settle(id) {
    if (!isAdminUser()) return;
    const winner = draft.settlePick[id];
    const f = FUTURES.find(x => x.id === id);
    if (!winner || !f) { showToast('בחר קודם את הזוכה', 'red'); return; }
    if (draft.confirm !== id + winner) { draft.confirm = id + winner; render(); return; }
    const patch = { betsMap: {}, membersMap: {}, ledgerMap: {} };
    betsOn(id).filter(b => !b.settled).forEach(bet => {
      const member = state.members.find(m => m.uid === bet.uid);
      bet.settled = true;
      bet.settledAt = new Date().toISOString();
      bet.won = bet.pick === winner;
      bet.payout = bet.won ? Math.round(bet.stake * bet.odds) : 0;
      patch.betsMap[bet.id] = bet;
      if (!member) return;
      if (bet.won) {
        member.balance = (member.balance || 0) + bet.payout;
        member.totalWon = (member.totalWon || 0) + bet.payout;
        member.hits = (member.hits || 0) + 1;
        const led = { id: 'led_win_' + bet.id, uid: member.uid, type: 'payout', amount: bet.payout, note: `זכייה בהימור עונה: ${f.title} — ${winner}`, actor: 'מערכת', createdAt: new Date().toISOString() };
        state.ledger.unshift(led);
        patch.ledgerMap[led.id] = led;
      } else member.misses = (member.misses || 0) + 1;
      patch.membersMap[member.uid] = member;
    });
    draft.confirm = null;
    saveCloudPatch(patch);
    showToast(`${f.title}: ${winner} — הזכיות חולקו`, 'green');
    render();
  }

  window.renderSeasonBets = function (member) {
    if (!nbaTeams.length && !loading && !loadError) loadNba();
    const cards = FUTURES.map(f => {
      const options = f.options();
      const closed = isClosed(f);
      const mine = betsOn(f.id).filter(b => b.uid === member.uid);
      const picked = draft.pick && draft.pick.id === f.id ? draft.pick.pick : null;
      let body;
      if (f.nba && !options.length) body = `<div class="text-xs font-bold text-muted">${loadError ? 'לא הצלחנו לטעון נתוני NBA.' : 'טוען...'}</div>`;
      else if (closed) body = '<div class="text-xs font-bold text-muted">ההימור סגור.</div>';
      else body = `<div class="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto">${options.map((o, i) => `
        <button type="button" onclick="window.__seasonPick('${f.id}',${i})" class="min-h-[48px] rounded-xl border px-2 py-1.5 ${picked === o.pick ? 'bg-[#00E701] border-[#00E701] text-[#071A12]' : 'bg-[#1B2330] border-[#2F4553] text-ink'}">
          <span class="block text-[11px] font-bold leading-tight">${esc(o.pick)}</span><span class="block text-sm font-black tabular-nums">${o.odds.toFixed(2)}</span></button>`).join('')}</div>`;
      const slip = picked && !closed ? `<div class="flex gap-2">
          <input type="number" inputmode="numeric" min="1" value="${draft.stake}" oninput="window.__seasonStake(this.value)" class="w-24 min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3 text-base font-bold text-ink" />
          <button type="button" onclick="window.__seasonPlace()" class="flex-1 min-h-[44px] rounded-xl rose-btn text-sm font-black">שלח על ${esc(picked)}</button></div>` : '';
      const my = mine.map(b => `<div class="text-[11px] font-bold ${b.settled ? (b.won ? 'text-emerald-300' : 'text-rose-300') : 'text-muted'}">ההימור שלי: ${esc(b.pick)} • ${fmtMoney(b.stake)} ביחס ${Number(b.odds).toFixed(2)}${b.settled ? (b.won ? ' • זכית ' + fmtMoney(b.payout) : ' • הפסד') : ''}</div>`).join('');
      const open = betsOn(f.id).some(b => !b.settled);
      const names = [...new Set([...options.map(o => o.pick), ...betsOn(f.id).map(b => b.pick)])];
      const admin = isAdminUser() && open ? `<div class="flex gap-2 border-t border-[#242E3D] pt-2">
          <select onchange="window.__seasonWinner('${f.id}',this.value)" class="flex-1 min-w-0 min-h-[40px] rounded-lg bg-cream border border-[#2F4553] px-2 text-xs font-bold text-ink">
            <option value="">מנהל: מי זכה?</option>${names.map(n => `<option value="${esc(n)}" ${draft.settlePick[f.id] === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__none" ${draft.settlePick[f.id] === '__none' ? 'selected' : ''}>אף אחד מהרשימה</option></select>
          <button type="button" onclick="window.__seasonSettle('${f.id}')" class="min-h-[40px] px-3 rounded-lg border border-amber-400/50 text-amber-300 text-xs font-bold">${draft.confirm === f.id + draft.settlePick[f.id] ? 'לחץ שוב לאישור' : 'חלק זכיות'}</button></div>` : '';
      return `<div class="card-surface rounded-2xl p-3 sm:p-4 space-y-2">
        <div class="text-sm font-black text-ink">${esc(f.title)}</div>
        <div class="text-[11px] text-muted font-semibold">ℹ️ ${esc(f.help)} נסגר להימורים ב-${new Date(f.closes).toLocaleDateString('he-IL')}.</div>
        ${my}${body}${slip}${admin}</div>`;
    }).join('');
    return `<div class="grid gap-3 lg:grid-cols-2">${cards}</div>`;
  };

  window.__seasonPick = (id, i) => { const f = FUTURES.find(x => x.id === id); const o = f && f.options()[i]; if (o) { draft.pick = { id, pick: o.pick }; render(); } };
  window.__seasonStake = (v) => { draft.stake = Math.max(0, Math.floor(Number(v) || 0)); };
  window.__seasonPlace = place;
  window.__seasonWinner = (id, v) => { draft.settlePick[id] = v; draft.confirm = null; render(); };
  window.__seasonSettle = settle;
})();
