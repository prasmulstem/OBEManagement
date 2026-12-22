/* Akun dosen di luar prodi STEM: "LUAR STEM" dan "PART TIME" (SQL 027).
   Keduanya tersimpan di tabel programs supaya aturan peran tetap berlaku, tetapi bukan prodi:
   hanya muncul di pengelolaan akun, tidak di kurikulum, laporan, atau dashboard. */
(function (w) {
  "use strict";
  const KELOMPOK = [["LUAR STEM", "Luar STEM"], ["PART TIME", "Part Time"]];
  const KODE = KELOMPOK.map(k => k[0]);
  const ALIAS = { "LUAR": "LUAR STEM", "NON STEM": "LUAR STEM", "DI LUAR STEM": "LUAR STEM", "PT": "PART TIME", "PARTTIME": "PART TIME", "PARUH WAKTU": "PART TIME" };
  const baku = kode => { const k = String(kode || "").trim().toUpperCase().replace(/[\s_-]+/g, " "); return ALIAS[k] || k; };
  const opsi = terpilih => KELOMPOK.map(([k, n]) => `<option value="${k}"${k === terpilih ? " selected" : ""}>${n}</option>`).join("");
  const bungkus = (nama, buat) => { const asli = w[nama]; if (typeof asli === "function") w[nama] = buat(asli); };

  /* Daftar prodi di semua layar tidak memuat kedua kelompok ini. */
  function saringProdi() {
    if (!_sb || _sb._tanpaKelompok) return;
    const dari = _sb.from.bind(_sb);
    _sb.from = tabel => {
      const q = dari(tabel);
      if (tabel === "programs") {
        const pilih = q.select.bind(q);
        q.select = (...a) => pilih(...a).not("code", "in", `(${KODE.map(k => `"${k}"`).join(",")})`);
      }
      return q;
    };
    _sb._tanpaKelompok = true;
  }
  saringProdi();
  bungkus("setelahMasuk", asli => function () { saringProdi(); return asli.apply(this, arguments); });

  /* Hanya Dosen yang boleh memakai kelompok ini; Kaprodi harus punya prodi. */
  function aturPilihan(idPeran, idProdi) {
    const peran = document.getElementById(idPeran), prodi = document.getElementById(idProdi);
    if (!peran || !prodi) return;
    const dosen = peran.value === "dosen";
    [...prodi.options].forEach(o => { if (KODE.includes(o.value)) o.hidden = o.disabled = !dosen; });
    if (!dosen && KODE.includes(prodi.value)) prodi.selectedIndex = 0;
  }
  bungkus("muFormBaru", asli => function () {
    const r = asli.apply(this, arguments), prodi = document.getElementById("nbProdi"), peran = document.getElementById("nbPeran");
    if (prodi && peran) {
      prodi.insertAdjacentHTML("beforeend", opsi());
      peran.addEventListener("change", () => aturPilihan("nbPeran", "nbProdi"));
    }
    return r;
  });
  bungkus("prodiOptions", asli => function (terpilih) { return asli.apply(this, arguments) + opsi(terpilih); });
  bungkus("muToggleProdi", asli => function () { const r = asli.apply(this, arguments); aturPilihan("kuRole", "kuProdi"); return r; });
  bungkus("layarManajemenUser", asli => async function () {
    const r = await asli.apply(this, arguments), saring = document.querySelector("#muQ ~ select");
    if (saring && !saring.querySelector(`option[value="${KODE[0]}"]`)) saring.insertAdjacentHTML("beforeend", opsi(_mu.prodi));
    return r;
  });

  /* Dipakai form Tambah akun dan Impor Excel. */
  bungkus("muRpcBuat", asli => async function (email, nama, peran, prodi, pw) {
    const kode = baku(prodi), kelompok = KODE.includes(kode);
    if (kelompok && peran === "kaprodi") return { ok: false, error: "Kaprodi harus memakai prodi STEM" };
    const r = await asli.call(this, email, nama, peran, kelompok ? kode : prodi, pw);
    if (kelompok && !r.ok && /prodi tidak dikenal/i.test(r.error || "")) r.error = "Pilihan ini belum aktif: jalankan 27_akun_luar_stem_part_time.sql di Supabase.";
    return r;
  });
})(window);
