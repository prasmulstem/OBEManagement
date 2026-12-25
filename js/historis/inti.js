/* =====================================================================
   CPL HISTORIS — inti (dimuat SETELAH js/app.js)
   Lapisan tambahan untuk pelaporan CPL kurikulum 2021–2025 dari komponen
   Tugas, UTS, dan UAS. Tidak mengubah app.js dan tidak menambah tabel:
     - Peta asesmen : curriculum_courses.rancangan.petaAsesmen (jsonb)
     - Nilai lama   : portfolios biasa, ditandai data.historis
   Perhitungan CPL tetap memakai mesin app.js (lapOlah/capaianCPLMhs).
   ===================================================================== */
(function (w) {
  "use strict";
  const H = w.CplHistoris = { rpsBerkas: [], tab: "pantau", prodi: null, kurId: null, ctx: null, lapOlahAsli: w.lapOlah };

  /* ---------- Tetapan ---------- */
  H.KOMP = [
    { k: "tugas", nama: "Tugas", kelompok: "Assignment", kategori: "Unjuk Kerja" },
    { k: "uts", nama: "UTS", kelompok: "UTS", kategori: "Tes Tertulis" },
    { k: "uas", nama: "UAS", kelompok: "UAS", kategori: "Tes Tertulis" }
  ];
  /* Bobot paling sering di berkas nilai SAP 2022–2024 (172 dari 446 kelas). Dipakai hanya bila berkas tidak memuat bobot. */
  H.BOBOT_BAWAAN = { tugas: 40, uts: 30, uas: 30 };
  H.STATUS = {
    disahkan: ["capai", "Disahkan"], rps: ["netral", "Dari RPS, perlu dicek"],
    usulan: ["gagal", "Usulan, perlu dicek"], belum: ["gagal", "Belum ada"]
  };

  /* ---------- Utilitas ---------- */
  H.esc = v => esc(v);
  /* Angkatan dari data Mahasiswa; bila tidak ada, dari digit 5–6 NIM. */
  H.angkatanNim = nim => { const m = H.ctx && H.ctx.mhs.get(nim); return m ? m.cohort_year : /^\d{11}$/.test(nim) ? 2000 + Number(nim.slice(4, 6)) : null; };
  H.hitungAngkatan = mhs => mhs.reduce((t, m) => { const a = H.angkatanNim(m.nim); if (a) t[a] = (t[a] || 0) + 1; return t; }, {});
  H.angkaAtauNull = v => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  /* Urutan semester. Sejak 2024/2025 semester pendek berjalan sesudah Genap; sebelumnya di antara Ganjil dan Genap. */
  H.urutTerm = (tahun, semester) => {
    const t = Number(String(tahun || "").slice(0, 4)), s = String(semester || "");
    return t ? t * 10 + (/genap/i.test(s) ? 3 : /pendek|antara/i.test(s) ? (t >= 2024 ? 4 : 2) : /ganjil/i.test(s) ? 1 : 0) : 0;
  };
  /* Nama MK dibandingkan tanpa tanda "(X)", tanda baca, dan besar-kecil huruf. */
  H.normNama = s => String(s || "").toLowerCase().replace(/\(x\)/g, " ").replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ").replace(/\biii\b/g, "3").replace(/\bii\b/g, "2").replace(/\bi\b/g, "1").trim();
  H.normKode = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  /* Nama elektif di kurikulum memakai awalan, mis. "Elective II: Quantitative Finance". Ejaan yang berbeda antara
     berkas nilai dan kurikulum disamakan: Introduction/Intro, Photovoltaics/PV, keterangan "(SEMT 3)", dst. */
  H.normNamaMk = s => H.normNama(String(s || "").replace(/^\s*electives?\b(?:\s+[ivx\d]+)?\s*[:·-]\s*/i, "").replace(/\(\s*se?m(es)?t?(er)?\.?\s*\d+\s*\)/i, ""))
    .replace(/\bintroduction\b/g, "intro").replace(/\bphotovoltaics?\b/g, "pv").replace(/\bstatistic\b/g, "statistics").replace(/\bco operative\b/g, "cooperative").replace(/^civilization of pluralism$/, "civilization and pluralism");
  H.kodeMk = cc => cc.code || (cc.courses && cc.courses.code) || "";
  H.namaMk = cc => (cc.courses && cc.courses.name) || "";
  H.adalahContoh = judul => /^\s*\[TES/i.test(judul || "");
  H.boleh = () => ["admin_stem", "kaprodi", "upm"].includes(_profile && _profile.role);
  H.bolehUbah = () => ["admin_stem", "kaprodi"].includes(_profile && _profile.role);
  H.admin = () => !!_profile && _profile.role === "admin_stem";
  /* Lempar galat Supabase agar tidak ada kegagalan yang diam. */
  H.data = async janji => { const r = await janji; if (r.error) throw new Error(r.error.message); return r.data || []; };

  /* ---------- Peta asesmen (Assessment Mapping) ----------
     { status, dari, bobot:{tugas,uts,uas}, cpmk:[{id,deskripsi,cplIds,andil:{tugas,uts,uas}}] }
     andil = persen nilai komponen yang mengukur CPMK itu; jumlah per komponen = 100. */
  H.golongkan = nama => {
    const t = String(nama || "").toLowerCase();
    if (/\buts\b|mid|tengah semester/.test(t)) return "uts";
    if (/\buas\b|final (exam|test)|akhir semester/.test(t)) return "uas";
    return "tugas";
  };
  H.normalkanAndil = cpmk => {
    H.KOMP.forEach(({ k }) => {
      const total = cpmk.reduce((t, c) => t + (c.andil[k] || 0), 0);
      cpmk.forEach(c => { c.andil[k] = total > 0 ? 100 * (c.andil[k] || 0) / total : 100 / cpmk.length; });
    });
    return cpmk;
  };
  H.petaDariRps = (rps, kodeCpl) => {
    const dasar = (rps.cpmk || []).filter(c => c.id);
    if (!dasar.length || !kodeCpl.length) return null;
    const bobot = { tugas: 0, uts: 0, uas: 0 };
    const cpmk = dasar.map(c => ({
      id: c.id, deskripsi: c.deskripsi || "",
      cplIds: (c.cplIds || []).filter(x => kodeCpl.includes(x)), andil: { tugas: 0, uts: 0, uas: 0 }
    }));
    (rps.asesmen || []).forEach(a => {
      const k = H.golongkan(a.kelompok && /uts|uas/i.test(a.kelompok) ? a.kelompok : a.nama);
      bobot[k] += angka(a.bobot);
      (rps.subcpmk || []).forEach(s => {
        const c = cpmk.find(x => x.id === s.cpmkId);
        if (c) c.andil[k] += bobotAsSub(Object.assign({ subIds: [], soal: [] }, a), s.id);
      });
    });
    if (!(bobot.tugas + bobot.uts + bobot.uas)) return null;
    const catatan = [], lintas = !!rps.program_id && rps.program_id !== H.ctx.prog.id;
    if (lintas) { H.sesuaikanLintasProdi(cpmk, kodeCpl); catatan.push(H.CATATAN_LINTAS); }
    const takCocok = cpmk.every(c => !c.cplIds.length);
    if (takCocok) {
      cpmk.forEach(c => { c.cplIds = kodeCpl.slice(); });
      catatan.push("Kode CPL di RPS tidak cocok dengan kurikulum ini, jadi tiap CPMK dihubungkan ke semua CPL MK.");
    }
    return { status: lintas || takCocok ? "usulan" : "rps", dari: rps.judul || rps.mk || "", bobot, cpmk: H.normalkanAndil(cpmk), catatan };
  };
  /* Kode S dan KU sama di semua prodi, sedangkan P dan KK milik tiap prodi. RPS prodi lain hanya
     dipakai untuk S/KU; P/KK milik MK ini dihubungkan ke semua CPMK sampai Kaprodi merincinya. */
  H.CATATAN_LINTAS = "RPS ini milik prodi lain. Kode P dan KK tiap prodi berbeda arti, jadi CPL P/KK MK ini dihubungkan ke semua CPMK.";
  H.cplBersama = k => /^(S|KU)\d/.test(k);
  H.sesuaikanLintasProdi = (cpmk, kodeCpl) => cpmk.forEach(c => {
    c.cplIds = kodeCpl.filter(k => !H.cplBersama(k) || c.cplIds.includes(k));
  });
  /* Peta hasil baca berkas RPS (peta-rps.json, dimuat pengguna dari komputernya, tidak ikut di situs publik). Status "rps" hanya bila RPS memuat kaitan CPMK–CPL dan jadwal mingguan. */
  H.petaDariBerkas = (o, kodeCpl) => {
    if (!kodeCpl.length) return null;
    const catatan = [], lintas = o.prodi !== H.ctx.prog.code;
    let kosong = 0;
    const asal = o.cpmk.map(c => ({ cplIds: c.cplIds.slice() }));
    if (lintas) { H.sesuaikanLintasProdi(asal, kodeCpl); catatan.push(H.CATATAN_LINTAS); }
    const cpmk = o.cpmk.map((c, i) => {
      let ids = asal[i].cplIds.filter(x => kodeCpl.includes(x));
      if (!ids.length) { ids = kodeCpl.slice(); kosong++; }
      return { id: c.id, deskripsi: c.deskripsi || "", cplIds: ids, andil: Object.assign({}, c.andil) };
    });
    if (!o.kaitan) catatan.push("RPS menyebut CPL mata kuliah, tetapi tidak merinci CPMK mana mendukung CPL mana.");
    if (kosong) catatan.push(`${kosong} CPMK memakai kode CPL yang tidak ada di MK ini, jadi dihubungkan ke semua CPL MK.`);
    if (o.tingkat !== "minggu") catatan.push("Jadwal mingguan RPS tidak terbaca, jadi andil Tugas, UTS, dan UAS dibagi rata.");
    return { status: o.kaitan && !lintas && !kosong && o.tingkat === "minggu" ? "rps" : "usulan", dari: `${o.berkas} (${o.periode})`,
      bobot: Object.assign({}, o.bobot || H.BOBOT_BAWAAN), cpmk: H.normalkanAndil(cpmk), catatan };
  };
  H.rpsBerkasUntuk = cc => {
    const kode = H.normKode(H.kodeMk(cc)), nama = H.normNamaMk(H.namaMk(cc));
    const nilai = o => (H.normNamaMk(o.nama) === nama ? 4 : 0) + (o.kode && H.normKode(o.kode) === kode ? 2 : 0);
    // Nama yang sama dari prodi sendiri didahulukan atas prodi lain.
    const milik = (o, n) => o.prodi !== H.ctx.prog.code ? 0 : n >= 4 ? 3 : 1;
    return H.rpsBerkas.map(o => [nilai(o) && nilai(o) + milik(o, nilai(o)), o]).filter(x => x[0])
      .sort((a, b) => b[0] - a[0]).map(x => x[1]);
  };
  /* Tanpa RPS: satu CPMK per CPL dan andil merata, sehingga tiap CPL = nilai akhir MK. */
  H.petaUsulan = (kodeCpl, cpmkKaprodi) => {
    if (!kodeCpl.length) return null;
    let dasar = (cpmkKaprodi || []).map(c => ({ id: c.id, deskripsi: c.deskripsi || "", cplIds: (c.cplIds || []).filter(x => kodeCpl.includes(x)) }))
      .filter(c => c.id && c.cplIds.length);
    if (!dasar.length) dasar = kodeCpl.map((c, i) => ({ id: "CPMK " + (i + 1), deskripsi: "", cplIds: [c] }));
    const cpmk = dasar.map(c => Object.assign(c, { andil: { tugas: 0, uts: 0, uas: 0 } }));
    return { status: "usulan", dari: "", bobot: Object.assign({}, H.BOBOT_BAWAAN), cpmk: H.normalkanAndil(cpmk),
      catatan: ["Belum ada RPS dengan nama MK yang sama. Andil dibagi rata."] };
  };
  /* MK yang belum dibebani CPL: nilainya tetap disimpan, dan dihitung ke CPL setelah pemetaannya ada. */
  H.PETA_KOSONG = { status: "belum", bobot: H.BOBOT_BAWAAN, cpmk: [] };
  H.statusPeta = cc => { const p = cc.rancangan && cc.rancangan.petaAsesmen; return p && p.cpmk && p.cpmk.length ? (H.STATUS[p.status] ? p.status : "usulan") : "belum"; };
  H.petaUntuk = cc => {
    if (H.statusPeta(cc) !== "belum") return cc.rancangan.petaAsesmen;
    const kode = cc.cpl.map(c => c.code), nama = H.normNamaMk(H.namaMk(cc));
    const calon = H.ctx.rps.filter(r => H.normNamaMk(r.mk) === nama)
      .sort((a, b) => (b.program_id === H.ctx.prog.id) - (a.program_id === H.ctx.prog.id) || (b.asesmen || []).length - (a.asesmen || []).length);
    for (const r of calon) { const p = H.petaDariRps(r, kode); if (p) return p; }
    for (const o of H.rpsBerkasUntuk(cc)) { const p = H.petaDariBerkas(o, kode); if (p) return p; }
    return H.petaUsulan(kode, cc.rancangan && cc.rancangan.cpmk);
  };
  H.cplBelumTerukur = (cc, peta) => cc.cpl.map(c => c.code).filter(k => !peta.cpmk.some(c => c.cplIds.includes(k)));

  /* ---------- Historical CPL Calculation: susun data portofolio ----------
     Hasilnya struktur portofolio standar, jadi semua laporan lama langsung membacanya.
     mhs: [{nim,nama,nilai:{tugas,uts,uas,akhir}}] */
  H.susunPortofolio = o => {
    const ada = k => o.mhs.some(m => m.nilai[k] !== null && m.nilai[k] !== undefined);
    let komp = H.KOMP.filter(x => ada(x.k));
    const bobotAsal = o.bobot || o.peta.bobot, hanyaAkhir = !komp.length;
    if (hanyaAkhir) komp = [{ k: "akhir", nama: "Nilai akhir", kelompok: "", kategori: "Tes Tertulis" }];
    let total = hanyaAkhir ? 0 : komp.reduce((t, x) => t + (bobotAsal[x.k] || 0), 0);
    const bobot = x => total > 0 ? 100 * (bobotAsal[x.k] || 0) / total : 100 / komp.length;
    const sub = c => "Sub-" + c.id;
    const asesmen = komp.map((x, i) => {
      const andil = c => hanyaAkhir ? 100 / o.peta.cpmk.length : c.andil[x.k];
      const terukur = o.peta.cpmk.filter(c => andil(c) > 0), subBobot = {};
      terukur.forEach(c => { subBobot[sub(c)] = bobot(x) * andil(c) / 100; });
      return { id: "A" + (i + 1), nama: x.nama, bobot: bobot(x), subIds: terukur.map(sub), kategori: x.kategori, rata: false, subBobot,
        kelompok: x.kelompok, kelompokManual: true, maks: 100, soal: [] };
    });
    const d = dataAwal();
    Object.assign(d.identitas, { logo: "", prodi: o.prog.name || "", jenjang: "Sarjana (S1)", mk: H.namaMk(o.cc), kode: H.kodeMk(o.cc),
      sks: String(o.cc.sks == null ? "" : o.cc.sks), semester: o.semester, tahun: o.tahun, kelas: o.kelas, dosen: o.dosen || "" });
    d.cpl = o.cc.cpl.map(c => ({ id: c.code, deskripsi: c.description || "" }));
    d.cpmk = o.peta.cpmk.map(c => ({ id: c.id, deskripsi: c.deskripsi, cplIds: c.cplIds.slice(), rata: true, cplBobot: {} }));
    d.subcpmk = o.peta.cpmk.map(c => ({ id: sub(c), deskripsi: c.deskripsi, cpmkId: c.id, perbaikan: "" }));
    d.asesmen = asesmen;
    d.mahasiswa = o.mhs.map(m => {
      const nilai = {};
      komp.forEach((x, i) => { const v = m.nilai[x.k]; if (v !== null && v !== undefined) nilai["A" + (i + 1)] = v; });
      return { nim: m.nim, nama: m.nama, nilai, perbaikan: "", nilaiPerbaikan: {}, tglPerbaikan: "", nilaiSoal: {} };
    });
    if (o.ambang != null) d.evaluasi.batasCapaian = Number(o.ambang);
    d.historis = { v: 1, kunci: o.kunci, ccId: o.cc.id, huruf: o.huruf || null, angkatan: H.hitungAngkatan(o.mhs), bobotDari: o.bobotDari || "", berkas: o.berkas || "", bobotBerkas: o.bobot || null, statusPeta: o.peta.status, versiPeta: o.peta.diperbarui || "", diperbarui: new Date().toISOString() };
    if (o.bkd) Object.assign(d.historis, { bkd: true, nim: o.mhs.map(m => m.nim) });
    return d;
  };
  /* Kebalikan susunPortofolio: ambil nilai komponen agar peta baru bisa diterapkan ulang. */
  H.nilaiDariPortofolio = d => {
    const nama = { "Nilai akhir": "akhir" }; H.KOMP.forEach(x => { nama[x.nama] = x.k; });
    return d.mahasiswa.map(m => {
      const nilai = {}; d.asesmen.forEach(a => { if (nama[a.nama] && m.nilai[a.id] !== undefined) nilai[nama[a.nama]] = m.nilai[a.id]; });
      return { nim: m.nim, nama: m.nama, nilai };
    });
  };
  /* MK yang tidak ada di kurikulum prodi (mis. program co-operative): nilainya tetap disimpan sebagai data, tanpa CPL. */
  H.idLuar = (kode, nama) => "luar:" + (H.normKode(kode) || H.normNama(nama));
  H.mkLuar = (kode, nama, kurId) => ({ id: H.idLuar(kode, nama), code: kode, sks: null, curriculum_id: kurId, cpl: [], rancangan: null, courses: { name: nama, code: kode } });
  H.kunci = (ccId, term, kelas) => [ccId, term, String(kelas || "A").toUpperCase()].join("|");

  /* Daftar mahasiswa; kolom semester status baru ada setelah SQL 028 dijalankan. */
  H.muatMahasiswa = async () => {
    const kol = "nim,name,program_id,cohort_year,status", ambil = k => a3Semua(() => _sb.from("students").select(k).order("nim"));
    const r = await ambil(kol + ",status_term"); if (!r.error) return r;
    return ambil(kol);
  };

  /* ---------- Muat data satu prodi ---------- */
  H.muat = async prodi => {
    const kur = await kerjaMuatKur(prodi, true);
    if (!kur) throw new Error("Prodi tidak ditemukan.");
    const curs = kur.list.filter(c => c.era === "2021_2025");
    const ctx = { prog: kur.prog, curs, ccs: [], cpl: [], rps: [], mhs: new Map(), pf: [] };
    if (curs.length) {
      const ids = curs.map(c => c.id);
      const semua = async buat => { const r = await a3Semua(buat); if (r.error) throw new Error(r.error.message); return r.data; };
      const [ccs, peta, daftarCpl] = await Promise.all([
        semua(() => _sb.from("curriculum_courses").select(`id,code,sks,semester,category,is_elective,curriculum_id,rancangan,${CC_FK}(name,code)`).in("curriculum_id", ids).order("id")),
        semua(() => _sb.from("cpl_course_map").select("id,curriculum_course_id,cpl(code,description),curriculum_courses!inner(curriculum_id)").in("curriculum_courses.curriculum_id", ids).order("id")),
        semua(() => _sb.from("cpl").select("id,code,description,program_id,curriculum_id").eq("era", "2021_2025").or(`program_id.eq.${kur.prog.id},program_id.is.null`).order("id"))
      ]);
      ctx.cpl = daftarCpl;
      const cpl = {};
      peta.forEach(p => { if (p.cpl) (cpl[p.curriculum_course_id] = cpl[p.curriculum_course_id] || []).push(p.cpl); });
      ctx.ccs = ccs.map(c => Object.assign(c, { cpl: (cpl[c.id] || []).sort((a, b) => caUrutKode(a.code, b.code)) }))
        .sort((a, b) => (a.semester || 99) - (b.semester || 99) || H.kodeMk(a).localeCompare(H.kodeMk(b)));
    }
    const [mhs, pf] = await Promise.all([
      H.muatMahasiswa(),
      a3Semua(() => _sb.from("portfolios").select("id,owner,program_id,judul,mk,status,term,cpmk:data->cpmk,subcpmk:data->subcpmk,asesmen:data->asesmen,historis:data->historis").eq("kind", "course").order("id"))
    ]);
    if (mhs.error || pf.error) throw new Error((mhs.error || pf.error).message);
    mhs.data.forEach(m => ctx.mhs.set(String(m.nim).trim(), m));
    ctx.pf = pf.data.filter(p => p.program_id === kur.prog.id && p.historis);
    ctx.rps = pf.data.filter(p => !p.historis && !H.adalahContoh(p.judul) && (p.asesmen || []).length && (p.subcpmk || []).length && (p.cpmk || []).length);
    /* Portofolio impor dimiliki Kaprodi prodi itu, supaya Kaprodi bisa menghitung ulang setelah mengubah peta. */
    const kap = await H.data(_sb.from("user_roles").select("user_id").eq("role", "kaprodi").eq("program_id", kur.prog.id).order("user_id"));
    ctx.pemilik = !H.admin() || !kap.length ? _profile.id : kap[0].user_id;
    H.prodi = prodi; H.ctx = ctx;
    if (!curs.some(c => c.id === H.kurId)) H.kurId = curs.length ? curs[0].id : null;
    return ctx;
  };
  H.mkKur = () => H.ctx.ccs.filter(c => c.curriculum_id === H.kurId);

  /* ---------- Layar ---------- */
  H.TAB = [["pantau", "Pemantauan"], ["peta", "Pemetaan asesmen"], ["impor", "Impor nilai"], ["lulusan", "CPL lulusan"], ["penawaran", "Penawaran MK"]];
  H.layar = {};
  H.tabBoleh = t => t === "penawaran" ? H.admin() : (t === "peta" || t === "impor") ? H.bolehUbah() : true;
  H.buka = async tab => {
    if (!H.boleh()) { toast("Hanya Admin STEM, Kaprodi, dan UPM"); return; }
    if (H.sibuk && H.sibuk()) { toast("Nilai masih disimpan. Tunggu sampai selesai sebelum pindah tab atau prodi."); return; }   // pindah prodi di tengah simpan membuat nilai tercatat di prodi yang salah
    if (tab) H.tab = tab;
    if (!H.tabBoleh(H.tab)) H.tab = "pantau";
    const prodi = kerjaProdi();
    if (!prodi) { await kerjaPilihProdi(); _kerjaLayar = "layarCplHistoris"; return; }
    bukaAuth(`<header class="pg-head"><div><h2>CPL historis — ${esc(prodi)}</h2><p class="pg-sub">Laporan CPL kurikulum 2021–2025 dari nilai Tugas, UTS, dan UAS yang sudah berjalan.</p></div></header>
      <div class="pg-body"><div class="krk-bar"><div class="krk-tabs">${H.TAB.filter(t => H.tabBoleh(t[0])).map(t => `<button class="krk-tab ${t[0] === H.tab ? "aktif" : ""}" onclick="CplHistoris.buka('${t[0]}')">${t[1]}</button>`).join("")}</div>
      <div class="krk-aksi" id="hsKur"></div></div><div id="hsIsi"><div class="dash-load">Memuat…</div></div></div>`);
    try { await H.muat(prodi); H.render(); } catch (e) { H.galat(e); }
  };
  H.isi = html => { const e = document.getElementById("hsIsi"); if (e) e.innerHTML = html; };
  H.galat = e => H.isi(`<div class="auth-galat" style="display:block">Gagal: ${esc(e.message || e)}</div>`);
  H.render = () => {
    const k = document.getElementById("hsKur");
    if (k) k.innerHTML = H.ctx.curs.length > 1 ? `<label>Kurikulum <select onchange="CplHistoris.kurId=this.value; CplHistoris.render()">${H.ctx.curs.map(c => `<option value="${c.id}" ${c.id === H.kurId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>` : "";
    if (!H.ctx.curs.length && H.tab !== "penawaran") { H.isi('<div class="auth-info" style="display:block">Prodi ini belum punya kurikulum 2021–2025. Tambahkan dahulu di menu Kurikulum OBE.</div>'); return; }
    const r = H.layar[H.tab]();
    if (r && r.catch) r.catch(H.galat);
  };
  H.lencana = s => `<span class="lencana ${H.STATUS[s][0]}">${H.STATUS[s][1]}</span>`;

  /* ---------- Pemasangan ke aplikasi ---------- */
  w.layarCplHistoris = () => { _navAktif = "historis"; _kerjaLayar = "layarCplHistoris"; return H.buka(); };
  const menuAsli = w.shellMenu;
  w.shellMenu = function (role) {
    const m = menuAsli.apply(this, arguments);
    if (["admin_stem", "kaprodi", "upm"].includes(role)) {
      const i = m.findIndex(x => x[3] === "laporan");
      m.splice(i < 0 ? m.length : i + 1, 0, ["target", "CPL historis", "layarCplHistoris()", "historis"]);
    }
    return m;
  };
  /* rcNorm asli hanya menyalin kolom yang dikenalnya; tanpa ini peta asesmen hilang saat Kaprodi menyunting CPMK. */
  const rcAsli = w.rcNorm;
  w.rcNorm = function (r) { const h = rcAsli.apply(this, arguments); if (r && r.petaAsesmen) h.petaAsesmen = r.petaAsesmen; return h; };
  /* Menu sudah telanjur digambar bila sesi login dipulihkan sebelum berkas ini dimuat. */
  const sb = document.querySelector(".shell > .sb"); if (sb && _profile) sb.innerHTML = shellNav(_navAktif);
})(window);
