/* LAPORAN PRODI — tiap nilai dihitung sekali dan di prodi mahasiswanya sendiri.
     - Nilai yang sama dari dua sumber : dipakai satu (portofolio dosen, lalu BKD, lalu SAP)
     - MK yang diulang                 : di Laporan dan CPL lulusan dipakai nilai terakhir
     - Kelas gabungan                  : mahasiswa prodi lain masuk ke laporan prodinya
   Data tersimpan tidak diubah di sini; pembersihannya ada di bagian bawah (Admin, tab Pemantauan). */
(function (w, H) {
  "use strict";
  const AWALAN = { 231: "BM", 232: "FBT", 233: "REE", 234: "AIR", 235: "DBT", 236: "PDI" }, bersih = v => String(v || "").trim();
  /* Berkas BKD yang diimpor sebelum ada penanda bkd dikenali dari nama lembarnya. */
  H.sumberNilai = h => !h || h.lengkap ? 3 : h.bkd || /› BKD$/.test(h.berkas || "") ? 2 : 1;
  const lebihKuat = (a, b) => a.sumber - b.sumber || String(a.waktu).localeCompare(String(b.waktu));

  const tandai = (k, data) => {
    const h = data.historis, luar = h && String(h.ccId).startsWith("luar:");
    const kosong = new Set((data.mahasiswa || []).filter(m => !Object.values(m.nilai || {}).some(v => v !== "" && v != null)).map(m => bersih(m.nim)));
    return Object.assign(k, { ccId: h ? h.ccId : null, hurufResmi: (h && h.huruf) || {}, urut: H.urutTerm(k.tahun, k.semester), sumber: H.sumberNilai(h), waktu: (h && h.diperbarui) || "",
      kunciMk: luar ? h.ccId : H.normNamaMk(k.nama) || H.normKode(k.kode), mhs: k.mhs.filter(m => !kosong.has(m.nim)) });
  };
  /* terakhirSaja: satu nilai per MK (percobaan terakhir). Tanpa itu: satu nilai per MK per semester. */
  H.tanpaGanda = (mk, terakhirSaja) => {
    const pilih = new Map(), kunci = (k, m) => [m.nim, k.kunciMk, terakhirSaja ? "" : k.urut].join("|");
    mk.forEach(k => k.mhs.forEach(m => { const q = kunci(k, m), lama = pilih.get(q); if (!lama || (k.urut - lama.urut || lebihKuat(k, lama)) > 0) pilih.set(q, k); }));
    mk.forEach(k => { k.mhs = k.mhs.filter(m => !m.nim || pilih.get(kunci(k, m)) === k); });
    return mk;
  };

  /* ---------- Kelas gabungan ---------- */
  let konteks = null;
  const siapkan = async (kode, terakhirSaja) => {
    const prog = await H.data(_sb.from("programs").select("id,code")), saya = prog.find(p => p.code === kode); if (!saya) return null;
    const r = await a3Semua(() => _sb.from("students").select("nim,program_id").order("nim")); if (r.error) throw new Error(r.error.message);
    const prodi = new Map(r.data.map(m => [bersih(m.nim), m.program_id])), perKode = new Map(prog.map(p => [p.code, p.id]));
    /* Kelas milik prodi lain yang diikuti mahasiswa prodi ini (fungsi dari SQL 029; tanpa itu dilewati). */
    const t = await _sb.rpc("portofolio_tamu", { p_program: saya.id }), tamu = (t.error ? [] : t.data || []).filter(p => !H.adalahContoh(p.judul));
    let ccs = [];
    if (tamu.length) {
      const m = await a3Semua(() => _sb.from("curriculum_courses").select(`id,code,sks,${CC_FK}(name,code),curricula!inner(program_id)`).eq("curricula.program_id", saya.id).order("id"));
      const c = await a3Semua(() => _sb.from("cpl_course_map").select("id,curriculum_course_id,cpl(code,description)").order("id")), per = {};
      (c.data || []).forEach(x => { if (x.cpl) (per[x.curriculum_course_id] = per[x.curriculum_course_id] || []).push(x.cpl); });
      ccs = (m.data || []).map(x => Object.assign(x, { cpl: per[x.id] || [] }));
    }
    return { terakhirSaja, tamu, ccs, milikSaya: nim => { const p = prodi.get(nim) || (/^\d{11}$/.test(nim) && perKode.get(AWALAN[nim.slice(0, 3)])); return !p || p === saya.id; } };
  };
  /* Kode S dan KU sama di semua prodi. Kode P dan KK berbeda arti, jadi diambil dari MK yang sama di kurikulum prodi mahasiswa. */
  const sebagaiTamu = (k, ccs) => {
    const n = H.normNamaMk(k.nama), kd = H.normKode(k.kode), cc = ccs.find(c => H.normNamaMk(H.namaMk(c)) === n) || ccs.find(c => kd && H.normKode(H.kodeMk(c)) === kd), khas = cc ? cc.cpl.filter(c => !H.cplBersama(c.code)) : [];
    k.cplDefs = k.cplDefs.filter(d => H.cplBersama(d.code)).concat(khas.map(c => ({ code: c.code, desc: c.description || "" })));
    k.mhs.forEach(m => { m.cpl = Object.fromEntries(Object.entries(m.cpl).filter(([c]) => H.cplBersama(c)).concat(khas.map(c => [c.code, m.na]))); });
    return cc ? Object.assign(k, { kode: H.kodeMk(cc), nama: H.namaMk(cc), sks: cc.sks || k.sks, kunciMk: H.normNamaMk(H.namaMk(cc)) }) : k;
  };
  const olahAsli = w.lapOlah;
  w.lapOlah = function (rows) {
    const olah = d => olahAsli(d).map((k, i) => tandai(k, d[i].data || {})), mk = olah(rows || []), q = konteks;
    if (!q) return H.tanpaGanda(mk, false);
    mk.forEach(k => { k.mhs = k.mhs.filter(m => !m.nim || q.milikSaya(m.nim)); });
    const term = new Set(mk.map(k => k.urut));
    return H.tanpaGanda(mk.concat(olah(q.tamu).filter(k => q.terakhirSaja || term.has(k.urut)).map(k => sebagaiTamu(k, q.ccs))), q.terakhirSaja).filter(k => k.mhs.length);
  };
  H.olahProdi = async (kode, rows) => { const q = await siapkan(kode, true); konteks = q; try { return w.lapOlah(rows); } finally { konteks = null; } };
  const denganKonteks = (nama, kode, terakhirSaja) => { const asli = w[nama]; w[nama] = async function () { try { konteks = await siapkan(kode(), terakhirSaja); } catch (e) { konteks = null; toast("Data mahasiswa belum terbaca: " + e.message); } try { return await asli.apply(this, arguments); } finally { konteks = null; } }; };
  denganKonteks("lapMuat", () => _lap.prodi, true);
  denganKonteks("ppMuat", () => kerjaProdi(), false);
  const gambar = w.lapRender;
  w.lapRender = function () { const r = gambar.apply(this, arguments), s = document.getElementById("lapSub"); if (s) s.textContent += " MK yang diulang dihitung sekali, memakai nilai terakhir."; return r; };

  /* ---------- Pembersihan nilai ganda di database (Admin) ---------- */
  let ganda = null;
  H.cariGanda = rows => {
    const per = new Map(), rapi = [], mk = new Map();
    const d = rows.map(p => ({ p, sumber: H.sumberNilai(p.historis), waktu: p.historis.diperbarui || "" }));
    d.forEach(x => (x.p.mhs || []).forEach(m => { const q = [bersih(m.nim), x.p.historis.ccId, x.p.term].join("|"), lama = per.get(q); if (!lama || lebihKuat(x, lama) > 0) per.set(q, x); }));
    d.forEach(x => {
      const buang = (x.p.mhs || []).filter(m => per.get([bersih(m.nim), x.p.historis.ccId, x.p.term].join("|")) !== x).map(m => bersih(m.nim)); if (!buang.length) return;
      rapi.push({ id: x.p.id, buang }); const k = `${x.p.mk}, ${x.p.term}`; mk.set(k, (mk.get(k) || 0) + buang.length);
    });
    return { rapi, mk: [...mk].sort((a, b) => b[1] - a[1]), n: rapi.reduce((t, r) => t + r.buang.length, 0) };
  };
  H.cekGanda = async () => {
    if (!H.admin()) return;
    a3Modal('<div class="dash-load">Memeriksa nilai semua prodi…</div>'); const el = () => document.getElementById("a3ModalIsi");
    try {
      const r = await a3Semua(() => _sb.from("portfolios").select("id,judul,mk,term,mhs:data->mahasiswa,historis:data->historis").eq("kind", "course").order("id")); if (r.error) throw new Error(r.error.message);
      ganda = H.cariGanda(r.data.filter(p => p.historis));
      el().innerHTML = `<h3 class="a3-judul">Nilai ganda</h3>${ganda.n ? `<p class="lap-ket">${ganda.n} nilai tercatat dua kali untuk mahasiswa, mata kuliah, dan semester yang sama. Yang disimpan satu: portofolio dosen, lalu BKD, lalu SAP. MK yang diulang di semester lain tidak disentuh.</p>
        <div class="hs-gulir"><table class="auth-tabel a2-tabel"><thead><tr><th>Mata kuliah dan semester</th><th>Nilai ganda</th></tr></thead><tbody>${ganda.mk.map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td></tr>`).join("")}</tbody></table></div>
        <div class="b2-aksi"><button class="tbl tbl-garis" onclick="CplHistoris.cadangkanGanda()">1. Unduh cadangan</button><button class="tbl tbl-utama" id="hsRapi" disabled onclick="CplHistoris.rapikanGanda()">2. Hapus ${ganda.n} nilai ganda</button></div>` : "<p>Tidak ada nilai ganda.</p>"}`;
    } catch (e) { if (el()) el().innerHTML = `<div class="auth-galat" style="display:block">Gagal: ${esc(e.message)}</div>`; }
  };
  H.cadangkanGanda = async () => {
    const isi = []; for (let i = 0; i < ganda.rapi.length; i += 50) isi.push(...await H.data(_sb.from("portfolios").select("*").in("id", ganda.rapi.slice(i, i + 50).map(r => r.id))));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(isi)], { type: "application/json" }));
    a.download = `cadangan-nilai-ganda-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    document.getElementById("hsRapi").disabled = false;
  };
  H.rapikanGanda = async () => {
    if (!confirm(`Hapus ${ganda.n} nilai ganda? Pastikan berkas cadangan sudah terunduh.`)) return;
    const b = document.getElementById("hsRapi"); b.disabled = true;
    try {
      for (const [i, r] of ganda.rapi.entries()) {
        b.textContent = `Merapikan ${i + 1} dari ${ganda.rapi.length}…`;
        const data = (await H.data(_sb.from("portfolios").select("data").eq("id", r.id).single())).data, buang = new Set(r.buang), sisa = data.mahasiswa.filter(m => !buang.has(bersih(m.nim)));
        await H.lepasDariSap([{ p: H.ctx.pf.find(p => p.id === r.id) || { id: r.id }, data, sisa }]);
      }
      a3Tutup(); toast(`${ganda.n} nilai ganda dihapus ✓`);
    } catch (e) { toast("Berhenti: " + e.message); a3Tutup(); }
    await H.muat(H.prodi); H.render();
  };
})(window, window.CplHistoris);
