/* CPL HISTORIS — tab Pemantauan: kelengkapan nilai dan peta, serta pembersihan data contoh (Admin). */
(function (H) {
  "use strict";
  let sel = null;   // kotak angkatan × semester yang sedang dibuka
  const adaNilai = (cc, angkatan) => H.ctx.pf.some(p => p.historis.ccId === cc.id && (p.historis.angkatan || {})[angkatan]);
  const ubin = (n, dari, teks) => `<div class="hs-ubin"><b>${n}${dari == null ? "" : `<span> / ${dari}</span>`}</b><div>${teks}</div></div>`;

  H.layar.pantau = () => {
    const semua = H.mkKur(), kur = H.ctx.curs.find(c => c.id === H.kurId), mk = semua.filter(c => !c.slot), wajib = semua.filter(c => !c.opsi);
    /* Slot Elective terisi bila angkatan itu punya nilai di MK pilihannya. */
    const slot = {}, terisi = (c, a) => c.slot ? (slot[a] = slot[a] || H.slotTerisi(semua, x => adaNilai(x, a))).has(c.id) : adaNilai(c, a);
    const th = new Date().getFullYear(), angkatan = []; for (let a = kur.start_year; a <= Math.min(kur.end_year || th, 2025); a++) angkatan.push(a);
    const smt = [1, 2, 3, 4, 5, 6, 7, 8], jml = s => mk.filter(c => H.statusPeta(c) === s).length;
    const kotak = (a, s) => {
      const d = wajib.filter(c => c.semester === s), n = d.filter(c => terisi(c, a)).length, akhir = a + Math.floor((s - 1) / 2) + (s % 2 ? 1 : 1.5);
      if (!d.length) return "<td>–</td>";
      const belum = akhir > th + new Date().getMonth() / 12, kelas = n === d.length ? "penuh" : n ? "sebagian" : belum ? "belum" : "kosong";
      return `<td><button class="hs-kotak ${kelas} ${sel && sel.a === a && sel.s === s ? "aktif" : ""}" title="Lihat mata kuliahnya" onclick="CplHistoris.bukaKotak(${a},${s})">${n}/${d.length}</button></td>`;
    };
    const luar = new Map(); H.ctx.pf.filter(p => String(p.historis.ccId).startsWith("luar:")).forEach(p => {
      const n = Object.values(p.historis.angkatan || {}).reduce((a, b) => a + b, 0), x = luar.get(p.historis.ccId); if (x) x[1] += n; else luar.set(p.historis.ccId, [`${p.historis.ccId.slice(5)} ${p.mk}`, n]); });
    const rinci = !sel ? "" : (() => {
      const d = wajib.filter(c => c.semester === sel.s), kosong = d.filter(c => !terisi(c, sel.a));
      return `<div class="kartu"><b>Angkatan ${sel.a}, semester ${sel.s}</b><p class="lap-ket">${kosong.length ? `Belum ada nilai: ${kosong.map(c => esc(`${H.kodeMk(c)} ${H.namaMk(c)}`)).join(", ")}` : "Semua mata kuliah sudah punya nilai."}</p></div>`;
    })();
    H.isi(`<div class="hs-baris">${ubin(mk.filter(c => c.cpl.length).length, mk.length, "MK sudah dipetakan ke CPL")}${ubin(jml("disahkan"), mk.length, "peta asesmen disahkan")}
        ${ubin(jml("rps") + jml("usulan"), null, "peta menunggu dicek Kaprodi")}${ubin(mk.filter(c => H.ctx.pf.some(p => p.historis.ccId === c.id)).length, mk.length, "MK sudah punya nilai")}</div>
      <h4 class="sec-judul">Nilai yang sudah masuk</h4><p class="lap-ket">Jumlah mata kuliah yang sudah punya nilai dari semua mata kuliah di semester itu. Klik kotak untuk melihat yang belum ada. MK pilihan mengisi slot Elective, jadi tidak dihitung satu per satu.</p>
      <div class="lap-scroll"><table class="tbl-data lap-tabel hs-grid"><thead><tr><th>Angkatan</th>${smt.map(s => `<th>Smt ${s}</th>`).join("")}</tr></thead><tbody>
        ${angkatan.map(a => `<tr><td><b>${a}</b></td>${smt.map(s => kotak(a, s)).join("")}</tr>`).join("")}</tbody></table></div>${rinci}
      ${luar.size ? `<h4 class="sec-judul">Nilai tanpa mata kuliah di kurikulum</h4><p class="lap-ket">Nilainya tersimpan dan masuk transkrip, tetapi belum dihitung ke CPL. Tambahkan MK-nya di Kurikulum OBE atau pilih padanannya di tab Impor nilai, lalu impor ulang berkasnya.</p>
        <p class="lap-ket">${[...luar.values()].sort().map(([nama, n]) => `${esc(nama)} (${n} mahasiswa)`).join(", ")}</p>${H.bolehUbah() && H.punyaSlot() ? `<p class="lap-ket">Bila ada yang sebenarnya MK pilihan, masukkan ke daftar pilihan prodi supaya mengisi slot Elective dan dihitung ke CPL.</p>
        <div class="a2-filter"><select id="hsLuar" aria-label="Mata kuliah di luar kurikulum">${[...luar].sort((a, b) => a[1][0].localeCompare(b[1][0])).map(([id, [nama]]) => `<option value="${esc(id)}">${esc(nama)}</option>`).join("")}</select><button class="tbl tbl-garis" onclick="CplHistoris.jadikanPilihan(document.getElementById('hsLuar').value)">Jadikan MK pilihan</button></div>` : ""}` : ""}
      ${H.admin() ? `<h4 class="sec-judul">Nilai ganda</h4><p class="lap-ket">Periksa apakah ada nilai mahasiswa, mata kuliah, dan semester yang sama tercatat dua kali, di semua prodi.</p>
        <button class="tbl tbl-garis" onclick="CplHistoris.cekGanda()">Periksa nilai ganda</button>
      <h4 class="sec-judul">Data contoh</h4><p class="lap-ket">Hapus portofolio, kelas, dan mahasiswa contoh dari semua prodi sebelum memasukkan nilai asli. Kurikulum, RPS asli, dan akun tidak disentuh.</p>
        <button class="tbl tbl-garis" onclick="CplHistoris.cekContoh()">Periksa data contoh</button>` : ""}`);
  };
  H.bukaKotak = (a, s) => { sel = sel && sel.a === a && sel.s === s ? null : { a, s }; H.render(); };

  /* ---------- Pembersihan data contoh ----------
     Penanda dari berkas SQL 009, 015, dan 019: judul portofolio berawalan [TES], kelas [DUMMY-ANG],
     dan mahasiswa ber-NIM 7 digit 2301001–2301010 / 2401001–2401010. NIM asli 11 digit. */
  let contoh = null;
  const NIM_CONTOH = ["23", "24"].flatMap(a => Array.from({ length: 10 }, (_, i) => `${a}01${String(i + 1).padStart(3, "0")}`));
  const perKelompok = (d, n = 100) => Array.from({ length: Math.ceil(d.length / n) }, (_, i) => d.slice(i * n, i * n + n));
  const ambil = async (tabel, kolom, ids) => { const o = []; for (const k of perKelompok(ids)) o.push(...await H.data(_sb.from(tabel).select("*").in(kolom, k))); return o; };
  H.kumpulkanContoh = async () => {
    const semua = async b => { const r = await a3Semua(b); if (r.error) throw new Error(r.error.message); return r.data; };
    const kelas = await semua(() => _sb.from("classes").select("*").eq("name", "[DUMMY-ANG]").order("id")), idKelas = new Set(kelas.map(k => k.id));
    const ringkas = await semua(() => _sb.from("portfolios").select("id,judul,class_id").order("id"));
    const pf = ringkas.filter(p => H.adalahContoh(p.judul)), idPf = pf.map(p => p.id);
    /* Kelas contoh yang sudah diisi portofolio asli oleh dosen dibiarkan. */
    const terpakai = new Set(ringkas.filter(p => idKelas.has(p.class_id) && !H.adalahContoh(p.judul)).map(p => p.class_id));
    const kelasHapus = kelas.filter(k => !terpakai.has(k.id)), idHapus = new Set(kelasHapus.map(k => k.id));
    const idOff = [...new Set(kelasHapus.map(k => k.offering_id).filter(Boolean))], sisa = (await ambil("classes", "offering_id", idOff)).filter(k => !idHapus.has(k.id)), masih = new Set(sisa.map(k => k.offering_id));
    return { portfolio_archive: await ambil("portfolio_archive", "portfolio_id", idPf), portfolios: await ambil("portfolios", "id", idPf), classes: kelasHapus,
      offerings: await ambil("offerings", "id", idOff.filter(i => !masih.has(i))), students: await ambil("students", "nim", NIM_CONTOH), dilewati: terpakai.size };
  };
  const NAMA = { portfolio_archive: "salinan arsip portofolio", portfolios: "portofolio contoh", classes: "kelas contoh", offerings: "MK berjalan yang hanya dipakai kelas contoh", students: "mahasiswa contoh" };
  H.cekContoh = async () => {
    if (!H.admin()) return;
    a3Modal('<div class="dash-load">Memeriksa…</div>');
    const el = () => document.getElementById("a3ModalIsi");
    try {
      contoh = await H.kumpulkanContoh();
      const ada = Object.keys(NAMA).some(k => contoh[k].length);
      el().innerHTML = `<h3 class="a3-judul">Data contoh</h3>${ada ? `<ul class="hs-daftar">${Object.keys(NAMA).map(k => `<li><b>${contoh[k].length}</b> ${NAMA[k]}</li>`).join("")}</ul>
        ${contoh.dilewati ? `<p class="lap-ket">${contoh.dilewati} kelas contoh berisi portofolio asli, jadi dibiarkan.</p>` : ""}
        <details><summary>Lihat judul portofolionya</summary><p class="lap-ket">${contoh.portfolios.map(p => esc(p.judul)).join("<br>") || "–"}</p></details>
        <p class="lap-ket">Cadangan diunduh lebih dulu. Setelah dihapus, data hanya bisa dikembalikan dari cadangan itu.</p>
        <div class="b2-aksi"><button class="tbl tbl-garis" onclick="CplHistoris.cadangkanContoh()">1. Unduh cadangan</button>
          <button class="tbl tbl-utama" id="hsHapus" disabled onclick="CplHistoris.hapusContoh()">2. Hapus data contoh</button></div>` : "<p>Tidak ada data contoh.</p>"}`;
    } catch (e) { if (el()) el().innerHTML = `<div class="auth-galat" style="display:block">Gagal: ${esc(e.message)}</div>`; }
  };
  H.cadangkanContoh = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(contoh, null, 1)], { type: "application/json" }));
    a.download = `cadangan-data-contoh-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    document.getElementById("hsHapus").disabled = false;
  };
  H.hapusContoh = async () => {
    if (!confirm(`Hapus permanen ${contoh.portfolios.length} portofolio, ${contoh.classes.length} kelas, dan ${contoh.students.length} mahasiswa contoh? Pastikan berkas cadangan sudah terunduh.`)) return;
    const b = document.getElementById("hsHapus"); b.disabled = true; b.textContent = "Menghapus…";
    try {
      for (const t of ["portfolio_archive", "portfolios", "classes", "offerings", "students"]) {
        for (const k of perKelompok(contoh[t].map(x => x.id))) {
          const r = await H.data(_sb.from(t).delete().in("id", k).select("id"));
          if (r.length < k.length) throw new Error(`${k.length - r.length} baris ${NAMA[t]} tidak terhapus`);
        }
      }
      a3Tutup(); toast("Data contoh dihapus ✓"); await H.muat(H.prodi); H.render();
    } catch (e) { toast("Berhenti: " + e.message); b.textContent = "Coba lagi"; b.disabled = false; contoh = await H.kumpulkanContoh().catch(() => contoh); }
  };
})(window.CplHistoris);
