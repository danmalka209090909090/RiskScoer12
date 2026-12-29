// Views
function isMatchFinishedOrEnded(m) {
  if (!m) return true;
  if (m.status === 'finished') return true;
  if (typeof isMatchEndedPendingResult === 'function' && isMatchEndedPendingResult(m)) return true;
  return false;
}

function renderAuthScreen() {
  const feat = state.matches.find(m => m.featured && m.round === 15) || state.matches[0];
  return `
    <div class="min-h-screen min-h-[100dvh] bg-cream flex flex-col justify-between">
      <div class="max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-[max(1rem,var(--safe-top))] flex items-center justify-between gap-2.5">
        <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
          ${renderBrandLogo('w-9 h-9 sm:w-10 sm:h-10 shrink-0')}
          <span class="font-display font-extrabold text-lg sm:text-xl tracking-tight text-ink whitespace-nowrap">RISK<span class="text-[#00E701]">SCORE</span></span>
        </div>
        <button type="button" onclick="window.__openLeagueModal()" class="touch-target min-w-0 max-w-[58%] sm:max-w-none text-xs font-semibold text-[#E4E4E7] bg-[#1B2330] border border-[#10B981]/40 px-3 py-2 rounded-full hover:border-[#00E701]/70 transition inline-flex items-center gap-1.5">
          <span class="truncate">ליגה: ${esc(state.leagueName || LEAGUE_ID)}</span>
          <span class="hidden sm:inline text-[#00E701] shrink-0">• החלף / צור</span>
          <span class="sm:hidden text-[#00E701] shrink-0">▾</span>
        </button>
      </div>

      <div class="max-w-6xl w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
        <div class="lg:col-span-7 space-y-4 sm:space-y-6">
          <div>
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B2330] border border-[#10B981]/25 text-[#E4E4E7] text-[11px] sm:text-xs font-semibold mb-3 sm:mb-4">
              <span class="w-2 h-2 rounded-full bg-[#00E701] shrink-0"></span>
              <span>זירת הניחושים פתוחה עכשיו • עונת 2026/27</span>
            </div>
            <h1 class="font-display text-3xl sm:text-5xl lg:text-6xl font-black text-ink leading-[1.08] tracking-tight">
              תחזית. <span class="sm:block">תחרות.</span> <span class="text-[#00E701]">ניצחון.</span>
            </h1>
            <p class="text-xs sm:text-base text-muted max-w-md mt-2.5 sm:mt-4 leading-relaxed">
              ליגת החיזוי הפרטית שלכם. הימורים על קופה וירטואלית, זכיות אוטומטיות בסיום, וחשיפת סימונים רק בשריקת הפתיחה של כל משחק.
            </p>
          </div>

          <div class="grid grid-cols-3 gap-2 sm:gap-4 pt-1 text-[11px] sm:text-xs">
            <div class="rounded-xl bg-[#1A2C38]/70 border border-[#2F4553]/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div class="text-muted font-semibold">חשיפת סימונים</div>
              <div class="text-ink font-bold text-xs sm:text-sm mt-0.5 leading-snug">בשריקת הפתיחה</div>
            </div>
            <div class="rounded-xl bg-[#1A2C38]/70 border border-[#2F4553]/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div class="text-muted font-semibold">חישוב זכיות</div>
              <div class="text-ink font-bold text-xs sm:text-sm mt-0.5 leading-snug">אוטומטי לקופה</div>
            </div>
            <div class="rounded-xl bg-[#1A2C38]/70 border border-[#2F4553]/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div class="text-muted font-semibold">ליגות פעילות</div>
              <div class="text-ink font-bold text-xs sm:text-sm mt-0.5 leading-snug">10 מפעלים • אירופה וישראל</div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-5">
          <div class="card-surface rounded-2xl p-4 sm:p-7 shadow-md">
            <div class="mb-4"><button type="button" onclick="openExplainer()" class="w-full min-h-[46px] rounded-xl border border-[#00E701]/50 bg-[#00E701]/10 text-sm font-black text-ink">▶️ איך זה עובד? צפו בסרטון</button></div>
            <div class="mb-4 sm:mb-5">
              <h2 class="text-lg sm:text-xl font-bold text-ink">כניסה לליגה</h2>
              <p class="text-xs text-muted font-medium mt-0.5">התחבר עם האימייל שלך או חשבון Google</p>
            </div>

            ${(() => {
              try {
                const raw = localStorage.getItem(APPROVED_USER_KEY);
                if (!raw) return '';
                const rem = JSON.parse(raw);
                if (!rem || !rem.email) return '';
                return `
                  <div class="mb-4 p-3 rounded-xl bg-[#1B2330]/80 border border-[#10B981]/40">
                    <div class="text-[11px] font-bold text-[#E4E4E7] mb-1.5">משתמש מאושר שמור במכשיר</div>
                    <button type="button" onclick="window.__quickResumeLogin()" class="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-gradient-to-l from-[#10B981] to-[#059669] text-[#0D1117] font-semibold text-xs shadow-sm hover:opacity-95 transition flex items-center justify-between gap-2">
                      <span class="truncate">המשך בתור ${esc(rem.displayName || rem.email)}</span>
                      <span class="text-[10px] font-bold opacity-80 truncate" dir="ltr">${esc(rem.email)}</span>
                    </button>
                  </div>
                `;
              } catch (e) { return ''; }
            })()}

            <div class="flex rounded-xl bg-cream p-1 mb-4 sm:mb-5 border border-[#2F4553] text-xs font-bold gap-1">
              <button type="button" onclick="window.__setAuthMode('login')" class="flex-1 min-h-[40px] py-2 rounded-lg transition ${ui.authMode === 'login' ? 'rose-btn' : 'text-muted hover:text-ink'}">התחברות</button>
              <button type="button" onclick="window.__setAuthMode('register')" class="flex-1 min-h-[40px] py-2 rounded-lg transition ${ui.authMode === 'register' ? 'rose-btn' : 'text-muted hover:text-ink'}">הרשמה</button>
              <button type="button" onclick="window.__setAuthMode('magic')" class="flex-1 min-h-[40px] py-2 rounded-lg transition ${ui.authMode === 'magic' ? 'rose-btn' : 'text-muted hover:text-ink'}">קישור למייל</button>
            </div>

            <form onsubmit="window.__handleEmailAuth(event)" class="space-y-3 sm:space-y-3.5">
              ${ui.authMode === 'register' ? `
                <div>
                  <label class="block text-xs font-bold text-muted mb-1">שם תצוגה בליגה</label>
                  <input id="auth-name" type="text" autocomplete="name" placeholder="למשל: דן / רוני / איתי" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3.5 py-2.5 text-sm text-ink font-semibold focus:outline-none focus:border-[#00E701]" />
                </div>
              ` : ''}
              <div>
                <label class="block text-xs font-bold text-muted mb-1">אימייל</label>
                <input id="auth-email" type="email" autocomplete="email" inputmode="email" required value="${esc((() => { try { return localStorage.getItem(SAVED_EMAIL_KEY) || ''; } catch (e) { return ''; } })())}" placeholder="name@gmail.com" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3.5 py-2.5 text-sm text-ink font-semibold focus:outline-none focus:border-[#00E701]" dir="ltr" />
              </div>
              ${ui.authMode !== 'magic' ? `
                <div>
                  <label class="block text-xs font-bold text-muted mb-1">סיסמה</label>
                  <input id="auth-pass" type="password" autocomplete="current-password" required placeholder="••••••••" class="w-full min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3.5 py-2.5 text-sm text-ink font-semibold focus:outline-none focus:border-[#00E701]" dir="ltr" />
                </div>
              ` : ''}
              <button type="submit" class="w-full min-h-[46px] rose-btn font-bold py-3 rounded-xl text-sm shadow-sm">
                ${ui.authMode === 'magic' ? 'שלח קישור התחברות למייל' : ui.authMode === 'register' ? 'הרשמה ושליחת אימות' : 'התחבר'}
              </button>
            </form>

            <div class="my-3.5 sm:my-4 flex items-center gap-3 text-xs text-muted font-semibold">
              <div class="flex-1 h-px bg-[#2F4553]"></div><span>או</span><div class="flex-1 h-px bg-[#2F4553]"></div>
            </div>

            <button type="button" onclick="window.__handleGoogleLogin()" class="w-full min-h-[46px] py-2.5 rounded-xl bg-[#10B981] text-[#0D1117] font-bold text-sm flex items-center justify-center gap-2.5 hover:bg-[#059669] transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.7 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.6c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.2 14.2c-.2-.7-.4-1.5-.4-2.2s.1-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l4 3.1c.9-2.9 3.6-5 6.8-5z"/></svg>
              <span>המשך עם Google</span>
            </button>

            ${!firebaseReady ? `
              <div class="mt-4 pt-3 border-t border-[#2F4553] flex items-center justify-between gap-2 text-xs text-muted">
                <button type="button" onclick="window.__localLogin(true)" class="py-1.5 hover:text-[#E4E4E7] transition font-semibold">תצוגה מקומית (מנהל)</button>
                <button type="button" onclick="window.__localLogin(false)" class="py-1.5 hover:text-ink transition font-semibold">תצוגה מקומית (שחקן)</button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <div class="max-w-6xl w-full mx-auto px-3.5 sm:px-6 pb-[max(1rem,var(--safe-bottom))] pt-2 text-[11px] text-muted flex items-center justify-between gap-2">
        <span>RISKSCORE • ליגת החברים</span>
        <span>משחק וירטואלי בלבד</span>
      </div>
    </div>
  `;
}

function renderPendingScreen(member) {
  return `
    <div class="min-h-screen flex items-center justify-center p-4 bg-cream">
      <div class="card-surface rounded-2xl max-w-md w-full p-7 text-center shadow-md">
        <div class="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#1B2330] border border-[#10B981]/30 flex items-center justify-center text-[#E4E4E7] font-semibold text-xl">RS</div>
        <h2 class="text-xl font-semibold text-ink mb-2">ממתין לאישור מנהל הליגה</h2>
        <p class="text-sm text-muted mb-4">האימייל שלך (<span class="text-[#E4E4E7] font-bold" dir="ltr">${esc(member.email)}</span>) נרשם בהצלחה. ברגע שמנהל הליגה יאשר אותך ויקצה לך תקציב, המסך ייפתח אוטומטית.</p>
        <div class="bg-cream border border-[#242E3D] rounded-xl p-3 text-xs text-muted font-bold mb-5">
          סטטוס נוכחי: <span class="text-[#E4E4E7]">ממתין לאישור</span> • תקציב: <span class="tabular-nums text-ink">0 ₪</span>
        </div>
        <button onclick="window.__openLeagueModal()" class="rose-btn px-5 py-2.5 rounded-xl text-xs font-bold">ליגות / פתיחת ליגה</button>
        <button onclick="window.__logout()" class="px-5 py-2.5 rounded-xl bg-sand text-ink text-xs font-bold hover:bg-[#242E3D]">התנתק / החלף אימייל</button>
      </div>
    </div>
  `;
}

// Personal Mobile / Browser Notifications (only for the logged-in user)
ui.notificationsOn = (() => {
  try {
    if (typeof Notification === 'undefined') return false;
    const saved = localStorage.getItem('rs_notify_on');
    if (saved === '0') return false;
    return Notification.permission === 'granted';
  } catch (e) { return false; }
})();
ui.notifiedWinIds = typeof getNotifiedWinSet === 'function' ? getNotifiedWinSet() : new Set();
ui.chatMuteMode = (() => {
  try {
    const m = localStorage.getItem('rs_chat_mute_mode');
    return (m === 'mentions' || m === 'none') ? m : 'all';
  } catch (e) { return 'all'; }
})();

function isChatMessageMentioningMe(msg, myMember) {
  if (!msg || !myMember) return false;
  if (msg.replyTo) {
    const quoted = (state.chatMessages || []).find(x => x.id === msg.replyTo);
    if (quoted && quoted.uid === myMember.uid) return true;
  }
  const txt = String(msg.text || '').toLowerCase();
  const fullName = String(myMember.name || '').trim().toLowerCase();
  const firstWord = fullName.split(/[\s(]+/)[0];
  if (fullName && txt.includes('@' + fullName)) return true;
  if (firstWord && firstWord.length >= 2 && txt.includes('@' + firstWord)) return true;
  return false;
}

function cycleChatMuteMode() {
  const order = ['all', 'mentions', 'none'];
  const next = order[(order.indexOf(ui.chatMuteMode) + 1) % order.length];
  ui.chatMuteMode = next;
  try { localStorage.setItem('rs_chat_mute_mode', next); } catch (e) {}
  const msg = next === 'all'
    ? 'התראות צ׳אט: קופצות על כל הודעה 🔔'
    : next === 'mentions'
      ? 'הצ׳אט הושתק — תקבל התראה רק כשמתייגים אותך (@) 📣'
      : 'הצ׳אט הושתק לגמרי 🔇';
  showToast(msg, 'gold');
  if (typeof syncOpenBetsToPushWorker === 'function') syncOpenBetsToPushWorker(true);
  render();
}

function insertChatMention(name) {
  const inp = document.getElementById('chat-input');
  if (!inp) return;
  const clean = String(name || '').split(/[\s(]+/)[0] || name;
  const prefix = inp.value && !inp.value.endsWith(' ') ? ' ' : '';
  inp.value = `${inp.value || ''}${prefix}@${clean} `;
  inp.focus();
}

function getNotificationEnv() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInApp = /FBAN|FBAV|Instagram|WhatsApp|Telegram|Line|Snapchat/i.test(ua);
  const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (typeof navigator !== 'undefined' && navigator.standalone === true);
  const supported = typeof Notification !== 'undefined';
  return { isIOS, isInApp, isStandalone, supported };
}

async function registerAppServiceWorker() {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
    const reg = await navigator.serviceWorker.register('./sw.js');
    if (reg && 'periodicSync' in reg) {
      try {
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
        if (status && status.state === 'granted') {
          await reg.periodicSync.register('rs-live-sync', { minInterval: 15 * 60 * 1000 });
        }
      } catch (e) {}
    }
    return reg;
  } catch (e) {
    return null;
  }
}

function testAllNotifications() {
  if (!ui.notificationsOn) {
    togglePersonalNotifications();
    return;
  }
  sendPersonalNotification(
    '🔔 בדיקת התראות RiskScore',
    'ההתראות פועלות! הודעות למסך הנעול יגיעו גם כשהאפליקציה סגורה, וברגע שנכנסים הכל מחכה בתיבת ההודעות.',
    'rs_test_' + Date.now(),
    { category: 'system', targetTab: 'dashboard', forceNative: true }
  );
  if (typeof showToast === 'function') {
    showToast('נשלחה התראת בדיקה לתיבת ההודעות ולמסך! 🔔', 'green');
  }
}

function sendPersonalNotification(title, body, tag, meta = null) {
  let sentNative = false;
  const nTag = tag || ('rs_' + Date.now());
  const optsMeta = (meta && typeof meta === 'object') ? meta : {};

  // Always store inside this user's dynamic Inbox button (+1, +2...) instead of spamming screen toasts
  try {
    if (typeof addInboxNotification === 'function' && ui.currentUser) {
      addInboxNotification({
        title,
        body,
        tag: nTag,
        category: optsMeta.category,
        targetTab: optsMeta.targetTab,
        createdAt: optsMeta.createdAt
      });
    }
  } catch (e) {}

  // Send native OS / lock-screen notification when backgrounded or explicitly tested
  const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const shouldFireNative = isHidden || Boolean(optsMeta.forceNative);
  try {
    if (shouldFireNative && ui.notificationsOn && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const opts = {
        body,
        tag: nTag,
        icon: './icon-192.png',
        badge: './icon-192.png',
        dir: 'rtl',
        lang: 'he',
        vibrate: [150, 80, 150],
        data: { url: './?openInbox=1', tag: nTag }
      };
      if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(reg => {
          if (reg && typeof reg.showNotification === 'function') {
            reg.showNotification(title, opts).catch(() => {});
          }
        }).catch(() => {});
        sentNative = true;
      } else {
        new Notification(title, opts);
        sentNative = true;
      }
    }
  } catch (e) {}
  return sentNative;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function buildCompactOpenBetsForPush() {
  const member = typeof getActiveMember === 'function' ? getActiveMember() : null;
  if (!member) return [];
  const out = [];
  (state.bets || []).forEach(b => {
    if (!b || b.uid !== member.uid || b.settled) return;
    if (b.isParlay && Array.isArray(b.legs)) {
      b.legs.forEach((leg, idx) => {
        if (!leg || leg.settled) return;
        const m = (state.matches || []).find(x => x.id === leg.matchId);
        if (!m) return;
        out.push({
          id: `${b.id}_leg_${idx}`,
          matchId: m.id,
          game365Id: m.game365Id || (String(m.espnEventId || '').startsWith('365_') ? String(m.espnEventId).slice(4) : ''),
          home: m.home,
          away: m.away,
          market: leg.market,
          pick: leg.pick,
          label: `${leg.label} (קומבו)`,
          stake: b.stake,
          odds: b.odds
        });
      });
      return;
    }
    const m = (state.matches || []).find(x => x.id === b.matchId);
    if (!m) return;
    out.push({
      id: b.id,
      matchId: m.id,
      game365Id: m.game365Id || (String(m.espnEventId || '').startsWith('365_') ? String(m.espnEventId).slice(4) : ''),
      home: m.home,
      away: m.away,
      market: b.market,
      pick: b.pick,
      label: b.label,
      stake: b.stake,
      odds: b.odds
    });
  });
  return out.slice(0, 60);
}

let pushSyncTimer = null;
let lastPushBetsSig = '';
function syncOpenBetsToPushWorker(forceSync = false) {
  if (!ui.notificationsOn || !ui.currentUser) return;
  const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';
  if (!workerUrl) return;
  const bets = buildCompactOpenBetsForPush();
  const sig = JSON.stringify({ bets, m: ui.chatMuteMode || 'all', lg: LEAGUE_ID });
  if (!forceSync && sig === lastPushBetsSig) return;
  if (pushSyncTimer) clearTimeout(pushSyncTimer);
  pushSyncTimer = setTimeout(async () => {
    try {
      const res = await fetch(`${workerUrl}/api/push/sync-bets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: ui.currentUser.uid,
          leagueId: LEAGUE_ID,
          chatMuteMode: ui.chatMuteMode || 'all',
          bets
        })
      });
      if (res.ok) lastPushBetsSig = sig;
    } catch (e) {}
  }, 900);
}

async function subscribeToWebPush(sendTest = false) {
  try {
    const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';
    if (!workerUrl || !ui.currentUser) return false;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    await registerAppServiceWorker();
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return false;

    const keyRes = await fetch(`${workerUrl}/api/push/vapid-public-key`);
    if (!keyRes.ok) return false;
    const keyData = await keyRes.json();
    if (!keyData || !keyData.ok || !keyData.publicKey) return false;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
      });
    }
    if (!sub) return false;
    const subJson = typeof sub.toJSON === 'function' ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
    const bets = buildCompactOpenBetsForPush();

    const saveRes = await fetch(`${workerUrl}/api/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uid: ui.currentUser.uid,
        leagueId: LEAGUE_ID,
        chatMuteMode: ui.chatMuteMode || 'all',
        subscription: subJson,
        bets
      })
    });
    if (!saveRes.ok) return false;

    if (sendTest) {
      await fetch(`${workerUrl}/api/push/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subJson })
      }).catch(() => {});
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function unsubscribeFromWebPush() {
  try {
    const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      if (workerUrl && ui.currentUser) {
        await fetch(`${workerUrl}/api/push/unsubscribe`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: ui.currentUser.uid, endpoint })
        }).catch(() => {});
      }
    }
  } catch (e) {}
}

async function togglePersonalNotifications() {
  const env = getNotificationEnv();
  if (!env.supported) {
    ui.notificationGateSkipped = false;
    ui.forceNotifHelpModal = true;
    if (env.isInApp) {
      showToast('פתחת מתוך וואטסאפ/אפליקציה — פתח ב-Safari או Chrome כדי להפעיל התראות!', 'rose');
    } else if (env.isIOS && !env.isStandalone) {
      showToast('באייפון: לחץ שיתוף (⬆️) ← הוסף למסך הבית ← פתח משם ואשר התראות.', 'gold');
    } else {
      showToast('הדפדפן הזה לא תומך בהתראות פוש — תקבל התראות חיות בתוך האתר!', 'gold');
    }
    render();
    return;
  }
  if (ui.notificationsOn) {
    ui.notificationsOn = false;
    try { localStorage.setItem('rs_notify_on', '0'); } catch (e) {}
    unsubscribeFromWebPush();
    showToast('התראות פוש כובו (התראות בתוך האתר נשארות פעילות).', 'gold');
    render();
    return;
  }
  let perm = Notification.permission;
  if (perm === 'default' && typeof Notification.requestPermission === 'function') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') {
    ui.forceNotifHelpModal = true;
    showToast('יש לאשר התראות בהגדרות הדפדפן כדי לקבל עדכונים לנייד.', 'rose');
    render();
    return;
  }
  ui.notificationsOn = true;
  ui.forceNotifHelpModal = false;
  try { localStorage.setItem('rs_notify_on', '1'); } catch (e) {}
  const pushed = await subscribeToWebPush(true);
  if (!pushed) {
    sendPersonalNotification('🔔 התראות אישיות הופעלו!', 'תקבל הודעה אישית על כל הימור, יציאה באמצע וזכייה סופית.', 'rs_test');
  }
  showToast(pushed ? 'התראות פוש 24/7 הופעלו — תקבל עדכונים גם כשהטלפון סגור! 🔔' : 'התראות אישיות הופעלו! 🔔', 'emerald');
  render();
}

ui.notificationGateSkipped = (() => {
  try { return localStorage.getItem('rs_notify_gate_seen') === '1'; } catch (e) { return false; }
})();
ui.forceNotifHelpModal = false;

function needsNotificationGate() {
  if (ui.forceNotifHelpModal) return true;
  if (ui.notificationGateSkipped) return false;
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') return false;
  return true;
}

async function acceptNotificationGate() {
  if (typeof Notification === 'undefined') {
    skipNotificationGate();
    return;
  }
  let perm = Notification.permission;
  if (perm === 'default' && typeof Notification.requestPermission === 'function') {
    perm = await Notification.requestPermission();
  }
  if (perm === 'granted') {
    ui.notificationsOn = true;
    ui.forceNotifHelpModal = false;
    ui.notificationGateSkipped = true;
    try {
      localStorage.setItem('rs_notify_on', '1');
      localStorage.setItem('rs_notify_gate_seen', '1');
    } catch (e) {}
    const pushed = await subscribeToWebPush(true);
    if (!pushed) {
      sendPersonalNotification('🔔 התראות אישיות הופעלו!', 'תקבל הודעה אישית על כל הימור, יציאה באמצע וזכייה סופית.', 'rs_welcome');
    }
    showToast(pushed ? 'מעולה! התראות פוש 24/7 הופעלו (גם כשהטלפון סגור) 🔔' : 'מעולה! ההתראות הופעלו 🔔', 'emerald');
    render();
  } else {
    showToast('יש לאשר התראות בהגדרות הדפדפן כדי לקבל פוש.', 'rose');
    render();
  }
}

function skipNotificationGate() {
  ui.notificationGateSkipped = true;
  ui.forceNotifHelpModal = false;
  try { localStorage.setItem('rs_notify_gate_seen', '1'); } catch (e) {}
  render();
}

function renderNotificationGate(member) {
  const env = getNotificationEnv();
  const isDenied = env.supported && Notification.permission === 'denied';
  return `
    <div class="min-h-screen flex items-center justify-center p-4 bg-cream">
      <div class="card-surface rounded-2xl max-w-md w-full p-5 sm:p-7 text-center shadow-md space-y-4">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-[#1B2330] border border-[#10B981]/40 flex items-center justify-center text-2xl">🔔</div>
        <div>
          <h2 class="text-lg sm:text-xl font-semibold text-ink">התראות אישיות לנייד</h2>
          <p class="text-xs text-muted font-bold mt-2 leading-relaxed">
            שלום ${esc(member.name)}! בכל פעם שאתה שולח הימור, יוצא באמצע (Cash Out) או זוכה בסכום הסופי — תקבל הודעה אישית רק אליך.
          </p>
        </div>
        ${!env.supported ? `
          <div class="rounded-xl bg-[#1B2330] border border-[#10B981]/35 p-3.5 text-right text-xs text-ink font-bold leading-relaxed space-y-2">
            ${env.isInApp ? `
              <div class="text-[#F4F4F5] font-semibold">פתחת את הקישור מתוך וואטסאפ / אינסטגרם</div>
              <p class="text-muted">דפדפן פנימי של אפליקציות לא תומך בהתראות פוש. לחץ על תפריט השיתוף / ⋯ ובחר <strong>פתח בדפדפן (Safari / Chrome)</strong>.</p>
            ` : env.isIOS ? `
              <div class="text-[#F4F4F5] font-semibold">איך מפעילים התראות באייפון (iOS):</div>
              <ol class="list-decimal list-inside space-y-1 text-muted">
                <li>לחץ למטה על כפתור השיתוף <strong>(⬆️)</strong> בספארי</li>
                <li>בחר <strong>הוסף למסך הבית (Add to Home Screen)</strong></li>
                <li>פתח את <strong>RiskScore</strong> מהאייקון במסך הבית ואשר התראות</li>
              </ol>
            ` : `
              <div class="text-[#F4F4F5] font-semibold">הדפדפן הנוכחי לא תומך בהתראות פוש חיצוניות</div>
              <p class="text-muted">אל דאגה — תקבל התראות חיות בתוך האתר בכל הימור, Cash Out וזכייה.</p>
            `}
          </div>
          <button type="button" onclick="window.__skipNotificationGate()" class="gold-btn w-full py-3 rounded-xl text-sm font-semibold">המשך לאתר (עם התראות בתוך האתר) ✓</button>
        ` : isDenied ? `
          <div class="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3 text-xs text-rose-200 font-bold leading-relaxed">
            התראות חסומות כרגע בדפדפן. לחץ על סמל המנעול / הגדרות ליד כתובת האתר, שנה <strong>התראות → אפשר</strong>, ואז לחץ "בדוק שוב".
          </div>
          <div class="flex flex-col gap-2">
            <button type="button" onclick="window.__acceptNotificationGate()" class="gold-btn w-full py-3 rounded-xl text-sm font-semibold">בדוק שוב 🔔</button>
            <button type="button" onclick="window.__skipNotificationGate()" class="text-xs font-bold text-muted hover:text-ink py-1.5">המשך עם התראות בתוך האתר</button>
          </div>
        ` : `
          <button type="button" onclick="window.__acceptNotificationGate()" class="gold-btn w-full py-3 rounded-xl text-sm font-semibold">אשר והפעל התראות עכשיו 🔔</button>
          <button type="button" onclick="window.__skipNotificationGate()" class="text-xs font-bold text-muted hover:text-ink py-1">המשך בלי התראות פוש (רק בתוך האתר)</button>
        `}
      </div>
    </div>
  `;
}

function getNavItems(member) {
  const pendingApprovals = state.members.filter(m => m.status === 'pending').length;
  const pendingBailouts = state.bailoutRequests.filter(b => b.status === 'pending').length;
  const adminBadgeCount = pendingApprovals + pendingBailouts;
  const unreadChat = ui.unreadChatCount || 0;
  const isAdm = canGiveMoney();
  const liveCount = state.matches.filter(m => isMatchLiveNow(m)).length;
  return [
    { id: 'dashboard', icon: '⚽', label: 'משחקים', badge: 0 },
    { id: 'live', icon: '🔴', label: 'לייב • ערב משחקים', badge: liveCount, isLive: true },
    { id: 'portfolio', icon: '💼', label: 'התיק שלי', badge: 0 },
    { id: 'standings', icon: '🏆', label: 'טבלת חברים', badge: 0 },
    { id: 'league', icon: '📊', label: 'טבלאות', badge: 0 },
    { id: 'tournament', icon: '🏅', label: 'טורניר', badge: (state.tournament && state.tournament.status !== 'completed') ? 1 : 0 },
    { id: 'chat', icon: '💬', label: 'צ׳אט', badge: unreadChat },
    { id: 'rules', icon: '📜', label: 'חוקים', badge: 0 },
    ...(isAdm ? [{ id: 'admin', icon: '⚙️', label: 'ניהול', badge: adminBadgeCount }] : [])
  ];
}

function renderSidebarDrawer(member, navItems) {
  if (!ui.sidebarOpen) return '';
  return `
    <div class="fixed inset-0 z-50 flex justify-start" role="dialog" aria-modal="true">
      <div onclick="window.__closeSidebar()" class="fixed inset-0 bg-black/65 backdrop-blur-sm"></div>
      <aside class="relative z-10 w-72 max-w-[85vw] h-full bg-[#10161E] border-l border-[#242E3D] shadow-2xl flex flex-col">
        <div class="px-4 min-h-[4rem] flex items-center justify-between border-b border-[#242E3D] shrink-0">
          <div class="flex items-center gap-2.5">
            ${renderBrandLogo('w-8 h-8')}
            <div>
              <div class="font-display font-extrabold text-base leading-none text-ink">RISK<span class="text-[#00E701]">SCORE</span></div>
              <div class="text-[10px] font-bold text-muted mt-0.5">תפריט ראשי</div>
            </div>
          </div>
          <button type="button" onclick="window.__closeSidebar()" aria-label="סגור תפריט" class="modal-close-btn">✕</button>
        </div>

        <div class="p-3.5 border-b border-[#242E3D] bg-[#1B2330]/60 shrink-0">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-full bg-[#1B2330] border border-[#10B981]/40 flex items-center justify-center text-lg shrink-0">${esc(member.avatar || '⚽')}</div>
              <div class="min-w-0">
                <div class="text-sm font-semibold text-ink truncate">${esc(member.name)}</div>
                <div class="text-[11px] font-bold text-muted flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full ${ui.syncMode === 'cloud' ? 'bg-emerald-500' : 'bg-[#10B981]'}"></span>
                  <span>${ui.syncMode === 'cloud' ? 'סנכרון חי' : 'מצב מקומי'}</span>
                </div>
              </div>
            </div>
            <button type="button" onclick="window.__setTab('portfolio')" class="cursor-pointer px-2.5 py-1.5 rounded-lg bg-[#10B981] text-[#0D1117] text-xs font-bold tabular-nums shrink-0">${fmtMoney(member.balance)}</button>
          </div>
        </div>

        <nav class="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-thin">
          ${navItems.map(n => `
            <button type="button" onclick="window.__setTab('${n.id}')" class="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-between gap-2 ${ui.tab === n.id ? 'text-[#00E701] bg-[#1B2330] border border-[#00E701]/40 shadow-sm' : 'text-muted hover:text-ink hover:bg-[#1B2330]/60 border border-transparent'}">
              <span class="flex items-center gap-2.5">
                <span class="text-base leading-none">${n.icon}</span>
                <span>${n.label}</span>
                ${n.isLive && n.badge > 0 ? `<span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>` : ''}
              </span>
              ${n.badge > 0 ? `<span class="px-2 py-0.5 rounded-full ${n.isLive ? 'bg-rose-500 text-white' : 'bg-[#00E701] text-[#071A12]'} text-[11px] font-bold leading-none tabular-nums">${n.badge}</span>` : ''}
            </button>
          `).join('')}
        </nav>

        <div class="p-3 border-t border-[#242E3D] space-y-2 shrink-0">
          ${isSuperAdmin() ? `
            <a href="./staging/" class="w-full min-h-[42px] px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 hover:text-white transition flex items-center justify-center gap-1.5">
              <span>🧪</span>
              <span>עבור לסביבת הניסיונות</span>
              <span>↗</span>
            </a>
          ` : ''}
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="window.__closeSidebar();window.__openLeagueModal()" class="min-h-[44px] px-3 py-2 rounded-xl bg-[#1B2330] border border-[#242E3D] text-xs font-semibold text-[#E4E4E7] hover:border-[#10B981]/50">🏆 החלף ליגה</button>
            <button type="button" onclick="window.__closeSidebar();window.__logout()" class="min-h-[44px] px-3 py-2 rounded-xl bg-[#1B2330] border border-[#242E3D] text-xs font-bold text-muted hover:text-ink">🚪 התנתק</button>
          </div>
        </div>
      </aside>
    </div>
  `;
}

function renderDesktopSidebar(member, navItems) {
  return `
    <aside class="hidden xl:flex flex-col w-60 shrink-0 desktop-rail card-surface rounded-2xl p-3 space-y-3 self-start" aria-label="ניווט ראשי למחשב">
      <div class="p-3 rounded-xl bg-[#0F212E] border border-[#2F4553]/80 flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-full bg-[#1A2C38] border border-[#00E701]/40 flex items-center justify-center text-lg shrink-0">${esc(member.avatar || '⚽')}</div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-ink truncate">${esc(member.name)}</div>
          <div class="text-[11px] font-semibold text-muted truncate">${esc(state.leagueName || 'ליגת החבר׳ה')}</div>
        </div>
      </div>

      <nav class="space-y-1">
        ${navItems.map(n => `
          <button type="button" onclick="window.__setTab('${n.id}')" class="w-full px-3 py-2.5 rounded-xl text-sm font-semibold transition flex items-center justify-between gap-2 ${ui.tab === n.id ? 'text-[#00E701] bg-[#0F212E] border border-[#00E701]/45 shadow-sm' : 'text-muted hover:text-ink hover:bg-[#0F212E]/60 border border-transparent'}">
            <span class="flex items-center gap-2.5 min-w-0">
              <span class="text-base leading-none shrink-0">${n.icon}</span>
              <span class="truncate">${n.label}</span>
              ${n.isLive && n.badge > 0 ? `<span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"></span>` : ''}
            </span>
            ${n.badge > 0 ? `<span class="px-2 py-0.5 rounded-full ${n.isLive ? 'bg-rose-500 text-white' : 'bg-[#00E701] text-[#071A12]'} text-[11px] font-bold leading-none tabular-nums shrink-0">${n.badge}</span>` : ''}
          </button>
        `).join('')}
      </nav>

      <div class="pt-2 border-t border-[#2F4553]/70 grid grid-cols-1 gap-1.5">
        <button type="button" onclick="window.__openLeagueModal()" class="w-full px-3 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-xs font-semibold text-[#E4E4E7] hover:border-[#FFDF1B]/60 transition text-right flex items-center gap-2">
          <span>🏆</span><span class="truncate">החלף / נהל ליגה</span>
        </button>
      </div>
    </aside>
  `;
}

function fmtRelativeInboxTime(iso) {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'עכשיו';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `לפני ${diffMin} דק׳`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `לפני ${diffHr} שע׳`;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()}/${d.getMonth() + 1} • ${hh}:${mm}`;
}

function getInboxCategoryMeta(category) {
  switch (category) {
    case 'win': return { icon: '🏆', label: 'זכייה', action: 'לתיק שלי', ring: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300' };
    case 'cashout': return { icon: '💸', label: 'Cash Out', action: 'למשחק חי', ring: 'border-amber-400/45 bg-amber-500/15 text-amber-300' };
    case 'goal': return { icon: '⚽', label: 'גול / עדכון', action: 'למשחק חי', ring: 'border-[#00E701]/45 bg-[#00E701]/15 text-[#00E701]' };
    case 'red': return { icon: '🟥', label: 'כרטיס אדום', action: 'למשחק חי', ring: 'border-rose-500/45 bg-rose-500/15 text-rose-300' };
    case 'chat': return { icon: '💬', label: 'צ׳אט', action: 'פתח צ׳אט', ring: 'border-sky-400/45 bg-sky-500/15 text-sky-300' };
    case 'h2h': return { icon: '⚔️', label: 'אתגר H2H', action: 'לאתגרים', ring: 'border-amber-400/45 bg-amber-500/15 text-amber-300' };
    case 'tournament': return { icon: '🏅', label: 'טורניר', action: 'לטורניר', ring: 'border-yellow-400/45 bg-yellow-500/15 text-yellow-300' };
    case 'admin': return { icon: '⚙️', label: 'ניהול', action: 'לניהול', ring: 'border-purple-400/45 bg-purple-500/15 text-purple-300' };
    case 'reminder': return { icon: '⏰', label: 'תזכורת', action: 'למשחקים', ring: 'border-cyan-400/45 bg-cyan-500/15 text-cyan-300' };
    case 'bet': return { icon: '🎯', label: 'הימור', action: 'לתיק שלי', ring: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300' };
    default: return { icon: '🔔', label: 'מערכת', action: 'פתח', ring: 'border-[#2F4553] bg-[#1A2C38] text-[#94A8B8]' };
  }
}

function renderInboxDrawer(member) {
  if (!ui.inboxOpen || !member) return '';
  const allItems = typeof getUserInbox === 'function' ? getUserInbox(member.uid) : [];
  const unreadTotal = allItems.filter(it => it && !it.read).length;
  const activeFilter = ui.inboxFilter || 'all';

  const matchesFilter = (it, f) => {
    if (!it) return false;
    if (f === 'all') return true;
    if (f === 'bets') return ['win', 'cashout', 'goal', 'red', 'bet', 'reminder'].includes(it.category);
    if (f === 'chat') return it.category === 'chat';
    if (f === 'social') return ['h2h', 'tournament', 'admin', 'system'].includes(it.category);
    return true;
  };

  const filtered = allItems.filter(it => matchesFilter(it, activeFilter));
  const betsUnread = allItems.filter(it => !it.read && matchesFilter(it, 'bets')).length;
  const chatUnread = allItems.filter(it => !it.read && matchesFilter(it, 'chat')).length;
  const socialUnread = allItems.filter(it => !it.read && matchesFilter(it, 'social')).length;
  const readCount = allItems.length - unreadTotal;

  const filterBtns = [
    { id: 'all', label: 'הכל', unread: unreadTotal },
    { id: 'bets', label: '⚽ הימורים', unread: betsUnread },
    { id: 'chat', label: '💬 צ׳אט', unread: chatUnread },
    { id: 'social', label: '⚔️ אתגרים', unread: socialUnread }
  ];

  return `
    <div class="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="תיבת הודעות">
      <div onclick="window.__closeInbox()" class="fixed inset-0 bg-black/65 backdrop-blur-sm"></div>
      <aside class="inbox-drawer relative z-10 w-full max-w-md h-full bg-[#0F1B26] border-r border-[#2F4553] shadow-2xl flex flex-col">
        <div class="px-4 min-h-[4.25rem] flex items-center justify-between gap-2 border-b border-[#2F4553] bg-[#162634] shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-[#0F212E] border border-[#00E701]/40 flex items-center justify-center text-lg shrink-0">📬</div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h2 class="text-base font-black text-white leading-tight truncate">תיבת הודעות</h2>
                ${unreadTotal > 0
                  ? `<span dir="ltr" class="px-2 py-0.5 rounded-full bg-[#00E701] text-[#071A12] text-[11px] font-black tabular-nums leading-none">+${unreadTotal > 99 ? '99' : unreadTotal}</span>`
                  : `<span class="px-2 py-0.5 rounded-full bg-[#213743] text-[#94A8B8] text-[10px] font-bold leading-none">הכל נקרא ✓</span>`}
              </div>
              <div class="text-[11px] font-semibold text-[#94A8B8] truncate">התראות אישיות עבור ${esc(member.name)}</div>
            </div>
          </div>
          <button type="button" onclick="window.__closeInbox()" aria-label="סגור תיבת הודעות" class="modal-close-btn">✕</button>
        </div>

        <!-- Lock-screen 24/7 Web Push Control Strip -->
        <div class="px-4 py-3 border-b border-[#2F4553]/80 bg-[#132230] space-y-2 shrink-0">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full shrink-0 ${ui.notificationsOn ? 'bg-[#00E701] shadow-[0_0_8px_#00E701]' : 'bg-amber-400'}"></span>
              <div class="min-w-0">
                <div class="text-xs font-extrabold text-white truncate">
                  ${ui.notificationsOn ? 'התראות למסך נעול פעילות 24/7' : 'התראות למסך סגור כבויות'}
                </div>
                <div class="text-[10.5px] font-semibold text-[#94A8B8] truncate">
                  ${ui.notificationsOn ? 'מגיע גם כשהאפליקציה סגורה ונשמר כאן אוטומטית' : 'הפעל כדי לקבל התראות גולים, זכיות וצ׳אט למסך הסגור'}
                </div>
              </div>
            </div>
            ${ui.notificationsOn ? `
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="window.__testNotifications()" class="px-2.5 py-1.5 rounded-lg bg-[#0F212E] border border-[#2F4553] hover:border-[#00E701]/60 text-[11px] font-bold text-[#E4E4E7] transition">בדיקה</button>
                <button type="button" onclick="window.__toggleNotifications()" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25 transition">כבה</button>
              </div>
            ` : `
              <button type="button" onclick="window.__toggleNotifications()" class="rose-btn px-3 py-1.5 rounded-lg text-[11px] font-black shrink-0">הפעל 🔔</button>
            `}
          </div>
          <div class="flex items-center justify-between gap-2 pt-1 border-t border-[#2F4553]/50">
            <span class="text-[11px] font-bold text-[#94A8B8]">התראות צ׳אט:</span>
            <button type="button" onclick="window.__cycleChatMute()" class="px-2.5 py-1 rounded-lg bg-[#0F212E] border border-[#2F4553] hover:border-[#00E701]/50 text-[11px] font-bold text-[#E4E4E7] transition">
              ${ui.chatMuteMode === 'all' ? '🔔 כל ההודעות' : ui.chatMuteMode === 'mentions' ? '📣 רק כשמתייגים אותי (@)' : '🔇 מושתק'}
            </button>
          </div>
        </div>

        <!-- Category Filter Pills -->
        <div class="px-3 py-2.5 border-b border-[#2F4553]/70 flex items-center flex-wrap gap-1.5 shrink-0">
          ${filterBtns.map(fb => `
            <button type="button" onclick="window.__setInboxFilter('${fb.id}')" class="shrink-0 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-bold border transition flex items-center gap-1.5 ${activeFilter === fb.id ? 'bg-[#00E701]/15 border-[#00E701]/60 text-[#00E701]' : 'bg-[#0F212E] border-[#2F4553] text-[#94A8B8] hover:text-white'}">
              <span>${fb.label}</span>
              ${fb.unread > 0 ? `<span dir="ltr" class="px-1.5 py-0.5 rounded-full bg-[#00E701] text-[#071A12] text-[10px] font-black leading-none tabular-nums">+${fb.unread}</span>` : ''}
            </button>
          `).join('')}
        </div>

        <!-- Bulk Actions -->
        ${allItems.length > 0 ? `
          <div class="px-4 py-2 border-b border-[#2F4553]/50 bg-[#0D1822] flex items-center justify-between gap-2 text-[11px] shrink-0">
            <button type="button" onclick="window.__markAllInboxRead()" ${unreadTotal === 0 ? 'disabled' : ''} class="font-bold text-[#00E701] hover:underline disabled:opacity-35 disabled:no-underline">✓ סמן הכל כנקרא</button>
            <div class="flex items-center gap-3">
              ${readCount > 0 ? `<button type="button" onclick="window.__clearReadInbox()" class="font-bold text-[#94A8B8] hover:text-white">נקה שנקראו (${readCount})</button>` : ''}
              <button type="button" onclick="window.__clearAllInbox()" class="font-bold text-rose-400/90 hover:text-rose-300">נקה הכל</button>
            </div>
          </div>
        ` : ''}

        <!-- Messages List -->
        <div class="flex-1 overflow-y-auto p-3.5 space-y-2.5 scrollbar-thin">
          ${filtered.length === 0 ? `
            <div class="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-10">
              <div class="w-14 h-14 rounded-2xl bg-[#162634] border border-[#2F4553] flex items-center justify-center text-2xl mb-3">📭</div>
              <div class="text-sm font-extrabold text-white mb-1">${allItems.length === 0 ? 'אין הודעות עדיין' : 'אין הודעות בקטגוריה הזו'}</div>
              <p class="text-xs text-[#94A8B8] leading-relaxed max-w-xs">
                ברגע שייפול גול, זכייה, המלצת Cash Out, אתגר H2H או הודעה בצ׳אט — יופיע <span dir="ltr" class="text-[#00E701] font-extrabold">+1</span> על הכפתור והכל יחכה לך מסודר כאן.
              </p>
            </div>
          ` : filtered.map(it => {
            const meta = getInboxCategoryMeta(it.category);
            const isUnread = !it.read;
            return `
              <div onclick="window.__openInboxItem('${esc(it.id)}')" class="inbox-item cursor-pointer rounded-xl p-3 border transition ${isUnread ? 'bg-[#172938] border-[#00E701]/45 border-r-4 border-r-[#00E701] shadow-md' : 'bg-[#12202C]/75 border-[#2F4553]/70 opacity-80 hover:opacity-100'} hover:border-[#00E701]/70">
                <div class="flex items-start gap-2.5">
                  <div class="w-9 h-9 rounded-xl border ${meta.ring} flex items-center justify-center text-base shrink-0 mt-0.5">${meta.icon}</div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                      <div class="text-[13px] font-extrabold ${isUnread ? 'text-white' : 'text-[#CBD5E1]'} leading-snug break-words">${esc(it.title)}</div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        ${isUnread ? `<span class="w-2 h-2 rounded-full bg-[#00E701] shadow-[0_0_6px_#00E701]"></span>` : ''}
                        <span class="text-[10px] font-bold text-[#94A8B8] whitespace-nowrap">${esc(fmtRelativeInboxTime(it.createdAt))}</span>
                      </div>
                    </div>
                    ${it.body ? `<div class="text-xs font-medium text-[#B8C7D6] mt-1 leading-relaxed break-words">${esc(it.body)}</div>` : ''}
                    <div class="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[#2F4553]/45">
                      <div class="flex items-center gap-1.5">
                        <span class="text-[10px] font-extrabold text-[#00E701]">${meta.action} ←</span>
                        ${it.fromPush ? `<span class="px-1.5 py-0.5 rounded bg-[#0F212E] border border-[#2F4553] text-[9.5px] font-bold text-[#94A8B8]">📱 מסך נעול</span>` : ''}
                      </div>
                      ${isUnread ? `
                        <button type="button" onclick="window.__markInboxItemReadOnly(event, '${esc(it.id)}')" title="סמן כנקרא" class="px-2 py-0.5 rounded-md bg-[#0F212E] border border-[#2F4553] hover:border-[#00E701]/60 text-[10px] font-bold text-[#94A8B8] hover:text-[#00E701]">✓ נקרא</button>
                      ` : `<span class="text-[10px] font-semibold text-[#64748B]">נקרא</span>`}
                    </div>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </aside>
    </div>
  `;
}

function renderHeader(member) {
  const navItems = getNavItems(member);
  const activeNav = navItems.find(n => n.id === ui.tab) || navItems[0];
  const totalAlerts = navItems.reduce((acc, n) => acc + (n.badge || 0), 0);
  const unreadInbox = typeof getUnreadInboxCount === 'function' ? getUnreadInboxCount(member.uid) : 0;

  return `
    <header class="app-header sticky top-0 z-40 bg-[#1A2C38] border-b border-[#2F4553] shadow-lg">
      <div class="max-w-7xl mx-auto px-2.5 sm:px-5 min-h-[3.5rem] py-2 sm:py-0 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2">
        <div class="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button type="button" onclick="window.__toggleSidebar()" aria-label="פתח תפריט" class="xl:hidden relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F212E] border border-[#2F4553] hover:border-[#00E701]/60 flex items-center justify-center text-base sm:text-lg text-white shrink-0 transition">
            <span>☰</span>
            ${totalAlerts > 0 ? `<span class="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#1A2C38]"></span>` : ''}
          </button>
          <div class="flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0" onclick="window.__setTab('dashboard')">
            ${renderBrandLogo('w-7 h-7 sm:w-9 sm:h-9 shrink-0')}
            <div class="min-w-0">
              <div class="font-display font-black text-[13px] sm:text-lg leading-none tracking-tight text-white whitespace-nowrap">RISK<span class="text-[#00E701]">SCORE</span></div>
              <div class="text-[10px] font-bold text-[#94A8B8] flex items-center gap-1 mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full ${ui.syncMode === 'cloud' ? 'bg-[#00E701]' : 'bg-amber-400'}"></span>
                <span class="hidden sm:inline">${ui.syncMode === 'cloud' ? 'ענן חי 24/7' : 'מצב מקומי'}</span>
                <span class="sm:hidden">${ui.syncMode === 'cloud' ? 'חי' : 'מקומי'}</span>
              </div>
            </div>
          </div>
          <button type="button" onclick="window.__toggleSidebar()" class="hidden sm:inline-flex xl:hidden items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-xs font-extrabold text-white hover:border-[#00E701]/50 truncate transition">
            <span>${activeNav.icon}</span>
            <span>${activeNav.label}</span>
          </button>
        </div>

        <div class="flex items-center gap-1 sm:gap-2 shrink-0">
          <button type="button" onclick="window.__setTab('portfolio')" title="פתח את התיק שלי" class="stake-wallet cursor-pointer rounded-xl px-2 sm:pl-1.5 sm:pr-3 py-1.5 min-h-[36px] sm:min-h-[40px] flex items-center gap-1.5 sm:gap-2 hover:border-[#00E701]/60 transition">
            <span class="text-xs sm:text-sm font-black text-white tabular-nums whitespace-nowrap">${fmtMoney(member.balance)}</span>
            <span class="hidden sm:inline-flex px-2 py-1 rounded-lg bg-[#00E701] text-[#071A12] text-[11px] font-black leading-none">קופה</span>
          </button>
          ${member.balance <= 0 ? `
            <button type="button" onclick="window.__openBailout()" class="min-h-[36px] px-2 py-1.5 rounded-xl gold-btn text-[11px] sm:text-xs font-black whitespace-nowrap">טעינה</button>
          ` : ''}
          <button type="button" onclick="window.__openLeagueModal()" title="החלף ליגה" class="hidden sm:inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-xs font-bold text-white hover:border-[#FFDF1B]/60 transition">🏆 ליגה</button>
          ${isSuperAdmin() ? `
            <a href="./staging/" title="עבור לסביבת הניסיונות (גלוי רק לך)" class="hidden sm:inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs font-extrabold text-amber-200 hover:bg-amber-500/25 hover:text-white transition whitespace-nowrap">🧪 ניסיונות</a>
          ` : ''}
          <button id="inbox-header-btn" type="button" onclick="window.__toggleInbox()" title="תיבת הודעות והתראות" aria-label="תיבת הודעות" class="relative min-w-[36px] sm:min-w-[40px] h-9 sm:h-10 px-2 sm:px-3 rounded-xl bg-[#0F212E] border ${unreadInbox > 0 ? 'border-[#00E701]/70 inbox-btn-has-unread' : 'border-[#2F4553]'} flex items-center justify-center gap-1.5 text-sm hover:border-[#00E701]/70 transition">
            <span class="relative inline-flex items-center justify-center">
              <span class="text-base leading-none">📬</span>
              <span class="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ${ui.notificationsOn ? 'bg-[#00E701]' : 'bg-amber-400'} ring-2 ring-[#0F212E]" title="${ui.notificationsOn ? 'התראות למסך נעול פעילות 24/7' : 'התראות למסך נעול כבויות'}"></span>
            </span>
            <span class="hidden md:inline text-xs font-extrabold text-white">הודעות</span>
            <span id="inbox-header-badge" dir="ltr" class="${unreadInbox > 0 ? '' : 'hidden'} px-1.5 min-w-[22px] h-5 rounded-full bg-gradient-to-b from-[#00E701] to-[#00C805] text-[#071A12] text-[11px] font-black inline-flex items-center justify-center leading-none tabular-nums shadow-md">${unreadInbox > 0 ? '+' + (unreadInbox > 99 ? '99' : unreadInbox) : ''}</span>
          </button>
          <button type="button" onclick="window.__toggleSound()" title="צלילים" aria-label="צלילים" class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0F212E] border border-[#2F4553] flex items-center justify-center text-sm hover:border-[#00E701]/50 transition">${ui.soundOn ? '🔊' : '🔇'}</button>
          <button type="button" onclick="window.__logout()" title="התנתק" class="hidden sm:inline-flex items-center min-h-[40px] px-3 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-xs font-bold text-[#94A8B8] hover:text-white transition">יציאה</button>
        </div>
      </div>
      ${renderLiveTicker()}
    </header>
    ${renderSidebarDrawer(member, navItems)}
  `;
}

function renderMobileBottomNav(member) {
  const liveCount = state.matches.filter(m => isMatchLiveNow(m)).length;
  const unreadChat = ui.unreadChatCount || 0;
  const items = [
    { id: 'dashboard', icon: '⚽', label: 'משחקים', badge: 0 },
    { id: 'live', icon: '🔴', label: 'לייב', badge: liveCount, isLive: true },
    { id: 'portfolio', icon: '💼', label: 'התיק', badge: 0 },
    { id: 'standings', icon: '🏆', label: 'טבלה', badge: 0 },
    { id: 'chat', icon: '💬', label: 'צ׳אט', badge: unreadChat }
  ];
  return `
    <nav class="mobile-bottom-nav fixed bottom-0 inset-x-0 z-40 sm:hidden pt-1.5" aria-label="ניווט מובייל">
      <div class="grid grid-cols-5 gap-1 max-w-md mx-auto">
        ${items.map(it => `
          <button type="button" onclick="window.__setTab('${it.id}')" class="mobile-nav-item ${ui.tab === it.id ? 'active' : ''}">
            <span class="relative text-lg leading-none">
              ${it.icon}
              ${it.badge > 0 ? `<span class="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full ${it.isLive ? 'bg-rose-500 text-white' : 'bg-[#00E701] text-[#071A12]'} text-[10px] font-black flex items-center justify-center leading-none tabular-nums">${it.badge}</span>` : ''}
            </span>
            <span class="text-[10px] font-extrabold leading-tight">${it.label}</span>
          </button>
        `).join('')}
      </div>
    </nav>
  `;
}


function renderParlayCards(member) {
  const myParlays = state.bets.filter(b => b.uid === member.uid && b.isParlay);
  if (!myParlays.length) return '';
  return `
    <section class="card-surface rounded-2xl p-4 sm:p-5 space-y-3 border-r-4 border-r-[#10B981]">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-semibold text-ink">טפסים משולבים שלי (${myParlays.length})</h3>
        <span class="text-xs font-bold text-muted">יחס מצטבר</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${myParlays.slice().reverse().map(p => {
          const liveEval = !p.settled ? evaluateLiveBetStatus(p) : null;
          const statusBadge = p.cashedOut
            ? `<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold">נמשך ${fmtMoney(p.payout)} (Cash Out)</span>`
            : p.settled
              ? (p.won
                ? `<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold">זכה +${fmtMoney(p.payout)}</span>`
                : `<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35 text-[11px] font-semibold">נפל</span>`)
              : (liveEval && liveEval.state === 'winning'
                ? `<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold">מוביל כרגע</span>`
                : liveEval && liveEval.state === 'losing'
                  ? `<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35 text-[11px] font-semibold">בפיגור כרגע</span>`
                  : `<span class="px-2 py-0.5 rounded bg-[#10B981]/15 text-[#F4F4F5] border border-[#10B981]/35 text-[11px] font-semibold">ממתין</span>`);
          return `
            <div class="bet-tray rounded-xl p-3 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div class="text-xs font-semibold text-[#E4E4E7] tabular-nums">משולב ${p.legs.length} משחקים • יחס ${Number(p.odds).toFixed(2)}</div>
                ${statusBadge}
              </div>
              <div class="space-y-1">
                ${(p.legs || []).map(leg => {
                  const lm = state.matches.find(x => x.id === leg.matchId);
                  const matchDone = lm && lm.status === 'finished' && lm.homeScore !== null && lm.awayScore !== null && lm.homeScore !== undefined && lm.awayScore !== undefined;
                  const legSettled = Boolean(leg.settled) || (matchDone && AUTO_MARKETS.has(leg.market));
                  const legWon = leg.settled ? Boolean(leg.won) : (matchDone && AUTO_MARKETS.has(leg.market) ? Boolean(evaluateStandardBetWin({ market: leg.market, pick: leg.pick, matchId: leg.matchId }, Number(lm.homeScore), Number(lm.awayScore))) : false);
                  const scoreTag = matchDone ? `<span class="text-[11px] font-bold text-muted tabular-nums">(${lm.homeScore}:${lm.awayScore})</span>` : '';
                  return `
                  <div class="flex items-center justify-between text-xs bg-[#1B2330]/70 rounded-lg px-2.5 py-1.5 border border-[#2B374A]">
                    <div class="truncate">
                      <span class="font-bold text-ink">${esc(leg.matchLabel)}</span>
                      <span class="text-muted"> • ${esc(leg.label)}</span>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      ${scoreTag}
                      <span class="text-[#E4E4E7] font-semibold tabular-nums">${Number(leg.odds).toFixed(2)}</span>
                      ${legSettled ? (legWon ? '<span class="text-emerald-300 font-semibold">✓</span>' : '<span class="text-rose-300 font-semibold">✗</span>') : '<span class="text-muted">•</span>'}
                    </div>
                  </div>
                `; }).join('')}
              </div>
              <div class="flex items-center justify-between text-xs pt-1 border-t border-[#242E3D]">
                <span class="text-muted font-bold">השקעה: <strong class="text-ink tabular-nums">${fmtMoney(p.stake)}</strong></span>
                <span class="text-muted font-bold">זכייה צפויה: <strong class="text-[#E4E4E7] tabular-nums">${fmtMoney(Math.round(p.stake * p.odds))}</strong></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

function renderParlayBar(member) {
  if (!ui.parlayLegs.length) return '';
  const combinedOdds = getParlayCombinedOdds();
  const stake = Math.max(0, Number(ui.parlayStake) || 0);
  const potential = Math.round(stake * combinedOdds);
  return `
    <div class="parlay-floating fixed left-3 right-3 sm:left-6 sm:right-auto sm:w-96 z-40">
      <div class="card-surface rounded-2xl border-2 border-[#00E701]/70 shadow-2xl overflow-hidden">
        <button type="button" class="w-full px-4 py-3 min-h-[48px] bg-[#10161E] flex items-center justify-between cursor-pointer text-right" onclick="window.__toggleParlayOpen()">
          <div class="flex items-center gap-2 min-w-0">
            <span class="px-2 py-0.5 rounded-full bg-[#00E701] text-[#071A12] text-xs font-black tabular-nums shrink-0">${ui.parlayLegs.length}</span>
            <span class="text-sm font-bold text-ink truncate">טופס קומבו (משולב)</span>
            <span class="text-xs font-bold text-[#FFDF1B] tabular-nums shrink-0">• יחס ${combinedOdds.toFixed(2)}</span>
          </div>
          <span class="text-xs font-semibold text-muted shrink-0 mr-2">${ui.parlayOpen ? 'מזער ▼' : 'פתח ▲'}</span>
        </button>
        ${ui.parlayOpen ? `
          <div class="p-4 space-y-3 bg-[#1B2330] max-h-[60dvh] overflow-y-auto scrollbar-thin">
            <div class="rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 px-3 py-2 text-[11px] font-bold text-[#F4F4F5] leading-snug">
              חוק הקומבו: חייב לפגוע ב<strong>כל ${ui.parlayLegs.length} המשחקים</strong> כדי לזכות — פספוס אחד מפסיד את כל הטופס.
            </div>
            <div class="space-y-1.5">
              ${ui.parlayLegs.map(leg => `
                <div class="flex items-center justify-between gap-2 bg-[#10161E] border border-[#2B374A] rounded-xl px-3 py-2">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-ink truncate">${esc(leg.matchLabel)}</div>
                    <div class="text-[11px] font-bold text-[#E4E4E7]">${esc(leg.label)} • יחס ${Number(leg.odds).toFixed(2)}</div>
                  </div>
                  <button type="button" onclick="window.__removeParlayLeg('${leg.matchId}')" aria-label="הסר משחק" class="w-9 h-9 rounded-lg flex items-center justify-center text-muted hover:text-rose-300 text-lg font-bold shrink-0">&times;</button>
                </div>
              `).join('')}
            </div>
            <div class="grid grid-cols-4 gap-1.5">
              ${[50, 100, 250, 500].map(amt => `
                <button type="button" onclick="window.__setParlayStake(${amt})" class="min-h-[38px] py-1.5 rounded-lg text-xs font-bold border ${Number(ui.parlayStake) === amt ? 'bg-[#00E701] text-[#071A12] border-[#00E701]' : 'bg-[#10161E] text-ink border-[#2B374A]'}">${amt}</button>
              `).join('')}
            </div>
            <div class="flex items-center gap-2">
              <input type="number" inputmode="numeric" min="1" value="${stake}" oninput="window.__onParlayStakeInput(this.value)" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#10161E] border border-[#2B374A] text-sm font-semibold text-ink tabular-nums" placeholder="סכום הימור" />
              <div class="shrink-0 text-left">
                <div class="text-[10px] text-muted font-bold">זכייה צפויה</div>
                <div id="parlay-potential-val" class="text-sm font-bold text-[#00E701] tabular-nums">${fmtMoney(potential)}</div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" onclick="window.__submitParlay()" class="rose-btn flex-1 min-h-[44px] py-2.5 rounded-xl text-sm font-bold" ${ui.parlayLegs.length < 2 ? 'disabled style="opacity:0.5"' : ''}>
                ${ui.parlayLegs.length < 2 ? 'בחר עוד משחק אחד לפחות' : `שלח קומבו (${ui.parlayLegs.length} משחקים)`}
              </button>
              <button type="button" onclick="window.__clearParlay()" class="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#10161E] border border-[#2B374A] text-xs font-bold text-muted hover:text-rose-300">נקה</button>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderLiveTab(member) {
  const liveMatches = state.matches.filter(m => isMatchLiveNow(m)).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  const openUpcoming = state.matches.filter(m => !isMatchLiveNow(m) && m.status !== 'finished' && !isMatchStarted(m)).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b)).slice(0, 6);
  const finishedMatches = state.matches.filter(m => m.status === 'finished').sort((a, b) => getMatchKickoffTs(b) - getMatchKickoffTs(a)).slice(0, 4);

  const myOpenBets = state.bets.filter(b => b.uid === member.uid && !b.settled);
  let inPlayStake = 0;
  let projectedReturn = 0;
  let maxPotential = 0;
  let leadingCount = 0;

  myOpenBets.forEach(b => {
    inPlayStake += (b.stake || 0);
    maxPotential += Math.round((b.stake || 0) * (b.odds || 1));
    const ev = evaluateLiveBetStatus(b);
    if (ev) {
      projectedReturn += ev.projected;
      if (ev.state === 'winning') leadingCount++;
    } else {
      projectedReturn += (b.stake || 0);
    }
  });

  const liveNet = projectedReturn - inPlayStake;

  return `
    <div class="space-y-5">
      <section class="hero-surface card-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-semibold mb-2">
            <span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            <span>מצב ערב משחקים — שידור חי</span>
          </div>
          <h1 class="font-display text-2xl sm:text-3xl font-semibold text-ink">לוח תוצאות ורווח בזמן אמת</h1>
          <p class="text-xs sm:text-sm text-muted font-medium mt-1">מעקב חי אחרי כל המשחקים הפעילים, התפיסות שלך וה-Cash Out הזמין.</p>
        </div>
        <button onclick="window.__syncLive()" class="rose-btn px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shrink-0">
          רענן תוצאות חיות
        </button>
      </section>

      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="card-surface rounded-xl p-4">
          <div class="text-xs font-bold text-muted">משחקים חיים כרגע</div>
          <div class="text-2xl font-semibold text-ink tabular-nums mt-1">${liveMatches.length}</div>
        </div>
        <div class="card-surface rounded-xl p-4">
          <div class="text-xs font-bold text-muted">מושקע בטפסים פתוחים</div>
          <div class="text-2xl font-semibold text-[#E4E4E7] tabular-nums mt-1">${fmtMoney(inPlayStake)}</div>
        </div>
        <div class="card-surface rounded-xl p-4">
          <div class="text-xs font-bold text-muted">רווח/הפסד מוערך כרגע</div>
          <div class="text-2xl font-semibold tabular-nums mt-1 ${liveNet >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${liveNet >= 0 ? '+' : ''}${fmtMoney(liveNet)}</div>
        </div>
        <div class="card-surface rounded-xl p-4">
          <div class="text-xs font-bold text-muted">זכייה מקסימלית אפשרית</div>
          <div class="text-2xl font-semibold text-ink tabular-nums mt-1">${fmtMoney(maxPotential)}</div>
        </div>
      </section>

      ${ui.roundReadyForWhatsapp ? `
        <div class="card-surface rounded-xl p-3.5 border-r-4 border-r-emerald-500 flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs sm:text-sm font-semibold text-ink">מחזור ${ui.roundReadyForWhatsapp} הסתיים! הטבלה המעודכנת מוכנה לשליחה לוואטסאפ שלך.</div>
          <button onclick="window.__shareWhatsApp()" class="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">שלח טבלה לוואטסאפ 📲</button>
        </div>
      ` : ''}
      ${renderParlayCards(member)}

      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold text-ink">משחקים בשידור חי (${liveMatches.length})</h2>
          ${leadingCount > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold">${leadingCount} טפסים מובילים כרגע</span>` : ''}
        </div>
        ${liveMatches.length ? `
          <div class="space-y-3">
            ${liveMatches.map(m => renderMatchCard(m, member)).join('')}
          </div>
        ` : `
          <div class="card-surface rounded-xl p-6 text-center text-sm text-muted font-bold">
            אין כרגע משחקים חיים. לחץ על "רענן תוצאות חיות" כדי למשוך עדכונים מ-365Scores או בחר מהמשחקים הקרובים למטה.
          </div>
        `}
      </section>

      ${openUpcoming.length ? `
        <section class="space-y-3">
          <h2 class="text-base font-semibold text-ink">משחקים קרובים פתוחים להימור</h2>
          <div class="space-y-3">
            ${openUpcoming.map(m => renderMatchCard(m, member)).join('')}
          </div>
        </section>
      ` : ''}

      ${finishedMatches.length ? `
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <button type="button" onclick="window.__toggleLiveFinished()" class="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1B2330] border border-[#242E3D] hover:border-amber-400/50 text-xs font-bold text-muted hover:text-ink transition inline-flex items-center gap-2">
              <span>🏁 ${ui.showLiveFinished ? 'הסתר משחקים שהסתיימו' : `הצג משחקים שהסתיימו לאחרונה (${finishedMatches.length})`}</span>
              <span>${ui.showLiveFinished ? '▲' : '▼'}</span>
            </button>
          </div>
          ${ui.showLiveFinished ? `
            <div class="space-y-3">
              ${finishedMatches.map(m => renderMatchCard(m, member)).join('')}
            </div>
          ` : ''}
        </section>
      ` : ''}
    </div>
  `;
}


function renderH2HPanel(member) {
  const list = (state.h2hChallenges || []).filter(c => c.challengerUid === member.uid || c.opponentUid === member.uid);
  const activeList = list.filter(c => {
    if (c.status !== 'pending' && c.status !== 'accepted') return false;
    const match = state.matches.find(m => m.id === c.matchId);
    if (!match) return false;
    if (isMatchFinishedOrEnded(match)) return false;
    if (c.status === 'pending' && isMatchStarted(match)) return false;
    return true;
  });
  const displayList = activeList;
  if (!displayList.length) {
    return `
      <section class="card-surface rounded-2xl p-4 border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div class="text-sm sm:text-base font-semibold text-ink">⚔️ יריבויות ואתגרי ראש בראש (H2H)</div>
          <div class="text-xs text-muted font-medium mt-0.5">אין כרגע אתגרים פתוחים. לחץ על <span class="text-amber-300 font-semibold">⚔️ אתגר</span> בכל משחק כדי להזמין חבר — אתגרים שהסתיימו מוסרים אוטומטית.</div>
        </div>
        <span class="px-3 py-1.5 rounded-xl bg-[#10161E] border border-amber-400/30 text-amber-300 text-xs font-semibold whitespace-nowrap self-start sm:self-center">0 אתגרים פעילים</span>
      </section>
    `;
  }

  const actionNeededCount = activeList.filter(c => c.status === 'pending' && c.lastProposerUid !== member.uid).length;

  return `
    <section class="card-surface rounded-2xl p-4 border border-amber-400/25 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-base font-semibold text-ink">⚔️ אתגרי ראש בראש (H2H) ומו״מ</span>
          ${actionNeededCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-semibold animate-pulse">${actionNeededCount} ממתין לתגובתך</span>` : ''}
        </div>
        <span class="text-[11px] text-muted font-bold">לחץ "⚔️ אתגר" על משחק כדי לאתגר חבר</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${displayList.map(ch => {
          const match = state.matches.find(m => m.id === ch.matchId);
          const challenger = state.members.find(m => m.uid === ch.challengerUid);
          const opponent = state.members.find(m => m.uid === ch.opponentUid);
          if (!match || !challenger || !opponent) return '';
          const liveNow = isMatchLiveNow(match);
          const isMyTurn = ch.status === 'pending' && ch.lastProposerUid !== member.uid;
          const isOpp = member.uid === ch.opponentUid;
          const otherMember = member.uid === ch.challengerUid ? opponent : challenger;
          const availOppPicks = ['1', 'X', '2'].filter(p => p !== ch.challengerPick);
          const hist = Array.isArray(ch.negotiationHistory) ? ch.negotiationHistory : [];
         const match365Url = typeof window.build365ScoresMatchUrl === 'function' ? window.build365ScoresMatchUrl(match) : (typeof get365ScoresMatchUrl === 'function' ? get365ScoresMatchUrl(match) : 'https://www.365scores.com/he/football');

          return `
            <div class="rounded-xl bg-[#10161E] border ${isMyTurn ? 'border-amber-400/60' : 'border-[#242E3D]'} p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2 text-xs">
                <a href="${esc(match365Url)}" target="_blank" rel="noopener noreferrer" onclick="return window.__open365Match('${match.id}', event)" class="font-semibold text-ink hover:text-[#00E701] truncate transition inline-flex items-center gap-1" title="פתח משחק ב-365Scores">
                  <span class="truncate">${esc(match.home)} - ${esc(match.away)}</span>
                  <span class="text-[10px] text-sky-300 shrink-0">↗</span>
                </a>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                  ch.status === 'pending' ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                  : liveNow ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 animate-pulse'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                }">
                  ${ch.status === 'pending' ? 'במו״מ' : (liveNow ? `🔴 חי • קופה ${fmtMoney(ch.pot)}` : 'נעול • קופה ' + fmtMoney(ch.pot))}
                </span>
              </div>
              <div class="flex items-center justify-between gap-1.5 text-xs bg-[#1B2330] rounded-lg px-2.5 py-2 border border-[#242E3D]">
                <div class="min-w-0 truncate"><span class="font-semibold text-ink">${esc(challenger.name)}</span> <span class="px-1.5 py-0.5 rounded bg-[#1B2330] text-[#E4E4E7] font-semibold">${esc(ch.challengerPick)}</span></div>
                <span class="text-muted font-semibold text-[11px] shrink-0">VS</span>
                <div class="min-w-0 truncate"><span class="px-1.5 py-0.5 rounded bg-[#1B2330] text-amber-300 font-semibold">${esc(ch.opponentPick)}</span> <span class="font-semibold text-ink">${esc(opponent.name)}</span></div>
              </div>
              ${ch.note ? `<div class="text-[11px] text-amber-200/90 italic">"${esc(ch.note)}"</div>` : ''}
              ${hist.length > 0 ? `
                <div class="flex flex-wrap gap-1 text-[10px] text-muted">
                  ${hist.slice(-3).map(h => {
                    const hm = state.members.find(m => m.uid === h.uid);
                    return `<span class="px-1.5 py-0.5 rounded bg-[#1B2330] border border-[#242E3D]">${esc(hm ? hm.name : '')}: ${fmtMoney(h.stake)}</span>`;
                  }).join(' ➔ ')}
                </div>
              ` : ''}
              ${ch.status === 'pending' ? (
                isMyTurn ? `
                  <div class="space-y-2 pt-1 border-t border-[#242E3D]">
                    ${isOpp ? `
                      <div class="flex items-center gap-1.5 text-[11px]">
                        <span class="text-muted font-bold">הסימון שלך:</span>
                        ${availOppPicks.map(pk => `
                          <button type="button" onclick="window.__setH2HOppPick('${ch.id}', '${pk}')" class="min-w-[40px] min-h-[38px] px-2.5 py-1 rounded-lg font-semibold border ${ch.opponentPick === pk ? 'bg-[#10B981] text-[#0D1117] border-[#10B981]' : 'bg-cream text-ink border-[#242E3D]'}">${pk}</button>
                        `).join('')}
                      </div>
                    ` : ''}
                    <div class="flex flex-wrap items-center gap-1.5">
                      <input id="h2h-counter-${ch.id}" type="number" inputmode="numeric" min="10" max="${Math.max(10, member.balance)}" value="${ch.stake}" class="w-24 min-h-[40px] rounded-lg bg-cream border border-[#242E3D] px-2 py-1.5 text-xs font-semibold text-ink tabular-nums" />
                      <button type="button" onclick="window.__counterH2H('${ch.id}')" class="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1B2330] border border-[#10B981]/40 text-[#E4E4E7] text-xs font-semibold hover:border-[#10B981]">הצע סכום</button>
                      <button type="button" onclick="window.__acceptH2H('${ch.id}')" class="flex-1 min-w-[110px] min-h-[40px] py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">קבל (${fmtMoney(ch.stake)})</button>
                      <button type="button" onclick="window.__declineH2H('${ch.id}')" class="min-h-[40px] px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold hover:bg-rose-500/30">דחה</button>
                    </div>
                  </div>
                ` : `
                  <div class="flex items-center justify-between gap-2 pt-1 border-t border-[#242E3D] text-[11px]">
                    <span class="text-amber-300 font-bold">ממתין לתגובת ${esc(otherMember.name)} על ${fmtMoney(ch.stake)}...</span>
                    <button type="button" onclick="window.__declineH2H('${ch.id}')" class="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:text-rose-200 font-bold shrink-0">בטל הצעה</button>
                  </div>
                `
              ) : ''}
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

const MARKET_HELP = {
  '1x2': 'מי תנצח אחרי 90 דקות: 1 = הקבוצה הראשונה (הביתית), X = תיקו, 2 = האורחת.',
  dc: 'כיסוי של שתי תוצאות מתוך שלוש. למשל 1X = זוכים אם הביתית מנצחת או שיש תיקו.',
  handicap: 'נותנים לקבוצה פתיח או חיסרון. (-1) = צריכה לנצח בשני שערים לפחות. (+1) = מספיק שלא תפסיד.',
  ou25: 'כמה שערים יהיו במשחק. אובר 2.5 = שלושה ומעלה, אנדר 2.5 = שניים או פחות.',
  btts: 'האם כל אחת משתי הקבוצות תבקיע לפחות שער אחד.',
  shots: 'כמה בעיטות יהיו לשחקן. 2+ = שתיים או יותר.',
  score_assist: 'השחקן מבקיע שער או מבשל שער. מספיק אחד מהשניים.',
  scorer: 'השחקן שבחרת מבקיע לפחות שער אחד במשחק.'
};

function renderDashboard(member) {
  const availLeumitRounds = Array.from(new Set(state.matches.filter(m => m.league === 'leumit').map(m => m.round))).sort((a, b) => a - b);
  if (availLeumitRounds.length && !availLeumitRounds.includes(ui.selectedLeumitRound)) {
    ui.selectedLeumitRound = availLeumitRounds[0];
  }
  const availEplRounds = Array.from(new Set(state.matches.filter(m => m.league === 'epl').map(m => m.round))).sort((a, b) => a - b);
  if (availEplRounds.length && !availEplRounds.includes(ui.selectedEplRound)) {
    ui.selectedEplRound = availEplRounds[0];
  }
  const availLaligaRounds = Array.from(new Set(state.matches.filter(m => m.league === 'laliga').map(m => m.round))).sort((a, b) => a - b);
  if (availLaligaRounds.length && !availLaligaRounds.includes(ui.selectedLaligaRound)) {
    ui.selectedLaligaRound = availLaligaRounds[0];
  }
  const availUelRounds = Array.from(new Set(state.matches.filter(m => m.league === 'uel').map(m => m.round))).sort((a, b) => a - b);
  if (availUelRounds.length && !availUelRounds.includes(ui.selectedUelRound)) {
    ui.selectedUelRound = availUelRounds[0];
  }
  const availIlCupRounds = Array.from(new Set(state.matches.filter(m => m.league === 'il_cup').map(m => m.round))).sort((a, b) => a - b);
  if (availIlCupRounds.length && !availIlCupRounds.includes(ui.selectedIlCupRound)) ui.selectedIlCupRound = availIlCupRounds[0];
  const availCdrRounds = Array.from(new Set(state.matches.filter(m => m.league === 'cdr').map(m => m.round))).sort((a, b) => a - b);
  if (availCdrRounds.length && !availCdrRounds.includes(ui.selectedCdrRound)) ui.selectedCdrRound = availCdrRounds[0];
  const availEflCupRounds = Array.from(new Set(state.matches.filter(m => m.league === 'efl_cup').map(m => m.round))).sort((a, b) => a - b);
  if (availEflCupRounds.length && !availEflCupRounds.includes(ui.selectedEflCupRound)) ui.selectedEflCupRound = availEflCupRounds[0];
  const availFaCupRounds = Array.from(new Set(state.matches.filter(m => m.league === 'fa_cup').map(m => m.round))).sort((a, b) => a - b);
  if (availFaCupRounds.length && !availFaCupRounds.includes(ui.selectedFaCupRound)) ui.selectedFaCupRound = availFaCupRounds[0];
  const enabledLeagues = getEnabledLeagues();
  if (ui.selectedLeague !== 'all' && ui.selectedLeague !== 'nba' && ui.selectedLeague !== 'season' && !enabledLeagues.includes(ui.selectedLeague)) {
    ui.selectedLeague = enabledLeagues.length === 1 ? enabledLeagues[0] : 'all';
  }

  let dayFilter = ui.selectedDayFilter || 'today';
  const nowMs = Date.now();
  const todayKey = getJerusalemDateKey(new Date(nowMs));
  const tomorrowKey = getJerusalemDateKey(new Date(nowMs + 86400000));
  const weekEndKey = getJerusalemDateKey(new Date(nowMs + 7 * 86400000));

  const roundMatches = state.matches.filter(m => {
    const lg = m.league || 'ipl';
    if (!enabledLeagues.includes(lg)) return false;
    if (ui.selectedLeague !== 'all' && lg !== ui.selectedLeague) return false;
    // When browsing 'all' by day (today/tomorrow/week), show any active round matching that day
    const enforceRound = ui.selectedLeague !== 'all' || dayFilter === 'all';
    if (enforceRound) {
      if (lg === 'ipl' && m.round !== ui.selectedRound) return false;
      if (lg === 'leumit' && ui.selectedLeumitRound && m.round !== ui.selectedLeumitRound) return false;
      if (lg === 'ucl' && m.round !== ui.selectedUclRound) return false;
      if (lg === 'epl' && ui.selectedEplRound && m.round !== ui.selectedEplRound) return false;
      if (lg === 'laliga' && ui.selectedLaligaRound && m.round !== ui.selectedLaligaRound) return false;
      if (lg === 'uel' && ui.selectedUelRound && m.round !== ui.selectedUelRound) return false;
      if (lg === 'il_cup' && ui.selectedIlCupRound && m.round !== ui.selectedIlCupRound) return false;
      if (lg === 'cdr' && ui.selectedCdrRound && m.round !== ui.selectedCdrRound) return false;
      if (lg === 'efl_cup' && ui.selectedEflCupRound && m.round !== ui.selectedEflCupRound) return false;
      if (lg === 'fa_cup' && ui.selectedFaCupRound && m.round !== ui.selectedFaCupRound) return false;
    }
    return true;
  }).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));

  const matchesByDay = (mode) => roundMatches.filter(m => {
    if (mode === 'all') return true;
    const dk = getJerusalemDateKey(m.kickoffIso);
    if (mode === 'today') return dk === todayKey || m.status === 'live';
    if (mode === 'tomorrow') return dk === tomorrowKey;
    if (mode === 'week') return (dk >= todayKey && dk <= weekEndKey) || m.status === 'live';
    return true;
  });

  const visibleByDay = (mode) => {
    const list = matchesByDay(mode);
    return ui.showFinishedMatches ? list : list.filter(m => !isMatchFinishedOrEnded(m));
  };

  const todayCount = visibleByDay('today').length;
  const tomorrowCount = visibleByDay('tomorrow').length;
  const weekCount = visibleByDay('week').length;
  const allDaysCount = visibleByDay('all').length;

  if (!ui.dayChosen && dayFilter === 'today' && todayCount === 0) {
    dayFilter = tomorrowCount ? 'tomorrow' : weekCount ? 'week' : 'all';
  }
  const rawDayMatches = matchesByDay(dayFilter);
  const activeDayMatches = rawDayMatches.filter(m => !isMatchFinishedOrEnded(m));
  const finishedDayMatches = rawDayMatches.filter(m => isMatchFinishedOrEnded(m));
  const filtered = ui.showFinishedMatches ? [...activeDayMatches, ...finishedDayMatches] : activeDayMatches;

  const approvedCount = state.members.filter(m => m.status === 'approved').length;
  const myRoundBets = state.bets.filter(b => b.uid === member.uid && filtered.some(m => m.id === b.matchId));
  const activeRoundMatches = roundMatches.filter(m => !isMatchFinishedOrEnded(m));
  const featured = activeDayMatches.find(m => m.featured)
    || activeDayMatches[0]
    || activeRoundMatches.find(m => m.featured)
    || activeRoundMatches[0]
    || rawDayMatches[0];
  const featured365Url = featured && typeof get365ScoresMatchUrl === 'function' ? get365ScoresMatchUrl(featured) : 'https://www.365scores.com/he/football';

  return `
    <div class="space-y-5">
      <section class="hero-surface card-surface rounded-2xl p-5 sm:p-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div class="max-w-xl">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B2330] border border-[#10B981]/25 text-[#E4E4E7] text-xs font-medium mb-3">
            <span>${ui.selectedLeague === 'season' ? 'הימורי עונה 2026/27' : ui.selectedLeague === 'nba' ? 'NBA • עונת 2026/27' : ui.selectedLeague === 'all'
              ? `זירת הניחושים המרכזית • עונת 2026/27`
              : ui.selectedLeague === 'leumit'
                ? `מחזור ${ui.selectedLeumitRound} • ליגה לאומית 2026/27`
              : ui.selectedLeague === 'ucl'
                ? `מחזור ${ui.selectedUclRound} • ליגת האלופות 2026/27`
                : ui.selectedLeague === 'epl'
                  ? `מחזור ${ui.selectedEplRound} • פרמייר ליג 2026/27`
                  : ui.selectedLeague === 'laliga'
                    ? `מחזור ${ui.selectedLaligaRound} • לה ליגה 2026/27`
                    : ui.selectedLeague === 'uel'
                      ? `מחזור ${ui.selectedUelRound} • הליגה האירופית 2026/27`
                      : ui.selectedLeague === 'il_cup'
                        ? `סיבוב ${ui.selectedIlCupRound} • גביע המדינה בישראל 2026/27`
                        : ui.selectedLeague === 'cdr'
                          ? `גביע המלך הספרדי 2026/27`
                          : ui.selectedLeague === 'efl_cup'
                            ? `גביע הליגה אנגליה 2026/27`
                            : ui.selectedLeague === 'fa_cup'
                              ? `FA Cup אנגליה 2026/27`
                              : `מחזור ${ui.selectedRound} • ליגת Winner 2026/27`}</span>
          </div>
          <h1 class="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight mb-2">
            סמן חכם. <span class="text-[#E4E4E7]">שמור על הקופה.</span>
          </h1>
          <p class="text-sm text-muted font-medium mb-4">
            הסימונים של החברים מוסתרים עד שריקת הפתיחה של כל משחק בנפרד — אפס העתקות, משחק נטו.
          </p>
          <div class="flex flex-wrap gap-2.5">
            <button onclick="window.__setTab('chat')" class="px-4 py-2.5 rounded-xl bg-cream border border-[#242E3D] text-ink text-sm font-medium hover:border-[#C8185D]">לצ׳אט הקבוצתי</button>
            ${member.balance <= 0 ? `
              <button onclick="window.__openBailout()" class="px-4 py-2.5 rounded-xl rose-btn text-sm font-semibold">שלח בקשת טעינה למנהל</button>
            ` : ''}
          </div>
        </div>

        ${featured ? `
          <div class="w-full lg:w-80 rounded-xl bg-cream border border-[#242E3D] p-4">
            <div class="flex items-center justify-between text-[11px] font-bold text-[#E4E4E7] mb-3">
              <span>המשחק המרכזי</span>
              <span class="text-muted">${esc(getMatchDateLabel(featured))}</span>
            </div>
            <a href="${esc(featured365Url)}" target="_blank" rel="noopener noreferrer" onclick="return window.__open365Match('${featured.id}', event)" title="פתח משחק ב-365Scores" class="block rounded-xl p-1.5 -m-1.5 mb-2 hover:bg-[#1B2330]/70 transition group">
              <div class="flex items-center justify-between gap-2">
                <div class="flex flex-col items-center text-center flex-1">
                  ${renderTeamLogo(featured.home, 'w-11 h-11 mb-1')}
                  <span class="text-xs font-semibold text-ink group-hover:text-[#00E701] transition">${esc(featured.home)}</span>
                </div>
                <div class="flex flex-col items-center gap-0.5">
                  <span class="text-xs font-semibold text-[#E4E4E7]">VS</span>
                  <span class="text-[9px] font-extrabold text-sky-300">365 ↗</span>
                </div>
                <div class="flex flex-col items-center text-center flex-1">
                  ${renderTeamLogo(featured.away, 'w-11 h-11 mb-1')}
                  <span class="text-xs font-semibold text-ink group-hover:text-[#00E701] transition">${esc(featured.away)}</span>
                </div>
              </div>
            </a>
            <div class="grid grid-cols-3 gap-1.5 text-center text-xs font-semibold tabular-nums text-ink">
              <div class="bg-[#1B2330] rounded-lg py-1.5 border border-[#242E3D]">1 • ${featured.odds.home.toFixed(2)}</div>
              <div class="bg-[#1B2330] rounded-lg py-1.5 border border-[#242E3D]">X • ${featured.odds.draw.toFixed(2)}</div>
              <div class="bg-[#1B2330] rounded-lg py-1.5 border border-[#242E3D]">2 • ${featured.odds.away.toFixed(2)}</div>
            </div>
          </div>
        ` : ''}
      </section>

      <div class="bento-stats">
        <div class="card-surface rounded-xl p-3.5">
          <div class="text-xs text-muted font-bold">היתרה שלך</div>
          <div class="text-xl font-semibold text-[#E4E4E7] tabular-nums mt-0.5">${fmtMoney(member.balance)}</div>
        </div>
        <div class="card-surface rounded-xl p-3.5">
          <div class="text-xs text-muted font-bold">סימונים בתצוגה</div>
          <div class="text-xl font-semibold text-ink tabular-nums mt-0.5">${myRoundBets.length}</div>
        </div>
        <div class="card-surface rounded-xl p-3.5">
          <div class="text-xs text-muted font-bold">חברים פעילים</div>
          <div class="text-xl font-semibold text-ink tabular-nums mt-0.5">${approvedCount}</div>
        </div>
        <div class="card-surface rounded-xl p-3.5">
          <div class="text-xs text-muted font-bold">רצף פגיעות</div>
          <div class="text-xl font-semibold text-emerald-300 tabular-nums mt-0.5">${member.streak || 0}</div>
        </div>
      </div>

      <div class="flex items-center gap-2 overflow-x-auto touch-scroll-x pb-1 scrollbar-thin text-xs font-semibold">
        ${[
          ...(enabledLeagues.length > 1 ? [{ id: 'all', label: 'הכול (ווינר)' }] : []),
          { id: 'nba', label: 'NBA' },
          { id: 'season', label: '🏆 הימורי עונה' },
          ...[
            { id: 'ipl', label: 'ליגת העל' },
            { id: 'leumit', label: 'ליגה לאומית' },
            { id: 'ucl', label: 'ליגת האלופות' },
            { id: 'epl', label: 'פרמייר ליג' },
            { id: 'laliga', label: 'לה ליגה' },
            { id: 'uel', label: 'הליגה האירופית' },
            { id: 'il_cup', label: 'גביע המדינה' },
            { id: 'cdr', label: 'גביע המלך' },
            { id: 'efl_cup', label: 'גביע הליגה' },
            { id: 'fa_cup', label: 'FA Cup' }
          ].filter(lg => enabledLeagues.includes(lg.id))
        ].map(lg => `
          <button type="button" onclick="window.__setLeague('${lg.id}')" class="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl whitespace-nowrap transition inline-flex items-center gap-2 ${ui.selectedLeague === lg.id ? 'rose-btn shadow-md' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">
            ${lg.id === 'season' ? '' : renderLeagueIcon(lg.id, lg.id === 'nba' ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0')}
            <span>${lg.label}</span>
          </button>
        `).join('')}
      </div>

      ${ui.selectedLeague === 'season' ? renderSeasonBets(member) : ui.selectedLeague === 'nba' ? renderNbaLeague(member) : `
      <div class="flex items-center gap-1.5 overflow-x-auto touch-scroll-x bg-[#1B2330]/80 border border-[#242E3D] rounded-xl p-2 text-xs font-semibold scrollbar-thin">
        <span class="text-muted px-1 whitespace-nowrap shrink-0">📅 יום:</span>
        ${[
          { id: 'today', label: 'היום', count: todayCount },
          { id: 'tomorrow', label: 'מחר', count: tomorrowCount },
          { id: 'week', label: 'השבוע הקרוב', count: weekCount },
          { id: 'all', label: 'כל הימים', count: allDaysCount }
        ].map(d => `
          <button type="button" onclick="window.__setDayFilter('${d.id}')" class="shrink-0 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition inline-flex items-center gap-1.5 ${dayFilter === d.id ? 'bg-[#10B981] text-[#0D1117] shadow-sm' : 'bg-[#10161E] text-muted border border-[#242E3D] hover:text-ink'}">
            <span>${d.label}</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${dayFilter === d.id ? 'bg-[#0D1117]/20 text-[#0D1117]' : 'bg-[#1B2330] text-ink'}">${d.count}</span>
          </button>
        `).join('')}
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        ${(() => {
          const getRounds = (lg) => Array.from(new Set(state.matches.filter(m => (m.league || 'ipl') === lg).map(m => m.round))).sort((a, b) => a - b);
          const roundTag = (lg, r) => {
            const ms = state.matches.filter(m => (m.league || 'ipl') === lg && m.round === r);
            if (ms.some(m => m.status === 'live')) return ' (חי)';
            if (ms.every(m => m.status === 'finished')) return ' (תוצאות)';
            if (ms.some(m => !isMatchStarted(m))) return ' (פעיל)';
            return ' (קרוב)';
          };
          if (ui.selectedLeague === 'all') {
            const labelText = dayFilter === 'today' ? 'משחקי היום מכל הליגות'
              : dayFilter === 'tomorrow' ? 'משחקי מחר מכל הליגות'
              : dayFilter === 'week' ? 'משחקי השבוע הקרוב מכל הליגות'
              : [
                  enabledLeagues.includes('ipl') ? `ליגת העל מחזור ${ui.selectedRound}` : '',
                  enabledLeagues.includes('leumit') ? `לאומית מחזור ${ui.selectedLeumitRound}` : '',
                  enabledLeagues.includes('ucl') ? `אלופות מחזור ${ui.selectedUclRound}` : '',
                  enabledLeagues.includes('epl') ? `פרמייר ליג מחזור ${ui.selectedEplRound}` : '',
                  enabledLeagues.includes('laliga') ? `לה ליגה מחזור ${ui.selectedLaligaRound}` : '',
                  enabledLeagues.includes('uel') ? `אירופית מחזור ${ui.selectedUelRound}` : ''
                ].filter(Boolean).join(' • ');
            return `<span class="px-3 py-2 rounded-lg text-xs font-medium bg-[#1B2330] border border-[#242E3D] text-muted">${labelText}</span>`;
          }
          if (ui.selectedLeague === 'ipl') {
            return getRounds('ipl').map(r => `<button type="button" onclick="window.__setRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('ipl', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'leumit') {
            return getRounds('leumit').map(r => `<button type="button" onclick="window.__setLeumitRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedLeumitRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('leumit', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'ucl') {
            return getRounds('ucl').map(r => `<button type="button" onclick="window.__setUclRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedUclRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('ucl', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'epl') {
            return getRounds('epl').map(r => `<button type="button" onclick="window.__setEplRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedEplRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('epl', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'laliga') {
            return getRounds('laliga').map(r => `<button type="button" onclick="window.__setLaligaRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedLaligaRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('laliga', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'uel') {
            return getRounds('uel').map(r => `<button type="button" onclick="window.__setUelRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedUelRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">מחזור ${r}${roundTag('uel', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'il_cup') {
            return getRounds('il_cup').map(r => `<button type="button" onclick="window.__setIlCupRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedIlCupRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">סיבוב ${r}${roundTag('il_cup', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'cdr') {
            return getRounds('cdr').map(r => `<button type="button" onclick="window.__setCdrRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedCdrRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">שלב ${r}${roundTag('cdr', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'efl_cup') {
            return getRounds('efl_cup').map(r => `<button type="button" onclick="window.__setEflCupRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedEflCupRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">רבע גמר${roundTag('efl_cup', r)}</button>`).join('');
          }
          if (ui.selectedLeague === 'fa_cup') {
            return getRounds('fa_cup').map(r => `<button type="button" onclick="window.__setFaCupRound(${r})" class="min-h-[36px] px-3.5 py-2 rounded-lg text-xs font-semibold transition ${ui.selectedFaCupRound === r ? 'bg-[#10B981] text-[#0D1117]' : 'bg-[#1B2330] text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">סיבוב ${r}${roundTag('fa_cup', r)}</button>`).join('');
          }
          return '';
        })()}
        <button type="button" onclick="window.__syncLive()" class="min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 hover:bg-emerald-500/20 inline-flex items-center gap-2">
          <span class="rs-live-dot"></span>
          <span data-sync-age>${(workerSyncState.loading || espnSyncState.loading) ? 'מסנכרן...' : formatSyncAgeLabel()}</span>
        </button>
        ${finishedDayMatches.length > 0 ? `
          <button id="toggle-finished-matches-btn" type="button" onclick="window.__toggleFinishedMatches()" class="min-h-[38px] px-3 py-2 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 ${ui.showFinishedMatches ? 'bg-amber-500/20 text-amber-200 border border-amber-400/45' : 'bg-[#1B2330] text-muted border border-[#242E3D] hover:text-ink hover:border-amber-400/40'}">
            <span>${ui.showFinishedMatches ? '✕ הסתר שהסתיימו' : '🏁 הצג שהסתיימו'}</span>
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${ui.showFinishedMatches ? 'bg-amber-400 text-[#0F212E]' : 'bg-[#0F212E] text-ink'}">${finishedDayMatches.length}</span>
          </button>
        ` : ''}
      </div>

      ${renderH2HPanel(member)}

      <div class="space-y-3">
        ${filtered.length === 0 ? `
          <div class="card-surface rounded-xl p-8 text-center space-y-3">
            <div class="text-sm text-muted font-bold">
              ${finishedDayMatches.length > 0
                ? `כל ${finishedDayMatches.length} המשחקים בתצוגה זו כבר הסתיימו והוסתרו אוטומטית.`
                : (dayFilter === 'today' ? 'אין משחקים פעילים להיום בסינון הנוכחי.' : 'אין משחקים פעילים תואמים לסינון זה.')}
            </div>
            <div class="flex flex-wrap items-center justify-center gap-2">
              ${dayFilter !== 'all' && allDaysCount > 0 ? `
                <button type="button" onclick="window.__setDayFilter('all')" class="gold-btn min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold">הצג את כל הימים (${allDaysCount})</button>
              ` : ''}
              ${finishedDayMatches.length > 0 ? `
                <button type="button" onclick="window.__toggleFinishedMatches()" class="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B2330] border border-[#242E3D] hover:border-amber-400/50 text-ink text-xs font-bold">🏁 הצג תוצאות שהסתיימו (${finishedDayMatches.length})</button>
              ` : ''}
            </div>
          </div>
        ` : filtered.map(m => renderMatchCard(m, member)).join('')}
      </div>
      ${ui.selectedLeague === 'all' ? renderNbaInAll(dayFilter) : ''}
      `}
    </div>
  `;
}

function renderLiveStatsStrip(match) {
  if (!match) return '';
  const st = match.liveStats;
  const evs = Array.isArray(match.keyEvents) ? match.keyEvents.slice(-8) : [];
  if (!st && !evs.length) return '';
  if (!st || st.cardsOnly || match.status === 'finished') {
    const hasReds = st && (Number(st.redCardsHome || 0) > 0 || Number(st.redCardsAway || 0) > 0);
    if (!evs.length && !hasReds) return '';
    return `
      <div class="mt-3 pt-2.5 border-t border-[#242E3D]/80 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-muted">
        ${hasReds ? `<span class="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200">🟥 אדומים: ${st.redCardsHome ?? 0} - ${st.redCardsAway ?? 0}</span>` : ''}
        ${evs.map(e => `<span class="px-2 py-0.5 rounded bg-[#1B2330] border border-[#242E3D] text-ink">${e.type === 'red' ? '🟥' : '⚽'} ${esc(e.clock || '')} ${esc(e.text || '')}</span>`).join('')}
      </div>
    `;
  }
  const domH = Math.max(15, Math.min(85, Math.round(Number(st.homeDomPct ?? computeMatchDominancePct(st)))));
  const domA = 100 - domH;
  const domLeader = domH >= 54
    ? `${esc(match.home)} שולטת (${domH}%)`
    : domA >= 54
      ? `${esc(match.away)} שולטת (${domA}%)`
      : 'משחק מאוזן (50% - 50%)';
  return `
    <div class="mt-3 pt-2.5 border-t border-[#242E3D]/80 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold">
        <span class="text-emerald-300">📊 ${domLeader}</span>
        <span class="text-muted tabular-nums">החזקה ${st.possessionHome ?? 50}% — ${st.possessionAway ?? 50}%</span>
      </div>
      <div class="w-full h-2 rounded-full bg-[#10161E] overflow-hidden flex border border-[#242E3D]">
        <div class="h-full bg-gradient-to-l from-emerald-400 to-emerald-600 transition-all duration-500" style="width:${domH}%"></div>
        <div class="h-full bg-gradient-to-r from-sky-400 to-sky-600 transition-all duration-500" style="width:${domA}%"></div>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-[11px] font-bold text-muted tabular-nums">
        <span class="px-2 py-0.5 rounded bg-[#10161E] border border-[#242E3D]">🎯 למסגרת: <span class="text-ink">${st.shotsOnTargetHome ?? 0} - ${st.shotsOnTargetAway ?? 0}</span></span>
        <span class="px-2 py-0.5 rounded bg-[#10161E] border border-[#242E3D]">👟 בעיטות: <span class="text-ink">${st.shotsHome ?? 0} - ${st.shotsAway ?? 0}</span></span>
        <span class="px-2 py-0.5 rounded bg-[#10161E] border border-[#242E3D]">🚩 קרנות: <span class="text-ink">${st.cornersHome ?? 0} - ${st.cornersAway ?? 0}</span></span>
        ${(st.dangerousAttacksHome || st.dangerousAttacksAway) ? `<span class="px-2 py-0.5 rounded bg-[#10161E] border border-[#242E3D]">🔥 מסוכנות: <span class="text-ink">${st.dangerousAttacksHome ?? 0} - ${st.dangerousAttacksAway ?? 0}</span></span>` : ''}
        ${(st.redCardsHome > 0 || st.redCardsAway > 0) ? `<span class="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200">🟥 אדומים: ${st.redCardsHome ?? 0} - ${st.redCardsAway ?? 0}</span>` : ''}
      </div>
      ${evs.length ? `
        <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-muted">
          ${evs.map(e => `<span class="px-2 py-0.5 rounded bg-[#1B2330] border border-[#242E3D] text-ink">${e.type === 'red' ? '🟥' : '⚽'} ${esc(e.clock || '')} ${esc(e.text || '')}</span>`).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderMatchCard(match, member) {
  const started = isMatchStarted(match);
  const liveNow = isMatchLiveNow(match);
  const endedPending = isMatchEndedPendingResult(match);
  const matchBets = state.bets.filter(b => b.matchId === match.id);
  const myBets = matchBets.filter(b => b.uid === member.uid);
  const intelOpen = Boolean(ui.expandedIntel[match.id]);

  const standingsPool = getStandingsList(match.league || 'ipl');
  const homeStanding = standingsPool.find(s => s.team === match.home);
  const awayStanding = standingsPool.find(s => s.team === match.away);

  const uniqueBetters = Array.from(new Set(matchBets.map(b => b.uid)))
    .map(uid => state.members.find(m => m.uid === uid))
    .filter(Boolean);

  const lg = match.league || 'ipl';
  const isLeumit = lg === 'leumit';
  const isUcl = lg === 'ucl';
  const isEpl = lg === 'epl';
  const isLaliga = lg === 'laliga';
  const isUel = lg === 'uel';
  const isIlCup = lg === 'il_cup';
  const isCdr = lg === 'cdr';
  const isEflCup = lg === 'efl_cup';
  const isFaCup = lg === 'fa_cup';
  const lgBadgeCls = isIlCup
    ? 'bg-[#0F2A4A] text-[#93C5FD] border-[#3B82F6]/40'
    : isCdr
      ? 'bg-[#45121B] text-[#FCA5A5] border-[#EF4444]/40'
      : isEflCup
        ? 'bg-[#0F332B] text-[#6EE7B7] border-[#10B981]/40'
        : isFaCup
          ? 'bg-[#2E103B] text-[#E9D5FF] border-[#A855F7]/40'
          : isUel
            ? 'bg-[#3B210B] text-[#FDBA74] border-[#F97316]/35'
            : isLaliga
              ? 'bg-[#3B1522] text-[#FDA4AF] border-[#F43F5E]/35'
              : isEpl
                ? 'bg-[#241647] text-[#C4B5FD] border-[#8B5CF6]/35'
                : isLeumit
                  ? 'bg-[#122D27] text-[#5EEAD4] border-[#14B8A6]/40'
                : isUcl
                  ? 'bg-[#1B2330] text-[#E2E8F0] border-[#2B374A]'
                  : 'bg-[#1B2330] text-[#E4E4E7] border-[#10B981]/20';
  const lgLabel = isIlCup ? 'גביע המדינה' : isCdr ? 'גביע המלך' : isEflCup ? 'גביע הליגה' : isFaCup ? 'FA Cup' : isUel ? 'הליגה האירופית' : isLaliga ? 'לה ליגה' : isEpl ? 'פרמייר ליג' : isUcl ? 'ליגת האלופות' : isLeumit ? 'ליגה לאומית' : 'ליגת העל';
  const borderClr = isIlCup ? 'border-r-[#3B82F6]' : isCdr ? 'border-r-[#EF4444]' : isEflCup ? 'border-r-[#10B981]' : isFaCup ? 'border-r-[#A855F7]' : isUel ? 'border-r-[#F97316]' : isLaliga ? 'border-r-[#F43F5E]' : isEpl ? 'border-r-[#A78BFA]' : isUcl ? 'border-r-[#60A5FA]' : isLeumit ? 'border-r-[#14B8A6]' : 'border-r-[#10B981]';

  const homeReds = Number((match.liveStats && match.liveStats.redCardsHome) || 0);
  const awayReds = Number((match.liveStats && match.liveStats.redCardsAway) || 0);
  const redBadge = (count) => count > 0 ? `<span class="inline-flex items-center px-1 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black leading-none shadow-sm" title="כרטיס אדום">🟥${count > 1 ? count : ''}</span>` : '';
  const match365Url = typeof get365ScoresMatchUrl === 'function' ? get365ScoresMatchUrl(match) : 'https://www.365scores.com/he/football';

  return `
    <div class="card-surface rounded-xl p-3.5 sm:p-4 border-r-4 ${borderClr} transition" data-match-card="${match.id}">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold text-muted">
          <span class="px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${lgBadgeCls}">${lgLabel}</span>
          <span>${esc(getMatchDateLabel(match))}</span>
          ${match.stadium ? `<span class="hidden sm:inline">•</span><span class="hidden sm:inline">${esc(match.stadium)}</span>` : ''}
          <a href="${esc(match365Url)}" target="_blank" rel="noopener noreferrer" onclick="return window.__open365Match('${match.id}', event)" title="צפה במשחק ישירות ב-365Scores" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-sky-200 hover:bg-sky-500/25 hover:text-white text-[10px] font-extrabold transition">
            <span>365Scores</span>
            <span>↗</span>
          </a>
        </div>
        <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          ${match.status === 'finished'
            ? `<span class="px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 text-xs font-extrabold tabular-nums">הסתיים ${match.homeScore}:${match.awayScore}</span>`
            : match.postponed
              ? `<span class="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/35 text-xs font-extrabold">נדחה</span>`
              : liveNow
                ? `<span data-live-clock="${match.id}" class="px-2.5 py-1 rounded-md bg-rose-600/20 text-rose-200 border border-rose-500/50 text-xs font-black tabular-nums animate-pulse">🔴 חי ${esc(getLiveClockLabel(match, true))} • ${match.homeScore ?? 0}:${match.awayScore ?? 0}</span>`
                : endedPending
                  ? `<span class="px-2.5 py-0.5 rounded-md bg-[#0F212E] text-muted border border-[#2F4553] text-xs font-bold">הסתיים • ממתין לתוצאה</span>`
                  : started
                    ? `<span class="px-2.5 py-0.5 rounded-md bg-[#00E701]/15 text-[#00E701] border border-[#00E701]/35 text-xs font-extrabold">החל — ההימורים נחשפו</span>`
                    : `<span class="px-2.5 py-0.5 rounded-md bg-[#0F212E] border border-[#2F4553] text-muted text-xs font-bold">נחשף בשריקה</span>`
          }
          ${(() => {
            const oddsStage = getMatchOddsStage(match);
            if (oddsStage === 'early') {
              return `<span class="px-2 py-0.5 rounded-md bg-[#0F212E] text-muted border border-[#2F4553] text-[11px] font-bold" title="משחק רחוק — היחס יתעדכן אוטומטית 72 שעות לפני הפתיחה">🕒 יחס מקדים</span>`;
            }
            if (oddsStage === 'prematch_sharp') {
              return `<span class="px-2 py-0.5 rounded-md bg-[#1475E1]/20 text-sky-200 border border-[#1475E1]/40 text-[11px] font-bold" title="המשחק מתקרב (עד 72 שעות) — יחסי ווינר + שקלול חיסורים">⚡ יחס מעודכן</span>`;
            }
            return '';
          })()}
          ${(match.injuryImpact && (Number(match.injuryImpact.homeLevel || 0) > 0 || Number(match.injuryImpact.awayLevel || 0) > 0))
            ? `<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/35 text-[11px] font-semibold" title="היחסים עודכנו דינמית בעקבות פציעות/חיסורים">🏥 פציעות</span>`
            : ''}
          <button type="button" onclick="window.__toggleIntel('${match.id}')" class="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F212E] border border-[#2F4553] text-xs font-bold text-ink hover:border-[#FFDF1B]/60 transition">
            ${intelOpen ? 'סגור ▲' : 'מידע ▼'}
          </button>
        </div>
      </div>

      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <a href="${esc(match365Url)}" target="_blank" rel="noopener noreferrer" onclick="return window.__open365Match('${match.id}', event)" title="לחץ לפתיחת המשחק ב-365Scores" class="grid grid-cols-[1fr_auto_1fr] sm:flex sm:items-center sm:justify-start gap-2 sm:gap-4 flex-1 min-w-0 items-center rounded-xl p-1.5 -m-1.5 hover:bg-[#0F212E]/65 transition group cursor-pointer" data-365-link="${match.id}">
          <div class="flex flex-col sm:flex-row items-center text-center sm:text-right gap-1.5 sm:gap-2.5 min-w-0 sm:flex-1 sm:max-w-[220px]">
            ${renderTeamLogo(match.home, 'w-9 h-9 sm:w-10 sm:h-10 shrink-0')}
            <div class="min-w-0 w-full">
              <div class="flex items-center justify-center sm:justify-start gap-1 flex-wrap">
                <span class="text-xs sm:text-base font-black text-white group-hover:text-[#00E701] transition leading-tight break-words sm:truncate">${esc(match.home)}</span>
                ${redBadge(homeReds)}
                <span class="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-[#00E701]/15 text-[#00E701] border border-[#00E701]/30 text-[10px] font-extrabold shrink-0">בית</span>
              </div>
              ${homeStanding ? `<div class="text-[10px] sm:text-[11px] text-muted font-bold truncate mt-0.5">מקום ${homeStanding.pos} • ${homeStanding.pts} נק׳</div>` : ''}
            </div>
          </div>
          <div class="flex flex-col items-center gap-0.5 shrink-0">
            <div class="text-xs font-black text-[#FFDF1B] bg-[#0F212E] border border-[#2F4553] group-hover:border-sky-400/60 px-2.5 py-1.5 rounded-lg tabular-nums text-center transition">${liveNow || match.status === 'finished' ? `${match.homeScore ?? 0} : ${match.awayScore ?? 0}` : 'VS'}</div>
          </div>
          <div class="flex flex-col sm:flex-row items-center text-center sm:text-right gap-1.5 sm:gap-2.5 min-w-0 sm:flex-1 sm:max-w-[220px]">
            ${renderTeamLogo(match.away, 'w-9 h-9 sm:w-10 sm:h-10 shrink-0')}
            <div class="min-w-0 w-full">
              <div class="flex items-center justify-center sm:justify-start gap-1 flex-wrap">
                <span class="text-xs sm:text-base font-black text-white group-hover:text-[#00E701] transition leading-tight break-words sm:truncate">${esc(match.away)}</span>
                ${redBadge(awayReds)}
                <span class="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-extrabold shrink-0">חוץ</span>
              </div>
              ${awayStanding ? `<div class="text-[10px] sm:text-[11px] text-muted font-bold truncate mt-0.5">מקום ${awayStanding.pos} • ${awayStanding.pts} נק׳</div>` : ''}
            </div>
          </div>
        </a>

        <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto">
          <div class="grid grid-cols-3 gap-1.5 sm:gap-2 text-center tabular-nums w-full sm:w-auto">
            ${['1', 'X', '2'].map(pk => {
              const dyn = getDynamicOdds(match);
              const val = pk === '1' ? dyn.home : pk === 'X' ? dyn.draw : dyn.away;
              const tr = pk === '1' ? dyn.trends.home : pk === 'X' ? dyn.trends.draw : dyn.trends.away;
              const openVal = pk === '1' ? dyn.opening.home : pk === 'X' ? dyn.opening.draw : dyn.opening.away;
              const arrow = tr === 'up'
                ? `<span class="text-[#00E701] text-[10px] mr-0.5" title="עלה מ-${openVal.toFixed(2)}">▲</span>`
                : tr === 'down'
                  ? `<span class="text-rose-400 text-[10px] mr-0.5" title="ירד מ-${openVal.toFixed(2)}">▼</span>`
                  : '';
              const tip = tr ? `נפתח ב-${openVal.toFixed(2)} ו${tr === 'up' ? 'עלה' : 'ירד'} ל-${val.toFixed(2)} • לחץ לקומבו` : 'לחץ להוספה לקומבו';
              const inCombo = ui.parlayLegs.some(l => l.matchId === match.id && l.market === '1x2' && l.pick === pk);
              const canCombo = !started && !endedPending && !match.postponed && match.status !== 'finished';
              if (canCombo) {
                return `<button type="button" onclick="window.__quickAddCombo('${match.id}', '${pk}')" title="${tip}" class="stake-odds-pill flex flex-col items-center justify-center ${inCombo ? 'active' : ''}"><span class="stake-odds-label">${pk}</span><span class="stake-odds-num">${val.toFixed(2)}${arrow}</span></button>`;
              }
              if (liveNow && match.status !== 'finished' && !endedPending && !match.postponed) {
                return `<button type="button" onclick="window.__openBetModal('${match.id}', false, '${pk}')" data-live-odds="${match.id}:${pk}" title="הימור חי מהיר על ${pk}" class="stake-odds-pill flex flex-col items-center justify-center border-rose-500/40"><span class="stake-odds-label">${pk}</span><span class="stake-odds-num">${val.toFixed(2)}${arrow}</span></button>`;
              }
              return `<div class="stake-odds-pill flex flex-col items-center justify-center opacity-75"><span class="stake-odds-label">${pk}</span><span class="stake-odds-num">${val.toFixed(2)}${arrow}</span></div>`;
            }).join('')}
          </div>
          ${match.status !== 'finished' && !endedPending && !match.postponed && (!started || liveNow) ? `
            <div class="flex items-center gap-1.5 w-full sm:w-auto">
              ${!started ? `
                <button type="button" onclick="window.__openH2HModal('${match.id}')" class="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#0F212E] border border-[#FFDF1B]/45 text-[#FFDF1B] hover:bg-[#213743] font-extrabold text-xs whitespace-nowrap transition" title="זרוק אתגר ראש בראש לחבר">
                  ⚔️ אתגר
                </button>
                <button type="button" onclick="window.__openBetModal('${match.id}', true)" class="min-h-[42px] px-2.5 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-white hover:border-[#00E701]/60 font-extrabold text-xs whitespace-nowrap transition" title="הוסף משחק זה לטופס קומבו">
                  ${ui.parlayLegs.some(l => l.matchId === match.id) ? '✓ בקומבו' : '+ קומבו'}
                </button>
              ` : ''}
              <button type="button" onclick="window.__openBetModal('${match.id}')" class="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-xl ${liveNow ? 'bg-gradient-to-b from-rose-500 to-rose-700 hover:brightness-110 text-white shadow-lg shadow-rose-900/40' : 'rose-btn'} font-black text-xs sm:text-sm whitespace-nowrap">
                ${liveNow ? '🔴 הימור חי' : (myBets.length > 0 ? 'ערוך / הוסף' : 'שלח הימור')}
              </button>
            </div>
          ` : (endedPending ? `<span class="px-3 py-2 rounded-xl bg-[#0F212E] border border-[#2F4553] text-muted text-xs font-bold whitespace-nowrap">ההימורים נסגרו</span>` : '')}
        </div>
      </div>

      ${(liveNow && (match.liveStats || (Array.isArray(match.keyEvents) && match.keyEvents.length))) || (match.status === 'finished' && Array.isArray(match.keyEvents) && match.keyEvents.length) ? renderLiveStatsStrip(match) : ''}

      ${intelOpen ? `
        <div class="mt-4 pt-3 border-t border-[#242E3D] bg-[#151B24]/80 rounded-xl p-3.5 text-xs space-y-2.5">
          <div class="font-bold text-ink">${esc(match.intel || 'נתוני עונת 2026/27')}</div>
          ${(match.injuryImpact && (Number(match.injuryImpact.homeLevel || 0) > 0 || Number(match.injuryImpact.awayLevel || 0) > 0)) ? `
            <div class="bg-amber-500/10 border border-amber-400/30 rounded-lg p-2.5 text-[11px] text-amber-200 space-y-1">
              <div class="font-semibold">🏥 עדכון פציעות וחיסורים (היחסים שוקללו אוטומטית):</div>
              ${Number(match.injuryImpact.homeLevel || 0) > 0 ? `<div>• ${esc(match.home)}: רמת פציעות ${match.injuryImpact.homeLevel}/3 ${match.injuryImpact.homeNote ? '— ' + esc(match.injuryImpact.homeNote) : ''}</div>` : ''}
              ${Number(match.injuryImpact.awayLevel || 0) > 0 ? `<div>• ${esc(match.away)}: רמת פציעות ${match.injuryImpact.awayLevel}/3 ${match.injuryImpact.awayNote ? '— ' + esc(match.injuryImpact.awayNote) : ''}</div>` : ''}
            </div>
          ` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${[homeStanding, awayStanding].filter(Boolean).map(st => `
              <div class="bg-[#1B2330] border border-[#242E3D] rounded-lg p-2.5">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="font-semibold text-ink">${esc(st.team)}</span>
                  <span class="text-muted font-bold tabular-nums">שערים ${st.gf}:${st.ga}</span>
                </div>
                <div class="flex items-center gap-1">
                  <span class="text-muted ml-1">רצף אחרון:</span>
                  ${st.form.map(f => `<span class="w-5 h-5 rounded flex items-center justify-center font-semibold text-[10px] ${f === 'נ' ? 'bg-emerald-500/20 text-emerald-200' : f === 'ת' ? 'bg-[#10B981]/20 text-[#F4F4F5]' : 'bg-rose-500/20 text-rose-200'}">${f}</span>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${myBets.length > 0 ? `
        <div class="mt-3 pt-3 border-t border-[#242E3D] space-y-1.5">
          <div class="text-[11px] font-semibold text-[#E4E4E7]">ההימורים שלך במשחק:</div>
          <div class="flex flex-wrap gap-2">
            ${myBets.map(b => {
              const coInfo = (!b.settled && liveNow) ? getCashOutDetails(b, match) : null;
              const coVal = coInfo ? coInfo.value : 0;
              const propHit = Boolean(coInfo && (coInfo.scorerHit || coInfo.shotsHit));
              let shotsTag = '';
              if (b.market === 'shots' && match.playerShots) {
                const parsedSh = parseShotsPick(b.pick);
                const curSh = getPlayerShotsInMatch(match, parsedSh.player);
                if (curSh !== null) {
                  shotsTag = curSh >= parsedSh.line
                    ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[10px] font-extrabold">🎯 ${curSh}/${parsedSh.line} תפס!</span>`
                    : `<span class="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[10px] font-extrabold tabular-nums">🎯 ${curSh}/${parsedSh.line} בעיטות</span>`;
                }
              }
              return `
              <div class="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-[#1B2330] border ${propHit ? 'border-emerald-400/70 bg-emerald-950/30' : 'border-[#10B981]/25'} text-xs font-bold">
                <span class="text-ink">${esc(b.label)}</span>
                <span class="text-[#E4E4E7] tabular-nums">(${fmtMoney(b.stake)} × ${b.odds.toFixed(2)})</span>
                ${coInfo && coInfo.scorerHit ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[10px] font-extrabold">⚽ כבש!</span>` : ''}
                ${shotsTag}
                ${b.cashedOut
                  ? `<span class="font-semibold text-emerald-300">נמשך ${fmtMoney(b.payout)}</span>`
                  : b.settled
                    ? `<span class="font-semibold ${b.won ? 'text-emerald-300' : 'text-rose-300'}">${b.won ? `+${fmtMoney(b.payout)}` : 'הפסד'}</span>`
                    : ''}
                ${coVal > 0 ? `<button type="button" onclick="window.__cashOutBet('${b.id}')" data-cashout-bet="${b.id}" data-last-val="${coInfo.valueExact}" class="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold tabular-nums transition inline-flex items-center gap-1.5"><span>Cash Out ${coInfo.valueExact.toFixed(1)} ₪</span><span class="px-1 py-0.5 rounded text-[10px] ${coInfo.profitPct >= 0 ? 'bg-emerald-950/60 text-emerald-200' : 'bg-rose-950/60 text-rose-200'}">${coInfo.profitPct >= 0 ? '+' : ''}${coInfo.profitPct}% • ${coInfo.winProbPct}%</span></button>` : ''}
                ${!started ? `<button type="button" onclick="window.__cancelBet('${b.id}')" class="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:text-rose-100 text-base font-bold leading-none" title="בטל הימור" aria-label="בטל הימור">&times;</button>` : ''}
              </div>
            `;}).join('')}
          </div>
        </div>
      ` : ''}

      ${!started ? (uniqueBetters.length > 0 ? `
        <div class="mt-3 pt-2.5 border-t border-[#242E3D] flex flex-wrap gap-1.5 text-xs font-bold">
          ${uniqueBetters.map(u => `<span class="px-2 py-0.5 rounded bg-cream border border-[#242E3D] text-ink">${esc(u.name)} הימר</span>`).join('')}
        </div>
      ` : '') : ''}
    </div>
  `;
}

function renderBetModal() {
  const member = getActiveMember();
  const match = state.matches.find(m => m.id === ui.selectedBetMatchId);
  if (!member || !match) return;
  const markets = getMarketOptions(match);
  const opts = markets[ui.draftMarket] || [];
  const chosen = opts.find(o => o.pick === ui.draftPick);
  const existingBet = state.bets.find(b => b.uid === member.uid && b.matchId === match.id && b.market === ui.draftMarket && !b.settled);
  const maxAvailable = (member.balance || 0) + (existingBet ? existingBet.stake : 0);
  const potential = chosen ? Math.round((Number(ui.draftStake) || 0) * chosen.odds) : 0;

  const root = document.getElementById('modal-root');
  const prevBodyScroll = (root && root.querySelector('.bet-modal-body')) ? root.querySelector('.bet-modal-body').scrollTop : 0;
  const prevPicksScroll = (root && root.querySelector('.bet-modal-picks')) ? root.querySelector('.bet-modal-picks').scrollTop : 0;
  root.innerHTML = `
    <div onclick="if(event.target===this) window.__closeModal()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-end sm:items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true">
      <div class="card-surface modal-panel rounded-2xl max-w-lg w-full flex flex-col overflow-hidden shadow-xl">
        <div class="flex items-start justify-between gap-2 p-4 pb-3 border-b border-[#2F4553]/70 shrink-0 bg-[#1A2C38]">
          <div class="min-w-0">
            <h3 class="text-base sm:text-lg font-bold text-ink leading-snug">${esc(match.home)} נגד ${esc(match.away)}</h3>
            <div class="text-xs text-muted font-bold mt-0.5">יתרה זמינה: <span class="text-[#00E701] tabular-nums font-bold">${fmtMoney(maxAvailable)}</span></div>
            ${existingBet ? `<div class="text-[11px] font-bold text-amber-300 mt-0.5">כבר יש הימור פתוח בשוק זה (${fmtMoney(existingBet.stake)}) — שליחה תחליף אותו</div>` : ''}
          </div>
          <button type="button" onclick="window.__closeModal()" aria-label="סגור" class="modal-close-btn shrink-0">&times;</button>
        </div>

        <div class="bet-modal-body flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] sm:text-xs font-semibold">
          ${[
            { id: '1x2', label: '1 / X / 2' },
            { id: 'dc', label: 'דאבל צ׳אנס' },
            { id: 'handicap', label: 'יתרון (-1/+1)' },
            { id: 'ou25', label: 'אובר/אנדר' },
            { id: 'btts', label: 'שתי הקבוצות' },
            { id: 'shots', label: 'בעיטות שחקן' },
            { id: 'score_assist', label: 'מבקיע/מבשל' },
            { id: 'scorer', label: 'כובש שער' }
          ].map(m => `
            <button type="button" onclick="window.__setDraftMarket('${m.id}')" class="min-h-[40px] py-2 px-1.5 rounded-lg border transition ${ui.draftMarket === m.id ? 'rose-btn border-[#00E701]' : 'bg-cream border-[#2F4553] text-ink'}">${m.label}</button>
          `).join('')}
        </div>
        <div class="rounded-lg bg-[#1B2330] border border-[#242E3D] px-3 py-2 text-[11px] text-muted font-semibold leading-relaxed">ℹ️ ${MARKET_HELP[ui.draftMarket] || ''}</div>

        ${ui.draftMarket === 'shots' ? (() => {
          const grouped = [];
          const seen = new Map();
          opts.forEach(o => {
            const key = o.player + '||' + o.team;
            if (!seen.has(key)) {
              const row = { player: o.player, team: o.team, avg: o.avg, lines: {} };
              seen.set(key, row);
              grouped.push(row);
            }
            seen.get(key).lines[o.line] = o;
          });
          return `
            <div class="bet-modal-picks max-h-60 overflow-y-auto overflow-x-auto scrollbar-thin rounded-xl border border-[#242E3D] bg-[#1B2330]">
              <div class="text-[10px] text-muted font-bold px-3 py-1.5 border-b border-[#242E3D] bg-cream">
                היחסים מותאמים אוטומטית לממוצע הבעיטות של השחקן מול ההגנה של היריבה
              </div>
              <table class="w-full text-right text-xs">
                <thead class="bg-cream text-muted font-semibold border-b border-[#242E3D]">
                  <tr>
                    <th class="py-2 px-2.5">שחקן</th>
                    <th class="py-2 px-1.5 text-center">2+</th>
                    <th class="py-2 px-1.5 text-center">3+</th>
                    <th class="py-2 px-1.5 text-center">4+</th>
                    <th class="py-2 px-1.5 text-center">5+</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#242E3D]">
                  ${grouped.map(g => `
                    <tr>
                      <td class="py-2 px-2.5">
                        <div class="font-semibold text-ink leading-tight">${esc(g.player)}</div>
                        <div class="text-[10px] text-muted font-bold">${esc(g.team)} • ממוצע ${g.avg}</div>
                      </td>
                      ${[2, 3, 4, 5].map(ln => {
                        const cell = g.lines[ln];
                        if (!cell) return `<td class="py-1.5 px-1 text-center text-muted">—</td>`;
                        const isActive = ui.draftPick === cell.pick;
                        return `
                          <td class="py-1.5 px-1 text-center">
                            <button type="button" data-pick="${esc(cell.pick)}" onclick="window.__setDraftPick(this.dataset.pick)" class="w-full min-h-[40px] py-1.5 px-1 rounded-md border font-semibold tabular-nums transition ${isActive ? 'rose-btn border-[#00E701]' : 'bg-cream border-[#2F4553] text-[#E4E4E7] hover:border-[#FFDF1B]'}">
                              ${cell.odds.toFixed(2)}
                            </button>
                          </td>
                        `;
                      }).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
        })() : `
          <div class="bet-modal-picks space-y-2 max-h-56 overflow-y-auto scrollbar-thin">
            ${opts.map(o => `
              <button type="button" data-pick="${esc(o.pick)}" onclick="window.__setDraftPick(this.dataset.pick)" class="w-full odds-btn ${ui.draftPick === o.pick ? 'active' : ''} rounded-lg px-3.5 py-2.5 flex items-center justify-between text-sm font-medium">
                <span>${esc(o.label)}</span>
                <span class="odds-val tabular-nums text-[#E4E4E7]">${o.odds.toFixed(2)}</span>
              </button>
            `).join('')}
          </div>
        `}

        ${!isMatchStarted(match) ? `
          <div class="flex rounded-xl bg-cream p-1 border border-[#2F4553] text-xs font-bold gap-1">
            <button type="button" onclick="window.__setBetModalComboMode(false)" class="flex-1 min-h-[40px] py-1.5 rounded-lg transition ${!ui.betModalComboMode ? 'rose-btn' : 'text-muted hover:text-ink'}">הימור רגיל</button>
            <button type="button" onclick="window.__setBetModalComboMode(true)" class="flex-1 min-h-[40px] py-1.5 rounded-lg transition ${ui.betModalComboMode ? 'bg-[#10B981] text-[#0D1117] font-semibold' : 'text-muted hover:text-[#E4E4E7]'}">הוספה לקומבו</button>
          </div>
        ` : ''}

        ${ui.betModalComboMode ? `
          <div class="rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 p-3 text-xs text-[#F4F4F5] font-bold">
            בחר שוק וסימון למעלה ולחץ <strong>+ הוסף לטופס קומבו</strong>. את סכום ההימור קובעים בטופס הקומבו עצמו (חובה לפגוע בכל המשחקים).
          </div>
        ` : `
        <div>
          <label class="block text-xs font-semibold text-muted mb-1.5">סכום השקעה מהקופה (₪)</label>
          <div class="flex flex-wrap gap-1.5 mb-2">
            ${[50, 100, 250, 500].map(amt => `
              <button type="button" onclick="window.__setDraftStake(${amt})" class="min-h-[40px] px-3 py-1.5 rounded-lg bg-cream border border-[#2F4553] text-xs font-semibold text-ink hover:border-[#00E701] tabular-nums">${amt} ₪</button>
            `).join('')}
            <button type="button" onclick="window.__setDraftStake(${maxAvailable})" class="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1B2330] border border-[#10B981]/30 text-xs font-semibold text-[#E4E4E7]">All-In (${fmtMoney(maxAvailable)})</button>
          </div>
          <input id="draft-stake-input" type="number" inputmode="numeric" min="1" max="${maxAvailable}" value="${ui.draftStake}" oninput="window.__onStakeInput(this.value)" class="w-full min-h-[44px] rounded-lg bg-cream border border-[#2F4553] px-3 py-2 text-sm font-semibold text-ink tabular-nums focus:outline-none focus:border-[#00E701]" />
        </div>

        <div>
          <label class="block text-xs font-bold text-muted mb-1">עקיצה / טראש-טוק למשחק (ייחשף בשריקה)</label>
          <input id="draft-trash-input" type="text" value="${esc(ui.draftTrash)}" oninput="ui.draftTrash=this.value" placeholder="למשל: באנקר של החיים, מי ששם תיקו לא מבין כדורגל" class="w-full min-h-[44px] rounded-lg bg-cream border border-[#2F4553] px-3 py-2 text-xs font-bold text-ink focus:outline-none focus:border-[#00E701]" />
        </div>
        `}
        </div>

        <div class="p-3.5 sm:p-4 border-t border-[#2F4553]/80 bg-[#14232E] shrink-0 space-y-2.5">
          ${!ui.betModalComboMode ? `
            <div class="rounded-lg bg-cream border border-[#2F4553] px-3 py-2 flex items-center justify-between text-sm">
              <span class="font-bold text-muted">זכייה צפויה:</span>
              <span id="draft-potential-val" class="font-bold text-[#00E701] tabular-nums text-base">${fmtMoney(potential)}</span>
            </div>
          ` : ''}
          ${ui.betModalComboMode ? `
            <button type="button" onclick="window.__addToParlay()" class="w-full min-h-[46px] py-3 rounded-xl text-sm font-bold bg-gradient-to-l from-[#10B981] to-[#059669] text-[#0D1117] shadow-md hover:opacity-95 transition">
              + הוסף לטופס קומבו (${ui.parlayLegs.length} משחקים בטופס)
            </button>
          ` : `
            <div class="flex flex-col sm:flex-row gap-2">
              <button type="button" onclick="window.__submitBet()" class="flex-1 min-h-[46px] rose-btn font-bold py-3 rounded-xl text-sm">
                ${existingBet ? 'עדכן הימור' : 'נעל ושלח הימור'}
              </button>
              ${!isMatchStarted(match) ? `
                <button type="button" onclick="window.__addToParlay()" class="sm:w-auto min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#1B2330] border border-[#10B981]/40 text-[#E4E4E7] hover:border-[#10B981] transition whitespace-nowrap">
                  + הוסף לקומבו
                </button>
              ` : ''}
            </div>
          `}
        </div>
      </div>
    </div>
  `;
  const newBody = root.querySelector('.bet-modal-body');
  if (newBody && prevBodyScroll) newBody.scrollTop = prevBodyScroll;
  const newPicks = root.querySelector('.bet-modal-picks');
  if (newPicks && prevPicksScroll) newPicks.scrollTop = prevPicksScroll;
  if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
}


// Badges, Round Recap, Member Profile & Live Ticker
function getMemberStats(m) {
  const settledBets = state.bets.filter(b => b.uid === m.uid && b.settled);
  const wonBets = settledBets.filter(b => b.won);
  const total = (m.hits || 0) + (m.misses || 0);
  const hitRate = total > 0 ? Math.round(((m.hits || 0) / total) * 100) : 0;
  const avgWonOdds = wonBets.length > 0
    ? +(wonBets.reduce((s, b) => s + Number(b.odds || 0), 0) / wonBets.length).toFixed(2)
    : 0;
  let bestStreak = m.streak || 0;
  let curStreak = 0;
  [...settledBets].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)).forEach(b => {
    if (b.won) {
      curStreak += 1;
      if (curStreak > bestStreak) bestStreak = curStreak;
    } else {
      curStreak = 0;
    }
  });
  const parlays = state.bets.filter(b => b.uid === m.uid && b.isParlay);
  const wonParlays = parlays.filter(b => b.settled && b.won);
  const overHits = wonBets.filter(b => b.market === 'ou25' || b.market === 'btts').length;
  const h2hSettled = (state.h2hChallenges || []).filter(c => c.status === 'settled' && (c.challengerUid === m.uid || c.opponentUid === m.uid));
  const h2hWins = h2hSettled.filter(c => c.winnerUid === m.uid).length;
  const h2hLosses = h2hSettled.filter(c => c.winnerUid && c.winnerUid !== 'draw_refund' && c.winnerUid !== m.uid).length;
  return { hitRate, avgWonOdds, bestStreak, parlays, wonParlays, overHits, h2hWins, h2hLosses };
}

function getMemberBadges(m) {
  const st = getMemberStats(m);
  const badges = [];
  if ((m.streak || 0) >= 3) badges.push({ label: `🔥 ברצף ${m.streak}`, cls: 'bg-amber-500/20 text-amber-300 border-amber-400/35' });
  if ((m.hits || 0) >= 3 && st.hitRate >= 60) badges.push({ label: '🎯 צלף', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35' });
  if (st.wonParlays.length >= 1) badges.push({ label: '👑 מלך הקומבו', cls: 'bg-[#10B981]/20 text-[#F4F4F5] border-[#10B981]/40' });
  if (st.overHits >= 2) badges.push({ label: '⚽ איש האובר', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/35' });
  if (st.h2hWins >= 1) badges.push({ label: '⚔️ גלדיאטור H2H', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/35' });
  if ((m.upsetHits || 0) >= 1) badges.push({ label: '💎 צייד הפתעות', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/35' });
  if (((m.misses || 0) >= 3 && (m.streak || 0) === 0 && st.hitRate < 35) || (m.balance <= 50 && (m.misses || 0) >= 1)) {
    badges.push({ label: '💀 סכנה לקופה', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/35' });
  }
  return badges;
}

function computeRoundRecap(targetRound = null) {
  const settledAll = state.bets.filter(b => b.settled || b.cashedOut);
  if (!settledAll.length) return null;

  // Pick targetRound or the latest round that has settled/cashed-out bets
  const roundsWithBets = Array.from(new Set(settledAll.map(b => Number(b.round || 0)).filter(Boolean))).sort((a, b) => b - a);
  const roundNum = targetRound || (roundsWithBets.includes(Number(ui.selectedRound)) ? Number(ui.selectedRound) : (roundsWithBets[0] || Number(ui.selectedRound || 1)));
  const roundBets = settledAll.filter(b => Number(b.round || 0) === roundNum);
  const pool = roundBets.length ? roundBets : settledAll;

  const netByUid = {};
  pool.forEach(b => {
    const outAmt = b.cashedOut ? (b.payout || 0) : (b.won ? (b.payout || 0) : 0);
    netByUid[b.uid] = (netByUid[b.uid] || 0) + (outAmt - (b.stake || 0));
  });
  let champUid = null, champNet = -Infinity;
  Object.entries(netByUid).forEach(([uid, net]) => {
    if (net > champNet) { champNet = net; champUid = uid; }
  });

  const wins = pool.filter(b => !b.cashedOut && b.won && (b.payout || 0) > 0).sort((a, b) => (b.payout || 0) - (a.payout || 0));
  const losses = pool.filter(b => !b.cashedOut && !b.won).sort((a, b) => (b.stake || 0) - (a.stake || 0));
  const bankerLosses = losses.filter(b => Number(b.odds || 99) <= 1.95);
  const bankerCrash = bankerLosses[0] || losses[0] || null;

  const cashOuts = pool.filter(b => b.cashedOut).sort((a, b) => ((b.payout || 0) - (b.stake || 0)) - ((a.payout || 0) - (a.stake || 0)));
  const smartCashOut = cashOuts[0] || null;

  const approved = [...state.members].filter(m => m.status === 'approved').sort((a, b) => (b.balance || 0) - (a.balance || 0));

  return {
    roundNum,
    totalBets: pool.length,
    champ: champUid ? state.members.find(m => m.uid === champUid) : null,
    champNet,
    biggestWin: wins[0] || null,
    biggestWinMember: wins[0] ? state.members.find(m => m.uid === wins[0].uid) : null,
    worstLoss: losses[0] || null,
    worstLossMember: losses[0] ? state.members.find(m => m.uid === losses[0].uid) : null,
    bankerCrash,
    bankerCrashMember: bankerCrash ? state.members.find(m => m.uid === bankerCrash.uid) : null,
    smartCashOut,
    smartCashOutMember: smartCashOut ? state.members.find(m => m.uid === smartCashOut.uid) : null,
    smartCashOutProfit: smartCashOut ? ((smartCashOut.payout || 0) - (smartCashOut.stake || 0)) : 0,
    topStandings: approved.slice(0, 5),
    netByUid,
    pool
  };
}

function shareRoundRecapWhatsApp() {
  const recap = computeRoundRecap();
  if (!recap) { showToast('אין עדיין הימורים סגורים לסיכום מחזור', 'red'); return; }
  const topLines = (recap.topStandings || []).slice(0, 3).map((m, i) => `${i + 1}. ${m.name} — ${fmtMoney(m.balance)}`);
  const lines = [
    `🏆 *סגירת חשבונות מחזור ${recap.roundNum} — RiskScore (${state.leagueName || 'הליגה שלנו'})*`,
    recap.champ ? `👑 *מלך המחזור (הכי עלה):* ${recap.champ.name} (${recap.champNet >= 0 ? '+' : ''}${fmtMoney(recap.champNet)})` : '',
    recap.bankerCrash && recap.bankerCrashMember ? `💀 *התרסקות על באנקר:* ${recap.bankerCrashMember.name} הפסיד ${fmtMoney(recap.bankerCrash.stake)} (${recap.bankerCrash.label || ''})` : '',
    recap.smartCashOut && recap.smartCashOutMember ? `🧠 *ה-Cash Out הכי חכם:* ${recap.smartCashOutMember.name} יצא עם ${fmtMoney(recap.smartCashOut.payout)} (${recap.smartCashOutProfit >= 0 ? '+' : ''}${fmtMoney(recap.smartCashOutProfit)})` : '',
    recap.biggestWin && recap.biggestWinMember ? `💰 *מכת המחזור:* ${recap.biggestWinMember.name} לקח ${fmtMoney(recap.biggestWin.payout)}` : '',
    topLines.length ? `\n📊 *צמרת הקופות:*\n${topLines.join('\n')}` : ''
  ].filter(Boolean).join('\n');
  const url = 'https://wa.me/?text=' + encodeURIComponent(lines);
  try { window.open(url, '_blank'); } catch (e) {}
  copyTextFallback(lines, 'סגירת החשבונות הועתקה לוואטסאפ!');
}

function openRoundWrapped() {
  const recap = computeRoundRecap();
  if (!recap) {
    showToast('אין עדיין הימורים סגורים למחזור כדי ליצור Wrapped', 'red');
    return;
  }
  ui.wrappedSlide = 0;
  renderRoundWrappedModal();
}

function setWrappedSlide(idx) {
  ui.wrappedSlide = Math.max(0, Math.min(3, Number(idx) || 0));
  renderRoundWrappedModal();
}

function renderRoundWrappedModal() {
  const recap = computeRoundRecap();
  const member = getActiveMember();
  if (!recap) return;
  const slide = ui.wrappedSlide || 0;
  const myBets = member ? recap.pool.filter(b => b.uid === member.uid) : [];
  const myWins = myBets.filter(b => b.won || (b.cashedOut && (b.payout || 0) >= (b.stake || 0))).length;
  const myNet = member ? (recap.netByUid[member.uid] || 0) : 0;

  const slideThemes = [
    'from-[#1B3158] via-[#0F1E3A] to-[#2B200B] border-[#10B981]/60',
    'from-[#3B0D1C] via-[#1B0D1A] to-[#10161E] border-rose-500/50',
    'from-[#0B2E26] via-[#0D1E2E] to-[#10161E] border-emerald-400/50',
    'from-[#261447] via-[#121936] to-[#10161E] border-[#E4E4E7]/60'
  ];

  let bodyHtml = '';
  if (slide === 0) {
    bodyHtml = `
      <div class="text-center space-y-4 py-4">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/20 border border-[#10B981]/50 text-[#F4F4F5] text-xs font-semibold">SPOTIFY WRAPPED • מחזור ${recap.roundNum}</div>
        <div class="text-5xl">👑</div>
        <div class="text-xs font-bold text-muted">מלך המחזור (הכי עלה בקופה)</div>
        <div class="text-3xl font-semibold text-[#F4F4F5]">${recap.champ ? esc(recap.champ.name) : 'טרם נקבע'}</div>
        <div class="text-2xl font-semibold tabular-nums ${recap.champNet >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${recap.champNet >= 0 ? '+' : ''}${fmtMoney(recap.champNet)}</div>
        <div class="text-xs text-muted font-semibold">מתוך ${recap.totalBets} הימורים שנסגרו במחזור ${recap.roundNum}</div>
      </div>
    `;
  } else if (slide === 1) {
    bodyHtml = `
      <div class="text-center space-y-4 py-4">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold">התרסקות המחזור 💀</div>
        <div class="text-5xl">💥</div>
        <div class="text-xs font-bold text-muted">הנפילה הכי כואבת על באנקר</div>
        ${recap.bankerCrash && recap.bankerCrashMember ? `
          <div class="text-3xl font-semibold text-rose-300">${esc(recap.bankerCrashMember.name)}</div>
          <div class="text-2xl font-semibold tabular-nums text-white">-${fmtMoney(recap.bankerCrash.stake)}</div>
          <div class="text-xs text-rose-200/90 font-semibold">${esc(recap.bankerCrash.label || '')} (יחס ${recap.bankerCrash.odds})</div>
        ` : `<div class="text-lg font-semibold text-emerald-300">אף אחד לא התרסק במחזור הזה!</div>`}
      </div>
    `;
  } else if (slide === 2) {
    bodyHtml = `
      <div class="text-center space-y-4 py-4">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">המהלך החכם של המחזור 🧠</div>
        <div class="text-5xl">💸</div>
        <div class="text-xs font-bold text-muted">ה-Cash Out הכי חכם</div>
        ${recap.smartCashOut && recap.smartCashOutMember ? `
          <div class="text-3xl font-semibold text-emerald-300">${esc(recap.smartCashOutMember.name)}</div>
          <div class="text-2xl font-semibold tabular-nums text-[#F4F4F5]">יצא עם ${fmtMoney(recap.smartCashOut.payout)}</div>
          <div class="text-xs text-emerald-200/90 font-semibold">רווח נקי ביציאה: ${recap.smartCashOutProfit >= 0 ? '+' : ''}${fmtMoney(recap.smartCashOutProfit)}</div>
        ` : `
          <div class="text-lg font-semibold text-ink">כולם הלכו עד הסוף בלי Cash Out במחזור ${recap.roundNum}</div>
          ${recap.biggestWin && recap.biggestWinMember ? `<div class="text-xs text-[#E4E4E7] font-bold">הזכייה הגדולה: ${esc(recap.biggestWinMember.name)} (${fmtMoney(recap.biggestWin.payout)})</div>` : ''}
        `}
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="text-center space-y-4 py-3">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/20 border border-[#10B981]/40 text-[#F4F4F5] text-xs font-semibold">הסיכום האישי שלך • מחזור ${recap.roundNum}</div>
        <div class="text-4xl">💎</div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="rounded-xl bg-[#10161E]/80 border border-[#2B374A] p-3">
            <div class="text-[11px] text-muted font-bold">טפסים</div>
            <div class="text-lg font-semibold text-ink tabular-nums">${myBets.length}</div>
          </div>
          <div class="rounded-xl bg-[#10161E]/80 border border-[#2B374A] p-3">
            <div class="text-[11px] text-muted font-bold">פגיעות</div>
            <div class="text-lg font-semibold text-emerald-300 tabular-nums">${myWins}</div>
          </div>
          <div class="rounded-xl bg-[#10161E]/80 border border-[#2B374A] p-3">
            <div class="text-[11px] text-muted font-bold">מאזן מחזור</div>
            <div class="text-lg font-semibold tabular-nums ${myNet >= 0 ? 'text-[#E4E4E7]' : 'text-rose-300'}">${myNet >= 0 ? '+' : ''}${fmtMoney(myNet)}</div>
          </div>
        </div>
        <button type="button" onclick="window.__shareRoundRecap()" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg">📲 שלח סגירת חשבונות לוואטסאפ</button>
      </div>
    `;
  }

  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div onclick="if(event.target===this) window.__closeModal()" class="fixed inset-0 z-50 bg-[#030712]/85 modal-backdrop flex items-end sm:items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
      <div class="w-full max-w-md modal-panel overflow-y-auto scrollbar-thin rounded-3xl bg-gradient-to-br ${slideThemes[slide]} border-2 p-5 shadow-2xl space-y-4">
        <div class="grid grid-cols-4 gap-1.5">
          ${[0, 1, 2, 3].map(i => `<button type="button" onclick="window.__setWrappedSlide(${i})" aria-label="שקופית ${i + 1}" class="h-2 rounded-full transition ${i <= slide ? 'bg-[#E4E4E7]' : 'bg-white/20'}"></button>`).join('')}
        </div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-[#E4E4E7] tracking-wider">RISKSCORE WRAPPED</span>
          <button type="button" onclick="window.__closeModal()" aria-label="סגור" class="modal-close-btn">&times;</button>
        </div>
        ${bodyHtml}
        <div class="flex items-center justify-between gap-2 pt-2">
          <button type="button" onclick="window.__setWrappedSlide(${Math.max(0, slide - 1)})" ${slide === 0 ? 'disabled' : ''} class="min-h-[42px] px-4 py-2 rounded-xl bg-[#10161E]/80 border border-[#2B374A] text-xs font-semibold text-ink disabled:opacity-40">הקודם</button>
          <span class="text-[11px] font-bold text-muted">${slide + 1} / 4</span>
          ${slide < 3
            ? `<button type="button" onclick="window.__setWrappedSlide(${slide + 1})" class="rose-btn min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold">הבא ←</button>`
            : `<button type="button" onclick="window.__closeModal()" class="rose-btn min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold">סגור ✓</button>`}
        </div>
      </div>
    </div>
  `;
  if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
}

function openMemberProfileModal(uid) {
  const m = state.members.find(x => x.uid === uid);
  if (!m) return;
  const st = getMemberStats(m);
  const badges = getMemberBadges(m);
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div onclick="if(event.target===this) window.__closeModal()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-end sm:items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
      <div class="card-surface modal-panel rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-[#10B981]/35 overflow-y-auto scrollbar-thin">
        <div class="flex items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-3 min-w-0">
            ${renderAvatar(m, 'w-12 h-12 text-xl shrink-0')}
            <div class="min-w-0">
              <h3 class="text-lg font-bold text-ink truncate">${esc(m.name)}</h3>
              <div class="text-xs font-bold text-[#E4E4E7] truncate">${getPlayerRank(m)} • קופה: ${fmtMoney(m.balance)}</div>
            </div>
          </div>
          <button type="button" onclick="window.__closeModal()" aria-label="סגור" class="modal-close-btn">&times;</button>
        </div>
        ${badges.length ? `
          <div class="flex flex-wrap gap-1.5 mb-4">
            ${badges.map(b => `<span class="px-2 py-0.5 rounded-full border text-[11px] font-semibold ${b.cls}">${b.label}</span>`).join('')}
          </div>
        ` : ''}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4 text-center">
          <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-2.5">
            <div class="text-[11px] text-muted font-bold">אחוז פגיעה</div>
            <div class="text-base font-semibold text-emerald-300 tabular-nums">${st.hitRate}%</div>
          </div>
          <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-2.5">
            <div class="text-[11px] text-muted font-bold">יחס ממוצע</div>
            <div class="text-base font-semibold text-[#E4E4E7] tabular-nums">${st.avgWonOdds ? st.avgWonOdds.toFixed(2) : '—'}</div>
          </div>
          <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-2.5">
            <div class="text-[11px] text-muted font-bold">רצף שיא</div>
            <div class="text-base font-semibold text-amber-300 tabular-nums">${st.bestStreak} 🔥</div>
          </div>
          <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-2.5">
            <div class="text-[11px] text-muted font-bold">מאזן H2H</div>
            <div class="text-base font-semibold text-ink tabular-nums">${st.h2hWins}נ׳ / ${st.h2hLosses}ה׳</div>
          </div>
        </div>
        <div>
          <div class="text-xs font-semibold text-muted mb-2">היסטוריית קומבואים (${st.parlays.length})</div>
          ${st.parlays.length === 0 ? `<div class="text-xs text-muted bg-[#10161E] rounded-xl p-3 border border-[#242E3D]">עדיין לא נשלחו טפסי קומבו.</div>` : `
            <div class="space-y-2 max-h-56 overflow-y-auto scrollbar-thin">
              ${st.parlays.slice().reverse().slice(0, 8).map(p => `
                <div class="bg-[#10161E] border border-[#242E3D] rounded-xl p-2.5 text-xs space-y-1">
                  <div class="flex items-center justify-between font-semibold">
                    <span class="text-ink">${(p.legs || []).length} משחקים • יחס ${Number(p.odds || 0).toFixed(2)}</span>
                    <span class="${p.settled ? (p.won ? 'text-emerald-300' : 'text-rose-300') : 'text-[#E4E4E7]'}">
                      ${p.settled ? (p.won ? 'זכה +' + fmtMoney(p.payout) : 'נפל (-' + fmtMoney(p.stake) + ')') : 'פתוח (' + fmtMoney(p.stake) + ')'}
                    </span>
                  </div>
                  <div class="text-[11px] text-muted truncate">${(p.legs || []).map(l => `${l.home}-${l.away} (${l.pick})`).join(' | ')}</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    </div>
  `;
  if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
}

function renderLiveTicker() {
  const liveMatches = state.matches.filter(m => m.status === 'live');
  if (!liveMatches.length) return '';
  const items = [];
  liveMatches.forEach(m => {
    items.push(`🔴 חי ${m.minute ? m.minute + "′" : ''}: ${esc(m.home)} ${m.homeScore ?? 0}:${m.awayScore ?? 0} ${esc(m.away)}`);
    const mBets = state.bets.filter(b => b.matchId === m.id && !b.settled);
    mBets.slice(0, 3).forEach(b => {
      const u = state.members.find(x => x.uid === b.uid);
      const ev = evaluateLiveBetStatus(b);
      const tag = ev && ev.state === 'winning' ? '🟢 מוביל' : ev && ev.state === 'losing' ? '🔴 בסכנה' : '🟡 פתוח';
      if (u) items.push(`${esc(u.name)} (${esc(b.pick)}): ${tag}`);
    });
  });
  return `
    <div class="bg-[#070F20] border-t border-[#242E3D] overflow-hidden py-1.5 px-3 text-[11px] font-semibold text-ink">
      <div class="rs-ticker-track">
        <span>${items.join(' &nbsp; • &nbsp; ')}</span>
        <span aria-hidden="true">${items.join(' &nbsp; • &nbsp; ')}</span>
      </div>
    </div>
  `;
}

function buildPortfolioChartSvg(entries, isPositive, selectedIdx = null) {
  const w = 440;
  const h = 118;
  const padX = 12;
  const padY = 14;
  const list = Array.isArray(entries) && entries.length ? entries : [{ idx: 0, cumPnl: 0, isStart: true }];
  const vals = list.map(e => Number(e.cumPnl || 0));
  const minV = Math.min(0, ...vals);
  const maxV = Math.max(0, ...vals);
  const span = Math.max(1, maxV - minV);
  const coords = vals.map((v, idx) => {
    const x = padX + (vals.length === 1 ? (w - 2 * padX) / 2 : (idx / (vals.length - 1)) * (w - 2 * padX));
    const y = h - padY - ((v - minV) / span) * (h - 2 * padY);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), idx, val: v };
  });
  const linePath = coords.length === 1
    ? `M${padX},${coords[0].y} L${w - padX},${coords[0].y}`
    : coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
  const areaPath = coords.length === 1
    ? `M${padX},${coords[0].y} L${w - padX},${coords[0].y} L${w - padX},${h} L${padX},${h} Z`
    : `${linePath} L${coords[coords.length - 1].x},${h} L${coords[0].x},${h} Z`;
  const zeroY = Number((h - padY - ((0 - minV) / span) * (h - 2 * padY)).toFixed(1));
  const stroke = isPositive ? '#10B981' : '#F43F5E';
  const gradId = isPositive ? 'rsPnlPos' : 'rsPnlNeg';
  const stopClr = isPositive ? '#10B981' : '#F43F5E';
  const activeCoord = (selectedIdx !== null && selectedIdx >= 0 && selectedIdx < coords.length)
    ? coords[selectedIdx]
    : null;

  return `
    <svg viewBox="0 0 ${w} ${h}" class="w-full h-28 overflow-visible select-none" role="img" aria-label="גרף רווח והפסד אינטראקטיבי — לחץ על נקודה לפירוט חישוב">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${stopClr}" stop-opacity="0.32" />
          <stop offset="100%" stop-color="${stopClr}" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${zeroY}" x2="${w - padX}" y2="${zeroY}" stroke="#2B374A" stroke-dasharray="3 3" stroke-width="1" />
      <path d="${areaPath}" fill="url(#${gradId})" />
      <path d="${linePath}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${activeCoord ? `<line x1="${activeCoord.x}" y1="${padY - 4}" x2="${activeCoord.x}" y2="${h - 2}" stroke="#FFDF1B" stroke-dasharray="3 3" stroke-width="1.2" opacity="0.85" />` : ''}
      ${coords.map((c, i) => {
        const isSel = selectedIdx === i;
        const isLast = i === coords.length - 1;
        const ptColor = i === 0 ? '#94A8B8' : (list[i].net >= 0 ? '#10B981' : '#F43F5E');
        return `
          <g class="cursor-pointer" data-chart-point="${i}" onclick="event.stopPropagation(); window.__selectPortfolioPoint(${i})">
            <circle cx="${c.x}" cy="${c.y}" r="15" fill="transparent" />
            ${isSel ? `<circle cx="${c.x}" cy="${c.y}" r="8" fill="${ptColor}" opacity="0.25" />` : ''}
            <circle cx="${c.x}" cy="${c.y}" r="${isSel ? 5.2 : (isLast ? 4 : 3)}" fill="${isSel ? '#FFDF1B' : ptColor}" stroke="#0F212E" stroke-width="${isSel ? 2 : 1.2}" />
          </g>
        `;
      }).join('')}
    </svg>
  `;
}

function renderPortfolioTab(member) {
  const myBets = (state.bets || []).filter(b => b.uid === member.uid);
  const openBets = myBets.filter(b => !b.settled).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const settledBets = myBets.filter(b => b.settled).sort((a, b) => new Date(b.settledAt || b.createdAt || 0) - new Date(a.settledAt || a.createdAt || 0));
  const myLedger = (state.ledger || []).filter(l => l.uid === member.uid).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const openValue = openBets.reduce((acc, b) => {
    const m = state.matches.find(x => x.id === b.matchId);
    if (m && isMatchLiveNow(m) && typeof getCashOutValue === 'function') {
      const co = getCashOutValue(b, m);
      if (co && co > 0) return acc + co;
    }
    return acc + (b.stake || 0);
  }, 0);

  const availableCash = Math.round(member.balance || 0);
  const totalPortfolio = Math.round(availableCash + openValue);
  const hide = Boolean(ui.portfolioHideBal);
  const maskVal = (val) => hide ? '•••• ₪' : fmtMoney(val);

  // Range filter for Profit/Loss
  const nowMs = Date.now();
  const rangeDays = ui.portfolioRange === '1D' ? 1 : ui.portfolioRange === '1W' ? 7 : ui.portfolioRange === '1M' ? 30 : 36500;
  const cutoffMs = nowMs - rangeDays * 86400000;

  const settledInRange = settledBets
    .filter(b => {
      const ts = new Date(b.settledAt || b.createdAt || 0).getTime();
      return isNaN(ts) || ts >= cutoffMs;
    })
    .sort((a, b) => new Date(a.settledAt || a.createdAt || 0) - new Date(b.settledAt || b.createdAt || 0));

  let cumPnl = 0;
  let totalStakedInRange = 0;
  let totalPayoutsInRange = 0;
  let winsInRange = 0;
  let lossesInRange = 0;
  const chartEntries = [{
    idx: 0,
    isStart: true,
    cumPnl: 0,
    stake: 0,
    payout: 0,
    net: 0,
    odds: 0,
    title: 'נקודת פתיחה בטווח',
    betLabel: 'לפני הימורים שנסגרו בטווח הנבחר',
    dateStr: ''
  }];

  settledInRange.forEach((b, i) => {
    const stake = Math.round(b.stake || 0);
    const payout = Math.round(b.payout || 0);
    const net = payout - stake;
    cumPnl += net;
    totalStakedInRange += stake;
    totalPayoutsInRange += payout;
    if (net > 0) winsInRange++;
    else lossesInRange++;
    const m = state.matches.find(x => x.id === b.matchId);
    const title = b.isParlay
      ? `טופס משולב (${(b.legs || []).length} משחקים)`
      : (m ? `${m.home} - ${m.away}` : (b.matchLabel || 'משחק'));
    const dt = b.settledAt || b.createdAt;
    const dateStr = dt ? new Date(dt).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    chartEntries.push({
      idx: i + 1,
      isStart: false,
      betId: b.id,
      cumPnl: Math.round(cumPnl),
      stake,
      payout,
      net,
      odds: Number(b.odds || 0),
      won: Boolean(b.won),
      cashedOut: Boolean(b.cashedOut),
      title,
      betLabel: b.label || b.pick || '',
      dateStr
    });
  });

  const rangePnl = Math.round(cumPnl);
  const calcOpen = Boolean(ui.portfolioCalcOpen);
  let selectedChartIdx = ui.portfolioChartIdx;
  if (selectedChartIdx !== null && (selectedChartIdx < 0 || selectedChartIdx >= chartEntries.length)) {
    selectedChartIdx = chartEntries.length - 1;
  }
  const activePoint = selectedChartIdx !== null
    ? chartEntries[selectedChartIdx]
    : (calcOpen ? chartEntries[chartEntries.length - 1] : null);
  const effectiveSelectedIdx = activePoint ? activePoint.idx : null;

  // 24h delta
  const dayCutoff = nowMs - 86400000;
  const dayPnl = settledBets
    .filter(b => new Date(b.settledAt || b.createdAt || 0).getTime() >= dayCutoff)
    .reduce((acc, b) => acc + ((b.payout || 0) - (b.stake || 0)), 0);
  const dayPct = totalPortfolio > 0 ? ((dayPnl / totalPortfolio) * 100).toFixed(2) : '0.00';

  const q = (ui.portfolioSearch || '').trim().toLowerCase();
  const matchesQuery = (b) => {
    if (!q) return true;
    const m = state.matches.find(x => x.id === b.matchId);
    const title = b.isParlay ? 'טופס משולב קומבו' : (m ? `${m.home} ${m.away}` : '');
    return `${title} ${b.label || ''}`.toLowerCase().includes(q);
  };

  const filteredOpen = openBets.filter(matchesQuery);
  const filteredHistory = settledBets.filter(matchesQuery);
  const filteredLedger = myLedger.filter(l => !q || `${l.note || ''} ${l.type || ''}`.toLowerCase().includes(q));

  return `
    <div class="space-y-4">
      <!-- Top 2 Polymarket-Style Cards -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- Portfolio Balance Card -->
        <div class="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div class="flex items-center gap-2 text-xs font-bold text-muted">
                <span>התיק שלי</span>
                <button type="button" onclick="window.__togglePortfolioHide()" aria-label="הסתר או הצג יתרה" class="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#1B2330] hover:text-ink">${hide ? '🙈' : '👁️'}</button>
              </div>
              <div class="text-3xl sm:text-4xl font-semibold text-ink tabular-nums mt-1">${maskVal(totalPortfolio)}</div>
              <div class="text-xs font-bold mt-1 ${dayPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'} tabular-nums">
                ${dayPnl >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(Math.round(dayPnl))} (${dayPnl >= 0 ? '+' : ''}${dayPct}%) <span class="text-muted">ב-24 השעות האחרונות</span>
              </div>
            </div>
            <div class="sm:text-left pt-2 sm:pt-0 border-t sm:border-t-0 border-[#242E3D]">
              <div class="text-xs font-bold text-muted">זמין להימור</div>
              <div class="text-xl sm:text-2xl font-semibold text-[#E4E4E7] tabular-nums mt-0.5">${maskVal(availableCash)}</div>
              <div class="text-[11px] font-bold text-muted mt-1">בפוזיציות פתוחות: ${maskVal(Math.round(openValue))}</div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5 pt-2">
            <button type="button" onclick="window.__openBailout()" class="gold-btn min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5">
              <span>⬇️</span><span>בקש טעינה</span>
            </button>
            <button type="button" onclick="window.__setPortfolioSubTab('ledger')" class="min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl bg-[#10161E] border border-[#2B374A] text-ink text-xs font-semibold hover:border-[#10B981]/50 flex items-center justify-center gap-1.5">
              <span>⬆️</span><span>תנועות קופה</span>
            </button>
          </div>
        </div>

        <!-- Profit / Loss Chart Card (Interactive Calculation Breakdown) -->
        <div class="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2 text-xs font-bold text-muted flex-wrap">
                <span class="w-2 h-2 rounded-full ${rangePnl >= 0 ? 'bg-emerald-400' : 'bg-rose-400'}"></span>
                <span>רווח / הפסד</span>
                <button id="portfolio-calc-toggle-btn" type="button" onclick="window.__togglePortfolioCalc()" class="px-2 py-0.5 rounded-md text-[10px] font-extrabold border transition ${calcOpen ? 'bg-amber-400/20 border-amber-400/50 text-amber-200' : 'bg-[#10161E] border-[#2B374A] text-sky-300 hover:border-sky-400/60'}">
                  ${calcOpen ? '✕ סגור חישוב' : '🧮 לחץ על הגרף לחישוב'}
                </button>
              </div>
              <div class="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 ${rangePnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}">
                ${rangePnl >= 0 ? '+' : ''}${hide ? '•••• ₪' : fmtMoney(rangePnl)}
              </div>
            </div>
            <div class="flex items-center gap-1 bg-[#10161E] border border-[#242E3D] rounded-xl p-1 text-[11px] font-semibold">
              ${['1D', '1W', '1M', 'ALL'].map(rng => `
                <button type="button" onclick="window.__setPortfolioRange('${rng}')" class="min-h-[38px] min-w-[38px] px-2.5 py-1 rounded-lg transition ${ui.portfolioRange === rng ? 'bg-[#1B2330] text-[#E4E4E7] border border-[#10B981]/40' : 'text-muted hover:text-ink'}">${rng}</button>
              `).join('')}
            </div>
          </div>

          <div id="portfolio-chart-clickable" onclick="window.__togglePortfolioCalc()" title="לחץ על הגרף או על נקודה כדי לראות את פירוט החישוב" class="pt-1 rounded-xl p-1.5 -mx-1.5 hover:bg-[#10161E]/60 transition cursor-pointer">
            ${buildPortfolioChartSvg(chartEntries, rangePnl >= 0, effectiveSelectedIdx)}
          </div>

          ${calcOpen ? `
            <div id="portfolio-calc-panel" class="rounded-xl bg-[#10161E] border border-sky-400/35 p-3 sm:p-3.5 space-y-3 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#242E3D]">
                <div class="font-extrabold text-sky-200">🧮 פירוט חישוב רווח / הפסד (${ui.portfolioRange})</div>
                <div class="text-[11px] font-bold text-muted tabular-nums">${settledInRange.length} הימורים שנסגרו • <span class="text-emerald-300">${winsInRange} זכיות</span> • <span class="text-rose-300">${lossesInRange} הפסדים</span></div>
              </div>

              ${settledInRange.length === 0 ? `
                <div class="text-muted font-semibold py-2 text-center">
                  עדיין אין הימורים שנסגרו בטווח ${ui.portfolioRange}. ברגע שהימור מסתיים, תוכל ללחוץ על כל נקודה בגרף ולראות את הנוסחה המלאה: זכיות − השקעות = רווח/הפסד.
                </div>
              ` : `
                <!-- Formula Summary -->
                <div class="grid grid-cols-3 gap-2 text-center">
                  <div class="rounded-lg bg-[#1B2330] border border-[#242E3D] p-2">
                    <div class="text-[10px] text-muted font-bold">סה״כ זכיות/החזרים</div>
                    <div class="text-sm font-black text-emerald-300 tabular-nums mt-0.5">${hide ? '••••' : fmtMoney(totalPayoutsInRange)}</div>
                  </div>
                  <div class="rounded-lg bg-[#1B2330] border border-[#242E3D] p-2">
                    <div class="text-[10px] text-muted font-bold">סה״כ השקעות</div>
                    <div class="text-sm font-black text-ink tabular-nums mt-0.5">${hide ? '••••' : fmtMoney(totalStakedInRange)}</div>
                  </div>
                  <div class="rounded-lg bg-[#1B2330] border ${rangePnl >= 0 ? 'border-emerald-500/40' : 'border-rose-500/40'} p-2">
                    <div class="text-[10px] text-muted font-bold">נטו (זכיות − השקעות)</div>
                    <div class="text-sm font-black tabular-nums mt-0.5 ${rangePnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${rangePnl >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(rangePnl)}</div>
                  </div>
                </div>
                <div class="rounded-lg bg-[#0F212E] border border-[#242E3D] px-3 py-2 text-[11px] font-bold text-center tabular-nums text-[#E4E4E7]" dir="rtl">
                  חישוב כולל: <span class="text-emerald-300">${hide ? '••••' : fmtMoney(totalPayoutsInRange)}</span> − <span class="text-white">${hide ? '••••' : fmtMoney(totalStakedInRange)}</span> = <span class="font-black ${rangePnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${rangePnl >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(rangePnl)}</span>
                </div>

                <!-- Selected Point Inspector -->
                ${activePoint ? `
                  <div class="rounded-xl bg-[#1B2330]/90 border border-amber-400/40 p-2.5 sm:p-3 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[11px] font-black text-amber-300">📍 נקודה ${activePoint.idx} מתוך ${chartEntries.length - 1}</span>
                      <div class="flex items-center gap-1">
                        <button type="button" onclick="window.__stepPortfolioPoint(-1, ${chartEntries.length - 1})" ${activePoint.idx <= 0 ? 'disabled' : ''} class="px-2 py-1 rounded-md bg-[#0F212E] border border-[#2B374A] text-[10px] font-bold text-ink disabled:opacity-40 hover:border-amber-400/60">הקודם</button>
                        <button type="button" onclick="window.__stepPortfolioPoint(1, ${chartEntries.length - 1})" ${activePoint.idx >= chartEntries.length - 1 ? 'disabled' : ''} class="px-2 py-1 rounded-md bg-[#0F212E] border border-[#2B374A] text-[10px] font-bold text-ink disabled:opacity-40 hover:border-amber-400/60">הבא</button>
                      </div>
                    </div>
                    ${activePoint.isStart ? `
                      <div class="text-xs font-bold text-muted">נקודת פתיחה: רווח/הפסד מצטבר <span class="text-ink tabular-nums">0 ₪</span></div>
                    ` : `
                      <div class="flex flex-wrap items-center justify-between gap-1">
                        <div class="font-extrabold text-ink">${esc(activePoint.title)}</div>
                        ${activePoint.dateStr ? `<span class="text-[10px] text-muted font-bold">${esc(activePoint.dateStr)}</span>` : ''}
                      </div>
                      <div class="text-[11px] text-muted font-semibold">
                        ${esc(activePoint.betLabel)}${activePoint.odds ? ` • יחס ${activePoint.odds.toFixed(2)}` : ''}${activePoint.cashedOut ? ' • Cash Out' : ''}
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#242E3D] text-[11px] font-bold tabular-nums">
                        <span>החזר ${hide ? '••••' : fmtMoney(activePoint.payout)} − השקעה ${hide ? '••••' : fmtMoney(activePoint.stake)} = <span class="${activePoint.net >= 0 ? 'text-emerald-300' : 'text-rose-300'} font-black">${activePoint.net >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(activePoint.net)}</span></span>
                        <span class="px-2 py-0.5 rounded-md bg-[#0F212E] border border-[#2B374A] ${activePoint.cumPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}">מצטבר: ${activePoint.cumPnl >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(activePoint.cumPnl)}</span>
                      </div>
                    `}
                  </div>
                ` : ''}

                <!-- Clickable Per-Bet Breakdown List -->
                <div class="max-h-44 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-thin">
                  ${chartEntries.slice(1).reverse().map(pt => `
                    <button type="button" onclick="window.__selectPortfolioPoint(${pt.idx})" class="w-full text-right rounded-lg px-2.5 py-2 border transition flex items-center justify-between gap-2 ${effectiveSelectedIdx === pt.idx ? 'bg-amber-500/15 border-amber-400/50' : 'bg-[#0F212E]/80 border-[#242E3D] hover:border-sky-400/40'}">
                      <div class="min-w-0">
                        <div class="font-bold text-ink truncate text-[11px]">#${pt.idx} ${esc(pt.title)}</div>
                        <div class="text-[10px] text-muted truncate">השקעה ${hide ? '••••' : fmtMoney(pt.stake)} → החזר ${hide ? '••••' : fmtMoney(pt.payout)}</div>
                      </div>
                      <div class="shrink-0 text-left tabular-nums">
                        <div class="text-xs font-black ${pt.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${pt.net >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(pt.net)}</div>
                        <div class="text-[10px] text-muted font-bold">מצטבר ${pt.cumPnl >= 0 ? '+' : ''}${hide ? '••••' : fmtMoney(pt.cumPnl)}</div>
                      </div>
                    </button>
                  `).join('')}
                </div>
              `}
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Bottom Positions / Open / History Table -->
      <div class="card-surface rounded-2xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-1.5 bg-[#10161E] border border-[#242E3D] rounded-xl p-1 text-xs font-semibold w-full sm:w-fit overflow-x-auto touch-scroll-x scrollbar-thin">
            <button type="button" onclick="window.__setPortfolioSubTab('open')" class="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 py-1.5 rounded-lg transition ${ui.portfolioSubTab === 'open' ? 'bg-[#1B2330] text-[#E4E4E7] border border-[#10B981]/40' : 'text-muted hover:text-ink'}">פוזיציות פתוחות (${openBets.length})</button>
            <button type="button" onclick="window.__setPortfolioSubTab('history')" class="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 py-1.5 rounded-lg transition ${ui.portfolioSubTab === 'history' ? 'bg-[#1B2330] text-[#E4E4E7] border border-[#10B981]/40' : 'text-muted hover:text-ink'}">היסטוריה (${settledBets.length})</button>
            <button type="button" onclick="window.__setPortfolioSubTab('ledger')" class="shrink-0 whitespace-nowrap min-h-[40px] px-3.5 py-1.5 rounded-lg transition ${ui.portfolioSubTab === 'ledger' ? 'bg-[#1B2330] text-[#E4E4E7] border border-[#10B981]/40' : 'text-muted hover:text-ink'}">תנועות (${myLedger.length})</button>
          </div>
          <input id="portfolio-search-input" type="text" value="${esc(ui.portfolioSearch || '')}" oninput="window.__onPortfolioSearch(this.value)" placeholder="חיפוש משחק או שוק..." class="w-full sm:w-64 min-h-[44px] rounded-xl bg-[#10161E] border border-[#2B374A] px-3.5 py-2 text-xs font-bold text-ink focus:outline-none focus:border-[#00E701]" />
        </div>

        ${ui.portfolioSubTab === 'ledger' ? `
          <div class="overflow-x-auto">
            <table class="w-full text-right text-xs sm:text-sm">
              <thead class="bg-cream text-muted font-semibold border-b border-[#242E3D]">
                <tr>
                  <th class="py-2.5 px-3">פעולה</th>
                  <th class="py-2.5 px-3">סכום</th>
                  <th class="py-2.5 px-3">מועד</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#242E3D]">
                ${filteredLedger.length ? filteredLedger.slice(0, 40).map(l => `
                  <tr>
                    <td class="py-2.5 px-3 font-bold text-ink">${esc(l.note || l.type || '')}</td>
                    <td class="py-2.5 px-3 font-semibold tabular-nums ${(l.amount || 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${(l.amount || 0) >= 0 ? '+' : ''}${fmtMoney(l.amount || 0)}</td>
                    <td class="py-2.5 px-3 text-xs text-muted font-bold">${l.createdAt ? new Date(l.createdAt).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</td>
                  </tr>
                `).join('') : `<tr><td colspan="3" class="py-8 text-center text-xs text-muted font-bold">אין תנועות קופה תואמות.</td></tr>`}
              </tbody>
            </table>
          </div>
        ` : `
          ${(() => {
            const list = ui.portfolioSubTab === 'open' ? filteredOpen : filteredHistory;
            if (!list.length) {
              return `<div class="py-10 text-center text-xs font-bold text-muted">לא נמצאו פוזיציות להצגה.</div>`;
            }
            return `
              <div class="overflow-x-auto">
                <table class="w-full text-right text-xs sm:text-sm">
                  <thead class="bg-cream text-muted font-semibold border-b border-[#242E3D]">
                    <tr>
                      <th class="py-2.5 px-3">שוק / משחק</th>
                      <th class="py-2.5 px-3">יחס</th>
                      <th class="py-2.5 px-3">השקעה</th>
                      <th class="py-2.5 px-3">לזכייה</th>
                      <th class="py-2.5 px-3">שווי / תוצאה</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#242E3D]">
                    ${list.map(b => {
                      const m = state.matches.find(x => x.id === b.matchId);
                      const title = b.isParlay ? `טופס משולב (${(b.legs || []).length} משחקים)` : (m ? `${m.home} - ${m.away}` : (b.matchLabel || 'משחק'));
                      const toWin = Math.round((b.stake || 0) * (b.odds || 1));
                      const net = (b.payout || 0) - (b.stake || 0);
                      let valHtml = '';
                      if (!b.settled) {
                        const coInfo = (m && isMatchLiveNow(m) && typeof getCashOutDetails === 'function') ? getCashOutDetails(b, m) : null;
                        valHtml = (coInfo && coInfo.value > 0)
                          ? `<button type="button" onclick="window.__cashOutBet('${b.id}')" data-cashout-bet="${b.id}" data-last-val="${coInfo.valueExact}" class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold tabular-nums hover:bg-emerald-500/25 inline-flex items-center gap-1.5"><span>Cash Out ${coInfo.valueExact.toFixed(1)} ₪</span><span class="text-[10px] ${coInfo.profitPct >= 0 ? 'text-emerald-200' : 'text-rose-300'}">${coInfo.profitPct >= 0 ? '+' : ''}${coInfo.profitPct}% • ${coInfo.winProbPct}%</span></button>`
                          : `<span class="text-xs font-bold text-[#E4E4E7] tabular-nums">${fmtMoney(b.stake || 0)} (פתוח)</span>`;
                      } else {
                        valHtml = `<span class="font-semibold tabular-nums ${net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${net >= 0 ? '+' : ''}${fmtMoney(net)}</span>`;
                      }
                      return `
                        <tr>
                          <td class="py-3 px-3">
                            <div class="font-semibold text-ink">${esc(title)}</div>
                            <div class="text-[11px] font-bold text-muted">${esc(b.label || b.pick || '')}</div>
                          </td>
                          <td class="py-3 px-3 font-semibold tabular-nums text-[#E4E4E7]">${Number(b.odds || 1).toFixed(2)}</td>
                          <td class="py-3 px-3 font-bold tabular-nums text-ink">${fmtMoney(b.stake || 0)}</td>
                          <td class="py-3 px-3 font-bold tabular-nums text-muted">${fmtMoney(toWin)}</td>
                          <td class="py-3 px-3">${valHtml}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `;
          })()}
        `}
      </div>
    </div>
  `;
}

function renderStandingsTab(member) {
  const approved = [...state.members].filter(m => m.status === 'approved').sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const recap = computeRoundRecap();
  return `
    <div class="space-y-5">
      ${renderWeeklyBoard()}
      ${recap ? `
        <section class="card-surface rounded-2xl p-4 sm:p-5 border border-[#10B981]/30 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-base font-semibold text-ink">🏆 אלוף המחזור וסיכום שבועי</h3>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="window.__openRoundWrapped()" class="rose-btn px-3 py-1.5 rounded-lg text-xs font-semibold">✨ סיכום מחזור Wrapped</button>
              <button type="button" onclick="window.__shareRoundRecap()" class="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">סגירת חשבונות לוואטסאפ 📲</button>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div class="rounded-xl bg-[#10161E] border border-[#10B981]/35 p-3">
              <div class="text-muted font-bold mb-1">👑 אלוף המחזור</div>
              <div class="font-semibold text-sm text-[#E4E4E7]">${recap.champ ? esc(recap.champ.name) : '—'}</div>
              <div class="text-[11px] font-bold ${recap.champNet >= 0 ? 'text-emerald-300' : 'text-rose-300'} mt-0.5">רווח נקי: ${recap.champNet >= 0 ? '+' : ''}${fmtMoney(recap.champNet)}</div>
            </div>
            <div class="rounded-xl bg-[#10161E] border border-emerald-500/30 p-3">
              <div class="text-muted font-bold mb-1">💰 הזכייה הכי גדולה</div>
              <div class="font-semibold text-sm text-emerald-300">${recap.biggestWinMember ? esc(recap.biggestWinMember.name) : '—'}</div>
              <div class="text-[11px] text-muted font-bold mt-0.5">${recap.biggestWin ? fmtMoney(recap.biggestWin.payout) + ' (יחס ' + Number(recap.biggestWin.odds || 0).toFixed(2) + ')' : 'אין עדיין'}</div>
            </div>
            <div class="rounded-xl bg-[#10161E] border border-rose-500/30 p-3">
              <div class="text-muted font-bold mb-1">💀 הנפילה הכי כואבת</div>
              <div class="font-semibold text-sm text-rose-300">${recap.worstLossMember ? esc(recap.worstLossMember.name) : '—'}</div>
              <div class="text-[11px] text-muted font-bold mt-0.5">${recap.worstLoss ? 'הפסיד ' + fmtMoney(recap.worstLoss.stake) : 'אין עדיין'}</div>
            </div>
          </div>
        </section>
      ` : ''}

      <div class="card-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 class="text-2xl font-semibold text-ink">טבלת הקופה והחברים</h2>
          <p class="text-xs text-muted font-bold mt-1">דירוג בזמן אמת לפי יתרת הכסף של כל שחקן בליגה.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${isAdminUser() ? `
            <input id="wa-phone-input" type="text" value="${esc(state.whatsappPhone || '')}" placeholder="מס׳ וואטסאפ (05...)" class="w-36 rounded-xl bg-[#10161E] border border-[#2B374A] px-2.5 py-2 text-xs font-bold text-ink" dir="ltr" />
            <button onclick="window.__saveWaPhone(document.getElementById('wa-phone-input').value)" class="px-3 py-2 rounded-xl bg-[#1B2330] border border-[#10B981]/40 text-[#E4E4E7] text-xs font-semibold">שמור מס׳</button>
          ` : ''}
          <button onclick="window.__shareWhatsApp()" class="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">שלח טבלה לוואטסאפ שלי 📲</button>
        </div>
      </div>

      <div class="card-surface rounded-xl overflow-x-auto">
        <table class="w-full text-right text-sm">
          <thead class="bg-cream text-muted text-xs font-semibold border-b border-[#242E3D]">
            <tr>
              <th class="py-3 px-2.5 sm:px-4">#</th>
              <th class="py-3 px-2.5 sm:px-4">שחקן</th>
              <th class="py-3 px-4 hidden sm:table-cell">דרגה</th>
              <th class="py-3 px-2.5 sm:px-4 text-center">פגיעות</th>
              <th class="py-3 px-2.5 sm:px-4">יתרה</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#242E3D]">
            ${approved.map((m, idx) => {
              const badges = getMemberBadges(m);
              return `
              <tr onclick="window.__openMemberProfile('${m.uid}')" class="cursor-pointer hover:bg-[#1B2330]/60 transition ${m.uid === member.uid ? 'bg-[#1B2330]/90' : ''}" title="לחץ לצפייה בפרופיל וסטטיסטיקה מלאה">
                <td class="py-3 px-2.5 sm:px-4 font-semibold tabular-nums ${idx === 0 ? 'text-[#E4E4E7]' : 'text-muted'}">${idx + 1}</td>
                <td class="py-3 px-2.5 sm:px-4 min-w-0">
                  <div class="flex items-center gap-2.5">
                    ${renderAvatar(m, 'w-8 h-8 text-sm')}
                    <div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="font-semibold text-ink underline decoration-[#10B981]/40 underline-offset-4">${esc(m.name)}</span>
                        ${badges.slice(0, 3).map(b => `<span class="px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${b.cls}">${b.label}</span>`).join('')}
                      </div>
                      ${m.role === 'admin' ? `<div class="text-[10px] text-[#E4E4E7] font-bold">מנהל הליגה</div>` : ''}
                    </div>
                  </div>
                </td>
                <td class="py-3 px-4 hidden sm:table-cell text-xs font-bold text-muted">${getPlayerRank(m)}</td>
                <td class="py-3 px-2.5 sm:px-4 text-center text-xs font-semibold tabular-nums whitespace-nowrap">
                  <span class="text-emerald-300">${m.hits || 0}</span>/<span class="text-rose-300">${m.misses || 0}</span>
                </td>
                <td class="py-3 px-2.5 sm:px-4 font-semibold text-[#E4E4E7] tabular-nums whitespace-nowrap text-xs sm:text-sm">${fmtMoney(m.balance)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>


    </div>
  `;
}


// Mid-Season Knockout Tournament Engine
function addLedger(uid, amount, note, type) {
  const led = {
    id: 'led_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    uid,
    amount,
    note,
    type: type || 'tournament',
    createdAt: new Date().toISOString()
  };
  if (!Array.isArray(state.ledger)) state.ledger = [];
  state.ledger.unshift(led);
  return led;
}

function getTournamentStageName(numPlayers) {
  if (numPlayers <= 2) return 'גמר';
  if (numPlayers <= 4) return 'חצי גמר';
  if (numPlayers <= 8) return 'רבע גמר';
  return 'שמינית גמר';
}

function getStageMatches(stage) {
  if (!stage) return [];
  const ids = new Set(stage.matchIds || []);
  if (ids.size) {
    return state.matches.filter(m => ids.has(m.id)).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  }
  return state.matches.filter(m => (m.league || 'ipl') === stage.leagueId && Number(m.round) === Number(stage.round))
    .sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
}

function computeTournamentMatchProfit(pk, match) {
  if (!pk || !match) return { state: 'none', profit: 0, potential: 0, odd: 0 };
  const o = getDynamicOdds(match);
  const odd = pk === '1' ? o.home : (pk === '2' ? o.away : o.draw);
  const potential = Math.round(100 * (odd - 1));
  if (match.status === 'finished' && match.homeScore !== null && match.awayScore !== null) {
    const actual = match.homeScore > match.awayScore ? '1' : (match.homeScore < match.awayScore ? '2' : 'X');
    return { state: 'finished', profit: pk === actual ? potential : -100, potential, odd };
  }
  if (match.status === 'live' && match.homeScore !== null && match.awayScore !== null) {
    const actual = match.homeScore > match.awayScore ? '1' : (match.homeScore < match.awayScore ? '2' : 'X');
    return { state: 'live', profit: pk === actual ? potential : -100, potential, odd };
  }
  return { state: 'open', profit: 0, potential, odd };
}

function computeTournamentPickScore(picksObj, stageMatches) {
  let hits = 0;
  let finishedCount = 0;
  let profit = 0;
  let liveProfit = 0;
  (stageMatches || []).forEach(m => {
    const pk = picksObj && picksObj[m.id];
    const mp = computeTournamentMatchProfit(pk, m);
    if (m.status === 'finished' && m.homeScore !== null && m.awayScore !== null) {
      finishedCount++;
      const actual = m.homeScore > m.awayScore ? '1' : (m.homeScore < m.awayScore ? '2' : 'X');
      if (pk) {
        if (pk === actual) hits++;
        profit += mp.profit;
        liveProfit += mp.profit;
      }
    } else if (m.status === 'live' && pk) {
      liveProfit += mp.profit;
    }
  });
  return { hits, profit, liveProfit, finishedCount };
}

function createTournament() {
  if (!requireLiveAdmin()) return;
  const title = (document.getElementById('trn-title')?.value || '').trim() || 'טורניר אמצע העונה';
  const entryFee = Math.max(10, Math.floor(Number(document.getElementById('trn-fee')?.value) || 100));
  const payoutMode = document.getElementById('trn-payout')?.value === 'split_70_30' ? 'split_70_30' : 'winner_all';
  const requireAllOptIn = document.getElementById('trn-require-all')?.checked || false;
  const compRoundRaw = document.getElementById('trn-comp-round')?.value || 'ipl:15';
  const [leagueId, roundStr] = compRoundRaw.split(':');
  const round = Number(roundStr) || 15;
  const tiebreakerQuestion = (document.getElementById('trn-tb-q')?.value || '').trim() || 'כמה שערים יובקעו בסך הכל במשחקי הסיבוב?';

  const stageMatches = state.matches.filter(m => (m.league || 'ipl') === leagueId && Number(m.round) === round)
    .sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  if (!stageMatches.length) {
    showToast('לא נמצאו משחקים במחזור שנבחר.', 'rose');
    return;
  }

  state.tournament = {
    id: 'trn_' + Date.now(),
    title,
    entryFee,
    payoutMode,
    requireAllOptIn,
    leagueId,
    round,
    tiebreakerQuestion,
    tiebreakerAnswer: null,
    status: 'registration',
    scoringMode: 'hits', // 'hits' (לפי מי מנצח) | 'profit' (לפי כמות רווח)
    scoringVotes: {}, // { [uid]: 'hits' | 'profit' }
    declinedUids: [],
    participants: [],
    pot: 0,
    currentStageIdx: 0,
    stages: [],
    winnerUid: null,
    runnerUpUid: null,
    createdAt: new Date().toISOString()
  };
  saveCloudPatch({ tournament: state.tournament });
  ui.seenTournamentId = state.tournament.id;
  showToast('הרשמה לטורניר האמצע נפתחה!', 'gold');
  sendPersonalNotification('🏆 טורניר חדש נפתח בליגה!', `${title} — היכנסו להירשם עכשיו!`, 'trn_' + state.tournament.id);
  render();
}

function voteTournamentScoring(mode) {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'registration') return;
  if (mode !== 'hits' && mode !== 'profit') return;
  if (!trn.scoringVotes) trn.scoringVotes = {};
  trn.scoringVotes[member.uid] = mode;
  saveCloudPatch({ tournament: trn });
  playTone('click');
  showToast(mode === 'profit' ? 'הצבעת: לפי כמות רווח 💰' : 'הצבעת: לפי מי מנצח 🎯', 'gold');
  render();
}

function declineTournament() {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'registration') return;
  if (trn.participants.includes(member.uid)) {
    leaveTournament();
  }
  if (!Array.isArray(trn.declinedUids)) trn.declinedUids = [];
  if (!trn.declinedUids.includes(member.uid)) trn.declinedUids.push(member.uid);
  saveCloudPatch({ tournament: trn });
  showToast('סימנת שאתה לא נכנס הפעם.', 'gold');
  render();
}

function joinTournament() {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'registration') return;
  if (trn.participants.includes(member.uid)) return;
  if ((member.balance || 0) < trn.entryFee) {
    showToast(`אין מספיק יתרה להצטרפות (${trn.entryFee} ₪).`, 'rose');
    return;
  }
  member.balance = (member.balance || 0) - trn.entryFee;
  trn.participants.push(member.uid);
  if (Array.isArray(trn.declinedUids)) trn.declinedUids = trn.declinedUids.filter(u => u !== member.uid);
  trn.pot = (trn.pot || 0) + trn.entryFee;
  const led = addLedger(member.uid, -trn.entryFee, `כניסה לטורניר: ${trn.title}`, 'tournament_entry');
  saveCloudPatch({
    tournament: trn,
    membersMap: { [member.uid]: member },
    ledgerMap: { [led.id]: led }
  });
  playTone('bet');
  showToast(`נרשמת לטורניר! (${trn.entryFee} ₪ הועברו לקופה)`, 'emerald');
  render();
}

function leaveTournament() {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'registration') return;
  if (!trn.participants.includes(member.uid)) return;
  trn.participants = trn.participants.filter(u => u !== member.uid);
  member.balance = (member.balance || 0) + trn.entryFee;
  trn.pot = Math.max(0, (trn.pot || 0) - trn.entryFee);
  const led = addLedger(member.uid, trn.entryFee, `ביטול הרשמה לטורניר: ${trn.title}`, 'tournament_refund');
  saveCloudPatch({
    tournament: trn,
    membersMap: { [member.uid]: member },
    ledgerMap: { [led.id]: led }
  });
  showToast('ההרשמה בוטלה ודמי הכניסה הוחזרו.', 'gold');
  render();
}

function buildStagePairings(uids, stageIdx) {
  const pairings = [];
  let idx = 0;
  for (let i = 0; i < uids.length; i += 2) {
    const p1 = uids[i];
    const p2 = i + 1 < uids.length ? uids[i + 1] : null;
    pairings.push({
      id: `p_${stageIdx}_${idx++}`,
      p1,
      p2,
      p1Picks: {},
      p2Picks: {},
      p1Tiebreaker: null,
      p2Tiebreaker: null,
      winnerUid: p2 ? null : p1,
      settled: !p2,
      byBye: !p2
    });
  }
  return pairings;
}

function startTournamentBracket() {
  if (!requireLiveAdmin()) return;
  const trn = state.tournament;
  if (!trn || trn.status !== 'registration') return;
  const approvedCount = state.members.filter(m => m.status === 'approved').length;
  if (trn.requireAllOptIn && trn.participants.length < approvedCount) {
    showToast(`הוגדר שכל המשתתפים חייבים להסכים (${trn.participants.length}/${approvedCount} נרשמו).`, 'rose');
    return;
  }
  if (trn.participants.length < 2) {
    showToast('נדרשים לפחות 2 משתתפים כדי להתחיל טורניר.', 'rose');
    return;
  }
  const votes = Object.values(trn.scoringVotes || {});
  const profitVotes = votes.filter(v => v === 'profit').length;
  const hitsVotes = votes.filter(v => v === 'hits').length;
  trn.scoringMode = profitVotes > hitsVotes ? 'profit' : 'hits';
  const shuffled = [...trn.participants].sort(() => Math.random() - 0.5);
  const stageMatches = state.matches.filter(m => (m.league || 'ipl') === trn.leagueId && Number(m.round) === Number(trn.round))
    .sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  trn.stages = [{
    name: getTournamentStageName(shuffled.length),
    leagueId: trn.leagueId,
    round: trn.round,
    matchIds: stageMatches.map(m => m.id),
    tiebreakerQuestion: trn.tiebreakerQuestion,
    tiebreakerAnswer: null,
    pairings: buildStagePairings(shuffled, 0)
  }];
  trn.currentStageIdx = 0;
  trn.status = 'active';
  saveCloudPatch({ tournament: trn });
  showToast('העץ הוגרל! הטורניר יצא לדרך 🏆', 'gold');
  render();
}

function setTournamentPick(matchId, pick) {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'active') return;
  const stage = trn.stages[trn.currentStageIdx];
  if (!stage) return;
  const match = state.matches.find(m => m.id === matchId);
  if (!match || isMatchStarted(match)) {
    showToast('המשחק כבר נפתח וננעל.', 'rose');
    return;
  }
  const pair = (stage.pairings || []).find(pr => pr.p1 === member.uid || pr.p2 === member.uid);
  if (!pair || pair.settled) return;
  if (pair.p1 === member.uid) {
    pair.p1Picks = { ...(pair.p1Picks || {}), [matchId]: pick };
  } else {
    pair.p2Picks = { ...(pair.p2Picks || {}), [matchId]: pick };
  }
  saveCloudPatch({ tournament: trn });
  playTone('click');
  render();
}

function saveTournamentTiebreaker() {
  const member = ensureUserRecord(ui.currentUser);
  const trn = state.tournament;
  if (!member || !trn || trn.status !== 'active') return;
  const stage = trn.stages[trn.currentStageIdx];
  if (!stage) return;
  const pair = (stage.pairings || []).find(pr => pr.p1 === member.uid || pr.p2 === member.uid);
  if (!pair || pair.settled) return;
  const val = Number(document.getElementById('trn-my-tb')?.value);
  if (!Number.isFinite(val) || val < 0) {
    showToast('הזן מספר תקין לשאלת שובר השוויון.', 'rose');
    return;
  }
  if (pair.p1 === member.uid) pair.p1Tiebreaker = val;
  else pair.p2Tiebreaker = val;
  saveCloudPatch({ tournament: trn });
  showToast('תשובת שובר השוויון נשמרה!', 'emerald');
  render();
}

function settleTournamentStage(isAuto = false) {
  if (!requireLiveAdmin()) return;
  const trn = state.tournament;
  if (!trn || trn.status !== 'active') return;
  const stage = trn.stages[trn.currentStageIdx];
  if (!stage) return;
  const stageMatches = getStageMatches(stage);
  const actualGoals = stageMatches.reduce((acc, m) => acc + (m.status === 'finished' ? ((Number(m.homeScore) || 0) + (Number(m.awayScore) || 0)) : 0), 0);
  const adminTbRaw = document.getElementById('trn-admin-tb-ans')?.value;
  const tbAnswer = (adminTbRaw !== undefined && adminTbRaw !== '' && Number.isFinite(Number(adminTbRaw)))
    ? Number(adminTbRaw)
    : actualGoals;
  stage.tiebreakerAnswer = tbAnswer;

  const winners = [];
  let runnerUpUid = null;
  (stage.pairings || []).forEach(pr => {
    if (pr.byBye || !pr.p2) {
      pr.winnerUid = pr.p1;
      pr.settled = true;
      winners.push(pr.p1);
      return;
    }
    const res1 = computeTournamentPickScore(pr.p1Picks, stageMatches);
    const res2 = computeTournamentPickScore(pr.p2Picks, stageMatches);
    const s1 = trn.scoringMode === 'profit' ? res1.profit : res1.hits;
    const s2 = trn.scoringMode === 'profit' ? res2.profit : res2.hits;
    let w = null;
    if (s1 > s2) w = pr.p1;
    else if (s2 > s1) w = pr.p2;
    else {
      const d1 = pr.p1Tiebreaker !== null && pr.p1Tiebreaker !== undefined ? Math.abs(Number(pr.p1Tiebreaker) - tbAnswer) : 9999;
      const d2 = pr.p2Tiebreaker !== null && pr.p2Tiebreaker !== undefined ? Math.abs(Number(pr.p2Tiebreaker) - tbAnswer) : 9999;
      w = d1 <= d2 ? pr.p1 : pr.p2;
    }
    pr.winnerUid = w;
    pr.settled = true;
    winners.push(w);
    if (stage.pairings.length === 1) {
      runnerUpUid = w === pr.p1 ? pr.p2 : pr.p1;
    }
  });

  if (winners.length <= 1) {
    const champUid = winners[0];
    trn.status = 'completed';
    trn.winnerUid = champUid;
    trn.runnerUpUid = runnerUpUid;
    const membersPatch = {};
    const ledgerPatch = {};
    const champ = state.members.find(m => m.uid === champUid);
    if (trn.payoutMode === 'split_70_30' && runnerUpUid) {
      const p1Prize = Math.round(trn.pot * 0.7);
      const p2Prize = Math.max(0, trn.pot - p1Prize);
      if (champ) {
        champ.balance = (champ.balance || 0) + p1Prize;
        membersPatch[champ.uid] = champ;
        const l1 = addLedger(champ.uid, p1Prize, `זכייה במקום 1 בטורניר: ${trn.title}`, 'tournament_win');
        ledgerPatch[l1.id] = l1;
      }
      const runUp = state.members.find(m => m.uid === runnerUpUid);
      if (runUp && p2Prize > 0) {
        runUp.balance = (runUp.balance || 0) + p2Prize;
        membersPatch[runUp.uid] = runUp;
        const l2 = addLedger(runUp.uid, p2Prize, `מקום 2 בטורניר: ${trn.title}`, 'tournament_win');
        ledgerPatch[l2.id] = l2;
      }
    } else if (champ) {
      champ.balance = (champ.balance || 0) + trn.pot;
      membersPatch[champ.uid] = champ;
      const l1 = addLedger(champ.uid, trn.pot, `אלוף הטורניר: ${trn.title}`, 'tournament_win');
      ledgerPatch[l1.id] = l1;
    }
    saveCloudPatch({ tournament: trn, membersMap: membersPatch, ledgerMap: ledgerPatch });
    try { if (typeof confetti === 'function') confetti({ particleCount: 90, spread: 70 }); } catch (e) {}
    showToast(`🏆 יש אלוף! ${champ ? champ.name : ''} זכה בטורניר!`, 'gold');
    render();
    return;
  }

  // Advance to next stage
  const nextRaw = document.getElementById('trn-next-comp-round')?.value || `${stage.leagueId}:${Number(stage.round) + 1}`;
  const [nextLeague, nextRoundStr] = nextRaw.split(':');
  const nextRound = Number(nextRoundStr) || (Number(stage.round) + 1);
  const nextMatches = state.matches.filter(m => (m.league || 'ipl') === nextLeague && Number(m.round) === nextRound)
    .sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  const nextTbQ = (document.getElementById('trn-next-tb-q')?.value || '').trim() || trn.tiebreakerQuestion;

  trn.stages.push({
    name: getTournamentStageName(winners.length),
    leagueId: nextLeague,
    round: nextRound,
    matchIds: nextMatches.map(m => m.id),
    tiebreakerQuestion: nextTbQ,
    tiebreakerAnswer: null,
    pairings: buildStagePairings(winners, trn.stages.length)
  });
  trn.currentStageIdx = trn.stages.length - 1;
  saveCloudPatch({ tournament: trn });
  showToast(`שלב ${stage.name} הוכרע! עוברים ל${trn.stages[trn.currentStageIdx].name}.`, 'gold');
  render();
}

function resetTournament() {
  if (!requireLiveAdmin()) return;
  state.tournament = null;
  saveCloudPatch({ tournament: null });
  showToast('הטורניר אופס.', 'gold');
  render();
}

function renderTournamentTab(member) {
  const trn = state.tournament;
  const isAdm = isAdminUser();
  const enabledLeagues = getEnabledLeagues();
  const roundOptions = [];
  enabledLeagues.forEach(lg => {
    const rounds = Array.from(new Set(state.matches.filter(m => (m.league || 'ipl') === lg).map(m => m.round))).sort((a, b) => a - b);
    const lgLabel = lg === 'il_cup' ? 'גביע המדינה' : lg === 'cdr' ? 'גביע המלך' : lg === 'efl_cup' ? 'גביע הליגה' : lg === 'fa_cup' ? 'FA Cup' : lg === 'uel' ? 'ליגה אירופית' : lg === 'laliga' ? 'לה ליגה' : lg === 'epl' ? 'פרמייר ליג' : lg === 'ucl' ? 'ליגת האלופות' : lg === 'leumit' ? 'ליגה לאומית' : 'ליגת העל';
    rounds.forEach(r => {
      const openCnt = state.matches.filter(m => (m.league || 'ipl') === lg && Number(m.round) === Number(r) && m.status === 'open').length;
      if (openCnt > 0) roundOptions.push({ val: `${lg}:${r}`, label: `${lgLabel} — מחזור/שלב ${r} (${openCnt} פתוחים)` });
    });
  });

  const createFormHtml = isAdm ? `
    <div class="card-surface rounded-2xl p-5 space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-lg font-semibold text-[#E4E4E7]">🏆 פתיחת טורניר אמצע חדש</h3>
          <p class="text-xs text-muted font-bold">נוקאאוט 1 על 1 בין החברים — מבוסס על מחזורים ושאלות שובר שוויון.</p>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
        <div>
          <label class="block text-muted mb-1">שם הטורניר</label>
          <input id="trn-title" type="text" value="טורניר אמצע העונה" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold" />
        </div>
        <div>
          <label class="block text-muted mb-1">דמי כניסה (₪)</label>
          <input id="trn-fee" type="number" min="10" step="10" value="100" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold" />
        </div>
        <div>
          <label class="block text-muted mb-1">חלוקת קופה</label>
          <select id="trn-payout" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold">
            <option value="winner_all">המנצח לוקח הכל (100%)</option>
            <option value="split_70_30">מקום 1 (70%) + מקום 2 (30%)</option>
          </select>
        </div>
        <div>
          <label class="block text-muted mb-1">תחרות ומחזור פתיחה</label>
          <select id="trn-comp-round" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold">
            ${roundOptions.map(o => `<option value="${o.val}">${esc(o.label)}</option>`).join('')}
          </select>
        </div>
        <div class="sm:col-span-2">
          <label class="block text-muted mb-1">שאלת שובר שוויון</label>
          <input id="trn-tb-q" type="text" value="כמה שערים יובקעו בסך הכל במשחקי הסיבוב?" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold" />
        </div>
        <label class="sm:col-span-2 flex items-center gap-2 cursor-pointer text-ink">
          <input id="trn-require-all" type="checkbox" class="rounded" />
          <span>התחל רק אם כל המשתתפים בליגה מצטרפים (הסכמה מלאה)</span>
        </label>
      </div>
      <button type="button" onclick="window.__createTournament()" class="rose-btn px-5 py-2.5 rounded-xl text-xs font-semibold">פתח הרשמה לטורניר 🏆</button>
    </div>
  ` : '';

  if (!trn) {
    return `
      <div class="space-y-5 max-w-5xl mx-auto">
        <div class="hero-surface rounded-2xl p-6 sm:p-7 text-center space-y-3">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#34D399] to-[#059669] text-[#0D1117] flex items-center justify-center text-3xl shadow-xl">🏆</div>
          <h2 class="text-2xl font-semibold text-ink">טורניר האמצע — גביע הנוקאאוט</h2>
          <p class="text-sm text-muted font-semibold max-w-xl mx-auto">אין טורניר פעיל כרגע. ברגע שמנהל הליגה יפתח הרשמה, תוכל להיכנס עם דמי כניסה מהקופה ולהתמודד 1 על 1 מול החברים עד הגמר הגדול.</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-right">
            <div class="bet-tray rounded-xl p-3.5 border border-[#2B374A]">
              <div class="text-xs font-semibold text-[#E4E4E7] mb-1">🎟️ הרשמה מהקופה</div>
              <div class="text-xs text-muted font-semibold">משלמים דמי כניסה שנאספים לקופת פרסים אחת גדולה.</div>
            </div>
            <div class="bet-tray rounded-xl p-3.5 border border-[#2B374A]">
              <div class="text-xs font-semibold text-[#E4E4E7] mb-1">⚔️ נוקאאוט 1 על 1</div>
              <div class="text-xs text-muted font-semibold">ממלאים ניחושים למחזור + שאלת שובר שוויון. המנצח עולה שלב.</div>
            </div>
            <div class="bet-tray rounded-xl p-3.5 border border-[#2B374A]">
              <div class="text-xs font-semibold text-[#E4E4E7] mb-1">👑 המנצח לוקח הכול</div>
              <div class="text-xs text-muted font-semibold">זוכה הגמר גורף את הקופה (או 70%/30% עם הסגן).</div>
            </div>
          </div>
        </div>
        ${createFormHtml}
      </div>
    `;
  }

  const approvedMembers = state.members.filter(m => m.status === 'approved');
  const isJoined = trn.participants.includes(member.uid);
  const payoutLabel = trn.payoutMode === 'split_70_30' ? 'מקום 1 (70%) • מקום 2 (30%)' : 'המנצח לוקח הכל (100%)';

  // Registration Phase
  if (trn.status === 'registration') {
    return `
      <div class="space-y-4">
        <div class="hero-surface card-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/35 text-[#F4F4F5] text-xs font-semibold mb-2">הרשמה פתוחה</div>
            <h2 class="text-2xl font-semibold text-ink">${esc(trn.title)}</h2>
            <p class="text-xs text-muted font-bold mt-1">דמי כניסה: <strong>${trn.entryFee} ₪</strong> • ${payoutLabel} • ${trn.requireAllOptIn ? 'נדרשת הצטרפות של כל החברים' : 'פתוח לכל מי שרוצה להשתתף'}</p>
          </div>
          <div class="text-left sm:text-right">
            <div class="text-xs text-muted font-bold">קופת הטורניר</div>
            <div class="text-2xl font-semibold text-[#E4E4E7]">${trn.pot} ₪</div>
            <div class="text-[11px] text-muted font-bold">${trn.participants.length}${trn.requireAllOptIn ? '/' + approvedMembers.length : ''} נרשמו</div>
          </div>
        </div>

        <div class="card-surface rounded-2xl p-5 space-y-4">
          <div class="rounded-xl bg-[#10161E] border border-[#2B374A] p-4 space-y-3">
            <div class="text-sm font-semibold text-[#E4E4E7]">1. רוצה להיכנס לטורניר? (${trn.entryFee} ₪)</div>
            <div class="flex flex-wrap items-center gap-2">
              ${isJoined
                ? `<span class="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold">✅ אתה בפנים</span>
                   <button type="button" onclick="window.__leaveTournament()" class="px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold hover:bg-rose-500/25">צא והחזר ${trn.entryFee} ₪</button>`
                : `<button type="button" onclick="window.__joinTournament()" class="rose-btn px-5 py-2.5 rounded-xl text-xs font-semibold">כן, אני בפנים! (${trn.entryFee} ₪)</button>
                   <button type="button" onclick="window.__declineTournament()" class="px-4 py-2.5 rounded-xl bg-[#1B2330] border border-[#2B374A] text-muted text-xs font-semibold hover:text-rose-300">${(trn.declinedUids || []).includes(member.uid) ? 'סימנת לא הפעם ✓' : 'לא הפעם'}</button>`
              }
            </div>
            <div class="pt-3 border-t border-[#242E3D] space-y-2">
              <div class="text-sm font-semibold text-[#E4E4E7]">2. איזו שיטת ניקוד עדיפה לדעתך?</div>
              <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <button type="button" onclick="window.__voteTournamentScoring('hits')" class="px-4 py-2 rounded-xl border transition ${(trn.scoringVotes && trn.scoringVotes[member.uid]) === 'hits' ? 'gold-btn border-[#10B981]' : 'bg-[#1B2330] text-ink border-[#2B374A] hover:border-[#10B981]/50'}">
                  🎯 לפי מי מנצח (כמות פגיעות) • ${Object.values(trn.scoringVotes || {}).filter(v => v === 'hits').length} קולות
                </button>
                <button type="button" onclick="window.__voteTournamentScoring('profit')" class="px-4 py-2 rounded-xl border transition ${(trn.scoringVotes && trn.scoringVotes[member.uid]) === 'profit' ? 'gold-btn border-[#10B981]' : 'bg-[#1B2330] text-ink border-[#2B374A] hover:border-[#10B981]/50'}">
                  💰 לפי כמות רווח (סכום יחסים) • ${Object.values(trn.scoringVotes || {}).filter(v => v === 'profit').length} קולות
                </button>
              </div>
            </div>
          </div>
          <div class="text-sm font-semibold text-ink">משתתפים שנרשמו:</div>
          <div class="flex flex-wrap gap-2">
            ${trn.participants.length ? trn.participants.map(uid => {
              const u = state.members.find(m => m.uid === uid);
              return `<span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#10161E] border border-[#2B374A] text-xs font-semibold text-ink">${renderAvatar(u, 'w-5 h-5 text-xs')}<span>${esc(u ? u.name : uid)}</span></span>`;
            }).join('') : `<span class="text-xs text-muted font-bold">עדיין לא נרשמו שחקנים — היה הראשון!</span>`}
          </div>
          ${isAdm ? `
            <div class="pt-3 border-t border-[#242E3D] flex flex-wrap items-center justify-between gap-2">
              <button type="button" onclick="window.__startTournamentBracket()" class="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500">הגרל עץ והתחל טורניר! 🎲</button>
              <button type="button" onclick="window.__resetTournament()" class="px-3 py-2 rounded-xl bg-[#10161E] border border-[#2B374A] text-muted text-xs font-bold hover:text-rose-300">בטל טורניר</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // Active or Completed Phase
  const curStage = trn.stages[trn.currentStageIdx] || trn.stages[trn.stages.length - 1];
  const stageMatches = getStageMatches(curStage);
  const myPair = curStage ? (curStage.pairings || []).find(pr => pr.p1 === member.uid || pr.p2 === member.uid) : null;
  const oppUid = myPair ? (myPair.p1 === member.uid ? myPair.p2 : myPair.p1) : null;
  const oppUser = oppUid ? state.members.find(m => m.uid === oppUid) : null;
  const myPicks = myPair ? (myPair.p1 === member.uid ? (myPair.p1Picks || {}) : (myPair.p2Picks || {})) : {};
  const oppPicks = myPair ? (myPair.p1 === member.uid ? (myPair.p2Picks || {}) : (myPair.p1Picks || {})) : {};
  const myTbVal = myPair ? (myPair.p1 === member.uid ? myPair.p1Tiebreaker : myPair.p2Tiebreaker) : null;

  const champUser = trn.winnerUid ? state.members.find(m => m.uid === trn.winnerUid) : null;
  const runUpUser = trn.runnerUpUid ? state.members.find(m => m.uid === trn.runnerUpUid) : null;

  return `
    <div class="space-y-4">
      <div class="hero-surface card-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full ${trn.status === 'completed' ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-rose-500/15 border-rose-500/35 text-rose-300'} border text-xs font-semibold mb-2">
            ${trn.status === 'completed' ? 'הטורניר הסתיים' : `שלב נוכחי: ${esc(curStage ? curStage.name : '')}`}
          </div>
          <h2 class="text-2xl font-semibold text-ink">${esc(trn.title)}</h2>
          <p class="text-xs text-muted font-bold mt-1">${payoutLabel} • קופה: <strong class="text-[#E4E4E7]">${trn.pot} ₪</strong></p>
        </div>
        ${trn.status === 'completed' && champUser ? `
          <div class="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-right">
            <div class="text-xs font-semibold text-emerald-300">🏆 אלוף הטורניר: ${esc(champUser.name)}</div>
            ${runUpUser ? `<div class="text-[11px] font-bold text-muted mt-0.5">🥈 מקום שני: ${esc(runUpUser.name)}</div>` : ''}
          </div>
        ` : ''}
      </div>

      <!-- Bracket Overview -->
      <div class="card-surface rounded-2xl p-4 space-y-3">
        <h3 class="text-sm font-semibold text-[#E4E4E7]">עץ הנוקאאוט</h3>
        <div class="grid grid-cols-1 ${['md:grid-cols-1', 'md:grid-cols-2', 'md:grid-cols-3'][Math.min(2, Math.max(0, trn.stages.length - 1))]} gap-3">
          ${trn.stages.map((st, sIdx) => {
            const stMatches = getStageMatches(st);
            return `
              <div class="rounded-xl bg-[#10161E] border border-[#242E3D] p-3 space-y-2">
                <div class="text-xs font-semibold text-[#E4E4E7] flex items-center justify-between">
                  <span>${esc(st.name)}</span>
                  <span class="text-[10px] text-muted">מחזור ${st.round}</span>
                </div>
                ${(st.pairings || []).map(pr => {
                  const u1 = state.members.find(m => m.uid === pr.p1);
                  const u2 = pr.p2 ? state.members.find(m => m.uid === pr.p2) : null;
                  const r1 = computeTournamentPickScore(pr.p1Picks, stMatches);
                  const r2 = pr.p2 ? computeTournamentPickScore(pr.p2Picks, stMatches) : { hits: 0, profit: 0 };
                  const h1 = trn.scoringMode === 'profit' ? `${r1.profit >= 0 ? '+' : ''}${r1.profit}₪` : r1.hits;
                  const h2 = trn.scoringMode === 'profit' ? `${r2.profit >= 0 ? '+' : ''}${r2.profit}₪` : r2.hits;
                  return `
                    <div class="rounded-lg bg-[#1B2330] border ${pr.p1 === member.uid || pr.p2 === member.uid ? 'border-[#10B981]/60' : 'border-[#242E3D]'} p-2.5 text-xs space-y-1">
                      <div class="flex items-center justify-between ${pr.winnerUid === pr.p1 ? 'text-emerald-300 font-semibold' : 'text-ink font-bold'}">
                        <span>${esc(u1 ? u1.name : pr.p1)} ${pr.winnerUid === pr.p1 ? '✅' : ''}</span>
                        <span class="tabular-nums">${h1}</span>
                      </div>
                      <div class="flex items-center justify-between ${pr.winnerUid === pr.p2 ? 'text-emerald-300 font-semibold' : 'text-muted font-bold'}">
                        <span>${u2 ? esc(u2.name) : 'עלייה אוטומטית (BYE)'} ${pr.winnerUid === pr.p2 ? '✅' : ''}</span>
                        <span class="tabular-nums">${u2 ? h2 : '-'}</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${trn.status === 'active' && myPair && !myPair.settled ? `
        <div class="card-surface rounded-2xl p-3.5 sm:p-4 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 class="text-base font-semibold text-ink">הדו-קרב שלך ב${esc(curStage.name)}: מול ${esc(oppUser ? oppUser.name : 'יריב')}</h3>
              <p class="text-xs text-muted font-bold">בחר מנצחת בכל משחק במחזור. הרווח/הפסד מתעדכן אוטומטית עם שריקת הפתיחה והסיום.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-[#10161E] border border-[#2B374A] text-xs font-semibold tabular-nums">
              ${(() => {
                const mySc = computeTournamentPickScore(myPicks, stageMatches);
                const oppSc = computeTournamentPickScore(oppPicks, stageMatches);
                return `
                  <span>אתה: ${fmtArrowProfit(mySc.liveProfit)}</span>
                  <span class="text-muted">|</span>
                  <span>יריב: ${fmtArrowProfit(oppSc.liveProfit)}</span>
                  ${trn.scoringMode !== 'profit' ? `<span class="text-muted">• פגיעות ${mySc.hits}:${oppSc.hits}</span>` : ''}
                `;
              })()}
            </div>
          </div>

          <div class="space-y-2">
            ${stageMatches.map(m => {
              const started = isMatchStarted(m);
              const mp = myPicks[m.id];
              const op = started ? oppPicks[m.id] : null;
              const myPerf = computeTournamentMatchProfit(mp, m);
              const oppPerf = started ? computeTournamentMatchProfit(op, m) : null;
              return `
                <div class="rounded-xl bg-[#10161E] border border-[#242E3D] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-ink">
                    <span>${esc(m.home)} vs ${esc(m.away)}</span>
                    <span class="text-[11px] text-muted font-bold">${esc(getMatchDateLabel(m))}</span>
                    ${m.status === 'finished' ? `<span class="text-emerald-300">(${m.homeScore}:${m.awayScore})</span>` : m.status === 'live' ? `<span class="text-rose-400 animate-pulse">(חי ${m.homeScore ?? 0}:${m.awayScore ?? 0})</span>` : ''}
                    ${mp ? (
                      myPerf.state === 'finished'
                        ? `<span class="px-2 py-0.5 rounded-lg bg-[#1B2330] border border-[#242E3D] text-[11px]">${fmtArrowProfit(myPerf.profit)}</span>`
                        : myPerf.state === 'live'
                          ? `<span class="px-2 py-0.5 rounded-lg bg-[#1B2330] border border-[#242E3D] text-[11px]">חי: ${fmtArrowProfit(myPerf.profit)}</span>`
                          : `<span class="text-[11px] text-emerald-300/80 font-bold">צפי זכייה: +${myPerf.potential} ₪</span>`
                    ) : ''}
                  </div>
                  <div class="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div class="grid grid-cols-3 gap-1.5 text-xs font-semibold w-full sm:w-auto">
                      ${['1', 'X', '2'].map(pk => `
                        <button type="button" ${started ? 'disabled' : ''} onclick="window.__setTournamentPick('${m.id}', '${pk}')" class="px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg border transition truncate ${mp === pk ? 'gold-btn border-[#10B981]' : 'bg-[#1B2330] text-ink border-[#2B374A]'} ${started ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#10B981]/60'}">
                          ${pk === '1' ? esc(m.home) : pk === '2' ? esc(m.away) : 'תיקו'}
                        </button>
                      `).join('')}
                    </div>
                    ${started && op ? `
                      <span class="text-[11px] text-sky-300 font-bold whitespace-nowrap">
                        יריב: ${op} ${oppPerf && (oppPerf.state === 'finished' || oppPerf.state === 'live') ? `(${fmtArrowProfit(oppPerf.profit)})` : ''}
                      </span>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="rounded-xl bg-[#1B2330] border border-[#10B981]/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="text-xs font-bold text-ink">
              <span class="text-[#E4E4E7] font-semibold">שאלת שובר שוויון:</span> ${esc(curStage.tiebreakerQuestion || trn.tiebreakerQuestion)}
            </div>
            <div class="flex items-center gap-2">
              <input id="trn-my-tb" type="number" min="0" value="${myTbVal !== null && myTbVal !== undefined ? myTbVal : ''}" placeholder="תשובה" class="w-24 rounded-lg bg-[#10161E] border border-[#2B374A] px-2.5 py-1.5 text-xs font-semibold text-ink" />
              <button type="button" onclick="window.__saveTournamentTiebreaker()" class="px-3 py-1.5 rounded-lg bg-[#10B981]/20 border border-[#10B981]/50 text-[#F4F4F5] text-xs font-semibold">שמור</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${isAdm ? `
        <div class="card-surface rounded-2xl p-4 space-y-3">
          <h3 class="text-sm font-semibold text-[#E4E4E7]">ניהול טורניר (מנהל)</h3>
          ${trn.status === 'active' ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-bold">
              <div>
                <label class="block text-muted mb-1">תשובת שובר השוויון האמיתית (ריק = סה"כ שערים במשחקים שהסתיימו)</label>
                <input id="trn-admin-tb-ans" type="number" min="0" placeholder="אוטומטי" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold" />
              </div>
              ${curStage && curStage.pairings.length > 1 ? `
                <div>
                  <label class="block text-muted mb-1">מחזור לשלב הבא</label>
                  <select id="trn-next-comp-round" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold">
                    ${roundOptions.map(o => `<option value="${o.val}">${esc(o.label)}</option>`).join('')}
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-muted mb-1">שאלת שובר שוויון לשלב הבא</label>
                  <input id="trn-next-tb-q" type="text" value="${esc(trn.tiebreakerQuestion)}" class="w-full rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-ink font-bold" />
                </div>
              ` : ''}
            </div>
            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="window.__settleTournamentStage()" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500">הכרע שלב ועלה מנצחים</button>
              <button type="button" onclick="window.__resetTournament()" class="px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold">אפס טורניר</button>
            </div>
          ` : `
            <div class="space-y-3">
              <button type="button" onclick="window.__resetTournament()" class="px-4 py-2 rounded-xl bg-[#10161E] border border-[#2B374A] text-muted text-xs font-semibold">נקה ופתח טורניר חדש</button>
            </div>
          `}
        </div>
      ` : ''}
    </div>
  `;
}

function renderLeagueTableTab() {
  const enabledLeagues = getEnabledLeagues();
  let lv = ui.leagueTableView || enabledLeagues[0];
  if (!enabledLeagues.includes(lv)) { lv = enabledLeagues[0]; ui.leagueTableView = lv; }
  const isLeumit = lv === 'leumit';
  const isUcl = lv === 'ucl';
  const isEpl = lv === 'epl';
  const isLaliga = lv === 'laliga';
  const isUel = lv === 'uel';
  const isIlCup = lv === 'il_cup';
  const isCdr = lv === 'cdr';
  const isEflCup = lv === 'efl_cup';
  const isFaCup = lv === 'fa_cup';
  const isCup = isIlCup || isCdr || isEflCup || isFaCup;
  const rows = isCup ? [] : getStandingsList(lv);
  const cupMatches = isCup
    ? state.matches.filter(m => (m.league || 'ipl') === lv).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b))
    : [];
  const cupAdvancing = isCup
    ? cupMatches.filter(m => m.status === 'finished' && m.homeScore !== null && m.awayScore !== null && m.homeScore !== m.awayScore).map(m => m.homeScore > m.awayScore ? m.home : m.away)
    : [];
  const cupOpenCount = isCup ? cupMatches.filter(m => m.status === 'open').length : 0;
  const title = isIlCup ? 'גביע המדינה בישראל 2026/27'
    : isCdr ? 'גביע המלך הספרדי 2026/27'
    : isEflCup ? 'גביע הליגה אנגליה 2026/27'
    : isFaCup ? 'FA Cup אנגליה 2026/27'
    : isUel ? 'טבלת הליגה האירופית 2026/27'
    : isLaliga ? 'טבלת לה ליגה 2026/27'
    : isEpl ? 'טבלת הפרמייר ליג 2026/27'
    : isLeumit ? 'טבלת הליגה הלאומית 2026/27'
    : isUcl ? 'טבלת ליגת האלופות'
    : 'טבלת ליגת העל 2026/27';
  const sub = isIlCup
    ? `סיבוב ח׳ • נוקאאוט (${cupMatches.length} משחקים • ${cupOpenCount} פתוחים להימור)`
    : isCdr
      ? `32 האחרונות • נוקאאוט (${cupMatches.length} משחקים • ${cupOpenCount} פתוחים להימור)`
    : isEflCup
      ? `רבע גמר • נוקאאוט (${cupMatches.length} משחקים • ${cupOpenCount} פתוחים להימור)`
    : isFaCup
      ? `סיבוב 3 • נוקאאוט (${cupMatches.length} משחקים • ${cupOpenCount} פתוחים להימור)`
    : isUel
    ? `שלב הליגה (${rows.length} קבוצות) • 1–8: שמינית גמר • 9–24: פלייאוף • 25–36: הדחה`
    : isLaliga
      ? '1–4: ליגת האלופות • 5: ליגה אירופית • 18–20: ירידה'
    : isEpl
      ? '1–4: ליגת האלופות • 5: ליגה אירופית • 18–20: ירידה'
      : isUcl
        ? `שלב הליגה (${rows.length} קבוצות) • 1–8: שמינית גמר • 9–24: פלייאוף • 25–36: הדחה`
        : isLeumit
          ? '1–2: עלייה לליגת העל • 14–16: ירידה / מבחנים'
          : 'קו ירוק: פלייאוף עליון (1–6)';
  const tableTabs = [
    { id: 'ipl', label: 'ליגת העל' },
    { id: 'leumit', label: 'ליגה לאומית' },
    { id: 'ucl', label: 'ליגת האלופות' },
    { id: 'epl', label: 'פרמייר ליג' },
    { id: 'laliga', label: 'לה ליגה' },
    { id: 'uel', label: 'הליגה האירופית' },
    { id: 'il_cup', label: 'גביע המדינה' },
    { id: 'cdr', label: 'גביע המלך' },
    { id: 'efl_cup', label: 'גביע הליגה' },
    { id: 'fa_cup', label: 'FA Cup' }
  ].filter(t => enabledLeagues.includes(t.id));
  const cupBodyHtml = isCup ? `
      ${cupAdvancing.length ? `
        <div class="card-surface rounded-xl p-3 flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold text-emerald-300">✅ עלו לשלב הבא:</span>
          ${cupAdvancing.map(team => `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-200">
              ${renderTeamLogo(team, 'w-4 h-4')}
              <span>${esc(team)}</span>
            </span>
          `).join('')}
        </div>
      ` : ''}
      <div class="card-surface rounded-xl overflow-x-auto">
        <table class="w-full text-right text-xs sm:text-sm">
          <thead class="bg-cream text-muted font-semibold border-b border-[#242E3D]">
            <tr>
              <th class="py-3 px-3">מועד</th>
              <th class="py-3 px-3">קבוצת בית</th>
              <th class="py-3 px-3 text-center">תוצאה</th>
              <th class="py-3 px-3">קבוצת חוץ</th>
              <th class="py-3 px-3">סטטוס / עולה</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#242E3D]">
            ${cupMatches.map(m => {
              const isFin = m.status === 'finished';
              const isLive = m.status === 'live';
              const winner = (isFin && m.homeScore !== null && m.awayScore !== null && m.homeScore !== m.awayScore)
                ? (m.homeScore > m.awayScore ? m.home : m.away)
                : null;
              return `
                <tr>
                  <td class="py-3 px-3 text-xs font-bold text-muted whitespace-nowrap">
                    <div>${esc(getMatchDateLabel(m))}</div>
                    ${m.stadium ? `<div class="text-[10px] opacity-75">${esc(m.stadium)}</div>` : ''}
                  </td>
                  <td class="py-3 px-3">
                    <div class="flex items-center gap-2">
                      ${renderTeamLogo(m.home, 'w-6 h-6')}
                      <span class="font-semibold ${winner === m.home ? 'text-emerald-300' : 'text-ink'}">${esc(m.home)}</span>
                      <span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">בית</span>
                    </div>
                  </td>
                  <td class="py-3 px-3 text-center font-semibold tabular-nums">
                    ${isFin
                      ? `<span class="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 text-xs">${m.homeScore}:${m.awayScore}</span>`
                      : isLive
                        ? `<span class="px-2.5 py-1 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs animate-pulse">${m.homeScore ?? 0}:${m.awayScore ?? 0}</span>`
                        : `<span class="text-xs text-[#E4E4E7]">VS</span>`
                    }
                  </td>
                  <td class="py-3 px-3">
                    <div class="flex items-center gap-2">
                      ${renderTeamLogo(m.away, 'w-6 h-6')}
                      <span class="font-semibold ${winner === m.away ? 'text-emerald-300' : 'text-ink'}">${esc(m.away)}</span>
                      <span class="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] font-semibold">חוץ</span>
                    </div>
                  </td>
                  <td class="py-3 px-3 text-xs font-semibold">
                    ${winner
                      ? `<span class="text-emerald-300">✅ ${esc(winner)} עלתה</span>`
                      : isFin
                        ? `<span class="text-muted">הסתיים</span>`
                        : `<button type="button" onclick="window.__setLeague('${lv}');window.__setTab('dashboard')" class="px-2.5 py-1 rounded bg-[#10B981]/15 text-[#F4F4F5] border border-[#10B981]/35 hover:bg-[#10B981]/25 transition">למשחקים ↗</button>`
                    }
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>` : '';
  return `
    <div class="space-y-4">
      <div class="card-surface rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-semibold text-ink">${title}</h2>
          <p class="text-xs text-muted font-bold">${sub}${espnSyncState.lastSyncAt ? ' • סנכרון חי ' + espnSyncState.lastSyncAt : ''}</p>
        </div>
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap text-xs font-semibold max-w-full">
          ${tableTabs.map(t => `
            <button onclick="window.__setLeagueTable('${t.id}')" class="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-lg transition ${lv === t.id ? 'rose-btn' : 'bg-cream text-ink border border-[#242E3D] hover:border-[#10B981]/50'}">${renderLeagueIcon(t.id, 'w-4 h-4')}<span>${t.label}</span></button>
          `).join('')}
        </div>
      </div>
      ${isCup ? cupBodyHtml : `
      <div class="card-surface rounded-xl overflow-x-auto">
        <table class="w-full text-right text-xs sm:text-sm">
          <thead class="bg-cream text-muted font-semibold border-b border-[#242E3D]">
            <tr>
              <th class="py-3 px-2 sm:px-3">#</th>
              <th class="py-3 px-2 sm:px-3">קבוצה</th>
              <th class="py-3 px-2 sm:px-3 text-center">מש׳</th>
              <th class="py-3 px-3 hidden sm:table-cell">נ-ת-ה</th>
              <th class="py-3 px-3 hidden sm:table-cell">שערים</th>
              <th class="py-3 px-2 sm:px-3 text-center">הפרש</th>
              <th class="py-3 px-2 sm:px-3 text-center">נק׳</th>
              <th class="py-3 px-3 hidden md:table-cell">רצף אחרון</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#242E3D]">
            ${rows.map(s => {
              const borderCls = isUcl
                ? (s.pos === 8 ? 'border-b-2 border-emerald-600' : s.pos === 16 ? 'border-b-2 border-[#10B981]/60' : s.pos === 24 ? 'border-b-2 border-rose-500' : '')
                : (s.pos === 6 ? 'border-b-2 border-emerald-600' : '');
              const posCls = isUcl
                ? (s.pos <= 8 ? 'text-emerald-300' : s.pos <= 16 ? 'text-[#E4E4E7]' : s.pos <= 24 ? 'text-[#CBD5E1]' : 'text-muted')
                : (s.pos <= 6 ? 'text-emerald-300' : 'text-muted');
              const gdVal = s.gd !== undefined ? s.gd : ((Number(s.gf) - Number(s.ga) > 0 ? '+' : '') + (Number(s.gf) - Number(s.ga)));
              return `
              <tr class="${borderCls}">
                <td class="py-2.5 px-2 sm:px-3 font-semibold tabular-nums ${posCls}">${s.pos}</td>
                <td class="py-2.5 px-2 sm:px-3 min-w-0">
                  <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    ${renderTeamLogo(s.team, 'w-5 h-5 sm:w-6 sm:h-6 shrink-0')}
                    <span class="font-semibold text-ink truncate max-w-[130px] sm:max-w-none">${esc(s.team)}</span>
                  </div>
                </td>
                <td class="py-2.5 px-2 sm:px-3 text-center font-bold tabular-nums text-ink">${s.p}</td>
                <td class="py-2.5 px-3 hidden sm:table-cell font-bold tabular-nums text-muted">${s.w}-${s.d}-${s.l}</td>
                <td class="py-2.5 px-3 hidden sm:table-cell font-bold tabular-nums text-muted">${s.gf}:${s.ga}</td>
                <td class="py-2.5 px-2 sm:px-3 text-center font-bold tabular-nums text-muted" dir="ltr">${gdVal}</td>
                <td class="py-2.5 px-2 sm:px-3 text-center font-semibold tabular-nums text-[#E4E4E7]">${s.pts}</td>
                <td class="py-2.5 px-3 hidden md:table-cell">
                  <div class="flex gap-1">
                    ${(s.form || []).map(f => `<span class="w-5 h-5 rounded flex items-center justify-center font-semibold text-[10px] ${f === 'נ' ? 'bg-emerald-500/20 text-emerald-200' : f === 'ת' ? 'bg-[#10B981]/20 text-[#F4F4F5]' : 'bg-rose-500/20 text-rose-200'}">${f}</span>`).join('')}
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`}
    </div>
  `;
}

function renderChatTab(member) {
  const replyTarget = ui.replyToMsgId ? state.chatMessages.find(m => m.id === ui.replyToMsgId) : null;
  const replyUser = replyTarget ? state.members.find(u => u.uid === replyTarget.uid) : null;

  return `
    <div class="card-surface rounded-2xl flex flex-col h-[calc(100dvh-11.75rem)] sm:h-[calc(100dvh-9.5rem)] min-h-[380px] max-h-[780px]">
      <div class="p-3.5 sm:p-4 border-b border-[#242E3D] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-base sm:text-lg font-bold text-ink">צ׳אט הטראש-טוק של הליגה</h2>
          <p class="text-xs text-muted font-bold">יורדים אחד על השני, מצטטים ומתייגים חברים (@שם)</p>
        </div>
        <button type="button" onclick="window.__cycleChatMute()" class="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${ui.chatMuteMode === 'all' ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : ui.chatMuteMode === 'mentions' ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#F4F4F5]' : 'bg-rose-500/15 border-rose-500/35 text-rose-300'}">
          ${ui.chatMuteMode === 'all' ? '🔔 התראות: הכל' : ui.chatMuteMode === 'mentions' ? '📣 מושתק (חוץ מתיוג @)' : '🔇 מושתק לגמרי'}
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 scrollbar-thin bg-[#151B24]/60">
        ${state.chatMessages.map(msg => {
          const u = state.members.find(x => x.uid === msg.uid);
          const isMe = msg.uid === member.uid;
          const quoted = msg.replyTo ? state.chatMessages.find(x => x.id === msg.replyTo) : null;
          const quotedUser = quoted ? state.members.find(x => x.uid === quoted.uid) : null;
          return `
            <div class="flex ${isMe ? 'justify-start' : 'justify-end'}">
              <div class="max-w-[88%] sm:max-w-[70%] rounded-xl p-3 ${isMe ? 'bg-[#1B2330] border border-[#10B981]/30' : 'bg-[#1B2330] border border-[#242E3D]'}">
                <div class="flex items-center justify-between gap-3 mb-1">
                  <div class="flex items-center gap-1.5">
                    ${renderAvatar(u, 'w-5 h-5 text-[10px]')}
                    <span class="text-xs font-semibold ${isMe ? 'text-[#E4E4E7]' : 'text-ink'}">${esc(u ? u.name : 'שחקן')}</span>
                  </div>
                  <button type="button" onclick="window.__replyChat('${msg.id}')" class="text-[11px] font-bold text-muted hover:text-[#E4E4E7] py-0.5 px-1">צטט ↩</button>
                </div>
                ${quoted ? `
                  <div class="text-[11px] bg-cream border-r-2 border-[#00E701] pr-2 py-1 mb-1.5 text-muted rounded">
                    <span class="font-bold text-ink">${esc(quotedUser ? quotedUser.name : '')}:</span> ${esc(quoted.text)}
                  </div>
                ` : ''}
                <div class="text-sm text-ink font-medium break-words">${esc(msg.text)}</div>
                <div class="flex items-center gap-1 mt-2">
                  ${['🔥', '😂', '💀', '🤡'].map(em => {
                    const c = (msg.reactions && msg.reactions[em]) ? msg.reactions[em].length : 0;
                    return `<button type="button" onclick="window.__react('chat', '${msg.id}', '${em}')" class="min-w-[30px] min-h-[28px] px-1.5 py-0.5 rounded bg-cream border border-[#2F4553] hover:border-[#00E701] text-[11px] font-bold">${em}${c > 0 ? c : ''}</button>`;
                  }).join('')}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="p-3 border-t border-[#242E3D] bg-[#1B2330] rounded-b-2xl space-y-2">
        ${replyTarget ? `
          <div class="flex items-center justify-between gap-2 bg-cream rounded-lg px-3 py-1.5 text-xs text-ink border border-[#2F4553]">
            <span class="truncate">מצטט את <strong>${esc(replyUser ? replyUser.name : '')}</strong>: "${esc(replyTarget.text.slice(0, 45))}"</span>
            <button type="button" onclick="window.__replyChat(null)" aria-label="בטל ציטוט" class="w-7 h-7 flex items-center justify-center text-rose-300 font-semibold shrink-0">&times;</button>
          </div>
        ` : ''}
        <div class="flex items-center gap-1.5 overflow-x-auto touch-scroll-x pb-1 scrollbar-thin">
          <span class="text-[10px] font-semibold text-muted whitespace-nowrap shrink-0">תייג:</span>
          ${state.members.filter(u => u.status === 'approved' && u.uid !== member.uid).map(u => `
            <button type="button" data-mention="${esc(u.name)}" onclick="window.__insertMention(this.dataset.mention)" class="shrink-0 min-h-[30px] px-2.5 py-0.5 rounded-full bg-[#1B2330] border border-[#10B981]/30 text-[11px] font-semibold text-[#E4E4E7] whitespace-nowrap hover:border-[#10B981]">@${esc(String(u.name || '').split(/[\s(]+/)[0])}</button>
          `).join('')}
        </div>
        <div class="flex gap-1.5 overflow-x-auto touch-scroll-x pb-1 scrollbar-thin">
          ${QUICK_ROASTS.map(r => `
            <button type="button" onclick="window.__quickRoast('${esc(r)}')" class="shrink-0 min-h-[32px] px-2.5 py-1 rounded-full bg-cream border border-[#2F4553] text-[11px] font-bold text-ink whitespace-nowrap hover:border-[#00E701]">${esc(r)}</button>
          `).join('')}
        </div>
        <div class="flex gap-2">
          <input id="chat-input" type="text" placeholder="זרוק עקיצה לצ׳אט..." onkeydown="if(event.key==='Enter') window.__sendChat()" class="flex-1 min-w-0 min-h-[44px] rounded-xl bg-cream border border-[#2F4553] px-3 py-2.5 text-sm font-bold text-ink focus:outline-none focus:border-[#00E701]" />
          <button type="button" onclick="window.__sendChat()" class="min-h-[44px] px-5 py-2.5 rounded-xl rose-btn font-bold text-sm shrink-0">שלח</button>
        </div>
      </div>
    </div>
  `;
}

function renderAdminTab() {
  if (!canGiveMoney()) return '';
  const owner = isAdminUser();
  const moneyTabs = ['approvals', 'bailouts', 'bankroll'];
  if (!owner && !moneyTabs.includes(ui.adminSubTab)) ui.adminSubTab = 'approvals';
  const pendingMembers = state.members.filter(m => m.status === 'pending');
  const approvedMembers = state.members.filter(m => m.status === 'approved');
  const pendingBailouts = state.bailoutRequests.filter(b => b.status === 'pending');
  const adminLgFilter = ui.adminMatchLeague || 'all';
  const activeMatches = state.matches.filter(m => {
    const lg = m.league || 'ipl';
    if (adminLgFilter !== 'all' && lg !== adminLgFilter) return false;
    if (lg === 'ucl') return m.round === ui.selectedUclRound;
    if (lg === 'epl') return m.round === ui.selectedEplRound;
    if (lg === 'laliga') return m.round === ui.selectedLaligaRound;
    if (lg === 'uel') return m.round === ui.selectedUelRound;
    if (lg === 'leumit') return m.round === (ui.selectedLeumitRound || 17);
    if (lg === 'il_cup') return m.round === (ui.selectedIlCupRound || 8);
    if (lg === 'cdr') return m.round === (ui.selectedCdrRound || 32);
    if (lg === 'efl_cup') return m.round === (ui.selectedEflCupRound || 4);
    if (lg === 'fa_cup') return m.round === (ui.selectedFaCupRound || 3);
    return m.round === ui.selectedRound;
  }).sort((a, b) => getMatchKickoffTs(a) - getMatchKickoffTs(b));
  const apiFbKey = typeof getApiFootballKey === 'function' ? getApiFootballKey() : '';
  const workerUrl = typeof getWorkerUrl === 'function' ? getWorkerUrl() : '';

  const firestoreRules = FIRESTORE_RULES;

  return `
    <div class="space-y-5">
      <div class="card-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-semibold text-[#E4E4E7]">${owner ? `פאנל מנהל המערכת (${esc(ADMIN_EMAIL)})` : 'ניהול כסף בליגה'}</h2>
          <p class="text-xs text-muted font-bold">${owner ? 'אישור חברים, שליטה מלאה בקופות, אישור בקשות טעינה ועדכון תוצאות.' : 'אישור חברים עם סכום פתיחה, הוספה והורדה של כסף ובקשות טעינה.'}</p>
        </div>
        ${owner ? '<button onclick="window.__downloadHtml()" class="px-4 py-2 rounded-lg bg-cream border border-[#242E3D] text-ink text-xs font-semibold hover:border-[#C8185D]">הורד index.html מוכן</button>' : ''}
      </div>

      ${ui.syncMode !== 'cloud' ? `
        <div class="rounded-xl bg-rose-500/15 border border-rose-500/45 p-3 text-xs text-rose-100 font-bold flex items-center justify-between gap-3">
          <span>אתה כרגע במצב מקומי — אישורים ושינויים לא יגיעו לחברים! התנתק והתחבר עם Google כדי לעבור לסנכרון חי.</span>
          <button onclick="window.__logout()" class="px-3 py-1.5 rounded-lg rose-btn font-semibold shrink-0">התנתק עכשיו</button>
        </div>
      ` : ''}

      <div class="flex flex-wrap gap-2 text-xs font-medium">
        ${[
          { id: 'approvals', label: `ממתינים לאישור (${pendingMembers.length})` },
          { id: 'bailouts', label: `בקשות טעינה (${pendingBailouts.length})` },
          { id: 'bankroll', label: 'ניהול קופות' },
          { id: 'matches', label: `סטטוס משחקים אוטומטי (${activeMatches.length})` },
          { id: 'sync', label: 'סנכרון חי (365Scores) ואבטחה' }
        ].filter(t => owner || moneyTabs.includes(t.id)).map(t => `
          <button onclick="window.__setAdminSubTab('${t.id}')" class="px-3.5 py-2 rounded-lg ${ui.adminSubTab === t.id ? 'rose-btn' : 'bg-[#1B2330] text-ink border border-[#242E3D]'}">${t.label}</button>
        `).join('')}
      </div>

      ${ui.adminSubTab === 'approvals' ? `
        <div class="card-surface rounded-xl p-4 space-y-3">
          <h3 class="text-sm font-semibold text-ink">חברים הממתינים לאישור (מתחילים מ-0 אלא אם קבעת אחרת)</h3>
          ${pendingMembers.length === 0 ? `<div class="text-xs text-muted font-bold">אין בקשות הצטרפות ממתינות כרגע.</div>` : pendingMembers.map(m => `
            <div class="rounded-xl bg-cream border border-[#242E3D] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div class="font-semibold text-ink text-sm">${esc(m.name)}</div>
                <div class="text-xs text-muted font-bold" dir="ltr">${esc(m.email)}</div>
              </div>
              <div class="flex items-center gap-2">
                <input id="approve-amt-${m.uid}" type="number" min="0" value="0" placeholder="סכום פתיחה" class="w-28 rounded-lg bg-[#1B2330] border border-[#242E3D] px-2.5 py-1.5 text-xs font-semibold text-[#E4E4E7] tabular-nums" />
                <button onclick="window.__approveMember('${m.uid}')" class="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold">אשר</button>
                ${owner ? `<button onclick="window.__rejectMember('${m.uid}')" class="px-3.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold">דחה</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${ui.adminSubTab === 'bailouts' ? `
        <div class="card-surface rounded-xl p-4 space-y-3">
          <h3 class="text-sm font-semibold text-ink">בקשות טעינה — שחקנים שירדו ל-0 ₪</h3>
          ${pendingBailouts.length === 0 ? `<div class="text-xs text-muted font-bold">אין בקשות פתוחות.</div>` : pendingBailouts.map(b => {
            const u = state.members.find(x => x.uid === b.uid);
            return `
              <div class="rounded-xl bg-cream border border-rose-500/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div class="font-semibold text-ink text-sm">${esc(u ? u.name : 'שחקן')}</div>
                  <div class="text-xs text-muted font-bold mt-0.5">"${esc(b.message)}"</div>
                </div>
                <div class="flex items-center gap-2">
                  <input id="bail-amt-${b.id}" type="number" min="0" value="500" class="w-24 rounded-lg bg-[#1B2330] border border-[#242E3D] px-2.5 py-1.5 text-xs font-semibold text-[#E4E4E7] tabular-nums" />
                  <button onclick="window.__resolveBailout('${b.id}', true)" class="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold">אשר טעינה</button>
                  <button onclick="window.__resolveBailout('${b.id}', false)" class="px-3.5 py-1.5 rounded-lg bg-[#1B2330] border border-[#242E3D] text-ink text-xs font-semibold">דחה</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      ${ui.adminSubTab === 'bankroll' ? `
        <div class="card-surface rounded-xl p-4 space-y-3">
          <h3 class="text-sm font-semibold text-ink">ניהול קופות השחקנים</h3>
          <div class="space-y-2.5">
            ${approvedMembers.map(m => `
              <div class="rounded-xl bg-cream border border-[#242E3D] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-2.5">
                  ${renderAvatar(m, 'w-8 h-8 text-sm')}
                  <div>
                    <div class="font-semibold text-ink text-sm">${esc(m.name)}</div>
                    <div class="text-xs text-[#E4E4E7] font-semibold tabular-nums">יתרה: ${fmtMoney(m.balance)}</div>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button onclick="window.__adjustBal('${m.uid}', 500)" class="px-2.5 py-1.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 text-xs font-semibold">+500</button>
                  <button onclick="window.__adjustBal('${m.uid}', 100)" class="px-2.5 py-1.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/35 text-xs font-semibold">+100</button>
                  <button onclick="window.__adjustBal('${m.uid}', -100)" class="px-2.5 py-1.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold">-100</button>
                  <input id="exact-bal-${m.uid}" type="number" value="${m.balance}" class="w-24 rounded bg-[#1B2330] border border-[#242E3D] px-2 py-1 text-xs font-semibold text-ink tabular-nums" />
                  <button onclick="window.__setExactBal('${m.uid}')" class="px-2.5 py-1.5 rounded rose-btn text-xs font-semibold">קבע</button>
                  ${owner && m.role !== 'admin' ? `<button onclick="window.__askRemoveMember('${m.uid}')" class="px-2.5 py-1.5 rounded bg-[#1B2330] text-rose-300 border border-rose-500/35 text-xs font-semibold hover:bg-rose-500/25">הסר שחקן</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        ${ui.confirmRemoveUid ? (() => {
          const target = state.members.find(x => x.uid === ui.confirmRemoveUid);
          return `
            <div onclick="if(event.target===this) window.__cancelRemoveMember()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <div class="card-surface rounded-2xl max-w-sm w-full p-5 text-center space-y-4 shadow-xl">
                <h4 class="text-base font-semibold text-ink">להסיר את ${esc(target ? target.name : 'השחקן')} מהליגה?</h4>
                <p class="text-xs text-muted font-bold">השחקן יוסר מרשימת חברי הליגה ולא יוכל להמר עד שיאושר מחדש.</p>
                <div class="flex gap-2">
                  <button type="button" onclick="window.__confirmRemoveMember()" class="flex-1 min-h-[44px] py-2.5 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800">כן, הסר שחקן</button>
                  <button type="button" onclick="window.__cancelRemoveMember()" class="flex-1 min-h-[44px] py-2.5 rounded-lg bg-cream border border-[#242E3D] text-ink text-xs font-bold">ביטול</button>
                </div>
              </div>
            </div>
          `;
        })() : ''}
      ` : ''}

      ${ui.adminSubTab === 'matches' ? `
        <div class="card-surface rounded-xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-ink">🤖 מעקב משחקים אוטומטי 100% (365Scores Live Worker)</h3>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="window.__syncLive()" class="px-3 py-1.5 rounded-lg bg-[#0F212E] border border-[#00E701]/45 text-[#00E701] text-xs font-extrabold hover:bg-[#00E701]/10">🔄 רענן ענן עכשיו</button>
              <button type="button" onclick="window.__syncWorkerToday()" class="px-3 py-1.5 rounded-lg bg-[#0F212E] border border-[#FFDF1B]/45 text-[#FFDF1B] text-xs font-extrabold hover:bg-[#FFDF1B]/10">📅 משוך תוצאות היום</button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 text-[11px] font-semibold">
            ${[
              { id: 'all', label: 'כל 10 המפעלים' },
              { id: 'ipl', label: 'ליגת העל' },
              { id: 'leumit', label: 'ליגה לאומית' },
              { id: 'il_cup', label: 'גביע המדינה' },
              { id: 'ucl', label: 'אלופות' },
              { id: 'uel', label: 'אירופית' },
              { id: 'epl', label: 'פרמייר ליג' },
              { id: 'laliga', label: 'לה ליגה' },
              { id: 'cdr', label: 'גביע המלך' },
              { id: 'efl_cup', label: 'גביע הליגה' },
              { id: 'fa_cup', label: 'FA Cup' }
            ].map(f => `
              <button type="button" onclick="window.__setAdminMatchLeague('${f.id}')" class="px-2.5 py-1 rounded-lg border transition ${adminLgFilter === f.id ? 'bg-[#00E701] text-[#071A12] border-[#00E701]' : 'bg-[#0F212E] text-muted border-[#2F4553] hover:text-white'}">${f.label}</button>
            `).join('')}
          </div>
          ${activeMatches.map(m => {
            const statusBadge = m.status === 'finished'
              ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-xs font-semibold tabular-nums">✅ הסתיים ${m.homeScore ?? 0}:${m.awayScore ?? 0}</span>`
              : m.status === 'live'
                ? `<span class="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-semibold tabular-nums">🔴 חי ${m.homeScore ?? 0}:${m.awayScore ?? 0} (${esc(getLiveClockLabel(m))})</span>`
                : m.postponed
                  ? `<span class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 text-xs font-semibold">⏸️ נדחה</span>`
                  : isMatchEndedPendingResult(m)
                    ? `<span class="px-2.5 py-1 rounded-lg bg-[#0F212E] text-muted border border-[#2F4553] text-xs font-semibold">⏱️ ממתין לתוצאה</span>`
                    : isMatchStarted(m)
                      ? `<span class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 text-xs font-semibold">🔒 נעול ונחשף</span>`
                      : `<span class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/35 text-xs font-semibold">🟢 פתוח להימורים</span>`;
            const sourceTag = (m.from365Scores || m.fromWorker)
              ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">365Scores</span>'
              : m.fromApiFootball
                ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">API-Football</span>'
                : m.fromEspn
                  ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">ESPN גיבוי</span>'
                  : '<span class="text-[10px] px-1.5 py-0.5 rounded bg-[#0F212E] text-muted border border-[#2F4553]">לוח עונתי</span>';
            return `
            <div class="rounded-xl bg-[#0F212E] border border-[#2F4553] p-3.5 space-y-2">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-bold text-white text-sm">${esc(m.home)} — ${esc(m.away)}</span>
                    ${sourceTag}
                  </div>
                  <div class="text-xs text-muted font-bold">${esc(getMatchDateLabel(m))}</div>
                </div>
                ${statusBadge}
              </div>
              <div class="pt-1.5 border-t border-[#2F4553]/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted font-bold">
                <span>🤖 פציעות וחיסורים: ${
                  ((m.injuryImpact && (m.injuryImpact.homeLevel > 0 || m.injuryImpact.awayLevel > 0)))
                    ? `<span class="text-amber-300">${esc(m.injuryImpact.homeNote || '')}${m.injuryImpact.homeNote && m.injuryImpact.awayNote ? ' • ' : ''}${esc(m.injuryImpact.awayNote || '')}</span>`
                    : '<span class="text-emerald-300">סגל מלא / ללא חיסורים חריגים</span>'
                }</span>
              </div>
            </div>
          `;
          }).join('')}
        </div>
      ` : ''}
      ${ui.adminSubTab === 'sync' ? `
        <div class="card-surface rounded-xl p-4 space-y-4">
          <div class="rounded-xl bg-[#0F2A4A]/50 border border-sky-400/35 p-3.5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-semibold text-sky-200">☁️ שרת 365Scores חי (Cloudflare Worker חינמי 24/7)</h3>
                <p class="text-xs text-muted font-bold mt-0.5">מושך את כל 10 הליגות והמפעלים ישירות מ-365Scores בזמן אמת (גולים, כובשים, אדומים וסטטיסטיקות) עם גיבוי אוטומטי ל-ESPN.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold ${workerUrl ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35' : 'bg-[#1B2330] text-muted border border-[#242E3D]'}">
                ${workerUrl ? '☁️ Worker מחובר לכל הליגה' : '⚪ לא מוגדר'}
              </span>
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
              <input id="admin-worker-url" type="url" value="${esc(workerUrl)}" placeholder="https://riskscore-live.your-name.workers.dev" class="flex-1 rounded-lg bg-[#1B2330] border border-[#242E3D] px-3 py-2 text-xs font-bold text-ink" dir="ltr" />
              <button type="button" onclick="window.__saveWorkerUrl()" class="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap">שמור וחבר לכל הליגה</button>
              ${workerUrl ? `<button type="button" onclick="window.__clearWorkerUrl()" class="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-semibold whitespace-nowrap">נתק</button>` : ''}
            </div>
            ${workerUrl ? `
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="window.__testWorkerHealth()" class="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-semibold hover:bg-emerald-500/25">🩺 בדוק תקינות Worker</button>
                <button type="button" onclick="window.__syncWorkerToday()" class="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-semibold hover:bg-amber-500/25">📅 משוך תוצאות היום דרך Worker</button>
                ${workerSyncState.lastSyncAt ? `<span class="text-[11px] text-muted font-bold">סנכרון Worker אחרון: ${workerSyncState.lastSyncAt} (${workerSyncState.espnCount} משחקי 365Scores)</span>` : ''}
              </div>
            ` : ''}
            ${workerSyncState.error ? `<div class="text-xs text-rose-300 font-bold">שגיאת Worker: ${esc(workerSyncState.error)}</div>` : ''}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <h3 class="text-sm font-semibold text-ink">⚡ מנוע סנכרון ראשי: 365Scores (כל 10 הליגות ללא הגבלה)</h3>
              <p class="text-xs text-muted font-bold mt-0.5">365Scores מעדכן תוצאות, כובשים, בישולים, כרטיסים אדומים וסטטיסטיקות חיות לכל הליגות (כולל ליגת העל, לאומית וגביע המדינה), עם גיבוי אוטומטי ל-ESPN.</p>
            </div>
            <div class="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">✅ 365Scores פעיל</span>
              <span class="px-2.5 py-1 rounded-full ${(apiFbKey || workerSyncState.apiFbConfigured || (workerUrl && apiFootballState.remaining !== null)) ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35' : 'bg-[#1B2330] text-muted border border-[#242E3D]'}">
                ${(workerUrl && (workerSyncState.apiFbConfigured || apiFootballState.remaining !== null))
                  ? `⚡ API-Football מחובר דרך Worker${apiFootballState.remaining !== null ? ` (${apiFootballState.remaining}/${apiFootballState.limit} נותרו היום)` : ''}`
                  : apiFbKey
                    ? `⚡ API-Football מחובר מקומית${apiFootballState.remaining !== null ? ` (${apiFootballState.remaining}/${apiFootballState.limit} נותרו היום)` : ''}`
                    : '⚪ API-Football לא מוגדר'}
              </span>
            </div>
          </div>

          <div class="rounded-xl bg-cream border border-[#242E3D] p-3.5 space-y-3">
            <div class="text-xs text-muted font-bold">
              1. פתח חשבון חינמי (ללא אשראי) ב-<a href="https://dashboard.api-football.com/register" target="_blank" rel="noopener" class="text-sky-300 underline" dir="ltr">dashboard.api-football.com</a> והעתק את ה-API Key.<br/>
              2. הדבק כאן — המפתח נשמר <strong>רק במכשיר שלך</strong> (לא חשוף בגיטהאב!), והתוצאות מסונכרנות אוטומטית ל-Firestore עבור כל החברים בליגה.
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
              <input id="admin-apifb-key" type="password" value="${esc(apiFbKey)}" placeholder="הדבק כאן x-apisports-key מ-API-Football..." class="flex-1 rounded-lg bg-[#1B2330] border border-[#242E3D] px-3 py-2 text-xs font-bold text-ink" dir="ltr" />
              <button type="button" onclick="window.__saveApiFootballKey()" class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap">שמור ובדוק חיבור</button>
              ${apiFbKey ? `<button type="button" onclick="window.__clearApiFootballKey()" class="px-3 py-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-semibold whitespace-nowrap">נקה מפתח</button>` : ''}
            </div>
            ${apiFbKey ? `
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <button type="button" onclick="window.__syncApiFootballLive()" class="px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-200 text-xs font-semibold hover:bg-sky-500/25">⚡ משוך משחקים חיים עכשיו (בקשה 1)</button>
                <button type="button" onclick="window.__syncApiFootballToday()" class="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-semibold hover:bg-amber-500/25">📅 משוך את כל משחקי ותוצאות היום (בקשה 1)</button>
                ${apiFootballState.lastSyncAt ? `<span class="text-[11px] text-muted font-bold">סנכרון אחרון: ${apiFootballState.lastSyncAt}</span>` : ''}
              </div>
            ` : ''}
            ${apiFootballState.error ? `<div class="text-xs text-rose-300 font-bold">שגיאה אחרונה: ${esc(apiFootballState.error)}</div>` : ''}
          </div>

          <h3 class="text-sm font-semibold text-ink pt-2 border-t border-[#242E3D]">קישור הזמנה וחוקי אבטחת Firestore</h3>
          <div class="flex gap-2">
            <input type="text" readonly value="${esc(window.location.href.split('?')[0] + '?join=' + LEAGUE_ID)}" class="flex-1 rounded-lg bg-cream border border-[#242E3D] px-3 py-2 text-xs font-bold text-ink" dir="ltr" />
            <button onclick="window.__copyInvite()" class="px-4 py-2 rounded-lg rose-btn text-xs font-semibold">העתק הזמנה</button>
          </div>
          <p class="text-xs text-muted font-bold">הדבק את החוקים האלו ב-Firebase Console -> Firestore Rules כדי לנעול את כתיבת הניהול לאימייל שלך בלבד:</p>
                    <pre class="rounded-xl bg-[#0F212E] border border-[#2F4553] text-[#00E701] p-3.5 text-xs overflow-x-auto font-mono" dir="ltr">${esc(firestoreRules)}</pre>
          <button onclick="window.__copyRules()" class="px-4 py-2 rounded-lg bg-cream border border-[#242E3D] text-ink text-xs font-semibold">העתק חוקי אבטחה</button>
        </div>
      ` : ''}
    </div>
  `;
}

async function deleteCurrentLeague() {
  if (!isSuperAdmin()) {
    showToast('רק מנהל יכול למחוק ליגה', 'red');
    return;
  }
  if (LEAGUE_ID === DEFAULT_LEAGUE_ID) {
    showToast('לא ניתן למחוק את הליגה הראשית', 'red');
    return;
  }
  const deletedId = LEAGUE_ID;
  unregisterMyLeague(deletedId);
  try { localStorage.removeItem(getStorageKey()); } catch (e) {}
  if (unsubCloud) { try { unsubCloud(); } catch (e) {} unsubCloud = null; }
  if (firebaseReady && db && fbStoreMod && fbStoreMod.deleteDoc) {
    try {
      await fbStoreMod.deleteDoc(fbStoreMod.doc(db, 'leagues', deletedId));
    } catch (e) {
      console.warn('Delete league doc error:', e);
    }
  }
  LEAGUE_ID = DEFAULT_LEAGUE_ID;
  try { localStorage.setItem(ACTIVE_LEAGUE_KEY, DEFAULT_LEAGUE_ID); } catch (e) {}
  ui.confirmDeleteLeague = false;
  ui.leagueModalOpen = false;
  ui.cloudHydrated = false;
  state = loadLocalState();
  if (firebaseReady && db) subscribeCloudLeague();
  showToast(`הליגה ${deletedId} נמחקה`, 'green');
  render();
}

function switchToLeague(newId) {
  const clean = String(newId || '').trim();
  if (!clean) {
    showToast('הכנס קוד ליגה או קישור הזמנה', 'red');
    return;
  }
  let code = clean;
  try {
    if (clean.includes('http') || clean.includes('join=') || clean.includes('league=')) {
      const u = new URL(clean.startsWith('http') ? clean : ('https://x.com/' + clean));
      code = (u.searchParams.get('join') || u.searchParams.get('league') || clean).trim();
    }
  } catch (e) {}
  LEAGUE_ID = code;
  try { localStorage.setItem(ACTIVE_LEAGUE_KEY, LEAGUE_ID); } catch (e) {}
  if (unsubCloud) { try { unsubCloud(); } catch (e) {} unsubCloud = null; }
  ui.cloudHydrated = false;
  state = loadLocalState();
  state.leagueId = LEAGUE_ID;
  ui.leagueModalOpen = false;
  registerMyLeague(LEAGUE_ID, state.leagueName || LEAGUE_ID);
  if (firebaseReady && db) subscribeCloudLeague();
  showToast(`עברת לליגה ${LEAGUE_ID}`, 'green');
  render();
}

function createNewLeague(nameInput, enabledLeaguesInput) {
  // anyone signed in may open a league; only the system owner gets more than money handling
  const owner = isSuperAdmin();
  if (!ui.currentUser || (!owner && (ui.currentUser.isLocal || !firebaseReady || !db))) {
    showToast('צריך להתחבר כדי לפתוח ליגה', 'red');
    return;
  }
  const name = String(nameInput || '').trim();
  if (!name) {
    showToast('הכנס שם לליגה החדשה', 'red');
    return;
  }
  const enabledLeagues = (Array.isArray(enabledLeaguesInput) && enabledLeaguesInput.length)
    ? enabledLeaguesInput
    : ['ipl', 'ucl', 'epl', 'laliga'];
  const ownerUidBefore = (state.members.find(m => (m.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) || {}).uid;
  const code = 'RS-' + Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
  LEAGUE_ID = code;
  try { localStorage.setItem(ACTIVE_LEAGUE_KEY, LEAGUE_ID); } catch (e) {}
  if (unsubCloud) { try { unsubCloud(); } catch (e) {} unsubCloud = null; }
  ui.cloudHydrated = false;

  const fresh = createInitialState();
  fresh.leagueId = code;
  fresh.leagueName = name;
  fresh.enabledLeagues = enabledLeagues;
  if (ui.currentUser) {
    fresh.adminEmail = ADMIN_EMAIL;
    fresh.managerUid = owner ? '' : ui.currentUser.uid;
    fresh.members = [{
      uid: ui.currentUser.uid,
      email: ui.currentUser.email || '',
      name: ui.currentUser.displayName || (ui.currentUser.email || '').split('@')[0] || 'מנהל הליגה',
      avatar: owner ? '👑' : '⚽',
      role: owner ? 'admin' : 'player',
      status: 'approved',
      balance: owner ? 1000 : 0,
      totalWon: 0,
      totalStaked: 0,
      hits: 0,
      misses: 0,
      streak: 0,
      upsetHits: 0,
      joinedAt: new Date().toISOString()
    }];
  }
  state = fresh;
  registerMyLeague(code, name);
  saveLocalCache();
  if (firebaseReady && db) {
    const doc = { ...buildFullCloudMaps(), adminEmail: ADMIN_EMAIL, managerUid: fresh.managerUid || '' };
    fbStoreMod.setDoc(fbStoreMod.doc(db, 'leagues', LEAGUE_ID), doc, { merge: true })
      .then(() => {
        const boss = ownerUidBefore;
        if (!owner && boss) sendPushToUsers([boss], '🏆 נפתחה ליגה חדשה', `${name} • קוד ${code}`, 'league_new_' + code, 'system', 'dashboard');
      })
      .catch((e) => showToast('הליגה לא נשמרה בענן: ' + (e.code || e.message || ''), 'red'));
    subscribeCloudLeague();
  }
  const inviteUrl = window.location.href.split('?')[0] + '?join=' + LEAGUE_ID;
  copyTextFallback(inviteUrl, `ליגה "${name}" נוצרה! קישור ההזמנה הועתק`);
  ui.selectedLeague = enabledLeagues.length === 1 ? enabledLeagues[0] : 'all';
  ui.leagueTableView = enabledLeagues[0];
  ui.leagueModalOpen = false;
  render();
}

function renderLeagueModal() {
  if (!ui.leagueModalOpen) return '';
  const inviteUrl = window.location.href.split('?')[0] + '?join=' + LEAGUE_ID;
  const canCreate = isSuperAdmin();
  const canOpen = canCreate || Boolean(ui.currentUser && !ui.currentUser.isLocal);
  return `
    <div onclick="if(event.target===this) window.__closeLeagueModal()" class="fixed inset-0 z-50 bg-[#030712]/80 modal-backdrop flex items-end sm:items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
      <div class="card-surface modal-panel rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-4 shadow-2xl border border-[#10B981]/40 overflow-y-auto scrollbar-thin">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base sm:text-lg font-bold text-ink">${canCreate ? 'ליגות פרטיות — יצירה והצטרפות' : 'ליגות פרטיות — מעבר והצטרפות'}</h3>
          <button type="button" onclick="window.__closeLeagueModal()" aria-label="סגור" class="modal-close-btn">&times;</button>
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-semibold text-ink">הליגות שלי — מעבר מהיר</div>
          <div class="max-h-36 overflow-y-auto scrollbar-thin space-y-1.5">
            ${getMyLeagues().map(lg => {
              const isActive = lg.id === LEAGUE_ID;
              return `
                <button type="button" onclick="window.__switchLeague('${esc(lg.id)}')" class="w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-right transition ${isActive ? 'bg-[#10B981]/15 border-[#10B981] text-[#F4F4F5]' : 'bg-[#10161E] border-[#242E3D] text-ink hover:border-[#10B981]/50'}">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold truncate">${esc(lg.name)}</div>
                    <div class="text-[10px] text-muted font-bold tabular-nums">${esc(lg.id)}</div>
                  </div>
                  <span class="text-[11px] font-semibold shrink-0 ${isActive ? 'text-[#00E701]' : 'text-muted'}">${isActive ? 'פעילה ✓' : 'עבור →'}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="bet-tray rounded-xl p-3 space-y-2">
          <div class="text-xs font-bold text-muted">הליגה הפעילה כרגע: <strong class="text-[#E4E4E7]">${esc(state.leagueName || 'ליגת החבר׳ה')}</strong></div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input type="text" readonly value="${esc(inviteUrl)}" onclick="this.select()" class="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#1B2330] border border-[#2F4553] px-3 py-2 text-xs font-bold text-ink" dir="ltr" />
            <button type="button" onclick="window.__copyInvite()" class="min-h-[44px] px-4 py-2 rounded-xl rose-btn text-xs font-bold shrink-0">העתק קישור</button>
          </div>
          <div class="flex items-center justify-between gap-2 pt-0.5">
            <div class="text-[11px] text-muted font-bold">קוד ליגה: <span class="text-ink font-semibold tabular-nums">${esc(LEAGUE_ID)}</span></div>
            ${canCreate && LEAGUE_ID !== DEFAULT_LEAGUE_ID ? (
              ui.confirmDeleteLeague
                ? `<div class="flex items-center gap-1.5">
                     <button type="button" onclick="window.__deleteCurrentLeague()" class="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold">אשר מחיקה</button>
                     <button type="button" onclick="window.__cancelDeleteLeague()" class="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1B2330] text-muted text-[11px] font-bold">ביטול</button>
                   </div>`
                : `<button type="button" onclick="window.__askDeleteLeague()" class="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-semibold hover:bg-rose-500/25">מחק ליגה</button>`
            ) : ''}
          </div>
        </div>

        ${canOpen ? `
          <div class="border-t border-[#242E3D] pt-3 space-y-2.5">
            <div class="text-xs font-semibold text-[#E4E4E7]">צור ליגה חדשה</div>
            ${canCreate ? '' : '<div class="text-[11px] font-bold text-muted">תהיה מנהל הכסף של הליגה: אישור חברים והוספה או הורדה של כסף.</div>'}
            <input id="new-league-name" type="text" placeholder="שם הליגה (לדוגמה: ליגת האלופות של החבר׳ה)" class="w-full min-h-[44px] rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-xs font-bold text-ink focus:outline-none focus:border-[#00E701]" />
            <div class="space-y-1.5">
              <div class="text-[11px] font-bold text-muted">בחר אילו ליגות יהיו פתוחות להימור:</div>
              <div class="grid grid-cols-2 gap-2 text-xs font-semibold">
                ${[
                  { id: 'ipl', label: 'ליגת העל' },
                  { id: 'leumit', label: 'ליגה לאומית' },
                  { id: 'ucl', label: 'ליגת האלופות' },
                  { id: 'epl', label: 'פרמייר ליג' },
                  { id: 'laliga', label: 'לה ליגה' },
                  { id: 'uel', label: 'הליגה האירופית' },
                  { id: 'il_cup', label: 'גביע המדינה' },
                  { id: 'cdr', label: 'גביע המלך' },
                  { id: 'efl_cup', label: 'גביע הליגה' },
                  { id: 'fa_cup', label: 'FA Cup' }
                ].map(opt => `
                  <label class="flex items-center gap-2 min-h-[40px] px-2.5 py-2 rounded-xl bg-[#10161E] border border-[#242E3D] hover:border-[#10B981]/50 cursor-pointer select-none">
                    <input type="checkbox" value="${opt.id}" checked class="new-league-cb accent-[#10B981] w-4 h-4 rounded shrink-0" />
                    ${renderLeagueIcon(opt.id, 'w-4 h-4 shrink-0')}
                    <span class="truncate">${opt.label}</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <button type="button" onclick="window.__submitCreateLeague()" class="rose-btn w-full min-h-[46px] py-2.5 rounded-xl text-xs font-bold">צור ליגה וקבל קישור הזמנה</button>
          </div>
        ` : ''}

        <div class="border-t border-[#242E3D] pt-3 space-y-2">
          <div class="text-xs font-semibold text-ink">הצטרף לליגה קיימת</div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input id="join-league-input" type="text" placeholder="קוד ליגה או קישור הזמנה" class="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#10161E] border border-[#2B374A] px-3 py-2 text-xs font-bold text-ink focus:outline-none focus:border-[#00E701]" dir="ltr" />
            <button type="button" onclick="window.__switchLeague(document.getElementById('join-league-input').value)" class="min-h-[44px] px-5 py-2 rounded-xl bg-[#1B2330] border border-[#10B981]/50 text-[#E4E4E7] text-xs font-bold hover:bg-[#1E355E] shrink-0">הצטרף</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function normalizeWhatsAppPhone(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('05')) digits = '972' + digits.slice(1);
  else if (digits.startsWith('0')) digits = '972' + digits.slice(1);
  return digits;
}

function buildStandingsWhatsAppText() {
  const approved = [...state.members].filter(m => m.status === 'approved').sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const lines = [
    `🏆 *${state.leagueName || 'RiskScore'} — טבלת החברים העדכנית (מחזור ${ui.selectedRound})*`,
    ''
  ];
  approved.forEach((m, idx) => {
    const profit = (m.balance || 0) - 1000;
    const pStr = profit >= 0 ? `+₪${profit}` : `-₪${Math.abs(profit)}`;
    lines.push(`${idx + 1}. ${m.name} — *₪${m.balance}* (${pStr}) | פגיעות: ${m.hits || 0}`);
  });
  lines.push('');
  lines.push(`🔗 כניסה לליגה: ${window.location.href.split('?')[0]}?join=${LEAGUE_ID}`);
  return lines.join('\n');
}

function sendStandingsToWhatsApp() {
  const text = buildStandingsWhatsAppText();
  const phone = normalizeWhatsAppPhone(state.whatsappPhone);
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  if (ui.roundReadyForWhatsapp) {
    state.lastWhatsappRound = ui.roundReadyForWhatsapp;
    ui.roundReadyForWhatsapp = null;
    saveLocalCache();
    saveCloudPatch({ lastWhatsappRound: state.lastWhatsappRound });
  }
  window.open(url, '_blank');
}

function saveWhatsAppPhone(val) {
  state.whatsappPhone = String(val || '').trim();
  saveLocalCache();
  saveCloudPatch({ whatsappPhone: state.whatsappPhone });
  showToast('מספר הוואטסאפ נשמר בליגה!', 'green');
  render();
}


function checkAndGrantSafetyAllowance(member) {
  if (!member || member.status !== 'approved') return false;
  if (String(member.name || '').startsWith('🤖')) return false; // the payouts account gets no allowance
  if (ui.syncMode === 'cloud' && !ui.cloudHydrated) return false;
  if ((member.balance || 0) > 50) return false;
  const hasOpenBets = state.bets.some(b => b.uid === member.uid && !b.settled && b.sport !== 'season');
  if (hasOpenBets) return false;
  const hasLockedH2H = (state.h2hChallenges || []).some(c => c.status === 'accepted' && (c.challengerUid === member.uid || c.opponentUid === member.uid));
  if (hasLockedH2H) return false;
  if (member.lastAutoGrantAt) {
    const elapsed = Date.now() - new Date(member.lastAutoGrantAt).getTime();
    if (!isNaN(elapsed) && elapsed < 7 * 86400000) return false;
  }
  const grantAmount = 200;
  const nowIso = new Date().toISOString();
  member.balance = (member.balance || 0) + grantAmount;
  member.lastAutoGrantAt = nowIso;
  const ledObj = {
    id: 'led_' + Date.now() + '_grant_' + member.uid,
    uid: member.uid,
    type: 'auto_grant',
    amount: grantAmount,
    note: 'מענק התאוששות אוטומטי (+200 ₪, יתרה של 50 ₪ או פחות ללא הימורים פתוחים)',
    actor: 'מערכת',
    createdAt: nowIso
  };
  state.ledger.unshift(ledObj);
  saveCloudPatch({
    membersMap: { [member.uid]: member },
    ledgerMap: { [ledObj.id]: ledObj }
  });
  showToast('🎁 קיבלת מענק התאוששות אוטומטי של 200 ₪ כדי לחזור למשחק!', 'green');
  return true;
}

function renderRulesTab() {
  return `
    <div class="space-y-5 max-w-5xl mx-auto">
      <button type="button" onclick="openExplainer()" class="w-full min-h-[46px] rounded-xl border border-[#00E701]/50 bg-[#00E701]/10 text-sm font-black text-ink">▶️ איך זה עובד? צפו בסרטון</button>
      <div class="hero-surface rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/40 text-[#F4F4F5] text-xs font-medium mb-2">📜 ספר החוקים הרשמי</div>
          <h2 class="text-2xl sm:text-3xl font-semibold text-ink">כללים, חוקי הליגה וטורניר האמצע</h2>
          <p class="text-sm text-muted font-semibold mt-1">כל מה שצריך לדעת על שיטת הניחושים, החשיפה בשריקה, הקומבו, טורניר הנוקאאוט והקופה.</p>
        </div>
        <div class="flex flex-wrap gap-2 shrink-0">
          <span class="px-3 py-1.5 rounded-xl bg-[#10161E] border border-[#10B981]/30 text-xs font-medium text-[#E4E4E7]">💎 כסף דמו בלבד</span>
          <span class="px-3 py-1.5 rounded-xl bg-[#10161E] border border-[#2B374A] text-xs font-medium text-emerald-300">🤖 סנכרון חי מ-365Scores</span>
        </div>
      </div>

      <!-- Featured Tournament Rules Card -->
      <div class="hero-surface rounded-2xl p-5 sm:p-6 space-y-4 border border-[#10B981]/45">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-10 h-10 rounded-xl bg-gradient-to-br from-[#34D399] to-[#059669] text-[#0D1117] flex items-center justify-center text-xl shadow-lg">🏆</span>
            <div>
              <h3 class="text-lg sm:text-xl font-semibold text-[#F4F4F5]">טורניר האמצע — גביע הנוקאאוט של החברים</h3>
              <p class="text-xs text-muted font-bold">תחרות ראש בראש בשיטת גביע אמיתי, במקביל לליגה הרגילה</p>
            </div>
          </div>
          <span class="px-3 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/40 text-[#F4F4F5] text-[11px] font-semibold">קופה נפרדת • 1 על 1</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="bet-tray rounded-xl p-4 space-y-1.5 border border-[#2B374A]">
            <div class="text-xs font-semibold text-[#E4E4E7]">1️⃣ מה זה הטורניר?</div>
            <p class="text-xs text-ink/90 leading-relaxed font-semibold">
              טורניר גביע קצר ומותח בשיטת <strong>נוקאאוט (1 נגד 1)</strong>. המשתתפים מוגרלים למשחקי ראש בראש על מחזור אמיתי של משחקים — המפסיד מודח והמנצח עולה לשלב הבא עד הגמר.
            </p>
          </div>
          <div class="bet-tray rounded-xl p-4 space-y-1.5 border border-[#2B374A]">
            <div class="text-xs font-semibold text-[#E4E4E7]">2️⃣ איך נכנסים?</div>
            <p class="text-xs text-ink/90 leading-relaxed font-semibold">
              כשהמנהל פותח הרשמה בלשונית <strong>🏆 טורניר</strong>, לוחצים על הצטרפות ומשלמים דמי כניסה מהקופה (למשל 100 ₪). כל דמי הכניסה נאספים לקופת הפרסים של הטורניר.
            </p>
          </div>
          <div class="bet-tray rounded-xl p-4 space-y-1.5 border border-[#2B374A]">
            <div class="text-xs font-semibold text-[#E4E4E7]">3️⃣ איך מנצחים?</div>
            <p class="text-xs text-ink/90 leading-relaxed font-semibold">
              בכל שלב ממלאים סימונים למשחקי הסיבוב + <strong>שאלת שובר שוויון</strong> (כמו סך השערים). מי שפוגע ביותר משחקים — או קרוב יותר בשובר השוויון במקרה של תיקו — עולה שלב. האלוף לוקח <strong>100% מהקופה</strong> (או 70%/30% עם הסגן).
            </p>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="card-surface rounded-2xl p-5 space-y-2.5">
          <div class="flex items-center gap-2 text-base font-semibold text-[#E4E4E7]"><span>🔒</span><span>סודיות וחשיפה בשריקה</span></div>
          <p class="text-sm text-ink/85 leading-relaxed font-semibold">
            הסימונים של כל החברים מוסתרים לחלוטין עד שריקת הפתיחה של כל משחק בנפרד — אפס העתקות, משחק נטו. לפני המשחק רואים רק מי כבר שלח הימור, ובשריקה הכול נחשף לכולם עם עקיצות הטראש-טוק.
          </p>
        </div>

        <div class="card-surface rounded-2xl p-5 space-y-2.5">
          <div class="flex items-center gap-2 text-base font-semibold text-[#E4E4E7]"><span>🎯</span><span>טופס קומבו (משולב)</span></div>
          <p class="text-sm text-ink/85 leading-relaxed font-semibold">
            אפשר לשלב בין 2 ל-10 משחקים בטופס קומבו אחד בלחיצה מהירה על 1/X/2 או דרך כפתור <strong>+ קומבו</strong>. היחסים מוכפלים זה בזה לזכייה ענקית, אבל חובה לפגוע ב<strong>כל המשחקים בטופס</strong>.
          </p>
        </div>

        <div class="card-surface rounded-2xl p-5 space-y-2.5">
          <div class="flex items-center gap-2 text-base font-semibold text-[#E4E4E7]"><span>⚔️</span><span>אתגרי ראש בראש (H2H)</span></div>
          <p class="text-sm text-ink/85 leading-relaxed font-semibold">
            רוצה להוכיח לחבר שאתה מבין יותר? שלח לו אתגר ישיר עם סימון מנוגד וסכום פתיחה, ותנהלו מו״מ עד שהחבר מאשר. מרגע האישור הסכומים ננעלים, והמנצח במשחק לוקח את <strong>כל הקופה (x2)</strong>.
          </p>
        </div>

        <div class="card-surface rounded-2xl p-5 space-y-2.5">
          <div class="flex items-center gap-2 text-base font-semibold text-[#E4E4E7]"><span>💰</span><span>קופה, Cash Out ומענק התאוששות</span></div>
          <p class="text-sm text-ink/85 leading-relaxed font-semibold">
            הכול מתנהל על כסף וירטואלי. במהלך משחק חי אפשר לעשות <strong>Cash Out</strong> ולצאת עם רווח מוקדם. בנוסף, שחקן שיורד ל-<strong>50 ₪ או פחות</strong> בלי הימורים פתוחים מקבל אוטומטית <strong>מענק של 200 ₪</strong> (עד פעם בשבוע) כדי להישאר במשחק.
          </p>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const app = document.getElementById('app');
  if (!app) return;

  if (ui.authLoading) {
    app.innerHTML = `<div class="min-h-screen min-h-[100dvh] flex items-center justify-center text-[#E4E4E7] font-semibold text-lg bg-cream">טוען את RiskScore...</div>`;
    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
    return;
  }

  if (!ui.currentUser) {
    app.innerHTML = renderAuthScreen() + renderLeagueModal();
    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
    return;
  }

  const member = ensureUserRecord(ui.currentUser);
  if (!member) {
    app.innerHTML = `<div class="min-h-screen min-h-[100dvh] flex items-center justify-center text-[#E4E4E7] font-semibold text-lg bg-cream">טוען נתוני ליגה...</div>`;
    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
    return;
  }
  if (member.status !== 'approved' && !isAdminUser()) {
    app.innerHTML = renderPendingScreen(member) + renderLeagueModal();
    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
    return;
  }
  if (needsNotificationGate()) {
    app.innerHTML = renderNotificationGate(member);
    if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
    return;
  }
  checkAndGrantSafetyAllowance(member);

  let content = '';
  if (ui.tab === 'dashboard') content = renderDashboard(member);
  else if (ui.tab === 'live') content = renderLiveTab(member);
  else if (ui.tab === 'portfolio') content = renderPortfolioTab(member);
  else if (ui.tab === 'standings') content = renderStandingsTab(member);
  else if (ui.tab === 'league') content = renderLeagueTableTab();
  else if (ui.tab === 'tournament') content = renderTournamentTab(member);
  else if (ui.tab === 'chat') content = renderChatTab(member);
  else if (ui.tab === 'rules') content = renderRulesTab();
  else if (ui.tab === 'admin') content = renderAdminTab();
  else content = renderDashboard(member);

  const navItems = getNavItems(member);
  const unreadInbox = typeof getUnreadInboxCount === 'function' ? getUnreadInboxCount(member.uid) : 0;
  const totalBadges = unreadInbox + (canGiveMoney() ? (state.members.filter(m => m.status === 'pending').length + state.bailoutRequests.filter(b => b.status === 'pending').length) : 0);
  document.title = totalBadges > 0 ? `(+${totalBadges}) RiskScore` : 'RiskScore';

  const mobileBottomPad = (ui.parlayLegs && ui.parlayLegs.length > 0)
    ? 'pb-[calc(5.5rem+var(--safe-bottom))]'
    : 'pb-[calc(1.5rem+var(--safe-bottom))]';

  app.innerHTML = `
    ${renderHeader(member)}
    <div class="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-5 ${mobileBottomPad} sm:pb-16 xl:flex xl:items-start xl:gap-5">
      ${renderDesktopSidebar(member, navItems)}
      <main class="flex-1 min-w-0">
        ${content}
      </main>
    </div>
    ${renderParlayBar(member)}
    ${renderInboxDrawer(member)}
    ${renderLeagueModal()}
  `;
  if (typeof syncBodyScrollLock === 'function') syncBodyScrollLock();
}

// Global Window Bindings for Event Handlers
window.__setAuthMode = (m) => { ui.authMode = m; render(); };
window.__handleEmailAuth = handleEmailAuth;
window.__handleGoogleLogin = handleGoogleLogin;
window.__localLogin = handleLocalPreviewLogin;
window.__logout = handleLogout;
window.__quickResumeLogin = handleQuickResumeLogin;
window.__setTab = (t) => {
  ui.tab = t;
  ui.sidebarOpen = false;
  ui.inboxOpen = false;
  if (t === 'chat') {
    ui.unreadChatCount = 0;
    const myUid = ui.currentUser && ui.currentUser.uid;
    if (myUid && typeof getUserInbox === 'function') {
      try { localStorage.setItem(`rs_last_chat_seen_ts_${LEAGUE_ID}_${myUid}`, String(Date.now())); } catch (e) {}
      const items = getUserInbox(myUid);
      let changed = false;
      items.forEach(it => { if (it && it.category === 'chat' && !it.read) { it.read = true; changed = true; } });
      if (changed && typeof saveUserInbox === 'function') saveUserInbox(myUid, items);
    }
  }
  playTone('click');
  render();
  try { window.scrollTo(0, 0); } catch (e) {}
};
window.__toggleSidebar = () => { ui.sidebarOpen = !ui.sidebarOpen; if (ui.sidebarOpen) ui.inboxOpen = false; playTone('click'); render(); };
window.__closeSidebar = () => { if (ui.sidebarOpen) { ui.sidebarOpen = false; render(); } };
window.__toggleInbox = () => {
  ui.inboxOpen = !ui.inboxOpen;
  if (ui.inboxOpen) {
    ui.sidebarOpen = false;
    if (typeof drainSwPendingPushes === 'function') drainSwPendingPushes();
  }
  playTone('click');
  render();
};
window.__closeInbox = () => { if (ui.inboxOpen) { ui.inboxOpen = false; render(); } };
window.__setInboxFilter = (f) => { ui.inboxFilter = f || 'all'; playTone('click'); render(); };
window.__openInboxItem = (id) => { if (typeof markInboxItemRead === 'function') markInboxItemRead(id, true); };
window.__markInboxItemReadOnly = (ev, id) => {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (typeof markInboxItemRead === 'function') markInboxItemRead(id, false);
};
window.__markAllInboxRead = () => { if (typeof markAllInboxRead === 'function') markAllInboxRead(); };
window.__clearReadInbox = () => { if (typeof clearReadInboxItems === 'function') clearReadInboxItems(); };
window.__clearAllInbox = () => { if (typeof clearAllInboxItems === 'function') clearAllInboxItems(); };
window.__testNotifications = testAllNotifications;
window.__setDayFilter = (d) => { ui.selectedDayFilter = d; ui.dayChosen = true; render(); };
window.__setLeumitRound = (r) => { ui.selectedLeumitRound = r; render(); };
window.__setRound = (r) => { ui.selectedRound = r; render(); };
window.__setUclRound = (r) => { ui.selectedUclRound = r; render(); };
window.__setEplRound = (r) => { ui.selectedEplRound = r; render(); };
window.__setLaligaRound = (r) => { ui.selectedLaligaRound = r; render(); };
window.__setUelRound = (r) => { ui.selectedUelRound = r; render(); };
window.__setIlCupRound = (r) => { ui.selectedIlCupRound = r; render(); };
window.__setCdrRound = (r) => { ui.selectedCdrRound = r; render(); };
window.__setEflCupRound = (r) => { ui.selectedEflCupRound = r; render(); };
window.__setFaCupRound = (r) => { ui.selectedFaCupRound = r; render(); };
window.__setLeague = (l) => { ui.selectedLeague = l; render(); };
window.__setLeagueTable = (l) => { ui.leagueTableView = l; render(); };
window.__setPortfolioRange = (r) => { ui.portfolioRange = r; ui.portfolioChartIdx = null; render(); };
window.__setPortfolioSubTab = (t) => { ui.portfolioSubTab = t; render(); };
window.__onPortfolioSearch = (v) => {
  ui.portfolioSearch = v;
  render();
  const el = document.getElementById('portfolio-search-input');
  if (el) {
    el.focus();
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
  }
};
window.__togglePortfolioHide = () => { ui.portfolioHideBal = !ui.portfolioHideBal; render(); };
window.__toggleFinishedMatches = () => { ui.showFinishedMatches = !ui.showFinishedMatches; playTone('click'); render(); };
window.__toggleLiveFinished = () => { ui.showLiveFinished = !ui.showLiveFinished; playTone('click'); render(); };
window.__togglePortfolioCalc = () => {
  ui.portfolioCalcOpen = !ui.portfolioCalcOpen;
  if (!ui.portfolioCalcOpen) ui.portfolioChartIdx = null;
  playTone('click');
  render();
};
window.__selectPortfolioPoint = (idx) => {
  ui.portfolioChartIdx = Number(idx);
  ui.portfolioCalcOpen = true;
  playTone('click');
  render();
};
window.__stepPortfolioPoint = (delta, maxIdx) => {
  const cur = ui.portfolioChartIdx === null ? maxIdx : ui.portfolioChartIdx;
  const next = Math.max(0, Math.min(maxIdx, cur + Number(delta || 0)));
  ui.portfolioChartIdx = next;
  ui.portfolioCalcOpen = true;
  playTone('click');
  render();
};
window.__open365Match = (matchId, ev) => {
  if (typeof open365ScoresMatch === 'function') return open365ScoresMatch(matchId, ev);
  return true;
};
window.__createTournament = createTournament;
window.__joinTournament = joinTournament;
window.__declineTournament = declineTournament;
window.__voteTournamentScoring = voteTournamentScoring;
window.__leaveTournament = leaveTournament;
window.__startTournamentBracket = startTournamentBracket;
window.__setTournamentPick = setTournamentPick;
window.__saveTournamentTiebreaker = saveTournamentTiebreaker;
window.__settleTournamentStage = settleTournamentStage;
window.__resetTournament = resetTournament;
window.__setMatchFilter = (f) => { ui.matchFilter = f; render(); };
window.__toggleIntel = (id) => { ui.expandedIntel[id] = !ui.expandedIntel[id]; render(); };
window.__openBetModal = openBetModal;
window.__openH2HModal = openH2HModal;
window.__submitH2H = submitH2HChallenge;
window.__setH2HOppPick = setH2HOppPick;
window.__counterH2H = counterH2HChallenge;
window.__acceptH2H = acceptH2HChallenge;
window.__declineH2H = declineH2HChallenge;
window.__addToParlay = () => addParlayLeg(ui.selectedBetMatchId, ui.draftMarket, ui.draftPick);
window.__quickAddCombo = quickAddCombo;
window.__removeParlayLeg = removeParlayLeg;
window.__clearParlay = clearParlay;
window.__submitParlay = submitParlay;
window.__toggleParlayOpen = () => { ui.parlayOpen = !ui.parlayOpen; render(); };
window.__setParlayStake = (amt) => { ui.parlayStake = Number(amt) || 0; render(); };
window.__onParlayStakeInput = (v) => {
  ui.parlayStake = Number(v) || 0;
  const el = document.getElementById('parlay-potential-val');
  if (el) el.textContent = fmtMoney(Math.round(Math.max(0, ui.parlayStake) * getParlayCombinedOdds()));
};
window.__setBetModalComboMode = (v) => { ui.betModalComboMode = Boolean(v); renderBetModal(); };
window.__closeModal = closeBetModal;
window.__setDraftMarket = (m) => { ui.draftMarket = m; ui.draftPick = null; renderBetModal(); };
window.__setDraftPick = (p) => { ui.draftPick = p; renderBetModal(); };
window.__setDraftStake = (s) => { ui.draftStake = s; renderBetModal(); };
window.__onStakeInput = (v) => {
  ui.draftStake = Number(v) || 0;
  const match = state.matches.find(m => m.id === ui.selectedBetMatchId);
  const opts = match ? (getMarketOptions(match)[ui.draftMarket] || []) : [];
  const chosen = opts.find(o => o.pick === ui.draftPick);
  const el = document.getElementById('draft-potential-val');
  if (el) el.textContent = fmtMoney(chosen ? Math.round(ui.draftStake * chosen.odds) : 0);
};
window.__submitBet = submitBet;
window.__cancelBet = cancelBet;
window.__cashOutBet = cashOutBet;
window.__updateLiveScore = updateLiveScore;
window.__openBailout = openBailoutModal;
window.__submitBailout = submitBailout;
window.__setAdminSubTab = (t) => { ui.adminSubTab = t; render(); };
window.__approveMember = approveMember;
window.__rejectMember = rejectMember;
window.__askRemoveMember = askRemoveMember;
window.__cancelRemoveMember = cancelRemoveMember;
window.__confirmRemoveMember = confirmRemoveMember;
window.__adjustBal = adjustMemberBalance;
window.__setExactBal = setExactBalance;
window.__resolveBailout = resolveBailout;
window.__toggleLock = toggleMatchLock;
window.__settleMatch = settleMatchResult;
window.__updateMatchInjuries = updateMatchInjuries;
window.__sendChat = () => sendChatMessage(null);
window.__quickRoast = (txt) => sendChatMessage(txt);
window.__replyChat = (id) => { ui.replyToMsgId = id; render(); };
window.__react = toggleReaction;
    window.__toggleNotifications = togglePersonalNotifications;
window.__testNotification = testAllNotifications;
window.__cycleChatMute = cycleChatMuteMode;
window.__insertMention = insertChatMention;
window.__acceptNotificationGate = acceptNotificationGate;
window.__skipNotificationGate = skipNotificationGate;
window.__toggleSound = () => { ui.soundOn = !ui.soundOn; render(); };
window.__downloadHtml = downloadStandaloneHtml;
window.__copyInvite = () => copyTextFallback(window.location.href.split('?')[0] + '?join=' + LEAGUE_ID, 'קישור ההזמנה הועתק!');
window.__openLeagueModal = () => { ui.leagueModalOpen = true; render(); };
window.__closeLeagueModal = () => { ui.leagueModalOpen = false; render(); };
window.__switchLeague = (code) => switchToLeague(code);
window.__createNewLeague = (name, lgs) => createNewLeague(name, lgs);
window.__submitCreateLeague = () => {
  const name = (document.getElementById('new-league-name') || {}).value || '';
  const checked = Array.from(document.querySelectorAll('.new-league-cb:checked')).map(el => el.value);
  if (!checked.length) { showToast('בחר לפחות ליגה אחת להימור', 'red'); return; }
  createNewLeague(name, checked);
};
window.__askDeleteLeague = () => { ui.confirmDeleteLeague = true; render(); };
window.__cancelDeleteLeague = () => { ui.confirmDeleteLeague = false; render(); };
window.__deleteCurrentLeague = () => deleteCurrentLeague();

// Unified adaptive ESPN sync + Polymarket-style 1-second surgical DOM ticker
let lastKnownStartedCount = -1;
function formatSyncAgeLabel() {
  if (!espnSyncState.lastSyncTs) return 'רענן לייב';
  const sec = Math.max(0, Math.floor((Date.now() - espnSyncState.lastSyncTs) / 1000));
  if (sec < 60) return `LIVE • סונכרן לפני ${sec} שנ׳`;
  const mins = Math.floor(sec / 60);
  return `LIVE • סונכרן לפני ${mins} דק׳`;
}
function hasLiveMatchNow() {
  return (state.matches || []).some(m => isMatchLiveNow(m));
}
function hasActiveMatchWindow() {
  const now = Date.now();
  return (state.matches || []).some(m => {
    if (!m || m.status === 'finished' || isMatchEndedPendingResult(m)) return false;
    if (isMatchLiveNow(m)) return true;
    const ko = getMatchKickoffTs(m);
    return ko !== Number.MAX_SAFE_INTEGER && Math.abs(ko - now) <= 30 * 60 * 1000;
  });
}
function isSafeToBackgroundRender() {
  const active = document.activeElement;
  if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) return false;
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot && modalRoot.children && modalRoot.children.length > 0) return false;
  return true;
}
function triggerPriceFlash(el, cls) {
  if (!el || !el.classList) return;
  el.classList.remove('rs-flash-up', 'rs-flash-down');
  void el.offsetWidth;
  el.classList.add(cls);
}
function tickLivePolymarketUI() {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
  // 1. Update live sync age indicator every second
  document.querySelectorAll('[data-sync-age]').forEach(el => {
    if (!espnSyncState.loading) el.textContent = formatSyncAgeLabel();
  });

  if (!hasLiveMatchNow()) return;

  // 2. Update live match clocks (MM:SS) every second without full re-render
  document.querySelectorAll('[data-live-clock]').forEach(el => {
    const mid = el.getAttribute('data-live-clock');
    const match = (state.matches || []).find(m => m.id === mid);
    if (match && isMatchLiveNow(match)) {
      el.textContent = `חי ${getLiveClockLabel(match, true)} • ${match.homeScore ?? 0}:${match.awayScore ?? 0}`;
    }
  });

  // 3. Update every Cash Out button with continuous Poisson price, P&L %, and green/red flash
  document.querySelectorAll('[data-cashout-bet]').forEach(el => {
    const betId = el.getAttribute('data-cashout-bet');
    const bet = (state.bets || []).find(b => b.id === betId && !b.settled);
    if (!bet) return;
    const match = (state.matches || []).find(m => m.id === bet.matchId);
    const info = match ? getCashOutDetails(bet, match) : null;
    if (!info || info.value <= 0) return;
    const prevVal = parseFloat(el.getAttribute('data-last-val') || '0');
    const nextVal = info.valueExact;
    el.setAttribute('data-last-val', String(nextVal));
    const spans = el.querySelectorAll('span');
    if (spans.length >= 2) {
      spans[0].textContent = `Cash Out ${nextVal.toFixed(1)} ₪`;
      spans[1].textContent = `${info.profitPct >= 0 ? '+' : ''}${info.profitPct}% • ${info.winProbPct}%`;
    } else {
      el.textContent = `Cash Out ${nextVal.toFixed(1)} ₪ (${info.profitPct >= 0 ? '+' : ''}${info.profitPct}% • ${info.winProbPct}%)`;
    }
    if (prevVal > 0 && Math.abs(nextVal - prevVal) >= 0.05) {
      triggerPriceFlash(el, nextVal > prevVal ? 'rs-flash-up' : 'rs-flash-down');
    }
  });

  // 4. Update live 1X2 odds pills smoothly
  document.querySelectorAll('[data-live-odds]').forEach(el => {
    const raw = el.getAttribute('data-live-odds') || '';
    const idx = raw.lastIndexOf(':');
    if (idx <= 0) return;
    const mid = raw.slice(0, idx);
    const pk = raw.slice(idx + 1);
    const match = (state.matches || []).find(m => m.id === mid);
    if (!match || !isMatchLiveNow(match)) return;
    const dyn = getDynamicOdds(match);
    const val = pk === '1' ? dyn.home : pk === 'X' ? dyn.draw : dyn.away;
    const tr = pk === '1' ? dyn.trends.home : pk === 'X' ? dyn.trends.draw : dyn.trends.away;
    const arrow = tr === 'up' ? '▲' : tr === 'down' ? '▼' : '';
    const numEl = el.querySelector('.stake-odds-num') || el;
    const nextTxt = `${val.toFixed(2)}${arrow}`;
    if (numEl.textContent !== nextTxt) {
      const prevOdd = parseFloat(el.getAttribute('data-last-odd') || '0');
      el.setAttribute('data-last-odd', String(val));
      numEl.textContent = nextTxt;
      if (prevOdd > 0 && Math.abs(val - prevOdd) >= 0.01) {
        triggerPriceFlash(el, val > prevOdd ? 'rs-flash-up' : 'rs-flash-down');
      }
    }
  });
}

setInterval(tickLivePolymarketUI, 1000);

setInterval(() => {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  const now = Date.now();
  const liveNow = hasLiveMatchNow();
  const pollIntervalMs = liveNow ? 20000 : (hasActiveMatchWindow() ? 45000 : 120000);
  if (!espnSyncState.lastSyncTs || (now - espnSyncState.lastSyncTs) >= pollIntervalMs) {
    syncLiveEspnData(false);
    if (ui.currentUser) {
      checkUpcomingMatchReminders();
      autoAdvanceTournamentIfReady();
    }
  }
  // Quota-smart API-Football live turbo polling (every 90s while matches are live, when key is set)
  if (liveNow && typeof getApiFootballKey === 'function' && getApiFootballKey()) {
    if (!apiFootballState.lastSyncTs || (now - apiFootballState.lastSyncTs) >= 90000) {
      syncApiFootballData('live', false);
    }
  }
  if (!ui.currentUser) return;
  const startedCount = (state.matches || []).filter(m => isMatchStarted(m)).length;
  const kickoffCrossed = lastKnownStartedCount !== -1 && startedCount !== lastKnownStartedCount;
  lastKnownStartedCount = startedCount;
  if (kickoffCrossed && isSafeToBackgroundRender()) {
    render();
  }
}, 10000);
window.__setAdminMatchLeague = (lg) => { ui.adminMatchLeague = lg; render(); };
window.__saveApiFootballKey = () => {
  const val = (document.getElementById('admin-apifb-key') || {}).value || '';
  const saved = setApiFootballKey(val);
  if (!saved) { showToast('הדבק מפתח תקין של API-Football', 'red'); return; }
  showToast('מפתח API-Football נשמר מקומית — בודק חיבור...', 'gold');
  syncApiFootballData('live', true);
};
window.__clearApiFootballKey = () => {
  setApiFootballKey('');
  apiFootballState.remaining = null;
  apiFootballState.error = null;
  showToast('מפתח API-Football הוסר מהמכשיר', 'gold');
  render();
};
window.__syncApiFootballLive = () => syncApiFootballData('live', true);
window.__syncApiFootballToday = () => syncApiFootballData('today', true);
window.__saveWorkerUrl = () => {
  const val = (document.getElementById('admin-worker-url') || {}).value || '';
  const saved = setWorkerUrl(val);
  if (!saved) { showToast('הכנס כתובת URL תקינה שמתחילה ב-https://', 'red'); return; }
  showToast('☁️ כתובת ה-Worker נשמרה לכל הליגה — מסנכרן עכשיו...', 'gold');
  syncFromMini365Worker('live', true);
};
window.__clearWorkerUrl = () => {
  setWorkerUrl('');
  workerSyncState.ok = false;
  workerSyncState.error = null;
  showToast('חיבור ה-Worker נותק — חזרנו לסנכרון ישיר', 'gold');
  render();
};
window.__testWorkerHealth = async () => {
  const baseUrl = getWorkerUrl();
  if (!baseUrl) { showToast('הגדר קודם כתובת Worker', 'red'); return; }
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    const data = await res.json();
    if (data && data.ok) {
      showToast(`✅ Worker תקין! API-Football: ${data.apiFootballConfigured ? 'מחובר' : 'חסר Secret'} • תאריך: ${data.jerusalemDate}`, 'green');
    } else {
      showToast('ה-Worker החזיר תשובה לא תקינה', 'red');
    }
  } catch (err) {
    showToast('לא ניתן להגיע ל-Worker: ' + (err?.message || ''), 'red');
  }
};
window.__syncWorkerToday = () => syncFromMini365Worker('today', true);
window.__setScoutMatch = (id) => { ui.scoutMatchId = id; render(); };
window.__scoutPhase = scoutSetPhase;
window.__scoutEvent = scoutAddEvent;
window.__scoutPossession = scoutSetPossession;
window.__saveWaPhone = (val) => saveWhatsAppPhone(val);
window.__shareWhatsApp = () => sendStandingsToWhatsApp();
window.__shareRoundRecap = shareRoundRecapWhatsApp;
window.__openRoundWrapped = openRoundWrapped;
window.__setWrappedSlide = setWrappedSlide;
window.__openMemberProfile = openMemberProfileModal;
window.__copyRules = () => {
  const r = FIRESTORE_RULES;
  copyTextFallback(r, 'חוקי האבטחה הועתקו!');
};

window.__syncLive = () => syncLiveEspnData(true);
try {
  const sp = new URLSearchParams(window.location.search || '');
  if (sp.get('openInbox') === '1') {
    ui.inboxOpen = true;
    sp.delete('openInbox');
    const cleanUrl = window.location.pathname + (sp.toString() ? '?' + sp.toString() : '') + (window.location.hash || '');
    try { window.history.replaceState({}, '', cleanUrl); } catch (_) {}
  }
} catch (e) {}
initAuthListener();
syncLiveEspnData(false).then(() => {
  if (ui.currentUser) {
    if (typeof drainSwPendingPushes === 'function') drainSwPendingPushes();
    if (ui.notificationsOn) subscribeToWebPush(false);
  }
});
