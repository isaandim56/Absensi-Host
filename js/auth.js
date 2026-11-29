import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc,
  setDoc,
  getDoc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const authView = document.getElementById("auth-view");
const appView = document.getElementById("app-view");
const authError = document.getElementById("auth-error");

const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

// Toggle tab Login / Register
tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
  authError.classList.add("hidden");
});

tabRegister.addEventListener("click", () => {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  authError.classList.add("hidden");
});

// Login Akun
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.classList.add("hidden");
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    authError.textContent = "Email atau password salah. Silakan cek kembali.";
    authError.classList.remove("hidden");
  }
});

// Register Host Baru + Simpan Profil Default
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.classList.add("hidden");

  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const profileData = {
    nama: document.getElementById("reg-nama").value.trim(),
    posisi: document.getElementById("reg-posisi").value.trim(),
    atasan: document.getElementById("reg-atasan").value.trim(),
    divisi: document.getElementById("reg-divisi").value.trim(),
    hrd: document.getElementById("reg-hrd").value.trim(),
    email,
  };

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), { profile: profileData });
  } catch (err) {
    authError.textContent = "Gagal mendaftar: " + err.message;
    authError.classList.remove("hidden");
  }
});

// Logout
document.getElementById("btn-logout").addEventListener("click", () => {
  signOut(auth);
});

// State Global Profil User
export let currentUser = null;
export let userProfile = {
  nama: "",
  posisi: "Host live streaming",
  atasan: "Muhammad Rafie Adzanie",
  divisi: "Creative Executive",
  hrd: "M. Lutfiansyah",
};

// Pantau Status Login
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    const userSnap = await getDoc(doc(db, "users", user.uid));
    if (userSnap.exists() && userSnap.data().profile) {
      userProfile = userSnap.data().profile;
    }

    // Isi UI Profil & Topbar
    document.getElementById("nav-user-name").textContent =
      userProfile.nama || user.email;
    document.getElementById("prof-nama").value = userProfile.nama || "";
    document.getElementById("prof-posisi").value = userProfile.posisi || "";
    document.getElementById("prof-atasan").value = userProfile.atasan || "";
    document.getElementById("prof-divisi").value = userProfile.divisi || "";
    document.getElementById("prof-hrd").value = userProfile.hrd || "";

    authView.classList.add("hidden");
    appView.classList.remove("hidden");

    // Trigger event agar app.js memuat data absensi periode aktif
    window.dispatchEvent(new Event("userReady"));
  } else {
    currentUser = null;
    appView.classList.add("hidden");
    authView.classList.remove("hidden");
  }
});

// Update Profil Form
document
  .getElementById("profile-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    userProfile = {
      nama: document.getElementById("prof-nama").value.trim(),
      posisi: document.getElementById("prof-posisi").value.trim(),
      atasan: document.getElementById("prof-atasan").value.trim(),
      divisi: document.getElementById("prof-divisi").value.trim(),
      hrd: document.getElementById("prof-hrd").value.trim(),
      email: currentUser.email,
    };

    await setDoc(
      doc(db, "users", currentUser.uid),
      { profile: userProfile },
      { merge: true },
    );
    document.getElementById("nav-user-name").textContent = userProfile.nama;
    alert("Profil berhasil disimpan!");
    window.dispatchEvent(new Event("sessionsUpdated"));
  });
