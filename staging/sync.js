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

const LEAGUE_365_COMP_MAP = {
  ipl: { cid: 42, slug: 'premier-league' },
  leumit: { cid: 43, slug: 'national-league' },
  il_cup: { cid: 49, slug: 'fa-cup' },
  ucl: { cid: 572, slug: 'uefa-champions-league' },
  uel: { cid: 573, slug: 'uefa-europa-league' },
  epl: { cid: 7, slug: 'premier-league' },
  laliga: { cid: 11, slug: 'laliga' },
  cdr: { cid: 13, slug: 'copa-del-rey' },
  efl_cup: { cid: 9, slug: 'efl-cup' },
  fa_cup: { cid: 8, slug: 'fa-cup' }
};
const CID_TO_LEAGUE_365 = Object.fromEntries(Object.entries(LEAGUE_365_COMP_MAP).map(([lg, info]) => [info.cid, lg]));
const URL365_CACHE_STORAGE_KEY = 'staging_rs_365_url_cache_v2';
const GAME_365_URL_CACHE = {};
const TEAM_PAIR_365_URL_CACHE = {};
let last365HydrateTs = 0;
let hydrate365InFlight = false;

(function load365UrlCacheFromStorage() {
  try {
    const raw = localStorage.getItem(URL365_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.ts || (Date.now() - parsed.ts) > 12 * 3600 * 1000) return;
    if (parsed.byId && typeof parsed.byId === 'object') {
      Object.entries(parsed.byId).forEach(([k, v]) => {
        if (k && typeof v === 'string' && v.includes('/football/match/') && !v.includes('/match-1-2-')) {
          GAME_365_URL_CACHE[k] = v;
        }
      });
    }
    if (parsed.byPair && typeof parsed.byPair === 'object') {
      Object.entries(parsed.byPair).forEach(([k, v]) => {
        if (k && typeof v === 'string' && v.includes('/football/match/') && !v.includes('/match-1-2-')) {
          TEAM_PAIR_365_URL_CACHE[k] = v;
        }
      });
    }
  } catch (e) {}
})();

function save365UrlCacheToStorage() {
  try {
    localStorage.setItem(URL365_CACHE_STORAGE_KEY, JSON.stringify({
      ts: Date.now(),
      byId: GAME_365_URL_CACHE,
      byPair: TEAM_PAIR_365_URL_CACHE
    }));
  } catch (e) {}
}

function make365TeamPairKey(league, homeName, awayName) {
  if (!homeName || !awayName) return '';
  const hk = typeof normalizeTeamKey === 'function' ? normalizeTeamKey(homeName) : String(homeName).trim().toLowerCase();
  const ak = typeof normalizeTeamKey === 'function' ? normalizeTeamKey(awayName) : String(awayName).trim().toLowerCase();
  if (!hk || !ak) return '';
  return `${league || 'ipl'}|${hk}|${ak}`;
}

function isExact365MatchUrl(url) {
  return Boolean(url && typeof url === 'string' && url.includes('/football/match/') && !url.includes('/match-1-2-'));
}

function build365ScoresUrlFromGame(gameObj, compSlugById = {}) {
  if (!gameObj || !gameObj.id) return '';
  const cid = Number(gameObj.competitionId || 0);
  const hc = gameObj.homeCompetitor || {};
  const ac = gameObj.awayCompetitor || {};
  const compSlug = compSlugById[cid]
    || (Object.values(LEAGUE_365_COMP_MAP).find(x => x.cid === cid) || {}).slug
    || 'football';
  const hId = Number(hc.id || 0);
  const aId = Number(ac.id || 0);
  const hSlug = String(hc.nameForURL || '').trim();
  const aSlug = String(ac.nameForURL || '').trim();
  if (cid && hId && aId && hSlug && aSlug) {
    // 365Scores canonical match path: team slugs sorted alphabetically + team IDs sorted ascending + compId + #id=gameId
    const slugs = [hSlug, aSlug].sort((a, b) => a.localeCompare(b, 'en'));
    const ids = [hId, aId].sort((a, b) => a - b);
    return `https://www.365scores.com/he/football/match/${compSlug}-${cid}/${slugs[0]}-${slugs[1]}-${ids[0]}-${ids[1]}-${cid}#id=${gameObj.id}`;
  }
  if (cid) {
    return `https://www.365scores.com/he/football/league/${compSlug}-${cid}`;
  }
  return `https://www.365scores.com/he/football`;
}

function getExact365MatchUrlIfCached(match) {
  if (!match) return '';
  const gid = String(match.game365Id || (String(match.espnEventId || '').startsWith('365_') ? String(match.espnEventId).slice(4) : '') || '').trim();
  if (gid && isExact365MatchUrl(GAME_365_URL_CACHE[gid])) return GAME_365_URL_CACHE[gid];
  if (isExact365MatchUrl(match.url365)) return match.url365;
  const pk = make365TeamPairKey(match.league, match.home, match.away);
  if (pk && isExact365MatchUrl(TEAM_PAIR_365_URL_CACHE[pk])) return TEAM_PAIR_365_URL_CACHE[pk];
  return '';
}

function get365ScoresMatchUrl(match) {
  if (!match) return 'https://www.365scores.com/he/football';
  const exact = getExact365MatchUrlIfCached(match);
  if (exact) return exact;
  const comp = LEAGUE_365_COMP_MAP[match.league || 'ipl'] || { cid: 42, slug: 'premier-league' };
  return `https://www.365scores.com/he/football/league/${comp.slug}-${comp.cid}`;
}

async function hydrate365ScoresMatchLinks(force = false) {
  const now = Date.now();
  if (hydrate365InFlight || (!force && now - last365HydrateTs < 10 * 60 * 1000)) return;
  hydrate365InFlight = true;
  try {
    const cids = Object.values(LEAGUE_365_COMP_MAP).map(x => x.cid);
    const common = 'appTypeId=5&langId=2&timezoneName=Asia/Jerusalem';
    let updated = 0;

    // Fetch each competition individually in parallel so 365Scores API never truncates the response
    await Promise.allSettled(cids.map(async (cid) => {
      const [curRes, fixRes] = await Promise.allSettled([
        fetch(`https://webws.365scores.com/web/games/current/?${common}&competitions=${cid}`).then(r => r.ok ? r.json() : null),
        fetch(`https://webws.365scores.com/web/games/fixtures/?${common}&competitions=${cid}`).then(r => r.ok ? r.json() : null)
      ]);
      [curRes, fixRes].forEach(res => {
        if (res.status !== 'fulfilled' || !res.value) return;
        const compsById = {};
        (res.value.competitions || []).forEach(c => {
          if (c && c.id && c.nameForURL) compsById[Number(c.id)] = c.nameForURL;
        });
        (res.value.games || []).forEach(g => {
          if (!g || !g.id) return;
          const url = build365ScoresUrlFromGame(g, compsById);
          if (!isExact365MatchUrl(url)) return;
          const gid = String(g.id);
          if (GAME_365_URL_CACHE[gid] !== url) {
            GAME_365_URL_CACHE[gid] = url;
            updated++;
          }
          const lg = CID_TO_LEAGUE_365[Number(g.competitionId || cid)] || '';
          const hcName = g.homeCompetitor && g.homeCompetitor.name;
          const acName = g.awayCompetitor && g.awayCompetitor.name;
          if (lg && hcName && acName) {
            const mappedH = typeof mapApiFootballTeam === 'function' ? mapApiFootballTeam({ name: hcName }) : hcName;
            const mappedA = typeof mapApiFootballTeam === 'function' ? mapApiFootballTeam({ name: acName }) : acName;
            const pk1 = make365TeamPairKey(lg, mappedH, mappedA);
            const pk2 = make365TeamPairKey(lg, hcName, acName);
            if (pk1 && (!TEAM_PAIR_365_URL_CACHE[pk1] || g.statusGroup !== 4)) TEAM_PAIR_365_URL_CACHE[pk1] = url;
            if (pk2 && (!TEAM_PAIR_365_URL_CACHE[pk2] || g.statusGroup !== 4)) TEAM_PAIR_365_URL_CACHE[pk2] = url;
          }
        });
      });
    }));

    last365HydrateTs = Date.now();
    if (updated > 0) save365UrlCacheToStorage();

    if (typeof state !== 'undefined' && Array.isArray(state.matches)) {
      let touched = false;
      state.matches.forEach(m => {
        const exact = getExact365MatchUrlIfCached(m);
        if (exact && m.url365 !== exact) {
          m.url365 = exact;
          touched = true;
        } else if (m.url365 && !isExact365MatchUrl(m.url365)) {
          m.url365 = '';
          touched = true;
        }
      });
      if (touched && typeof render === 'function') render();
    }
  } catch (e) {} finally {
    hydrate365InFlight = false;
  }
}

function open365ScoresMatch(matchId, event) {
  const match = (typeof state !== 'undefined' && Array.isArray(state.matches))
    ? state.matches.find(m => m.id === matchId)
    : null;
  if (!match) return true;
  const cachedExact = getExact365MatchUrlIfCached(match);
  const isMobileUA = /iPhone|iPad|iPod|Android/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
  // Mobile: a direct tap triggers the 365Scores app universal link, which opens the app home instead of the match.
  // Navigate programmatically (opens the exact match page in the browser) to avoid that.
  if (cachedExact && isMobileUA) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    let w = null;
    try { w = window.open('about:blank', '_blank'); } catch (e) {}
    if (w && !w.closed) { try { w.location.replace(cachedExact); return false; } catch (e) {} }
    window.location.href = cachedExact;
    return false;
  }
  if (cachedExact) return true;
  const gid = String(match.game365Id || (String(match.espnEventId || '').startsWith('365_') ? String(match.espnEventId).slice(4) : '') || '').trim();
  if (!gid) return true;
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  const fallbackLeagueUrl = get365ScoresMatchUrl(match);
  // Open same-origin about:blank synchronously so iOS Safari allows setting location after fetch without cross-origin blocking
  let win = null;
  try { win = window.open('about:blank', '_blank'); } catch (e) {}
  fetch(`https://webws.365scores.com/web/game/?appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&gameId=${encodeURIComponent(gid)}`)
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      const g = data && data.game;
      const exact = g ? build365ScoresUrlFromGame(g) : '';
      const finalUrl = isExact365MatchUrl(exact) ? exact : fallbackLeagueUrl;
      if (isExact365MatchUrl(exact)) {
        GAME_365_URL_CACHE[gid] = exact;
        match.url365 = exact;
        save365UrlCacheToStorage();
      }
      if (win && !win.closed) {
        try { win.location.replace(finalUrl); return; } catch (e) {}
      }
      window.location.href = finalUrl;
    })
    .catch(() => {
      if (win && !win.closed) {
        try { win.location.replace(fallbackLeagueUrl); return; } catch (e) {}
      }
      window.location.href = fallbackLeagueUrl;
    });
  return false;
}

if (typeof window !== 'undefined') {
  setTimeout(() => { try { hydrate365ScoresMatchLinks(false); } catch (e) {} }, 250);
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
  const gid = raw.game365Id || (String(raw.espnEventId || '').startsWith('365_') ? String(raw.espnEventId).slice(4) : '');
  const pairKey = make365TeamPairKey(raw.league, home, away);
  const resolvedUrl365 = (gid && isExact365MatchUrl(GAME_365_URL_CACHE[String(gid)]) ? GAME_365_URL_CACHE[String(gid)] : '')
    || (pairKey && isExact365MatchUrl(TEAM_PAIR_365_URL_CACHE[pairKey]) ? TEAM_PAIR_365_URL_CACHE[pairKey] : '')
    || (isExact365MatchUrl(raw.url365) ? raw.url365 : '');
  return {
    id: isApiFb ? `apifb_${raw.league}_${raw.apiFootballId}` : `espn_${raw.league}_${raw.espnEventId}`,
    espnEventId: raw.espnEventId || '',
    espnSlug: raw.espnSlug || '',
    apiFootballId: raw.apiFootballId || '',
    game365Id: gid,
    url365: resolvedUrl365,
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
    scorerEventsVerified: Boolean(raw.scorerEventsVerified),
    playerShots: (raw.playerShots && typeof raw.playerShots === 'object') ? raw.playerShots : null,
    playerShotsVerified: Boolean(raw.playerShotsVerified),
    odds: computeDynamicOdds(home, away, raw.league),
    intel: `${leagueIntelNames[raw.league] || raw.league} • מחזור ${roundNum}`,
    fromEspn: true,
    from365Scores: raw.source === '365scores',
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
        const base = pool[idx];
        const mergedStats = (fm.liveStats && !fm.liveStats.cardsOnly)
          ? fm.liveStats
          : (base.liveStats && fm.liveStats && fm.liveStats.cardsOnly)
            ? {
                ...base.liveStats,
                redCardsHome: Math.max(Number(base.liveStats.redCardsHome || 0), Number(fm.liveStats.redCardsHome || 0)),
                redCardsAway: Math.max(Number(base.liveStats.redCardsAway || 0), Number(fm.liveStats.redCardsAway || 0)),
                yellowCardsHome: Math.max(Number(base.liveStats.yellowCardsHome || 0), Number(fm.liveStats.yellowCardsHome || 0)),
                yellowCardsAway: Math.max(Number(base.liveStats.yellowCardsAway || 0), Number(fm.liveStats.yellowCardsAway || 0))
              }
            : (base.liveStats || fm.liveStats || null);
        const mergedEvents = (Array.isArray(base.keyEvents) && base.keyEvents.length)
          ? base.keyEvents
          : (Array.isArray(fm.keyEvents) ? fm.keyEvents : []);
        pool[idx] = {
          ...base,
          ...fm,
          id: base.id,
          espnEventId: base.espnEventId,
          espnSlug: base.espnSlug,
          liveStats: mergedStats,
          keyEvents: mergedEvents
        };
      } else {
        pool.push(fm);
      }
    });

    const prevMap = Object.fromEntries((state.matches || []).map(m => [m.id, m]));
    state.matches = mergeAllMatches(prevMap);
    checkLiveGoalAndBetNotifications(prevMap);
    autoSettleFinishedMatches();
    ensureFinishedMatchScorersSynced();
    hydrate365ScoresMatchLinks(false);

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
    if (manual && espnList.length > 0) {
      showToast(`☁️ 365Scores עודכן! (${espnList.length} משחקים)`, 'green');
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
  const asciiKey = rawName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shortRaw = String(teamObj.shortDisplayName || '').trim();
  const shortKey = shortRaw.toLowerCase();
  const asciiShortKey = shortRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const heb = ESPN_TEAM_HEB_MAP[key] || ESPN_TEAM_HEB_MAP[asciiKey] || ESPN_TEAM_HEB_MAP[shortKey] || ESPN_TEAM_HEB_MAP[asciiShortKey] || rawName;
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
    'זלצבורג': 'רד בול זלצבורג',
    'אינטר מילאנו': 'אינטר',
    'בורוסיה דורטמונד': 'דורטמונד',
    'וולברהמפטון': 'וולבס',
    'דפורטיבו לה קורוניה': 'דפורטיבו אה קורוניה',
    'קומו 1907': 'קומו',
    'פ.ס.וו. איינדהובן': 'פ.ס.וו איינדהובן',
    'ר.ב. לייפציג': 'לייפציג',
    'שחטאר דונצק': 'שחטאר דונייצק'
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

function espnMonthsToFetch(daysBack = 7, daysForward = 30) {
  const fmtYm = (dt) => {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jerusalem',
        year: 'numeric', month: '2-digit'
      }).formatToParts(dt);
      const getP = (t) => (parts.find(p => p.type === t) || {}).value || '';
      return `${getP('year')}${getP('month')}`;
    } catch (e) {
      return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    }
  };
  const now = Date.now();
  const points = [now - daysBack * 86400000, now, now + daysForward * 86400000];
  const months = [];
  points.forEach(ts => {
    const ym = fmtYm(new Date(ts));
    if (ym && !months.includes(ym)) months.push(ym);
  });
  return months;
}

function espnDateRangeParam(daysBack, daysForward) {
  return espnMonthsToFetch(daysBack, daysForward)[0] || '';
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
    const flipLiveStats = (st) => {
      if (!st) return null;
      return {
        possessionHome: st.possessionAway,
        possessionAway: st.possessionHome,
        shotsHome: st.shotsAway,
        shotsAway: st.shotsHome,
        shotsOnTargetHome: st.shotsOnTargetAway,
        shotsOnTargetAway: st.shotsOnTargetHome,
        cornersHome: st.cornersAway,
        cornersAway: st.cornersHome,
        yellowCardsHome: st.yellowCardsAway,
        yellowCardsAway: st.yellowCardsHome,
        redCardsHome: st.redCardsAway,
        redCardsAway: st.redCardsHome,
        dangerousAttacksHome: st.dangerousAttacksAway,
        dangerousAttacksAway: st.dangerousAttacksHome,
        homeDomPct: st.homeDomPct !== undefined ? (100 - Number(st.homeDomPct)) : undefined
      };
    };
    const flipKeyEvents = (evs) => Array.isArray(evs)
      ? evs.map(e => ({ ...e, side: e.side === 'home' ? 'away' : (e.side === 'away' ? 'home' : e.side) }))
      : [];
    liveList.forEach(lm => {
      const lTs = lm.kickoffIso ? new Date(lm.kickoffIso).getTime() : 0;
      const lmHomeKey = normalizeTeamKey(lm.home);
      const lmAwayKey = normalizeTeamKey(lm.away);
      let swapped = false;
      let idx = out.findIndex(bm => {
        if (bm.id === lm.id) return true;
        if (bm.espnEventId && lm.espnEventId && bm.espnEventId === lm.espnEventId) return true;
        if (normalizeTeamKey(bm.home) === lmHomeKey && normalizeTeamKey(bm.away) === lmAwayKey) {
          const bTs = bm.kickoffIso ? new Date(bm.kickoffIso).getTime() : 0;
          return !lTs || !bTs || Math.abs(bTs - lTs) < 10 * 86400000;
        }
        return false;
      });
      if (idx === -1) {
        idx = out.findIndex(bm => {
          if (normalizeTeamKey(bm.home) === lmAwayKey && normalizeTeamKey(bm.away) === lmHomeKey) {
            const bTs = bm.kickoffIso ? new Date(bm.kickoffIso).getTime() : 0;
            return !lTs || !bTs || Math.abs(bTs - lTs) < 4 * 86400000;
          }
          return false;
        });
        if (idx !== -1) swapped = true;
      }
      if (idx !== -1) {
        const bm = out[idx];
        const alignedLm = swapped ? {
          ...lm,
          home: bm.home,
          away: bm.away,
          homeScore: lm.awayScore,
          awayScore: lm.homeScore,
          liveStats: flipLiveStats(lm.liveStats),
          keyEvents: flipKeyEvents(lm.keyEvents)
        } : lm;
        const keepSeededFinished = bm.status === 'finished' && bm.homeScore !== null && bm.homeScore !== undefined && bm.awayScore !== null && bm.awayScore !== undefined && alignedLm.status !== 'finished';
        out[idx] = {
          ...bm,
          ...alignedLm,
          id: bm.id,
          round: bm.round || alignedLm.round,
          featured: bm.featured || alignedLm.featured,
          intel: bm.intel || alignedLm.intel,
          odds: bm.odds || alignedLm.odds,
          stadium: bm.stadium || alignedLm.stadium,
          dateLabel: getMatchDateLabel(alignedLm),
          injuryImpact: bm.injuryImpact || alignedLm.injuryImpact,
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
        scorerEventsVerified: Boolean(m.scorerEventsVerified || cm.scorerEventsVerified),
        game365Id: m.game365Id || cm.game365Id || '',
        url365: m.url365 || cm.url365 || '',
        playerShots: (m.playerShots && Object.keys(m.playerShots).length) ? m.playerShots : (cm.playerShots || null),
        playerShotsVerified: Boolean(m.playerShotsVerified || cm.playerShotsVerified),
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

function parseEspnSummaryClient(sumJson, homeTeam, awayTeam) {
  if (!sumJson || typeof sumJson !== 'object') return null;
  const teams = (sumJson.boxscore && Array.isArray(sumJson.boxscore.teams)) ? sumJson.boxscore.teams : [];
  const norm = (s) => String(s || '').toLowerCase().trim();
  const homeObj = teams.find(t => t.homeAway === 'home') || teams[0] || null;
  const awayObj = teams.find(t => t !== homeObj && t.homeAway === 'away') || teams[1] || null;
  const homeRaw = String((homeObj && homeObj.team && (homeObj.team.displayName || homeObj.team.name)) || '');
  const awayRaw = String((awayObj && awayObj.team && (awayObj.team.displayName || awayObj.team.name)) || '');

  const readStat = (teamEntry, names, fallback = 0) => {
    const list = (teamEntry && Array.isArray(teamEntry.statistics)) ? teamEntry.statistics : [];
    for (const nm of names) {
      const f = list.find(s => norm(s.name) === nm || norm(s.label) === nm);
      if (f && f.displayValue !== undefined && f.displayValue !== null && f.displayValue !== '') {
        const parsed = parseFloat(String(f.displayValue).replace(/[^0-9.]/g, ''));
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    return fallback;
  };

  let possessionHome = readStat(homeObj, ['possessionpct', 'possession'], null);
  let possessionAway = readStat(awayObj, ['possessionpct', 'possession'], null);
  if (possessionHome === null && possessionAway === null) {
    possessionHome = 50;
    possessionAway = 50;
  } else if (possessionHome !== null && possessionAway === null) {
    possessionAway = Math.max(0, 100 - possessionHome);
  } else if (possessionAway !== null && possessionHome === null) {
    possessionHome = Math.max(0, 100 - possessionAway);
  }

  const stats = {
    possessionHome: Math.round(possessionHome),
    possessionAway: Math.round(possessionAway),
    shotsHome: Math.round(readStat(homeObj, ['totalshots', 'shots'], 0)),
    shotsAway: Math.round(readStat(awayObj, ['totalshots', 'shots'], 0)),
    shotsOnTargetHome: Math.round(readStat(homeObj, ['shotsontarget', 'shots on goal'], 0)),
    shotsOnTargetAway: Math.round(readStat(awayObj, ['shotsontarget', 'shots on goal'], 0)),
    cornersHome: Math.round(readStat(homeObj, ['woncorners', 'corners'], 0)),
    cornersAway: Math.round(readStat(awayObj, ['woncorners', 'corners'], 0)),
    yellowCardsHome: Math.round(readStat(homeObj, ['yellowcards', 'yellow cards'], 0)),
    yellowCardsAway: Math.round(readStat(awayObj, ['yellowcards', 'yellow cards'], 0)),
    redCardsHome: Math.round(readStat(homeObj, ['redcards', 'red cards'], 0)),
    redCardsAway: Math.round(readStat(awayObj, ['redcards', 'red cards'], 0)),
    dangerousAttacksHome: 0,
    dangerousAttacksAway: 0
  };
  if (typeof computeMatchDominancePct === 'function') {
    stats.homeDomPct = computeMatchDominancePct(stats);
  }

  const rawEvents = Array.isArray(sumJson.keyEvents) ? sumJson.keyEvents : [];
  const events = [];
  rawEvents.forEach(ev => {
    const typeText = String((ev.type && (ev.type.text || ev.type.type)) || '').toLowerCase();
    const isShootout = Boolean(ev.shootout);
    const isGoal = Boolean(ev.scoringPlay) || typeText.includes('goal');
    const isRed = typeText.includes('red card') || typeText.includes('redcard');
    if ((!isGoal && !isRed) || isShootout) return;
    const isOwnGoal = typeText.includes('own goal') || typeText.includes('own-goal') || String(ev.shortText || '').toLowerCase().includes('own goal');
    const teamName = String((ev.team && (ev.team.displayName || ev.team.name)) || '');
    const mappedTeam = ev.team ? mapEspnTeam(ev.team) : '';
    const side = (norm(teamName) === norm(homeRaw) || normalizeTeamKey(mappedTeam) === normalizeTeamKey(homeTeam))
      ? 'home'
      : ((norm(teamName) === norm(awayRaw) || normalizeTeamKey(mappedTeam) === normalizeTeamKey(awayTeam)) ? 'away' : '');
    const clk = String((ev.clock && ev.clock.displayValue) || '').trim();
    const parts = Array.isArray(ev.participants) ? ev.participants : [];
    const player = String((parts[0] && parts[0].athlete && (parts[0].athlete.displayName || parts[0].athlete.shortName)) || '').trim();
    const assist = (!isOwnGoal && isGoal && parts[1] && parts[1].athlete)
      ? String(parts[1].athlete.displayName || parts[1].athlete.shortName || '').trim()
      : '';
    const shortTxt = String(ev.shortText || ev.text || player || '').trim().slice(0, 64);
    events.push({ type: isGoal ? 'goal' : 'red', side, clock: clk, text: shortTxt, player, assist, isOwnGoal });
  });

  return { liveStats: stats, keyEvents: events.slice(-16) };
}

async function fetchEspnLeagueScoreboard(slug, leagueId, daysBack, daysForward) {
  const months = espnMonthsToFetch(daysBack, daysForward);
  const byId = new Map();
  const resList = await Promise.allSettled(
    months.map(async (ym) => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${ym}`;
      const r = await fetch(url);
      if (!r.ok) return [];
      const json = await r.json();
      return parseEspnScoreboard(json, leagueId);
    })
  );
  resList.forEach(r => {
    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
      r.value.forEach(ev => {
        if (ev && ev.espnEventId) byId.set(ev.espnEventId, ev);
      });
    }
  });
  if (byId.size === 0) {
    try {
      const defRes = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard`);
      if (defRes.ok) {
        const defJson = await defRes.json();
        parseEspnScoreboard(defJson, leagueId).forEach(ev => {
          if (ev && ev.espnEventId) byId.set(ev.espnEventId, ev);
        });
      }
    } catch (e) {}
  }
  const nowMs = Date.now();
  const minTs = nowMs - (daysBack + 1) * 86400000;
  const maxTs = nowMs + (daysForward + 1) * 86400000;
  return Array.from(byId.values())
    .filter(ev => {
      if (ev.status === 'live') return true;
      const ts = ev.kickoffIso ? Date.parse(ev.kickoffIso) : NaN;
      return isNaN(ts) || (ts >= minTs && ts <= maxTs);
    })
    .sort((a, b) => new Date(a.kickoffIso || 0) - new Date(b.kickoffIso || 0));
}

async function enrichLiveEspnMatchesClient(matches) {
  const liveCandidates = (matches || []).filter(m => m && m.status === 'live' && m.espnEventId && m.espnSlug).slice(0, 12);
  if (!liveCandidates.length) return;
  await Promise.allSettled(liveCandidates.map(async (m) => {
    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${m.espnSlug}/summary?event=${encodeURIComponent(m.espnEventId)}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const sumJson = await res.json();
      const enriched = parseEspnSummaryClient(sumJson, m.home, m.away);
      if (enriched && enriched.liveStats) {
        m.liveStats = enriched.liveStats;
        m.keyEvents = enriched.keyEvents || [];
      }
    } catch (e) {}
  }));
}

const finishedScorerSyncInFlight = new Set();
async function ensureFinishedMatchScorersSynced() {
  const openPropMatchIds = new Set();
  const PROP_MARKETS = new Set(['scorer', 'score_assist', 'shots']);
  (state.bets || []).forEach(b => {
    if (!b || b.settled) return;
    if (PROP_MARKETS.has(b.market) && b.matchId) {
      openPropMatchIds.add(b.matchId);
    }
    if (b.isParlay && Array.isArray(b.legs)) {
      b.legs.forEach(l => {
        if (!l.settled && PROP_MARKETS.has(l.market) && l.matchId) {
          openPropMatchIds.add(l.matchId);
        }
      });
    }
  });
  if (!openPropMatchIds.size) return;

  const workerUrl = getWorkerUrl();
  const get365Id = (m) => {
    if (m.game365Id) return String(m.game365Id);
    if (String(m.espnEventId || '').startsWith('365_')) return String(m.espnEventId).slice(4);
    if (String(m.apiFootballId || '').startsWith('365_')) return String(m.apiFootballId).slice(4);
    return '';
  };

  const candidates = (state.matches || []).filter(m => {
    if (!m || m.status !== 'finished') return false;
    if (!openPropMatchIds.has(m.id)) return false;
    if (m.scorerEventsVerified && m.playerShotsVerified) return false;
    const g365 = get365Id(m);
    if (!g365 && (!m.espnEventId || !m.espnSlug)) return false;
    if (finishedScorerSyncInFlight.has(m.id)) return false;
    return true;
  }).slice(0, 10);
  if (!candidates.length) return;

  const updatedMatches = {};
  await Promise.allSettled(candidates.map(async (m) => {
    finishedScorerSyncInFlight.add(m.id);
    try {
      const g365 = get365Id(m);
      if (g365 && workerUrl) {
        const res = await fetch(`${workerUrl}/api/game?id=${encodeURIComponent(g365)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            if (Array.isArray(data.keyEvents)) m.keyEvents = data.keyEvents;
            if (data.liveStats && !m.liveStats) m.liveStats = data.liveStats;
            if (data.playerShots) m.playerShots = data.playerShots;
            if (data.playerShotsVerified) m.playerShotsVerified = true;
            m.scorerEventsVerified = true;
            updatedMatches[m.id] = m;
            return;
          }
        }
      }
      if (m.espnEventId && m.espnSlug && !String(m.espnEventId).startsWith('365_')) {
        const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${m.espnSlug}/summary?event=${encodeURIComponent(m.espnEventId)}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const sumJson = await res.json();
        const enriched = parseEspnSummaryClient(sumJson, m.home, m.away);
        if (enriched) {
          m.keyEvents = enriched.keyEvents || [];
          if (enriched.liveStats && !m.liveStats) m.liveStats = enriched.liveStats;
          m.scorerEventsVerified = true;
          updatedMatches[m.id] = m;
        }
      }
    } catch (e) {
    } finally {
      finishedScorerSyncInFlight.delete(m.id);
    }
  }));

  if (Object.keys(updatedMatches).length > 0) {
    autoSettleFinishedMatches();
    if (isAdminUser() && ui.cloudHydrated) {
      saveCloudPatch({ matchesMap: updatedMatches });
    } else {
      saveLocalCache();
    }
    render();
  }
}

async function syncLiveEspnData(manual = false) {
  // Prefer Mini-365 Cloudflare Worker if configured and returning ESPN matches
  if (getWorkerUrl()) {
    const wRes = await syncFromMini365Worker('live', manual);
    if (wRes && wRes.ok && wRes.espnCount > 0) return;
  }
  if (espnSyncState.loading) return;
  espnSyncState.loading = true;
  espnSyncState.error = null;
  if (manual) render();
  try {
    const standUrls = {
      uclStand: `https://site.api.espn.com/apis/v2/sports/soccer/uefa.champions/standings`,
      iplStand: `https://site.api.espn.com/apis/v2/sports/soccer/isr.1/standings?season=2026`,
      eplStand: `https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings?season=2026`,
      laligaStand: `https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings?season=2026`,
      uelStand: `https://site.api.espn.com/apis/v2/sports/soccer/uefa.europa/standings`
    };
    const [uclScRes, uclStRes, iplScRes, iplStRes, eplScRes, eplStRes, laligaScRes, laligaStRes, uelScRes, uelStRes, cdrScRes, eflScRes, faScRes] = await Promise.allSettled([
      fetchEspnLeagueScoreboard('uefa.champions', 'ucl', 14, 45),
      fetch(standUrls.uclStand).then(r => r.ok ? r.json() : null),
      fetchEspnLeagueScoreboard('isr.1', 'ipl', 14, 45),
      fetch(standUrls.iplStand).then(r => r.ok ? r.json() : null),
      fetchEspnLeagueScoreboard('eng.1', 'epl', 10, 35),
      fetch(standUrls.eplStand).then(r => r.ok ? r.json() : null),
      fetchEspnLeagueScoreboard('esp.1', 'laliga', 10, 35),
      fetch(standUrls.laligaStand).then(r => r.ok ? r.json() : null),
      fetchEspnLeagueScoreboard('uefa.europa', 'uel', 14, 45),
      fetch(standUrls.uelStand).then(r => r.ok ? r.json() : null),
      fetchEspnLeagueScoreboard('esp.copa_del_rey', 'cdr', 10, 35),
      fetchEspnLeagueScoreboard('eng.league_cup', 'efl_cup', 10, 35),
      fetchEspnLeagueScoreboard('eng.fa', 'fa_cup', 14, 45)
    ]);
    if (uclStRes.status === 'fulfilled' && uclStRes.value) {
      const parsed = parseEspnStandings(uclStRes.value, 'ucl');
      if (parsed && parsed.length) LIVE_STANDINGS.ucl = parsed;
    }
    if (iplStRes.status === 'fulfilled' && iplStRes.value) {
      const parsed = parseEspnStandings(iplStRes.value, 'ipl');
      if (parsed && parsed.length) LIVE_STANDINGS.ipl = parsed;
    }
    const liveMatchesToEnrich = [];
    const assignLeague = (res, lg, markFeatured, countKey) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value) && res.value.length) {
        const parsed = res.value;
        if (markFeatured) parsed[0].featured = true;
        LIVE_ESPN_MATCHES[lg] = parsed;
        if (countKey) espnSyncState[countKey] = parsed.length;
        parsed.forEach(m => { if (m.status === 'live') liveMatchesToEnrich.push(m); });
      }
    };
    assignLeague(uclScRes, 'ucl', true, 'uclCount');
    assignLeague(iplScRes, 'ipl', true, 'iplCount');
    if (eplStRes.status === 'fulfilled' && eplStRes.value) {
      const parsed = parseEspnStandings(eplStRes.value, 'epl');
      if (parsed && parsed.length) LIVE_STANDINGS.epl = parsed;
    }
    assignLeague(eplScRes, 'epl', true, 'eplCount');
    if (laligaStRes.status === 'fulfilled' && laligaStRes.value) {
      const parsed = parseEspnStandings(laligaStRes.value, 'laliga');
      if (parsed && parsed.length) LIVE_STANDINGS.laliga = parsed;
    }
    assignLeague(laligaScRes, 'laliga', true, 'laligaCount');
    if (uelStRes.status === 'fulfilled' && uelStRes.value) {
      const parsed = parseEspnStandings(uelStRes.value, 'uel');
      if (parsed && parsed.length) LIVE_STANDINGS.uel = parsed;
    }
    assignLeague(uelScRes, 'uel', true, 'uelCount');
    assignLeague(cdrScRes, 'cdr', false, null);
    assignLeague(eflScRes, 'efl_cup', false, null);
    assignLeague(faScRes, 'fa_cup', false, null);

    await enrichLiveEspnMatchesClient(liveMatchesToEnrich);

    const prevMap = Object.fromEntries((state.matches || []).map(m => [m.id, m]));
    state.matches = mergeAllMatches(prevMap);
    checkLiveGoalAndBetNotifications(prevMap);
    autoSettleFinishedMatches();
    ensureFinishedMatchScorersSynced();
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

function parseApiFootballEventsClient(item) {
  const rawEvents = Array.isArray(item && item.events) ? item.events : [];
  if (!rawEvents.length) return { keyEvents: [], cardStats: null };
  const homeId = item && item.teams && item.teams.home ? item.teams.home.id : null;
  const awayId = item && item.teams && item.teams.away ? item.teams.away.id : null;
  const homeName = String((item && item.teams && item.teams.home && item.teams.home.name) || '').toLowerCase().trim();
  const awayName = String((item && item.teams && item.teams.away && item.teams.away.name) || '').toLowerCase().trim();
  const events = [];
  let redCardsHome = 0, redCardsAway = 0, yellowCardsHome = 0, yellowCardsAway = 0;

  rawEvents.forEach(ev => {
    if (!ev) return;
    const type = String(ev.type || '').toLowerCase();
    const detail = String(ev.detail || '').toLowerCase();
    const evTeamId = ev.team && ev.team.id;
    const evTeamName = String((ev.team && ev.team.name) || '').toLowerCase().trim();
    const side = (homeId !== null && evTeamId === homeId) || (homeName && evTeamName === homeName)
      ? 'home'
      : ((awayId !== null && evTeamId === awayId) || (awayName && evTeamName === awayName) ? 'away' : '');
    const elapsed = ev.time && Number.isFinite(Number(ev.time.elapsed)) ? Number(ev.time.elapsed) : null;
    const extra = ev.time && Number.isFinite(Number(ev.time.extra)) && Number(ev.time.extra) > 0 ? Number(ev.time.extra) : null;
    const clock = elapsed !== null ? (extra ? `${elapsed}+${extra}'` : `${elapsed}'`) : '';
    const player = String((ev.player && ev.player.name) || '').trim();
    const assist = String((ev.assist && ev.assist.name) || '').trim();

    if (type === 'goal' && !detail.includes('missed')) {
      const isOwnGoal = detail.includes('own goal');
      const isPenalty = detail.includes('penalty');
      const suffix = isOwnGoal ? ' (עצמי)' : (isPenalty ? ' (פנדל)' : '');
      events.push({ type: 'goal', side, clock, text: `${player || 'שער'}${suffix}`, player, assist: isOwnGoal ? '' : assist, isOwnGoal });
    } else if (type === 'card') {
      const isRed = detail.includes('red') || detail.includes('second yellow');
      if (isRed) {
        if (side === 'home') redCardsHome++;
        else if (side === 'away') redCardsAway++;
        events.push({ type: 'red', side, clock, text: player ? `${player} — אדום` : 'כרטיס אדום', player, assist: '', isOwnGoal: false });
      } else if (detail.includes('yellow')) {
        if (side === 'home') yellowCardsHome++;
        else if (side === 'away') yellowCardsAway++;
      }
    }
  });

  const hasCards = redCardsHome > 0 || redCardsAway > 0 || yellowCardsHome > 0 || yellowCardsAway > 0;
  const cardStats = hasCards ? {
    possessionHome: 50, possessionAway: 50,
    shotsHome: 0, shotsAway: 0,
    shotsOnTargetHome: 0, shotsOnTargetAway: 0,
    cornersHome: 0, cornersAway: 0,
    yellowCardsHome, yellowCardsAway,
    redCardsHome, redCardsAway,
    dangerousAttacksHome: 0, dangerousAttacksAway: 0,
    homeDomPct: typeof computeMatchDominancePct === 'function' ? computeMatchDominancePct({ possessionHome: 50, redCardsHome, redCardsAway }) : 50,
    cardsOnly: true
  } : null;

  return { keyEvents: events.slice(-16), cardStats };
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
    const parsedEvs = parseApiFootballEventsClient(item);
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
      liveStats: parsedEvs.cardStats || null,
      keyEvents: parsedEvs.keyEvents,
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
          const base = pool[idx];
          const mergedStats = (fm.liveStats && !fm.liveStats.cardsOnly)
            ? fm.liveStats
            : (base.liveStats && fm.liveStats && fm.liveStats.cardsOnly)
              ? {
                  ...base.liveStats,
                  redCardsHome: Math.max(Number(base.liveStats.redCardsHome || 0), Number(fm.liveStats.redCardsHome || 0)),
                  redCardsAway: Math.max(Number(base.liveStats.redCardsAway || 0), Number(fm.liveStats.redCardsAway || 0)),
                  yellowCardsHome: Math.max(Number(base.liveStats.yellowCardsHome || 0), Number(fm.liveStats.yellowCardsHome || 0)),
                  yellowCardsAway: Math.max(Number(base.liveStats.yellowCardsAway || 0), Number(fm.liveStats.yellowCardsAway || 0))
                }
              : (base.liveStats || fm.liveStats || null);
          const mergedEvents = (Array.isArray(base.keyEvents) && base.keyEvents.length)
            ? base.keyEvents
            : (Array.isArray(fm.keyEvents) ? fm.keyEvents : []);
          pool[idx] = { ...base, ...fm, id: base.id, espnEventId: base.espnEventId, espnSlug: base.espnSlug, liveStats: mergedStats, keyEvents: mergedEvents };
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

