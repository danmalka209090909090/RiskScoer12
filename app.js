let firebaseApp = null;
let auth = null;
let db = null;
let firebaseReady = false;

async function loadFirebaseAsync() {
  try {
    const [appMod, authMod, storeMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js')
    ]);
    fbAuthMod = authMod;
    fbStoreMod = storeMod;
    firebaseApp = appMod.initializeApp(FIREBASE_CONFIG);
    auth = authMod.getAuth(firebaseApp);
    try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (e) {}
    db = storeMod.getFirestore(firebaseApp);
    firebaseReady = true;
    attachFirebaseAuth();
  } catch (e) {
    console.warn('Firebase offline/fallback mode');
  }
}

const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('riskscore_v3_sync') : null;

function createInitialState() {
  return {
    leagueId: LEAGUE_ID,
    leagueName: 'ליגת החבר׳ה',
    enabledLeagues: ['ipl', 'leumit', 'ucl', 'epl', 'laliga', 'uel', 'il_cup', 'cdr', 'efl_cup', 'fa_cup'],
    adminEmail: ADMIN_EMAIL,
    whatsappPhone: '',
    lastWhatsappRound: null,
    whatsappPhone: '',
    lastWhatsappRound: null,
    activeRound: 15,
    members: [
      {
        uid: 'admin_dan',
        email: ADMIN_EMAIL,
        name: 'דן (מנהל הליגה)',
        avatar: '👑',
        role: 'admin',
        status: 'approved',
        balance: 1000,
        totalWon: 0,
        totalStaked: 0,
        hits: 0,
        misses: 0,
        streak: 0,
        upsetHits: 0,
        joinedAt: new Date().toISOString()
      }
    ],
    matches: JSON.parse(JSON.stringify(INITIAL_MATCHES)),
    bets: [], // { id, uid, matchId, round, market, pick, label, odds, stake, trashTalk, createdAt, reactions: {}, settled: false, won: null, payout: 0 }
    h2hChallenges: [], // { id, challengerUid, opponentUid, matchId, stake, status: 'pending'|'accepted'|'declined'|'settled', winnerUid, createdAt }
    tournament: null,
    bailoutRequests: [], // { id, uid, message, status: 'pending'|'approved'|'rejected', approvedAmount: 0, createdAt }
    ledger: [], // { id, uid, type, amount, note, actor, createdAt }
    chatMessages: [
      {
        id: 'msg_welcome',
        uid: 'admin_dan',
        text: 'ברוכים הבאים ל-RiskScore מחזור 15! אף אחד לא רואה את ההימורים של אחרים עד שריקת הפתיחה של כל משחק. תנו בראש 🔥',
        replyTo: null,
        reactions: {},
        createdAt: new Date().toISOString()
      }
    ]
  };
}

let state = loadLocalState();
let ui = {
  tab: 'dashboard', // 'dashboard' | 'standings' | 'league' | 'chat' | 'live' | 'profile' | 'admin'
  matchFilter: 'all', // 'all' | 'open' | 'bet' | 'finished'
  showFinishedMatches: false,
  showLiveFinished: false,
  selectedRound: 15,
  selectedLeumitRound: 17,
  selectedDayFilter: 'today',
  sidebarOpen: false,
  seenTournamentId: null,
  selectedUclRound: 7,
  selectedEplRound: 16,
  selectedLaligaRound: 17,
  selectedUelRound: 7,
  selectedIlCupRound: 8,
  selectedCdrRound: 32,
  selectedEflCupRound: 4,
  selectedFaCupRound: 3,
  selectedLeague: 'all', // 'all' | 'ipl' | 'ucl'
  leagueTableView: 'ipl', // 'ipl' | 'ucl'
  portfolioRange: 'ALL', // '1D' | '1W' | '1M' | 'ALL'
  portfolioSubTab: 'open', // 'open' | 'history' | 'ledger'
  portfolioSearch: '',
  portfolioHideBal: false,
  portfolioChartIdx: null,
  portfolioCalcOpen: false,
  expandedIntel: {},
  selectedBetMatchId: null,
  h2hMatchId: null,
  draftMarket: '1x2',
  draftPick: null,
  draftStake: 100,
  draftTrash: '',
  replyToMsgId: null,
  chatInput: '',
  soundOn: true,
  authMode: 'login', // 'login' | 'register' | 'magic'
  pendingEmailInput: '',
  pendingPassInput: '',
  pendingNameInput: '',
  pendingAvatarInput: '⚽',
  currentUser: null, // { uid, email, displayName, emailVerified, isLocal }
  authLoading: true,
  syncMode: 'local', // 'cloud' | 'local'
  cloudHydrated: false,
  seenChatIds: null,
  seenPendingUids: null,
  seenH2HKeys: null,
  unreadChatCount: 0,
  inboxOpen: false,
  inboxFilter: 'all', // 'all' | 'bets' | 'chat' | 'social'
  confirmRemoveUid: null,
  adminSubTab: 'approvals', // 'approvals' | 'bankroll' | 'bailouts' | 'matches' | 'sync'
  parlayLegs: [],
  parlayStake: 100,
  parlayOpen: false,
  leagueModalOpen: false,
  confirmDeleteLeague: false,
  roundReadyForWhatsapp: null
};

function loadLocalState() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.matches) && Array.isArray(parsed.members)) {
        return parsed;
      }
    }
  } catch (e) {}
  return createInitialState();
}

function saveLocalCache() {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(state));
  } catch (e) {}
  if (bc) {
    try { bc.postMessage({ type: 'state_sync', state }); } catch (e) {}
  }
  if (typeof syncOpenBetsToPushWorker === 'function') syncOpenBetsToPushWorker();
}

const NOTIFIED_WINS_KEY = 'rs_notified_wins_v1';
function getNotifiedWinSet() {
  if (!ui.notifiedWinIds) {
    ui.notifiedWinIds = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(NOTIFIED_WINS_KEY) || '[]');
      if (Array.isArray(saved)) saved.forEach(id => ui.notifiedWinIds.add(id));
    } catch (e) {}
  }
  return ui.notifiedWinIds;
}
function hasWinBeenNotified(betId) {
  return Boolean(betId && getNotifiedWinSet().has(betId));
}
function markWinNotified(betId) {
  if (!betId) return;
  const s = getNotifiedWinSet();
  s.add(betId);
  try { localStorage.setItem(NOTIFIED_WINS_KEY, JSON.stringify(Array.from(s).slice(-200))); } catch (e) {}
}

// ─── Per-User Dynamic Notification Inbox (Local + Service Worker Offline Sync) ───
const RS_INBOX_DB_NAME = 'riskscore_inbox_db';
const RS_INBOX_DB_STORE = 'pending_pushes';

function inferInboxCategory(tag, title) {
  const s = (String(tag || '') + ' ' + String(title || '')).toLowerCase();
  if (s.includes('chat_')) return 'chat';
  if (s.includes('h2h_') || s.includes('אתגר')) return 'h2h';
  if (s.includes('trn_') || s.includes('טורניר')) return 'tournament';
  if (s.includes('pending_') || s.includes('להצטרף')) return 'admin';
  if (s.includes('win_') || s.includes('זכית')) return 'win';
  if (s.includes('co_') || s.includes('cashout') || s.includes('לצאת')) return 'cashout';
  if (s.includes('red') || s.includes('r_') || s.includes('אדום')) return 'red';
  if (s.includes('g_') || s.includes('goal') || s.includes('גול') || s.includes('prop_') || s.includes('scorer') || s.includes('shots') || s.includes('nearwin') || s.includes('oneaway') || s.includes('parlay_near')) return 'goal';
  if (s.includes('bet_') || s.includes('הימור נשלח')) return 'bet';
  if (s.includes('pre45') || s.includes('שריקת')) return 'reminder';
  return 'system';
}

function inferInboxTargetTab(category) {
  if (category === 'chat') return 'chat';
  if (category === 'goal' || category === 'red' || category === 'cashout') return 'live';
  if (category === 'win' || category === 'bet') return 'portfolio';
  if (category === 'tournament') return 'tournament';
  if (category === 'admin') return 'admin';
  if (category === 'h2h' || category === 'reminder') return 'dashboard';
  return 'dashboard';
}

function getInboxStorageKey(uid) {
  const cleanUid = String(uid || (ui.currentUser && ui.currentUser.uid) || '').trim();
  if (!cleanUid) return '';
  return `rs_inbox_v1_${LEAGUE_ID}_${cleanUid}`;
}

function getUserInbox(uid) {
  const key = getInboxStorageKey(uid);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function getUnreadInboxCount(uid) {
  return getUserInbox(uid).reduce((acc, it) => acc + (it && !it.read ? 1 : 0), 0);
}

function updateAppBadgeCount(count) {
  try {
    const n = Math.max(0, Number(count) || 0);
    if (typeof navigator !== 'undefined') {
      if (n > 0 && typeof navigator.setAppBadge === 'function') {
        navigator.setAppBadge(n).catch(() => {});
      } else if (n === 0 && typeof navigator.clearAppBadge === 'function') {
        navigator.clearAppBadge().catch(() => {});
      }
    }
  } catch (e) {}
}

function syncInboxBadgeDom() {
  try {
    const uid = ui.currentUser && ui.currentUser.uid;
    if (!uid) return;
    const unread = getUnreadInboxCount(uid);
    updateAppBadgeCount(unread);
    const badgeEl = document.getElementById('inbox-header-badge');
    const btnEl = document.getElementById('inbox-header-btn');
    if (badgeEl) {
      if (unread > 0) {
        badgeEl.textContent = '+' + (unread > 99 ? '99' : unread);
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.textContent = '';
        badgeEl.classList.add('hidden');
      }
    }
    if (btnEl) {
      btnEl.classList.toggle('inbox-btn-has-unread', unread > 0);
    }
    const adminExtras = canGiveMoney()
      ? (state.members.filter(m => m.status === 'pending').length + state.bailoutRequests.filter(b => b.status === 'pending').length)
      : 0;
    const total = unread + adminExtras;
    document.title = total > 0 ? `(+${total}) RiskScore` : 'RiskScore';
  } catch (e) {}
}

function saveUserInbox(uid, items) {
  const key = getInboxStorageKey(uid);
  if (!key) return;
  const trimmed = Array.isArray(items) ? items.slice(0, 80) : [];
  try { localStorage.setItem(key, JSON.stringify(trimmed)); } catch (e) {}
  syncInboxBadgeDom();
}

function isUserTypingInInput() {
  try {
    const el = document.activeElement;
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  } catch (e) {
    return false;
  }
}

function addInboxNotification(opts) {
  if (!opts || (!opts.title && !opts.body)) return null;
  const uid = String(opts.uid || (ui.currentUser && ui.currentUser.uid) || '').trim();
  if (!uid) return null;
  const items = getUserInbox(uid);
  const tag = String(opts.tag || '').trim();
  if (tag && items.some(it => it && it.tag === tag)) {
    return null;
  }
  const category = String(opts.category || inferInboxCategory(tag, opts.title));
  const targetTab = String(opts.targetTab || inferInboxTargetTab(category));
  const item = {
    id: opts.id || tag || ('inb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    uid,
    title: String(opts.title || 'התראה חדשה'),
    body: String(opts.body || ''),
    tag,
    category,
    targetTab,
    createdAt: opts.createdAt || new Date().toISOString(),
    read: Boolean(opts.read),
    fromPush: Boolean(opts.fromPush)
  };
  items.unshift(item);
  saveUserInbox(uid, items);
  if (!opts.skipRender && typeof render === 'function') {
    if (ui.inboxOpen || !isUserTypingInInput()) {
      render();
    } else {
      syncInboxBadgeDom();
    }
  }
  return item;
}

function markInboxItemRead(itemId, navigate = true) {
  const uid = ui.currentUser && ui.currentUser.uid;
  if (!uid) return;
  const items = getUserInbox(uid);
  let targetTab = '';
  let changed = false;
  items.forEach(it => {
    if (it && it.id === itemId) {
      if (!it.read) { it.read = true; changed = true; }
      targetTab = it.targetTab || inferInboxTargetTab(it.category);
    }
  });
  if (changed) saveUserInbox(uid, items);
  if (navigate && targetTab) {
    ui.inboxOpen = false;
    ui.sidebarOpen = false;
    if (targetTab === 'chat') ui.unreadChatCount = 0;
    ui.tab = targetTab;
    playTone('click');
    render();
    try { window.scrollTo(0, 0); } catch (e) {}
  } else {
    render();
  }
}

function markAllInboxRead() {
  const uid = ui.currentUser && ui.currentUser.uid;
  if (!uid) return;
  const items = getUserInbox(uid).map(it => ({ ...it, read: true }));
  ui.unreadChatCount = 0;
  saveUserInbox(uid, items);
  playTone('click');
  render();
}

function clearReadInboxItems() {
  const uid = ui.currentUser && ui.currentUser.uid;
  if (!uid) return;
  const remaining = getUserInbox(uid).filter(it => it && !it.read);
  saveUserInbox(uid, remaining);
  playTone('click');
  render();
}

function clearAllInboxItems() {
  const uid = ui.currentUser && ui.currentUser.uid;
  if (!uid) return;
  ui.unreadChatCount = 0;
  saveUserInbox(uid, []);
  playTone('click');
  render();
}

function sendPushToUsers(targetUids, title, body, tag, category = 'system', targetTab = 'dashboard') {
  try {
    const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';
    const uids = Array.isArray(targetUids) ? targetUids.map(String).filter(Boolean) : [];
    if (!workerUrl || !uids.length || !body) return;
    fetch(`${workerUrl}/api/push/notify-users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUids: uids, title, body, tag, category, targetTab })
    }).catch(() => {});
  } catch (e) {}
}

function openSwInboxDbClient() {
  return new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') return reject(new Error('no_idb'));
      const req = indexedDB.open(RS_INBOX_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RS_INBOX_DB_STORE)) {
          db.createObjectStore(RS_INBOX_DB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
}

let swDrainInFlight = false;
async function drainSwPendingPushes() {
  const myUid = ui.currentUser && ui.currentUser.uid;
  if (!myUid || swDrainInFlight) return;
  swDrainInFlight = true;
  try {
    const db = await openSwInboxDbClient();
    const allRows = await new Promise((resolve) => {
      try {
        const tx = db.transaction(RS_INBOX_DB_STORE, 'readonly');
        const req = tx.objectStore(RS_INBOX_DB_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (e) {
        resolve([]);
      }
    });
    const toImport = allRows
      .filter(r => r && (!r.uid || String(r.uid) === String(myUid)))
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));

    let imported = 0;
    const deleteIds = [];
    toImport.forEach(r => {
      deleteIds.push(r.id);
      const added = addInboxNotification({
        id: r.id,
        uid: myUid,
        title: r.title,
        body: r.body,
        tag: r.tag || r.id,
        category: r.category,
        targetTab: r.targetTab,
        createdAt: r.createdAt,
        fromPush: true,
        skipRender: true
      });
      if (added) imported++;
    });

    if (deleteIds.length) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(RS_INBOX_DB_STORE, 'readwrite');
          const store = tx.objectStore(RS_INBOX_DB_STORE);
          deleteIds.forEach(id => store.delete(id));
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      });
    }
    db.close();
    syncInboxBadgeDom();
    if (imported > 0 && typeof render === 'function' && (ui.inboxOpen || !isUserTypingInInput())) {
      render();
    }
  } catch (e) {
  } finally {
    swDrainInFlight = false;
  }
}

// Listen for real-time pushes from Service Worker & return-from-background sync
if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('message', (ev) => {
    const msg = ev && ev.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'RS_PUSH_RECEIVED' && msg.item) {
      const myUid = ui.currentUser && ui.currentUser.uid;
      if (myUid && (!msg.item.uid || String(msg.item.uid) === String(myUid))) {
        addInboxNotification({ ...msg.item, uid: myUid, fromPush: true });
        drainSwPendingPushes();
      }
    } else if (msg.type === 'RS_OPEN_INBOX') {
      ui.inboxOpen = true;
      drainSwPendingPushes();
      if (typeof render === 'function') render();
    }
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      drainSwPendingPushes();
    }
  });
}

function sanitizeForFirestore(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
}

function saveCloudPatch(patchObj) {
  saveLocalCache();
  if (firebaseReady && db && fbStoreMod && ui.currentUser && !ui.currentUser.isLocal) {
    ui.pendingCloudWrites = (ui.pendingCloudWrites || 0) + 1;
    const cleanPatch = sanitizeForFirestore(patchObj);
    fbStoreMod.setDoc(fbStoreMod.doc(db, 'leagues', LEAGUE_ID), cleanPatch, { merge: true })
      .catch((err) => {
        console.warn('Firestore write failed:', err);
        showToast('שגיאת סנכרון ענן: ' + (err?.code || err?.message || ''), 'red');
      })
      .finally(() => {
        ui.pendingCloudWrites = Math.max(0, (ui.pendingCloudWrites || 1) - 1);
      });
  }
}

function buildFullCloudMaps() {
  const membersMap = {};
  (state.members || []).forEach(m => { if (m && m.uid) membersMap[m.uid] = m; });
  const betsMap = {};
  (state.bets || []).forEach(b => { if (b && b.id) betsMap[b.id] = b; });
  const chatMap = {};
  (state.chatMessages || []).forEach(c => { if (c && c.id) chatMap[c.id] = c; });
  const bailoutsMap = {};
  (state.bailoutRequests || []).forEach(b => { if (b && b.id) bailoutsMap[b.id] = b; });
  const ledgerMap = {};
  (state.ledger || []).forEach(l => { if (l && l.id) ledgerMap[l.id] = l; });
  const matchesMap = {};
  (state.matches || []).forEach(m => { if (m && m.id) matchesMap[m.id] = m; });
  const h2hMap = {};
  (state.h2hChallenges || []).forEach(c => { if (c && c.id) h2hMap[c.id] = c; });
  return { leagueName: state.leagueName || 'ליגת החבר׳ה', workerUrl: state.workerUrl || '', enabledLeagues: getEnabledLeagues(), membersMap, betsMap, chatMap, bailoutsMap, ledgerMap, matchesMap, h2hMap, tournament: state.tournament || null };
}

function hydrateCloudState(data) {
  const base = createInitialState();
  const mMap = data.membersMap && typeof data.membersMap === 'object' ? data.membersMap : null;
  const bMap = data.betsMap && typeof data.betsMap === 'object' ? data.betsMap : null;
  const cMap = data.chatMap && typeof data.chatMap === 'object' ? data.chatMap : null;
  const blMap = data.bailoutsMap && typeof data.bailoutsMap === 'object' ? data.bailoutsMap : null;
  const lMap = data.ledgerMap && typeof data.ledgerMap === 'object' ? data.ledgerMap : null;
  const mtMap = data.matchesMap && typeof data.matchesMap === 'object' ? data.matchesMap : null;
  const hMap = data.h2hMap && typeof data.h2hMap === 'object' ? data.h2hMap : null;

  const members = mMap ? Object.values(mMap).filter(Boolean) : (Array.isArray(data.members) ? data.members : []);
  const bets = bMap ? Object.values(bMap).filter(Boolean) : (Array.isArray(data.bets) ? data.bets : []);
  const chatMessages = cMap ? Object.values(cMap).filter(Boolean) : (Array.isArray(data.chatMessages) ? data.chatMessages : []);
  const bailoutRequests = blMap ? Object.values(blMap).filter(Boolean) : (Array.isArray(data.bailoutRequests) ? data.bailoutRequests : []);
  const ledger = lMap ? Object.values(lMap).filter(Boolean) : (Array.isArray(data.ledger) ? data.ledger : []);
  const h2hChallenges = hMap ? Object.values(hMap).filter(Boolean) : (Array.isArray(data.h2hChallenges) ? data.h2hChallenges : []);
  h2hChallenges.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  // Merge cloud match overrides over seeded matches so new rounds are always present
  const cloudMatches = mtMap ? mtMap : Object.fromEntries((Array.isArray(data.matches) ? data.matches : []).map(m => [m.id, m]));
  const matches = mergeAllMatches(cloudMatches);

  chatMessages.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  bailoutRequests.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  ledger.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const prevReady = ui.cloudHydrated;
  const prevMatchesMap = prevReady ? Object.fromEntries((state.matches || []).map(m => [m.id, m])) : null;
  registerMyLeague(LEAGUE_ID, data.leagueName || state.leagueName || LEAGUE_ID);
  const myUid = ui.currentUser ? ui.currentUser.uid : null;

  let enabledLeagues = Array.isArray(data.enabledLeagues) && data.enabledLeagues.length
    ? [...data.enabledLeagues]
    : [...(state.enabledLeagues || base.enabledLeagues)];
  if (LEAGUE_ID === DEFAULT_LEAGUE_ID) {
    ['leumit', 'il_cup', 'cdr', 'efl_cup', 'fa_cup'].forEach(cId => {
      if (!enabledLeagues.includes(cId)) enabledLeagues.push(cId);
    });
  }
  state = {
    ...base,
    leagueName: data.leagueName || state.leagueName || base.leagueName,
    workerUrl: data.workerUrl !== undefined ? data.workerUrl : (state.workerUrl || ''),
    enabledLeagues,
    members,
    bets,
    chatMessages: chatMessages.slice(-80),
    bailoutRequests,
    ledger: ledger.slice(0, 120),
    matches,
    h2hChallenges,
    managerUid: data.managerUid || '',
    tournament: data.tournament || null
  };

  // Detect new chat messages, H2H challenges, wins & pending join requests (per-user dynamic Inbox)
  const curChatIds = new Set(state.chatMessages.map(c => c.id));
  const curPending = state.members.filter(m => m.status === 'pending');
  const curPendingUids = new Set(curPending.map(m => m.uid));
  const curH2HKeys = new Set((state.h2hChallenges || []).map(c => `${c.id}_${c.status}_${c.lastProposerUid || ''}_${c.stake || 0}`));

  if (myUid) {
    if (prevReady && prevMatchesMap) checkLiveGoalAndBetNotifications(prevMatchesMap);

    // Wins (even if settled while app was closed, up to 48h ago, deduplicated permanently)
    state.bets.forEach(b => {
      if (b.uid === myUid && b.settled && (b.payout || 0) > 0 && b.settledAt && !hasWinBeenNotified(b.id)) {
        const ageMs = Date.now() - new Date(b.settledAt).getTime();
        markWinNotified(b.id);
        if (ageMs >= 0 && ageMs < 48 * 3600 * 1000) {
          sendPersonalNotification(
            '🏆 זכית בסכום הסופי!',
            `נכנסו ${fmtMoney(b.payout)} לקופה שלך!`,
            'win_' + b.id,
            { category: 'win', targetTab: 'portfolio', createdAt: b.settledAt }
          );
        }
      }
    });

    // Missed chat messages while app was closed (first hydration for this user)
    const chatSeenTsKey = `rs_last_chat_seen_ts_${LEAGUE_ID}_${myUid}`;
    const myMember = state.members.find(m => m.uid === myUid) || null;
    const mode = ui.chatMuteMode || 'all';
    if (!prevReady) {
      let lastSeenTs = 0;
      try { lastSeenTs = Number(localStorage.getItem(chatSeenTsKey) || 0) || 0; } catch (e) {}
      if (lastSeenTs > 0 && ui.tab !== 'chat' && mode !== 'none') {
        const missed = state.chatMessages.filter(c => {
          if (!c || c.uid === myUid) return false;
          const ts = new Date(c.createdAt || 0).getTime();
          if (!ts || ts <= lastSeenTs) return false;
          if (mode === 'mentions' && !isChatMessageMentioningMe(c, myMember)) return false;
          return true;
        });
        missed.slice(-15).forEach(m => {
          const sender = state.members.find(u => u.uid === m.uid);
          const senderName = sender ? sender.name : 'חבר ליגה';
          const mentionedMe = isChatMessageMentioningMe(m, myMember);
          addInboxNotification({
            uid: myUid,
            title: mentionedMe ? `📣 ${senderName} תייג אותך בצ׳אט!` : `💬 ${senderName} בצ׳אט`,
            body: String(m.text || '').slice(0, 120),
            tag: 'chat_' + m.id,
            category: 'chat',
            targetTab: 'chat',
            createdAt: m.createdAt,
            skipRender: true
          });
        });
        if (missed.length > 0) {
          ui.unreadChatCount = (ui.unreadChatCount || 0) + missed.length;
        }
      }
      try { localStorage.setItem(chatSeenTsKey, String(Date.now())); } catch (e) {}
    } else if (ui.seenChatIds) {
      const newMsgs = state.chatMessages.filter(c => !ui.seenChatIds.has(c.id) && c.uid !== myUid);
      if (newMsgs.length > 0) {
        let alertedAny = false;
        if (ui.tab !== 'chat') {
          ui.unreadChatCount = (ui.unreadChatCount || 0) + newMsgs.length;
        }
        newMsgs.forEach(msg => {
          const sender = state.members.find(m => m.uid === msg.uid);
          const senderName = sender ? sender.name : 'חבר ליגה';
          const mentionedMe = isChatMessageMentioningMe(msg, myMember);
          const shouldAlert = mode === 'all' || (mode === 'mentions' && mentionedMe);
          if (shouldAlert && ui.tab !== 'chat') {
            alertedAny = true;
            sendPersonalNotification(
              mentionedMe ? `📣 ${senderName} תייג אותך בצ׳אט!` : `💬 ${senderName} שלח הודעה בצ׳אט`,
              String(msg.text || '').slice(0, 120),
              'chat_' + msg.id,
              { category: 'chat', targetTab: 'chat', createdAt: msg.createdAt }
            );
          }
        });
        if (alertedAny) playTone('chat');
      }
      try { localStorage.setItem(chatSeenTsKey, String(Date.now())); } catch (e) {}
    }

    // Dynamic H2H challenge updates for this user (pending turn / accepted / settled)
    if (prevReady && ui.seenH2HKeys) {
      (state.h2hChallenges || []).forEach(c => {
        if (!c || (c.challengerUid !== myUid && c.opponentUid !== myUid)) return;
        const key = `${c.id}_${c.status}_${c.lastProposerUid || ''}_${c.stake || 0}`;
        if (ui.seenH2HKeys.has(key)) return;
        const match = state.matches.find(m => m.id === c.matchId);
        const matchLabel = match ? `${match.home} - ${match.away}` : (c.matchLabel || 'משחק בליגה');
        const otherUid = c.challengerUid === myUid ? c.opponentUid : c.challengerUid;
        const other = state.members.find(m => m.uid === otherUid);
        const otherName = other ? other.name : 'חבר ליגה';
        if (c.status === 'pending' && c.lastProposerUid !== myUid) {
          playTone('chat');
          sendPersonalNotification(
            `⚔️ אתגר ראש בראש מ-${otherName}!`,
            `${matchLabel} • הצעה על ${fmtMoney(c.stake)}${c.note ? ` ("${c.note}")` : ''}`,
            'h2h_p_' + key,
            { category: 'h2h', targetTab: 'dashboard' }
          );
        } else if (c.status === 'accepted' && c.lastProposerUid === myUid) {
          playTone('win');
          sendPersonalNotification(
            `🤝 ${otherName} אישר את האתגר!`,
            `${matchLabel} • קופה נעולה על ${fmtMoney(c.pot)}`,
            'h2h_a_' + c.id,
            { category: 'h2h', targetTab: 'dashboard' }
          );
        } else if (c.status === 'settled') {
          const won = c.winnerUid === myUid;
          const draw = c.winnerUid === 'draw_refund';
          sendPersonalNotification(
            won ? `🏆 ניצחת באתגר נגד ${otherName}!` : (draw ? `🤝 תיקו באתגר נגד ${otherName}` : `⚔️ הפסדת באתגר נגד ${otherName}`),
            won ? `זכית בקופה של ${fmtMoney(c.pot)} (${matchLabel})` : (draw ? `${fmtMoney(c.stake)} הוחזרו לקופה (${matchLabel})` : `${matchLabel}`),
            'h2h_s_' + c.id,
            { category: won ? 'win' : 'h2h', targetTab: 'dashboard' }
          );
        }
      });
    } else if (!prevReady) {
      // On initial open, surface any active H2H challenges currently waiting on this user's response
      (state.h2hChallenges || []).forEach(c => {
        if (!c || c.status !== 'pending' || c.lastProposerUid === myUid) return;
        if (c.challengerUid !== myUid && c.opponentUid !== myUid) return;
        const match = state.matches.find(m => m.id === c.matchId);
        if (match && (isMatchStarted(match) || match.status === 'finished')) return;
        const otherUid = c.challengerUid === myUid ? c.opponentUid : c.challengerUid;
        const other = state.members.find(m => m.uid === otherUid);
        const matchLabel = match ? `${match.home} - ${match.away}` : (c.matchLabel || 'משחק בליגה');
        addInboxNotification({
          uid: myUid,
          title: `⚔️ ממתין לתגובתך: אתגר מ-${other ? other.name : 'חבר ליגה'}`,
          body: `${matchLabel} • ${fmtMoney(c.stake)}`,
          tag: `h2h_p_${c.id}_${c.status}_${c.lastProposerUid || ''}_${c.stake || 0}`,
          category: 'h2h',
          targetTab: 'dashboard',
          createdAt: c.createdAt,
          skipRender: true
        });
      });
    }
  }

  if (prevReady && ui.seenPendingUids && canGiveMoney()) {
    const newPending = curPending.filter(m => !ui.seenPendingUids.has(m.uid));
    if (newPending.length > 0) {
      playTone('join');
      newPending.forEach(p => {
        addInboxNotification({
          title: '🙋 בקשת הצטרפות לליגה',
          body: `${p.name} (${p.email || ''}) ביקש להצטרף לליגה וממתין לאישור.`,
          tag: 'pending_' + p.uid,
          category: 'admin',
          targetTab: 'admin'
        });
      });
    }
  }
  if (prevReady && state.tournament && state.tournament.id && state.tournament.id !== ui.seenTournamentId) {
    playTone('win');
    sendPersonalNotification(
      '🏆 טורניר חדש נפתח בליגה!',
      `${state.tournament.title || 'טורניר חדש'} — היכנסו עכשיו להירשם!`,
      'trn_' + state.tournament.id,
      { category: 'tournament', targetTab: 'tournament' }
    );
  }
  if (state.tournament && state.tournament.id) {
    ui.seenTournamentId = state.tournament.id;
  }

  ui.seenChatIds = curChatIds;
  ui.seenPendingUids = curPendingUids;
  ui.seenH2HKeys = curH2HKeys;
  saveLocalCache();
  if (myUid) {
    drainSwPendingPushes();
    if (ui.notificationsOn && !ui.webPushAutoSubscribed && typeof subscribeToWebPush === 'function') {
      ui.webPushAutoSubscribed = true;
      subscribeToWebPush(false);
    }
  }
  checkUpcomingMatchReminders();
  autoAdvanceTournamentIfReady();
}

function saveState() {
  const maps = buildFullCloudMaps();
  // the database rules let only the owner write league settings
  if (!isAdminUser()) { delete maps.leagueName; delete maps.workerUrl; delete maps.enabledLeagues; }
  saveCloudPatch(maps);
}

if (bc) {
  bc.onmessage = (ev) => {
    if (ev.data && ev.data.type === 'state_sync' && ev.data.state) {
      const incoming = ev.data.state;
      const incomingMatchesMap = Object.fromEntries((incoming.matches || []).map(m => [m.id, m]));
      state = {
        ...incoming,
        matches: mergeAllMatches(incomingMatchesMap)
      };
      render();
    }
  };
}

// Audio Synthesizer (no external files)
let audioCtx = null;
function playTone(type) {
  if (!ui.soundOn) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (type === 'chat') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'join') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(1046.5, now + 0.2);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.43);
    } else if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  } catch (e) {}
}

// Unlock Web Audio on first user interaction so incoming alerts can play
['pointerdown', 'keydown'].forEach(evt => {
  window.addEventListener(evt, () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch (e) {}
  }, { once: true, passive: true });
});

function showToast(msg, tone = 'rose') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  const colors = tone === 'red'
    ? 'bg-rose-500/15 border-rose-500/45 text-rose-100'
    : tone === 'green'
      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-100'
      : 'bg-ink border-ink text-cream';
  el.className = `toast-enter pointer-events-auto rounded-xl border px-4 py-3 text-sm font-bold shadow-lg ${colors}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 5000);
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtMoney(n) {
  const val = Math.round(Number(n) || 0);
  return `${val.toLocaleString('he-IL')} ₪`;
}

function isSuperAdmin() {
  const em = (ui.currentUser && ui.currentUser.email || '').toLowerCase();
  return Boolean(em && em === ADMIN_EMAIL.toLowerCase());
}

function isAdminUser() {
  const em = (ui.currentUser && ui.currentUser.email || '').toLowerCase();
  return Boolean(em && em === ADMIN_EMAIL.toLowerCase());
}

function getActiveMember() {
  if (!ui.currentUser) return null;
  const email = (ui.currentUser.email || '').toLowerCase();
  return state.members.find(m => m.uid === ui.currentUser.uid || (m.email && m.email.toLowerCase() === email)) || null;
}

// Per-Match Kickoff Reveal & Lock Rule
function isMatchStarted(match) {
  if (!match) return false;
  if (match.manualLock) return true;
  if (match.postponed) return false;
  if (match.status === 'finished' || match.status === 'live') return true;
  if (match.kickoffIso) {
    const ko = Date.parse(match.kickoffIso);
    if (!isNaN(ko) && Date.now() >= ko) return true;
  }
  return false;
}

function isMatchEndedPendingResult(match) {
  if (!match || match.status === 'finished' || match.postponed) return false;
  if (match.kickoffIso) {
    const ko = Date.parse(match.kickoffIso);
    const now = Date.now();
    if (!isNaN(ko)) {
      if (match.status === 'live') {
        // Stale non-ESPN live match from > 4 hours ago cannot still be live
        return !match.fromEspn && now > (ko + 240 * 60 * 1000);
      }
      return now >= (ko + 135 * 60 * 1000);
    }
  }
  return false;
}

function isMatchLiveNow(match) {
  if (!match || match.status === 'finished' || match.postponed) return false;
  if (isMatchEndedPendingResult(match)) return false;
  if (match.status === 'live') return true;
  // If ESPN explicitly reports pre-match (e.g. delayed kickoff), do not show a fake live badge
  if (match.fromEspn && match.espnState === 'pre') return false;
  if (match.kickoffIso) {
    const ko = Date.parse(match.kickoffIso);
    const now = Date.now();
    if (!isNaN(ko) && now >= ko && now < (ko + 115 * 60 * 1000)) return true;
  }
  return false;
}

function getLiveMatchSeconds(match) {
  if (!match) return 60;
  if (match.isHalftime || match.displayClock === 'מחצית') return 45 * 60;
  const now = Date.now();
  if (match.minute !== null && match.minute !== undefined && Number(match.minute) > 0) {
    const baseSec = Number(match.minute) * 60;
    const syncedAt = Number(match.espnClockSyncedAt || match.espnSyncedAt || match.manualLiveUpdatedAt || 0);
    const extraSec = syncedAt > 0 ? Math.max(0, Math.min(75, Math.floor((now - syncedAt) / 1000))) : 0;
    return Math.min(95 * 60, baseSec + extraSec);
  }
  if (match.kickoffIso) {
    const ko = Date.parse(match.kickoffIso);
    if (!isNaN(ko)) {
      const elapsedSec = Math.floor((now - ko) / 1000);
      if (elapsedSec < 0) return 60;
      if (elapsedSec <= 47 * 60) return Math.max(60, Math.min(45 * 60, elapsedSec));
      if (elapsedSec <= 62 * 60) return 45 * 60; // ~15m halftime break
      return Math.min(94 * 60, Math.max(45 * 60, elapsedSec - 15 * 60));
    }
  }
  return 60;
}

function getLiveMinute(match) {
  return Math.max(1, Math.min(120, Math.floor(getLiveMatchSeconds(match) / 60)));
}

function getLiveClockLabel(match, withSeconds = false) {
  if (!match) return '1′';
  if (match.isHalftime || match.displayClock === 'מחצית') return 'מחצית';
  if (match.displayClock && match.displayClock.includes('+')) return match.displayClock;
  if (withSeconds) {
    const totalSec = getLiveMatchSeconds(match);
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  if (match.displayClock) return match.displayClock;
  return `${getLiveMinute(match)}′`;
}

function getLeagueMeta(match) {
  const l = match.league || 'ipl';
  if (l === 'ucl') return { id: 'ucl', label: '🏆 ליגת האלופות', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/35' };
  return { id: 'ipl', label: '🇮🇱 ליגת העל', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };
}

function fmtArrowProfit(val) {
  const n = Math.round(Number(val) || 0);
  if (n > 0) return `<span class="text-emerald-400 font-semibold tabular-nums inline-flex items-center gap-0.5">▲ +${n} ₪</span>`;
  if (n < 0) return `<span class="text-rose-400 font-semibold tabular-nums inline-flex items-center gap-0.5">▼ -${Math.abs(n)} ₪</span>`;
  return `<span class="text-muted font-semibold tabular-nums">0 ₪</span>`;
}

function checkLiveGoalAndBetNotifications(prevMatchesMap) {
  const member = getActiveMember();
  if (!member || !prevMatchesMap) return;
  if (!ui.notifiedGoalKeys) ui.notifiedGoalKeys = new Set();
  if (!ui.notifiedNearWinKeys) ui.notifiedNearWinKeys = new Set();
  if (!ui.notifiedCashOutKeys) ui.notifiedCashOutKeys = new Set();
  if (!ui.notifiedRedKeys) ui.notifiedRedKeys = new Set();

  const myOpenBets = (state.bets || []).filter(b => b.uid === member.uid && !b.settled);
  const myOpenH2H = (state.h2hChallenges || []).filter(c => c.status === 'accepted' && (c.challengerUid === member.uid || c.opponentUid === member.uid));
  const myMatchIds = new Set();
  myOpenBets.forEach(b => {
    if (b.matchId) myMatchIds.add(b.matchId);
    if (b.isParlay && Array.isArray(b.legs)) b.legs.forEach(l => l.matchId && myMatchIds.add(l.matchId));
  });
  myOpenH2H.forEach(c => c.matchId && myMatchIds.add(c.matchId));

  (state.matches || []).forEach(m => {
    if (!m || m.status !== 'live' || !myMatchIds.has(m.id)) return;
    const prev = prevMatchesMap[m.id];
    const hs = Number(m.homeScore ?? 0);
    const as = Number(m.awayScore ?? 0);
    const prevHs = prev ? Number(prev.homeScore ?? 0) : hs;
    const prevAs = prev ? Number(prev.awayScore ?? 0) : as;
    const scoreChanged = prev && (hs > prevHs || as > prevAs);

    if (scoreChanged) {
      const gKey = `goal_${m.id}_${hs}_${as}`;
      if (!ui.notifiedGoalKeys.has(gKey)) {
        ui.notifiedGoalKeys.add(gKey);
        const homeScored = hs > prevHs;
        const scorerSide = homeScored ? m.home : m.away;
        const sideKey = homeScored ? 'home' : 'away';
        const goalEvents = (Array.isArray(m.keyEvents) ? m.keyEvents : []).filter(e => e && e.type === 'goal');
        const latestGoal = [...goalEvents].reverse().find(e => e.side === sideKey) || goalEvents[goalEvents.length - 1];
        const scorerName = latestGoal && latestGoal.player ? ` (${latestGoal.player})` : '';

        // Check if user has a single bet on this match to show live status & Cash Out hint
        const myMatchBet = myOpenBets.find(b => !b.isParlay && b.matchId === m.id);
        let extraHint = 'המשחק שבהימור שלך התעדכן!';
        if (myMatchBet) {
          const ev = evaluateLiveBetStatus(myMatchBet);
          const co = getCashOutDetails(myMatchBet, m);
          if (ev && ev.state === 'winning') {
            extraHint = (co && co.value > myMatchBet.stake)
              ? `ההימור שלך מוביל! Cash Out זמין: ${fmtMoney(co.value)}`
              : `ההימור שלך מוביל כרגע (${myMatchBet.label})!`;
          } else if (ev && ev.state === 'losing') {
            extraHint = (co && co.value > 0)
              ? `ההימור שלך בפיגור (${myMatchBet.label}) • Cash Out: ${fmtMoney(co.value)}`
              : `ההימור שלך בפיגור כרגע (${myMatchBet.label})`;
          }
        }

        playTone('win');
        sendPersonalNotification(
          `⚽ גול של ${scorerSide}!${scorerName}`,
          `${m.home} ${hs}:${as} ${m.away} (דקה ${m.minute ?? 0}׳) — ${extraHint}`,
          gKey
        );
      }
    }

    // Red card alert on user's bet matches
    const curReds = (Array.isArray(m.keyEvents) ? m.keyEvents : []).filter(e => e && e.type === 'red');
    const prevRedsCount = prev && Array.isArray(prev.keyEvents)
      ? prev.keyEvents.filter(e => e && e.type === 'red').length
      : curReds.length;
    if (prev && curReds.length > prevRedsCount) {
      const latestRed = curReds[curReds.length - 1];
      const rKey = `red_${m.id}_${curReds.length}`;
      if (!ui.notifiedRedKeys.has(rKey)) {
        ui.notifiedRedKeys.add(rKey);
        const teamName = latestRed.side === 'away' ? m.away : m.home;
        const playerTag = latestRed.player ? ` ל-${latestRed.player}` : '';
        sendPersonalNotification(
          `🟥 כרטיס אדום ל${teamName}!`,
          `אדום${playerTag} ב-${m.home} ${hs}:${as} ${m.away} (דקה ${m.minute ?? 0}׳) — בדוק את ה-Cash Out שלך!`,
          rKey
        );
      }
    }
  });

  // Check bets getting close to winning + smart Cash Out suggestions
  myOpenBets.forEach(bet => {
    const liveEval = evaluateLiveBetStatus(bet);
    if (!liveEval) return;
    if (bet.isParlay && Array.isArray(bet.legs)) {
      if (liveEval.state === 'losing') return;
      let winLegs = 0;
      bet.legs.forEach(leg => {
        const lm = state.matches.find(x => x.id === leg.matchId);
        if (!lm || (lm.status !== 'live' && lm.status !== 'finished')) return;
        const ok = Boolean(evaluateStandardBetWin({ market: leg.market, pick: leg.pick, matchId: leg.matchId }, Number(lm.homeScore ?? 0), Number(lm.awayScore ?? 0)));
        if (ok) winLegs++;
      });
      if (bet.legs.length >= 2 && winLegs >= bet.legs.length - 1) {
        const pKey = `parlay_near_${bet.id}_${winLegs}`;
        if (!ui.notifiedNearWinKeys.has(pKey)) {
          ui.notifiedNearWinKeys.add(pKey);
          sendPersonalNotification(
            '🔥 הקומבו שלך קרוב לזכייה!',
            `${winLegs} מתוך ${bet.legs.length} משחקים תופסים כרגע • זכייה צפויה: ${fmtMoney(Math.round(bet.stake * bet.odds))}`,
            pKey
          );
        }
      }
      return;
    }

    const m = state.matches.find(x => x.id === bet.matchId);
    if (!m || m.status !== 'live') return;
    const hs = Number(m.homeScore ?? 0);
    const as = Number(m.awayScore ?? 0);
    const min = Number(m.minute ?? 0);
    const coInfo = getCashOutDetails(bet, m);
    const coVal = coInfo ? coInfo.value : 0;

    if ((bet.market === 'scorer' || bet.market === 'score_assist') && liveEval.scorerHit) {
      const sKey = `scorer_hit_${bet.id}`;
      if (!ui.notifiedNearWinKeys.has(sKey)) {
        ui.notifiedNearWinKeys.add(sKey);
        playTone('win');
        const coText = coVal > 0 ? ` • אפשר לצאת כבר עכשיו ב-${fmtMoney(coVal)} (Cash Out)!` : '';
        sendPersonalNotification(
          bet.market === 'score_assist' ? '⚽🎯 השחקן שלך כבש/בישל!' : '⚽🔥 הכובש שלך הבקיע!',
          `${bet.pick} תפס ב-${m.home} ${hs}:${as} ${m.away} — זכייה צפויה: ${fmtMoney(liveEval.projected)}${coText}`,
          sKey
        );
      }
      return;
    }

    if (bet.market === 'shots' && liveEval.shotsHit) {
      const shKey = `shots_hit_${bet.id}`;
      if (!ui.notifiedNearWinKeys.has(shKey)) {
        ui.notifiedNearWinKeys.add(shKey);
        playTone('win');
        const parsed = parseShotsPick(bet.pick);
        const coText = coVal > 0 ? ` • אפשר לצאת כבר עכשיו ב-${fmtMoney(coVal)} (Cash Out)!` : '';
        sendPersonalNotification(
          `🎯🔥 ${parsed.player} הגיע ל-${parsed.line}+ בעיטות!`,
          `ההימור שלך תפס ב-${m.home} ${hs}:${as} ${m.away} — זכייה צפויה: ${fmtMoney(liveEval.projected)}${coText}`,
          shKey
        );
      }
      return;
    }

    // Smart Cash Out alert #1: Fragile 1-goal lead in final 12 minutes (min >= 78)
    const goalDiff = Math.abs(hs - as);
    if (liveEval.state === 'winning' && min >= 78 && goalDiff <= 1 && coVal >= Math.round(bet.stake * 1.15)) {
      const lateKey = `cashout_late_${bet.id}`;
      if (!ui.notifiedCashOutKeys.has(lateKey)) {
        ui.notifiedCashOutKeys.add(lateKey);
        sendPersonalNotification(
          `😬 דקות אחרונות — אולי שווה לצאת ב-${fmtMoney(coVal)}?`,
          `${m.home} ${hs}:${as} ${m.away} (דקה ${min}׳) • רווח +${coInfo.profitPct}% • גול אחד יכול להפוך הכל — יש Cash Out זמין עכשיו!`,
          lateKey
        );
      }
    } else if (liveEval.state === 'winning' && min >= 65 && coVal > bet.stake) {
      // Smart Cash Out alert #2: Approaching win in second half with solid profit
      const nwKey = `nearwin_${bet.id}`;
      if (!ui.notifiedNearWinKeys.has(nwKey)) {
        ui.notifiedNearWinKeys.add(nwKey);
        sendPersonalNotification(
          `💸 ההימור מתקרב — אולי שווה לצאת?`,
          `${m.home} ${hs}:${as} ${m.away} (דקה ${min}׳) • ${bet.label} • Cash Out: ${fmtMoney(coVal)} (+${coInfo.profitPct}%) מול צפי ${fmtMoney(liveEval.projected)}`,
          nwKey
        );
      }
    } else if (liveEval.state === 'winning' && coInfo && coInfo.profitPct >= 50 && coVal >= Math.round(bet.stake * 1.5)) {
      // Smart Cash Out alert #3: Big profit earlier in the match (+50% or more)
      const earlyKey = `cashout_profit_${bet.id}`;
      if (!ui.notifiedCashOutKeys.has(earlyKey)) {
        ui.notifiedCashOutKeys.add(earlyKey);
        sendPersonalNotification(
          `💰 רווח של +${coInfo.profitPct}% — שווה לשקול Cash Out!`,
          `${m.home} ${hs}:${as} ${m.away} (דקה ${min}׳) • אפשר לסגור עכשיו ב-${fmtMoney(coVal)} על ${bet.label}`,
          earlyKey
        );
      }
    } else if (bet.market === 'ou25' && (bet.pick === 'over25' || bet.pick === 'over') && (hs + as) === 2) {
      const oKey = `oneaway_${bet.id}`;
      if (!ui.notifiedNearWinKeys.has(oKey)) {
        ui.notifiedNearWinKeys.add(oKey);
        const coHint = coVal > bet.stake ? ` • Cash Out זמין: ${fmtMoney(coVal)}` : '';
        sendPersonalNotification(
          '⚡ עוד שער אחד לזכייה!',
          `${m.home} ${hs}:${as} ${m.away} — חסר שער אחד לאובר 2.5!${coHint}`,
          oKey
        );
      }
    }
  });
}

function checkUpcomingMatchReminders() {
  if (!ui.currentUser) return;
  const enabled = getEnabledLeagues();
  let reminded = {};
  try { reminded = JSON.parse(localStorage.getItem('rs_reminded_45m_v1') || '{}') || {}; } catch (e) { reminded = {}; }
  const now = Date.now();
  let changed = false;
  (state.matches || []).forEach(m => {
    if (!m || m.status !== 'open' || !m.kickoffIso) return;
    if (!enabled.includes(m.league || 'ipl')) return;
    if (reminded[m.id]) return;
    const ko = new Date(m.kickoffIso).getTime();
    if (!Number.isFinite(ko)) return;
    const diffMs = ko - now;
    if (diffMs > 0 && diffMs <= 45 * 60 * 1000) {
      const mins = Math.max(1, Math.round(diffMs / 60000));
      reminded[m.id] = now;
      changed = true;
      playTone('chat');
      sendPersonalNotification(
        `⏰ עוד ${mins} דקות לשריקת הפתיחה!`,
        `${m.home} נגד ${m.away} — מהרו לשלוח סימון לפני שהמשחק ננעל!`,
        'rs_pre45_' + m.id,
        { category: 'reminder', targetTab: 'dashboard' }
      );
    }
  });
  if (changed) {
    try { localStorage.setItem('rs_reminded_45m_v1', JSON.stringify(reminded)); } catch (e) {}
  }
}

function autoAdvanceTournamentIfReady() {
  const trn = state.tournament;
  if (!trn || trn.status !== 'active' || !isAdminUser()) return;
  const stage = (trn.stages || [])[trn.currentStageIdx];
  if (!stage || !Array.isArray(stage.pairings) || !stage.pairings.length) return;
  if (stage.pairings.every(p => p.settled)) return;
  const stageMatches = getStageMatches(stage);
  if (!stageMatches.length) return;
  if (stageMatches.every(m => m.status === 'finished' && m.homeScore !== null && m.awayScore !== null)) {
    settleTournamentStage(true);
  }
}

function getJerusalemDateKey(input) {
  try {
    const d = input instanceof Date ? input : new Date(input);
    if (isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jerusalem',
      year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(d);
    const getP = (t) => (parts.find(p => p.type === t) || {}).value || '';
    return `${getP('year')}-${getP('month')}-${getP('day')}`;
  } catch (e) {
    return '';
  }
}

function getMatchKickoffTs(match) {
  if (!match || !match.kickoffIso) return Number.MAX_SAFE_INTEGER;
  const t = new Date(match.kickoffIso).getTime();
  return isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
}

const PREMATCH_SHARP_WINDOW_MS = 72 * 3600 * 1000;

function getMatchOddsStage(match) {
  if (!match) return 'early';
  if (match.status === 'finished' || isMatchEndedPendingResult(match)) return 'finished';
  if (isMatchLiveNow(match)) return 'live';
  if (isMatchStarted(match)) return 'locked';
  const ts = getMatchKickoffTs(match);
  if (!ts) return 'prematch_sharp';
  const diff = ts - Date.now();
  return diff <= PREMATCH_SHARP_WINDOW_MS ? 'prematch_sharp' : 'early';
}

function getDynamicOdds(match) {
  const stage = getMatchOddsStage(match);
  const base = match.odds || { home: 2.2, draw: 3.2, away: 3.0, over: 1.85, under: 1.85, bttsYes: 1.80, bttsNo: 1.90 };
  const isLive = stage === 'live';
  const hs = Number(match.homeScore ?? 0);
  const as = Number(match.awayScore ?? 0);
  const liveSec = isLive ? Math.min(90 * 60, Math.max(60, getLiveMatchSeconds(match))) : 0;
  const timeFactor = isLive ? (liveSec / (90 * 60)) : 0;

  let o1 = base.home, oX = base.draw, o2 = base.away;
  let oOver = base.over ?? base.over25 ?? 1.85, oUnder = base.under ?? base.under25 ?? 1.85;
  let oBttsY = base.bttsYes ?? 1.80, oBttsN = base.bttsNo ?? 1.90;

  // Apply injury / squad absence impact dynamically
  const inj = match.injuryImpact || {};
  const hLvl = Math.max(0, Math.min(3, Number(inj.homeLevel || 0)));
  const aLvl = Math.max(0, Math.min(3, Number(inj.awayLevel || 0)));
  const injuryAdjusted = (hLvl > 0 || aLvl > 0);
  if (injuryAdjusted) {
    o1 = Math.min(25.0, Math.max(1.05, +(o1 * Math.max(0.72, 1 + hLvl * 0.14 - aLvl * 0.06)).toFixed(2)));
    o2 = Math.min(25.0, Math.max(1.05, +(o2 * Math.max(0.72, 1 + aLvl * 0.14 - hLvl * 0.06)).toFixed(2)));
    oX = Math.min(14.0, Math.max(1.25, +(oX * (1 + (hLvl + aLvl) * 0.025)).toFixed(2)));
    if ((hLvl + aLvl) >= 2) {
      oOver = Math.min(6.0, +(oOver * (1 + (hLvl + aLvl) * 0.03)).toFixed(2));
      oUnder = Math.max(1.15, +(oUnder * Math.max(0.84, 1 - (hLvl + aLvl) * 0.025)).toFixed(2));
    }
  }

  if (isLive) {
    // Derive live 1X2, O/U 2.5, and BTTS odds directly from our real-time Poisson + Live Momentum + Red Card engine!
    const p1Live = computeLiveWinProb({ market: '1x2', pick: '1', odds: base.home }, match);
    const pXLive = computeLiveWinProb({ market: '1x2', pick: 'X', odds: base.draw }, match);
    const p2Live = computeLiveWinProb({ market: '1x2', pick: '2', odds: base.away }, match);
    const liveMargin = 0.94;
    o1 = Math.min(25.0, Math.max(1.03, +(liveMargin / Math.max(0.035, p1Live)).toFixed(2)));
    oX = Math.min(18.0, Math.max(1.08, +(liveMargin / Math.max(0.05, pXLive)).toFixed(2)));
    o2 = Math.min(25.0, Math.max(1.03, +(liveMargin / Math.max(0.035, p2Live)).toFixed(2)));

    const total = hs + as;
    if (total >= 3) {
      oOver = 1.01; oUnder = 20.0;
    } else {
      const pOverLive = computeLiveWinProb({ market: 'ou25', pick: 'over', odds: oOver }, match);
      const pUnderLive = Math.max(0.03, 1 - pOverLive);
      oOver = Math.min(18.0, Math.max(1.05, +(liveMargin / Math.max(0.05, pOverLive)).toFixed(2)));
      oUnder = Math.min(18.0, Math.max(1.05, +(liveMargin / Math.max(0.05, pUnderLive)).toFixed(2)));
    }

    if (hs > 0 && as > 0) {
      oBttsY = 1.01; oBttsN = 20.0;
    } else {
      const pBttsYes = computeLiveWinProb({ market: 'btts', pick: 'yes', odds: oBttsY }, match);
      const pBttsNo = Math.max(0.03, 1 - pBttsYes);
      oBttsY = Math.min(18.0, Math.max(1.05, +(liveMargin / Math.max(0.05, pBttsYes)).toFixed(2)));
      oBttsN = Math.min(18.0, Math.max(1.05, +(liveMargin / Math.max(0.05, pBttsNo)).toFixed(2)));
    }
  }

  // Derived probabilities for Double Chance (1X, X2, 12) and Handicap (-1 / +1)
  const p1 = 1 / o1, pX = 1 / oX, p2 = 1 / o2;
  const sumP = p1 + pX + p2;
  const n1 = p1 / sumP, nX = pX / sumP, n2 = p2 / sumP;

  const dc1X = Math.max(1.01, +(0.95 / Math.max(0.05, n1 + nX)).toFixed(2));
  const dcX2 = Math.max(1.01, +(0.95 / Math.max(0.05, n2 + nX)).toFixed(2));
  const dc12 = Math.max(1.03, +(0.95 / Math.max(0.05, n1 + n2)).toFixed(2));

  // Handicap (-1 means team needs to win by 2+ goals -> higher odds; +1 means team wins or draws -> lower odds)
  const hcpHomeMinus1 = Math.min(28.0, Math.max(1.45, +(o1 * 1.92 + 0.20).toFixed(2)));
  const hcpAwayMinus1 = Math.min(28.0, Math.max(1.45, +(o2 * 1.92 + 0.20).toFixed(2)));
  const hcpHomePlus1 = dc1X;
  const hcpAwayPlus1 = dcX2;

  const open = match.openingOdds || base;
  const calcTrend = (cur, op) => (cur - op >= 0.03) ? 'up' : (op - cur >= 0.03) ? 'down' : null;
  const trends = {
    home: calcTrend(o1, Number(open.home || o1)),
    draw: calcTrend(oX, Number(open.draw || oX)),
    away: calcTrend(o2, Number(open.away || o2))
  };

  return {
    home: o1, draw: oX, away: o2,
    over: oOver, under: oUnder,
    bttsYes: oBttsY, bttsNo: oBttsN,
    dc1X, dcX2, dc12,
    hcpHomeMinus1, hcpHomePlus1, hcpAwayMinus1, hcpAwayPlus1,
    injuryAdjusted,
    trends,
    opening: { home: Number(open.home || o1), draw: Number(open.draw || oX), away: Number(open.away || o2) }
  };
}

function renderBrandLogo(sizeClass = 'w-10 h-10') {
  return `<svg class="${sizeClass} shrink-0" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="RiskScore">
    <defs>
      <linearGradient id="rsBg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#0B1120"/>
      </linearGradient>
      <linearGradient id="rsBlue" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#38BDF8"/>
        <stop offset="55%" stop-color="#2E7CF6"/>
        <stop offset="100%" stop-color="#1D4ED8"/>
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#rsBg)" stroke="url(#rsBlue)" stroke-width="3"/>
    <path d="M16 40 L26 30 L34 35 L48 20" stroke="url(#rsBlue)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40 20 H48 V28" stroke="#38BDF8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="20" cy="22" r="5" fill="#F8FAFC"/>
    <circle cx="20" cy="22" r="2" fill="#2E7CF6"/>
  </svg>`;
}

function renderLeagueIcon(lgId, sizeClass = 'w-5 h-5') {
  const logos = {
    nba: {
      src: 'https://a.espncdn.com/i/teamlogos/leagues/500/nba.png',
      alt: 'NBA',
      fallback: ''
    },
    ipl: {
      src: 'https://he.wikipedia.org/wiki/Special:FilePath/Logo_winner_ligat.png?width=120',
      alt: 'ליגת העל',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M12 2L4 5.5v6c0 5.1 3.4 9.6 8 10.9 4.6-1.3 8-5.8 8-10.9v-6L12 2z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.15"/><circle cx="12" cy="11" r="3" fill="currentColor"/></svg>`
    },
    leumit: {
      src: 'https://he.wikipedia.org/wiki/Special:FilePath/Logo_winner_ligat.png?width=120',
      alt: 'ליגה לאומית',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M12 2L4 5.5v6c0 5.1 3.4 9.6 8 10.9 4.6-1.3 8-5.8 8-10.9v-6L12 2z" stroke="currentColor" stroke-width="1.9" fill="currentColor" fill-opacity="0.15"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="900" fill="currentColor">ל</text></svg>`
    },
    ucl: {
      src: 'https://commons.wikimedia.org/wiki/Special:FilePath/UEFA_Champions_League_logo_no_text.svg?width=100',
      alt: 'ליגת האלופות',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.8"/><path d="M12 6.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 6.5z" fill="currentColor"/></svg>`
    },
    epl: {
      src: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png',
      alt: 'פרמייר ליג',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M5 17l-1.5-8 4.5 3 4-5.5 4 5.5 4.5-3L19 17H5z" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.18"/><rect x="5" y="18.5" width="14" height="2" rx="1" fill="currentColor"/></svg>`
    },
    laliga: {
      src: 'https://commons.wikimedia.org/wiki/Special:FilePath/LaLiga_logo_2023.svg?width=100',
      alt: 'לה ליגה',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M8 15l4-7 4 7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    uel: {
      src: 'https://commons.wikimedia.org/wiki/Special:FilePath/UEFA_Europa_League_logo_(2024_version).svg?width=120',
      alt: 'הליגה האירופית',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    il_cup: {
      src: 'https://he.wikipedia.org/wiki/Special:FilePath/Logo_winner_ligat.png?width=120',
      alt: 'גביע המדינה',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M7 4h10v5a5 5 0 01-10 0V4zM12 14v5M8 19h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    cdr: {
      src: 'https://commons.wikimedia.org/wiki/Special:FilePath/LaLiga_logo_2023.svg?width=100',
      alt: 'גביע המלך',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M5 17l-1.5-8 4.5 3 4-5.5 4 5.5 4.5-3L19 17H5z" stroke="currentColor" stroke-width="1.8"/></svg>`
    },
    efl_cup: {
      src: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png',
      alt: 'גביע הליגה',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M7 4h10v5a5 5 0 01-10 0V4zM12 14v5M8 19h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    },
    fa_cup: {
      src: 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png',
      alt: 'FA Cup',
      fallback: `<svg style="display:none" class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><path d="M7 4h10v5a5 5 0 01-10 0V4zM12 14v5M8 19h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`
    }
  };
  if (logos[lgId]) {
    const l = logos[lgId];
    return `<img src="${l.src}" alt="${l.alt}" class="${sizeClass} rounded-full object-contain bg-white/95 p-0.5 shrink-0 shadow-sm" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-block';"/>${l.fallback}`;
  }
  return `<svg class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" stroke-width="1.8"/><path d="M7.5 9.5h9M7.5 14.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}

function renderTeamLogo(teamName, sizeClass = 'w-8 h-8') {
  const url = TEAM_LOGOS[teamName] || '';
  const colors = TEAM_COLORS[teamName] || ['#eab308', '#18181b'];
  const initials = teamName.split(' ').map(w => w[0]).join('').slice(0, 2);
  const fallbackSvg = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M20 3 L35 9 V20 C35 29 28 35 20 38 C12 35 5 29 5 20 V9 Z" fill="${colors[1]}" stroke="${colors[0]}" stroke-width="2.5"/><text x="20" y="24" text-anchor="middle" fill="${colors[0]}" font-family="sans-serif" font-weight="900" font-size="12">${initials}</text></svg>`)}`;
  return `<img src="${url || fallbackSvg}" alt="${esc(teamName)}" class="${sizeClass} object-contain shrink-0 rounded-full bg-white/95 border border-[#10B981]/30 p-0.5 shadow-sm" onerror="this.onerror=null;this.src='${fallbackSvg}'" />`;
}

function renderAvatar(member, sizeClass = 'w-8 h-8 text-base') {
  if (!member) return '';
  if (member.avatar && member.avatar.startsWith('data:image')) {
    return `<img src="${member.avatar}" alt="${esc(member.name)}" class="${sizeClass} rounded-full object-cover border border-[#242E3D] shrink-0" />`;
  }
  return `<div class="${sizeClass} rounded-full bg-zinc-800 border border-gold-500/40 flex items-center justify-center shrink-0 font-bold">${esc(member.avatar || '⚽')}</div>`;
}

function getPlayerRank(member) {
  const pts = member.balance || 0;
  if (pts >= 3000) return 'אגדת ליגת העל';
  if (pts >= 1800) return 'קפטן';
  if (pts >= 800) return 'שחקן הרכב';
  return 'טירון ספסל';
}

// Auth Handling
function ensureUserRecord(userObj) {
  if (!userObj) return null;
  if (!userObj.isLocal && firebaseReady && !ui.cloudHydrated) {
    return state.members.find(m => m.uid === userObj.uid) || null;
  }
  const email = (userObj.email || '').toLowerCase();
  let existing = state.members.find(m => m.uid === userObj.uid || (m.email && m.email.toLowerCase() === email));
  const isAdm = email === ADMIN_EMAIL.toLowerCase();
  if (!existing) {
    existing = {
      uid: userObj.uid,
      email: userObj.email,
      name: userObj.displayName || email.split('@')[0],
      avatar: isAdm ? '👑' : (ui.pendingAvatarInput || '⚽'),
      role: isAdm ? 'admin' : 'player',
      status: isAdm ? 'approved' : 'pending',
      balance: isAdm ? 1000 : 0, // Zero default starting balance for new friends!
      totalWon: 0,
      totalStaked: 0,
      hits: 0,
      misses: 0,
      streak: 0,
      upsetHits: 0,
      joinedAt: new Date().toISOString()
    };
    state.members.push(existing);
    saveCloudPatch({ membersMap: { [existing.uid]: existing } });
  } else {
    let changed = false;
    if (existing.uid !== userObj.uid && userObj.uid) {
      // Re-key if migrated from local uid
      const oldUid = existing.uid;
      existing.uid = userObj.uid;
      changed = true;
      if (firebaseReady && db && fbStoreMod && !userObj.isLocal) {
        saveCloudPatch({ membersMap: { [oldUid]: fbStoreMod.deleteField(), [existing.uid]: existing } });
      }
    }
    if (isAdm && (existing.role !== 'admin' || existing.status !== 'approved')) {
      existing.role = 'admin';
      existing.status = 'approved';
      changed = true;
    }
    if (changed) {
      saveCloudPatch({ membersMap: { [existing.uid]: existing } });
    }
  }
  if (existing && existing.status === 'approved') {
    saveRememberedApprovedUser(userObj, existing);
  }
  return existing;
}

function attachFirebaseAuth() {
  if (!firebaseReady || !auth || !fbAuthMod) return;
  if (fbAuthMod.isSignInWithEmailLink(auth, window.location.href)) {
    let emailForSignIn = '';
    try { emailForSignIn = localStorage.getItem('riskscore_magic_email') || ''; } catch (e) {}
    if (emailForSignIn) {
      fbAuthMod.signInWithEmailLink(auth, emailForSignIn, window.location.href).then(() => {
        try { localStorage.removeItem('riskscore_magic_email'); } catch (e) {}
        showToast('התחברת בהצלחה דרך האימייל!', 'green');
      }).catch(() => {});
    }
  }
  fbAuthMod.getRedirectResult(auth).catch(() => {});
  fbAuthMod.onAuthStateChanged(auth, (fbUser) => {
    if (fbUser) {
      try {
        localStorage.removeItem(AUTH_LOCAL_KEY);
        localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
        if (fbUser.email) localStorage.setItem(SAVED_EMAIL_KEY, fbUser.email);
      } catch (e) {}
      ui.currentUser = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName || ui.pendingNameInput || fbUser.email.split('@')[0],
        emailVerified: fbUser.emailVerified,
        isLocal: false
      };
      ui.syncMode = 'cloud';
      ui.cloudHydrated = false;
      subscribeCloudLeague();
      render();
    } else {
      if (ui.currentUser && ui.currentUser.isLocal) {
        try { localStorage.removeItem(AUTH_LOCAL_KEY); } catch (e) {}
        ui.currentUser = null;
      }
      ui.currentUser = null;
      ui.syncMode = 'local';
      ui.cloudHydrated = false;
      render();
    }
  });
}

function initAuthListener() {
  try {
    const localSaved = localStorage.getItem(AUTH_LOCAL_KEY);
    if (localSaved) {
      ui.currentUser = JSON.parse(localSaved);
    } else if (localStorage.getItem(EXPLICIT_LOGOUT_KEY) !== '1') {
      const rememberedRaw = localStorage.getItem(APPROVED_USER_KEY);
      if (rememberedRaw) {
        const remembered = JSON.parse(rememberedRaw);
        if (remembered && remembered.email) {
          ui.currentUser = {
            uid: remembered.uid,
            email: remembered.email,
            displayName: remembered.displayName || remembered.email.split('@')[0],
            emailVerified: true,
            isLocal: false,
            isRemembered: true
          };
        }
      }
    }
  } catch (e) {}
  ui.authLoading = false;
  render();
  loadFirebaseAsync();
registerAppServiceWorker();
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (!espnSyncState.lastSyncTs || (Date.now() - espnSyncState.lastSyncTs) >= 10000) {
        syncLiveEspnData(false);
      }
      checkUpcomingMatchReminders();
    }
  });
}
}

let unsubCloud = null;
function subscribeCloudLeague() {
  if (!firebaseReady || !db || !auth?.currentUser || unsubCloud) return;
  try {
    const ref = fbStoreMod.doc(db, 'leagues', LEAGUE_ID);
    unsubCloud = fbStoreMod.onSnapshot(ref, (snap) => {
      if ((ui.pendingCloudWrites || 0) > 0 && snap.metadata && !snap.metadata.hasPendingWrites) {
        return;
      }
      if (snap.exists()) {
        const data = snap.data();
        if (data) {
          hydrateCloudState(data);
          ui.cloudHydrated = true;
          autoSettleFinishedMatches();
          ui.syncMode = 'cloud';
          if (ui.currentUser && !ui.currentUser.isLocal) {
            ensureUserRecord(ui.currentUser);
          }
          render();
        }
      } else {
        ui.cloudHydrated = true;
        ui.syncMode = 'cloud';
        if (ui.currentUser && !ui.currentUser.isLocal) {
          ensureUserRecord(ui.currentUser);
        }
        fbStoreMod.setDoc(ref, buildFullCloudMaps(), { merge: true }).catch(() => {});
        render();
      }
    }, (err) => {
      console.warn('Firestore snapshot error:', err);
      unsubCloud = null;
      ui.syncMode = 'local';
      showToast('שגיאת חיבור לענן: ' + (err?.code || 'בדוק חוקי Firestore'), 'red');
      render();
    });
  } catch (e) {
    ui.syncMode = 'local';
  }
}

// Auth Actions
async function handleGoogleLogin() {
  if (!firebaseReady || !auth) {
    showToast('חיבור Firebase לא זמין כרגע — השתמש בכניסה מהירה למטה', 'red');
    return;
  }
  const provider = new fbAuthMod.GoogleAuthProvider();
  try {
    await fbAuthMod.signInWithPopup(auth, provider);
  } catch (err) {
    if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request' || err.code === 'auth/operation-not-supported-in-this-environment')) {
      try { await fbAuthMod.signInWithRedirect(auth, provider); } catch (e2) { showToast('שגיאת התחברות: ' + (e2.code || e2.message || ''), 'red'); }
    } else if (err && err.code === 'auth/unauthorized-domain') {
      showToast('הדומיין הזה לא מאושר ב-Firebase (הוסף אותו ב-Authorized Domains)', 'red');
    } else {
      showToast('שגיאת Google: ' + (err?.code || 'נסה כניסה עם אימייל או פתח ב-Chrome'), 'red');
    }
  }
}

async function handleEmailAuth(e) {
  e.preventDefault();
  const email = (document.getElementById('auth-email')?.value || '').trim().toLowerCase();
  const pass = document.getElementById('auth-pass')?.value || '';
  const name = (document.getElementById('auth-name')?.value || '').trim();
  if (!email || !email.includes('@')) {
    showToast('נא להזין כתובת אימייל תקינה', 'red');
    return;
  }
  if (ui.authMode === 'magic') {
    if (!firebaseReady || !auth) {
      showToast('קישור אימייל דורש חיבור Firebase פעיל', 'red');
      return;
    }
    try {
      localStorage.setItem('riskscore_magic_email', email);
      await fbAuthMod.sendSignInLinkToEmail(auth, email, { url: window.location.href.split('?')[0], handleCodeInApp: true });
      showToast(`נשלח קישור התחברות ל-${email} — בדוק את תיבת הדואר!`, 'green');
    } catch (err) {
      showToast('שגיאה בשליחת קישור: ' + (err.message || err.code), 'red');
    }
    return;
  }

  if (!pass || pass.length < 6) {
    showToast('סיסמה חייבת להיות לפחות 6 תווים', 'red');
    return;
  }

  if (firebaseReady && auth) {
    try {
      if (ui.authMode === 'register') {
        const cred = await fbAuthMod.createUserWithEmailAndPassword(auth, email, pass);
        try { await fbAuthMod.sendEmailVerification(cred.user); } catch (e2) {}
        ui.pendingNameInput = name || email.split('@')[0];
        showToast('נרשמת! נשלח אימייל אימות — הבקשה ממתינה לאישור מנהל הליגה', 'green');
      } else {
        await fbAuthMod.signInWithEmailAndPassword(auth, email, pass);
        showToast('התחברת בהצלחה!', 'green');
      }
      return;
    } catch (err) {
      const code = err?.code || '';
      const msgMap = {
        'auth/email-already-in-use': 'האימייל הזה כבר רשום! עבור ללשונית "התחברות" או היכנס עם Google.',
        'auth/weak-password': 'הסיסמה חלשה מדי — הזן לפחות 6 תווים.',
        'auth/invalid-credential': 'אימייל או סיסמה שגויים.',
        'auth/wrong-password': 'הסיסמה שגויה.',
        'auth/user-not-found': 'לא נמצא משתמש עם האימייל הזה — עבור ללשונית "הרשמה".',
        'auth/unauthorized-domain': 'הדומיין הזה לא מאושר ב-Firebase (Authorized Domains).',
        'auth/operation-not-allowed': 'שיטת ההתחברות הזו לא מופעלת ב-Firebase Console.'
      };
      showToast(msgMap[code] || ('שגיאה באימות Firebase: ' + (code || err.message)), 'red');
      return;
    }
  }
}

function handleLocalPreviewLogin(asAdmin = false) {
  const emailInput = (document.getElementById('auth-email')?.value || '').trim().toLowerCase();
  const nameInput = (document.getElementById('auth-name')?.value || '').trim();
  const email = asAdmin ? ADMIN_EMAIL : (emailInput || 'friend@example.com');
  const name = asAdmin ? 'דן (מנהל הליגה)' : (nameInput || email.split('@')[0]);
  const uid = asAdmin ? 'admin_dan' : 'u_' + btoa(unescape(encodeURIComponent(email))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  ui.currentUser = {
    uid,
    email,
    displayName: name,
    emailVerified: true,
    isLocal: true
  };
  try { localStorage.setItem(AUTH_LOCAL_KEY, JSON.stringify(ui.currentUser)); } catch (e) {}
  ensureUserRecord(ui.currentUser);
  ui.inboxOpen = false;
  ui.unreadChatCount = 0;
  drainSwPendingPushes();
  playTone('click');
  render();
}

function handleQuickResumeLogin() {
  try {
    localStorage.removeItem(EXPLICIT_LOGOUT_KEY);
    const rememberedRaw = localStorage.getItem(APPROVED_USER_KEY);
    if (rememberedRaw) {
      const remembered = JSON.parse(rememberedRaw);
      if (remembered && remembered.email) {
        if (firebaseReady && !auth?.currentUser) {
          showToast('החיבור פג — התחבר מחדש עם Google או סיסמה', 'red');
          return;
        }
        ui.currentUser = {
          uid: remembered.uid,
          email: remembered.email,
          displayName: remembered.displayName || remembered.email.split('@')[0],
          emailVerified: true,
          isLocal: false,
          isRemembered: true
        };
        ui.inboxOpen = false;
        drainSwPendingPushes();
        if (firebaseReady) {
          ui.syncMode = 'cloud';
          subscribeCloudLeague();
        }
        playTone('click');
        render();
        return;
      }
    }
  } catch (e) {}
}

function handleLogout() {
  try {
    localStorage.removeItem(AUTH_LOCAL_KEY);
    localStorage.setItem(EXPLICIT_LOGOUT_KEY, '1');
  } catch (e) {}
  if (unsubCloud) { try { unsubCloud(); } catch (e) {} unsubCloud = null; }
  if (firebaseReady && auth) {
    fbAuthMod.signOut(auth).catch(() => {});
  }
  ui.currentUser = null;
  ui.tab = 'dashboard';
  ui.inboxOpen = false;
  ui.unreadChatCount = 0;
  ui.seenH2HKeys = null;
  updateAppBadgeCount(0);
  render();
}

// Betting & Bankroll Logic
function openBetModal(matchId, comboMode = false, initialPick = null) {
  const member = getActiveMember();
  if (!member || member.status !== 'approved') return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  if (match.status === 'finished' || isMatchEndedPendingResult(match)) {
    showToast('המשחק כבר הסתיים', 'red');
    return;
  }
  if (isMatchStarted(match) && !isMatchLiveNow(match)) {
    showToast('המשחק נעול כרגע להימורים', 'red');
    return;
  }
  ui.selectedBetMatchId = matchId;
  ui.betModalComboMode = Boolean(comboMode);
  ui.draftMarket = '1x2';
  ui.draftPick = initialPick || null;
  ui.draftStake = Math.min(100, Math.max(10, member.balance));
  ui.draftTrash = '';
  renderBetModal();
}

function syncBodyScrollLock() {
  try {
    const modalRoot = document.getElementById('modal-root');
    const hasModal = Boolean(modalRoot && modalRoot.children && modalRoot.children.length > 0);
    const shouldLock = hasModal || Boolean(ui && (ui.sidebarOpen || ui.inboxOpen || ui.leagueModalOpen || ui.confirmRemoveUid));
    document.body.classList.toggle('modal-open', shouldLock);
  } catch (e) {}
}

function closeBetModal() {
  ui.selectedBetMatchId = null;
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  syncBodyScrollLock();
}

function poissonAtLeast(lambda, k) {
  if (lambda <= 0) return 0;
  let cdf = 0;
  let term = Math.exp(-lambda);
  for (let i = 0; i < k; i++) {
    cdf += term;
    term *= lambda / (i + 1);
  }
  return Math.max(0.005, Math.min(0.985, 1 - cdf));
}

function getTeamPlayers(teamName) {
  if (TEAM_SCORERS[teamName]) return TEAM_SCORERS[teamName];
  const norm = String(teamName || '').replace(/׳/g, "'").trim();
  if (TEAM_SCORERS[norm]) return TEAM_SCORERS[norm];
  return [
    { name: `חלוץ מוביל (${teamName})`, goals: 3, odds: 2.75, shotsAvg: 2.5, gaAvg: 0.45 },
    { name: `קשר התקפי (${teamName})`, goals: 2, odds: 3.40, shotsAvg: 2.0, gaAvg: 0.36 }
  ];
}

function getPlayerMatchFactors(match, teamName, oddsObj) {
  const pool = getStandingsList(match.league || 'ipl');
  const oppName = teamName === match.home ? match.away : match.home;
  const oppSt = pool.find(s => s.team === oppName);
  const validPool = pool.filter(s => s.p > 0);
  const avgGaPerGame = validPool.length
    ? validPool.reduce((acc, s) => acc + (s.ga / s.p), 0) / validPool.length
    : 1.35;
  const oppGaPerGame = (oppSt && oppSt.p > 0) ? (oppSt.ga / oppSt.p) : avgGaPerGame;
  const defFactor = Math.min(1.32, Math.max(0.76, oppGaPerGame / Math.max(0.5, avgGaPerGame)));
  const myOdds = teamName === match.home ? oddsObj.home : oddsObj.away;
  const oppOdds = teamName === match.home ? oddsObj.away : oddsObj.home;
  const domFactor = Math.min(1.24, Math.max(0.78, Math.pow(oppOdds / Math.max(1.05, myOdds), 0.14)));
  const homeBoost = teamName === match.home ? 1.06 : 0.96;
  return { defFactor, domFactor, homeBoost };
}

function getMarketOptions(match) {
  const o = getDynamicOdds(match);
  const homeScorers = getTeamPlayers(match.home);
  const awayScorers = getTeamPlayers(match.away);

  // Smart Double Chance: hide trivial favorite+draw if odds < 1.07
  const dcOptions = [];
  if (o.dc1X >= 1.07) dcOptions.push({ pick: '1X', label: `${match.home} או תיקו (1X)`, odds: o.dc1X });
  if (o.dcX2 >= 1.07) dcOptions.push({ pick: 'X2', label: `${match.away} או תיקו (X2)`, odds: o.dcX2 });
  dcOptions.push({ pick: '12', label: `${match.home} או ${match.away} (12)`, odds: o.dc12 });

  // Player Over Shots (2+, 3+, 4+, 5+) & Player Score or Assist
  const shotsOptions = [];
  const scoreAssistOptions = [];
  const buildPlayerProps = (players, teamName) => {
    const { defFactor, domFactor, homeBoost } = getPlayerMatchFactors(match, teamName, o);
    const mult = defFactor * domFactor * homeBoost;
    players.forEach(p => {
      const baseShots = p.shotsAvg || 2.2;
      const adjShots = +(baseShots * mult).toFixed(2);
      [2, 3, 4, 5].forEach(line => {
        const prob = poissonAtLeast(adjShots, line);
        const rawOdds = 0.94 / prob;
        if (rawOdds <= 28 && prob >= 0.03) {
          const finalOdds = Math.max(1.08, +rawOdds.toFixed(2));
          shotsOptions.push({
            pick: `${p.name}__${line}`,
            player: p.name,
            team: teamName,
            line,
            avg: adjShots,
            label: `${p.name} (${teamName}) — ${line}+ בעיטות`,
            odds: finalOdds
          });
        }
      });

      const baseGA = p.gaAvg || 0.42;
      const adjGA = baseGA * mult;
      const gaProb = Math.max(0.04, Math.min(0.88, 1 - Math.exp(-adjGA)));
      const gaOdds = Math.min(22.0, Math.max(1.15, +(0.93 / gaProb).toFixed(2)));
      scoreAssistOptions.push({
        pick: `ga__${p.name}`,
        player: p.name,
        team: teamName,
        label: `${p.name} (${teamName}) — שער או בישול`,
        odds: gaOdds
      });
    });
  };
  buildPlayerProps(homeScorers, match.home);
  buildPlayerProps(awayScorers, match.away);

  return {
    '1x2': [
      { pick: '1', label: `ניצחון ${match.home}`, odds: o.home },
      { pick: 'X', label: 'תיקו', odds: o.draw },
      { pick: '2', label: `ניצחון ${match.away}`, odds: o.away }
    ],
    'dc': dcOptions,
    'handicap': [
      { pick: 'home_-1', label: `(-1) ${match.home} — ניצחון ב-2 הפרש ומעלה`, odds: o.hcpHomeMinus1 },
      { pick: 'home_+1', label: `(+1) ${match.home} — ניצחון או תיקו`, odds: o.hcpHomePlus1 },
      { pick: 'away_-1', label: `(-1) ${match.away} — ניצחון ב-2 הפרש ומעלה`, odds: o.hcpAwayMinus1 },
      { pick: 'away_+1', label: `(+1) ${match.away} — ניצחון או תיקו`, odds: o.hcpAwayPlus1 }
    ],
    'ou25': [
      { pick: 'over', label: 'אובר 2.5 שערים', odds: o.over },
      { pick: 'under', label: 'אנדר 2.5 שערים', odds: o.under }
    ],
    'btts': [
      { pick: 'yes', label: 'שתי הקבוצות יבקיעו (כן)', odds: o.bttsYes },
      { pick: 'no', label: 'לא יבקיעו יחד (לא)', odds: o.bttsNo }
    ],
    'shots': shotsOptions,
    'score_assist': scoreAssistOptions,
    'scorer': [...homeScorers.map(s => ({ pick: s.name, label: `${s.name} (${match.home})`, odds: s.odds })), ...awayScorers.map(s => ({ pick: s.name, label: `${s.name} (${match.away})`, odds: s.odds }))]
  };
}

// 5-second Anti-Snipe verification for Live Bets & Cash Out (prevents post-goal sniping)
async function verifyLiveMatchAntiSnipe(matchId) {
  const before = (state.matches || []).find(m => m.id === matchId);
  if (!before || !isMatchLiveNow(before)) return { ok: false, reason: 'not_live' };
  const snapHs = Number(before.homeScore ?? 0);
  const snapAs = Number(before.awayScore ?? 0);
  const snapStatus = before.status;

  if (ui.liveConfirmBusy) {
    showToast('כבר מאמת פעולה חיה — המתן רגע...', 'gold');
    return { ok: false, reason: 'busy' };
  }
  ui.liveConfirmBusy = true;
  showToast('⏳ מאמת תוצאה חיה (5 שנ׳) למניעת שינוי שער...', 'gold');
  try {
    await new Promise(resolve => setTimeout(resolve, 4500));
    if (typeof syncLiveEspnData === 'function' && !espnSyncState.loading) {
      await syncLiveEspnData(false);
    }
    const after = (state.matches || []).find(m => m.id === matchId);
    if (!after || after.status === 'finished' || !isMatchLiveNow(after)) {
      showToast('🏁 המשחק הסתיים או ננעל בזמן האימות — הפעולה בוטלה.', 'red');
      render();
      return { ok: false, reason: 'ended' };
    }
    const nowHs = Number(after.homeScore ?? 0);
    const nowAs = Number(after.awayScore ?? 0);
    if (nowHs !== snapHs || nowAs !== snapAs || after.status !== snapStatus) {
      showToast(`⚽ נפל שער (${nowHs}:${nowAs})! היחסים וה-Cash Out התעדכנו — בדוק ונסה שוב.`, 'red');
      render();
      return { ok: false, reason: 'score_changed' };
    }
    return { ok: true, match: after };
  } finally {
    ui.liveConfirmBusy = false;
  }
}

async function submitBet() {
  const member = getActiveMember();
  let match = state.matches.find(m => m.id === ui.selectedBetMatchId);
  if (!member || !match || match.status === 'finished' || isMatchEndedPendingResult(match)) {
    showToast('המשחק כבר הסתיים', 'red');
    closeBetModal();
    return;
  }
  if (isMatchStarted(match) && !isMatchLiveNow(match)) {
    showToast('המשחק נעול כרגע להימורים', 'red');
    closeBetModal();
    return;
  }
  if (!ui.draftPick) {
    showToast('בחר סימון לפני השליחה', 'red');
    return;
  }
  if (isMatchLiveNow(match)) {
    const check = await verifyLiveMatchAntiSnipe(match.id);
    if (!check.ok) return;
    match = check.match || match;
  }
  const opts = getMarketOptions(match)[ui.draftMarket] || [];
  const chosen = opts.find(o => o.pick === ui.draftPick);
  if (!chosen) return;

  const stake = Math.floor(Number(ui.draftStake) || 0);
  if (stake <= 0) {
    showToast('סכום ההימור חייב להיות גדול מ-0', 'red');
    return;
  }

  // Check existing bet on same match & market
  const existingIdx = isMatchStarted(match) ? -1 : state.bets.findIndex(b => b.uid === member.uid && b.matchId === match.id && b.market === ui.draftMarket && !b.settled);
  const refund = existingIdx >= 0 ? (state.bets[existingIdx].stake || 0) : 0;
  const available = (member.balance || 0) + refund;

  if (stake > available) {
    showToast('אין מספיק כסף בקופה — בצע קריאת שירות למנהל', 'red');
    return;
  }

  member.balance = Math.max(0, Math.round(available - stake));
  member.totalStaked = (member.totalStaked || 0) - refund + stake;

  const betObj = {
    id: existingIdx >= 0 ? state.bets[existingIdx].id : 'bet_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    uid: member.uid,
    matchId: match.id,
    round: match.round,
    market: ui.draftMarket,
    pick: chosen.pick,
    label: chosen.label,
    odds: chosen.odds,
    stake,
    trashTalk: (ui.draftTrash || '').trim(),
    createdAt: new Date().toISOString(),
    reactions: existingIdx >= 0 ? (state.bets[existingIdx].reactions || {}) : {},
    settled: false,
    won: null,
    payout: 0
  };

  betObj.entryProb = computeLiveWinProb(betObj, match);

  if (existingIdx >= 0) {
    state.bets[existingIdx] = betObj;
  } else {
    state.bets.push(betObj);
  }

  const ledObj = {
    id: 'led_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    uid: member.uid,
    type: 'bet',
    amount: -stake + refund,
    note: `הימור: ${match.home} - ${match.away} (${chosen.label})`,
    actor: member.name,
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);

  saveCloudPatch({
    membersMap: { [member.uid]: member },
    betsMap: { [betObj.id]: betObj },
    ledgerMap: { [ledObj.id]: ledObj }
  });
  playTone('click');
  closeBetModal();
  showToast(existingIdx >= 0 ? `הימור עודכן ל-${fmtMoney(stake)} • יתרה: ${fmtMoney(member.balance)}` : `הימור נשמר על ${fmtMoney(stake)}! יתרה: ${fmtMoney(member.balance)} 🔒`, 'green');
  sendPersonalNotification('🎯 הימור נשלח!', `${match.home} - ${match.away} • סכום: ${fmtMoney(stake)} (${chosen.label})`, 'bet_' + betObj.id);
  render();
}

function cancelBet(betId) {
  const member = getActiveMember();
  if (!member) return;
  const idx = state.bets.findIndex(b => b.id === betId && b.uid === member.uid);
  if (idx < 0) return;
  const bet = state.bets[idx];
  const match = state.matches.find(m => m.id === bet.matchId);
  if (!match || isMatchStarted(match)) {
    showToast('לא ניתן לבטל הימור אחרי שריקת הפתיחה', 'red');
    return;
  }
  member.balance += bet.stake;
  member.totalStaked = Math.max(0, (member.totalStaked || 0) - bet.stake);
  state.bets.splice(idx, 1);
  const ledObj = {
    id: 'led_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    uid: member.uid,
    type: 'refund',
    amount: bet.stake,
    note: `ביטול הימור לפני שריקה (${match.home} - ${match.away})`,
    actor: member.name,
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);
  const patch = {
    membersMap: { [member.uid]: member },
    ledgerMap: { [ledObj.id]: ledObj }
  };
  if (fbStoreMod) patch.betsMap = { [bet.id]: fbStoreMod.deleteField() };
  saveCloudPatch(patch);
  showToast(`הימור בוטל והוחזרו ${fmtMoney(bet.stake)} לקופה`, 'gold');
  render();
}

// Real-time Polymarket-style Poisson Probability & Continuous Cash Out Engine
function poissonPmfArray(lambda, maxK = 6) {
  const arr = new Array(maxK + 1).fill(0);
  if (lambda <= 0.0001) {
    arr[0] = 1;
    return arr;
  }
  let p = Math.exp(-lambda);
  let sum = 0;
  for (let k = 0; k < maxK; k++) {
    arr[k] = p;
    sum += p;
    p *= lambda / (k + 1);
  }
  arr[maxK] = Math.max(0, 1 - sum);
  return arr;
}

const PLAYER_HEB_TO_LATIN = {
  // Real Madrid / Barcelona / La Liga stars
  'קיליאן אמבפה': ['mbappe', 'kylian mbappe'],
  "ויניסיוס ג'וניור": ['vinicius', 'vinicius junior', 'vini jr'],
  "ג'וד בלינגהאם": ['bellingham', 'jude bellingham'],
  'רודריגו גויס': ['rodrygo'],
  'ארדה גולר': ['guler', 'arda guler'],
  'לאמין ימאל': ['yamal', 'lamine yamal'],
  'ראפיניה': ['raphinha'],
  "גבריאל ז'סוס": ['gabriel jesus', 'jesus'],
  'דני אולמו': ['olmo', 'dani olmo'],
  'קארים אדיימי': ['adeyemi'],
  'חוליאן אלברס': ['alvarez', 'julian alvarez'],
  'אלכסנדר סרלוט': ['sorloth'],
  "ג'ונתן דייוויד": ['jonathan david', 'david'],
  'אדמולה לוקמן': ['lookman'],
  'אנטוני': ['antony'],
  'איסקו': ['isco'],
  "קוצ'ו הרננדס": ['cucho', 'cucho hernandez'],
  'מיקל אויארסבאל': ['oyarzabal'],
  'טאקה קובו': ['kubo'],
  'איניאקי וויליאמס': ['inaki williams'],
  'ניקו וויליאמס': ['nico williams'],
  'אויחאן סאנסט': ['sancet'],
  'איוזה פרס': ['ayoze', 'ayoze perez'],
  "ג'רארד מורנו": ['gerard moreno'],
  'אנטה בודימיר': ['budimir'],
  'הוגו דורו': ['hugo duro', 'duro'],
  'יאגו אספאס': ['aspas', 'iago aspas'],
  'בורחה מיוראל': ['mayoral'],
  // Premier League stars
  'ארלינג האלאנד': ['haaland', 'erling haaland'],
  'עומאר מרמוש': ['marmoush'],
  'פיל פודן': ['foden'],
  'ריאן שרקי': ['cherki'],
  'ראיין שרקי': ['cherki'],
  'אנטואן סמניו': ['semenyo'],
  "ז'רמי דוקו": ['doku'],
  'ויקטור יוקרס': ['gyokeres'],
  'בוקאיו סאקה': ['saka'],
  'קאי האברץ': ['havertz'],
  "אברצ'י אזה": ['eze'],
  'מרטין אודגור': ['odegaard'],
  'אלכסנדר איסאק': ['isak'],
  'אלכסנדר איסק': ['isak'],
  'פלוריאן וירץ': ['wirtz'],
  'הוגו אקיטיקה': ['ekitike'],
  'קודי גאקפו': ['gakpo'],
  'בראדלי ברקולה': ['barcola'],
  'דומיניק סובוסלאי': ['szoboszlai'],
  'קול פאלמר': ['palmer', 'cole palmer'],
  "ניקולאס ג'קסון": ['nicolas jackson', 'jackson'],
  "ניקולס ג'קסון": ['nicolas jackson', 'jackson'],
  'פדרו נטו': ['pedro neto', 'neto'],
  'דומיניק סולאנקה': ['solanke'],
  'יונג מין סון': ['heung-min son', 'son heung-min', 'son'],
  "ברנן ג'ונסון": ['brennan johnson'],
  'אנתוני גורדון': ['anthony gordon', 'gordon'],
  'הארווי בארנס': ['harvey barnes', 'barnes'],
  "ז'ואאו פדרו": ['joao pedro'],
  'קאורו מיטומה': ['mitoma'],
  'דני וולבק': ['welbeck'],
  "ג'ארוד בואן": ['bowen'],
  'מוחמד קודוס': ['kudus'],
  'לוקאס פאקטה': ['paqueta'],
  'ראול חימנס': ['raul jimenez', 'jimenez'],
  "ז'אן-פיליפ מאטטה": ['mateta'],
  'בריאן אמבומו': ['mbeumo'],
  'יואן ויסה': ['wissa'],
  'כריס ווד': ['chris wood', 'wood'],
  'מתאוס קוניה': ['cunha', 'matheus cunha'],
  'ברונו פרננדש': ['bruno fernandes', 'fernandes'],
  'בנימין ששקו': ['sesko'],
  "ג'ושוע זירקזיי": ['zirkzee'],
  // Bayern / PSG / Serie A / Europe stars
  'הארי קיין': ['kane', 'harry kane'],
  "ג'מאל מוסיאלה": ['musiala'],
  'מייקל אוליסה': ['olise'],
  'לואיס דיאס': ['luis diaz', 'diaz'],
  "סרג' גנאברי": ['gnabry'],
  'עוסמאן דמבלה': ['dembele', 'ousmane dembele'],
  "חוויצ'ה קווארצחליה": ['kvaratskhelia'],
  'פראן טורס': ['ferran torres'],
  'דזירה דואה': ['desire doue', 'doue'],
  'ויטיניה': ['vitinha'],
  'לאוטרו מרטינס': ['lautaro martinez', 'lautaro'],
  'מרכוס תוראם': ['thuram', 'marcus thuram'],
  "הקאן צ'להאנולו": ['calhanoglu'],
  'ניקולו בארלה': ['barella'],
  'סרו גיראסי': ['guirassy'],
  'רסמוס הוילון': ['hojlund'],
  'קווין דה בראונה': ['de bruyne'],
  'סקוט מקטומיניי': ['mctominay'],
  'ויקטור בוניפייס': ['boniface'],
  'פטריק שיק': ['schick'],
  'רפאל לאאו': ['leao', 'rafael leao'],
  "כריסטיאן פוליסיץ'": ['pulisic'],
  'מייסון גרינווד': ['greenwood'],
  'ויקטור אוסימן': ['osimhen'],
  'רנדל קולו מואני': ['kolo muani'],
  'קנאן יילדיז': ['yildiz'],
  'פאולו דיבאלה': ['dybala'],
  'דונייל מאלן': ['malen'],
  'ואנגליס פאבלידיס': ['pavlidis'],
  'אנחל די מריה': ['di maria'],
  // Israeli Premier League & Leumit stars
  'דור פרץ': ['dor peretz', 'peretz'],
  'אסטר סוקלר': ['sokler'],
  'אלעד מדמון': ['madmon'],
  'אושר דוידה': ['davida'],
  "אנדריה נובאקוביץ'": ['novakovich'],
  'ברוניניו': ['bruninho'],
  'איתן אזולאי': ['azulay', 'azoulay'],
  'עומרי אלטמן': ['altman'],
  "איגור זלאטנוביץ'": ['zlatanovic'],
  'אמיר גנאח': ['ganah'],
  'חמודי כנעאן': ['knaan', 'canaan'],
  "יוג'ין אנסה": ['ansah'],
  'עומר אצילי': ['atzili', 'atzzili'],
  'תומר יוספי': ['yosefi'],
  'ירדן שועה': ['shua'],
  'מתאוס דאבו': ['davo'],
  'עוז בילו': ['bilu', 'bilo'],
  "אלון תורג'מן": ['turgeman'],
  'וויליאם אגאדה': ['agada'],
  'סתיו נחמני': ['nahmani', 'nachmani'],
  'קייס גאנם': ['ganem', 'ghanem'],
  'איתמר שבירו': ['shviro', 'shbiro'],
  'גיא חדידה': ['hadida']
};

function normalizeLatinName(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function latinPhoneticSkeleton(word) {
  let w = normalizeLatinName(word).replace(/-/g, '');
  if (!w) return '';
  w = w
    .replace(/sch|sh/g, 's')
    .replace(/tch|ch/g, 'c')
    .replace(/ts|tz/g, 'z')
    .replace(/kh|ck|qu/g, 'k')
    .replace(/ph/g, 'b')
    .replace(/th/g, 't')
    .replace(/zh/g, 'g')
    .replace(/[aeiouyh]/g, '')
    .replace(/[vwfp]/g, 'b')
    .replace(/[jq]/g, 'g')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/(.)\1+/g, '$1');
  return w;
}

function hebrewPhoneticSkeleton(word) {
  let w = String(word || '').replace(/["'״׳`´\-]/g, '').trim();
  if (!w) return '';
  w = w
    .replace(/צ׳|צ'|ג׳|ג'|ז׳|ז'/g, (m) => (m[0] === 'צ' ? 'c' : 'g'))
    .replace(/תש|טש/g, 'c');
  const map = {
    'א': '', 'ע': '', 'ה': '', 'י': '', 'ו': 'b',
    'ב': 'b', 'פ': 'b', 'ף': 'b',
    'ג': 'g',
    'ד': 'd',
    'ז': 'z', 'צ': 'z', 'ץ': 'z',
    'ח': 'k', 'כ': 'k', 'ך': 'k', 'ק': 'k',
    'ט': 't', 'ת': 't',
    'ל': 'l',
    'מ': 'm', 'ם': 'm',
    'נ': 'n', 'ן': 'n',
    'ס': 's', 'ש': 's',
    'ר': 'r'
  };
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const ch = w[i];
    // Treat Hebrew 'ו' inside a word as a vowel unless it's doubled ('וו') or initial
    if (ch === 'ו') {
      if (i === 0 || w[i + 1] === 'ו' || w[i - 1] === 'ו') out += 'b';
      continue;
    }
    if (map[ch] !== undefined) out += map[ch];
    else if (/[a-z]/.test(ch)) out += ch;
  }
  return out.replace(/(.)\1+/g, '$1');
}

function levenshteinDist(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function normalizeHebWordSkeleton(w) {
  return String(w || '')
    .replace(/["'״׳`´\-־.]/g, '')
    .replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ץ/g, 'צ').replace(/ף/g, 'פ').replace(/ך/g, 'כ')
    .replace(/וו/g, 'ו').replace(/יי/g, 'י')
    .replace(/ט/g, 'ת').replace(/ק/g, 'כ').replace(/ס/g, 'ש')
    .replace(/[אהוי]/g, '')
    .trim();
}

function matchPlayerNameHebToEng(hebPick, engRaw) {
  const pickClean = String(hebPick || '').trim();
  const engClean = String(engRaw || '').trim();
  if (!pickClean || !engClean) return false;
  // Direct match (e.g. both Hebrew or both English)
  const pickNorm = pickClean.replace(/["'״׳`´]/g, '').toLowerCase();
  const engNormRaw = engClean.replace(/["'״׳`´]/g, '').toLowerCase();
  if (pickNorm.length >= 3 && (engNormRaw.includes(pickNorm) || pickNorm.includes(engNormRaw))) return true;

  // Hebrew <-> Hebrew fuzzy phonetic matching (for 365Scores Hebrew player names vs TEAM_SCORERS)
  const hasHebPick = /[\u0590-\u05FF]/.test(pickClean);
  const hasHebEvent = /[\u0590-\u05FF]/.test(engClean);
  if (hasHebPick && hasHebEvent) {
    const pWords = pickClean.replace(/\s*\([^)]*\)\s*$/g, '').split(/[\s\-־]+/).filter(Boolean);
    const eWords = engClean.replace(/\s*\([^)]*\)\s*$/g, '').split(/[\s\-־]+/).filter(Boolean);
    const pSkels = pWords.map(normalizeHebWordSkeleton).filter(s => s.length >= 2);
    const eSkels = eWords.map(normalizeHebWordSkeleton).filter(s => s.length >= 2);
    if (pSkels.length && eSkels.length) {
      const pLast = pSkels[pSkels.length - 1];
      const eLast = eSkels[eSkels.length - 1];
      if ((pLast.length >= 3 || (pLast.length >= 2 && pSkels.length >= 2 && eSkels.length >= 2)) && (eLast === pLast || (pLast.length >= 3 && (eLast.includes(pLast) || pLast.includes(eLast))))) {
        if (pSkels.length === 1 || eSkels.length === 1) return true;
        // Require first name to start with same letter (or close phonetic pair) so brothers like ניקו vs איניאקי don't collide
        const pFirstRaw = pWords[0].replace(/["'״׳`´\-־.]/g, '');
        const eFirstRaw = eWords[0].replace(/["'״׳`´\-־.]/g, '');
        const sameStart = pFirstRaw[0] === eFirstRaw[0] ||
          (['ט','ת'].includes(pFirstRaw[0]) && ['ט','ת'].includes(eFirstRaw[0])) ||
          (['כ','ק'].includes(pFirstRaw[0]) && ['כ','ק'].includes(eFirstRaw[0])) ||
          (['ס','ש'].includes(pFirstRaw[0]) && ['ס','ש'].includes(eFirstRaw[0]));
        const pFirst = pSkels[0];
        const eFirst = eSkels[0];
        if (sameStart && (pFirst === eFirst || pFirst[0] === eFirst[0] || eFirst.includes(pFirst) || pFirst.includes(eFirst))) return true;
      }
    }
  }

  // Strip trailing ESPN event suffix like " Goal" / " Penalty" / " (פנדל)"
  const engNameOnly = engClean
    .replace(/\s+(own\s+goal|goal|penalty|red\s+card).*$/i, '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .trim();
  const engLat = normalizeLatinName(engNameOnly);
  if (!engLat) return false;
  const engTokens = engLat.split(' ').filter(Boolean);

  // Layer 1: Curated Hebrew -> Latin map
  const lookupKey = pickClean.replace(/׳/g, "'").trim();
  const curated = PLAYER_HEB_TO_LATIN[lookupKey] || PLAYER_HEB_TO_LATIN[pickClean];
  if (curated) {
    for (const alias of curated) {
      const aNorm = normalizeLatinName(alias);
      if (!aNorm) continue;
      if (engLat === aNorm || engLat.includes(aNorm)) return true;
      const aParts = aNorm.split(' ');
      if (aParts.length === 1 && engTokens.includes(aParts[0])) return true;
      if (aParts.length >= 2) {
        const lastA = aParts[aParts.length - 1];
        const firstInitial = aParts[0][0];
        if (engTokens.includes(lastA) && engTokens[0] && engTokens[0][0] === firstInitial) return true;
      }
    }
    // If player is in curated map, still allow phonetic check only if exact multi-token match
    return false;
  }

  // Layer 2: Universal Hebrew <-> Latin phonetic consonant skeleton matcher
  const SKIP_HEB = new Set(["ג'וניור", 'גוניור', 'דה', 'אל', 'בן', 'אבו', 'ואן', 'די', 'דל', 'לה', 'סן']);
  const SKIP_LAT = new Set(['junior', 'jr', 'da', 'de', 'del', 'dos', 'van', 'von', 'al', 'el', 'ben', 'di', 'la', 'le', 'san']);
  const hebTokens = pickClean.split(/[\s\-]+/).filter(Boolean);
  const mainHeb = [...hebTokens].reverse().find(t => !SKIP_HEB.has(t.replace(/׳/g, "'"))) || hebTokens[hebTokens.length - 1];
  const mainLatTokens = engTokens.filter(t => t.length >= 2 && !SKIP_LAT.has(t));
  if (!mainHeb || !mainLatTokens.length) return false;

  const hebSkel = hebrewPhoneticSkeleton(mainHeb);
  if (hebSkel.length < 3) return false;

  // Match against any distinctive Latin surname/token
  let surnameMatched = false;
  for (const lt of mainLatTokens) {
    const latSkel = latinPhoneticSkeleton(lt);
    if (latSkel.length < 3) continue;
    const dist = levenshteinDist(hebSkel, latSkel);
    const maxAllowed = Math.max(hebSkel.length, latSkel.length) >= 6 ? 1 : 0;
    if (dist <= maxAllowed || (hebSkel.length >= 4 && latSkel.length >= 4 && dist <= 1 && hebSkel[0] === latSkel[0])) {
      surnameMatched = true;
      break;
    }
  }
  if (!surnameMatched) return false;

  // If both names have a first name token, prevent colliding two brothers/different players with same surname
  if (hebTokens.length >= 2 && engTokens.length >= 2) {
    const firstHebSkel = hebrewPhoneticSkeleton(hebTokens[0]);
    const firstLatSkel = latinPhoneticSkeleton(engTokens[0]);
    if (firstHebSkel.length >= 1 && firstLatSkel.length >= 1 && firstHebSkel[0] !== firstLatSkel[0]) {
      // Allow known Hebrew/Latin initial pairs (e.g. א/י/ע vowels omitted in skeleton)
      const firstHebChar = hebTokens[0][0];
      const isVowelStart = ['א', 'ע', 'ה', 'י', 'ו'].includes(firstHebChar);
      if (!isVowelStart) return false;
    }
  }
  return true;
}

function getMatchGoalEvents(match) {
  if (!match || !Array.isArray(match.keyEvents)) return [];
  return match.keyEvents.filter(ev => ev && ev.type === 'goal' && !ev.isShootout);
}

function didPlayerScoreInMatch(match, playerPick) {
  if (!match || !playerPick) return false;
  return getMatchGoalEvents(match).some(ev => {
    if (ev.isOwnGoal) return false;
    const raw = (ev.player || ev.text || '').trim();
    if (!raw || /own\s*goal|עצמי/i.test(raw)) return false;
    return matchPlayerNameHebToEng(playerPick, raw);
  });
}

function didPlayerScoreOrAssistInMatch(match, playerPick) {
  if (!match || !playerPick) return false;
  if (didPlayerScoreInMatch(match, playerPick)) return true;
  return getMatchGoalEvents(match).some(ev => {
    if (ev.isOwnGoal || !ev.assist) return false;
    return matchPlayerNameHebToEng(playerPick, ev.assist);
  });
}

function canAutoSettleScorerMatch(match) {
  if (!match || match.status !== 'finished') return false;
  const hs = Number(match.homeScore);
  const as = Number(match.awayScore);
  if (isNaN(hs) || isNaN(as)) return false;
  if (hs === 0 && as === 0) return true;
  if (match.scorerEventsVerified) return true;
  const goalEvs = getMatchGoalEvents(match);
  return goalEvs.length >= (hs + as) && (hs + as) > 0;
}

function parseShotsPick(pick) {
  const raw = String(pick || '');
  const idx = raw.lastIndexOf('__');
  if (idx === -1) return { player: raw.trim(), line: 2 };
  const player = raw.slice(0, idx).trim();
  const line = Math.max(1, parseInt(raw.slice(idx + 2), 10) || 2);
  return { player, line };
}

function getPlayerShotsInMatch(match, playerName) {
  if (!match || !match.playerShots || typeof match.playerShots !== 'object' || !playerName) return null;
  const entries = Object.entries(match.playerShots);
  if (!entries.length) return null;
  for (const [name, cnt] of entries) {
    if (matchPlayerNameHebToEng(playerName, name)) {
      const n = Number(cnt);
      return Number.isFinite(n) ? n : 0;
    }
  }
  // If match has verified lineup stats for players, a player not listed had 0 shots
  return match.playerShotsVerified ? 0 : null;
}

function didPlayerHitShotsInMatch(match, pick) {
  const { player, line } = parseShotsPick(pick);
  const cnt = getPlayerShotsInMatch(match, player);
  return cnt !== null && cnt >= line;
}

function canAutoSettleShotsMatch(match) {
  return Boolean(match && match.status === 'finished' && match.playerShotsVerified && match.playerShots && Object.keys(match.playerShots).length > 0);
}

// Home share of the expected goals, fitted so the model agrees with the pre-match 1X2 odds at kickoff
const goalShareCache = {};
function fitGoalShare(base, totalLambda) {
  const pH = 1 / Math.max(1.05, Number(base.home) || 2.25);
  const pD = 1 / Math.max(1.05, Number(base.draw) || 3.25);
  const pA = 1 / Math.max(1.05, Number(base.away) || 3.0);
  const target = (pH - pA) / (pH + pD + pA);
  const key = target.toFixed(3) + '|' + totalLambda.toFixed(2);
  if (goalShareCache[key] !== undefined) return goalShareCache[key];
  let lo = 0.1, hi = 0.9;
  for (let step = 0; step < 20; step++) {
    const mid = (lo + hi) / 2;
    const h = poissonPmfArray(totalLambda * mid, 8);
    const a = poissonPmfArray(totalLambda * (1 - mid), 8);
    let diff = 0;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) diff += h[i] * a[j] * Math.sign(i - j);
    if (diff < target) lo = mid; else hi = mid;
  }
  return (goalShareCache[key] = (lo + hi) / 2);
}

// Polymarket-style sale price: buying and selling at once returns ~98% of the stake,
// then the value moves with the win probability up to the full potential payout
function cashOutFromProb(stake, odds, prob, entryProb) {
  const potential = stake * odds;
  const pe = Math.min(0.97, Math.max(0.01, Number(entryProb) || 1 / (odds * 1.08)));
  const atEntry = 0.98 * stake;
  const top = Math.max(atEntry, 0.99 * potential);
  const value = prob <= pe
    ? atEntry * (prob / pe)
    : atEntry + (top - atEntry) * ((prob - pe) / (1 - pe));
  return Math.min(top, Math.max(0, value));
}

function computeParlayWinProb(bet) {
  let prob = 1;
  for (const leg of (bet.legs || [])) {
    const m = state.matches.find(x => x.id === leg.matchId);
    if (!m) return 0;
    if (m.status === 'finished') {
      if (!evaluateStandardBetWin(leg, Number(m.homeScore), Number(m.awayScore))) return 0;
      continue;
    }
    const current = isMatchLiveNow(m) ? m : { ...m, homeScore: 0, awayScore: 0, minute: null, liveStats: null };
    prob *= computeLiveWinProb(leg, current);
  }
  return prob;
}

function computeLiveWinProb(bet, match) {
  if (bet && bet.market === 'scorer' && didPlayerScoreInMatch(match, bet.pick)) {
    return 0.995;
  }
  if (bet && bet.market === 'score_assist' && didPlayerScoreOrAssistInMatch(match, bet.pick)) {
    return 0.995;
  }
  if (bet && bet.market === 'shots') {
    const { player, line } = parseShotsPick(bet.pick);
    const curShots = getPlayerShotsInMatch(match, player);
    if (curShots !== null) {
      if (curShots >= line) return 0.995;
      const elapsedSec = Math.min(90 * 60, Math.max(0, getLiveMatchSeconds(match)));
      const remFraction = Math.max(0.004, (90 * 60 - elapsedSec) / (90 * 60));
      const needed = line - curShots;
      // Estimate remaining shot rate from pre-match odds / ~2.5 avg shots
      const expectedRem = Math.max(0.02, 2.5 * remFraction);
      return Math.max(0.01, Math.min(0.95, poissonAtLeast(expectedRem, needed)));
    }
  }
  const hs = Number(match.homeScore ?? 0);
  const as = Number(match.awayScore ?? 0);
  // A match really lasts about 95 minutes with stoppage time
  const notStarted = !isMatchLiveNow(match);
  const elapsedSec = notStarted ? 0 : Math.max(0, getLiveMatchSeconds(match));
  const remFraction = Math.max(2 / 95, (95 * 60 - elapsedSec) / (95 * 60));

  // Derive team goal intensities from opening/base odds
  const base = match.openingOdds || match.odds || { home: 2.25, draw: 3.25, away: 3.0 };
  const oOver = Number((match.odds && (match.odds.over ?? match.odds.over25)) || 1.85);
  const totalLambda = Math.min(3.45, Math.max(2.05, 2.65 + (1.85 - oOver) * 0.85));
  const shareH = fitGoalShare(base, totalLambda);
  let lamH = totalLambda * shareH * remFraction;
  let lamA = totalLambda * (1 - shareH) * remFraction;

  // Game state: the trailing side pushes forward, the leading side sits back
  if (hs < as) { lamH *= 1.25; lamA *= 0.95; }
  else if (as < hs) { lamA *= 1.25; lamH *= 0.95; }

  // Apply real-time match flow (dominance/momentum + red cards) directly into Polymarket pricing!
  if (match.liveStats) {
    const st = match.liveStats;
    const domPct = Number(st.homeDomPct ?? computeMatchDominancePct(st));
    const domShift = (domPct - 50) / 50; // -0.7 .. +0.7
    lamH *= Math.max(0.55, 1 + domShift * 0.34);
    lamA *= Math.max(0.55, 1 - domShift * 0.34);
    const redDiff = (Number(st.redCardsAway || 0) - Number(st.redCardsHome || 0));
    if (redDiff > 0) {
      lamH *= (1 + 0.32 * redDiff);
      lamA *= Math.pow(0.66, redDiff);
    } else if (redDiff < 0) {
      const ad = Math.abs(redDiff);
      lamA *= (1 + 0.32 * ad);
      lamH *= Math.pow(0.66, ad);
    }
  }

  const pmfH = poissonPmfArray(lamH, 6);
  const pmfA = poissonPmfArray(lamA, 6);

  if (bet.market === '1x2' || bet.market === 'dc' || bet.market === 'handicap' || bet.market === 'ou25' || bet.market === 'btts') {
    let winProb = 0;
    for (let i = 0; i <= 6; i++) {
      const pi = pmfH[i];
      if (pi <= 1e-7) continue;
      for (let j = 0; j <= 6; j++) {
        const prob = pi * pmfA[j];
        if (prob <= 1e-7) continue;
        const fH = hs + i;
        const fA = as + j;
        let wins = false;
        if (bet.market === '1x2') {
          wins = (bet.pick === '1' && fH > fA) || (bet.pick === 'X' && fH === fA) || (bet.pick === '2' && fA > fH);
        } else if (bet.market === 'dc') {
          wins = (bet.pick === '1X' && fH >= fA) || (bet.pick === 'X2' && fA >= fH) || (bet.pick === '12' && fH !== fA);
        } else if (bet.market === 'handicap') {
          if (bet.pick === 'home_-1') wins = (fH - fA) >= 2;
          else if (bet.pick === 'away_-1') wins = (fA - fH) >= 2;
          else if (bet.pick === 'home_+1') wins = (fH - fA) >= 0;
          else if (bet.pick === 'away_+1') wins = (fA - fH) >= 0;
        } else if (bet.market === 'ou25') {
          wins = (bet.pick === 'over' || bet.pick === 'over25') ? (fH + fA) >= 3 : (fH + fA) <= 2;
        } else if (bet.market === 'btts') {
          wins = bet.pick === 'yes' ? (fH > 0 && fA > 0) : (fH === 0 || fA === 0);
        }
        if (wins) winProb += prob;
      }
    }
    return Math.min(0.992, Math.max(0.005, winProb));
  }

  // Fallback for player props / other markets: smooth implied decay
  const implied = 1 / Math.max(1.1, Number(bet.odds) || 2.0);
  return Math.min(0.92, Math.max(0.05, implied * (0.45 + 0.55 * remFraction)));
}

function computeMatchDominancePct(stats) {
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

function ensureMatchLiveStats(match) {
  if (!match.liveStats || typeof match.liveStats !== 'object') {
    match.liveStats = {
      possessionHome: 50, possessionAway: 50,
      shotsHome: 0, shotsAway: 0,
      shotsOnTargetHome: 0, shotsOnTargetAway: 0,
      cornersHome: 0, cornersAway: 0,
      yellowCardsHome: 0, yellowCardsAway: 0,
      redCardsHome: 0, redCardsAway: 0,
      dangerousAttacksHome: 0, dangerousAttacksAway: 0,
      homeDomPct: 50
    };
  }
  if (!Array.isArray(match.keyEvents)) match.keyEvents = [];
  return match.liveStats;
}

// Cloud Live Scout Console Actions (0-second live broadcast to all friends via Firestore)
function scoutSetPhase(matchId, phase) {
  if (!requireLiveAdmin()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  const now = Date.now();
  ensureMatchLiveStats(match);
  if (phase === 'start') {
    match.status = 'live';
    match.manualLock = true;
    match.isHalftime = false;
    match.homeScore = Number(match.homeScore ?? 0);
    match.awayScore = Number(match.awayScore ?? 0);
    match.minute = Math.max(1, Number(match.minute || 1));
    match.displayClock = `${match.minute}′`;
    match.espnClockSyncedAt = now;
    match.scoutUpdatedAt = now;
    match.manualLiveUpdatedAt = now;
    saveCloudPatch({ matchesMap: { [match.id]: match } });
    showToast(`🎙️ שידור חי נפתח: ${match.home} — ${match.away}`, 'green');
    render();
  } else if (phase === 'ht') {
    match.status = 'live';
    match.isHalftime = true;
    match.minute = 45;
    match.displayClock = 'מחצית';
    match.scoutUpdatedAt = now;
    match.manualLiveUpdatedAt = now;
    saveCloudPatch({ matchesMap: { [match.id]: match } });
    showToast('⏸️ מחצית שודרה לכל החברים', 'gold');
    render();
  } else if (phase === '2h') {
    match.status = 'live';
    match.isHalftime = false;
    match.minute = 46;
    match.displayClock = '46′';
    match.espnClockSyncedAt = now;
    match.scoutUpdatedAt = now;
    match.manualLiveUpdatedAt = now;
    saveCloudPatch({ matchesMap: { [match.id]: match } });
    showToast('▶️ מחצית שנייה יצאה לדרך (46׳)', 'green');
    render();
  } else if (phase === 'finish') {
    match.status = 'finished';
    match.isHalftime = false;
    match.manualLock = true;
    match.homeScore = Number(match.homeScore ?? 0);
    match.awayScore = Number(match.awayScore ?? 0);
    match.scoutUpdatedAt = now;
    saveCloudPatch({ matchesMap: { [match.id]: match } });
    autoSettleFinishedMatches();
    showToast(`🏁 שריקת סיום (${match.homeScore}:${match.awayScore}) — הזכיות חולקו!`, 'green');
    render();
  }
}

function scoutAddEvent(matchId, side, kind) {
  if (!requireLiveAdmin()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  const now = Date.now();
  const st = ensureMatchLiveStats(match);
  if (match.status !== 'live') {
    match.status = 'live';
    match.manualLock = true;
    match.homeScore = Number(match.homeScore ?? 0);
    match.awayScore = Number(match.awayScore ?? 0);
    match.minute = Math.max(1, getLiveMinute(match));
    match.displayClock = `${match.minute}′`;
    match.espnClockSyncedAt = now;
  }
  const clk = getLiveClockLabel(match, false);
  const teamLabel = side === 'home' ? match.home : match.away;

  if (kind === 'goal') {
    if (side === 'home') {
      match.homeScore = Number(match.homeScore ?? 0) + 1;
      st.shotsHome = (st.shotsHome || 0) + 1;
      st.shotsOnTargetHome = (st.shotsOnTargetHome || 0) + 1;
    } else {
      match.awayScore = Number(match.awayScore ?? 0) + 1;
      st.shotsAway = (st.shotsAway || 0) + 1;
      st.shotsOnTargetAway = (st.shotsOnTargetAway || 0) + 1;
    }
    match.keyEvents.push({ type: 'goal', side, clock: clk, text: `⚽ שער של ${teamLabel}` });
    match.keyEvents = match.keyEvents.slice(-8);
    playTone('win');
    showToast(`⚽ גול שודר מיד (${match.homeScore}:${match.awayScore}) — הקאש-אאוט התעדכן לכל הליגה!`, 'green');
  } else if (kind === 'undo_goal') {
    if (side === 'home') match.homeScore = Math.max(0, Number(match.homeScore ?? 0) - 1);
    else match.awayScore = Math.max(0, Number(match.awayScore ?? 0) - 1);
    showToast(`↩️ בוטל שער (${match.homeScore}:${match.awayScore})`, 'gold');
  } else if (kind === 'sot') {
    if (side === 'home') { st.shotsHome = (st.shotsHome || 0) + 1; st.shotsOnTargetHome = (st.shotsOnTargetHome || 0) + 1; }
    else { st.shotsAway = (st.shotsAway || 0) + 1; st.shotsOnTargetAway = (st.shotsOnTargetAway || 0) + 1; }
    showToast(`🎯 בעיטה למסגרת: ${teamLabel}`, 'gold');
  } else if (kind === 'attack') {
    if (side === 'home') st.dangerousAttacksHome = (st.dangerousAttacksHome || 0) + 1;
    else st.dangerousAttacksAway = (st.dangerousAttacksAway || 0) + 1;
    showToast(`🔥 התקפה מסוכנת: ${teamLabel}`, 'gold');
  } else if (kind === 'corner') {
    if (side === 'home') st.cornersHome = (st.cornersHome || 0) + 1;
    else st.cornersAway = (st.cornersAway || 0) + 1;
    showToast(`🚩 קרן: ${teamLabel}`, 'gold');
  } else if (kind === 'red') {
    if (side === 'home') st.redCardsHome = (st.redCardsHome || 0) + 1;
    else st.redCardsAway = (st.redCardsAway || 0) + 1;
    match.keyEvents.push({ type: 'red', side, clock: clk, text: `🟥 כרטיס אדום — ${teamLabel}` });
    match.keyEvents = match.keyEvents.slice(-8);
    showToast(`🟥 כרטיס אדום ל-${teamLabel} — היחסים והקאש-אאוט זזו מיד!`, 'red');
  }

  st.homeDomPct = computeMatchDominancePct(st);
  match.scoutUpdatedAt = now;
  match.manualLiveUpdatedAt = now;
  saveCloudPatch({ matchesMap: { [match.id]: match } });
  render();
}

function scoutSetPossession(matchId, homePct) {
  if (!requireLiveAdmin()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  const st = ensureMatchLiveStats(match);
  const hp = Math.max(15, Math.min(85, Math.round(Number(homePct) || 50)));
  st.possessionHome = hp;
  st.possessionAway = 100 - hp;
  st.homeDomPct = computeMatchDominancePct(st);
  match.scoutUpdatedAt = Date.now();
  match.manualLiveUpdatedAt = match.scoutUpdatedAt;
  saveCloudPatch({ matchesMap: { [match.id]: match } });
  render();
}

function getCashOutDetails(bet, match) {
  if (!bet || !match || bet.settled || !isMatchLiveNow(match)) return null;
  const stake = Number(bet.stake) || 0;
  const odds = Number(bet.odds) || 1;
  const potential = stake * odds;
  if (stake <= 0 || potential <= 0) return null;

  // Instant dead bets (e.g. Under 2.5 when 3+ goals already scored, or BTTS No when both scored)
  const hs = Number(match.homeScore ?? 0);
  const as = Number(match.awayScore ?? 0);
  if (bet.market === 'ou25' && bet.pick === 'under' && (hs + as) >= 3) {
    return { value: 0, valueExact: 0, winProbPct: 0, profit: -stake, profitPct: -100 };
  }
  if (bet.market === 'btts' && bet.pick === 'no' && hs > 0 && as > 0) {
    return { value: 0, valueExact: 0, winProbPct: 0, profit: -stake, profitPct: -100 };
  }

  // Instant already-won player prop bets (goalscorer scored / score_assist hit / shots hit!)
  const scorerAlreadyWon = (bet.market === 'scorer' && didPlayerScoreInMatch(match, bet.pick))
    || (bet.market === 'score_assist' && didPlayerScoreOrAssistInMatch(match, bet.pick));
  const shotsAlreadyWon = (bet.market === 'shots' && didPlayerHitShotsInMatch(match, bet.pick));
  if (scorerAlreadyWon || shotsAlreadyWon) {
    const rawExact = Math.max(1, potential * 0.98);
    const valueExact = Number(rawExact.toFixed(1));
    const value = Math.max(1, Math.round(rawExact));
    const profit = valueExact - stake;
    const profitPct = Number(((profit / stake) * 100).toFixed(1));
    return { value, valueExact, winProbPct: 100, profit, profitPct, scorerHit: scorerAlreadyWon, shotsHit: shotsAlreadyWon };
  }

  const winProb = bet.isParlay ? computeParlayWinProb(bet) : computeLiveWinProb(bet, match);
  const rawExact = cashOutFromProb(stake, odds, winProb, bet.entryProb);
  const valueExact = Number(rawExact.toFixed(1));
  const value = Math.min(Math.max(1, Math.floor(potential - 1)), Math.max(0, Math.round(rawExact)));
  const profit = valueExact - stake;
  const profitPct = Number(((profit / stake) * 100).toFixed(1));
  const winProbPct = Math.round(winProb * 100);

  return { value, valueExact, winProbPct, profit, profitPct };
}

function getCashOutValue(bet, match) {
  const details = getCashOutDetails(bet, match);
  return details ? details.value : 0;
}

async function cashOutBet(betId) {
  const member = getActiveMember();
  if (!member) return;
  const bet = state.bets.find(b => b.id === betId && b.uid === member.uid);
  if (!bet || bet.settled) return;
  let match = state.matches.find(m => m.id === bet.matchId);
  if (!match || !isMatchLiveNow(match)) {
    showToast('לא ניתן לבצע Cash Out כרגע — המשחק אינו בשידור חי', 'red');
    return;
  }
  const check = await verifyLiveMatchAntiSnipe(match.id);
  if (!check.ok) return;
  match = check.match || match;
  if (bet.settled) return;
  const val = getCashOutValue(bet, match);
  if (val <= 0) {
    showToast('אין הצעת Cash Out זמינה להימור זה', 'red');
    return;
  }
  bet.settled = true;
  bet.cashedOut = true;
  bet.won = val >= bet.stake;
  bet.payout = val;
  member.balance = (member.balance || 0) + val;
  if (val >= bet.stake) member.totalWon = (member.totalWon || 0) + val;

  const ledObj = {
    id: 'led_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    uid: member.uid,
    type: 'cashout',
    amount: val,
    note: `Cash Out מוקדם: ${match.home} - ${match.away} (${bet.label})`,
    actor: member.name,
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);
  saveCloudPatch({
    membersMap: { [member.uid]: member },
    betsMap: { [bet.id]: bet },
    ledgerMap: { [ledObj.id]: ledObj }
  });
  playTone(val >= bet.stake ? 'win' : 'click');
  showToast(`💰 ביצעת Cash Out! נכנסו ${fmtMoney(val)} לקופה`, 'green');
  sendPersonalNotification('💸 יצאת באמצע המשחק!', `זכית ב-${fmtMoney(val)} על ${match.home} - ${match.away}`, 'cashout_' + bet.id);
  render();
}


// Head-to-Head (H2H) Challenges & Stake Negotiation
function getDefaultOppositePick(pick) {
  if (pick === '1') return '2';
  if (pick === '2') return '1';
  return '2';
}

function openH2HModal(matchId) {
  const member = getActiveMember();
  if (!member) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('המשחק כבר התחיל או הסתיים — לא ניתן לשלוח אתגר חדש', 'red');
    return;
  }
  const opponents = state.members.filter(m => m.status === 'approved' && m.uid !== member.uid);
  if (!opponents.length) {
    showToast('אין עדיין חברים מאושרים נוספים בליגה לאתגר אותם', 'red');
    return;
  }
  ui.h2hMatchId = matchId;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div onclick="if(event.target===this) window.__closeModal()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-end sm:items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
      <div class="card-surface modal-panel rounded-2xl max-w-md w-full p-4 sm:p-5 overflow-y-auto scrollbar-thin shadow-2xl border border-[#10B981]/35">
        <div class="flex items-center justify-between gap-2 mb-3">
          <h3 class="text-base sm:text-lg font-bold text-ink">⚔️ אתגר ראש בראש (H2H)</h3>
          <button type="button" onclick="window.__closeModal()" aria-label="סגור" class="modal-close-btn">&times;</button>
        </div>
        <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-3 mb-4 text-center">
          <div class="text-[11px] font-bold text-[#E4E4E7] mb-1">${esc(getMatchDateLabel(match))}</div>
          <div class="text-sm font-semibold text-ink">${esc(match.home)} נגד ${esc(match.away)}</div>
          <div class="text-[11px] text-muted mt-1">המנצח לוקח את כל הקופה (x2). אפשר לנהל מו״מ על הסכום!</div>
        </div>
        <div class="space-y-3.5">
          <div>
            <label class="block text-xs font-medium text-muted mb-1">בחר חבר לאתגר</label>
            <select id="h2h-opponent" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#242E3D] px-3 py-2.5 text-sm font-bold text-ink">
              ${opponents.map(o => `<option value="${esc(o.uid)}">${esc(o.avatar || '⚽')} ${esc(o.name)} (קופה: ${fmtMoney(o.balance)})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">הסימון שלך במשחק</label>
            <div class="grid grid-cols-3 gap-2">
              <label class="cursor-pointer">
                <input type="radio" name="h2h-pick" value="1" checked class="peer hidden" />
                <div class="peer-checked:bg-[#10B981] peer-checked:text-[#0D1117] peer-checked:border-[#10B981] bg-cream border border-[#242E3D] rounded-xl min-h-[44px] px-1.5 py-2 flex items-center justify-center text-center text-xs font-semibold text-ink transition truncate">1 (${esc(match.home)})</div>
              </label>
              <label class="cursor-pointer">
                <input type="radio" name="h2h-pick" value="X" class="peer hidden" />
                <div class="peer-checked:bg-[#10B981] peer-checked:text-[#0D1117] peer-checked:border-[#10B981] bg-cream border border-[#242E3D] rounded-xl min-h-[44px] px-1.5 py-2 flex items-center justify-center text-center text-xs font-semibold text-ink transition">X (תיקו)</div>
              </label>
              <label class="cursor-pointer">
                <input type="radio" name="h2h-pick" value="2" class="peer hidden" />
                <div class="peer-checked:bg-[#10B981] peer-checked:text-[#0D1117] peer-checked:border-[#10B981] bg-cream border border-[#242E3D] rounded-xl min-h-[44px] px-1.5 py-2 flex items-center justify-center text-center text-xs font-semibold text-ink transition truncate">2 (${esc(match.away)})</div>
              </label>
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">הצעת סכום פותחת (₪) — יתרה שלך: ${fmtMoney(member.balance)}</label>
            <div class="grid grid-cols-4 gap-1.5 mb-2">
              ${[50, 100, 200, 500].map(amt => `
                <button type="button" onclick="document.getElementById('h2h-stake').value=${amt}" class="min-h-[38px] py-1.5 rounded-lg bg-cream border border-[#242E3D] text-xs font-semibold text-ink hover:border-[#10B981]">${amt} ₪</button>
              `).join('')}
            </div>
            <input id="h2h-stake" type="number" inputmode="numeric" min="10" max="${Math.max(10, member.balance)}" value="${Math.min(100, Math.max(10, member.balance))}" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#242E3D] px-3 py-2 text-sm font-semibold text-ink tabular-nums" />
          </div>
          <div>
            <label class="block text-xs font-medium text-muted mb-1">הודעה לחבר (אופציונלי)</label>
            <input id="h2h-note" type="text" maxlength="90" placeholder="למשל: 100 ₪ שמכבי מנצחת — אתה לוקח?" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#242E3D] px-3 py-2 text-xs font-bold text-ink" />
          </div>
        </div>
        <div class="flex gap-2 mt-5">
          <button type="button" onclick="window.__submitH2H()" class="flex-1 min-h-[46px] rose-btn font-bold py-2.5 rounded-xl text-sm">שלח אתגר ⚔️</button>
          <button type="button" onclick="window.__closeModal()" class="min-h-[46px] px-4 py-2.5 rounded-xl bg-sand text-ink font-bold text-sm">ביטול</button>
        </div>
      </div>
    </div>
  `;
  syncBodyScrollLock();
}

function submitH2HChallenge() {
  const member = getActiveMember();
  if (!member) return;
  const match = state.matches.find(m => m.id === ui.h2hMatchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('המשחק כבר התחיל', 'red');
    return;
  }
  const opponentUid = (document.getElementById('h2h-opponent') || {}).value || '';
  const opponent = state.members.find(m => m.uid === opponentUid && m.status === 'approved');
  if (!opponent || opponent.uid === member.uid) {
    showToast('בחר חבר תקין לאתגר', 'red');
    return;
  }
  const pickEl = document.querySelector('input[name="h2h-pick"]:checked');
  const challengerPick = pickEl ? pickEl.value : '1';
  const stake = Math.round(Number((document.getElementById('h2h-stake') || {}).value || 0));
  if (!stake || stake < 10) {
    showToast('סכום מינימלי לאתגר הוא 10 ₪', 'red');
    return;
  }
  if (stake > (member.balance || 0)) {
    showToast('אין לך מספיק יתרה להצעה זו', 'red');
    return;
  }
  const note = ((document.getElementById('h2h-note') || {}).value || '').trim();
  const nowIso = new Date().toISOString();
  const ch = {
    id: 'h2h_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    matchId: match.id,
    challengerUid: member.uid,
    opponentUid: opponent.uid,
    challengerPick,
    opponentPick: getDefaultOppositePick(challengerPick),
    stake,
    lastProposerUid: member.uid,
    negotiationHistory: [{ uid: member.uid, stake, note: note || 'הצעה פותחת', at: nowIso }],
    note,
    status: 'pending',
    winnerUid: null,
    pot: stake * 2,
    createdAt: nowIso,
    acceptedAt: null,
    settledAt: null
  };
  if (!Array.isArray(state.h2hChallenges)) state.h2hChallenges = [];
  state.h2hChallenges.unshift(ch);
  saveCloudPatch({ h2hMap: { [ch.id]: ch } });
  sendPushToUsers(
    [opponent.uid],
    `⚔️ אתגר ראש בראש מ-${member.name}!`,
    `${match.home} - ${match.away} • ${fmtMoney(stake)}${note ? ` ("${note}")` : ''}`,
    `h2h_p_${ch.id}_pending_${member.uid}_${stake}`,
    'h2h',
    'dashboard'
  );
  closeBetModal();
  playTone('bet');
  showToast(`⚔️ האתגר נשלח ל-${opponent.name} על ${fmtMoney(stake)}!`, 'green');
  render();
}

function setH2HOppPick(chId, pick) {
  const member = getActiveMember();
  if (!member) return;
  const ch = (state.h2hChallenges || []).find(c => c.id === chId);
  if (!ch || ch.status !== 'pending' || member.uid !== ch.opponentUid) return;
  if (pick === ch.challengerPick) {
    showToast('בחר סימון שונה משל המאתגר', 'red');
    return;
  }
  ch.opponentPick = pick;
  saveCloudPatch({ h2hMap: { [ch.id]: ch } });
  playTone('click');
  render();
}

function counterH2HChallenge(chId) {
  const member = getActiveMember();
  if (!member) return;
  const ch = (state.h2hChallenges || []).find(c => c.id === chId);
  if (!ch || ch.status !== 'pending') return;
  if (ch.lastProposerUid === member.uid) {
    showToast('ממתין לתגובת החבר על ההצעה הנוכחית', 'red');
    return;
  }
  const match = state.matches.find(m => m.id === ch.matchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('המשחק כבר התחיל', 'red');
    return;
  }
  const inp = document.getElementById('h2h-counter-' + chId);
  const newStake = Math.round(Number(inp ? inp.value : 0));
  if (!newStake || newStake < 10) {
    showToast('סכום מינימלי הוא 10 ₪', 'red');
    return;
  }
  if (newStake > (member.balance || 0)) {
    showToast('הסכום גבוה מהיתרה שלך', 'red');
    return;
  }
  ch.stake = newStake;
  ch.pot = newStake * 2;
  ch.lastProposerUid = member.uid;
  if (!Array.isArray(ch.negotiationHistory)) ch.negotiationHistory = [];
  ch.negotiationHistory.push({ uid: member.uid, stake: newStake, note: 'הצעה נגדית', at: new Date().toISOString() });
  saveCloudPatch({ h2hMap: { [ch.id]: ch } });
  const targetUid = member.uid === ch.challengerUid ? ch.opponentUid : ch.challengerUid;
  sendPushToUsers(
    [targetUid],
    `⚔️ הצעה נגדית מ-${member.name}!`,
    `${match.home} - ${match.away} • הציע ${fmtMoney(newStake)}`,
    `h2h_p_${ch.id}_pending_${member.uid}_${newStake}`,
    'h2h',
    'dashboard'
  );
  playTone('click');
  showToast(`💬 שלחת הצעה נגדית: ${fmtMoney(newStake)}`, 'green');
  render();
}

function acceptH2HChallenge(chId) {
  const member = getActiveMember();
  if (!member) return;
  const ch = (state.h2hChallenges || []).find(c => c.id === chId);
  if (!ch || ch.status !== 'pending') return;
  if (ch.lastProposerUid === member.uid) {
    showToast('אי אפשר לאשר הצעה של עצמך — מחכה לצד השני', 'red');
    return;
  }
  const match = state.matches.find(m => m.id === ch.matchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('המשחק כבר התחיל — האתגר פג תוקף', 'red');
    return;
  }
  const challenger = state.members.find(m => m.uid === ch.challengerUid);
  const opponent = state.members.find(m => m.uid === ch.opponentUid);
  if (!challenger || !opponent) return;
  if ((challenger.balance || 0) < ch.stake || (opponent.balance || 0) < ch.stake) {
    showToast('לאחד הצדדים אין מספיק יתרה לסכום זה — הציעו סכום נמוך יותר', 'red');
    return;
  }
  challenger.balance = (challenger.balance || 0) - ch.stake;
  challenger.totalStaked = (challenger.totalStaked || 0) + ch.stake;
  opponent.balance = (opponent.balance || 0) - ch.stake;
  opponent.totalStaked = (opponent.totalStaked || 0) + ch.stake;

  ch.status = 'accepted';
  ch.pot = ch.stake * 2;
  ch.acceptedAt = new Date().toISOString();

  const nowIso = new Date().toISOString();
  const l1 = {
    id: 'led_' + Date.now() + '_h2h1_' + ch.id,
    uid: challenger.uid,
    type: 'h2h_lock',
    amount: -ch.stake,
    note: `נעילת H2H נגד ${opponent.name}: ${match.home} - ${match.away}`,
    actor: challenger.name,
    createdAt: nowIso
  };
  const l2 = {
    id: 'led_' + Date.now() + '_h2h2_' + ch.id,
    uid: opponent.uid,
    type: 'h2h_lock',
    amount: -ch.stake,
    note: `נעילת H2H נגד ${challenger.name}: ${match.home} - ${match.away}`,
    actor: opponent.name,
    createdAt: nowIso
  };
  state.ledger.unshift(l1, l2);
  saveCloudPatch({
    h2hMap: { [ch.id]: ch },
    membersMap: { [challenger.uid]: challenger, [opponent.uid]: opponent },
    ledgerMap: { [l1.id]: l1, [l2.id]: l2 }
  });
  const otherUid = member.uid === ch.challengerUid ? ch.opponentUid : ch.challengerUid;
  sendPushToUsers(
    [otherUid],
    `🤝 ${member.name} אישר את האתגר!`,
    `${match.home} - ${match.away} • קופה נעולה על ${fmtMoney(ch.pot)}`,
    `h2h_a_${ch.id}`,
    'h2h',
    'dashboard'
  );
  playTone('bet');
  showToast(`🤝 האתגר אושר! קופה נעולה על ${fmtMoney(ch.pot)}`, 'green');
  render();
}

function declineH2HChallenge(chId) {
  const member = getActiveMember();
  if (!member) return;
  const ch = (state.h2hChallenges || []).find(c => c.id === chId);
  if (!ch || ch.status !== 'pending') return;
  if (member.uid !== ch.challengerUid && member.uid !== ch.opponentUid) return;
  ch.status = 'declined';
  ch.settledAt = new Date().toISOString();
  saveCloudPatch({ h2hMap: { [ch.id]: ch } });
  playTone('click');
  showToast('האתגר בוטל / נדחה', 'info');
  render();
}

function settleH2HForMatch(match, patch) {
  if (!match || match.status !== 'finished') return 0;
  const hs = Number(match.homeScore);
  const as = Number(match.awayScore);
  if (isNaN(hs) || isNaN(as)) return 0;
  const outcome = hs > as ? '1' : hs === as ? 'X' : '2';
  let count = 0;
  (state.h2hChallenges || []).forEach(ch => {
    if (ch.matchId !== match.id) return;
    if (ch.status === 'pending') {
      ch.status = 'declined';
      ch.settledAt = new Date().toISOString();
      if (patch) {
        if (!patch.h2hMap) patch.h2hMap = {};
        patch.h2hMap[ch.id] = ch;
      }
      count++;
      return;
    }
    if (ch.status !== 'accepted') return;
    const challenger = state.members.find(m => m.uid === ch.challengerUid);
    const opponent = state.members.find(m => m.uid === ch.opponentUid);
    const pot = ch.pot || (ch.stake * 2);
    const nowIso = new Date().toISOString();
    let winner = null;
    if (ch.challengerPick === outcome) winner = challenger;
    else if (ch.opponentPick === outcome) winner = opponent;

    if (winner) {
      winner.balance = (winner.balance || 0) + pot;
      winner.totalWon = (winner.totalWon || 0) + pot;
      winner.hits = (winner.hits || 0) + 1;
      ch.winnerUid = winner.uid;
      const led = {
        id: 'led_' + Date.now() + '_h2hw_' + ch.id,
        uid: winner.uid,
        type: 'h2h_win',
        amount: pot,
        note: `זכייה ב-H2H: ${match.home} ${hs}:${as} ${match.away}`,
        actor: 'מערכת',
        createdAt: nowIso
      };
      state.ledger.unshift(led);
      if (patch) {
        if (!patch.membersMap) patch.membersMap = {};
        if (!patch.ledgerMap) patch.ledgerMap = {};
        patch.membersMap[winner.uid] = winner;
        patch.ledgerMap[led.id] = led;
      }
    } else {
      ch.winnerUid = 'draw_refund';
      [challenger, opponent].filter(Boolean).forEach((p, idx) => {
        p.balance = (p.balance || 0) + ch.stake;
        const led = {
          id: 'led_' + Date.now() + '_h2hr' + idx + '_' + ch.id,
          uid: p.uid,
          type: 'h2h_refund',
          amount: ch.stake,
          note: `החזר H2H (תיקו בתוצאה): ${match.home} ${hs}:${as} ${match.away}`,
          actor: 'מערכת',
          createdAt: nowIso
        };
        state.ledger.unshift(led);
        if (patch) {
          if (!patch.membersMap) patch.membersMap = {};
          if (!patch.ledgerMap) patch.ledgerMap = {};
          patch.membersMap[p.uid] = p;
          patch.ledgerMap[led.id] = led;
        }
      });
    }
    ch.status = 'settled';
    ch.settledAt = nowIso;
    if (patch) {
      if (!patch.h2hMap) patch.h2hMap = {};
      patch.h2hMap[ch.id] = ch;
    }
    count++;
  });
  return count;
}

// Bailout Request ("קריאת שירות")
function openBailoutModal() {
  const member = getActiveMember();
  if (!member) return;
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div onclick="if(event.target===this) window.__closeModal()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-end sm:items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
      <div class="card-surface modal-panel rounded-2xl max-w-md w-full p-4 sm:p-5 overflow-y-auto scrollbar-thin shadow-xl">
        <div class="flex items-center justify-between gap-2 mb-3">
          <h3 class="text-base sm:text-lg font-bold text-ink">בקשת טעינת קופה</h3>
          <button type="button" onclick="window.__closeModal()" aria-label="סגור" class="modal-close-btn">&times;</button>
        </div>
        <p class="text-sm text-muted mb-3">הקופה שלך התרוקנה ל-0 ₪. שלח בקשה למנהל הליגה כדי שיטעין לך תקציב חדש.</p>
        <textarea id="bailout-msg" rows="3" placeholder="תן תירוץ טוב למנהל (למשל: מכבי חיפה הפילו אותי בדקה 90...)" class="w-full rounded-xl bg-cream border border-[#2F4553] p-3 text-sm text-ink focus:outline-none focus:border-[#00E701] mb-4"></textarea>
        <div class="flex gap-2">
          <button type="button" onclick="window.__submitBailout()" class="flex-1 min-h-[46px] rose-btn font-bold py-2.5 rounded-xl text-sm">שלח בקשה למנהל</button>
          <button type="button" onclick="window.__closeModal()" class="min-h-[46px] px-4 py-2.5 rounded-xl bg-sand text-ink font-bold text-sm">ביטול</button>
        </div>
      </div>
    </div>
  `;
  syncBodyScrollLock();
}

function submitBailout() {
  const member = getActiveMember();
  if (!member) return;
  const msg = (document.getElementById('bailout-msg')?.value || '').trim() || 'הקופה נגמרה, תן חילוץ אחי 🙏';
  const bailObj = {
    id: 'bail_' + Date.now(),
    uid: member.uid,
    message: msg,
    status: 'pending',
    approvedAmount: 0,
    createdAt: new Date().toISOString()
  };
  const chatObj = {
    id: 'msg_bail_' + Date.now(),
    uid: member.uid,
    text: `🆘 שלחתי קריאת שירות למנהל: "${msg}"`,
    replyTo: null,
    reactions: {},
    createdAt: new Date().toISOString()
  };
  state.bailoutRequests.unshift(bailObj);
  state.chatMessages.push(chatObj);
  if (state.chatMessages.length > 80) state.chatMessages = state.chatMessages.slice(-80);
  saveCloudPatch({
    bailoutsMap: { [bailObj.id]: bailObj },
    chatMap: { [chatObj.id]: chatObj }
  });
  closeBetModal();
  showToast('קריאת השירות נשלחה למנהל!', 'green');
  render();
}

// Admin Actions
function requireLiveAdmin() {
  if (!isAdminUser()) return false;
  if (firebaseReady && ui.currentUser && ui.currentUser.isLocal) {
    showToast('אתה במצב מקומי! התנתק והתחבר עם Google כדי שהשינוי יסתנכרן לחברים', 'red');
    return false;
  }
  return true;
}

function approveMember(uid) {
  if (!requireMoney()) return;
  const m = state.members.find(x => x.uid === uid);
  if (!m) return;
  const input = document.getElementById(`approve-amt-${uid}`);
  const amt = Math.max(0, Math.floor(Number(input?.value) || 0));
  m.status = 'approved';
  m.balance = amt;
  const patch = { membersMap: { [m.uid]: m } };
  if (amt > 0) {
    const ledObj = {
      id: 'led_' + Date.now(),
      uid: m.uid,
      type: 'admin_deposit',
      amount: amt,
      note: 'תקציב פתיחה באישור מנהל',
      actor: 'מנהל הליגה',
      createdAt: new Date().toISOString()
    };
    state.ledger.unshift(ledObj);
    patch.ledgerMap = { [ledObj.id]: ledObj };
  }
  saveCloudPatch(patch);
  showToast(`${m.name} אושר עם קופה של ${fmtMoney(amt)}`, 'green');
  render();
}

function rejectMember(uid) {
  if (!requireLiveAdmin()) return;
  state.members = state.members.filter(x => x.uid !== uid);
  const patch = {};
  if (fbStoreMod) patch.membersMap = { [uid]: fbStoreMod.deleteField() };
  saveCloudPatch(patch);
  showToast('הבקשה נדחתה', 'gold');
  render();
}

function askRemoveMember(uid) {
  if (!requireLiveAdmin()) return;
  ui.confirmRemoveUid = uid;
  render();
}

function cancelRemoveMember() {
  ui.confirmRemoveUid = null;
  render();
}

function confirmRemoveMember() {
  if (!requireLiveAdmin()) return;
  const uid = ui.confirmRemoveUid;
  if (!uid) return;
  const m = state.members.find(x => x.uid === uid);
  state.members = state.members.filter(x => x.uid !== uid);
  ui.confirmRemoveUid = null;
  const patch = {};
  if (fbStoreMod) patch.membersMap = { [uid]: fbStoreMod.deleteField() };
  saveCloudPatch(patch);
  showToast(`${m ? m.name : 'השחקן'} הוסר מהליגה`, 'gold');
  render();
}

function adjustMemberBalance(uid, delta, customNote = '') {
  if (!requireMoney()) return;
  const m = state.members.find(x => x.uid === uid);
  if (!m) return;
  m.balance = Math.max(0, (m.balance || 0) + delta);
  const ledObj = {
    id: 'led_' + Date.now(),
    uid: m.uid,
    type: delta >= 0 ? 'admin_deposit' : 'admin_deduct',
    amount: delta,
    note: customNote || (delta >= 0 ? 'הוספת כסף מהמנהל' : 'ניכוי כסף מהמנהל'),
    actor: 'מנהל הליגה',
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);
  saveCloudPatch({ membersMap: { [m.uid]: m }, ledgerMap: { [ledObj.id]: ledObj } });
  showToast(`יתרת ${m.name} עודכנה ל-${fmtMoney(m.balance)}`, 'green');
  render();
}

function setExactBalance(uid) {
  if (!requireMoney()) return;
  const input = document.getElementById(`exact-bal-${uid}`);
  const val = Math.max(0, Math.floor(Number(input?.value) || 0));
  const m = state.members.find(x => x.uid === uid);
  if (!m) return;
  const diff = val - (m.balance || 0);
  m.balance = val;
  const ledObj = {
    id: 'led_' + Date.now(),
    uid: m.uid,
    type: 'admin_set',
    amount: diff,
    note: `קביעת יתרה ידנית ל-${fmtMoney(val)}`,
    actor: 'מנהל הליגה',
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);
  saveCloudPatch({ membersMap: { [m.uid]: m }, ledgerMap: { [ledObj.id]: ledObj } });
  showToast(`יתרת ${m.name} נקבעה ל-${fmtMoney(val)}`, 'green');
  render();
}

function resolveBailout(bailId, approve) {
  if (!requireMoney()) return;
  const req = state.bailoutRequests.find(b => b.id === bailId);
  if (!req) return;
  const m = state.members.find(x => x.uid === req.uid);
  const patch = { bailoutsMap: { [req.id]: req } };
  if (approve) {
    const input = document.getElementById(`bail-amt-${bailId}`);
    const amt = Math.max(0, Math.floor(Number(input?.value) || 0));
    req.status = 'approved';
    req.approvedAmount = amt;
    if (m && amt > 0) {
      m.balance = (m.balance || 0) + amt;
      const ledObj = {
        id: 'led_' + Date.now(),
        uid: m.uid,
        type: 'bailout',
        amount: amt,
        note: 'אישור קריאת שירות מהמנהל',
        actor: 'מנהל הליגה',
        createdAt: new Date().toISOString()
      };
      state.ledger.unshift(ledObj);
      patch.membersMap = { [m.uid]: m };
      patch.ledgerMap = { [ledObj.id]: ledObj };
    }
    showToast(`אושרה קריאת שירות בסך ${fmtMoney(amt)}`, 'green');
  } else {
    req.status = 'rejected';
    showToast('קריאת השירות נדחתה', 'gold');
  }
  saveCloudPatch(patch);
  render();
}

function toggleMatchLock(matchId) {
  if (!requireLiveAdmin()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  match.manualLock = !match.manualLock;
  saveCloudPatch({ matchesMap: { [match.id]: match } });
  showToast(match.manualLock ? 'המשחק ננעל וההימורים נחשפו!' : 'הנעילה הידנית הוסרה', 'gold');
  render();
}

function updateLiveScore(matchId) {
  if (!requireLiveAdmin()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  if (isFutureUnstartedMatch(match)) {
    showToast('לא ניתן לסמן משחק עתידי כחי לפני שריקת הפתיחה.', 'rose');
    return;
  }
  const hs = Math.max(0, Math.floor(Number(document.getElementById(`hs-${matchId}`)?.value) || 0));
  const as = Math.max(0, Math.floor(Number(document.getElementById(`as-${matchId}`)?.value) || 0));
  const rawMin = Number(document.getElementById(`min-${matchId}`)?.value);
  const min = Math.min(120, Math.max(1, Math.floor(Number.isFinite(rawMin) && rawMin > 0 ? rawMin : getLiveMinute(match))));
  match.homeScore = hs;
  match.awayScore = as;
  match.minute = min;
  match.displayClock = `${min}′`;
  match.manualLiveUpdatedAt = Date.now();
  match.status = 'live';
  match.manualLock = true;
  saveCloudPatch({ matchesMap: { [match.id]: match } });
  showToast(`תוצאה חיה עודכנה (${hs}:${as}) — ערכי ה-Cash Out התעדכנו!`, 'gold');
  render();
}

function evaluateStandardBetWin(bet, hs, as) {
  if (bet.market === '1x2') {
    if (bet.pick === '1' && hs > as) return true;
    if (bet.pick === 'X' && hs === as) return true;
    if (bet.pick === '2' && as > hs) return true;
  } else if (bet.market === 'ou25') {
    if (bet.pick === 'over' && (hs + as) > 2.5) return true;
    if (bet.pick === 'under' && (hs + as) < 2.5) return true;
  } else if (bet.market === 'dc') {
    if (bet.pick === '1X' && hs >= as) return true;
    if (bet.pick === 'X2' && as >= hs) return true;
    if (bet.pick === '12' && hs !== as) return true;
  } else if (bet.market === 'handicap') {
    if (bet.pick === 'home_-1' && (hs - as) >= 2) return true;
    if (bet.pick === 'home_+1' && hs >= as) return true;
    if (bet.pick === 'away_-1' && (as - hs) >= 2) return true;
    if (bet.pick === 'away_+1' && as >= hs) return true;
  } else if (bet.market === 'btts') {
    if (bet.pick === 'yes' && hs > 0 && as > 0) return true;
    if (bet.pick === 'no' && (hs === 0 || as === 0)) return true;
  }
  return null;
}


const PARLAY_MARKETS = new Set(['1x2', 'ou25', 'dc', 'handicap', 'btts']);

function getParlayCombinedOdds() {
  if (!ui.parlayLegs.length) return 1;
  const prod = ui.parlayLegs.reduce((acc, l) => acc * (Number(l.odds) || 1), 1);
  return Number(prod.toFixed(2));
}

function addParlayLeg(matchId, market, pick) {
  const match = state.matches.find(m => m.id === matchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('לא ניתן להוסיף משחק שכבר התחיל לטופס משולב', 'red');
    return;
  }
  if (!PARLAY_MARKETS.has(market)) {
    showToast('בטופס משולב ניתן לשלב שווקי משחק (1X2, אובר/אנדר, BTTS, הזדמנות כפולה, עדיפות)', 'red');
    return;
  }
  const opts = getMarketOptions(match)[market] || [];
  const chosen = opts.find(o => o.pick === pick);
  if (!chosen) {
    showToast('בחר סימון לפני ההוספה למשולב', 'red');
    return;
  }
  const existingIdx = ui.parlayLegs.findIndex(l => l.matchId === matchId);
  if (existingIdx < 0 && ui.parlayLegs.length >= 10) {
    showToast('ניתן לשלב עד 10 משחקים בטופס קומבו אחד', 'red');
    return;
  }
  const leg = {
    matchId: match.id,
    matchLabel: `${match.home} - ${match.away}`,
    league: match.league || 'ipl',
    market,
    pick: chosen.pick,
    label: chosen.label,
    odds: chosen.odds
  };
  if (existingIdx >= 0) {
    ui.parlayLegs[existingIdx] = leg;
    showToast(`עודכן שלב במשולב: ${leg.matchLabel}`, 'green');
  } else {
    ui.parlayLegs.push(leg);
    showToast(`נוסף לטופס קומבו (${ui.parlayLegs.length} משחקים)`, 'green');
  }
  ui.parlayOpen = true;
  playTone('click');
  closeBetModal();
  render();
}

function quickAddCombo(matchId, pick) {
  const match = state.matches.find(m => m.id === matchId);
  if (!match || isMatchStarted(match) || match.status === 'finished') {
    showToast('המשחק כבר התחיל — לא ניתן להוסיף לקומבו', 'red');
    return;
  }
  const dyn = getDynamicOdds(match);
  const odds = pick === '1' ? dyn.home : pick === 'X' ? dyn.draw : dyn.away;
  const label = pick === '1' ? `${match.home} מנצחת (1)` : pick === 'X' ? 'תיקו (X)' : `${match.away} מנצחת (2)`;
  const existingIdx = ui.parlayLegs.findIndex(l => l.matchId === matchId);
  if (existingIdx >= 0 && ui.parlayLegs[existingIdx].market === '1x2' && ui.parlayLegs[existingIdx].pick === pick) {
    ui.parlayLegs.splice(existingIdx, 1);
    if (!ui.parlayLegs.length) ui.parlayOpen = false;
    playTone('click');
    render();
    return;
  }
  if (existingIdx < 0 && ui.parlayLegs.length >= 10) {
    showToast('מקסימום 10 משחקים בטופס קומבו', 'red');
    return;
  }
  const leg = {
    matchId,
    matchLabel: `${match.home} - ${match.away}`,
    market: '1x2',
    pick,
    label,
    odds: Number(odds.toFixed(2))
  };
  if (existingIdx >= 0) ui.parlayLegs[existingIdx] = leg;
  else ui.parlayLegs.push(leg);
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;
  if (!isMobileViewport) ui.parlayOpen = true;
  playTone('click');
  showToast(`נוסף לקומבו: ${label} (${ui.parlayLegs.length} משחקים)`, 'green');
  render();
}

function removeParlayLeg(matchId) {
  ui.parlayLegs = ui.parlayLegs.filter(l => l.matchId !== matchId);
  if (!ui.parlayLegs.length) ui.parlayOpen = false;
  render();
}

function clearParlay() {
  ui.parlayLegs = [];
  ui.parlayOpen = false;
  render();
}

function submitParlay() {
  const member = getActiveMember();
  if (!member) return;
  if (ui.parlayLegs.length < 2) {
    showToast('בחר לפחות 2 משחקים שונים לטופס משולב', 'red');
    return;
  }
  for (const leg of ui.parlayLegs) {
    const m = state.matches.find(x => x.id === leg.matchId);
    if (!m || isMatchStarted(m) || m.status === 'finished') {
      showToast(`המשחק ${leg.matchLabel} כבר התחיל — הסר אותו מהטופס`, 'red');
      return;
    }
  }
  const stake = Math.floor(Number(ui.parlayStake) || 0);
  if (stake <= 0) {
    showToast('סכום ההימור חייב להיות גדול מ-0', 'red');
    return;
  }
  if (stake > (member.balance || 0)) {
    showToast('אין מספיק כסף בקופה — בצע קריאת שירות למנהל', 'red');
    return;
  }

  const combinedOdds = getParlayCombinedOdds();
  member.balance = Math.max(0, Math.round((Number(member.balance) || 0) - stake));
  member.totalStaked = (member.totalStaked || 0) + stake;

  const parlayObj = {
    id: 'parlay_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    uid: member.uid,
    isParlay: true,
    matchId: ui.parlayLegs[0].matchId,
    round: ui.selectedRound,
    market: 'parlay',
    pick: 'parlay_' + ui.parlayLegs.length,
    label: `טופס משולב (${ui.parlayLegs.length} משחקים)`,
    odds: combinedOdds,
    stake,
    legs: ui.parlayLegs.map(l => ({ ...l, settled: false, won: null })),
    trashTalk: '',
    createdAt: new Date().toISOString(),
    reactions: {},
    settled: false,
    won: null,
    payout: 0
  };

  parlayObj.entryProb = computeParlayWinProb(parlayObj);
  state.bets.push(parlayObj);

  const ledObj = {
    id: 'led_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    uid: member.uid,
    type: 'bet',
    amount: -stake,
    note: `טופס משולב (${parlayObj.legs.length} משחקים • יחס ${combinedOdds.toFixed(2)})`,
    actor: member.name,
    createdAt: new Date().toISOString()
  };
  state.ledger.unshift(ledObj);

  saveCloudPatch({
    membersMap: { [member.uid]: member },
    betsMap: { [parlayObj.id]: parlayObj },
    ledgerMap: { [ledObj.id]: ledObj }
  });

  ui.parlayLegs = [];
  ui.parlayOpen = false;
  playTone('click');
  showToast(`טופס משולב נשלח על ${fmtMoney(stake)} ביחס ${combinedOdds.toFixed(2)}!`, 'green');
  sendPersonalNotification('🎯 טופס משולב נשלח!', `${parlayObj.legs.length} משחקים • סכום: ${fmtMoney(stake)} (יחס ${combinedOdds.toFixed(2)})`, 'parlay_' + parlayObj.id);
  render();
}

function evaluateLiveBetStatus(bet) {
  if (!bet || bet.settled) return null;
  if (bet.isParlay && Array.isArray(bet.legs)) {
    let anyLost = false;
    let allLeading = true;
    let hasLiveOrFinished = false;
    for (const leg of bet.legs) {
      const m = state.matches.find(x => x.id === leg.matchId);
      if (!m || (m.status !== 'live' && m.status !== 'finished')) {
        allLeading = false;
        continue;
      }
      hasLiveOrFinished = true;
      const hs = Number(m.homeScore ?? 0);
      const as = Number(m.awayScore ?? 0);
      const ok = Boolean(evaluateStandardBetWin({ market: leg.market, pick: leg.pick, matchId: leg.matchId }, hs, as));
      if (!ok) {
        if (m.status === 'finished') anyLost = true;
        allLeading = false;
      }
    }
    if (!hasLiveOrFinished) return { state: 'pending', projected: bet.stake };
    if (anyLost || !allLeading) return { state: 'losing', projected: 0 };
    return { state: 'winning', projected: Math.round(bet.stake * bet.odds) };
  }
  const m = state.matches.find(x => x.id === bet.matchId);
  if (!m || (m.status !== 'live' && m.status !== 'finished')) return { state: 'pending', projected: bet.stake };
  if (bet.market === 'scorer' || bet.market === 'score_assist') {
    const hit = bet.market === 'scorer'
      ? didPlayerScoreInMatch(m, bet.pick)
      : didPlayerScoreOrAssistInMatch(m, bet.pick);
    if (hit) return { state: 'winning', projected: Math.round(bet.stake * bet.odds), scorerHit: true };
    if (m.status === 'finished' && canAutoSettleScorerMatch(m)) return { state: 'losing', projected: 0 };
    return { state: 'pending', projected: bet.stake };
  }
  if (bet.market === 'shots') {
    const hit = didPlayerHitShotsInMatch(m, bet.pick);
    if (hit) return { state: 'winning', projected: Math.round(bet.stake * bet.odds), shotsHit: true };
    if (m.status === 'finished' && canAutoSettleShotsMatch(m)) return { state: 'losing', projected: 0 };
    return { state: 'pending', projected: bet.stake };
  }
  if (!PARLAY_MARKETS.has(bet.market)) return { state: 'pending', projected: bet.stake };
  const hs = Number(m.homeScore ?? 0);
  const as = Number(m.awayScore ?? 0);
  const ok = Boolean(evaluateStandardBetWin(bet, hs, as));
  return ok ? { state: 'winning', projected: Math.round(bet.stake * bet.odds) } : { state: 'losing', projected: 0 };
}

const AUTO_MARKETS = new Set(['1x2', 'ou25', 'dc', 'handicap', 'btts']);
function autoSettleFinishedMatches() {
  const SCORER_MARKETS = new Set(['scorer', 'score_assist']);
  const patch = { matchesMap: {}, betsMap: {}, membersMap: {}, ledgerMap: {} };
  let settledCount = 0;
  let myWinCount = 0;
  const activeMember = getActiveMember();

  state.matches.forEach(match => {
    if (match.status !== 'finished') return;
    if (match.homeScore === null || match.awayScore === null || match.homeScore === undefined || match.awayScore === undefined) return;
    const hs = Number(match.homeScore);
    const as = Number(match.awayScore);
    if (isNaN(hs) || isNaN(as)) return;

    settledCount += settleH2HForMatch(match, patch);
    const scorerVerified = canAutoSettleScorerMatch(match);
    const shotsVerified = canAutoSettleShotsMatch(match);
    const openBets = state.bets.filter(b => {
      if (b.matchId !== match.id || b.settled) return false;
      if (AUTO_MARKETS.has(b.market)) return true;
      if (SCORER_MARKETS.has(b.market)) {
        const hit = b.market === 'scorer'
          ? didPlayerScoreInMatch(match, b.pick)
          : didPlayerScoreOrAssistInMatch(match, b.pick);
        return hit || scorerVerified;
      }
      if (b.market === 'shots') {
        return didPlayerHitShotsInMatch(match, b.pick) || shotsVerified;
      }
      return false;
    });
    if (!openBets.length) return;

    match.manualLock = true;
    patch.matchesMap[match.id] = match;

    openBets.forEach(bet => {
      let won = false;
      if (bet.market === 'scorer') {
        won = didPlayerScoreInMatch(match, bet.pick);
      } else if (bet.market === 'score_assist') {
        won = didPlayerScoreOrAssistInMatch(match, bet.pick);
      } else if (bet.market === 'shots') {
        won = didPlayerHitShotsInMatch(match, bet.pick);
      } else {
        won = Boolean(evaluateStandardBetWin(bet, hs, as));
      }
      const member = state.members.find(m => m.uid === bet.uid);
      bet.settled = true;
      bet.settledAt = bet.settledAt || new Date().toISOString();
      bet.won = won;
      if (won) {
        const payout = Math.round(bet.stake * bet.odds);
        bet.payout = payout;
        if (member) {
          member.balance = (member.balance || 0) + payout;
          member.totalWon = (member.totalWon || 0) + payout;
          member.hits = (member.hits || 0) + 1;
          member.streak = (member.streak || 0) + 1;
          if (bet.odds >= 3.0) member.upsetHits = (member.upsetHits || 0) + 1;
          patch.membersMap[member.uid] = member;
          const ledObj = {
            id: 'led_' + Date.now() + '_' + bet.id,
            uid: member.uid,
            type: 'payout',
            amount: payout,
            note: `זכייה אוטומטית: ${match.home} ${hs}:${as} ${match.away}${SCORER_MARKETS.has(bet.market) ? ' (' + bet.pick + ')' : ''}`,
            actor: 'מערכת',
            createdAt: new Date().toISOString()
          };
          state.ledger.unshift(ledObj);
          patch.ledgerMap[ledObj.id] = ledObj;
          if (activeMember && member.uid === activeMember.uid && !hasWinBeenNotified(bet.id)) {
            myWinCount++;
            markWinNotified(bet.id);
            sendPersonalNotification('🏆 זכית בסכום הסופי!', `${match.home} - ${match.away} הסתיים — זכית ב-${fmtMoney(payout)}!`, 'win_' + bet.id);
          }
        }
      } else {
        bet.payout = 0;
        if (member) {
          member.misses = (member.misses || 0) + 1;
          member.streak = 0;
          patch.membersMap[member.uid] = member;
        }
      }
      patch.betsMap[bet.id] = bet;
      settledCount++;
    });
  });


  // Settle Parlay bets
  const openParlays = state.bets.filter(b => b.isParlay && !b.settled && Array.isArray(b.legs));
  openParlays.forEach(bet => {
    let legUpdated = false;
    bet.legs.forEach(leg => {
      if (leg.settled) return;
      const m = state.matches.find(x => x.id === leg.matchId);
      if (!m || m.status !== 'finished') return;
      if (m.homeScore === null || m.awayScore === null || m.homeScore === undefined || m.awayScore === undefined) return;
      const hs = Number(m.homeScore);
      const as = Number(m.awayScore);
      if (isNaN(hs) || isNaN(as)) return;
      if (!AUTO_MARKETS.has(leg.market)) return;
      leg.settled = true;
      leg.won = Boolean(evaluateStandardBetWin({ market: leg.market, pick: leg.pick, matchId: leg.matchId }, hs, as));
      legUpdated = true;
    });

    const anyLost = bet.legs.some(l => l.settled && l.won === false);
    const allWon = bet.legs.length > 0 && bet.legs.every(l => l.settled && l.won === true);
    if (anyLost || allWon) {
      const won = allWon && !anyLost;
      const member = state.members.find(m => m.uid === bet.uid);
      bet.settled = true;
      bet.settledAt = bet.settledAt || new Date().toISOString();
      bet.won = won;
      if (won) {
        const payout = Math.round(bet.stake * bet.odds);
        bet.payout = payout;
        if (member) {
          member.balance = (member.balance || 0) + payout;
          member.totalWon = (member.totalWon || 0) + payout;
          member.hits = (member.hits || 0) + 1;
          member.streak = (member.streak || 0) + 1;
          if (bet.odds >= 3.0) member.upsetHits = (member.upsetHits || 0) + 1;
          patch.membersMap[member.uid] = member;
          const ledObj = {
            id: 'led_' + Date.now() + '_' + bet.id,
            uid: member.uid,
            type: 'payout',
            amount: payout,
            note: `זכייה במשולב (${bet.legs.length} משחקים • יחס ${bet.odds})`,
            actor: 'מערכת',
            createdAt: new Date().toISOString()
          };
          state.ledger.unshift(ledObj);
          patch.ledgerMap[ledObj.id] = ledObj;
        }
        if (activeMember && member && member.uid === activeMember.uid) myWinCount++;
      } else {
        bet.payout = 0;
        if (member) {
          member.streak = 0;
          patch.membersMap[member.uid] = member;
        }
      }
      patch.betsMap[bet.id] = bet;
      settledCount++;
    } else if (legUpdated) {
      patch.betsMap[bet.id] = bet;
    }
  });

  if (settledCount > 0) {
    saveCloudPatch(patch);
    if (myWinCount > 0) {
      playTone('win');
      if (typeof confetti === 'function') {
        try { confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } }); } catch (e) {}
      }
      showToast(`🎉 נסגרו אוטומטית ${settledCount} הימורים — זכית ב-${myWinCount} מהם!`, 'green');
    }
  }
}


function updateMatchInjuries(matchId) {
  if (!isAdminUser()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  const hLvl = Number((document.getElementById('inj-h-' + matchId) || {}).value || 0);
  const aLvl = Number((document.getElementById('inj-a-' + matchId) || {}).value || 0);
  const note = ((document.getElementById('inj-note-' + matchId) || {}).value || '').trim();
  match.manualInjuryOverride = (hLvl > 0 || aLvl > 0 || Boolean(note));
  match.injuryImpact = {
    homeLevel: hLvl,
    awayLevel: aLvl,
    homeNote: hLvl > 0 ? note : '',
    awayNote: aLvl > 0 ? note : '',
    source: match.manualInjuryOverride ? 'manual' : 'espn_auto'
  };
  const dyn = getDynamicOdds(match);
  saveCloudPatch({ matchesMap: { [match.id]: match } });
  playTone('click');
  showToast(`🏥 היחסים עודכנו (${match.home}: ${dyn.home} | X: ${dyn.draw} | ${match.away}: ${dyn.away})`, 'green');
  render();
}

function settleMatchResult(matchId) {
  if (!isAdminUser()) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return;
  const hs = Math.max(0, Math.floor(Number(document.getElementById(`hs-${matchId}`)?.value) || 0));
  const as = Math.max(0, Math.floor(Number(document.getElementById(`as-${matchId}`)?.value) || 0));
  match.homeScore = hs;
  match.awayScore = as;
  match.status = 'finished';
  match.manualLock = true;

  let anyHit = false;
  state.bets.filter(b => b.matchId === matchId && !b.settled).forEach(bet => {
    const member = state.members.find(m => m.uid === bet.uid);
    let won = false;
    if (bet.market === '1x2') {
      if (bet.pick === '1' && hs > as) won = true;
      if (bet.pick === 'X' && hs === as) won = true;
      if (bet.pick === '2' && as > hs) won = true;
    } else if (bet.market === 'ou25') {
      if (bet.pick === 'over' && (hs + as) > 2.5) won = true;
      if (bet.pick === 'under' && (hs + as) < 2.5) won = true;
    } else if (bet.market === 'dc') {
      if (bet.pick === '1X' && hs >= as) won = true;
      if (bet.pick === 'X2' && as >= hs) won = true;
      if (bet.pick === '12' && hs !== as) won = true;
    } else if (bet.market === 'handicap') {
      if (bet.pick === 'home_-1' && (hs - as) >= 2) won = true;
      if (bet.pick === 'home_+1' && hs >= as) won = true;
      if (bet.pick === 'away_-1' && (as - hs) >= 2) won = true;
      if (bet.pick === 'away_+1' && as >= hs) won = true;
    } else if (bet.market === 'btts') {
      if (bet.pick === 'yes' && hs > 0 && as > 0) won = true;
      if (bet.pick === 'no' && (hs === 0 || as === 0)) won = true;
    }
    bet.settled = true;
    bet.settledAt = new Date().toISOString();
    bet.won = won;
    if (won) {
      anyHit = true;
      const payout = Math.round(bet.stake * bet.odds);
      bet.payout = payout;
      if (member) {
        member.balance = (member.balance || 0) + payout;
        member.totalWon = (member.totalWon || 0) + payout;
        member.hits = (member.hits || 0) + 1;
        member.streak = (member.streak || 0) + 1;
        if (bet.odds >= 3.0) member.upsetHits = (member.upsetHits || 0) + 1;
        state.ledger.unshift({
          id: 'led_' + Date.now() + '_' + bet.id,
          uid: member.uid,
          type: 'payout',
          amount: payout,
          note: `זכייה: ${match.home} ${hs}:${as} ${match.away}`,
          actor: 'מערכת',
          createdAt: new Date().toISOString()
        });
      }
    } else {
      bet.payout = 0;
      if (member) {
        member.misses = (member.misses || 0) + 1;
        member.streak = 0;
      }
    }
  });

  // Also settle Combo (Parlay) legs for this match
  state.bets.filter(b => b.isParlay && !b.settled && Array.isArray(b.legs)).forEach(pBet => {
    let updatedLeg = false;
    pBet.legs.forEach(leg => {
      if (leg.matchId !== matchId || leg.settled) return;
      let legWon = false;
      if (leg.market === '1x2') {
        if (leg.pick === '1' && hs > as) legWon = true;
        if (leg.pick === 'X' && hs === as) legWon = true;
        if (leg.pick === '2' && as > hs) legWon = true;
      } else if (leg.market === 'ou25') {
        if (leg.pick === 'over' && (hs + as) > 2.5) legWon = true;
        if (leg.pick === 'under' && (hs + as) < 2.5) legWon = true;
      } else if (leg.market === 'dc') {
        if (leg.pick === '1X' && hs >= as) legWon = true;
        if (leg.pick === 'X2' && as >= hs) legWon = true;
        if (leg.pick === '12' && hs !== as) legWon = true;
      } else if (leg.market === 'handicap') {
        if (leg.pick === 'home_-1' && (hs - as) >= 2) legWon = true;
        if (leg.pick === 'home_+1' && hs >= as) legWon = true;
        if (leg.pick === 'away_-1' && (as - hs) >= 2) legWon = true;
        if (leg.pick === 'away_+1' && as >= hs) legWon = true;
      } else if (leg.market === 'btts') {
        if (leg.pick === 'yes' && hs > 0 && as > 0) legWon = true;
        if (leg.pick === 'no' && (hs === 0 || as === 0)) legWon = true;
      }
      leg.settled = true;
      leg.won = legWon;
      updatedLeg = true;
    });
    if (!updatedLeg) return;
    const anyLost = pBet.legs.some(l => l.settled && l.won === false);
    const allWon = pBet.legs.length > 0 && pBet.legs.every(l => l.settled && l.won === true);
    if (anyLost || allWon) {
      pBet.settled = true;
      pBet.settledAt = new Date().toISOString();
      pBet.won = allWon;
      const member = state.members.find(m => m.uid === pBet.uid);
      if (allWon) {
        anyHit = true;
        const payout = Math.round(pBet.stake * pBet.odds);
        pBet.payout = payout;
        if (member) {
          member.balance = (member.balance || 0) + payout;
          member.totalWon = (member.totalWon || 0) + payout;
          member.hits = (member.hits || 0) + 1;
          member.streak = (member.streak || 0) + 1;
          state.ledger.unshift({
            id: 'led_' + Date.now() + '_' + pBet.id,
            uid: member.uid,
            type: 'payout',
            amount: payout,
            note: `זכייה בקומבו (${pBet.legs.length} משחקים • יחס ${Number(pBet.odds).toFixed(2)})`,
            actor: 'מערכת',
            createdAt: new Date().toISOString()
          });
        }
      } else {
        pBet.payout = 0;
        if (member) {
          member.misses = (member.misses || 0) + 1;
          member.streak = 0;
        }
      }
    }
  });

  if (anyHit) {
    playTone('win');
    if (typeof confetti === 'function') {
      try { confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } }); } catch (e) {}
    }
  }
  const patch = { matchesMap: { [match.id]: match }, betsMap: {}, membersMap: {}, ledgerMap: {}, h2hMap: {} };
  settleH2HForMatch(match, patch);
  state.bets.filter(b => b.matchId === matchId || (b.isParlay && Array.isArray(b.legs) && b.legs.some(l => l.matchId === matchId))).forEach(b => { patch.betsMap[b.id] = b; });
  state.members.forEach(m => { patch.membersMap[m.uid] = m; });
  state.ledger.slice(0, 25).forEach(l => { patch.ledgerMap[l.id] = l; });
  saveCloudPatch(patch);
  showToast(`תוצאה עודכנה (${hs}:${as}) והזכיות חולקו!`, 'green');
  render();
}

// Chat & Social Actions
function sendChatMessage(customText = null) {
  const member = getActiveMember();
  if (!member || member.status !== 'approved') return;
  const input = document.getElementById('chat-input');
  const text = (customText !== null ? customText : (input?.value || '')).trim();
  if (!text) return;
  const chatObj = {
    id: 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    uid: member.uid,
    text,
    replyTo: ui.replyToMsgId,
    reactions: {},
    createdAt: new Date().toISOString()
  };
  state.chatMessages.push(chatObj);
  if (state.chatMessages.length > 80) state.chatMessages = state.chatMessages.slice(-80);
  ui.replyToMsgId = null;
  if (input) input.value = '';
  saveCloudPatch({ chatMap: { [chatObj.id]: chatObj } });
  // Instant background Web Push to league members (works even when their phones & app are closed!)
  try {
    const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';
    if (workerUrl) {
      const mentionedUids = (state.members || [])
        .filter(m => m && m.uid && m.uid !== member.uid && typeof isChatMessageMentioningMe === 'function' && isChatMessageMentioningMe(chatObj, m))
        .map(m => m.uid);
      fetch(`${workerUrl}/api/push/notify-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leagueId: LEAGUE_ID,
          senderUid: member.uid,
          senderName: member.name || 'חבר ליגה',
          text: chatObj.text,
          mentionedUids,
          msgId: chatObj.id
        })
      }).catch(() => {});
    }
  } catch (e) {}
  playTone('click');
  render();
}

function toggleReaction(targetType, targetId, emoji) {
  const member = getActiveMember();
  if (!member) return;
  const list = targetType === 'chat' ? state.chatMessages : state.bets;
  const item = list.find(x => x.id === targetId);
  if (!item) return;
  if (!item.reactions) item.reactions = {};
  if (!Array.isArray(item.reactions[emoji])) item.reactions[emoji] = [];
  const arr = item.reactions[emoji];
  const idx = arr.indexOf(member.uid);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(member.uid);
  const patch = targetType === 'chat' ? { chatMap: { [item.id]: item } } : { betsMap: { [item.id]: item } };
  saveCloudPatch(patch);
  render();
}

function shareStandingsWhatsApp() {
  const sorted = [...state.members].filter(m => m.status === 'approved').sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const lines = sorted.map((m, i) => `${i + 1}. ${m.name} — ${fmtMoney(m.balance)}`);
  const text = `🏆 טבלת RiskScore ליגת העל (מחזור ${ui.selectedRound}):\n` + lines.join('\n');
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}

function copyTextFallback(text, msg = 'הועתק ללוח!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(msg, 'green')).catch(() => {
      fallbackCopy(text, msg);
    });
  } else {
    fallbackCopy(text, msg);
  }
}

function fallbackCopy(text, msg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px;';
  document.body.appendChild(ta);
  ta.focus({ preventScroll: true });
  ta.select();
  try { ta.setSelectionRange(0, text.length); } catch (e) {}
  try { document.execCommand('copy'); showToast(msg, 'green'); } catch (e) {}
  ta.remove();
}

// Keyboard accessibility for PC & Mac: Escape closes open modals or navigation drawer
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot && modalRoot.children && modalRoot.children.length > 0) {
    closeBetModal();
    return;
  }
  if (ui && ui.inboxOpen && typeof window.__closeInbox === 'function') {
    window.__closeInbox();
    return;
  }
  if (ui && ui.leagueModalOpen && typeof window.__closeLeagueModal === 'function') {
    window.__closeLeagueModal();
    return;
  }
  if (ui && ui.sidebarOpen && typeof window.__closeSidebar === 'function') {
    window.__closeSidebar();
    return;
  }
  if (ui && ui.confirmRemoveUid && typeof window.__cancelRemoveMember === 'function') {
    window.__cancelRemoveMember();
  }
});

function downloadStandaloneHtml() {
  const html = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'index.html';
  a.click();
  URL.revokeObjectURL(url);
  showToast('קובץ index.html הורד — גרור אותו ל-Netlify Drop!', 'green');
}
