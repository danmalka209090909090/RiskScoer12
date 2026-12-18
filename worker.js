/**
 * RiskScore "Mini-365" Live Sports Cloudflare Worker
 * --------------------------------------------------
 * Free-tier friendly edge aggregator combining:
 *   1. ESPN Public Soccer API (unlimited, 20s edge cache, 8 competitions)
 *   2. API-Football v3 (api-sports.io, 90s live / 10m daily edge cache, all 10 competitions incl. Liga Leumit & Israel State Cup)
 *
 * Deployment (Zero CLI required — 60 seconds):
 *   1. Go to https://dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker
 *   2. Name it e.g. "riskscore-live" -> Deploy -> Edit code -> Paste this entire file -> Deploy
 *   3. Go to Worker Settings -> Variables and Secrets -> Add Secret:
 *        Name:  API_FOOTBALL_KEY
 *        Value: <your free key from dashboard.api-football.com>
 *   4. Copy your Worker URL (e.g. https://riskscore-live.<your-subdomain>.workers.dev)
 *      and paste it once in RiskScore Admin -> "סנכרון היברידי" -> Save!
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json; charset=utf-8'
};

function computeDominancePct(stats) {
  if (!stats) return 50;
  const hp = Number(stats.possessionHome ?? 50);
  const hsot = Number(stats.shotsOnTargetHome ?? 0);
  const asot = Number(stats.shotsOnTargetAway ?? 0);
  const hsh = Number(stats.shotsHome ?? 0);
  const ash = Number(stats.shotsAway ?? 0);
  const hc = Number(stats.cornersHome ?? 0);
  const ac = Number(stats.cornersAway ?? 0);
  const hr = Number(stats.redCardsHome ?? 0);
  const ar = Number(stats.redCardsAway ?? 0);
  const hda = Number(stats.dangerousAttacksHome ?? 0);
  const ada = Number(stats.dangerousAttacksAway ?? 0);

  let score = 50;
  score += (hp - 50) * 0.45;
  score += (hsot - asot) * 4.5;
  score += (hsh - ash) * 1.4;
  score += (hc - ac) * 1.2;
  score += (hda - ada) * 2.5;
  score += (ar - hr) * 14;
  return Math.round(Math.max(15, Math.min(85, score)));
}

function parseEspnSummaryStats(sumJson, homeRaw, awayRaw) {
  if (!sumJson || typeof sumJson !== 'object') return null;
  const teams = (sumJson.boxscore && Array.isArray(sumJson.boxscore.teams)) ? sumJson.boxscore.teams : [];
  const norm = (s) => String(s || '').toLowerCase().trim();
  let homeObj = teams.find(t => t.homeAway === 'home' || norm(t.team && t.team.displayName) === norm(homeRaw)) || teams[0] || null;
  let awayObj = teams.find(t => t !== homeObj && (t.homeAway === 'away' || norm(t.team && t.team.displayName) === norm(awayRaw))) || teams[1] || null;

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
  stats.homeDomPct = computeDominancePct(stats);

  // Extract latest key events (goals & red cards) with structured scorer/assist metadata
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
    const side = norm(teamName) === norm(homeRaw) ? 'home' : (norm(teamName) === norm(awayRaw) ? 'away' : '');
    const clk = String((ev.clock && ev.clock.displayValue) || '').trim();
    const parts = Array.isArray(ev.participants) ? ev.participants : [];
    const player = String((parts[0] && parts[0].athlete && (parts[0].athlete.displayName || parts[0].athlete.shortName)) || '').trim();
    const assist = (!isOwnGoal && isGoal && parts[1] && parts[1].athlete)
      ? String(parts[1].athlete.displayName || parts[1].athlete.shortName || '').trim()
      : '';
    const shortTxt = String(ev.shortText || ev.text || player || '').trim().slice(0, 64);
    events.push({
      type: isGoal ? 'goal' : 'red',
      side,
      clock: clk,
      text: shortTxt,
      player,
      assist,
      isOwnGoal
    });
  });

  return { liveStats: stats, keyEvents: events.slice(-16) };
}

async function enrichLiveEspnMatches(matches, force = false) {
  const liveCandidates = (matches || []).filter(m => m && m.status === 'live' && m.espnEventId && m.espnSlug).slice(0, 15);
  if (!liveCandidates.length) return;
  await Promise.allSettled(liveCandidates.map(async (m) => {
    const cacheKey = `https://cache.riskscore.internal/espn-sum-${m.espnSlug}-${m.espnEventId}-v2`;
    const enriched = await fetchWithEdgeCache(cacheKey, 15, async () => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${m.espnSlug}/summary?event=${encodeURIComponent(m.espnEventId)}`;
      const res = await fetch(url, { headers: ESPN_FETCH_HEADERS });
      if (!res.ok) return null;
      const sumJson = await res.json();
      return parseEspnSummaryStats(sumJson, m.homeRaw, m.awayRaw);
    }, force);
    if (enriched && enriched.liveStats) {
      m.liveStats = enriched.liveStats;
      m.keyEvents = enriched.keyEvents || [];
    }
  }));
}

const ESPN_LEAGUES = [
  { id: 'ipl', slug: 'isr.1', back: 7, fwd: 21 },
  { id: 'ucl', slug: 'uefa.champions', back: 7, fwd: 21 },
  { id: 'uel', slug: 'uefa.europa', back: 7, fwd: 21 },
  { id: 'epl', slug: 'eng.1', back: 7, fwd: 21 },
  { id: 'laliga', slug: 'esp.1', back: 7, fwd: 21 },
  { id: 'cdr', slug: 'esp.copa_del_rey', back: 7, fwd: 21 },
  { id: 'efl_cup', slug: 'eng.league_cup', back: 7, fwd: 21 },
  { id: 'fa_cup', slug: 'eng.fa', back: 7, fwd: 21 }
];

const ESPN_FETCH_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*'
};

// In-memory isolate cache (essential on *.workers.dev where caches.default is a no-op!)
const memCache = new Map();
let apiFbCooldownUntil = 0;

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

let lastQuotaRemaining = null;
let lastQuotaLimit = 100;

function getJerusalemDateKey(dt = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(dt);
  const getP = (t) => (parts.find(p => p.type === t) || {}).value || '';
  return `${getP('year')}-${getP('month')}-${getP('day')}`;
}

function getEspnMonthsToFetch(daysBack = 7, daysForward = 21) {
  const now = Date.now();
  const points = [now - daysBack * 86400000, now, now + daysForward * 86400000];
  const months = [];
  for (const ts of points) {
    const ym = getJerusalemDateKey(new Date(ts)).slice(0, 7).replace('-', '');
    if (ym && !months.includes(ym)) months.push(ym);
  }
  return months;
}

function parseEspnEvents(json, leagueId, slug) {
  const events = (json && Array.isArray(json.events)) ? json.events : [];
  const now = Date.now();
  return events.map(ev => {
    const comp = (ev.competitions && ev.competitions[0]) || {};
    const competitors = comp.competitors || [];
    const homeComp = competitors.find(c => c.homeAway === 'home') || competitors[0] || {};
    const awayComp = competitors.find(c => c.homeAway === 'away') || competitors[1] || {};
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

    let minute = null;
    let displayClock = '';
    if (status === 'live') {
      if (isHalftime) {
        minute = 45;
        displayClock = 'מחצית';
      } else {
        const stopM = rawClock.match(/^(\d+)['′]?\s*\+\s*(\d+)/);
        const simpM = rawClock.match(/^(\d+)/);
        if (stopM) {
          minute = Math.min(120, Math.max(1, parseInt(stopM[1], 10)));
          displayClock = `${stopM[1]}+${stopM[2]}′`;
        } else if (simpM) {
          minute = Math.min(120, Math.max(1, parseInt(simpM[1], 10)));
          displayClock = `${minute}′`;
        } else if (ev.status && Number.isFinite(Number(ev.status.clock)) && Number(ev.status.clock) > 0) {
          minute = Math.min(120, Math.max(1, Math.floor(Number(ev.status.clock) / 60)));
          displayClock = `${minute}′`;
        }
      }
    }

    const hs = status !== 'open' && homeComp.score !== undefined ? Number(homeComp.score) : null;
    const as = status !== 'open' && awayComp.score !== undefined ? Number(awayComp.score) : null;
    return {
      source: 'espn',
      espnEventId: String(ev.id || ''),
      espnSlug: slug,
      league: leagueId,
      round: Number(ev.week && ev.week.number) || null,
      homeRaw: String((homeComp.team && (homeComp.team.displayName || homeComp.team.name)) || '').trim(),
      awayRaw: String((awayComp.team && (awayComp.team.displayName || awayComp.team.name)) || '').trim(),
      homeLogo: (homeComp.team && homeComp.team.logo) || '',
      awayLogo: (awayComp.team && awayComp.team.logo) || '',
      kickoffIso: ev.date,
      stadium: (comp.venue && comp.venue.fullName) ? comp.venue.fullName : '',
      status,
      espnState: stateType,
      postponed: isPostponed,
      isHalftime,
      homeScore: Number.isFinite(hs) ? hs : null,
      awayScore: Number.isFinite(as) ? as : null,
      minute,
      displayClock,
      syncedAt: now
    };
  });
}

function parseApiFootballEvents(item) {
  const rawEvents = Array.isArray(item && item.events) ? item.events : [];
  if (!rawEvents.length) return { keyEvents: [], cardStats: null };
  const homeId = item && item.teams && item.teams.home ? item.teams.home.id : null;
  const awayId = item && item.teams && item.teams.away ? item.teams.away.id : null;
  const homeName = String((item && item.teams && item.teams.home && item.teams.home.name) || '').toLowerCase().trim();
  const awayName = String((item && item.teams && item.teams.away && item.teams.away.name) || '').toLowerCase().trim();

  const events = [];
  let redCardsHome = 0, redCardsAway = 0, yellowCardsHome = 0, yellowCardsAway = 0;

  for (const ev of rawEvents) {
    if (!ev) continue;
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
      events.push({
        type: 'goal',
        side,
        clock,
        text: `${player || 'שער'}${suffix}`,
        player,
        assist: isOwnGoal ? '' : assist,
        isOwnGoal
      });
    } else if (type === 'card') {
      const isRed = detail.includes('red') || detail.includes('second yellow');
      if (isRed) {
        if (side === 'home') redCardsHome++;
        else if (side === 'away') redCardsAway++;
        events.push({
          type: 'red',
          side,
          clock,
          text: player ? `${player} — אדום` : 'כרטיס אדום',
          player,
          assist: '',
          isOwnGoal: false
        });
      } else if (detail.includes('yellow')) {
        if (side === 'home') yellowCardsHome++;
        else if (side === 'away') yellowCardsAway++;
      }
    }
  }

  const hasCards = redCardsHome > 0 || redCardsAway > 0 || yellowCardsHome > 0 || yellowCardsAway > 0;
  const cardStats = hasCards ? {
    possessionHome: 50,
    possessionAway: 50,
    shotsHome: 0,
    shotsAway: 0,
    shotsOnTargetHome: 0,
    shotsOnTargetAway: 0,
    cornersHome: 0,
    cornersAway: 0,
    yellowCardsHome,
    yellowCardsAway,
    redCardsHome,
    redCardsAway,
    dangerousAttacksHome: 0,
    dangerousAttacksAway: 0,
    homeDomPct: computeDominancePct({ possessionHome: 50, redCardsHome, redCardsAway }),
    cardsOnly: true
  } : null;

  return { keyEvents: events.slice(-16), cardStats };
}

function parseApiFootball(json) {
  const list = (json && Array.isArray(json.response)) ? json.response : [];
  const FINISHED_CODES = new Set(['FT', 'AET', 'PEN']);
  const LIVE_CODES = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE']);
  const POSTPONED_CODES = new Set(['PST', 'CANC', 'ABD', 'SUSP', 'INT', 'AWD', 'WO']);
  const now = Date.now();
  const out = [];

  for (const item of list) {
    const lgIdNum = Number(item && item.league && item.league.id);
    const leagueId = API_FOOTBALL_LEAGUE_MAP[lgIdNum];
    if (!leagueId) continue;
    const fx = item.fixture || {};
    const st = fx.status || {};
    const shortCode = String(st.short || 'NS').toUpperCase();
    const isFinished = FINISHED_CODES.has(shortCode);
    const isLive = LIVE_CODES.has(shortCode);
    const isPostponed = POSTPONED_CODES.has(shortCode);
    const isHalftime = shortCode === 'HT';
    const status = isFinished ? 'finished' : (isLive ? 'live' : 'open');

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

    const roundMatch = String((item.league && item.league.round) || '').match(/(\d+)/);
    const hsRaw = item.goals && item.goals.home;
    const asRaw = item.goals && item.goals.away;
    const hs = (status !== 'open' && hsRaw !== null && hsRaw !== undefined) ? Number(hsRaw) : null;
    const as = (status !== 'open' && asRaw !== null && asRaw !== undefined) ? Number(asRaw) : null;
    const parsedEvs = parseApiFootballEvents(item);

    out.push({
      source: 'apifootball',
      apiFootballId: String(fx.id || ''),
      league: leagueId,
      round: roundMatch ? Number(roundMatch[1]) : null,
      homeRaw: String((item.teams && item.teams.home && item.teams.home.name) || '').trim(),
      awayRaw: String((item.teams && item.teams.away && item.teams.away.name) || '').trim(),
      homeLogo: (item.teams && item.teams.home && item.teams.home.logo) || '',
      awayLogo: (item.teams && item.teams.away && item.teams.away.logo) || '',
      kickoffIso: fx.date,
      stadium: (fx.venue && fx.venue.name) ? fx.venue.name : '',
      status,
      espnState: status === 'finished' ? 'post' : (status === 'live' ? 'in' : 'pre'),
      postponed: isPostponed,
      isHalftime,
      homeScore: Number.isFinite(hs) ? hs : null,
      awayScore: Number.isFinite(as) ? as : null,
      minute,
      displayClock,
      liveStats: parsedEvs.cardStats || null,
      keyEvents: parsedEvs.keyEvents,
      syncedAt: now
    });
  }
  return out;
}

async function fetchWithEdgeCache(cacheKeyUrl, ttlSeconds, fetcher, force = false) {
  const now = Date.now();
  const memEntry = memCache.get(cacheKeyUrl);
  if (!force && memEntry && memEntry.expiresAt > now) {
    return memEntry.data;
  }
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheReq = new Request(cacheKeyUrl, { method: 'GET' });
  if (cache && !force) {
    try {
      const cached = await cache.match(cacheReq);
      if (cached) {
        const parsed = await cached.json();
        memCache.set(cacheKeyUrl, { data: parsed, expiresAt: now + ttlSeconds * 1000 });
        return parsed;
      }
    } catch (e) {}
  }
  const data = await fetcher();
  if (data) {
    // Error responses (rate limit etc.) are cached briefly only, so recovery is fast
    if (data.error) {
      memCache.set(cacheKeyUrl, { data, expiresAt: Date.now() + 60 * 1000 });
      return data;
    }
    memCache.set(cacheKeyUrl, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
    if (cache) {
      try {
        const res = new Response(JSON.stringify(data), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': `public, max-age=${ttlSeconds}`
          }
        });
        await cache.put(cacheReq, res);
      } catch (e) {}
    }
  }
  return data;
}

async function fetchAllEspn(force = false) {
  return fetchWithEdgeCache('https://cache.riskscore.internal/espn-v3', 20, async () => {
    const settled = await Promise.allSettled(
      ESPN_LEAGUES.map(async (lg) => {
        const months = getEspnMonthsToFetch(lg.back, lg.fwd);
        const byId = new Map();
        const monthResults = await Promise.allSettled(
          months.map(async (ym) => {
            const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/scoreboard?dates=${ym}`;
            const res = await fetch(url, { headers: ESPN_FETCH_HEADERS });
            if (!res.ok) return [];
            const json = await res.json();
            return parseEspnEvents(json, lg.id, lg.slug);
          })
        );
        monthResults.forEach(r => {
          if (r.status === 'fulfilled' && Array.isArray(r.value)) {
            r.value.forEach(ev => {
              if (ev && ev.espnEventId) byId.set(ev.espnEventId, ev);
            });
          }
        });
        // Fallback to default scoreboard (today/current matchday) if monthly queries returned nothing
        if (byId.size === 0) {
          try {
            const defRes = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/scoreboard`, { headers: ESPN_FETCH_HEADERS });
            if (defRes.ok) {
              const defJson = await defRes.json();
              parseEspnEvents(defJson, lg.id, lg.slug).forEach(ev => {
                if (ev && ev.espnEventId) byId.set(ev.espnEventId, ev);
              });
            }
          } catch (e) {}
        }
        const nowMs = Date.now();
        const minTs = nowMs - (lg.back + 1) * 86400000;
        const maxTs = nowMs + (lg.fwd + 1) * 86400000;
        return Array.from(byId.values()).filter(ev => {
          if (ev.status === 'live') return true;
          const ts = ev.kickoffIso ? Date.parse(ev.kickoffIso) : NaN;
          return isNaN(ts) || (ts >= minTs && ts <= maxTs);
        });
      })
    );
    const matches = [];
    settled.forEach(r => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        matches.push(...r.value);
      }
    });
    await enrichLiveEspnMatches(matches, force);
    return { syncedAt: Date.now(), matches };
  }, force);
}

async function fetchApiFootball(env, mode = 'live', force = false) {
  const apiKey = env && env.API_FOOTBALL_KEY ? String(env.API_FOOTBALL_KEY).trim() : '';
  if (!apiKey) {
    return { configured: false, syncedAt: Date.now(), matches: [], quota: { remaining: null, limit: 100 } };
  }
  const now = Date.now();
  const todayKey = getJerusalemDateKey(new Date());
  const cacheUrl = mode === 'today'
    ? `https://cache.riskscore.internal/apifb-today-${todayKey}-v3`
    : `https://cache.riskscore.internal/apifb-live-v3`;
  const ttl = mode === 'today' ? 1800 : 300;

  // Always respect rate-limit cooldown & low daily quota
  if (now < apiFbCooldownUntil) {
    const prev = memCache.get(cacheUrl);
    if (prev && prev.data) return prev.data;
    return { configured: true, skippedCooldown: true, syncedAt: now, matches: [], quota: { remaining: lastQuotaRemaining, limit: lastQuotaLimit } };
  }
  if (!force && lastQuotaRemaining !== null && lastQuotaRemaining <= 8) {
    const prev = memCache.get(cacheUrl);
    if (prev && prev.data) return prev.data;
    return { configured: true, skippedQuota: true, syncedAt: now, matches: [], quota: { remaining: lastQuotaRemaining, limit: lastQuotaLimit } };
  }

  return fetchWithEdgeCache(cacheUrl, ttl, async () => {
    const endpoint = mode === 'today'
      ? `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(todayKey)}&timezone=Asia%2FJerusalem`
      : `https://v3.football.api-sports.io/fixtures?live=all`;
    const res = await fetch(endpoint, { headers: { 'x-apisports-key': apiKey } });
    const remHdr = res.headers.get('x-ratelimit-requests-remaining');
    const limHdr = res.headers.get('x-ratelimit-requests-limit');
    if (remHdr !== null && remHdr !== '') lastQuotaRemaining = Number(remHdr);
    if (limHdr !== null && limHdr !== '') lastQuotaLimit = Number(limHdr);
    if (!res.ok) {
      if (res.status === 429) apiFbCooldownUntil = Date.now() + 75 * 1000;
      return { configured: true, error: `HTTP ${res.status}`, syncedAt: Date.now(), matches: [], quota: { remaining: lastQuotaRemaining, limit: lastQuotaLimit } };
    }
    const json = await res.json();
    const errObj = json && json.errors && typeof json.errors === 'object' ? Object.values(json.errors)[0] : null;
    const errLower = errObj ? String(errObj).toLowerCase() : '';
    if (errLower.includes('request limit') || errLower.includes('limit for the day')) {
      lastQuotaRemaining = 0;
      apiFbCooldownUntil = Date.now() + 30 * 60 * 1000;
    } else if (errLower.includes('too many requests')) {
      apiFbCooldownUntil = Date.now() + 75 * 1000;
    }
    const matches = errObj ? [] : parseApiFootball(json);
    return {
      configured: true,
      error: errObj ? String(errObj) : null,
      syncedAt: Date.now(),
      matches,
      quota: { remaining: lastQuotaRemaining, limit: lastQuotaLimit }
    };
  }, force);
}

// ─── 365Scores Public API (Unlimited, Real-Time Hebrew Feed for ALL 10 Competitions) ───
const COMP_365_LIST = [
  { cid: 42, league: 'ipl' },
  { cid: 43, league: 'leumit' },
  { cid: 49, league: 'il_cup' },
  { cid: 572, league: 'ucl' },
  { cid: 573, league: 'uel' },
  { cid: 7, league: 'epl' },
  { cid: 11, league: 'laliga' },
  { cid: 13, league: 'cdr' },
  { cid: 9, league: 'efl_cup' },
  { cid: 8, league: 'fa_cup' }
];

const COMP_365_MAP = Object.fromEntries(COMP_365_LIST.map(c => [c.cid, c.league]));

const TEAM_365_NORM = {
  // Israel (Ligat Ha'Al, Leumit, State Cup)
  'הפועל פתח תקוה': 'הפועל פתח תקווה',
  'מכבי פתח תקוה': 'מכבי פתח תקווה',
  'הפועל כפר-שלם': 'הפועל כפר שלם',
  'מ.ס קרית ים': 'מ.ס. קריית ים',
  'מ.ס. קרית ים': 'מ.ס. קריית ים',
  'מ.ס כפר קאסם סוהיב': 'מ.ס. כפר קאסם',
  'מ.ס. כפר קאסם סוהיב': 'מ.ס. כפר קאסם',
  'מ.ס כפר קאסם': 'מ.ס. כפר קאסם',
  'מ.ס אשדוד': 'מ.ס. אשדוד',
  'מכבי קרית גת': 'מכבי עירוני קריית גת',
  'מכבי קריית גת': 'מכבי עירוני קריית גת',
  'מכבי קרית מלאכי': 'מכבי קריית מלאכי',
  'עירוני קרית שמונה': 'עירוני קריית שמונה',
  'בני יהודה ת"א': 'בני יהודה תל אביב',
  'בני יהודה': 'בני יהודה תל אביב',
  'הפועל ת"א': 'הפועל תל אביב',
  'מכבי ת"א': 'מכבי תל אביב',
  'הפועל ב"ש': 'הפועל באר שבע',
  'הפועל ר"ג': 'הפועל רמת גן',
  'הפועל כפ"ס': 'הפועל כפר סבא',
  'הפועל ראשל"צ': 'הפועל ראשון לציון',
  'מכבי קביליו יפו': 'מכבי יפו',
  // England (EPL, EFL Cup, FA Cup)
  'ניוקאסל יונייטד': 'ניוקאסל',
  "איפסוויץ'": "איפסוויץ' טאון",
  'קובנטרי': 'קובנטרי סיטי',
  // Spain (La Liga, Copa del Rey)
  'אוסאסונה': 'אוססונה',
  'אלאבס': 'דפורטיבו אלאבס',
  'בטיס': 'ריאל בטיס',
  'ראיו ואיקנו': 'ראיו ואייקאנו',
  'ראסינג סנטאנדר': 'ראסינג סנטנדר',
  // Europe (UCL, UEL)
  'בודו גלימט': 'בודה/גלימט',
  'וייקינג': 'ויקינג',
  'לאסק לינץ': 'ל.א.ס.ק. לינץ',
  'סבאח': 'סבאך',
  'סלאביה פראג': 'סלביה פראג',
  'סלובן ברטיסלבה': 'סלובן ברטיסלאבה',
  'פ.ס.ו איינדהובן': 'פ.ס.וו. איינדהובן',
  "פסז'": "פריז סן-ז'רמן",
  'אופי כרתים': 'OFI כרתים',
  'אלקמאר': 'א.ז. אלקמאר',
  'אראראט-ארמניה': 'אררט-ארמניה',
  'ביאליסטוק': 'יגלוניה ביאליסטוק',
  'בשיקטאש': 'בשיקטש',
  'ליון': 'אולימפיק ליון',
  'מארסיי': 'אולימפיק מרסיי',
  'ניימיכן': 'אן.אה.סיי. ניימכן',
  "צ'לייה": 'צליה',
  'ראן': 'סטאד רן',
  "רויאל אוניון סן-ז'ילואז": 'יוניון סנט. גיל'
};

function norm365TeamName(name) {
  const clean = String(name || '').trim();
  return TEAM_365_NORM[clean] || clean;
}

function parse365GameEvents(game, statsJson = null) {
  const rawEvents = Array.isArray(game && game.events) ? game.events : [];
  const membersMap = new Map();
  (Array.isArray(game && game.members) ? game.members : []).forEach(m => {
    if (m && m.id != null) membersMap.set(m.id, String(m.name || '').trim());
  });
  const homeId = game && game.homeCompetitor ? game.homeCompetitor.id : null;
  const awayId = game && game.awayCompetitor ? game.awayCompetitor.id : null;
  const keyEvents = [];
  let redCardsHome = 0, redCardsAway = 0, yellowCardsHome = 0, yellowCardsAway = 0;

  rawEvents.forEach(ev => {
    if (!ev || !ev.eventType) return;
    const etId = Number(ev.eventType.id);
    const etName = String(ev.eventType.name || '').toLowerCase();
    const subName = String(ev.eventType.subTypeName || '').toLowerCase();
    const side = ev.competitorId === homeId ? 'home' : (ev.competitorId === awayId ? 'away' : 'home');
    const clock = String(ev.gameTimeDisplay || (ev.gameTime != null ? `${Math.round(Number(ev.gameTime))}'` : '')).trim();
    const player = membersMap.get(ev.playerId) || '';
    const extraList = Array.isArray(ev.extraPlayers) ? ev.extraPlayers : [];
    const assist = extraList.length ? (membersMap.get(extraList[0]) || '') : '';

    // Goal (id === 1)
    if (etId === 1 || etName === 'גול' || etName === 'goal') {
      if (subName.includes('פנדלים') || subName.includes('shootout')) return;
      const isOwnGoal = subName.includes('עצמי') || subName.includes('own');
      const isPenalty = subName.includes('פנדל') || subName.includes('pen');
      // 365Scores penalty shootout kicks have bare kick index ("1", "2", "3") without minute apostrophe "'"
      if (isPenalty && clock && !clock.includes("'") && !clock.includes('+') && /^\d+$/.test(clock) && Number(clock) <= 20) return;
      keyEvents.push({
        type: 'goal',
        side,
        clock,
        player,
        assist: (!isOwnGoal && !isPenalty) ? assist : '',
        isOwnGoal,
        text: player
          ? `${player}${isPenalty ? ' (פנדל)' : (isOwnGoal ? ' (עצמי)' : '')}`
          : (isPenalty ? 'גול (פנדל)' : 'גול')
      });
      return;
    }

    // Red card (id === 3) or Second Yellow
    if (etId === 3 || etName.includes('אדום') || etName.includes('red') || subName.includes('צהוב שני')) {
      if (side === 'home') redCardsHome++;
      else redCardsAway++;
      keyEvents.push({
        type: 'red',
        side,
        clock,
        player,
        text: player ? `${player} (כרטיס אדום)` : 'כרטיס אדום'
      });
      return;
    }

    // Yellow card (id === 2)
    if (etId === 2 || etName.includes('צהוב') || etName.includes('yellow')) {
      if (side === 'home') yellowCardsHome++;
      else yellowCardsAway++;
    }
  });

  // Parse full match stats if available from /web/game/stats/
  let liveStats = null;
  const rawStats = Array.isArray(statsJson && statsJson.statistics) ? statsJson.statistics : [];
  if (rawStats.length) {
    const readNum = (statId, compId) => {
      const row = rawStats.find(s => Number(s.id) === statId && s.competitorId === compId);
      if (!row || row.value == null) return null;
      const n = parseFloat(String(row.value).replace('%', '').trim());
      return Number.isFinite(n) ? n : null;
    };
    const pH = readNum(10, homeId);
    const pA = readNum(10, awayId);
    const shH = readNum(3, homeId);
    const shA = readNum(3, awayId);
    const sotH = readNum(4, homeId);
    const sotA = readNum(4, awayId);
    const cH = readNum(8, homeId);
    const cA = readNum(8, awayId);
    const rH = readNum(2, homeId);
    const rA = readNum(2, awayId);
    if (pH !== null || shH !== null || sotH !== null || cH !== null) {
      liveStats = {
        possessionHome: pH !== null ? Math.round(pH) : (pA !== null ? Math.max(0, 100 - Math.round(pA)) : 50),
        possessionAway: pA !== null ? Math.round(pA) : (pH !== null ? Math.max(0, 100 - Math.round(pH)) : 50),
        shotsHome: shH !== null ? Math.round(shH) : 0,
        shotsAway: shA !== null ? Math.round(shA) : 0,
        shotsOnTargetHome: sotH !== null ? Math.round(sotH) : 0,
        shotsOnTargetAway: sotA !== null ? Math.round(sotA) : 0,
        cornersHome: cH !== null ? Math.round(cH) : 0,
        cornersAway: cA !== null ? Math.round(cA) : 0,
        redCardsHome: Math.max(redCardsHome, rH !== null ? Math.round(rH) : 0),
        redCardsAway: Math.max(redCardsAway, rA !== null ? Math.round(rA) : 0),
        yellowCardsHome,
        yellowCardsAway
      };
      liveStats.dominanceHome = computeDominancePct(liveStats);
    }
  }

  if (!liveStats && (redCardsHome || redCardsAway || yellowCardsHome || yellowCardsAway)) {
    liveStats = {
      cardsOnly: true,
      redCardsHome,
      redCardsAway,
      yellowCardsHome,
      yellowCardsAway
    };
  }

  // Extract per-player shots (type === 3) from 365Scores lineups.members (zero extra subrequests!)
  const playerShots = {};
  let hasLineupStats = false;
  const collectLineupShots = (comp) => {
    const luMembers = comp && comp.lineups && Array.isArray(comp.lineups.members) ? comp.lineups.members : [];
    luMembers.forEach(p => {
      if (!p || !Array.isArray(p.stats) || !p.stats.length) return;
      hasLineupStats = true;
      const pName = membersMap.get(p.id) || String(p.name || '').trim();
      if (!pName) return;
      const shotStat = p.stats.find(s => Number(s.type) === 3 || String(s.name || '').includes('בעיטות לשער') || String(s.name || '').toLowerCase() === 'total shots');
      const val = shotStat ? parseInt(String(shotStat.value || '0'), 10) : 0;
      playerShots[pName] = Number.isFinite(val) && val > 0 ? val : 0;
    });
  };
  collectLineupShots(game && game.homeCompetitor);
  collectLineupShots(game && game.awayCompetitor);

  return {
    keyEvents: keyEvents.slice(-16),
    liveStats,
    playerShots: hasLineupStats ? playerShots : null,
    playerShotsVerified: hasLineupStats
  };
}

function parse365GamesList(json) {
  const games = Array.isArray(json && json.games) ? json.games : [];
  const out = [];
  games.forEach(g => {
    if (!g || !g.id) return;
    const league = COMP_365_MAP[Number(g.competitionId)];
    if (!league) return;
    const hc = g.homeCompetitor || {};
    const ac = g.awayCompetitor || {};
    const grp = Number(g.statusGroup);
    const statusText = String(g.statusText || '');
    const shortSt = String(g.shortStatusText || '');

    let status = 'open';
    let espnState = 'pre';
    let postponed = false;
    if (grp === 3) {
      status = 'live';
      espnState = 'in';
    } else if (grp === 4) {
      status = 'finished';
      espnState = 'post';
    } else if (statusText.includes('נדחה') || statusText.includes('בוטל') || shortSt.toLowerCase().includes('postp')) {
      postponed = true;
    }

    const isHalftime = status === 'live' && (statusText.includes('מחצית') || shortSt.toUpperCase() === 'HT');
    const rawHomeScore = Number(hc.score);
    const rawAwayScore = Number(ac.score);
    const homeScore = (status !== 'open' && Number.isFinite(rawHomeScore) && rawHomeScore >= 0) ? Math.round(rawHomeScore) : null;
    const awayScore = (status !== 'open' && Number.isFinite(rawAwayScore) && rawAwayScore >= 0) ? Math.round(rawAwayScore) : null;
    const minute = status === 'live' && Number.isFinite(Number(g.gameTime)) && Number(g.gameTime) > 0
      ? Math.round(Number(g.gameTime))
      : null;
    const displayClock = status === 'live'
      ? (isHalftime ? 'HT' : (g.gameTimeDisplay || (minute ? `${minute}'` : 'LIVE')))
      : (status === 'finished' ? 'סיום' : '');

    out.push({
      source: '365scores',
      espnEventId: `365_${g.id}`,
      apiFootballId: `365_${g.id}`,
      game365Id: String(g.id),
      league,
      round: Number(g.roundNum) || 1,
      homeRaw: norm365TeamName(hc.name),
      awayRaw: norm365TeamName(ac.name),
      homeLogo: '',
      awayLogo: '',
      kickoffIso: g.startTime || null,
      stadium: '',
      status,
      espnState,
      postponed,
      isHalftime,
      homeScore,
      awayScore,
      minute,
      displayClock,
      liveStats: null,
      keyEvents: [],
      scorerEventsVerified: false,
      syncedAt: Date.now()
    });
  });
  return out;
}

async function fetchAll365Scores(force = false) {
  return fetchWithEdgeCache('https://cache.riskscore.internal/365-all-v1', 20, async () => {
    const commonParams = 'appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6';
    const headers = {
      'User-Agent': 'Mozilla/5.0 (compatible; RiskScoreBot/1.0)',
      'Accept': 'application/json'
    };
    const byId = new Map();

    // Fetch current + recent results per competition in parallel (20 lightweight subrequests)
    await Promise.allSettled(COMP_365_LIST.map(async ({ cid }) => {
      const [curRes, resRes] = await Promise.allSettled([
        fetch(`https://webws.365scores.com/web/games/current/?${commonParams}&competitions=${cid}`, { headers }).then(r => r.ok ? r.json() : null),
        fetch(`https://webws.365scores.com/web/games/results/?${commonParams}&competitions=${cid}`, { headers }).then(r => r.ok ? r.json() : null)
      ]);
      if (resRes.status === 'fulfilled' && resRes.value) {
        parse365GamesList(resRes.value).forEach(m => byId.set(m.game365Id, m));
      }
      if (curRes.status === 'fulfilled' && curRes.value) {
        parse365GamesList(curRes.value).forEach(m => byId.set(m.game365Id, m));
      }
    }));

    // Filter out very old results (> 10 days ago) to keep payload clean
    const nowMs = Date.now();
    const minTs = nowMs - 10 * 86400 * 1000;
    const matches = Array.from(byId.values()).filter(m => {
      if (m.status === 'live') return true;
      const ts = m.kickoffIso ? Date.parse(m.kickoffIso) : NaN;
      return !Number.isFinite(ts) || ts >= minTs;
    });

    // Enrich live matches first, then recently finished matches (last 72h, newest first) with events, stats & playerShots
    // Cap at 12 matches (up to 24 subrequests) to stay well within Cloudflare's 50 subrequest limit
    const liveList = matches.filter(m => m.status === 'live');
    const recentFin = matches
      .filter(m => {
        if (m.status !== 'finished' || !m.kickoffIso) return false;
        const ts = Date.parse(m.kickoffIso);
        return Number.isFinite(ts) && (nowMs - ts) < 72 * 3600 * 1000;
      })
      .sort((a, b) => Date.parse(b.kickoffIso) - Date.parse(a.kickoffIso));
    const toEnrich = [...liveList, ...recentFin].slice(0, 12);

    if (toEnrich.length) {
      await Promise.allSettled(toEnrich.map(async (m) => {
        const detailTtl = m.status === 'live' ? 15 : 600;
        const detail = await fetchWithEdgeCache(
          `https://cache.riskscore.internal/365-game-${m.game365Id}-v4`,
          detailTtl,
          async () => {
            const [gRes, stRes] = await Promise.allSettled([
              fetch(`https://webws.365scores.com/web/game/?${commonParams}&gameId=${encodeURIComponent(m.game365Id)}`, { headers }).then(r => r.ok ? r.json() : null),
              fetch(`https://webws.365scores.com/web/game/stats/?${commonParams}&games=${encodeURIComponent(m.game365Id)}`, { headers }).then(r => r.ok ? r.json() : null)
            ]);
            const gameObj = gRes.status === 'fulfilled' && gRes.value ? gRes.value.game : null;
            if (!gameObj) return null;
            const statsObj = stRes.status === 'fulfilled' ? stRes.value : null;
            return parse365GameEvents(gameObj, statsObj);
          },
          force && m.status === 'live'
        );
        if (detail) {
          if (Array.isArray(detail.keyEvents)) m.keyEvents = detail.keyEvents;
          if (detail.liveStats) m.liveStats = detail.liveStats;
          if (detail.playerShots) m.playerShots = detail.playerShots;
          if (detail.playerShotsVerified) m.playerShotsVerified = true;
          if (m.status === 'finished') m.scorerEventsVerified = true;
        }
      }));
    }

    return { syncedAt: Date.now(), matches };
  }, force);
}

async function fetch365SingleGameDetail(gameId, force = false) {
  const cleanId = String(gameId || '').replace(/^365_/, '').trim();
  if (!cleanId) return null;
  const commonParams = 'appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6';
  const headers = {
    'User-Agent': 'Mozilla/5.0 (compatible; RiskScoreBot/1.0)',
    'Accept': 'application/json'
  };
  return fetchWithEdgeCache(
    `https://cache.riskscore.internal/365-game-${cleanId}-v4`,
    600,
    async () => {
      const [gRes, stRes] = await Promise.allSettled([
        fetch(`https://webws.365scores.com/web/game/?${commonParams}&gameId=${encodeURIComponent(cleanId)}`, { headers }).then(r => r.ok ? r.json() : null),
        fetch(`https://webws.365scores.com/web/game/stats/?${commonParams}&games=${encodeURIComponent(cleanId)}`, { headers }).then(r => r.ok ? r.json() : null)
      ]);
      const gameObj = gRes.status === 'fulfilled' && gRes.value ? gRes.value.game : null;
      if (!gameObj) return null;
      const statsObj = stRes.status === 'fulfilled' ? stRes.value : null;
      return parse365GameEvents(gameObj, statsObj);
    },
    force
  );
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const force = url.searchParams.get('force') === '1';

    if (path === '/' || path === '/api/health') {
      return new Response(JSON.stringify({
        ok: true,
        service: 'RiskScore Mini-365 Live Worker',
        primarySource: '365scores',
        competitions: COMP_365_LIST.map(c => c.league),
        espnFallback: true,
        jerusalemDate: getJerusalemDateKey(new Date()),
        endpoints: ['/api/health', '/api/live', '/api/today', '/api/game']
      }), { headers: CORS_HEADERS });
    }

    if (path === '/api/game') {
      const gid = url.searchParams.get('id') || '';
      const detail = await fetch365SingleGameDetail(gid, force);
      if (!detail) {
        return new Response(JSON.stringify({ ok: false, error: 'Game not found' }), {
          status: 404,
          headers: CORS_HEADERS
        });
      }
      return new Response(JSON.stringify({
        ok: true,
        game365Id: String(gid).replace(/^365_/, ''),
        keyEvents: detail.keyEvents || [],
        liveStats: detail.liveStats || null,
        playerShots: detail.playerShots || null,
        playerShotsVerified: Boolean(detail.playerShotsVerified),
        scorerEventsVerified: true
      }), {
        headers: {
          ...CORS_HEADERS,
          'Cache-Control': 'public, max-age=120'
        }
      });
    }

    if (path === '/api/live' || path === '/api/today') {
      const mode = path === '/api/today' ? 'today' : 'live';
      const data365 = await fetchAll365Scores(force);
      let matches = (data365 && Array.isArray(data365.matches)) ? data365.matches : [];
      let sourceUsed = '365scores';

      // Automatic fallback to ESPN if 365Scores returned too few matches
      if (matches.length < 15) {
        const espnData = await fetchAllEspn(force);
        const espnMatches = (espnData && Array.isArray(espnData.matches)) ? espnData.matches : [];
        if (espnMatches.length) {
          matches = [...matches, ...espnMatches];
          sourceUsed = matches.length > espnMatches.length ? '365scores+espn' : 'espn';
        }
      }

      const payload = {
        ok: true,
        mode,
        source: sourceUsed,
        syncedAt: Date.now(),
        espnCount: matches.length,
        scores365Count: (data365 && data365.matches ? data365.matches.length : 0),
        apiFootballConfigured: Boolean(env && env.API_FOOTBALL_KEY),
        apiFootballCount: 0,
        apiFootballError: null,
        quota: { remaining: lastQuotaRemaining, limit: lastQuotaLimit },
        espnMatches: matches,
        apiFootballMatches: []
      };
      return new Response(JSON.stringify(payload), {
        headers: {
          ...CORS_HEADERS,
          'Cache-Control': 'public, max-age=15'
        }
      });
    }

    // ─── Web Push Endpoints (Background Lock-Screen Notifications) ───
    if (path === '/api/push/vapid-public-key') {
      return new Response(JSON.stringify({
        ok: Boolean(env && env.VAPID_PUBLIC_KEY),
        publicKey: (env && env.VAPID_PUBLIC_KEY) || ''
      }), { headers: CORS_HEADERS });
    }

    if (path === '/api/push/subscribe' && request.method === 'POST') {
      if (!env || !env.PUSH_KV) {
        return new Response(JSON.stringify({ ok: false, error: 'PUSH_KV not configured' }), { status: 500, headers: CORS_HEADERS });
      }
      try {
        const body = await request.json();
        const uid = String(body && body.uid || '').trim();
        const sub = body && body.subscription;
        if (!uid || !sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
          return new Response(JSON.stringify({ ok: false, error: 'Invalid subscription payload' }), { status: 400, headers: CORS_HEADERS });
        }
        const subHash = await shortHashHex(sub.endpoint);
        const kvKey = `sub:${uid}:${subHash}`;
        const existing = await env.PUSH_KV.get(kvKey, 'json');
        const bets = Array.isArray(body.bets) ? body.bets.slice(0, 60) : (existing && Array.isArray(existing.bets) ? existing.bets : []);
        const notifiedKeys = (existing && Array.isArray(existing.notifiedKeys)) ? existing.notifiedKeys.slice(-80) : [];
        await env.PUSH_KV.put(kvKey, JSON.stringify({
          uid,
          leagueId: String(body.leagueId || existing?.leagueId || '').trim(),
          chatMuteMode: String(body.chatMuteMode || existing?.chatMuteMode || 'all'),
          subscription: sub,
          bets,
          notifiedKeys,
          updatedAt: Date.now()
        }));
        return new Response(JSON.stringify({ ok: true, key: kvKey, betsCount: bets.length }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 400, headers: CORS_HEADERS });
      }
    }

    if (path === '/api/push/unsubscribe' && request.method === 'POST') {
      if (!env || !env.PUSH_KV) return new Response(JSON.stringify({ ok: false }), { status: 500, headers: CORS_HEADERS });
      try {
        const body = await request.json();
        const uid = String(body && body.uid || '').trim();
        const endpoint = String(body && body.endpoint || '').trim();
        if (uid && endpoint) {
          const subHash = await shortHashHex(endpoint);
          await env.PUSH_KV.delete(`sub:${uid}:${subHash}`);
        }
        return new Response(JSON.stringify({ ok: true }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false }), { status: 400, headers: CORS_HEADERS });
      }
    }

    if (path === '/api/push/sync-bets' && request.method === 'POST') {
      if (!env || !env.PUSH_KV) return new Response(JSON.stringify({ ok: false }), { status: 500, headers: CORS_HEADERS });
      try {
        const body = await request.json();
        const uid = String(body && body.uid || '').trim();
        const bets = Array.isArray(body && body.bets) ? body.bets.slice(0, 60) : [];
        if (!uid) return new Response(JSON.stringify({ ok: false, error: 'Missing uid' }), { status: 400, headers: CORS_HEADERS });
        const list = await env.PUSH_KV.list({ prefix: `sub:${uid}:` });
        let updated = 0;
        await Promise.allSettled((list.keys || []).map(async (k) => {
          const rec = await env.PUSH_KV.get(k.name, 'json');
          if (!rec) return;
          rec.bets = bets;
          if (body.leagueId) rec.leagueId = String(body.leagueId).trim();
          if (body.chatMuteMode) rec.chatMuteMode = String(body.chatMuteMode);
          rec.updatedAt = Date.now();
          await env.PUSH_KV.put(k.name, JSON.stringify(rec));
          updated++;
        }));
        return new Response(JSON.stringify({ ok: true, updated, betsCount: bets.length }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 400, headers: CORS_HEADERS });
      }
    }

    if (path === '/api/push/notify-chat' && request.method === 'POST') {
      if (!env || !env.PUSH_KV) return new Response(JSON.stringify({ ok: false }), { status: 500, headers: CORS_HEADERS });
      try {
        const body = await request.json();
        const senderUid = String(body && body.senderUid || '').trim();
        const senderName = String(body && body.senderName || 'חבר ליגה').trim();
        const text = String(body && body.text || '').trim().slice(0, 140);
        const leagueId = String(body && body.leagueId || '').trim();
        const msgId = String(body && body.msgId || Date.now());
        const mentioned = new Set(Array.isArray(body && body.mentionedUids) ? body.mentionedUids.map(String) : []);
        if (!senderUid || !text) return new Response(JSON.stringify({ ok: false, error: 'Missing chat fields' }), { status: 400, headers: CORS_HEADERS });

        const list = await env.PUSH_KV.list({ prefix: 'sub:' });
        const appUrl = 'https://danmalka209090909090.github.io/RiskScoer12/';
        let sentCount = 0;
        await Promise.allSettled((list.keys || []).map(async (k) => {
          const rec = await env.PUSH_KV.get(k.name, 'json');
          if (!rec || !rec.subscription || rec.uid === senderUid) return;
          if (leagueId && rec.leagueId && rec.leagueId !== leagueId) return;
          const isMentioned = mentioned.has(String(rec.uid));
          const mode = rec.chatMuteMode || 'all';
          if (mode === 'none') return;
          if (mode === 'mentions' && !isMentioned) return;
          const res = await sendWebPush(rec.subscription, {
            uid: String(rec.uid || ''),
            category: 'chat',
            targetTab: 'chat',
            title: isMentioned ? `📣 ${senderName} תייג אותך בצ׳אט!` : `💬 ${senderName} בצ׳אט`,
            body: text,
            tag: `chat_${msgId}`,
            url: appUrl
          }, env);
          if (res.expired) await env.PUSH_KV.delete(k.name);
          else if (res.ok) sentCount++;
        }));
        return new Response(JSON.stringify({ ok: true, sentCount }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 400, headers: CORS_HEADERS });
      }
    }

    if (path === '/api/push/notify-users' && request.method === 'POST') {
      if (!env || !env.PUSH_KV) return new Response(JSON.stringify({ ok: false }), { status: 500, headers: CORS_HEADERS });
      try {
        const body = await request.json();
        const targetUids = Array.isArray(body && body.targetUids) ? body.targetUids.map(String).filter(Boolean) : [];
        const title = String(body && body.title || 'RiskScore').slice(0, 100);
        const msgBody = String(body && body.body || '').slice(0, 160);
        const tag = String(body && body.tag || ('rs_u_' + Date.now()));
        const category = String(body && body.category || 'system').slice(0, 24);
        const targetTab = String(body && body.targetTab || '').slice(0, 24);
        if (!targetUids.length || !msgBody) return new Response(JSON.stringify({ ok: false }), { status: 400, headers: CORS_HEADERS });
        const appUrl = 'https://danmalka209090909090.github.io/RiskScoer12/';
        let sentCount = 0;
        await Promise.allSettled(targetUids.map(async (uid) => {
          const list = await env.PUSH_KV.list({ prefix: `sub:${uid}:` });
          await Promise.allSettled((list.keys || []).map(async (k) => {
            const rec = await env.PUSH_KV.get(k.name, 'json');
            if (!rec || !rec.subscription) return;
            const res = await sendWebPush(rec.subscription, { uid: String(uid), category, targetTab, title, body: msgBody, tag, url: appUrl }, env);
            if (res.expired) await env.PUSH_KV.delete(k.name);
            else if (res.ok) sentCount++;
          }));
        }));
        return new Response(JSON.stringify({ ok: true, sentCount }), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 400, headers: CORS_HEADERS });
      }
    }

    if (path === '/api/push/test' && request.method === 'POST') {
      try {
        const body = await request.json();
        const sub = body && body.subscription;
        if (!sub || !sub.endpoint || !sub.keys) {
          return new Response(JSON.stringify({ ok: false, error: 'Missing subscription' }), { status: 400, headers: CORS_HEADERS });
        }
        const res = await sendWebPush(sub, {
          title: '🔔 התראות RiskScore פעילות 24/7!',
          body: 'תקבל עדכון לטלפון גם כשהאפליקציה סגורה: גולים, כובשים, אדומים, בעיטות והמלצות Cash Out.',
          tag: 'rs_push_test_' + Date.now(),
          url: 'https://danmalka209090909090.github.io/RiskScoer12/'
        }, env);
        return new Response(JSON.stringify(res), { headers: CORS_HEADERS });
      } catch (e) {
        return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), { status: 500, headers: CORS_HEADERS });
      }
    }

    return new Response(JSON.stringify({ ok: false, error: 'Not found' }), {
      status: 404,
      headers: CORS_HEADERS
    });
  },

  async scheduled(event, env, ctx) {
    // Keep free 365Scores edge cache warm 24/7 AND send background Web Push notifications to locked phones!
    ctx.waitUntil((async () => {
      const data365 = await fetchAll365Scores(true);
      const matches = (data365 && Array.isArray(data365.matches)) ? data365.matches : [];
      if (matches.length && env && env.PUSH_KV && env.VAPID_PRIVATE_JWK && env.VAPID_PUBLIC_KEY) {
        await runBackgroundPushChecks(env, matches);
      }
    })());
  }
};

// ─── Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID ES256) Pure Web Crypto ───
function b64urlEncode(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function shortHashHex(str) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(str || '')));
  return Array.from(new Uint8Array(digest).slice(0, 8)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
}

async function hkdfExpand(prk, infoBytes, length) {
  const out = await hmacSha256(prk, concatBytes(infoBytes, new Uint8Array([1])));
  return out.slice(0, length);
}

async function createVapidAuthHeader(endpoint, env) {
  const origin = new URL(endpoint).origin;
  const enc = new TextEncoder();
  const headerB64 = b64urlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = b64urlEncode(enc.encode(JSON.stringify({
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: 'mailto:riskscore@danmalka2090.workers.dev'
  })));
  const signingInput = `${headerB64}.${payloadB64}`;
  const privJwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const key = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(signingInput));
  const jwt = `${signingInput}.${b64urlEncode(new Uint8Array(sig))}`;
  return `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function encryptWebPushPayload(subscription, payloadStr) {
  const enc = new TextEncoder();
  const uaPubBytes = b64urlDecode(subscription.keys.p256dh);
  const authSecret = b64urlDecode(subscription.keys.auth);

  const localKp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPubBytes = new Uint8Array(await crypto.subtle.exportKey('raw', localKp.publicKey));
  const uaPubKey = await crypto.subtle.importKey('raw', uaPubBytes, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaPubKey }, localKp.privateKey, 256));

  const prkKey = await hmacSha256(authSecret, sharedSecret);
  const keyInfo = concatBytes(enc.encode('WebPush: info\0'), uaPubBytes, asPubBytes);
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);
  const cek = await hkdfExpand(prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExpand(prk, enc.encode('Content-Encoding: nonce\0'), 12);

  const plaintext = concatBytes(enc.encode(payloadStr), new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext));

  const rsBytes = new Uint8Array([0, 0, 16, 0]); // 4096 big-endian
  const idLen = new Uint8Array([asPubBytes.length]);
  return concatBytes(salt, rsBytes, idLen, asPubBytes, ciphertext);
}

async function sendWebPush(subscription, payloadObj, env) {
  if (!env || !env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY) {
    return { ok: false, error: 'VAPID not configured' };
  }
  const body = await encryptWebPushPayload(subscription, JSON.stringify(payloadObj));
  const authHeader = await createVapidAuthHeader(subscription.endpoint, env);
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Authorization': authHeader,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      'TTL': '300',
      'Urgency': 'high'
    },
    body
  });
  return {
    ok: res.ok,
    status: res.status,
    expired: res.status === 404 || res.status === 410
  };
}

// ─── 24/7 Background Push Evaluator (Runs every 2 min in Cron) ───
function normTeamWorker(s) {
  return String(s || '').replace(/["'״׳`´.\-־\s]/g, '').toLowerCase();
}

function normHebSkelWorker(w) {
  return String(w || '')
    .replace(/["'״׳`´\-־.]/g, '')
    .replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ץ/g, 'צ').replace(/ף/g, 'פ').replace(/ך/g, 'כ')
    .replace(/וו/g, 'ו').replace(/יי/g, 'י').replace(/ט/g, 'ת').replace(/ק/g, 'כ').replace(/ס/g, 'ש')
    .replace(/[אהוי]/g, '').trim();
}

function matchPlayerWorker(pick, evName) {
  const a = String(pick || '').replace(/^ga__/, '').replace(/__\d+$/, '').trim();
  const b = String(evName || '').trim();
  if (!a || !b) return false;
  const aN = a.replace(/["'״׳`´]/g, '').toLowerCase();
  const bN = b.replace(/["'״׳`´]/g, '').toLowerCase();
  if (aN.length >= 3 && (bN.includes(aN) || aN.includes(bN))) return true;
  const aW = a.split(/[\s\-־]+/).filter(Boolean);
  const bW = b.split(/[\s\-־]+/).filter(Boolean);
  const aS = aW.map(normHebSkelWorker).filter(x => x.length >= 2);
  const bS = bW.map(normHebSkelWorker).filter(x => x.length >= 2);
  if (aS.length && bS.length) {
    const aL = aS[aS.length - 1], bL = bS[bS.length - 1];
    if (aL === bL && (aS.length === 1 || bS.length === 1 || aW[0][0] === bW[0][0])) return true;
  }
  return false;
}

function evalSimpleBetWorker(bet, m) {
  const hs = Number(m.homeScore ?? 0);
  const as = Number(m.awayScore ?? 0);
  const mk = bet.market;
  const pk = bet.pick;
  if (mk === '1x2') return (pk === '1' && hs > as) || (pk === 'X' && hs === as) || (pk === '2' && as > hs);
  if (mk === 'dc') return (pk === '1X' && hs >= as) || (pk === 'X2' && as >= hs) || (pk === '12' && hs !== as);
  if (mk === 'ou25') return ((pk === 'over25' || pk === 'over') && (hs + as) >= 3) || ((pk === 'under25' || pk === 'under') && (hs + as) <= 2);
  if (mk === 'btts') return (pk === 'yes' && hs > 0 && as > 0) || (pk === 'no' && (hs === 0 || as === 0));
  if (mk === 'handicap') return (pk === 'home-1' && (hs - as) >= 2) || (pk === 'away-1' && (as - hs) >= 2) || (pk === 'home+1' && hs >= as) || (pk === 'away+1' && as >= hs);
  if (mk === 'scorer') return (m.keyEvents || []).some(e => e.type === 'goal' && !e.isOwnGoal && matchPlayerWorker(pk, e.player));
  if (mk === 'score_assist') return (m.keyEvents || []).some(e => e.type === 'goal' && !e.isOwnGoal && (matchPlayerWorker(pk, e.player) || matchPlayerWorker(pk, e.assist)));
  if (mk === 'shots' && m.playerShots) {
    const idx = String(pk || '').lastIndexOf('__');
    const pl = idx > 0 ? String(pk).slice(0, idx) : String(pk || '');
    const ln = idx > 0 ? (parseInt(String(pk).slice(idx + 2), 10) || 2) : 2;
    for (const [k, v] of Object.entries(m.playerShots)) {
      if (matchPlayerWorker(pl, k) && Number(v) >= ln) return true;
    }
    return false;
  }
  return null;
}

async function runBackgroundPushChecks(env, matches) {
  const prevState = (await env.PUSH_KV.get('state:prev_matches', 'json')) || {};
  const nextState = {};
  const matchByG365 = new Map();
  const matchByPair = new Map();

  matches.forEach(m => {
    if (!m || !m.game365Id) return;
    matchByG365.set(String(m.game365Id), m);
    matchByPair.set(`${normTeamWorker(m.homeRaw)}|${normTeamWorker(m.awayRaw)}`, m);
    if (m.status === 'live' || m.status === 'finished') {
      const redCount = (m.keyEvents || []).filter(e => e.type === 'red').length;
      nextState[m.game365Id] = {
        status: m.status,
        hs: Number(m.homeScore ?? 0),
        as: Number(m.awayScore ?? 0),
        reds: redCount
      };
    }
  });

  await env.PUSH_KV.put('state:prev_matches', JSON.stringify(nextState));

  const subList = await env.PUSH_KV.list({ prefix: 'sub:' });
  if (!subList.keys || !subList.keys.length) return;

  const appUrl = 'https://danmalka209090909090.github.io/RiskScoer12/';
  await Promise.allSettled(subList.keys.map(async (k) => {
    const rec = await env.PUSH_KV.get(k.name, 'json');
    if (!rec || !rec.subscription || !Array.isArray(rec.bets) || !rec.bets.length) return;
    const seen = new Set(Array.isArray(rec.notifiedKeys) ? rec.notifiedKeys : []);
    const toSend = [];

    const findMatchForBet = (b) => {
      if (b.game365Id && matchByG365.has(String(b.game365Id))) return matchByG365.get(String(b.game365Id));
      const p1 = `${normTeamWorker(b.home)}|${normTeamWorker(b.away)}`;
      if (matchByPair.has(p1)) return matchByPair.get(p1);
      const p2 = `${normTeamWorker(b.away)}|${normTeamWorker(b.home)}`;
      if (matchByPair.has(p2)) return matchByPair.get(p2);
      return null;
    };

    rec.bets.forEach(b => {
      if (!b || b.settled) return;
      const m = findMatchForBet(b);
      if (!m || (m.status !== 'live' && m.status !== 'finished')) return;
      const prev = prevState[m.game365Id];
      const hs = Number(m.homeScore ?? 0);
      const as = Number(m.awayScore ?? 0);
      const min = Number(m.minute ?? 0);
      const winning = evalSimpleBetWorker(b, m);
      const pot = Math.round((Number(b.stake) || 0) * (Number(b.odds) || 1));

      // 1. Goal in user's bet match
      if (m.status === 'live' && prev && (hs > prev.hs || as > prev.as)) {
        const gKey = `g_${m.game365Id}_${hs}_${as}`;
        if (!seen.has(gKey)) {
          seen.add(gKey);
          const homeScored = hs > prev.hs;
          const scorerSide = homeScored ? m.homeRaw : m.awayRaw;
          const sideKey = homeScored ? 'home' : 'away';
          const goals = (m.keyEvents || []).filter(e => e.type === 'goal');
          const lastG = [...goals].reverse().find(e => e.side === sideKey) || goals[goals.length - 1];
          const pl = lastG && lastG.player ? ` (${lastG.player})` : '';
          const statusTxt = winning === true ? 'ההימור שלך מוביל!' : (winning === false ? 'ההימור שלך בפיגור' : 'המשחק שבהימור שלך התעדכן');
          toSend.push({
            title: `⚽ גול של ${scorerSide}!${pl}`,
            body: `${m.homeRaw} ${hs}:${as} ${m.awayRaw} (דקה ${min}׳) — ${statusTxt}`,
            tag: gKey,
            url: appUrl
          });
        }
      }

      // 2. Red card in user's bet match
      const curReds = (m.keyEvents || []).filter(e => e.type === 'red');
      if (m.status === 'live' && prev && curReds.length > (prev.reds || 0)) {
        const rKey = `r_${m.game365Id}_${curReds.length}`;
        if (!seen.has(rKey)) {
          seen.add(rKey);
          const lastR = curReds[curReds.length - 1];
          const team = lastR.side === 'away' ? m.awayRaw : m.homeRaw;
          toSend.push({
            title: `🟥 כרטיס אדום ל${team}!`,
            body: `${lastR.player ? lastR.player + ' הורחק • ' : ''}${m.homeRaw} ${hs}:${as} ${m.awayRaw} (דקה ${min}׳)`,
            tag: rKey,
            url: appUrl
          });
        }
      }

      // 3. Scorer / Score+Assist / Shots HIT!
      if (m.status === 'live' && winning === true && (b.market === 'scorer' || b.market === 'score_assist' || b.market === 'shots')) {
        const pKey = `prop_${b.id}`;
        if (!seen.has(pKey)) {
          seen.add(pKey);
          const title = b.market === 'shots'
            ? `🎯🔥 הימור הבעיטות שלך תפס!`
            : (b.market === 'score_assist' ? '⚽🎯 השחקן שלך כבש/בישל!' : '⚽🔥 הכובש שלך הבקיע!');
          toSend.push({
            title,
            body: `${b.label} ב-${m.homeRaw} ${hs}:${as} ${m.awayRaw} • אפשר למשוך Cash Out (~${Math.round(pot * 0.98)} ₪)!`,
            tag: pKey,
            url: appUrl
          });
        }
      }

      // 4. Smart Cash Out suggestion (min >= 65 winning, or min >= 78 fragile 1-goal lead)
      if (m.status === 'live' && winning === true && ['1x2', 'dc', 'handicap', 'ou25', 'btts'].includes(b.market)) {
        const diff = Math.abs(hs - as);
        if (min >= 78 && diff <= 1) {
          const lateKey = `co_late_${b.id}`;
          if (!seen.has(lateKey)) {
            seen.add(lateKey);
            toSend.push({
              title: `😬 דקות אחרונות — אולי שווה לצאת?`,
              body: `${m.homeRaw} ${hs}:${as} ${m.awayRaw} (דקה ${min}׳) • ${b.label} מוביל ביתרון שברירי — בדוק Cash Out!`,
              tag: lateKey,
              url: appUrl
            });
          }
        } else if (min >= 65) {
          const midKey = `co_mid_${b.id}`;
          if (!seen.has(midKey)) {
            seen.add(midKey);
            toSend.push({
              title: `💸 ההימור מתקרב — אולי שווה לצאת?`,
              body: `${m.homeRaw} ${hs}:${as} ${m.awayRaw} (דקה ${min}׳) • ${b.label} מוביל (צפי ${pot} ₪) — בדוק Cash Out!`,
              tag: midKey,
              url: appUrl
            });
          }
        }
      }

      // 5. Match just finished & bet won!
      if (m.status === 'finished' && prev && prev.status === 'live' && winning === true) {
        const wKey = `win_${b.id}`;
        if (!seen.has(wKey)) {
          seen.add(wKey);
          toSend.push({
            title: `🏆 זכית ב-${pot} ₪!`,
            body: `${m.homeRaw} ${hs}:${as} ${m.awayRaw} הסתיים — ${b.label} תפס!`,
            tag: wKey,
            url: appUrl
          });
        }
      }
    });

    if (!toSend.length) return;
    let expired = false;
    for (const msg of toSend.slice(0, 4)) {
      const r = await sendWebPush(rec.subscription, { uid: String(rec.uid || ''), targetTab: 'live', ...msg }, env);
      if (r.expired) { expired = true; break; }
    }
    if (expired) {
      await env.PUSH_KV.delete(k.name);
    } else {
      rec.notifiedKeys = Array.from(seen).slice(-80);
      await env.PUSH_KV.put(k.name, JSON.stringify(rec));
    }
  }));
}
