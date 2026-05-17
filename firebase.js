// Replace these values with your Firebase project config
// Go to: Firebase Console → Project Settings → Your apps → Firebase SDK snippet → Config
const firebaseConfig = {
  apiKey:            "AIzaSyDA2q8R31ojxRL34dVzoMM8sX7azNxmHGQ",
  authDomain:        "ledger-ad5ad.firebaseapp.com",
  projectId:         "ledger-ad5ad",
  storageBucket:     "ledger-ad5ad.firebasestorage.app",
  messagingSenderId: "310461287103",
  appId:             "1:310461287103:web:3fcbb8be028faba5c6d40a"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db   = firebase.firestore();
