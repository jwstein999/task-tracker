// Storage layer. The app talks to one of three stores through the same small interface:
//   claude  - Claude's per-person synced storage (when the page runs inside Claude)
//   cloud   - Firebase sign-in + Firestore (standalone, when config.js has a firebase block)
//   device  - this browser only (fallback)
// Interface: { mode, note, auth|null, start(onSnap,onErr)->unsub, put(id,objOrNull)->Promise, all()->docs }
(function () {
  const clean = o => JSON.parse(JSON.stringify(o));
  const ls = {
    get(k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } }
  };

  function localStore(note) {
    const KEY = 'tt-v2';
    let docs = {};
    try { docs = JSON.parse(ls.get(KEY) || 'null') || {} } catch (e) { docs = {} }
    const save = () => ls.set(KEY, JSON.stringify(docs));
    const list = () => Object.entries(docs).map(([id, data]) => ({ id, data }));
    return {
      mode: 'device', note: note || '', auth: null,
      start(onSnap) { onSnap(list(), { fromCache: false }); return () => { } },
      put(id, obj) { if (obj) docs[id] = clean(obj); else delete docs[id]; save(); return Promise.resolve() },
      all: () => clean(docs), list,
      empty: () => !Object.keys(docs).length,
      seed(d) { docs = clean(d); save() }
    };
  }

  async function claudeStore() {
    const RO = 'tt-claude-readonly';
    const roNote = "You can use this copy, but it can't save to the shared storage, so your list is kept on this device only.";
    if (ls.get(RO) === '1') return localStore(roNote);
    let db = null, user = null, uid = null;
    try { [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); uid = user ? await user.id() : null } catch (e) { }
    if (!db || !uid) return localStore('Sign in to Claude to sync between your phone and computer. For now this saves on this device only.');
    const col = db.collection('data/users/' + uid);
    const mirror = {}, chains = {}, want = {}, pend = {};
    let ok = 0, local = null, emit = null;
    const settle = id => { if (--pend[id] <= 0) { delete pend[id]; delete want[id] } };
    const st = {
      mode: 'claude', note: '', auth: null,
      start(onSnap, onErr) {
        emit = onSnap;
        return col.onSnapshot(snap => {
          if (local) return;
          const got = {};
          snap.docs.forEach(d => { const v = d.data(); if (v) got[d.id] = v });
          // writes still waiting their turn win over what the snapshot shows, so a quick second edit can't flicker back
          for (const id in want) { if (want[id]) got[id] = want[id]; else delete got[id] }
          for (const k in mirror) delete mirror[k];
          Object.assign(mirror, got);
          onSnap(Object.entries(got).map(([id, data]) => ({ id, data })), { fromCache: !!snap.metadata.fromCache });
        }, onErr);
      },
      put(id, obj) {
        if (local) return local.put(id, obj);
        if (obj) mirror[id] = obj; else delete mirror[id];
        want[id] = obj ? clean(obj) : null; pend[id] = (pend[id] || 0) + 1;
        // the platform wants one write at a time per document
        const run = () => obj ? col.doc(id).set(clean(obj)) : col.doc(id).delete();
        const p = (chains[id] || Promise.resolve()).then(run).then(() => { ok++; settle(id) }, e => { settle(id); throw e });
        chains[id] = p.catch(() => { });
        return p.catch(e => {
          // A viewer who may not write (for example someone outside the owner's organization):
          // keep their list on their own device instead of losing it.
          if (e && e.code === 'invalid_argument' && !ok && !local) {
            local = localStore(roNote);
            if (local.empty()) local.seed(mirror);
            ls.set(RO, '1');
            st.mode = 'device'; st.note = roNote;
            if (st.onDegrade) st.onDegrade();
            if (emit) emit(local.list(), { fromCache: false });
            return;
          }
          if (local) return local.put(id, obj);
          throw e;
        });
      },
      all: () => clean(mirror)
    };
    return st;
  }

  async function firebaseStore(config) {
    const V = '13.2.0', B = 'https://www.gstatic.com/firebasejs/' + V + '/';
    let A, U, F;
    try {
      [A, U, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
    } catch (e) {
      return { mode: 'offline', note: '', auth: null, start() { return () => { } }, put() { return Promise.reject(new Error('offline')) }, all: () => ({}) };
    }
    const app = A.initializeApp(config), auth = U.getAuth(app);
    let db;
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }) }
    catch (e) { db = F.getFirestore(app) }
    const uid = () => auth.currentUser.uid;
    const items = () => F.collection(db, 'users', uid(), 'items');
    const mirror = {};
    return {
      mode: 'cloud', note: '',
      auth: {
        onChange(cb) { return U.onAuthStateChanged(auth, u => cb(u ? { email: u.email } : null)) },
        signIn: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
        signUp: (e, p) => U.createUserWithEmailAndPassword(auth, e, p),
        reset: e => U.sendPasswordResetEmail(auth, e),
        signOut: () => U.signOut(auth),
        async deleteAccount(pw) {
          const u = auth.currentUser;
          await U.reauthenticateWithCredential(u, U.EmailAuthProvider.credential(u.email, pw));
          const snap = await F.getDocs(items());
          let b = F.writeBatch(db), n = 0;
          for (const d of snap.docs) { b.delete(d.ref); if (++n % 400 === 0) { await b.commit(); b = F.writeBatch(db) } }
          await b.commit();
          await U.deleteUser(u);
        }
      },
      start(onSnap, onErr) {
        return F.onSnapshot(items(), { includeMetadataChanges: true }, snap => {
          const out = snap.docs.map(d => ({ id: d.id, data: d.data() }));
          for (const k in mirror) delete mirror[k];
          out.forEach(o => { mirror[o.id] = o.data });
          onSnap(out, { fromCache: snap.metadata.fromCache });
        }, onErr);
      },
      // Not chained: offline, Firestore queues writes itself and the promise only settles once the server answers.
      put(id, obj) {
        if (obj) mirror[id] = obj; else delete mirror[id];
        const ref = F.doc(db, 'users', uid(), 'items', id);
        return obj ? F.setDoc(ref, clean(obj)) : F.deleteDoc(ref);
      },
      all: () => clean(mirror)
    };
  }

  window.TTStore = {
    async open(cfg) {
      if (window.claude && window.claude.use) return claudeStore();
      if (cfg && cfg.firebase) return firebaseStore(cfg.firebase);
      return localStore('Saved on this device only. Sign-in and sync are not set up yet.');
    }
  };
})();
