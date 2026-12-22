/* CPL HISTORIS — tab CPL lulusan (Graduate CPL Report): capaian CPL per angkatan dan per lulusan. */
(function (H) {
  "use strict";
  const f1 = v => v == null ? "–" : v.toFixed(1).replace(".", ","), f2 = v => v == null ? "–" : v.toFixed(2).replace(".", ",");
  const URUT = { Ganjil: 1, Pendek: 2, Genap: 3 }, MUTU = { A: 4, AB: 3.5, B: 3, BC: 2.5, C: 2, D: 1, E: 0 };
  const saring = { angkatan: null, status: "lulus" };
  let cache = { prodi: null, mk: [] };

  /* Semua portofolio prodi, dihitung mesin app.js (lapOlah). Data contoh [TES] tidak ikut. */
  const muatMk = async () => {
    if (cache.prodi === H.prodi && cache.pf === H.ctx.pf) return cache.mk;
    const r = await a3Semua(() => _sb.from("portfolios").select("id,judul,kode,data").eq("program_id", H.ctx.prog.id).eq("kind", "course").order("id"));
    if (r.error) throw new Error(r.error.message);
    const baris = r.data.filter(p => !H.adalahContoh(p.judul));
    const mk = lapOlah(baris).map((k, i) => {
      const h = baris[i].data && baris[i].data.historis;
      return Object.assign(k, { ccId: h ? h.ccId : null, urut: (k.tahun || "") + (URUT[k.semester] || 0), hurufResmi: (h && h.huruf) || {} });
    });
    cache = { prodi: H.prodi, pf: H.ctx.pf, mk };
    return mk;
  };

  /* Murni hitungan: dipakai layar, Excel, dan PDF. Untuk MK yang diulang, hanya percobaan terakhir yang dihitung. */
  H.hitungLulusan = (mk, mhs, daftarCpl, ambang) => {
    const orang = new Map(mhs.map(m => [String(m.nim).trim(), { nim: m.nim, nama: m.name, mk: new Map() }]));
    mk.forEach(k => k.mhs.forEach(m => {
      const o = orang.get(m.nim); if (!o) return;
      const kunci = k.ccId || H.normKode(k.kode) || H.normNama(k.nama), lama = o.mk.get(kunci);
      if (!lama || k.urut >= lama.urut) o.mk.set(kunci, { urut: k.urut, sks: k.sks, cpl: m.cpl, huruf: k.hurufResmi[m.nim] || m.huruf });
    }));
    const hasil = [...orang.values()].map(o => {
      const d = [...o.mk.values()], cpl = {}, n = {};
      d.forEach(k => Object.entries(k.cpl).forEach(([c, v]) => { cpl[c] = (cpl[c] || 0) + v; n[c] = (n[c] || 0) + 1; }));
      Object.keys(cpl).forEach(c => { cpl[c] /= n[c]; });
      const bobot = d.filter(k => k.huruf in MUTU && k.sks > 0), sks = bobot.reduce((t, k) => t + k.sks, 0);
      return { nim: o.nim, nama: o.nama, nMk: d.length, sks, ip: sks ? bobot.reduce((t, k) => t + MUTU[k.huruf] * k.sks, 0) / sks : null, cpl, nMkCpl: n };
    }).sort((a, b) => String(a.nim).localeCompare(String(b.nim)));
    const cpl = daftarCpl.map(c => {
      const v = hasil.map(o => o.cpl[c.code]).filter(x => x != null), rata = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
      return { code: c.code, desc: c.description || "", n: v.length, rata, capai: v.length ? 100 * v.filter(x => x >= ambang).length / v.length : null };
    });
    return { mhs: hasil, cpl, terukur: hasil.filter(o => o.nMk).length };
  };

  const siapkan = async () => {
    const mk = await muatMk(), milik = [...H.ctx.mhs.values()].filter(m => m.program_id === H.ctx.prog.id && m.cohort_year >= 2021 && m.cohort_year <= 2025);
    const pas = m => saring.status === "semua" ? !["do", "keluar"].includes(m.status) : m.status === "lulus";
    const angkatan = [...new Set(milik.filter(pas).map(m => m.cohort_year))].sort();
    if (!angkatan.includes(saring.angkatan)) saring.angkatan = angkatan[0] || null;
    const kur = H.ctx.curs.find(k => k.start_year <= saring.angkatan && (!k.end_year || saring.angkatan <= k.end_year)), ccs = H.ctx.ccs.filter(c => kur && c.curriculum_id === kur.id);
    const map = new Map(); ccs.forEach(c => c.cpl.forEach(p => map.set(p.code, p)));
    const daftarCpl = [...map.values()].sort((a, b) => caUrutKode(a.code, b.code)), ambang = Number(kur && kur.ambang_capaian) || 70;
    const r = H.hitungLulusan(mk, milik.filter(m => pas(m) && m.cohort_year === saring.angkatan), daftarCpl, ambang);
    r.cpl.forEach(c => { const p = ccs.filter(x => x.cpl.some(q => q.code === c.code)); c.nMk = p.length; c.nNilai = p.filter(x => H.ctx.pf.some(q => q.historis.ccId === x.id && (q.historis.angkatan || {})[saring.angkatan])).length; });
    const dipakai = ccs.filter(x => H.ctx.pf.some(q => q.historis.ccId === x.id && (q.historis.angkatan || {})[saring.angkatan]));
    return Object.assign(r, { angkatan, kur, ambang, nKur: ccs.length, nDipakai: dipakai.length, nSah: dipakai.filter(x => H.statusPeta(x) === "disahkan").length });
  };
  const catatan = r => `Diukur dari ${r.nDipakai} dari ${r.nKur} mata kuliah kurikulum yang nilainya sudah masuk. ${r.nSah} dari ${r.nDipakai} peta asesmennya sudah disahkan Kaprodi.`;
  const tabelCpl = r => `<table class="tbl-data lap-tabel"><thead><tr><th>CPL</th><th>Deskripsi</th><th>Rata-rata</th><th>Mencapai ≥ ${r.ambang}</th><th>MK terukur</th></tr></thead><tbody>${r.cpl.map(c =>
    `<tr><td><b>${esc(c.code)}</b></td><td class="hs-desk">${esc(c.desc)}</td><td>${f1(c.rata)}</td><td>${c.capai == null ? "Belum terukur" : `${Math.round(c.capai)}% dari ${c.n}`}</td><td>${c.nNilai} dari ${c.nMk}</td></tr>`).join("")}</tbody></table>`;
  const radar = r => { const c = r.cpl.filter(x => x.rata != null); return trRadar(c.map(x => x.code), [{ name: `Angkatan ${saring.angkatan}`, color: "#1F5F99", values: c.map(x => x.rata) }], { ambang: r.ambang, w: 380, h: 330 }); };

  H.layar.lulusan = async () => {
    H.isi('<div class="dash-load">Menghitung capaian CPL…</div>');
    const r = await siapkan(), kode = r.cpl.filter(c => c.n).map(c => c.code);
    const pilih = `<div class="a2-filter"><label>Angkatan <select onchange="CplHistoris.saringLulusan('angkatan',Number(this.value))">${r.angkatan.map(a => `<option ${a === saring.angkatan ? "selected" : ""}>${a}</option>`).join("")}</select></label>
      <label>Mahasiswa <select onchange="CplHistoris.saringLulusan('status',this.value)"><option value="lulus" ${saring.status === "lulus" ? "selected" : ""}>Hanya yang sudah lulus</option><option value="semua" ${saring.status === "semua" ? "selected" : ""}>Lulus dan masih kuliah</option></select></label>
      ${r.terukur ? `<button class="tbl tbl-utama" onclick="CplHistoris.cetakLulusan()">Cetak PDF</button><button class="tbl tbl-garis" onclick="CplHistoris.unduhLulusan()">Unduh Excel</button>` : ""}</div>`;
    if (!r.angkatan.length) return H.isi(`${pilih}<div class="auth-info" style="display:block">Belum ada mahasiswa berstatus lulus di prodi ini.</div>`);
    if (!r.terukur) return H.isi(`${pilih}<div class="auth-info" style="display:block">Belum ada nilai untuk angkatan ${saring.angkatan}. Masukkan lewat tab Impor nilai.</div>`);
    H.isi(`${pilih}<p class="lap-ket">${r.terukur} dari ${r.mhs.length} mahasiswa punya nilai. ${catatan(r)}</p>
      <div class="hs-dua"><div>${radar(r)}</div><div class="lap-scroll">${tabelCpl(r)}</div></div>
      <h4 class="sec-judul">Per mahasiswa</h4><p class="lap-ket">IP dihitung dari huruf resmi mata kuliah yang sudah masuk, jadi bisa berbeda dari IPK ijazah. Untuk MK yang diulang, dipakai nilai terakhir.</p>
      <div class="lap-scroll"><table class="tbl-data lap-tabel"><thead><tr><th>NIM</th><th>Nama</th><th>MK</th><th>IP</th>${kode.map(k => `<th>${esc(k)}</th>`).join("")}</tr></thead><tbody>
      ${r.mhs.map(m => `<tr><td>${esc(m.nim)}</td><td>${esc(m.nama)}</td><td>${m.nMk}</td><td>${f2(m.ip)}</td>${kode.map(k => `<td class="${m.cpl[k] != null && m.cpl[k] < r.ambang ? "hs-kurang" : ""}">${f1(m.cpl[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
  };
  H.saringLulusan = (k, v) => { saring[k] = v; H.render(); };

  H.unduhLulusan = async () => {
    const r = await siapkan(), wb = XLSX.utils.book_new(), b = v => v == null ? "" : Math.round(v * 100) / 100;
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[`CPL angkatan ${saring.angkatan} ${H.ctx.prog.name}`], [catatan(r)], [], ["CPL", "Deskripsi", "Rata-rata", `% mencapai ${r.ambang}`, "Mahasiswa terukur", "MK dengan nilai", "MK pengampu CPL"]]
      .concat(r.cpl.map(c => [c.code, c.desc, b(c.rata), b(c.capai), c.n, c.nNilai, c.nMk]))), "CPL angkatan");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["NIM", "Nama", "Jumlah MK", "SKS", "IP"].concat(r.cpl.map(c => c.code))]
      .concat(r.mhs.map(m => [String(m.nim), m.nama, m.nMk, m.sks, b(m.ip)].concat(r.cpl.map(c => b(m.cpl[c.code])))))), "Per mahasiswa");
    XLSX.writeFile(wb, `CPL_Lulusan_${H.prodi}_${saring.angkatan}.xlsx`);
  };
  H.cetakLulusan = async () => {
    const r = await siapkan(), ctx = { univ: "Universitas Prasetiya Mulya", fak: "STEM", prodi: H.ctx.prog.name || H.prodi };
    trCetak(`<section class="tr-hal">${trKop(ctx)}<h2 class="tr-judul2">CAPAIAN PEMBELAJARAN LULUSAN — ANGKATAN ${saring.angkatan}</h2>
      <p>${r.terukur} ${saring.status === "lulus" ? "lulusan" : "mahasiswa"}. ${catatan(r)}</p>${radar(r)}${tabelCpl(r).replace("tbl-data lap-tabel", "tr-nilai tr-cpl")}</section>`, `CPL_Lulusan_${H.prodi}_${saring.angkatan}`);
  };
})(window.CplHistoris);
