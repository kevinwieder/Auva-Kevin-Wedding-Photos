// =============================================================
// INSTRUCTIONS: Replace the values below with YOUR Firebase config.
// You'll get these from the Firebase console (see setup guide).
// =============================================================

import { initializeApp } from "firebase/app";
import { getStorage } from "firebase/storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyD80POAJVr6AUzxW5mfB4cb90nKMUhLlig",
  authDomain: "auva-kevin-wedding-photos.firebaseapp.com",
  projectId: "auva-kevin-wedding-photos",
  storageBucket: "auva-kevin-wedding-photos.firebasestorage.app",
  messagingSenderId: "932820065188",
  appId: "1:932820065188:web:6487116a94f640ad23bf31",
};

const app = initializeApp(firebaseConfig);
export const storage = getStorage(app);
export const db = getFirestore(app);
