import { db } from "./firebase-config.js";
import { currentUser } from "./auth.js";
import {
  doc,
  setDoc,
  onSnapshot,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export let currentSessions = [];
let unsubscribeSnapshot = null;

const selBulan = document.getElementById("sel-bulan");
const selTahun = document.getElementById("sel-tahun");
const selSiklus = document.getElementById("sel-siklus");
const inpTanggal = document.getElementById("inp-tanggal");
const syncStatus = document.getElementById("sync-status");

// Navigasi Tab Utama (1. Catat Absen, 2. Preview, 3. Profil)
document.querySelectorAll(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".nav-tab")
      .forEach((b) => b.classList.remove("active"));
    document
      .querySelectorAll(".tab-panel")
      .forEach((p) => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.target).classList.remove("hidden");

    if (btn.dataset.target === "tab-preview") {
      window.dispatchEvent(new Event("sessionsUpdated"));
    }
  });
});

// Preset Brand Chips
document.querySelectorAll("#brand-presets .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.getElementById("inp-aktivitas").value = chip.textContent;
  });
});

// Toggle Privasi Estimasi Gaji di Layar (Sembunyikan / Tampilkan)
const btnToggleSalary = document.getElementById("btn-toggle-salary");
const salaryBody = document.getElementById("salary-estimator-body");

if (btnToggleSalary && salaryBody) {
  btnToggleSalary.addEventListener("click", () => {
    const isHidden = salaryBody.classList.toggle("hidden");
    btnToggleSalary.textContent = isHidden ? "Tampilkan" : "Sembunyikan";
    btnToggleSalary.setAttribute("aria-expanded", String(!isHidden));
  });
}

// Helper: Kunci Dokumen Periode (contoh: "2026-10-P1")
export function getPeriodKey() {
  return `${selTahun.value}-${selBulan.value}-${selSiklus.value}`;
}

function toDecimalHours(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h + m / 60;
}

// Helper: Hitung Durasi Jam Kerja (Mendukung 00:00 = 24.00 & shift midnight lintas hari)
export function calcDurationHours(mulai, selesai) {
  const startDec = toDecimalHours(mulai);
  let endDec = toDecimalHours(selesai);

  if (selesai === "00:00" && mulai !== "00:00") {
    endDec = 24;
  } else if (endDec < startDec) {
    endDec += 24;
  }

  const diff = endDec - startDec;
  return diff > 0 ? Number(diff.toFixed(2)) : 0;
}

// Helper: Jika sesi melewati tengah malam (misal 23:00 - 06:00), tercatat pada tanggal akhir (+1 hari)
function getEffectiveDate(tanggalStr, mulai, selesai) {
  const startDec = toDecimalHours(mulai);
  const endDec = toDecimalHours(selesai);

  if (selesai !== "00:00" && endDec < startDec) {
    const [y, m, d] = tanggalStr.split("-").map(Number);
    const nextDay = new Date(y, m - 1, d + 1);
    const yy = nextDay.getFullYear();
    const mm = String(nextDay.getMonth() + 1).padStart(2, "0");
    const dd = String(nextDay.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  }

  return tanggalStr;
}

// Sesuaikan Batas Tanggal Input (Tgl 1-15 atau 16-Akhir Bulan)
function syncDateInputBounds() {
  const year = parseInt(selTahun.value, 10);
  const month = parseInt(selBulan.value, 10);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const mm = String(month + 1).padStart(2, "0");

  if (selSiklus.value === "P1") {
    inpTanggal.min = `${year}-${mm}-01`;
    inpTanggal.max = `${year}-${mm}-15`;
    if (
      !inpTanggal.value ||
      inpTanggal.value < inpTanggal.min ||
      inpTanggal.value > inpTanggal.max
    ) {
      inpTanggal.value = `${year}-${mm}-01`;
    }
  } else {
    inpTanggal.min = `${year}-${mm}-16`;
    inpTanggal.max = `${year}-${mm}-${lastDay}`;
    if (
      !inpTanggal.value ||
      inpTanggal.value < inpTanggal.min ||
      inpTanggal.value > inpTanggal.max
    ) {
      inpTanggal.value = `${year}-${mm}-16`;
    }
  }
}

// Dengarkan Data Firestore Real-Time untuk Periode Aktif
function subscribePeriodData() {
  if (!currentUser) return;
  syncDateInputBounds();

  if (unsubscribeSnapshot) unsubscribeSnapshot();
  syncStatus.textContent = "Memuat...";

  const periodRef = doc(
    db,
    "users",
    currentUser.uid,
    "periods",
    getPeriodKey(),
  );
  unsubscribeSnapshot = onSnapshot(periodRef, (snap) => {
    currentSessions = snap.exists() ? snap.data().sessions || [] : [];
    // Urutkan berdasarkan tanggal lalu jam mulai
    currentSessions.sort((a, b) => {
      if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
      return a.mulai.localeCompare(b.mulai);
    });

    syncStatus.textContent = "Tersinkronisasi";
    renderDailyLogs();
    window.dispatchEvent(new Event("sessionsUpdated"));
  });
}

// Simpan Array Sessions ke Firestore
async function saveSessionsToCloud(updatedSessions) {
  if (!currentUser) return;
  syncStatus.textContent = "Menyimpan...";
  const periodRef = doc(
    db,
    "users",
    currentUser.uid,
    "periods",
    getPeriodKey(),
  );
  await setDoc(
    periodRef,
    {
      sessions: updatedSessions,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

// Submit Sesi Baru
document
  .getElementById("session-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const tanggalInput = inpTanggal.value;
    const mulai = document.getElementById("inp-mulai").value;
    const selesai = document.getElementById("inp-selesai").value;
    const aktivitas = document.getElementById("inp-aktivitas").value.trim();

    const durasi = calcDurationHours(mulai, selesai);
    if (durasi <= 0) {
      alert(
        "Jam selesai tidak boleh sama persis dengan jam mulai (gunakan 00:00 untuk 24.00).",
      );
      return;
    }

    const tanggalEfektif = getEffectiveDate(tanggalInput, mulai, selesai);

    const newSession = {
      id: Date.now().toString(),
      tanggal: tanggalEfektif,
      mulai,
      selesai,
      durasi,
      aktivitas,
    };

    await saveSessionsToCloud([...currentSessions, newSession]);
    document.getElementById("inp-aktivitas").value = "";
  });

// Render Kartu Harian (Mobile Compact)
function renderDailyLogs() {
  const container = document.getElementById("daily-log-list");
  container.innerHTML = "";

  // Kelompokkan berdasarkan tanggal
  const grouped = {};
  currentSessions.forEach((item) => {
    if (!grouped[item.tanggal]) grouped[item.tanggal] = [];
    grouped[item.tanggal].push(item);
  });

  const dates = Object.keys(grouped).sort();
  document.getElementById("stat-sesi").textContent = currentSessions.length;

  // Hitung hari kerja (minimal 3 jam) & total jam lembur (> 6 jam per hari)
  let hariReguler = 0;
  let totalJamLembur = 0;
  dates.forEach((tgl) => {
    const totalJamHari = grouped[tgl].reduce((sum, s) => sum + s.durasi, 0);
    if (totalJamHari >= 3) {
      hariReguler += 1;
    }
    if (totalJamHari > 6) {
      totalJamLembur += Number((totalJamHari - 6).toFixed(2));
    }
  });

  document.getElementById("stat-hari").textContent = hariReguler;
  document.getElementById("stat-lembur").textContent = totalJamLembur;

  if (dates.length === 0) {
    container.innerHTML = `<div class="card" style="text-align:center;color:#64748b;font-size:13px;">Belum ada jadwal live tercatat di periode ini.</div>`;
    return;
  }

  dates.forEach((tgl) => {
    const [y, m, d] = tgl.split("-");
    const formattedDate = `${d}/${m}/${y}`;
    const totalJamHari = grouped[tgl].reduce((sum, s) => sum + s.durasi, 0);
    const lemburHari =
      totalJamHari > 6 ? Number((totalJamHari - 6).toFixed(2)) : 0;

    const dayCard = document.createElement("div");
    dayCard.className = "day-card";

    dayCard.innerHTML = `
      <div class="day-card-header">
        <span>Tanggal: ${formattedDate} (${totalJamHari} Jam${lemburHari > 0 ? ` • Lembur ${lemburHari}j` : ""})</span>
        <button type="button" class="btn-add-inline" data-date="${tgl}">+ Sesi di Tgl Ini</button>
      </div>
    `;

    grouped[tgl].forEach((sesi) => {
      const formatJam = (t) => (t === "00:00" ? "24.00" : t.replace(":", "."));
      const row = document.createElement("div");
      row.className = "session-row";
      row.innerHTML = `
        <div class="session-info">
          <strong>${sesi.aktivitas}</strong>
          <span>${formatJam(sesi.mulai)} – ${formatJam(sesi.selesai)} (${sesi.durasi} Jam)</span>
        </div>
        <button type="button" class="btn-del" data-id="${sesi.id}">Hapus</button>
      `;
      dayCard.appendChild(row);
    });

    container.appendChild(dayCard);
  });

  // Event tombol "+ Sesi di Tgl Ini"
  container.querySelectorAll(".btn-add-inline").forEach((btn) => {
    btn.addEventListener("click", () => {
      inpTanggal.value = btn.dataset.date;
      inpTanggal.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  // Event tombol "Hapus"
  container.querySelectorAll(".btn-del").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const filtered = currentSessions.filter((s) => s.id !== btn.dataset.id);
      await saveSessionsToCloud(filtered);
    });
  });
}

// Event Listener Perubahan Periode & Ready User
[selBulan, selTahun, selSiklus].forEach((el) => {
  el.addEventListener("change", subscribePeriodData);
});
window.addEventListener("userReady", subscribePeriodData);
