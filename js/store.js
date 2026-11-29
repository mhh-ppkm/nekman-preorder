// Lapisan data: Firebase (dalam talian) atau localStorage (mod demo).
// Kedua-duanya memberi API yang sama kepada app.js.
import { FIREBASE_CONFIG, ADMIN_EMAILS, DEMO_ACCOUNTS, DEFAULT_SETTINGS } from './config.js?v=20261130b';

const FB_VER = '10.12.2';
const isAdminEmail = e => ADMIN_EMAILS.map(x => x.toLowerCase().trim()).includes(String(e || '').toLowerCase().trim());
const nowIso = () => new Date().toISOString();
// ID tetamu untuk pembeli tanpa akaun (disimpan dalam peranti)
export function localGuestId() {
  let id = null; try { id = localStorage.getItem('nekman_guest_id'); } catch (e) {}
  if (!id) { id = 'guest-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('nekman_guest_id', id); } catch (e) {} }
  return id;
}

export async function createStore() {
  // Konfigurasi Firebase diisi: WAJIB guna Firebase. Jangan sekali-kali jatuh ke mod demo secara senyap,
  // kerana tempahan pembeli akan tersimpan di telefon mereka sahaja.
  if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) return await firebaseStore();
  return localStore();
}

/* ===================================================================== */
/*  FIREBASE                                                             */
/* ===================================================================== */
async function firebaseStore() {
  const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
  const { initializeApp } = await import(base + 'firebase-app.js');
  const A = await import(base + 'firebase-auth.js');
  const F = await import(base + 'firebase-firestore.js');
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const d = (...p) => F.doc(db, ...p);
  let current = null;

  async function loadUser(u) {
    if (!u) return null;
    if (u.isAnonymous) return { uid: u.uid, email: '', name: '', phone: '', isAdmin: false, isGuest: true };
    let prof = {};
    try { const s = await F.getDoc(d('users', u.uid)); if (s.exists()) prof = s.data(); } catch (e) {}
    return { uid: u.uid, email: u.email, name: prof.name || u.displayName || '', phone: prof.phone || '', isAdmin: isAdminEmail(u.email) };
  }
  const err = e => {
    const m = {
      'auth/invalid-credential': 'Emel atau kata laluan salah.', 'auth/wrong-password': 'Kata laluan salah.',
      'auth/user-not-found': 'Akaun tidak dijumpai.', 'auth/email-already-in-use': 'Emel ini sudah didaftar. Sila log masuk.',
      'auth/weak-password': 'Kata laluan terlalu lemah (sekurang-kurangnya 6 aksara).', 'auth/invalid-email': 'Format emel tidak sah.',
      'auth/requires-recent-login': 'Sila log keluar dan log masuk semula sebelum menukar kata laluan.',
      'auth/too-many-requests': 'Terlalu banyak cubaan. Cuba lagi sebentar.', 'permission-denied': 'Tiada kebenaran. Semak firestore.rules dan senarai emel admin.'
    };
    const raw = String((e && (e.message || e.code)) || '');
    if (/referer|referrer|API_KEY_HTTP_REFERRER_BLOCKED|api-key-not-valid|API key not valid/i.test(raw)) return new Error('Laman ini disekat oleh tetapan API key di Google Cloud. Semak senarai Website restrictions (mesti ada https://mhh-ppkm.github.io/*).');
    if (/permission|insufficient/i.test(raw) && !m[e && e.code]) return new Error('Tiada kebenaran menyimpan. Pastikan rules terkini sudah di-Publish di Firebase.');
    if (/admin-restricted-operation|operation-not-allowed/i.test(raw)) return new Error('Kaedah log masuk belum diaktifkan di Firebase (Authentication → Sign-in method).');
    return new Error(m[e && e.code] || raw || 'Ralat tidak diketahui');
  };

  return {
    mode: 'online',
    onAuth(cb) { return A.onAuthStateChanged(auth, async u => { current = await loadUser(u); cb(current); }); },
    async signUp(email, pw, name, phone) {
      try {
        const c = await A.createUserWithEmailAndPassword(auth, email.trim(), pw);
        await A.updateProfile(c.user, { displayName: name });
        await F.setDoc(d('users', c.user.uid), { name, phone, email: email.trim(), createdAt: nowIso() });
        current = await loadUser(c.user); return current;
      } catch (e) { throw err(e); }
    },
    async signIn(email, pw) { try { const c = await A.signInWithEmailAndPassword(auth, email.trim(), pw); current = await loadUser(c.user); return current; } catch (e) { throw err(e); } },
    async signOut() { await A.signOut(auth); },
    // Pembeli tanpa log masuk: guna Anonymous Auth jika diaktifkan, jika tidak guna ID tetamu peranti
    async ensureGuest() {
      if (auth.currentUser) return auth.currentUser.uid;
      try { const c = await A.signInAnonymously(auth); return c.user.uid; }
      catch (e) { console.warn('Anonymous sign-in tidak aktif, guna ID tetamu', e && e.code); return localGuestId(); }
    },
    async resetPassword(email) { try { await A.sendPasswordResetEmail(auth, email.trim()); } catch (e) { throw err(e); } },
    async changePassword(pw) { try { await A.updatePassword(auth.currentUser, pw); } catch (e) { throw err(e); } },
    async saveProfile(name, phone) {
      try { await F.setDoc(d('users', current.uid), { name, phone, email: current.email }, { merge: true }); current = { ...current, name, phone }; return current; }
      catch (e) { throw err(e); }
    },

    watchSettings(cb) { return F.onSnapshot(d('settings', 'main'), s => cb(s.exists() ? s.data() : {}), () => cb({})); },
    async saveSettings(o) { try { await F.setDoc(d('settings', 'main'), o); } catch (e) { throw err(e); } },
    watchLive(cb) { return F.onSnapshot(d('live', 'today'), s => cb(s.exists() ? s.data() : {}), () => cb({})); },
    async setLive(o) { try { await F.setDoc(d('live', 'today'), { ...o, updatedAt: nowIso() }); } catch (e) { throw err(e); } },
    async updateLive(o) { try { await F.updateDoc(d('live', 'today'), { ...o, updatedAt: nowIso() }); } catch (e) { throw err(e); } },
    async reserveLive(pax, peha = 0, dada = 0) { try { await F.updateDoc(d('live', 'today'), { reserved: F.increment(pax), resPeha: F.increment(peha), resDada: F.increment(dada) }); } catch (e) { /* admin akan menyelaras */ } },

    async createOrder(o) { try { await F.setDoc(d('orders', o.id), o); } catch (e) { throw err(e); } },
    watchMyOrders(uid, cb) { return F.onSnapshot(F.query(F.collection(db, 'orders'), F.where('uid', '==', uid)), s => cb(s.docs.map(x => x.data())), () => cb([])); },
    watchAllOrders(fromDate, cb, onErr) { return F.onSnapshot(F.query(F.collection(db, 'orders'), F.where('date', '>=', fromDate)), s => cb(s.docs.map(x => x.data())), e => onErr && onErr(err(e))); },
    async updateOrder(id, ch) { try { await F.updateDoc(d('orders', id), ch); } catch (e) { throw err(e); } },
    async deleteOrder(id) { try { await F.deleteDoc(d('orders', id)); } catch (e) { throw err(e); } try { await F.deleteDoc(d('receipts', id)); } catch (e) {} },
    async saveReceipt(id, uid, data) { try { await F.setDoc(d('receipts', id), { uid, data, at: nowIso() }); } catch (e) { throw err(e); } },
    async getReceipt(id) { const s = await F.getDoc(d('receipts', id)); return s.exists() ? s.data().data : null; },
    watchDaily(fromDate, cb) { return F.onSnapshot(F.query(F.collection(db, 'daily'), F.where('date', '>=', fromDate)), s => cb(s.docs.map(x => x.data())), () => cb([])); },
    async saveDaily(date, o) { try { await F.setDoc(d('daily', date), { ...o, date, updatedAt: nowIso() }, { merge: true }); } catch (e) { console.warn('saveDaily', e); } }
  };
}

/* ===================================================================== */
/*  MOD DEMO (localStorage)                                              */
/* ===================================================================== */
function localStore() {
  const KEY = 'nekman_demo_v1', SES = 'nekman_demo_session';
  const mem = {};
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }
  };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
  const uidOf = e => 'u' + hash(String(e).toLowerCase().trim());

  function load() {
    let db; try { db = JSON.parse(ls.get(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || typeof db !== 'object') db = {};
    db.users ||= {}; db.orders ||= {}; db.receipts ||= {}; db.settings ||= {}; db.live ||= {};
    for (const a of DEMO_ACCOUNTS) {
      const id = uidOf(a.email);
      if (!db.users[id]) db.users[id] = { email: a.email, pw: hash(a.password), name: a.name, phone: a.phone, createdAt: nowIso() };
    }
    return db;
  }
  let db = load(); save();
  function save() { ls.set(KEY, JSON.stringify(db)); }
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); emit(); } });
  const sub = f => { subs.add(f); f(); return () => subs.delete(f); };
  const commit = () => { save(); emit(); };
  const userObj = id => { const u = db.users[id]; return u ? { uid: id, email: u.email, name: u.name, phone: u.phone, isAdmin: isAdminEmail(u.email) } : null; };
  let authCbs = new Set();
  const fireAuth = () => { const u = userObj(ls.get(SES)); authCbs.forEach(f => f(u)); return u; };
  const clone = o => JSON.parse(JSON.stringify(o));
  const delay = () => new Promise(r => setTimeout(r, 120));

  return {
    mode: 'demo',
    onAuth(cb) { authCbs.add(cb); setTimeout(() => cb(userObj(ls.get(SES))), 0); return () => authCbs.delete(cb); },
    async signUp(email, pw, name, phone) {
      await delay(); email = email.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Format emel tidak sah.');
      if (pw.length < 6) throw new Error('Kata laluan sekurang-kurangnya 6 aksara.');
      const id = uidOf(email); if (db.users[id]) throw new Error('Emel ini sudah didaftar. Sila log masuk.');
      db.users[id] = { email, pw: hash(pw), name, phone, createdAt: nowIso() }; commit(); ls.set(SES, id); return fireAuth();
    },
    async signIn(email, pw) {
      await delay(); const id = uidOf(email); const u = db.users[id];
      if (!u || u.pw !== hash(pw)) throw new Error('Emel atau kata laluan salah.');
      ls.set(SES, id); return fireAuth();
    },
    async signOut() { ls.del(SES); fireAuth(); },
    async ensureGuest() { const id = ls.get(SES); return id && db.users[id] ? id : localGuestId(); },
    async resetPassword() { throw new Error('Mod demo: tiada emel set semula. Guna akaun lalai dalam README.'); },
    async changePassword(pw) { const id = ls.get(SES); if (!db.users[id]) throw new Error('Sila log masuk.'); if (pw.length < 6) throw new Error('Kata laluan sekurang-kurangnya 6 aksara.'); db.users[id].pw = hash(pw); commit(); },
    async saveProfile(name, phone) { const id = ls.get(SES); if (!db.users[id]) throw new Error('Sila log masuk.'); Object.assign(db.users[id], { name, phone }); commit(); return fireAuth(); },

    watchSettings(cb) { return sub(() => cb(clone(db.settings))); },
    async saveSettings(o) { db.settings = clone(o); commit(); },
    watchLive(cb) { return sub(() => cb(clone(db.live))); },
    async setLive(o) { db.live = { ...clone(o), updatedAt: nowIso() }; commit(); },
    async updateLive(o) { if (!db.live.date) throw new Error('Jualan hari ini belum dimulakan.'); Object.assign(db.live, clone(o), { updatedAt: nowIso() }); commit(); },
    async reserveLive(pax, peha = 0, dada = 0) { if (db.live.date) { db.live.reserved = (+db.live.reserved || 0) + pax; db.live.resPeha = (+db.live.resPeha || 0) + peha; db.live.resDada = (+db.live.resDada || 0) + dada; commit(); } },

    async createOrder(o) { await delay(); db.orders[o.id] = clone(o); commit(); },
    watchMyOrders(uid, cb) { return sub(() => cb(Object.values(db.orders).filter(o => o.uid === uid).map(clone))); },
    watchAllOrders(fromDate, cb) { return sub(() => cb(Object.values(db.orders).filter(o => o.date >= fromDate).map(clone))); },
    async updateOrder(id, ch) { if (!db.orders[id]) throw new Error('Pesanan tidak dijumpai.'); Object.assign(db.orders[id], clone(ch)); commit(); },
    async deleteOrder(id) { delete db.orders[id]; delete db.receipts[id]; commit(); },
    async saveReceipt(id, uid, data) { db.receipts[id] = { uid, data, at: nowIso() }; try { commit(); } catch (e) { delete db.receipts[id]; throw new Error('Storan pelayar penuh.'); } },
    async getReceipt(id) { return db.receipts[id] ? db.receipts[id].data : null; },
    watchDaily(fromDate, cb) { return sub(() => cb(Object.values(db.daily || {}).filter(x => x.date >= fromDate).map(clone))); },
    async saveDaily(date, o) { db.daily ||= {}; db.daily[date] = { ...(db.daily[date] || {}), ...clone(o), date, updatedAt: nowIso() }; commit(); }
  };
}

export { DEFAULT_SETTINGS, isAdminEmail };
