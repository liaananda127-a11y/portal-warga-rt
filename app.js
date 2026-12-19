import { db } from "./firebase.js";
import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

/**
 * Portal Warga RT - app.js
 * Menghubungkan halaman beranda (index.html) dengan Firestore & mendaftarkan Service Worker PWA.
 *
 * Pastikan di index.html sudah ada tag:
 *   <link rel="manifest" href="./manifest.json">
 *   <script type="module" src="./app.js"></script>
 *
 * Opsional: tambahkan id berikut di elemen index.html agar angka & daftar terisi otomatis:
 *   - #stat-warga        -> Jumlah warga
 *   - #stat-pengumuman   -> Pengumuman aktif
 *   - #stat-agenda       -> Kegiatan mendatang
 *   - #list-pengumuman   -> Container Pengumuman Terbaru
 *   - #list-agenda       -> Container Agenda Mendatang
 */

const registerServiceWorker = () => {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((err) => {
        console.warn("Service worker belum aktif:", err);
      });
    });
  }
};

const formatTanggal = (value) => {
  if (!value) return "";
  try {
    const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(date);
  } catch {
    return String(value);
  }
};

const escapeHtml = (str = "") =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

async function hitungKoleksi(namaKoleksi) {
  try {
    const snapshot = await getCountFromServer(collection(db, namaKoleksi));
    return snapshot.data().count;
  } catch {
    // Fallback jika rules belum mengizinkan count atau koleksi kosong/belum ada
    return null;
  }
}

async function muatRingkasanRT() {
  const elWarga = document.getElementById("stat-warga");
  const elPengumuman = document.getElementById("stat-pengumuman");
  const elAgenda = document.getElementById("stat-agenda");

  const [jmlWarga, jmlPengumuman, jmlAgenda] = await Promise.all([
    hitungKoleksi("warga"),
    hitungKoleksi("pengumuman"),
    hitungKoleksi("agenda")
  ]);

  if (elWarga && jmlWarga !== null) elWarga.textContent = jmlWarga.toLocaleString("id-ID");
  if (elPengumuman && jmlPengumuman !== null) {
    elPengumuman.textContent = jmlPengumuman.toLocaleString("id-ID");
  }
  if (elAgenda && jmlAgenda !== null) elAgenda.textContent = jmlAgenda.toLocaleString("id-ID");
}

async function muatPengumumanTerbaru() {
  const container = document.getElementById("list-pengumuman");
  if (!container) return;

  try {
    const q = query(collection(db, "pengumuman"), orderBy("tanggal", "desc"), limit(3));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      container.innerHTML = `<p style="color:#64748b;margin:0;">Belum ada pengumuman terbaru.</p>`;
      return;
    }

    container.innerHTML = snapshot.docs
      .map((doc) => {
        const d = doc.data();
        const judul = escapeHtml(d.judul || "Pengumuman RT");
        const isi = escapeHtml(d.isi || d.deskripsi || "");
        const tgl = formatTanggal(d.tanggal || d.createdAt);
        return `
          <article style="padding:14px 16px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;margin-bottom:10px;">
            <div style="font-size:12px;color:#0f766e;font-weight:600;margin-bottom:4px;">${escapeHtml(tgl)}</div>
            <h4 style="margin:0 0 6px;font-size:15px;color:#0f172a;">${judul}</h4>
            <p style="margin:0;font-size:14px;color:#475569;line-height:1.5;">${isi}</p>
          </article>
        `;
      })
      .join("");
  } catch {
    // Biarkan placeholder bawaan tampil jika akses publik Firestore dibatasi
  }
}

async function muatAgendaMendatang() {
  const container = document.getElementById("list-agenda");
  if (!container) return;

  try {
    const q = query(collection(db, "agenda"), orderBy("tanggal", "asc"), limit(3));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      container.innerHTML = `<p style="color:#64748b;margin:0;">Belum ada agenda mendatang.</p>`;
      return;
    }

    container.innerHTML = snapshot.docs
      .map((doc) => {
        const d = doc.data();
        const nama = escapeHtml(d.judul || d.nama || "Kegiatan RT");
        const lokasi = escapeHtml(d.lokasi || "Lingkungan RT");
        const tgl = formatTanggal(d.tanggal);
        return `
          <article style="padding:14px 16px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;margin-bottom:10px;">
            <div style="font-size:12px;color:#0f766e;font-weight:600;margin-bottom:4px;">${escapeHtml(tgl)}</div>
            <h4 style="margin:0 0 4px;font-size:15px;color:#0f172a;">${nama}</h4>
            <p style="margin:0;font-size:13px;color:#64748b;">Lokasi: ${lokasi}</p>
          </article>
        `;
      })
      .join("");
  } catch {
    // Biarkan placeholder bawaan tampil jika akses publik Firestore dibatasi
  }
}

registerServiceWorker();
document.addEventListener("DOMContentLoaded", () => {
  muatRingkasanRT();
  muatPengumumanTerbaru();
  muatAgendaMendatang();
});
