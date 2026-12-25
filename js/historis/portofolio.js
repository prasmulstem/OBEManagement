/* CPL HISTORIS — portofolio lengkap dosen (.json ekspor aplikasi ini) di tab Impor nilai.
   Seluruh isi portofolio dipertahankan. Yang disesuaikan: kode CPL, identitas MK, dan ambang mengikuti kurikulum.
   Ditandai data.historis.lengkap, sehingga peta Tugas/UTS/UAS tidak menimpanya dan nilai SAP yang sama tidak terhitung dua kali. */
(function (H) {
  "use strict";
  H.adalahPortofolio = d => !!d && !!d.identitas && ["cpl", "cpmk", "subcpmk", "asesmen", "mahasiswa"].every(k => Array.isArray(d[k])) && d.mahasiswa.length > 0;
  const angkaSemester = s => /genap/i.test(s) ? "Genap" : /pendek|antara/i.test(s) ? "Pendek" : /ganjil/i.test(s) ? "Ganjil" : "";

  H.kelompokPortofolio = (d, berkas) => {
    const i = d.identitas, akhir = new Map(H.lapOlahAsli([{ data: JSON.parse(JSON.stringify(d)) }])[0].mhs.map(m => [m.nim, m.na]));
    return { kode: i.kode || "", nama: i.mk || "", kelas: String(i.kelas || "A").trim(), tahun: H.bacaPeriode(i.tahun).tahun, semester: angkaSemester(i.semester), petunjuk: [], berkas, bobot: null, ditolak: 0, tanpaNilai: [], portofolio: d,
      mhs: d.mahasiswa.map(m => ({ nim: String(m.nim || "").trim(), nama: m.nama, nilai: { tugas: null, uts: null, uas: null, akhir: akhir.get(String(m.nim || "").trim()) }, huruf: "" })) };
  };

  /* ---------- Ringkas menjadi Tugas, UTS, dan UAS ----------
     Nilai tiap komponen = rata-rata berbobot asesmennya, jadi nilai akhir tidak berubah. Bobot tiap Sub-CPMK ikut dijumlahkan. */
  const isiNol = v => v === undefined || v === null || v === "" || Number(v) === 0;
  H.asesmenKosong = d => d.asesmen.filter(a => angka(a.bobot) > 0 && d.mahasiswa.every(m => isiNol((m.nilai || {})[a.id])));
  H.ringkasPortofolio = asal => {
    const d = JSON.parse(JSON.stringify(asal)), jenis = a => /^(uts|uas)$/i.test(a.kelompok || "") ? a.kelompok.toLowerCase() : a.kelompok ? "tugas" : H.golongkan(a.nama);
    const komp = H.KOMP.map(x => ({ x, isi: asal.asesmen.filter(a => jenis(a) === x.k && angka(a.bobot) > 0) })).filter(o => o.isi.length);
    const jumlah = isi => isi.reduce((t, a) => t + angka(a.bobot), 0);
    d.asesmen = komp.map(({ x, isi }) => {
      const subBobot = {};
      isi.forEach(a => asal.subcpmk.forEach(s => { const b = bobotAsSub(a, s.id); if (b > 0) subBobot[s.id] = (subBobot[s.id] || 0) + b; }));
      return { id: "A_" + x.k.toUpperCase(), nama: x.nama, bobot: jumlah(isi), subIds: Object.keys(subBobot), kategori: x.kategori, rata: false, subBobot, kelompok: x.kelompok, kelompokManual: true, maks: 100, soal: [] };
    });
    const gabung = nilai => Object.fromEntries(komp.map(({ x, isi }) => ["A_" + x.k.toUpperCase(), Math.round(1e4 * isi.reduce((t, a) => t + angka(nilai[a.id]) * angka(a.bobot), 0) / jumlah(isi)) / 1e4]));
    d.mahasiswa.forEach(m => { m.nilai = gabung(m.nilai || {}); if (m.nilaiAsli && Object.keys(m.nilaiAsli).length) m.nilaiAsli = gabung(m.nilaiAsli); m.nilaiSoal = {}; m.nilaiSoalAsli = {}; });
    if (d.konversi && d.konversi.komponen) d.konversi.komponen = Object.fromEntries(d.asesmen.map(a => [a.id, true]));
    d.historiNilai = [];   // riwayat lama menunjuk asesmen yang sudah digabung; aslinya tetap ada di berkas JSON
    return d;
  };

  /* ---------- "CPL 1" di portofolio → kode CPL kurikulum, dicocokkan dari kalimatnya ---------- */
  const kata = t => new Set(H.normNama(String(t || "").replace(/<[^>]*>/g, " ")).split(" ").filter(x => x.length > 3).map(x => x.slice(0, 6)));
  const mirip = (a, b) => { const x = kata(a), y = kata(b); let n = 0; x.forEach(k => { if (y.has(k)) n++; }); return n / (Math.min(x.size, y.size) || 1); };
  H.cplKurikulum = cc => {
    const m = new Map(); H.ctx.cpl.forEach(c => { if (!c.curriculum_id || c.curriculum_id === cc.curriculum_id) m.set(c.code, c); });
    cc.cpl.forEach(c => { if (!m.has(c.code)) m.set(c.code, c); });
    return [...m.values()].sort((a, b) => caUrutKode(a.code, b.code));
  };
  H.cocokkanCpl = (d, cc) => {
    const daftar = H.cplKurikulum(cc), ada = k => daftar.some(c => c.code === k), peta = {}, ragu = [];
    d.cpl.forEach(c => {
      const tertulis = (String(c.deskripsi || "").match(/\(((?:KU|KK|S|P)\d+)\)\s*$/) || [])[1], id = H.normKode(c.id);
      if (ada(id)) { peta[c.id] = id; return; }
      if (ada(tertulis)) { peta[c.id] = tertulis; return; }
      const urut = daftar.map(k => [mirip(c.deskripsi, k.description), k.code]).sort((a, b) => b[0] - a[0]);
      peta[c.id] = urut.length && urut[0][0] >= 0.6 && (!urut[1] || urut[0][0] > urut[1][0]) ? urut[0][1] : "";
    });
    /* Kalimat yang tidak ada di kurikulum: diusulkan CPL MK yang tersisa bila hanya satu, dan diminta dicek. */
    const kosong = d.cpl.filter(c => !peta[c.id]), sisa = cc.cpl.map(c => c.code).filter(k => !Object.values(peta).includes(k));
    if (kosong.length === 1 && sisa.length === 1) { peta[kosong[0].id] = sisa[0]; ragu.push(kosong[0].id); }
    return { peta, ragu };
  };

  H.sesuaikanPortofolio = (asal, o) => {
    const d = Object.assign(dataAwal(), JSON.parse(JSON.stringify(asal))), P = o.petaCpl, daftar = H.cplKurikulum(o.cc), unik = a => [...new Set(a)], khas = o.tamu ? o.cc.cpl.map(c => c.code).filter(k => !H.cplBersama(k)) : [];
    d.cpl = unik(asal.cpl.map(c => P[c.id]).filter(Boolean).concat(khas)).map(k => ({ id: k, deskripsi: (daftar.find(c => c.code === k) || {}).description || "" })).sort((a, b) => caUrutKode(a.id, b.id));
    d.cpmk.forEach(c => {
      c.cplIds = unik((c.cplIds || []).map(k => P[k]).filter(Boolean).concat(khas));
      const b = {}; Object.entries(c.cplBobot || {}).forEach(([k, v]) => { if (P[k]) b[P[k]] = (b[P[k]] || 0) + angka(v); }); c.cplBobot = b;
      if (o.tamu) { c.cplBobot = {}; c.rata = true; }
    });
    /* Narasi evaluasi menyebut "CPL 2"; ikutkan supaya sama dengan tabelnya. */
    const nomor = {}; Object.keys(P).forEach(k => { nomor[H.normKode(k)] = P[k]; });
    Object.keys(d.evaluasi).forEach(k => { if (typeof d.evaluasi[k] === "string") d.evaluasi[k] = d.evaluasi[k].replace(/\bCPL[ -]?\d+\b/g, x => nomor[H.normKode(x)] ? "CPL " + nomor[H.normKode(x)] : x); });
    Object.assign(d.identitas, { mk: H.namaMk(o.cc), kode: H.kodeMk(o.cc), tahun: o.tahun, semester: o.semester, kelas: o.kelas });
    if (o.cc.sks != null) d.identitas.sks = String(o.cc.sks);
    if (o.ambang != null) d.evaluasi.batasCapaian = Number(o.ambang);
    const nim = new Set(o.mhs.map(m => m.nim));
    d.mahasiswa = d.mahasiswa.filter(m => nim.has(String(m.nim).trim()));
    d.historis = { v: 1, lengkap: true, kunci: o.kunci, ccId: o.cc.id, huruf: o.huruf, angkatan: H.hitungAngkatan(o.mhs), nim: [...nim], berkas: o.berkas, diperbarui: new Date().toISOString() };
    return d;
  };

  /* ---------- Pemilik ---------- */
  let akun = null;
  const namaPolos = n => H.normNama(String(n || "").split(",")[0]).split(" ").filter(x => !["dr", "ir", "prof", "drs"].includes(x)).join(" ");
  H.muatAkunDosen = async () => {
    const m = new Map();
    (await H.data(_sb.from("user_roles").select("user_id,role,profiles(full_name,email)"))).filter(r => ["dosen", "kaprodi"].includes(r.role) && r.profiles).forEach(r => m.set(r.user_id, namaPolos(r.profiles.full_name)));
    akun = m;
  };
  H.akunDosen = d => { const n = namaPolos(d.identitas.dosen), c = n ? [...(akun || new Map())].filter(x => x[1] === n) : []; return c.length === 1 ? c[0][0] : null; };

  /* ---------- Nilai SAP dan portofolio lengkap untuk mahasiswa, MK, dan semester yang sama ---------- */
  const semesterMk = (ccId, term) => H.ctx.pf.filter(p => p.historis.ccId === ccId && p.historis.kunci.split("|")[1] === term);
  H.nimPortofolio = (ccId, term, denganBkd) => new Set(semesterMk(ccId, term).filter(p => p.historis.lengkap || (denganBkd && p.historis.bkd)).flatMap(p => p.historis.nim));
  H.adaNilaiSap = (ccId, term) => semesterMk(ccId, term).some(p => !p.historis.lengkap && !p.historis.bkd);
  /* Keluarkan mahasiswa itu dari kelas SAP (dan BKD bila diminta); kelas yang menjadi kosong dihapus. Mengembalikan huruf resminya. */
  H.bacaSap = async (ccId, term, nim, denganBkd) => {
    const huruf = {}, kelas = [];
    for (const p of semesterMk(ccId, term).filter(x => !x.historis.lengkap && (denganBkd || !x.historis.bkd))) {
      const data = (await H.data(_sb.from("portfolios").select("data").eq("id", p.id).single())).data;
      const sisa = data.mahasiswa.filter(m => !nim.has(m.nim)); if (sisa.length === data.mahasiswa.length) continue;
      Object.entries(p.historis.huruf || {}).forEach(([n, h]) => { if (nim.has(n)) huruf[n] = h; });
      kelas.push({ p, data, sisa });
    }
    return { huruf, kelas };
  };
  H.lepasDariSap = async kelas => {
    for (const { p, data, sisa } of kelas) {
      if (!sisa.length) {
        if (!(await H.data(_sb.from("portfolios").delete().eq("id", p.id).select("id"))).length) throw new Error("portofolio tersimpan, tetapi kelas SAP yang sama hanya bisa dihapus Admin STEM");
        const i = H.ctx.pf.indexOf(p); if (i >= 0) H.ctx.pf.splice(i, 1); continue;
      }
      const tetap = new Set(sisa.map(m => m.nim));
      data.mahasiswa = sisa; data.historis = Object.assign({}, data.historis, { angkatan: H.hitungAngkatan(sisa), huruf: Object.fromEntries(Object.entries(data.historis.huruf || {}).filter(([n]) => tetap.has(n))) });
      if (data.historis.nim) data.historis.nim = [...tetap];
      if (!(await H.data(_sb.from("portfolios").update({ data }).eq("id", p.id).select("id"))).length) throw new Error("portofolio tersimpan, tetapi kelas SAP yang sama hanya bisa diperbarui Admin STEM");
      p.historis = data.historis;
    }
  };

  H.simpanPortofolio = async g => {
    const cc = H.ctx.ccs.find(c => c.id === g.ccId), term = `${g.tahun} ${g.semester}`, kunci = H.kunci(cc.id, term, g.kelas), kur = H.ctx.curs.find(c => c.id === cc.curriculum_id);
    const sap = await H.bacaSap(cc.id, term, new Set(g.mhs.map(m => m.nim)), true), lama = H.ctx.pf.find(p => p.historis.kunci === kunci && p.historis.lengkap);
    const data = H.sesuaikanPortofolio(g.ringkas ? H.ringkasPortofolio(g.asal.portofolio) : g.asal.portofolio, { cc, petaCpl: g.petaCpl, tamu: g.tamu, mhs: g.mhs, tahun: g.tahun, semester: g.semester, kelas: g.kelas, kunci, berkas: g.asal.berkas, ambang: kur && kur.ambang_capaian,
      huruf: Object.assign({}, lama && lama.historis.huruf, sap.huruf) });
    const baris = { judul: `${H.namaMk(cc)} — ${H.kodeMk(cc)} (${term}, ${g.kelas})`, mk: H.namaMk(cc), kode: H.kodeMk(cc), tahun: g.tahun, kelas: g.kelas, academic_year: g.tahun, semester: g.semester, term, data, status: "final" };
    const dosen = H.akunDosen(g.asal.portofolio);
    /* Semester 2026/2027 dan sesudahnya: catat juga MK berjalan dan penugasannya, lalu kaitkan portofolionya. */
    if (H.admin() && dosen && Number(g.tahun.slice(0, 4)) >= 2026) {
      const id = await H.pastikanKelas({ cc, tahun: g.tahun, semester: g.semester, term, angkatan: g.angkatan, kelas: "" }, [dosen]);
      const isi = (await H.data(_sb.from("portfolios").select("id").eq("class_id", id))).filter(p => !lama || p.id !== lama.id);
      if (!isi.length) baris.class_id = id;
    }
    if (lama) {
      if (!(await H.data(_sb.from("portfolios").update(baris).eq("id", lama.id).select("id"))).length) throw new Error("diimpor akun lain, hanya Admin STEM yang bisa memperbarui");
      lama.historis = data.historis;
    } else {
      const baru = await H.data(_sb.from("portfolios").insert(Object.assign({ owner: H.admin() ? dosen || H.ctx.pemilik : _profile.id, program_id: H.ctx.prog.id, kind: "course" }, baris)).select("id,owner,program_id,judul,mk,term").single());
      H.ctx.pf.push(Object.assign(baru, { historis: data.historis }));
    }
    await H.lepasDariSap(sap.kelas);
  };

  /* ---------- Catatan dan pilihan CPL di tabel impor ---------- */
  H.masalahPortofolio = (g, cc) => {
    const m = [], d = g.asal.portofolio, term = `${g.tahun} ${g.semester}`;
    if (!g.tamu && d.cpl.some(c => !g.petaCpl[c.id])) m.push(["x", "Pilih padanan CPL di bawah"]);
    if (g.tamu) {
      m.push(["i", `Mahasiswa ${H.prodi} di kelas gabungan. Hanya CPL S dan KU yang diambil dari portofolio, CPL P dan KK mengikuti MK di kurikulum ${H.prodi}`]);
      if (cc && !d.cpl.some(c => g.petaCpl[c.id]) && !cc.cpl.length) m.push(["x", "MK belum dipetakan ke CPL"]);
    }
    const nol = H.asesmenKosong(d); if (nol.length) m.push(["i", `${nol.map(a => a.nama.trim()).join(", ")} kosong untuk semua mahasiswa`]);
    if (g.raguCpl.length) m.push(["i", `${g.raguCpl.join(", ")} tidak ada persis di kurikulum, padanannya perlu dicek`]);
    if (g.lain && !g.tamu) m.push(["i", `${g.lain} mahasiswa prodi lain masuk ke laporan prodinya, pakai tombol Simpan semua prodi sekaligus`]);
    if (H.admin()) m.push(["i", H.akunDosen(d) ? `Masuk ke akun ${d.identitas.dosen}` : `Akun ${d.identitas.dosen || "dosen"} tidak ditemukan, disimpan di akun Kaprodi`]);
    if (cc && semesterMk(cc.id, term).some(p => !p.historis.lengkap)) m.push(["i", "Menggantikan nilai SAP atau BKD mahasiswa yang sama"]);
    return m;
  };
  H.pilihanCpl = (g, i) => {
    const cc = H.ctx.ccs.find(c => c.id === g.ccId); if (!cc) return "";
    return `<select aria-label="Cara masuk" onchange="CplHistoris.ubahGrup(${i},'ringkas',this.value==='1')"><option value="">Semua asesmen (${g.asal.portofolio.asesmen.length})</option><option value="1" ${g.ringkas ? "selected" : ""}>3 komponen: Tugas, UTS, UAS</option></select>
      <details ${!g.tamu && g.asal.portofolio.cpl.some(c => !g.petaCpl[c.id]) ? "open" : ""}><summary>CPL: ${esc(g.asal.portofolio.cpl.map(c => g.petaCpl[c.id] || (g.tamu ? "–" : "?")).join(", "))}</summary>${g.asal.portofolio.cpl.map((c, j) =>
      `<label class="hs-cpl" title="${esc(String(c.deskripsi || "").replace(/<[^>]*>/g, ""))}">${esc(c.id)} <select onchange="CplHistoris.ubahCpl(${i},${j},this.value)"><option value="">Pilih…</option>${H.cplKurikulum(cc).map(k => `<option value="${esc(k.code)}" title="${esc(k.description || "")}" ${g.petaCpl[c.id] === k.code ? "selected" : ""}>${esc(k.code)}</option>`).join("")}</select></label>`).join("")}</details>`;
  };
  H.siapkanCpl = (g, cc) => { const r = cc ? H.cocokkanCpl(g.asal.portofolio, cc) : { peta: {}, ragu: [] }; g.petaCpl = r.peta; g.raguCpl = r.ragu;
    /* Kelas gabungan: kode P dan KK prodi lain berbeda arti, jadi tidak dicocokkan otomatis. */
    if (g.tamu) { g.raguCpl = []; Object.keys(g.petaCpl).forEach(k => { if (!H.cplBersama(g.petaCpl[k])) g.petaCpl[k] = ""; }); }
  };
})(window.CplHistoris);
