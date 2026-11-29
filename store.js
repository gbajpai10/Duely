// Dakshina — data layer. Two back-ends with the same shape:
//   local: everything in this browser's localStorage (no account needed)
//   cloud: Firestore, shared live between the owner and their staff
import { firebaseConfig } from './config.js';

const LS_KEY = 'dakshina.v1';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const COLS = ['members', 'payments', 'logs'];
export const uid = (n = 20) => {
  const a = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(r, x => a[x % a.length]).join('');
};
export const joinCode = () => uid(4).toUpperCase() + '-' + uid(4).toUpperCase();

let fb = null; // lazily loaded Firebase modules
export async function firebase() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
  const a = app.initializeApp(firebaseConfig, 'dakshina');
  fb = { ...auth, ...fs, auth: auth.getAuth(a), db: fs.getFirestore(a) };
  return fb;
}

export function createStore(onChange) {
  const s = {
    mode: null, user: null, bizList: [], biz: null, members: [], payments: [], logs: [],
    ready: false, unsub: [], listUnsub: null, error: '',
  };
  const emit = () => onChange && onChange();

  // ---------- local ----------
  const readLS = () => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || { biz: {} }; } catch { return { biz: {} }; } };
  const writeLS = d => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch (e) { s.error = 'Could not save on this device: ' + e.message; } };
  const localSnap = () => {
    const d = readLS();
    s.bizList = Object.values(d.biz).map(({ members, payments, logs, ...b }) => b).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    if (s.biz) {
      const b = d.biz[s.biz.id];
      if (!b) { s.biz = null; s.members = []; s.payments = []; s.logs = []; }
      else {
        const { members, payments, logs, ...meta } = b;
        s.biz = meta; s.members = Object.values(members || {}); s.payments = Object.values(payments || {}); s.logs = Object.values(logs || {});
      }
    }
  };

  // ---------- shared ----------
  const clearSubs = () => { s.unsub.forEach(f => f()); s.unsub = []; };

  s.useLocal = () => {
    clearSubs(); if (s.listUnsub) { s.listUnsub(); s.listUnsub = null; }
    s.mode = 'local'; s.user = null; s.biz = null; localSnap(); s.ready = true; emit();
  };

  s.useCloud = async user => {
    clearSubs(); if (s.listUnsub) s.listUnsub();
    s.mode = 'cloud'; s.user = user; s.biz = null; s.bizList = []; s.ready = false; emit();
    const f = await firebase();
    const q = f.query(f.collection(f.db, 'dk_biz'), f.where('memberIds', 'array-contains', user.uid));
    s.listUnsub = f.onSnapshot(q, snap => {
      s.bizList = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      if (s.biz) { const b = s.bizList.find(x => x.id === s.biz.id); s.biz = b || null; if (!b) clearSubs(); }
      s.ready = true; s.error = ''; emit();
    }, err => { s.ready = true; s.error = cloudErr(err); emit(); });
  };

  s.open = async bid => {
    clearSubs();
    s.members = []; s.payments = []; s.logs = [];
    if (!bid) { s.biz = null; emit(); return; }
    try { localStorage.setItem('dakshina.last.' + s.mode, bid); } catch {}
    if (s.mode === 'local') { s.biz = { id: bid }; localSnap(); emit(); return; }
    s.biz = s.bizList.find(b => b.id === bid) || null; emit();
    const f = await firebase();
    for (const col of COLS) {
      s.unsub.push(f.onSnapshot(f.collection(f.db, 'dk_biz', bid, col), snap => {
        s[col] = snap.docs.map(d => ({ id: d.id, ...d.data() })); emit();
      }, err => { s.error = cloudErr(err); emit(); }));
    }
  };
  s.lastOpened = () => { try { return localStorage.getItem('dakshina.last.' + s.mode); } catch { return null; } };

  s.createBiz = async (data, seed = {}) => {
    const id = uid();
    const now = Date.now();
    if (s.mode === 'local') {
      const d = readLS();
      d.biz[id] = { ...data, id, createdAt: now, members: {}, payments: {}, logs: {} };
      for (const col of COLS) for (const o of seed[col] || []) d.biz[id][col][o.id] = o;
      writeLS(d); localSnap(); emit(); return id;
    }
    const f = await firebase();
    const code = joinCode();
    const u = s.user;
    await f.setDoc(f.doc(f.db, 'dk_biz', id), {
      ...data, createdAt: now, ownerId: u.uid, memberIds: [u.uid], joinCode: code,
      team: { [u.uid]: { name: u.displayName || u.email || 'Owner', role: 'owner' } },
    });
    await f.setDoc(f.doc(f.db, 'dk_invites', code), { bizId: id });
    const all = COLS.flatMap(col => (seed[col] || []).map(o => [col, o]));
    for (let i = 0; i < all.length; i += 400) {
      const batch = f.writeBatch(f.db);
      for (const [col, o] of all.slice(i, i + 400)) batch.set(f.doc(f.db, 'dk_biz', id, col, o.id), clean(o));
      await batch.commit();
    }
    return id;
  };

  s.saveBiz = async patch => {
    if (!s.biz) return;
    if (s.mode === 'local') {
      const d = readLS(); Object.assign(d.biz[s.biz.id], patch); writeLS(d); localSnap(); emit(); return;
    }
    Object.assign(s.biz, patch); emit();
    const f = await firebase();
    await f.updateDoc(f.doc(f.db, 'dk_biz', s.biz.id), clean(patch));
  };

  s.put = async (col, o) => {
    if (!o.id) o.id = uid();
    if (s.mode === 'local') {
      const d = readLS(); d.biz[s.biz.id][col][o.id] = o; writeLS(d); localSnap(); emit(); return o;
    }
    const i = s[col].findIndex(x => x.id === o.id); if (i >= 0) s[col][i] = o; else s[col].push(o); emit();
    const f = await firebase();
    await f.setDoc(f.doc(f.db, 'dk_biz', s.biz.id, col, o.id), clean(o));
    return o;
  };

  s.putMany = async (col, list) => {
    if (s.mode === 'local') {
      const d = readLS(); for (const o of list) { if (!o.id) o.id = uid(); d.biz[s.biz.id][col][o.id] = o; } writeLS(d); localSnap(); emit(); return;
    }
    const f = await firebase();
    for (let i = 0; i < list.length; i += 400) {
      const batch = f.writeBatch(f.db);
      for (const o of list.slice(i, i + 400)) { if (!o.id) o.id = uid(); batch.set(f.doc(f.db, 'dk_biz', s.biz.id, col, o.id), clean(o)); }
      await batch.commit();
    }
  };

  s.del = async (col, id) => {
    if (s.mode === 'local') {
      const d = readLS(); delete d.biz[s.biz.id][col][id]; writeLS(d); localSnap(); emit(); return;
    }
    s[col] = s[col].filter(x => x.id !== id); emit();
    const f = await firebase();
    await f.deleteDoc(f.doc(f.db, 'dk_biz', s.biz.id, col, id));
  };

  s.deleteBiz = async () => {
    const id = s.biz.id;
    if (s.mode === 'local') {
      const d = readLS(); delete d.biz[id]; writeLS(d); s.biz = null; localSnap(); emit(); return;
    }
    const f = await firebase();
    clearSubs();
    for (const col of COLS) {
      const snap = await f.getDocs(f.collection(f.db, 'dk_biz', id, col));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = f.writeBatch(f.db); snap.docs.slice(i, i + 400).forEach(d => batch.delete(d.ref)); await batch.commit();
      }
    }
    if (s.biz.joinCode) await f.deleteDoc(f.doc(f.db, 'dk_invites', s.biz.joinCode)).catch(() => {});
    await f.deleteDoc(f.doc(f.db, 'dk_biz', id));
    s.biz = null; emit();
  };

  s.newJoinCode = async () => {
    const f = await firebase();
    const old = s.biz.joinCode, code = joinCode();
    await f.setDoc(f.doc(f.db, 'dk_invites', code), { bizId: s.biz.id });
    await f.updateDoc(f.doc(f.db, 'dk_biz', s.biz.id), { joinCode: code });
    if (old) await f.deleteDoc(f.doc(f.db, 'dk_invites', old)).catch(() => {});
  };

  s.join = async code => {
    const f = await firebase();
    code = code.trim().toUpperCase();
    const inv = await f.getDoc(f.doc(f.db, 'dk_invites', code));
    if (!inv.exists()) throw new Error('That code did not match any business. Check it and try again.');
    const bid = inv.data().bizId, u = s.user;
    await f.updateDoc(f.doc(f.db, 'dk_biz', bid), {
      memberIds: f.arrayUnion(u.uid), joinAttempt: code,
      ['team.' + u.uid]: { name: u.displayName || u.email || 'Staff', role: 'staff' },
    });
    return bid;
  };

  s.removeStaff = async staffUid => {
    const f = await firebase();
    await f.updateDoc(f.doc(f.db, 'dk_biz', s.biz.id), { memberIds: f.arrayRemove(staffUid), ['team.' + staffUid]: f.deleteField() });
  };

  // Local business → cloud (after signing in)
  s.exportLocal = bid => { const d = readLS(); return d.biz[bid]; };
  s.removeLocal = bid => { const d = readLS(); delete d.biz[bid]; writeLS(d); };
  s.importLocal = obj => { const d = readLS(); const id = uid(); d.biz[id] = { ...obj, id, createdAt: Date.now() }; writeLS(d); return id; };

  return s;
}

const clean = o => JSON.parse(JSON.stringify(o)); // drop undefined values Firestore rejects

export function cloudErr(err) {
  const c = err && err.code || '';
  if (c.includes('permission-denied')) return 'The cloud database refused this. If you just set up Dakshina, publish the new firestore.rules in the Firebase console.';
  if (c.includes('unavailable')) return 'You seem to be offline. Changes will sync when you reconnect.';
  return (err && err.message) || 'Something went wrong.';
}
