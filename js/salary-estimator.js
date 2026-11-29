import { currentSessions } from "./app.js";

export const TARIF_HARI_KERJA = 150000;
export const TARIF_LEMBUR_PER_JAM = 25000;

function formatRupiah(angka) {
  const nilai = Number.isFinite(angka) ? Math.round(angka) : 0;
  return "Rp " + nilai.toLocaleString("id-ID");
}

function formatJamAngka(jam) {
  return Number(jam.toFixed(2)).toString();
}

export function hitungEstimasiGaji(sessions) {
  const grouped = {};
  sessions.forEach((s) => {
    if (!grouped[s.tanggal]) grouped[s.tanggal] = [];
    grouped[s.tanggal].push(s);
  });

  const dates = Object.keys(grouped).sort();
  let hariKerja = 0;
  let jamLembur = 0;

  dates.forEach((tgl) => {
    const totalJamHari = grouped[tgl].reduce(
      (sum, sesi) => sum + (Number(sesi.durasi) || 0),
      0,
    );

    if (totalJamHari >= 3) {
      hariKerja += 1;
    }
    if (totalJamHari > 6) {
      jamLembur += Number((totalJamHari - 6).toFixed(2));
    }
  });

  const gajiPokokEstimasi = hariKerja * TARIF_HARI_KERJA;
  const feeLemburEstimasi = jamLembur * TARIF_LEMBUR_PER_JAM;
  const totalEstimasi = gajiPokokEstimasi + feeLemburEstimasi;

  return {
    hariKerja,
    jamLembur,
    gajiPokokEstimasi,
    feeLemburEstimasi,
    totalEstimasi,
  };
}

function renderSalaryEstimator() {
  const totalEl = document.getElementById("est-total-gaji");
  if (!totalEl) return;

  const hasil = hitungEstimasiGaji(currentSessions);

  document.getElementById("est-hari-detail").textContent =
    `${hasil.hariKerja} hari × Rp 150.000`;
  document.getElementById("est-gaji-pokok").textContent = formatRupiah(
    hasil.gajiPokokEstimasi,
  );

  document.getElementById("est-lembur-detail").textContent =
    `${formatJamAngka(hasil.jamLembur)} jam × Rp 25.000`;
  document.getElementById("est-fee-lembur").textContent = formatRupiah(
    hasil.feeLemburEstimasi,
  );

  totalEl.textContent = formatRupiah(hasil.totalEstimasi);
}

window.addEventListener("sessionsUpdated", renderSalaryEstimator);
