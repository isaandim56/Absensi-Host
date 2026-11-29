import { userProfile } from "./auth.js";
import { currentSessions } from "./app.js";

const NAMA_BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const NAMA_BULAN_PENUH = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const overrideHari = document.getElementById("override-hari");
const overrideLembur = document.getElementById("override-lembur");

function formatJamTitik(timeStr) {
  if (!timeStr) return "";
  return timeStr === "00:00" ? "24.00" : timeStr.replace(":", ".");
}

function jamKeMenit(timeStr) {
  if (!timeStr) return 0;
  const [hh, mm] = timeStr.split(":").map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

function bobotUrutShift(timeStr) {
  const menit = jamKeMenit(timeStr);
  // Shift malam (mulai >= 18:00) ditempatkan sebelum dini hari (00:00 - 05:59)
  return menit < 360 ? menit + 1440 : menit;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderDocumentPreview() {
  const bulanIdx = parseInt(document.getElementById("sel-bulan").value, 10);
  const tahun = parseInt(document.getElementById("sel-tahun").value, 10);
  const siklus = document.getElementById("sel-siklus").value;
  const lastDay = new Date(tahun, bulanIdx + 1, 0).getDate();

  // Teks Periode & Tanggal Tanda Tangan
  const periodeText =
    siklus === "P1"
      ? `1-15 ${NAMA_BULAN_SINGKAT[bulanIdx]} ${tahun}`
      : `16-${lastDay} ${NAMA_BULAN_SINGKAT[bulanIdx]} ${tahun}`;

  const signDateText =
    siklus === "P1"
      ? `15 ${NAMA_BULAN_PENUH[bulanIdx]} ${tahun}`
      : `${lastDay} ${NAMA_BULAN_PENUH[bulanIdx]} ${tahun}`;

  // Isi Kop Formulir
  document.getElementById("doc-nama").textContent = userProfile.nama || "-";
  document.getElementById("doc-posisi").textContent = userProfile.posisi || "-";
  document.getElementById("doc-atasan").textContent = userProfile.atasan || "-";
  document.getElementById("doc-divisi").textContent = userProfile.divisi || "-";
  document.getElementById("doc-periode").textContent = periodeText;

  // Isi Kolom Tanda Tangan 3 Pihak
  document.getElementById("sign-nama").textContent = userProfile.nama || "-";
  document.getElementById("sign-posisi").textContent =
    userProfile.posisi || "-";
  document.getElementById("sign-atasan").textContent =
    userProfile.atasan || "-";
  document.getElementById("sign-divisi").textContent =
    userProfile.divisi || "-";
  document.getElementById("sign-hrd").textContent = userProfile.hrd || "-";

  document.getElementById("sign-tgl-1").textContent = signDateText;
  document.getElementById("sign-tgl-2").textContent = signDateText;
  document.getElementById("sign-tgl-3").textContent = signDateText;

  // Kelompokkan Sesi per Tanggal (tanpa rowspan agar garis tanggal terpotong antar sesi)
  const grouped = {};
  currentSessions.forEach((s) => {
    if (!grouped[s.tanggal]) grouped[s.tanggal] = [];
    grouped[s.tanggal].push(s);
  });

  const tbody = document.getElementById("doc-tbody");
  tbody.innerHTML = "";

  const dates = Object.keys(grouped).sort();
  let autoHariKerja = 0;
  let autoLembur = 0;

  if (dates.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="padding:18px;color:#666;">Belum ada data absensi pada periode ini.</td></tr>`;
  } else {
    dates.forEach((tgl) => {
      const items = [...grouped[tgl]].sort(
        (a, b) => bobotUrutShift(a.mulai) - bobotUrutShift(b.mulai),
      );
      const [y, m, d] = tgl.split("-");
      const tglFormatted = `${d}/${m}/${y}`;

      const totalJamHarian = items.reduce((acc, cur) => acc + cur.durasi, 0);
      if (totalJamHarian >= 3) {
        autoHariKerja += 1;
      }
      if (totalJamHarian > 6) {
        autoLembur += Number((totalJamHarian - 6).toFixed(2));
      }

      items.forEach((sesi, idx) => {
        const tr = document.createElement("tr");
        const isFirstRowOfDay = idx === 0;
        tr.className = isFirstRowOfDay ? "row-alt-gray" : "row-white";

        const tanggalCell = isFirstRowOfDay ? tglFormatted : "";
        const durasiText = Number.isInteger(sesi.durasi)
          ? String(sesi.durasi)
          : String(sesi.durasi);

        tr.innerHTML = `
          <td>${tanggalCell}</td>
          <td>${formatJamTitik(sesi.mulai)}</td>
          <td>${formatJamTitik(sesi.selesai)}</td>
          <td>${durasiText}</td>
          <td>${escapeHtml(sesi.aktivitas)}</td>
          <td></td>
        `;
        tbody.appendChild(tr);
      });
    });
  }

  // Update angka ringkasan
  overrideHari.value = autoHariKerja;
  overrideLembur.value = autoLembur;
  document.getElementById("doc-total-hari").textContent = autoHariKerja;
  document.getElementById("doc-total-lembur").textContent = autoLembur;
}

// Sinkronisasi jika user menyesuaikan manual angka Hari Kerja / Lembur
overrideHari.addEventListener("input", () => {
  document.getElementById("doc-total-hari").textContent =
    overrideHari.value || 0;
});

overrideLembur.addEventListener("input", () => {
  document.getElementById("doc-total-lembur").textContent =
    overrideLembur.value || 0;
});

// Tombol Cetak / Simpan PDF
document.getElementById("btn-print-pdf").addEventListener("click", () => {
  window.print();
});

window.addEventListener("sessionsUpdated", renderDocumentPreview);
