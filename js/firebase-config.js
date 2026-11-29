import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// GANTI KONFIGURASI DI BAWAH INI DENGAN MILIK FIREBASE PROJECT ANDA
const firebaseConfig = {
  apiKey: "AIzaSyAkFNTqYw2fqbvGcENrn6oljjd2IUd3XDI",
  authDomain: "absensi-pca.firebaseapp.com",
  projectId: "absensi-pca",
  storageBucket: "absensi-pca.firebasestorage.app",
  messagingSenderId: "149029658377",
  appId: "1:149029658377:web:c878ce4eeeb71c3ad57dd8",
  measurementId: "G-2X08WPHS4Y",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
