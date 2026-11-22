// js/newsletter.js - Preferensi non-sensitif disimpan di localStorage (JSON)
(function () {
  "use strict";

  const KEY = "kopi-lumping:preferensi";
  const form = document.querySelector("#form-pref");
  if (!form) return;

  const selPaket = document.querySelector("#pref-paket");
  const selWaktu = document.querySelector("#pref-waktu");
  const cbNews = document.querySelector("#pref-newsletter");
  const btnHapus = document.querySelector("#pref-hapus");
  const statusEl = document.querySelector("#status-pref");

  function setStatus(teks, jenis) {
    statusEl.textContent = teks;
    statusEl.className = "status" + (jenis ? " " + jenis : "");
  }

  function simpan(pref) {
    try {
      localStorage.setItem(KEY, JSON.stringify(pref));
      return true;
    } catch (err) {
      console.warn("Gagal menyimpan preferensi:", err.message);
      return false;
    }
  }

  // Baca + cek bentuk data. Data rusak dibuang agar halaman tetap berjalan.
  function muat() {
    try {
      const mentah = localStorage.getItem(KEY);
      if (mentah === null) return null;
      const data = JSON.parse(mentah);
      if (typeof data !== "object" || data === null || Array.isArray(data)) {
        throw new Error("Bentuk data tidak sesuai");
      }
      return {
        paket: typeof data.paket === "string" ? data.paket : "",
        waktu: typeof data.waktu === "string" ? data.waktu : "",
        newsletter: data.newsletter === true
      };
    } catch (err) {
      console.warn("Data preferensi rusak, direset:", err.message);
      try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
      setStatus("Data preferensi rusak dan sudah direset. Silakan simpan ulang.", "gagal");
      return null;
    }
  }

  function terapkan(pref) {
    // value yang tidak ada di daftar opsi otomatis menjadi "" (Belum dipilih)
    selPaket.value = pref ? pref.paket : "";
    selWaktu.value = pref ? pref.waktu : "";
    cbNews.checked = pref ? pref.newsletter : false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const ok = simpan({
      paket: selPaket.value,
      waktu: selWaktu.value,
      newsletter: cbNews.checked
    });
    setStatus(
      ok ? "Preferensi tersimpan di browser ini."
         : "Preferensi tidak dapat disimpan (penyimpanan browser tidak tersedia).",
      ok ? "sukses" : "gagal"
    );
  });

  btnHapus.addEventListener("click", () => {
    try { localStorage.removeItem(KEY); } catch (err) { /* abaikan */ }
    terapkan(null);
    setStatus("Preferensi dihapus.", "sukses");
  });

  const awal = muat();
  if (awal) {
    terapkan(awal);
    setStatus("Preferensi sebelumnya dimuat.", "sukses");
  }
})();
