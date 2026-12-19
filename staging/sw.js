// RiskScore Service Worker — Background Web Push notifications + Offline Inbox Capture
// Works even when the app & phone screen are closed; syncs every received push into the user's Inbox button!
const RS_INBOX_DB = 'staging_riskscore_inbox_db';
const RS_INBOX_STORE = 'pending_pushes';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function inferCategory(tag, title) {
  const s = (String(tag || '') + ' ' + String(title || '')).toLowerCase();
  if (s.includes('chat_')) return 'chat';
  if (s.includes('h2h_') || s.includes('אתגר')) return 'h2h';
  if (s.includes('trn_') || s.includes('טורניר')) return 'tournament';
  if (s.includes('win_') || s.includes('זכית')) return 'win';
  if (s.includes('co_') || s.includes('cashout') || s.includes('לצאת')) return 'cashout';
  if (s.includes('red') || s.includes('r_') || s.includes('אדום')) return 'red';
  if (s.includes('g_') || s.includes('goal') || s.includes('גול') || s.includes('prop_') || s.includes('scorer') || s.includes('shots')) return 'goal';
  if (s.includes('pre45') || s.includes('שריקת')) return 'reminder';
  return 'system';
}

function openInboxDb() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(RS_INBOX_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RS_INBOX_STORE)) {
          db.createObjectStore(RS_INBOX_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
}

async function savePushToInboxDb(item) {
  try {
    const db = await openInboxDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(RS_INBOX_STORE, 'readwrite');
      const store = tx.objectStore(RS_INBOX_STORE);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const count = await new Promise((resolve) => {
      try {
        const tx = db.transaction(RS_INBOX_STORE, 'readonly');
        const req = tx.objectStore(RS_INBOX_STORE).count();
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => resolve(0);
      } catch (e) {
        resolve(0);
      }
    });
    db.close();
    if (self.navigator && typeof self.navigator.setAppBadge === 'function' && count > 0) {
      self.navigator.setAppBadge(count).catch(() => {});
    }
  } catch (e) {}
}

self.addEventListener('push', (event) => {
  let data = {
    title: 'RiskScore — עדכון חי ⚽',
    body: 'יש עדכון חדש בהימור שלך!',
    tag: 'rs_push_' + Date.now(),
    url: './?openInbox=1',
    uid: '',
    category: '',
    targetTab: ''
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        data = { ...data, ...parsed };
      }
    }
  } catch (e) {
    try {
      const txt = event.data && event.data.text();
      if (txt) data.body = txt;
    } catch (_) {}
  }

  const inboxItem = {
    id: data.tag || ('sw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
    uid: String(data.uid || ''),
    title: String(data.title || 'RiskScore'),
    body: String(data.body || ''),
    tag: String(data.tag || ''),
    category: String(data.category || inferCategory(data.tag, data.title)),
    targetTab: String(data.targetTab || ''),
    createdAt: new Date().toISOString(),
    read: false,
    fromPush: true
  };

  event.waitUntil((async () => {
    await savePushToInboxDb(inboxItem);

    // Notify any currently open window clients so their Inbox button updates live (+1)
    try {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clientList.forEach((client) => {
        try { client.postMessage({ type: 'RS_PUSH_RECEIVED', item: inboxItem }); } catch (_) {}
      });
    } catch (e) {}

    // Always show lock-screen / OS notification even when app is closed
    await self.registration.showNotification(data.title, {
      body: data.body,
      icon: '../icon-192.png',
      badge: '../icon-192.png',
      tag: data.tag || 'rs_push',
      renotify: true,
      dir: 'rtl',
      lang: 'he',
      vibrate: [200, 100, 200],
      data: { url: data.url || './?openInbox=1', tag: inboxItem.tag }
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const baseUrl = (event.notification && event.notification.data && event.notification.data.url) || './';
  const targetUrl = baseUrl.includes('openInbox=')
    ? baseUrl
    : (baseUrl.includes('?') ? `${baseUrl}&openInbox=1` : `${baseUrl}?openInbox=1`);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          try { client.postMessage({ type: 'RS_OPEN_INBOX' }); } catch (_) {}
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
