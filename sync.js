const LIVE_STANDINGS = { ipl: null, leumit: null, ucl: null, epl: null, laliga: null, uel: null };
const LIVE_ESPN_MATCHES = { ipl: [], leumit: [], ucl: [], epl: [], laliga: [], uel: [], il_cup: [], cdr: [], efl_cup: [], fa_cup: [] };
let espnSyncState = { loading: false, lastSyncAt: null, lastSyncTs: 0, error: null, iplCount: 0, uclCount: 0, autoRoundPicked: false };

const API_FOOTBALL_KEY_STORAGE = 'riskscore_apifootball_key_v1';
const API_FOOTBALL_LEAGUE_MAP = {
  202: 'ipl',     // Israeli Premier League (Ligat Ha'Al)
  201: 'leumit',  // Israeli Liga Leumit
  358: 'il_cup',  // Israel State Cup
  2: 'ucl',       // UEFA Champions League
  3: 'uel',       // UEFA Europa League
  39: 'epl',      // English Premier League
  140: 'laliga',  // Spanish La Liga
  143: 'cdr',     // Copa del Rey
  48: 'efl_cup',  // EFL Cup
  45: 'fa_cup'    // FA Cup
};
let apiFootballState = { loading: false, lastSyncTs: 0, lastSyncAt: null, remaining: null, limit: 100, matchedCount: 0, error: null };
const WORKER_URL_STORAGE = 'riskscore_worker_url_v1';
const DEFAULT_WORKER_URL = 'https://riskscore-live.danmalka2090.workers.dev';
let workerSyncState = { loading: false, lastSyncTs: 0, lastSyncAt: null, ok: false, error: null, espnCount: 0, apiFbCount: 0, apiFbConfigured: false };

function getWorkerUrl() {
  const fromState = (typeof state !== 'undefined' && state && state.workerUrl !== undefined) ? String(state.workerUrl).trim() : '';
  if (fromState === 'OFF') return '';
  if (fromState) return fromState.replace(/\/+$/, '');
  try {
    const local = (localStorage.getItem(WORKER_URL_STORAGE) || '').trim();
    if (local === 'OFF') return '';
    if (local) return local.replace(/\/+$/, '');
  } catch (e) {}
  return DEFAULT_WORKER_URL;
}

function setWorkerUrl(url) {
  const raw = String(url || '').trim();
  const clean = raw === '' ? 'OFF' : raw.replace(/\/+$/, '');
  if (clean !== 'OFF' && !/^https?:\/\//i.test(clean)) return '';
  try {
    localStorage.setItem(WORKER_URL_STORAGE, clean);
  } catch (e) {}
  if (typeof state !== 'undefined' && state) {
    state.workerUrl = clean;
    if (typeof saveCloudPatch === 'function' && isAdminUser()) {
      saveCloudPatch({ workerUrl: clean });
    }
  }
  return clean === 'OFF' ? '' : clean;
}

function normalizeWorkerMatch(raw) {
  if (!raw || !raw.league) return null;
  const home = mapApiFootballTeam({ name: raw.homeRaw, logo: raw.homeLogo });
  const away = mapApiFootballTeam({ name: raw.awayRaw, logo: raw.awayLogo });
  const leagueIntelNames = {
    ipl: 'ליגת העל', leumit: 'ליגה לאומית', il_cup: 'גביע המדינה',
    ucl: 'ליגת האלופות', uel: 'הליגה האירופית', epl: 'פרמייר ליג',
    laliga: 'לה ליגה', cdr: 'גביע המלך', efl_cup: 'גביע הליגה', fa_cup: 'FA Cup'
  };
  const roundNum = Number(raw.round) || 1;
  const isApiFb = raw.source === 'apifootball';
  return {
    id: isApiFb ? `apifb_${raw.league}_${raw.apiFootballId}` : `espn_${raw.league}_${raw.espnEventId}`,
    espnEventId: raw.espnEventId || '',
    espnSlug: raw.espnSlug || '',
    apiFootballId: raw.apiFootballId || '',
    league: raw.league,
    round: roundNum,
    home,
    away,
    kickoffIso: raw.kickoffIso,
    dateLabel: formatHebDateLabel(raw.kickoffIso),
    stadium: raw.stadium || '',
    featured: false,
    status: raw.status || 'open',
    espnState: raw.espnState || (raw.status === 'finished' ? 'post' : (raw.status === 'live' ? 'in' : 'pre')),
    postponed: Boolean(raw.postponed),
    isHalftime: Boolean(raw.isHalftime),
    locked: (raw.status || 'open') !== 'open',
    homeScore: raw.homeScore !== undefined ? raw.homeScore : null,
    awayScore: raw.awayScore !== undefined ? raw.awayScore : null,
    minute: raw.minute !== undefined ? raw.minute : null,
    displayClock: raw.displayClock || '',
    espnClockSyncedAt: raw.status === 'live' ? (raw.syncedAt || Date.now()) : null,
    espnSyncedAt: raw.syncedAt || Date.now(),
    liveStats: raw.liveStats || null,
    keyEvents: Array.isArray(raw.keyEvents) ? raw.keyEvents : [],
    odds: computeDynamicOdds(home, away, raw.league),
    intel: `${leagueIntelNames[raw.league] || raw.league} • מחזור ${roundNum}`,
    fromEspn: true,
    fromApiFootball: isApiFb,
    fromWorker: true
  };
}

let workerSyncPromise = null;
async function syncFromMini365Worker(mode = 'live', manual = false) {
  const baseUrl = getWorkerUrl();
  if (!baseUrl) return { ok: false, reason: 'no_worker' };
  if (workerSyncState.loading && workerSyncPromise && !manual && mode === 'live') {
    return await workerSyncPromise;
  }
  workerSyncState.loading = true;
  workerSyncState.error = null;
  if (manual) render();
  const run = (async () => {
  try {
    const endpoint = `${baseUrl}/api/${mode === 'today' ? 'today' : 'live'}${manual ? '?force=1' : ''}`;
    const res = await fetch(endpoint);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.ok) throw new Error((data && data.error) || 'Invalid worker payload');

    const espnList = Array.isArray(data.espnMatches) ? data.espnMatches.map(normalizeWorkerMatch).filter(Boolean) : [];
    const apiFbList = Array.isArray(data.apiFootballMatches) ? data.apiFootballMatches.map(normalizeWorkerMatch).filter(Boolean) : [];

    // Group ESPN matches by league first
    const byLeague = {};
    espnList.forEach(m => {
      if (!byLeague[m.league]) byLeague[m.league] = [];
      byLeague[m.league].push(m);
    });
    Object.keys(byLeague).forEach(lg => {
      if (byLeague[lg].length) {
        if (['ipl', 'ucl', 'epl', 'laliga', 'uel'].includes(lg)) byLeague[lg][0].featured = true;
        LIVE_ESPN_MATCHES[lg] = byLeague[lg];
      }
    });

    // Overlay API-Football matches on top (adds Liga Leumit, Israel State Cup, and faster live clocks)
    apiFbList.forEach(fm => {
      if (!Array.isArray(LIVE_ESPN_MATCHES[fm.league])) LIVE_ESPN_MATCHES[fm.league] = [];
      const pool = LIVE_ESPN_MATCHES[fm.league];
      const fTs = fm.kickoffIso ? new Date(fm.kickoffIso).getTime() : 0;
      const idx = pool.findIndex(x =>
        (x.apiFootballId && x.apiFootballId === fm.apiFootballId) ||
        (normalizeTeamKey(x.home) === normalizeTeamKey(fm.home) &&
         normalizeTeamKey(x.away) === normalizeTeamKey(fm.away) &&
         (!fTs || !x.kickoffIso || Math.abs(new Date(x.kickoffIso).getTime() - fTs) < 10 * 86400000))
      );
      if (idx !== -1) {
        pool[idx] = { ...pool[idx], ...fm, id: pool[idx].id, espnEventId: pool[idx].espnEventId, espnSlug: pool[idx].espnSlug };
      } else {
        pool.push(fm);
      }
    });

    const prevMap = Object.fromEntries((state.matches || []).map(m => [m.id, m]));
    state.matches = mergeAllMatches(prevMap);
    checkLiveGoalAndBetNotifications(prevMap);
    autoSettleFinishedMatches();

    if (isAdminUser() && ui.cloudHydrated) {
      const changedMap = {};
      (state.matches || []).forEach(m => {
        if (!m || !m.fromWorker) return;
        const prev = prevMap[m.id];
        if (!prev || prev.kickoffIso !== m.kickoffIso || prev.status !== m.status || prev.homeScore !== m.homeScore || prev.awayScore !== m.awayScore || Boolean(prev.postponed) !== Boolean(m.postponed)) {
          changedMap[m.id] = m;
        }
      });
      if (Object.keys(changedMap).length > 0) saveCloudPatch({ matchesMap: changedMap });
    }

    if (!espnSyncState.autoRoundPicked && (ui.cloudHydrated || state.matches.some(m => m.fromEspn))) {
      ui.selectedRound = pickBestRound(state.matches, 'ipl', ui.selectedRound);
      ui.selectedUclRound = pickBestRound(state.matches, 'ucl', ui.selectedUclRound);
      ui.selectedEplRound = pickBestRound(state.matches, 'epl', ui.selectedEplRound || 16);
      ui.selectedLaligaRound = pickBestRound(state.matches, 'laliga', ui.selectedLaligaRound || 17);
      ui.selectedUelRound = pickBestRound(state.matches, 'uel', ui.selectedUelRound || 7);
      espnSyncState.autoRoundPicked = true;
    }

    const nowTs = Date.now();
    const nowLabel = new Date().toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    espnSyncState.lastSyncTs = nowTs;
    espnSyncState.lastSyncAt = nowLabel;
    espnSyncState.error = null;
    workerSyncState.ok = true;
    workerSyncState.lastSyncTs = nowTs;
    workerSyncState.lastSyncAt = nowLabel;
    workerSyncState.espnCount = espnList.length;
    workerSyncState.apiFbCount = apiFbList.length;
    
workerSyncState.apiFbConfigured = Boolean(data.apiFootballConfigured);

    if (data.quota) {
      if (data.quota.remaining !== null && data.quota.remaining !== undefined) apiFootballState.remaining = Number(data.quota.remaining);
      if (data.quota.limit) apiFootballState.limit = Number(data.quota.limit);
    }
    if (data.apiFootballError) apiFootballState.error = data.apiFootballError;
    saveLocalCache();
    if (manual) {
      const qTxt = apiFootballState.remaining !== null ? ` • נותרו ${apiFootballState.remaining}/${apiFootballState.limit} בקשות` : '';
      showToast(`☁️ Mini-365 Worker עודכן! (${espnList.length} ESPN + ${apiFbList.length} API-Football${qTxt})`, 'green');
    }
    return { ok: true, espnCount: espnList.length, apiFbCount: apiFbList.length };
  } catch (err) {
    workerSyncState.ok = false;
    workerSyncState.error = String(err && err.message || 'שגיאת Worker');
    if (manual) showToast(`שגיאת חיבור ל-Worker: ${workerSyncState.error} — עובר לגיבוי ESPN ישיר`, 'red');
    return { ok: false, error: workerSyncState.error };
  } finally {
    workerSyncState.loading = false;
    workerSyncPromise = null;
    render();
  }
  })();
  workerSyncPromise = run;
  return await run;
}

function getApiFootballKey() {
  try { return (localStorage.getItem(API_FOOTBALL_KEY_STORAGE) || '').trim(); } catch (e) { return ''; }
}

function setApiFootballKey(key) {
  const clean = String(key || '').trim();
  try {
    if (clean) localStorage.setItem(API_FOOTBALL_KEY_STORAGE, clean);
    else localStorage.removeItem(API_FOOTBALL_KEY_STORAGE);
  } catch (e) {}
  return clean;
}

const ALL_COMPETITION_IDS = ['ipl', 'leumit', 'ucl', 'epl', 'laliga', 'uel', 'il_cup', 'cdr', 'efl_cup', 'fa_cup'];
function getEnabledLeagues() {
  return (Array.isArray(state.enabledLeagues) && state.enabledLeagues.length) ? state.enabledLeagues : ALL_COMPETITION_IDS;
}

function getStandingsList(leagueId) {
  if (leagueId === 'leumit') return (LIVE_STANDINGS.leumit && LIVE_STANDINGS.leumit.length) ? LIVE_STANDINGS.leumit : LEUMIT_STANDINGS;
  if (leagueId === 'ucl') return (LIVE_STANDINGS.ucl && LIVE_STANDINGS.ucl.length) ? LIVE_STANDINGS.ucl : UCL_STANDINGS;
  if (leagueId === 'epl') return (LIVE_STANDINGS.epl && LIVE_STANDINGS.epl.length) ? LIVE_STANDINGS.epl : EPL_STANDINGS;
  if (leagueId === 'laliga') return (LIVE_STANDINGS.laliga && LIVE_STANDINGS.laliga.length) ? LIVE_STANDINGS.laliga : LALIGA_STANDINGS;
  if (leagueId === 'uel') return (LIVE_STANDINGS.uel && LIVE_STANDINGS.uel.length) ? LIVE_STANDINGS.uel : UEL_STANDINGS;
  return (LIVE_STANDINGS.ipl && LIVE_STANDINGS.ipl.length) ? LIVE_STANDINGS.ipl : LEAGUE_STANDINGS;
}

function mapEspnTeam(teamObj) {
  if (!teamObj) return 'קבוצה';
  const rawName = String(teamObj.displayName || teamObj.name || teamObj.shortDisplayName || '').trim();
  const key = rawName.toLowerCase();
  const shortKey = String(teamObj.shortDisplayName || '').trim().toLowerCase();
  const heb = ESPN_TEAM_HEB_MAP[key] || ESPN_TEAM_HEB_MAP[shortKey] || rawName;
  const logoUrl = teamObj.logo || (Array.isArray(teamObj.logos) && teamObj.logos[0] ? teamObj.logos[0].href : '');
  if (logoUrl && !TEAM_LOGOS[heb]) {
    TEAM_LOGOS[heb] = logoUrl;
  }
  if (!TEAM_COLORS[heb] && teamObj.color) {
    TEAM_COLORS[heb] = { bg: '#' + String(teamObj.color).replace('#', ''), abbr: heb.slice(0, 3) };
  }
  return heb;
}

function normalizeTeamKey(name) {
  const cleaned = String(name || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/["'״׳`´]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
  const aliases = {
    'בנפיקה': 'בנפיקה ליסבון',
    'זלצבורג': 'רד בול זלצבורג'
  };
  return aliases[cleaned] || cleaned;
}

function formatHebDateLabel(isoStr) {
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const weekdayMap = { Sun: 'ראשון', Mon: 'שני', Tue: 'שלישי', Wed: 'רביעי', Thu: 'חמישי', Fri: 'שישי', Sat: 'שבת' };
    const ilParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jerusalem',
      weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(d);
    const getP = (t) => (ilParts.find(p => p.type === t) || {}).value || '';
    const dayName = weekdayMap[getP('weekday')] || '';
    const hh = getP('hour') === '24' ? '00' : getP('hour');
    return `${dayName ? dayName + ' ' : ''}${getP('day')}.${getP('month')} • ${hh}:${getP('minute')}`;
  } catch (e) {
    return '';
  }
}

function getMatchDateLabel(match) {
  if (!match) return '';
  if (match.kickoffIso) {
    const formatted = formatHebDateLabel(match.kickoffIso);
    if (formatted) return formatted;
  }
  return match.dateLabel || '';
}

function espnDateRangeParam(daysBack, daysForward) {
  const fmtIl = (dt) => {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jerusalem',
        year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(dt);
      const getP = (t) => (parts.find(p => p.type === t) || {}).value || '';
      return `${getP('year')}${getP('month')}${getP('day')}`;
    } catch (e) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }
  };
  const now = Date.now();
  return `${fmtIl(new Date(now - daysBack * 86400000))}-${fmtIl(new Date(now + daysForward * 86400000))}`;
}

function computeDynamicOdds(homeTeam, awayTeam, leagueId) {
  const pool = getStandingsList(leagueId);
  const hPos = (pool.find(s => s.team === homeTeam) || {}).pos || Math.ceil(pool.length / 2);
  const aPos = (pool.find(s => s.team === awayTeam) || {}).pos || Math.ceil(pool.length / 2);
  const diff = aPos - hPos; // positive means home is higher ranked
  let hOdds = Math.max(1.25, Math.min(4.80, 2.25 - diff * 0.06));
  let aOdds = Math.max(1.30, Math.min(5.20, 2.85 + diff * 0.06));
  let dOdds = Math.max(2.90, Math.min(4.40, 3.30 + Math.abs(diff) * 0.03));
  const r2 = (n) => Number(n.toFixed(2));
  return {
    home: r2(hOdds),
    draw: r2(dOdds),
    away: r2(aOdds),
    bttsYes: 1.72,
    bttsNo: 2.02,
    over25: 1.78,
    under25: 1.98
  };
}

function parseEspnStandings(json, leagueId) {
  const children = (json && Array.isArray(json.children)) ? json.children : [];
  let entries = [];
  if (children.length) {
    children.forEach(ch => {
      const ce = ch && ch.standings && Array.isArray(ch.standings.entries) ? ch.standings.entries : [];
      entries = entries.concat(ce);
    });
  } else if (json && json.standings && Array.isArray(json.standings.entries)) {
    entries = json.standings.entries;
  }
  if (!entries.length) return null;
  const minTeams = leagueId === 'ucl' ? 36 : 14;
  if (entries.length < minTeams) return null;
  const espnSeason = Number((json && json.season && json.season.year) || (children[0] && children[0].standings && children[0].standings.season) || 0);
  if (espnSeason && espnSeason < 2026) return null;
  const getStat = (stats, names) => {
    if (!Array.isArray(stats)) return 0;
    for (const nm of names) {
      const f = stats.find(s => s.name === nm || s.abbreviation === nm);
      if (f && f.value !== undefined && f.value !== null) return Number(f.value) || 0;
    }
    return 0;
  };
  const fallbackPool = leagueId === 'ucl' ? UCL_STANDINGS : LEAGUE_STANDINGS;
  const parsed = entries.map((e, idx) => {
    const team = mapEspnTeam(e.team);
    const stats = e.stats || [];
    const pos = getStat(stats, ['rank']) || (idx + 1);
    const p = getStat(stats, ['gamesPlayed', 'GP']);
    const w = getStat(stats, ['wins', 'W']);
    const d = getStat(stats, ['ties', 'draws', 'D', 'T']);
    const l = getStat(stats, ['losses', 'L']);
    const gf = getStat(stats, ['pointsFor', 'GF', 'F']);
    const ga = getStat(stats, ['pointsAgainst', 'GA', 'A']);
    const gdVal = getStat(stats, ['pointDifferential', 'GD']) || (gf - ga);
    const pts = getStat(stats, ['points', 'PTS', 'P']);
    const fb = fallbackPool.find(x => x.team === team);
    return {
      pos,
      team,
      p,
      w,
      d,
      l,
      gf,
      ga,
      gd: gdVal > 0 ? `+${gdVal}` : `${gdVal}`,
      pts,
      form: (fb && fb.form) ? fb.form : ['נ', 'ת', 'נ', 'ה', 'נ'].slice(0, Math.min(5, Math.max(1, p)))
    };
  });
  const fallbackPoolMaxP = Math.max(...fallbackPool.map(x => Number(x.p) || 0), 0);
  const parsedMaxP = Math.max(...parsed.map(x => Number(x.p) || 0), 0);
  if (leagueId === 'ipl' && parsedMaxP > fallbackPoolMaxP + 10) return null;
  parsed.sort((a, b) => a.pos - b.pos);
  return parsed;
}

function parseEspnScoreboard(json, leagueId) {
  const events = (json && Array.isArray(json.events)) ? json.events : [];
  if (!events.length) return [];
  const sorted = [...events].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
  // Cluster events into rounds if ESPN week.number is absent
  let clusterIdx = 1;
  let prevTime = null;
  const baseRound = leagueId === 'ucl' ? 6 : 14;
  return sorted.map((ev) => {
    const comp = (ev.competitions && ev.competitions[0]) || {};
    const competitors = comp.competitors || [];
    const homeComp = competitors.find(c => c.homeAway === 'home') || competitors[0] || {};
    const awayComp = competitors.find(c => c.homeAway === 'away') || competitors[1] || {};
    const home = mapEspnTeam(homeComp.team);
    const away = mapEspnTeam(awayComp.team);
    const evTime = new Date(ev.date || 0).getTime();
    if (prevTime !== null && (evTime - prevTime) > 3.5 * 86400000) {
      clusterIdx += 1;
    }
    prevTime = evTime;
    const weekNum = Number(ev.week && ev.week.number) || (baseRound + clusterIdx - 1);
    const statusType = (ev.status && ev.status.type) || {};
    const stateType = String(statusType.state || 'pre').toLowerCase();
    const statusName = String(statusType.name || statusType.description || '').toUpperCase();
    const completed = Boolean(statusType.completed);
    const isPostponed = statusName.includes('POSTPONED') || statusName.includes('CANCELED') || statusName.includes('CANCELLED') || statusName.includes('SUSPENDED');
    const rawClock = String((ev.status && ev.status.displayClock) || '').trim();
    const isHalftime = statusName.includes('HALFTIME') || rawClock.toUpperCase() === 'HT';
    const status = (completed || stateType === 'post')
      ? 'finished'
      : (stateType === 'in' && !isPostponed ? 'live' : 'open');
    const homeScore = status !== 'open' && homeComp.score !== undefined ? Number(homeComp.score) : null;
    const awayScore = status !== 'open' && awayComp.score !== undefined ? Number(awayComp.score) : null;
    let minute = null;
    let displayClock = '';
    if (status === 'live') {
      if (isHalftime) {
        minute = 45;
        displayClock = 'מחצית';
      } else {
        const stoppageMatch = rawClock.match(/^(\d+)['′]?\s*\+\s*(\d+)/);
        const simpleMatch = rawClock.match(/^(\d+)/);
        if (stoppageMatch) {
          minute = Math.min(120, Math.max(1, parseInt(stoppageMatch[1], 10)));
          displayClock = `${stoppageMatch[1]}+${stoppageMatch[2]}′`;
        } else if (simpleMatch) {
          minute = Math.min(120, Math.max(1, parseInt(simpleMatch[1], 10)));
          displayClock = `${minute}′`;
        } else if (ev.status && Number.isFinite(Number(ev.status.clock)) && Number(ev.status.clock) > 0) {
          minute = Math.min(120, Math.max(1, Math.floor(Number(ev.status.clock) / 60)));
          displayClock = `${minute}′`;
        }
      }
    }
    const leagueIntelNames = {
      uel: 'הליגה האירופית',
      laliga: 'לה ליגה',
      epl: 'פרמייר ליג',
      ucl: 'ליגת האלופות',
      cdr: 'גביע המלך',
      efl_cup: 'גביע הליגה',
      fa_cup: 'FA Cup',
      ipl: 'ליגת העל'
    };
    return {
      id: `espn_${leagueId}_${ev.id}`,
      espnEventId: String(ev.id || ''),
      espnSlug: ({ ucl: 'uefa.champions', ipl: 'isr.1', epl: 'eng.1', laliga: 'esp.1', uel: 'uefa.europa', cdr: 'esp.copa_del_rey', efl_cup: 'eng.league_cup', fa_cup: 'eng.fa' })[leagueId] || '',
      league: leagueId,
      round: weekNum,
      home,
      away,
      kickoffIso: ev.date,
      dateLabel: formatHebDateLabel(ev.date),
      stadium: (comp.venue && comp.venue.fullName) ? comp.venue.fullName : '',
      featured: false,
      status,
      espnState: stateType,
      postponed: isPostponed,
      locked: status !== 'open',
      homeScore: Number.isFinite(homeScore) ? homeScore : null,
      awayScore: Number.isFinite(awayScore) ? awayScore : null,
      minute,
      displayClock,
      isHalftime,
      espnClockSyncedAt: status === 'live' ? Date.now() : null,
      espnSyncedAt: Date.now(),
      odds: computeDynamicOdds(home, away, leagueId),
      intel: `${leagueIntelNames[leagueId] || 'ליגת העל'} • מחזור ${weekNum}`,
      fromEspn: true
    };
  });
}


async function syncMatchInjuriesFromEspn() {
  const now = Date.now();
  const candidates = (state.matches || []).filter(m => {
    if (!m || m.status === 'finished' || m.manualInjuryOverride) return false;
    if (!m.espnEventId || !m.espnSlug) return false;
    if (m.injurySyncedAt && (now - m.injurySyncedAt) < 15 * 60 * 1000) return false;
    const ts = getMatchKickoffTs(m);
    return ts === Number.MAX_SAFE_INTEGER || (ts - now) <= 72 * 3600 * 1000;
  }).slice(0, 12);
  if (!candidates.length) return;

  const calcSide = (entry) => {
    const list = (entry && Array.isArray(entry.injuries)) ? entry.injuries : [];
    if (!list.length) return { level: 0, note: '' };
    let weight = 0;
    const names = [];
    list.forEach(item => {
      const st = String(item.status || (item.type && item.type.description) || '').toLowerCase();
      if (st.includes('out') || st.includes('suspend') || st.includes('injur')) weight += 1;
      else if (st.includes('doubt') || st.includes('question')) weight += 0.5;
      else weight += 0.5;
      const nm = item.athlete && (item.athlete.shortName || item.athlete.displayName);
      if (nm && names.length < 4) names.push(nm);
    });
    const level = weight <= 0 ? 0 : weight <= 2 ? 1 : weight <= 4 ? 2 : 3;
    const note = names.length ? `אוטומטי מ-ESPN (${list.length}): ${names.join(', ')}` : '';
    return { level, note };
  };

  const results = await Promise.allSettled(candidates.map(async (m) => {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${m.espnSlug}/summary?event=${encodeURIComponent(m.espnEventId)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return { match: m, injuries: Array.isArray(data && data.injuries) ? data.injuries : [] };
  }));

  const changedMap = {};
  results.forEach(r => {
    if (r.status !== 'fulfilled' || !r.value) return;
    const { match: m, injuries } = r.value;
    m.injurySyncedAt = Date.now();
    let homeEntry = injuries.find(e => mapEspnTeam(e.team) === m.home);
    let awayEntry = injuries.find(e => mapEspnTeam(e.team) === m.away);
    if (!homeEntry && !awayEntry && injuries.length === 2) {
      homeEntry = injuries[0];
      awayEntry = injuries[1];
    }
    const h = calcSide(homeEntry);
    const a = calcSide(awayEntry);
    const prev = m.injuryImpact || {};
    if (prev.homeLevel !== h.level || prev.awayLevel !== a.level || prev.homeNote !== h.note || prev.awayNote !== a.note) {
      m.injuryImpact = {
        homeLevel: h.level,
        awayLevel: a.level,
        homeNote: h.note,
        awayNote: a.note,
        source: 'espn_auto',
        updatedAt: new Date().toISOString()
      };
      changedMap[m.id] = m;
    }
  });

  if (Object.keys(changedMap).length > 0) {
    if (isAdminUser()) saveCloudPatch({ matchesMap: changedMap });
    else saveLocalCache();
    render();
  }
}

function isMatchPastUnresolved(match) {
  if (!match || match.status === 'finished' || match.status === 'live' || match.postponed) return false;
  if (!match.kickoffIso) return false;
  const ko = Date.parse(match.kickoffIso);
  return !isNaN(ko) && Date.now() >= (ko + 135 * 60 * 1000);
}

function pickBestRound(matches, leagueId, fallbackRound) {
  const pool = matches.filter(m => (m.league || 'ipl') === leagueId);
  if (!pool.length) return fallbackRound;
  const rounds = Array.from(new Set(pool.map(m => m.round))).sort((a, b) => a - b);
  const active = rounds.find(r => pool.some(m => m.round === r && m.status !== 'finished' && !isMatchPastUnresolved(m)));
  return active !== undefined ? active : rounds[rounds.length - 1];
}

function isFutureUnstartedMatch(match) {
  if (!match || !match.kickoffIso) return false;
  const t = new Date(match.kickoffIso).getTime();
  return !isNaN(t) && t > (Date.now() + 15 * 60 * 1000);
}

function mergeAllMatches(cloudMatchesObj) {
  const cloudMap = cloudMatchesObj || {};
  const mergeLeaguePool = (leagueId) => {
    const baseList = INITIAL_MATCHES.filter(m => (m.league || 'ipl') === leagueId);
    const liveList = (LIVE_ESPN_MATCHES && Array.isArray(LIVE_ESPN_MATCHES[leagueId])) ? LIVE_ESPN_MATCHES[leagueId] : [];
    if (!liveList.length) return baseList;
    const out = [...baseList];
    liveList.forEach(lm => {
      const lTs = lm.kickoffIso ? new Date(lm.kickoffIso).getTime() : 0;
      const lmHomeKey = normalizeTeamKey(lm.home);
      const lmAwayKey = normalizeTeamKey(lm.away);
      const idx = out.findIndex(bm => {
        if (bm.id === lm.id) return true;
        if (bm.espnEventId && lm.espnEventId && bm.espnEventId === lm.espnEventId) return true;
        if (normalizeTeamKey(bm.home) === lmHomeKey && normalizeTeamKey(bm.away) === lmAwayKey) {
          const bTs = bm.kickoffIso ? new Date(bm.kickoffIso).getTime() : 0;
          return !lTs || !bTs || Math.abs(bTs - lTs) < 10 * 86400000;
        }
        return false;
      });
      if (idx !== -1) {
        const bm = out[idx];
        const keepSeededFinished = bm.status === 'finished' && bm.homeScore !== null && bm.homeScore !== undefined && bm.awayScore !== null && bm.awayScore !== undefined && lm.status !== 'finished';
        out[idx] = {
          ...bm,
          ...lm,
          id: bm.id,
          round: bm.round || lm.round,
          featured: bm.featured || lm.featured,
          intel: bm.intel || lm.intel,
          odds: bm.odds || lm.odds,
          stadium: bm.stadium || lm.stadium,
          dateLabel: getMatchDateLabel(lm),
          injuryImpact: bm.injuryImpact || lm.injuryImpact,
          manualInjuryOverride: bm.manualInjuryOverride,
          injurySyncedAt: bm.injurySyncedAt,
          ...(keepSeededFinished ? { status: bm.status, homeScore: bm.homeScore, awayScore: bm.awayScore, locked: true } : {})
        };
      } else {
        out.push({ ...lm, dateLabel: getMatchDateLabel(lm) });
      }
    });
    return out;
  };
  const combined = ALL_COMPETITION_IDS.flatMap(mergeLeaguePool);
  // Preserve any match that already has user bets even if not in current window
  const betMatchIds = new Set((state.bets || []).map(b => b.matchId));
  (state.matches || []).forEach(m => {
    if (betMatchIds.has(m.id) && !combined.some(x => x.id === m.id)) {
      combined.push(m);
    }
  });
  return combined.map(m => {
    const cm = cloudMap[m.id];
    const baseOpen = (cm && cm.openingOdds) || m.openingOdds || (m.odds ? { home: m.odds.home, draw: m.odds.draw, away: m.odds.away } : null);
    if (!cm) {
      return { ...m, dateLabel: getMatchDateLabel(m), ...(baseOpen ? { openingOdds: baseOpen } : {}) };
    }
    const mHasFinishedScore = m.status === 'finished' && m.homeScore !== null && m.homeScore !== undefined && m.awayScore !== null && m.awayScore !== undefined;
    const cmHasFinishedScore = cm.status === 'finished' && cm.homeScore !== null && cm.homeScore !== undefined && cm.awayScore !== null && cm.awayScore !== undefined;

    // If ESPN or INITIAL_MATCHES has a verified finished score, always override a stale open/live cloud doc
    if (mHasFinishedScore && !cmHasFinishedScore) {
      return { ...cm, ...m, dateLabel: getMatchDateLabel(m), openingOdds: baseOpen };
    }

    // When fresh ESPN data is loaded in this session, ESPN is authoritative for kickoff time, status, and live score
    // so stale Firestore snapshots never overwrite freshly synced ESPN times/clocks.
    if (m.fromEspn) {
      if (cmHasFinishedScore && !mHasFinishedScore) {
        return {
          ...m,
          ...cm,
          espnEventId: m.espnEventId || cm.espnEventId,
          espnSlug: m.espnSlug || cm.espnSlug,
          espnSyncedAt: m.espnSyncedAt || cm.espnSyncedAt,
          kickoffIso: m.kickoffIso || cm.kickoffIso,
          dateLabel: getMatchDateLabel({ kickoffIso: m.kickoffIso || cm.kickoffIso, dateLabel: cm.dateLabel }),
          openingOdds: baseOpen
        };
      }
      const scoutActiveNewer = Boolean(
        cm.scoutUpdatedAt &&
        (Date.now() - cm.scoutUpdatedAt) < 3 * 60 * 1000 &&
        cm.scoutUpdatedAt >= ((m.espnSyncedAt || 0) - 90000)
      );
      const manualLiveNewer = Boolean(
        scoutActiveNewer ||
        (cm.manualLiveUpdatedAt &&
         cm.manualLiveUpdatedAt > (m.espnSyncedAt || 0) &&
         cm.status === 'live' &&
         !isFutureUnstartedMatch(m))
      );
      const mergedEspn = {
        ...cm,
        ...m,
        openingOdds: baseOpen,
        manualLock: Boolean(cm.manualLock),
        injuryImpact: cm.manualInjuryOverride ? cm.injuryImpact : (m.injuryImpact || cm.injuryImpact),
        manualInjuryOverride: Boolean(cm.manualInjuryOverride),
        injurySyncedAt: m.injurySyncedAt || cm.injurySyncedAt,
        liveStats: m.liveStats || cm.liveStats || null,
        keyEvents: (Array.isArray(m.keyEvents) && m.keyEvents.length) ? m.keyEvents : (cm.keyEvents || []),
        settled: cm.settled,
        settledAt: cm.settledAt,
        dateLabel: getMatchDateLabel(m)
      };
      if (scoutActiveNewer) {
        mergedEspn.status = cm.status;
        mergedEspn.homeScore = cm.homeScore;
        mergedEspn.awayScore = cm.awayScore;
        mergedEspn.minute = cm.minute;
        mergedEspn.displayClock = cm.displayClock || (cm.minute ? `${cm.minute}′` : '');
        mergedEspn.isHalftime = Boolean(cm.isHalftime);
        mergedEspn.liveStats = cm.liveStats || mergedEspn.liveStats;
        mergedEspn.keyEvents = cm.keyEvents || mergedEspn.keyEvents;
        mergedEspn.scoutUpdatedAt = cm.scoutUpdatedAt;
        mergedEspn.espnClockSyncedAt = cm.espnClockSyncedAt || cm.scoutUpdatedAt;
        mergedEspn.manualLiveUpdatedAt = cm.manualLiveUpdatedAt || cm.scoutUpdatedAt;
      } else if (manualLiveNewer) {
        mergedEspn.status = 'live';
        mergedEspn.homeScore = cm.homeScore;
        mergedEspn.awayScore = cm.awayScore;
        mergedEspn.minute = cm.minute;
        mergedEspn.displayClock = cm.displayClock || (cm.minute ? `${cm.minute}′` : '');
        mergedEspn.manualLiveUpdatedAt = cm.manualLiveUpdatedAt;
      } else if (m.status === 'open') {
        mergedEspn.status = 'open';
        mergedEspn.locked = Boolean(cm.manualLock);
        mergedEspn.homeScore = null;
        mergedEspn.awayScore = null;
        mergedEspn.minute = null;
        mergedEspn.displayClock = '';
      }
      return mergedEspn;
    }

    const merged = { ...m, ...cm, openingOdds: baseOpen };
    merged.dateLabel = getMatchDateLabel(merged);
    if (m.status === 'open' && isFutureUnstartedMatch(m) && merged.status === 'live') {
      return {
        ...merged,
        status: 'open',
        locked: false,
        manualLock: false,
        homeScore: null,
        awayScore: null,
        minute: null,
        displayClock: ''
      };
    }
    return merged;
  });
}

async function syncLiveEspnData(manual = false) {
  // Prefer Mini-365 Cloudflare Worker if configured (gives all friends cached ESPN + API-Football in 1 call!)
  if (getWorkerUrl()) {
    const wRes = await syncFromMini365Worker('live', manual);
    if (wRes && wRes.ok && (wRes.espnCount > 0 || wRes.apiFbCount > 0)) return;
  }
  if (espnSyncState.loading) return;
  espnSyncState.loading = true;
  espnSyncState.error = null;
  if (manual) render();
  try {
    const uclRange = espnDateRangeParam(14, 50);
    const iplRange = espnDateRangeParam(14, 45);
    const eplRange = espnDateRangeParam(10, 35);
    const laligaRange = espnDateRangeParam(10, 35);
    const urls = {
      uclScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=${uclRange}`,
      uclStand: `https://site.api.espn.com/apis/v2/sports/soccer/uefa.champions/standings`,
      iplScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/isr.1/scoreboard?dates=${iplRange}`,
      iplStand: `https://site.api.espn.com/apis/v2/sports/soccer/isr.1/standings?season=2026`,
      eplScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=${eplRange}`,
      eplStand: `https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings?season=2026`,
      laligaScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard?dates=${laligaRange}`,
      laligaStand: `https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings?season=2026`,
      uelScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.europa/scoreboard?dates=${uclRange}`,
      uelStand: `https://site.api.espn.com/apis/v2/sports/soccer/uefa.europa/standings`,
      cdrScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/esp.copa_del_rey/scoreboard?dates=${eplRange}`,
      eflScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.league_cup/scoreboard?dates=${eplRange}`,
      faScores: `https://site.api.espn.com/apis/site/v2/sports/soccer/eng.fa/scoreboard?dates=${uclRange}`
    };
    const [uclScRes, uclStRes, iplScRes, iplStRes, eplScRes, eplStRes, laligaScRes, laligaStRes, uelScRes, uelStRes, cdrScRes, eflScRes, faScRes] = await Promise.allSettled([
      fetch(urls.uclScores).then(r => r.ok ? r.json() : null),
      fetch(urls.uclStand).then(r => r.ok ? r.json() : null),
      fetch(urls.iplScores).then(r => r.ok ? r.json() : null),
      fetch(urls.iplStand).then(r => r.ok ? r.json() : null),
      fetch(urls.eplScores).then(r => r.ok ? r.json() : null),
      fetch(urls.eplStand).then(r => r.ok ? r.json() : null),
      fetch(urls.laligaScores).then(r => r.ok ? r.json() : null),
      fetch(urls.laligaStand).then(r => r.ok ? r.json() : null),
      fetch(urls.uelScores).then(r => r.ok ? r.json() : null),
      fetch(urls.uelStand).then(r => r.ok ? r.json() : null),
      fetch(urls.cdrScores).then(r => r.ok ? r.json() : null),
      fetch(urls.eflScores).then(r => r.ok ? r.json() : null),
      fetch(urls.faScores).then(r => r.ok ? r.json() : null)
    ]);
    if (uclStRes.status === 'fulfilled' && uclStRes.value) {
      const parsed = parseEspnStandings(uclStRes.value, 'ucl');
      if (parsed && parsed.length) LIVE_STANDINGS.ucl = parsed;
    }
    if (iplStRes.status === 'fulfilled' && iplStRes.value) {
      const parsed = parseEspnStandings(iplStRes.value, 'ipl');
      if (parsed && parsed.length) LIVE_STANDINGS.ipl = parsed;
    }
    if (uclScRes.status === 'fulfilled' && uclScRes.value) {
      const parsed = parseEspnScoreboard(uclScRes.value, 'ucl');
      if (parsed.length) {
        parsed[0].featured = true;
        LIVE_ESPN_MATCHES.ucl = parsed;
        espnSyncState.uclCount = parsed.length;
      }
    }
    if (iplScRes.status === 'fulfilled' && iplScRes.value) {
      const parsed = parseEspnScoreboard(iplScRes.value, 'ipl');
      if (parsed.length) {
        parsed[0].featured = true;
        LIVE_ESPN_MATCHES.ipl = parsed;
        espnSyncState.iplCount = parsed.length;
      }
    }
    if (eplStRes.status === 'fulfilled' && eplStRes.value) {
      const parsed = parseEspnStandings(eplStRes.value, 'epl');
      if (parsed && parsed.length) LIVE_STANDINGS.epl = parsed;
    }
    if (eplScRes.status === 'fulfilled' && eplScRes.value) {
      const parsed = parseEspnScoreboard(eplScRes.value, 'epl');
      if (parsed.length) {
        parsed[0].featured = true;
        LIVE_ESPN_MATCHES.epl = parsed;
        espnSyncState.eplCount = parsed.length;
      }
    }
    if (laligaStRes.status === 'fulfilled' && laligaStRes.value) {
      const parsed = parseEspnStandings(laligaStRes.value, 'laliga');
      if (parsed && parsed.length) LIVE_STANDINGS.laliga = parsed;
    }
    if (laligaScRes.status === 'fulfilled' && laligaScRes.value) {
      const parsed = parseEspnScoreboard(laligaScRes.value, 'laliga');
      if (parsed.length) {
        parsed[0].featured = true;
        LIVE_ESPN_MATCHES.laliga = parsed;
        espnSyncState.laligaCount = parsed.length;
      }
    }
    if (uelStRes.status === 'fulfilled' && uelStRes.value) {
      const parsed = parseEspnStandings(uelStRes.value, 'uel');
      if (parsed && parsed.length) LIVE_STANDINGS.uel = parsed;
    }
    if (uelScRes.status === 'fulfilled' && uelScRes.value) {
      const parsed = parseEspnScoreboard(uelScRes.value, 'uel');
      if (parsed.length) {
        parsed[0].featured = true;
        LIVE_ESPN_MATCHES.uel = parsed;
        espnSyncState.uelCount = parsed.length;
      }
    }
    if (cdrScRes.status === 'fulfilled' && cdrScRes.value) {
      const parsed = parseEspnScoreboard(cdrScRes.value, 'cdr');
      if (parsed.length) { LIVE_ESPN_MATCHES.cdr = parsed; }
    }
    if (eflScRes.status === 'fulfilled' && eflScRes.value) {
      const parsed = parseEspnScoreboard(eflScRes.value, 'efl_cup');
      if (parsed.length) { LIVE_ESPN_MATCHES.efl_cup = parsed; }
    }
    if (faScRes.status === 'fulfilled' && faScRes.value) {
      const parsed = parseEspnScoreboard(faScRes.value, 'fa_cup');
      if (parsed.length) { LIVE_ESPN_MATCHES.fa_cup = parsed; }
    }
    const prevMap = Object.fromEntries((state.matches || []).map(m => [m.id, m]));
    state.matches = mergeAllMatches(prevMap);
    checkLiveGoalAndBetNotifications(prevMap);
    autoSettleFinishedMatches();
    syncMatchInjuriesFromEspn();
    // Persist meaningful ESPN schedule/status/score changes to Firestore when admin syncs
    if (isAdminUser() && ui.cloudHydrated) {
      const espnChangedMap = {};
      (state.matches || []).forEach(m => {
        if (!m || !m.fromEspn) return;
        const prev = prevMap[m.id];
        if (!prev || prev.kickoffIso !== m.kickoffIso || prev.status !== m.status || prev.homeScore !== m.homeScore || prev.awayScore !== m.awayScore || Boolean(prev.postponed) !== Boolean(m.postponed)) {
          espnChangedMap[m.id] = m;
        }
      });
      if (Object.keys(espnChangedMap).length > 0) {
        saveCloudPatch({ matchesMap: espnChangedMap });
      }
    }
    if (!espnSyncState.autoRoundPicked && (ui.cloudHydrated || state.matches.some(m => m.fromEspn))) {
      ui.selectedRound = pickBestRound(state.matches, 'ipl', ui.selectedRound);
      ui.selectedUclRound = pickBestRound(state.matches, 'ucl', ui.selectedUclRound);
      ui.selectedEplRound = pickBestRound(state.matches, 'epl', ui.selectedEplRound || 16);
      ui.selectedLaligaRound = pickBestRound(state.matches, 'laliga', ui.selectedLaligaRound || 17);
      ui.selectedUelRound = pickBestRound(state.matches, 'uel', ui.selectedUelRound || 7);
      espnSyncState.autoRoundPicked = true;
    }
    espnSyncState.lastSyncTs = Date.now();
    espnSyncState.lastSyncAt = new Date().toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    saveLocalCache();
    if (manual) showToast('המחזורים והטבלאות עודכנו מהרשת בהצלחה! ⚽', 'green');
  } catch (err) {
    espnSyncState.error = 'שגיאת סנכרון';
    if (manual) showToast('לא הצלחנו להתחבר ל-ESPN כרגע — מוצג גיבוי מקומי', 'red');
  } finally {
    espnSyncState.loading = false;
    render();
  }
}

// Secondary Live Turbo Engine: API-Football (api-sports.io — Free 100 req/day, covers Liga Leumit & Israel State Cup + Europe)
function mapApiFootballTeam(teamObj) {
  if (!teamObj) return 'קבוצה';
  const rawName = String(teamObj.name || '').trim();
  const key = rawName.toLowerCase();
  const asciiKey = rawName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const heb = ESPN_TEAM_HEB_MAP[key] || ESPN_TEAM_HEB_MAP[asciiKey] || rawName;
  if (teamObj.logo && !TEAM_LOGOS[heb]) {
    TEAM_LOGOS[heb] = teamObj.logo;
  }
  return heb;
}

function parseApiFootballFixtures(json) {
  const list = (json && Array.isArray(json.response)) ? json.response : [];
  if (!list.length) return [];
  const FINISHED_CODES = new Set(['FT', 'AET', 'PEN']);
  const LIVE_CODES = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE']);
  const POSTPONED_CODES = new Set(['PST', 'CANC', 'ABD', 'SUSP', 'INT', 'AWD', 'WO']);
  const leagueIntelNames = {
    ipl: 'ליגת העל', leumit: 'ליגה לאומית', il_cup: 'גביע המדינה',
    ucl: 'ליגת האלופות', uel: 'הליגה האירופית', epl: 'פרמייר ליג',
    laliga: 'לה ליגה', cdr: 'גביע המלך', efl_cup: 'גביע הליגה', fa_cup: 'FA Cup'
  };
  const now = Date.now();
  const out = [];
  list.forEach(item => {
    const lgIdNum = Number(item && item.league && item.league.id);
    const leagueId = API_FOOTBALL_LEAGUE_MAP[lgIdNum];
    if (!leagueId) return;
    const fx = item.fixture || {};
    const st = fx.status || {};
    const shortCode = String(st.short || 'NS').toUpperCase();
    const isFinished = FINISHED_CODES.has(shortCode);
    const isLive = LIVE_CODES.has(shortCode);
    const isPostponed = POSTPONED_CODES.has(shortCode);
    const isHalftime = shortCode === 'HT';
    const status = isFinished ? 'finished' : (isLive ? 'live' : 'open');
    const home = mapApiFootballTeam(item.teams && item.teams.home);
    const away = mapApiFootballTeam(item.teams && item.teams.away);
    const roundMatch = String((item.league && item.league.round) || '').match(/(\d+)/);
    const roundNum = roundMatch ? Number(roundMatch[1]) : 1;
    const elapsed = Number(st.elapsed);
    const extra = Number(st.extra);
    let minute = null;
    let displayClock = '';
    if (status === 'live') {
      if (isHalftime) {
        minute = 45;
        displayClock = 'מחצית';
      } else if (Number.isFinite(elapsed) && elapsed > 0) {
        minute = Math.min(120, Math.max(1, elapsed));
        displayClock = (Number.isFinite(extra) && extra > 0) ? `${minute}+${extra}′` : `${minute}′`;
      }
    }
    const hsRaw = item.goals && item.goals.home;
    const asRaw = item.goals && item.goals.away;
    const homeScore = (status !== 'open' && hsRaw !== null && hsRaw !== undefined) ? Number(hsRaw) : null;
    const awayScore = (status !== 'open' && asRaw !== null && asRaw !== undefined) ? Number(asRaw) : null;
    out.push({
      id: `apifb_${leagueId}_${fx.id}`,
      apiFootballId: String(fx.id || ''),
      league: leagueId,
      round: roundNum,
      home,
      away,
      kickoffIso: fx.date,
      dateLabel: formatHebDateLabel(fx.date),
      stadium: (fx.venue && fx.venue.name) ? fx.venue.name : '',
      featured: false,
      status,
      espnState: status === 'finished' ? 'post' : (status === 'live' ? 'in' : 'pre'),
      postponed: isPostponed,
      locked: status !== 'open',
      homeScore: Number.isFinite(homeScore) ? homeScore : null,
      awayScore: Number.isFinite(awayScore) ? awayScore : null,
      minute,
      displayClock,
      isHalftime,
      espnClockSyncedAt: status === 'live' ? now : null,
      espnSyncedAt: now,
      odds: computeDynamicOdds(home, away, leagueId),
      intel: `${leagueIntelNames[leagueId] || leagueId} • מחזור ${roundNum}`,
      fromEspn: true,
      fromApiFootball: true
    });
  });
  return out;
}

async function syncApiFootballData(mode = 'live', manual = false) {
  const key = getApiFootballKey();
  if (!key) {
    if (manual) showToast('הדבק קודם מפתח חינמי של API-Football בלשונית "סנכרון וחיבורים" באדמין', 'red');
    return { ok: false, reason: 'no_key' };
  }
  if (apiFootballState.loading) return { ok: false, reason: 'busy' };
  if (!manual && apiFootballState.remaining !== null && apiFootballState.remaining <= 10) {
    return { ok: false, reason: 'quota_guard' };
  }
  apiFootballState.loading = true;
  apiFootballState.error = null;
  if (manual) render();
  try {
    const todayKey = getJerusalemDateKey(new Date());
    const url = mode === 'today'
      ? `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(todayKey)}&timezone=Asia%2FJerusalem`
      : `https://v3.football.api-sports.io/fixtures?live=all`;
    const res = await fetch(url, {
      headers: { 'x-apisports-key': key }
    });
    const remHdr = res.headers.get('x-ratelimit-requests-remaining');
    const limHdr = res.headers.get('x-ratelimit-requests-limit');
    if (remHdr !== null && remHdr !== '') apiFootballState.remaining = Number(remHdr);
    if (limHdr !== null && limHdr !== '') apiFootballState.limit = Number(limHdr);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json && json.errors && Object.keys(json.errors).length > 0) {
      const firstErr = Object.values(json.errors)[0];
      throw new Error(String(firstErr));
    }
    const parsed = parseApiFootballFixtures(json);
    apiFootballState.matchedCount = parsed.length;
    apiFootballState.lastSyncTs = Date.now();
    apiFootballState.lastSyncAt = new Date().toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (parsed.length > 0) {
      // Merge API-Football fixtures into LIVE_ESPN_MATCHES per league (preferring API-Football for live clocks & Leumit/Cup)
      parsed.forEach(fm => {
        if (!Array.isArray(LIVE_ESPN_MATCHES[fm.league])) LIVE_ESPN_MATCHES[fm.league] = [];
        const pool = LIVE_ESPN_MATCHES[fm.league];
        const fTs = fm.kickoffIso ? new Date(fm.kickoffIso).getTime() : 0;
        const idx = pool.findIndex(x =>
          (x.apiFootballId && x.apiFootballId === fm.apiFootballId) ||
          (normalizeTeamKey(x.home) === normalizeTeamKey(fm.home) &&
           normalizeTeamKey(x.away) === normalizeTeamKey(fm.away) &&
           (!fTs || !x.kickoffIso || Math.abs(new Date(x.kickoffIso).getTime() - fTs) < 10 * 86400000))
        );
        if (idx !== -1) {
          pool[idx] = { ...pool[idx], ...fm, id: pool[idx].id, espnEventId: pool[idx].espnEventId, espnSlug: pool[idx].espnSlug };
        } else {
          pool.push(fm);
        }
      });

      const prevMap = Object.fromEntries((state.matches || []).map(m => [m.id, m]));
      state.matches = mergeAllMatches(prevMap);
      checkLiveGoalAndBetNotifications(prevMap);
      autoSettleFinishedMatches();

      // Broadcast API-Football updates to Firestore so ALL friends in the league get Leumit/Cup & fast live scores!
      if (ui.cloudHydrated && ui.currentUser && !ui.currentUser.isLocal) {
        const changedMap = {};
        (state.matches || []).forEach(m => {
          if (!m || !m.fromApiFootball) return;
          const prev = prevMap[m.id];
          if (!prev || prev.kickoffIso !== m.kickoffIso || prev.status !== m.status || prev.homeScore !== m.homeScore || prev.awayScore !== m.awayScore || prev.minute !== m.minute) {
            changedMap[m.id] = m;
          }
        });
        if (Object.keys(changedMap).length > 0) {
          saveCloudPatch({ matchesMap: changedMap });
        }
      }
      saveLocalCache();
    }
    if (manual) {
      const remTxt = apiFootballState.remaining !== null ? ` (נותרו ${apiFootballState.remaining}/${apiFootballState.limit} בקשות היום)` : '';
      showToast(`⚡ API-Football מסונכרן! נמצאו ${parsed.length} משחקים רלוונטיים${remTxt}`, 'green');
    }
    return { ok: true, count: parsed.length };
  } catch (err) {
    apiFootballState.error = String(err && err.message || 'שגיאת חיבור');
    if (manual) showToast(`שגיאה ב-API-Football: ${apiFootballState.error}`, 'red');
    return { ok: false, error: apiFootballState.error };
  } finally {
    apiFootballState.loading = false;
    render();
  }
}

