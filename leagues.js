// New-league requests (approved by the owner only) and the league manager's money permission.
(function () {
  let watchedUid = '', stops = [], pending = [], mine = null;

  // The owner, or the manager of the league on screen. A manager may only hand out money.
  window.canGiveMoney = function () {
    if (isAdminUser()) return true;
    const uid = ui.currentUser && ui.currentUser.uid;
    return Boolean(uid && state.managerUid && state.managerUid === uid);
  };

  window.requireMoney = function () {
    if (!canGiveMoney()) return false;
    if (firebaseReady && ui.currentUser && ui.currentUser.isLocal) {
      showToast('אתה במצב מקומי! התנתק והתחבר כדי שהשינוי יסתנכרן לחברים', 'red');
      return false;
    }
    return true;
  };

  const online = () => firebaseReady && db && fbStoreMod && auth && auth.currentUser;
  const requestRef = (uid) => fbStoreMod.doc(db, 'leagueRequests', uid);

  window.requestLeague = async function (name, enabledLeagues) {
    const leagueName = String(name || '').trim();
    if (!leagueName) { showToast('הכנס שם לליגה', 'red'); return; }
    if (!online()) { showToast('צריך להתחבר כדי לבקש ליגה', 'red'); return; }
    const me = auth.currentUser;
    const request = {
      uid: me.uid, email: me.email || '', name: (ui.currentUser && ui.currentUser.displayName) || (me.email || '').split('@')[0],
      leagueName: leagueName.slice(0, 60),
      enabledLeagues: enabledLeagues && enabledLeagues.length ? enabledLeagues : ['ipl', 'ucl', 'epl', 'laliga'],
      status: 'pending', createdAt: new Date().toISOString()
    };
    try {
      await fbStoreMod.setDoc(requestRef(me.uid), request);
    } catch (e) {
      showToast('הבקשה לא נשלחה: ' + (e.code || e.message || ''), 'red');
      return;
    }
    const owner = state.members.find(m => (m.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase());
    if (owner) sendPushToUsers([owner.uid], '🏆 בקשה לפתוח ליגה', `${request.name}: ${request.leagueName}`, 'league_req_' + me.uid, 'system', 'admin');
    showToast('הבקשה נשלחה. הליגה תיפתח אחרי אישור המנהל.', 'green');
    render();
  };

  window.approveLeagueRequest = async function (uid) {
    const request = pending.find(r => r.uid === uid);
    if (!request || !isAdminUser() || !online()) return;
    const code = 'RS-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    const now = new Date().toISOString();
    const member = (id, email, name, role, avatar, balance) => ({
      uid: id, email, name, role, avatar, balance, status: 'approved',
      totalWon: 0, totalStaked: 0, hits: 0, misses: 0, streak: 0, upsetHits: 0, joinedAt: now
    });
    const owner = auth.currentUser;
    try {
      await fbStoreMod.setDoc(fbStoreMod.doc(db, 'leagues', code), {
        leagueName: request.leagueName,
        enabledLeagues: request.enabledLeagues,
        adminEmail: ADMIN_EMAIL,
        managerUid: uid,
        membersMap: {
          [owner.uid]: member(owner.uid, owner.email, ui.currentUser.displayName || 'מנהל המערכת', 'admin', '👑', 0),
          [uid]: member(uid, request.email, request.name, 'player', '⚽', 0)
        },
        betsMap: {}, chatMap: {}, ledgerMap: {}, bailoutsMap: {}, matchesMap: {}, h2hMap: {}
      });
      await fbStoreMod.setDoc(requestRef(uid), { status: 'approved', leagueCode: code, decidedAt: now }, { merge: true });
    } catch (e) {
      showToast('האישור נכשל: ' + (e.code || e.message || ''), 'red');
      return;
    }
    registerMyLeague(code, request.leagueName);
    sendPushToUsers([uid], '✅ הליגה שלך אושרה', `${request.leagueName} • קוד ${code}`, 'league_ok_' + code, 'system', 'dashboard');
    showToast(`הליגה "${request.leagueName}" נפתחה`, 'green');
    render();
  };

  window.rejectLeagueRequest = async function (uid) {
    if (!isAdminUser() || !online()) return;
    try {
      await fbStoreMod.setDoc(requestRef(uid), { status: 'rejected', decidedAt: new Date().toISOString() }, { merge: true });
    } catch (e) {
      showToast('הדחייה נכשלה: ' + (e.code || e.message || ''), 'red');
    }
  };

  window.pendingLeagueRequests = () => (isAdminUser() ? pending.length : 0);

  window.renderLeagueRequests = function () {
    if (!isAdminUser()) return '';
    const rows = pending.length ? pending.map(r => `
      <div class="rounded-xl bg-cream border border-amber-400/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="font-semibold text-ink text-sm">${esc(r.leagueName)}</div>
          <div class="text-xs text-muted font-bold">${esc(r.name)} • <span dir="ltr">${esc(r.email)}</span></div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="window.approveLeagueRequest('${esc(r.uid)}')" class="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold">אשר ליגה</button>
          <button onclick="window.rejectLeagueRequest('${esc(r.uid)}')" class="px-3.5 py-2 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/35 text-xs font-semibold">דחה</button>
        </div>
      </div>`).join('') : '<div class="text-xs text-muted font-bold">אין בקשות לפתיחת ליגה.</div>';
    return `<div class="card-surface rounded-xl p-4 space-y-3"><h3 class="text-sm font-semibold text-ink">בקשות לפתיחת ליגה (${pending.length})</h3>${rows}</div>`;
  };

  window.myLeagueRequestNote = function () {
    if (!mine) return '';
    const text = mine.status === 'pending' ? `הבקשה "${mine.leagueName}" מחכה לאישור.`
      : mine.status === 'approved' ? `"${mine.leagueName}" אושרה. קוד ליגה: ${mine.leagueCode}`
      : `הבקשה "${mine.leagueName}" לא אושרה.`;
    return `<div class="text-[11px] font-bold text-amber-300">${esc(text)}</div>`;
  };

  function notifyOnce(key, title, body, targetTab) {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    addInboxNotification({ uid: auth.currentUser.uid, title, body, tag: key, category: 'system', targetTab });
    sendPersonalNotification(title, body, key);
    showToast(title, 'green');
  }

  function watch() {
    const uid = online() ? auth.currentUser.uid : '';
    if (uid === watchedUid) return;
    stops.forEach(stop => stop());
    stops = []; pending = []; mine = null; watchedUid = uid;
    if (!uid) return;
    const fail = (e) => console.warn('League requests unavailable:', e.code || e.message);
    stops.push(fbStoreMod.onSnapshot(requestRef(uid), (snap) => {
      mine = snap.exists() ? snap.data() : null;
      if (mine && mine.status === 'approved' && mine.leagueCode) {
        registerMyLeague(mine.leagueCode, mine.leagueName);
        notifyOnce('rs_league_ok_' + mine.leagueCode, '✅ הליגה שלך אושרה', `${mine.leagueName} — עבור אליה דרך כפתור הליגות`, 'dashboard');
      }
      render();
    }, fail));
    if (isAdminUser()) {
      const q = fbStoreMod.query(fbStoreMod.collection(db, 'leagueRequests'), fbStoreMod.where('status', '==', 'pending'));
      stops.push(fbStoreMod.onSnapshot(q, (snap) => {
        pending = snap.docs.map(d => d.data());
        pending.forEach(r => notifyOnce('rs_league_req_' + r.uid + '_' + r.createdAt, '🏆 בקשה לפתוח ליגה', `${r.name}: ${r.leagueName}`, 'admin'));
        if (!isUserTypingInInput()) render();
      }, fail));
    }
  }

  setInterval(watch, 3000);
})();
