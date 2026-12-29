// Login com Google e gravação no Firestore para o editor de time do Trainer Timeline.
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, deleteDoc, collection, addDoc } from 'firebase/firestore/lite';
let app, auth, db;
function init(cfg) { if (!app) { app = initializeApp(cfg); auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver }); db = getFirestore(app); } }
window.TTFB = {
  init,
  quem(cb) { onAuthStateChanged(auth, cb); },
  pronto() { return auth.authStateReady().then(() => auth.currentUser); },
  entrar() { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, p); },
  sair() { return signOut(auth); },
  async salva(col, id, dados) { await auth.authStateReady(); if (id) { await setDoc(doc(db, col, id), dados); return id; } const r = await addDoc(collection(db, col), dados); return r.id; },
  apaga(col, id) { return auth.authStateReady().then(() => deleteDoc(doc(db, col, id))); },
};
