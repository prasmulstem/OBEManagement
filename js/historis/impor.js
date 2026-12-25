/* CPL HISTORIS — tab Impor nilai: baca banyak Excel nilai mentah, periksa, lalu simpan sebagai portofolio. */
(function (H) {
  "use strict";
  const POLA = {
    nim: /^(nim|npm|no\.? ?induk|student (id|number)|nomor induk( mahasiswa)?)$/, nama: /^(nama|name|nama mahasiswa|nama lengkap|student name|full name)$/,
    b_tugas: /^\(%\) ?teaching/, b_uts: /^\(%\) ?mid/, b_uas: /^\(%\) ?end/,
    kodeMk: /^(subject short|kode( mk| mata kuliah| matakuliah)?|course code)$/, namaMk: /^(subject|mata kuliah|matakuliah|nama mk|nama mata kuliah|course( name)?|mk)$/,
    kelas: /^(kelas|class|section)$/, tahun: /^(tahun( akademik| ajaran)?|academic year|ta akademik)$/, semester: /^(academic session|semester|term|smt)$/,
    huruf: /^(final marks|grade( nilai)?|nilai huruf|huruf)$/,
    dosen: /^(dosen|dosen pengampu|pengampu|lecturer)$/, sumber: /^berkas asal$/,
    akhir: /^(na|score final|nilai akhir|total|final (score|grade)|nilai total|angka|nilai angka)$/
  };
  const label = v => String(v == null ? "" : v).toLowerCase().replace(/\s+/g, " ").replace(/\s*[(:]?\s*\d+([.,]\d+)?\s*%\s*\)?/g, "").trim().replace(/\.$/, "");
  const persen = v => { const m = String(v == null ? "" : v).match(/(\d+(?:[.,]\d+)?)\s*%/); return m ? H.angkaAtauNull(m[1]) : typeof v === "number" && v > 0 && v <= 1 ? v * 100 : null; };
  H.jenisKolom = teks => {
    const t = label(teks); if (!t) return null;
    for (const k of Object.keys(POLA)) if (POLA[k].test(t)) return k;
    if (/\buts\b|mid ?(term|test|exam)?\b|tengah semester/.test(t)) return "uts";
    if (/\buas\b|^end sem|final (exam|test)|akhir semester/.test(t)) return "uas";
    if (/^ta$|teaching ass|tugas|assignment|quiz|kuis|project|proyek|praktikum|presentasi|presentation|laporan|homework|\bhw\b/.test(t)) return "tugas";
    return null;
  };
  const nimSah = v => /^\d{7,13}$/.test(String(v == null ? "" : v).trim().replace(/\.0$/, ""));

  /* Tahun akademik & semester. Mengenal kode SAP (tahun 2022 + sesi 10/20/30, atau 202530)
     dan teks bebas dari nama berkas, folder, atau judul sheet. */
  const SESI = { 10: "Ganjil", 20: "Pendek", 30: "Genap" };
  const thAkademik = t => `${t}/${Number(t) + 1}`;
  H.bacaPeriode = teks => {
    const t = String(teks || "").trim(), sap = t.match(/^(20\d{2})\s*(10|20|30)$/);
    if (sap) return { tahun: thAkademik(sap[1]), semester: SESI[sap[2]] };
    const a = t.match(/(20\d{2})\s*[\/\-_ ]\s*(20)?(\d{2})(?!\d)/), out = { tahun: "", semester: "" };
    if (a && Number(a[3]) === (Number(a[1]) + 1) % 100) out.tahun = thAkademik(a[1]);
    if (/ganjil|\bodd\b/i.test(t)) out.semester = "Ganjil"; else if (/genap|\beven\b/i.test(t)) out.semester = "Genap"; else if (/pendek|short/i.test(t)) out.semester = "Pendek";
    return out;
  };

  /* Satu sheet (array 2 dimensi) → kelompok nilai per MK. */
  H.bacaSheet = (aoa, asal) => {
    let h = aoa.slice(0, 30).findIndex(r => (r || []).some(c => H.jenisKolom(c) === "nim"));
    if (h < 0) return { kelompok: [], pesan: `${asal.berkas} › ${asal.sheet}: kolom NIM tidak ditemukan` };
    const atas = aoa[h], ix0 = atas.findIndex(c => H.jenisKolom(c) === "nim");
    let awal = h + 1; while (awal < aoa.length && awal < h + 4 && !nimSah((aoa[awal] || [])[ix0])) awal++;
    const subjudul = aoa.slice(h + 1, awal), lebar = Math.max(...aoa.slice(h, awal + 1).map(r => (r || []).length));
    const kolom = {}, bobotKol = {}; let induk = "";
    for (let i = 0; i < lebar; i++) {
      if (String(atas[i] == null ? "" : atas[i]).trim()) induk = atas[i];
      const bawah = subjudul.map(r => (r || [])[i]).filter(x => x != null && String(x).trim() !== "");
      const jenis = H.jenisKolom(atas[i]) || bawah.map(H.jenisKolom).find(Boolean) || (bawah.length ? H.jenisKolom(induk) : null);
      if (!jenis) continue;
      (kolom[jenis] = kolom[jenis] || []).push(i);
      const b = [atas[i], ...bawah].map(persen).find(x => x != null); if (b != null) bobotKol[i] = b;
    }
    if (!["tugas", "uts", "uas", "akhir"].some(k => kolom[k])) return { kelompok: [], pesan: `${asal.berkas} › ${asal.sheet}: kolom Tugas, UTS, UAS, atau nilai akhir tidak ditemukan` };
    const kepala = aoa.slice(0, h).map(r => (r || []).filter(x => x != null && x !== "").join(" ")).join(" \n ");
    const meta = p => { const m = kepala.match(p); return m ? m[1].trim() : ""; };
    const metaMk = meta(/(?:mata ?kuliah|course)\s*:?\s*([^\n:]+?)(?=\s{2,}|\n|kode|kelas|sks|$)/i), metaKode = meta(/kode[^:\n]*:?\s*([A-Z]{2,5}\d[\w]*)/i), metaKelas = meta(/kelas\s*:?\s*([A-Z0-9]{1,6})\b/i);
    const jalur = [asal.jalur, asal.berkas, asal.sheet, kepala].join(" \n "), periode = H.bacaPeriode(jalur);
    const bobot = {}; ["tugas", "uts", "uas"].forEach(k => { const b = (kolom[k] || []).map(i => bobotKol[i]).filter(x => x != null); if (b.length) bobot[k] = b.reduce((x, y) => x + y, 0); });
    const jb = Object.values(bobot).reduce((x, y) => x + y, 0);
    const kel = new Map(), sel = (r, k) => kolom[k] ? r[kolom[k][0]] : "";
    let ditolak = 0;
    const adaBobotBaris = kolom.b_tugas && kolom.b_uts && kolom.b_uas;
    aoa.slice(awal).forEach(r => {
      r = r || []; const nim = String(sel(r, "nim") == null ? "" : sel(r, "nim")).trim().replace(/\.0$/, ""); if (!nimSah(nim)) return;
      const nilai = {};
      ["tugas", "uts", "uas", "akhir"].forEach(k => {
        let jml = 0, w = 0;
        (kolom[k] || []).forEach(i => { const v = H.angkaAtauNull(r[i]); if (v === null) return; if (v < 0 || v > 100) { ditolak++; return; } const b = bobotKol[i] || 1; jml += v * b; w += b; });
        nilai[k] = w ? jml / w : null;
      });
      const huruf = String(sel(r, "huruf") || "").trim().toUpperCase();
      const kode = String(sel(r, "kodeMk") || metaKode).trim(), nama = String(sel(r, "namaMk") || metaMk).trim(), kelas = String(sel(r, "kelas") || metaKelas || "A").trim();
      const pr = H.bacaPeriode([sel(r, "tahun"), sel(r, "semester")].join(" ")), tahun = pr.tahun || periode.tahun, semester = pr.semester || periode.semester;
      let bobotBaris = null;
      if (adaBobotBaris) {
        const b = { tugas: H.angkaAtauNull(sel(r, "b_tugas")) || 0, uts: H.angkaAtauNull(sel(r, "b_uts")) || 0, uas: H.angkaAtauNull(sel(r, "b_uas")) || 0 };
        if (Math.abs(b.tugas + b.uts + b.uas - 100) < 0.6) bobotBaris = b;
      }
      const id = [H.normKode(kode), H.normNama(nama), kelas, tahun, semester].join("|");
      if (!kel.has(id)) kel.set(id, { kode, nama, kelas, tahun, semester, petunjuk: [asal.sheet, asal.berkas.replace(/\.\w+$/, "")], berkas: `${asal.berkas} › ${asal.sheet}`,
        bobot: Math.abs(jb - 100) < 0.6 ? bobot : null, mhs: [], ditolak: 0, tanpaNilai: [], dosen: String(sel(r, "dosen") || "").trim(), bkd: !!kolom.sumber });
      const g = kel.get(id), m = { nim, nama: String(sel(r, "nama") || "").trim(), nilai, huruf };
      if (bobotBaris && !g.bobot) g.bobot = bobotBaris;
      /* Belum dinilai: tidak ada satu pun komponen berisi, padahal huruf resminya bukan E. Nol palsu ini tidak boleh ikut dihitung. */
      if (!["tugas", "uts", "uas", "akhir"].some(k => nilai[k] > 0) && huruf !== "E" || /^[-–]$/.test(huruf)) { g.tanpaNilai.push(m); return; }
      /* SAP menghitung komponen kosong sebagai 0. Ikuti itu bila bobot barisnya ada, agar nilai akhir sama dengan nilai resmi. */
      if (bobotBaris) ["tugas", "uts", "uas"].forEach(k => { if (nilai[k] === null && bobotBaris[k] > 0) nilai[k] = 0; });
      if (nilai.akhir === 0 && adaBobotBaris && !bobotBaris) nilai.akhir = null;
      g.mhs.push(m);
    });
    const kelompok = [...kel.values()]; if (kelompok[0]) kelompok[0].ditolak = ditolak;
    kelompok.forEach(k => { if (k.bobot) k.bobotDari = "berkas"; else if ((k.bobot = H.taksirBobot(k.mhs))) k.bobotDari = "dihitung balik dari nilai akhir"; });
    return { kelompok, pesan: kelompok.length ? "" : `${asal.berkas} › ${asal.sheet}: tidak ada baris NIM yang sah` };
  };

  /* Bila berkas memuat nilai akhir, bobot Tugas/UTS/UAS dihitung balik (kuadrat terkecil).
     Dipakai hanya bila cocok dengan semua baris (galat maks 1 poin). */
  H.taksirBobot = mhs => {
    const semua = ["tugas", "uts", "uas"], d = mhs.filter(m => m.nilai.akhir !== null && semua.every(k => m.nilai[k] !== null));
    const K = semua.filter(k => d.some(m => m.nilai[k] > 0)), n = K.length; if (d.length < 5 || !n) return null;
    const M = K.map(a => K.map(b => d.reduce((t, m) => t + m.nilai[a] * m.nilai[b], 0)).concat(d.reduce((t, m) => t + m.nilai[a] * m.nilai.akhir, 0)));
    for (let i = 0; i < n; i++) {
      let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
      if (Math.abs(M[p][i]) < 1e-6) return null; [M[i], M[p]] = [M[p], M[i]];
      for (let r = 0; r < n; r++) if (r !== i) { const q = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= q * M[i][c]; }
    }
    const x = K.map((_, i) => M[i][n] / M[i][i]);
    if (x.some(v => v < -0.005 || !Number.isFinite(v)) || Math.abs(x.reduce((a, b) => a + b, 0) - 1) > 0.02) return null;
    if (d.some(m => Math.abs(K.reduce((t, k, i) => t + x[i] * m.nilai[k], 0) - m.nilai.akhir) > 1)) return null;
    const out = { tugas: 0, uts: 0, uas: 0 }; K.forEach((k, i) => { out[k] = Math.round(x[i] * 100); });
    return out;
  };
  /* Kelas tanpa bobot memakai bobot MK berkode sama dari semester lain di berkas yang sama. */
  H.lengkapiBobot = daftar => {
    const acuan = new Map(); daftar.forEach(k => { if (k.bobot && k.bobotDari === "berkas") acuan.set(H.normKode(k.kode), k); });
    daftar.forEach(k => { const a = !k.bobot && k.kode && acuan.get(H.normKode(k.kode)); if (a) { k.bobot = a.bobot; k.bobotDari = `bobot ${a.tahun} ${a.semester}`; } });
  };

  /* Pasangkan kelompok ke MK kurikulum. Mahasiswa prodi lain atau NIM asing dipisahkan, tidak dibuang diam-diam. */
  /* Nama sama didahulukan dari kode, karena sebagian kode berpindah MK antar-tahun (mis. REEU4125). */
  H.cariMk = (mk, kel) => {
    const kode = H.normKode(kel.kode), samaKode = mk.filter(c => kode && H.normKode(H.kodeMk(c)) === kode);
    if (kel.nama) {
      const n = H.normNamaMk(kel.nama), samaNama = mk.filter(c => { const m = H.normNamaMk(H.namaMk(c)); return m === n || (kel.nama.length >= 38 && m.startsWith(n)); });
      if (samaNama.length) return samaNama.find(c => samaKode.includes(c)) || samaNama[0];
      const kata = t => H.normNamaMk(t).split(" ").filter(x => x.length > 3).map(x => x.slice(0, 5)), kn = kata(kel.nama);
      return samaKode.find(c => kata(H.namaMk(c)).some(x => kn.includes(x))) || null;
    }
    if (samaKode.length) return samaKode[0];
    const teks = kel.petunjuk.map(H.normNama);
    return mk.filter(c => { const n = H.normNama(H.namaMk(c)); return n.length > 5 && teks.some(t => (" " + t + " ").includes(" " + n + " ")); })
      .sort((a, b) => H.namaMk(b).length - H.namaMk(a).length)[0] || null;
  };
  H.pasangkan = kel => {
    const ctx = H.ctx, milik = [], asing = [], lain = [];
    const lama = nim => /^\d{11}$/.test(nim) && Number(nim.slice(4, 6)) < 21;   // digit 5–6 NIM = angkatan
    kel.mhs.forEach(m => { const s = ctx.mhs.get(m.nim); if (!s) asing.push(m); else if (s.program_id !== ctx.prog.id) lain.push(m); else milik.push(Object.assign({ angkatan: s.cohort_year }, m, { nama: s.name || m.nama })); });
    const perKur = new Map();
    milik.forEach(m => { const c = ctx.curs.find(k => k.start_year <= m.angkatan && (!k.end_year || m.angkatan <= k.end_year)); const id = c ? c.id : ""; if (!perKur.has(id)) perKur.set(id, []); perKur.get(id).push(m); });
    if (!perKur.size) perKur.set("", []);
    return [...perKur].map(([kurId, mhs]) => {
      const cc = H.cariMk(ctx.ccs.filter(c => c.curriculum_id === kurId), kel);
      const hitung = {}; mhs.forEach(m => { hitung[m.angkatan] = (hitung[m.angkatan] || 0) + 1; });
      const ang = Number(Object.keys(hitung).sort((a, b) => hitung[b] - hitung[a])[0]) || null;
      const g = { asal: kel, kurId, ccId: cc ? cc.id : "", mhs, asing: asing.filter(m => !lama(m.nim)).length, lama: asing.filter(m => lama(m.nim)).length, lain: lain.length, angkatan: ang, kelas: kel.kelas, tahun: kel.tahun, semester: kel.semester, perkiraan: false, pilih: true };
      g.tanpaNilai = kel.tanpaNilai.filter(m => { const x = ctx.mhs.get(m.nim); return x && x.program_id === ctx.prog.id; }).length;
      g.belumLengkap = ["uts", "uas", "tugas"].filter(k => mhs.length > 2 && mhs.some(m => m.nilai[k] !== null) && mhs.every(m => !m.nilai[k]) && (!kel.bobot || kel.bobot[k] > 0 || kel.bobotDari !== "berkas"));
      if (g.belumLengkap.length) g.pilih = false;
      if (kel.portofolio) { g.tamu = milik.length < lain.length; H.siapkanCpl(g, cc); g.ringkas = H.asesmenKosong(kel.portofolio).length > 0; }   // ada asesmen yang belum diisi: masuk per komponen
      if (cc) lengkapiPeriode(g, cc);
      return g;
    });
  };
  const lengkapiPeriode = (g, cc) => {
    if (cc.semester && g.angkatan) {
      if (!g.tahun) { const t = g.angkatan + Math.floor((cc.semester - 1) / 2); g.tahun = `${t}/${t + 1}`; g.perkiraan = true; }
      if (!g.semester) { g.semester = cc.semester % 2 ? "Ganjil" : "Genap"; g.perkiraan = true; }
    }
  };
  H.masalah = g => {
    const m = [], cc = H.ctx.ccs.find(c => c.id === g.ccId), kosong = g.mhs.filter(x => ["tugas", "uts", "uas"].some(k => g.asal.mhs.some(y => y.nilai[k] !== null) && x.nilai[k] === null)).length;
    if (!g.mhs.length) m.push(["x", "Tidak ada NIM yang terdaftar di prodi ini"]);
    else if (!g.kurId) m.push(["x", "Angkatan mahasiswa di luar kurikulum 2021–2025"]);
    else if (!cc && g.asal.nama && !g.asal.portofolio) m.push(["i", `Tidak ada di kurikulum: ${g.asal.kode} ${g.asal.nama}. Pilih padanannya, atau biarkan: nilainya disimpan sebagai data tanpa CPL`]);
    else if (!cc) m.push(["x", `Tidak ada di kurikulum: ${[g.asal.kode, g.asal.nama].filter(Boolean).join(" ") || "MK tanpa nama"}. Pilih padanannya atau biarkan`]);
    else if (!cc.cpl.length && !g.asal.portofolio) m.push(["i", "MK belum dipetakan ke CPL. Nilainya disimpan dulu, CPL dihitung setelah pemetaannya ada"]);
    if (!g.tahun || !g.semester) m.push(["x", "Isi tahun akademik dan semester"]);
    if (new Set(g.mhs.map(x => x.nim)).size < g.mhs.length) m.push(["x", "Ada NIM ganda dalam kelas ini"]);
    if (g.perkiraan) m.push(["i", "Semester diperkirakan dari angkatan"]);
    if (g.asing) m.push(["i", `${g.asing} NIM belum ada di menu Mahasiswa, dilewati`]);
    if (g.lama) m.push(["i", `${g.lama} mahasiswa angkatan sebelum 2021, dilewati`]);
    if (g.tanpaNilai) m.push(["i", `${g.tanpaNilai} mahasiswa belum punya nilai komponen, dilewati`]);
    if (g.belumLengkap.length) m.push(["i", `Nilai ${g.belumLengkap.map(k => ({ tugas: "Tugas", uts: "UTS", uas: "UAS" })[k]).join(" dan ")} semua 0, kemungkinan belum diisi`]);
    if (g.asal.portofolio) { if (cc) m.push(...H.masalahPortofolio(g, cc)); return m; }
    const sudah = cc ? H.nimDidahulukan(g) : new Set(), dobel = g.mhs.filter(x => sudah.has(x.nim)).length;
    if (dobel) m.push(["i", g.asal.bkd ? `${dobel} mahasiswa sudah punya portofolio lengkap dari dosen, nilai BKD-nya dilewati` : `${dobel} mahasiswa sudah punya nilai dari portofolio dosen atau BKD, nilai SAP-nya dilewati`]);
    if (g.asal.bkd && cc && H.adaNilaiSap(cc.id, `${g.tahun} ${g.semester}`)) m.push(["i", "Menggantikan nilai SAP mahasiswa yang sama"]);
    if (!g.asal.bobot) m.push(["i", "Berkas tidak memuat bobot, memakai bobot di peta asesmen"]);
    else if (g.asal.bobotDari !== "berkas") m.push(["i", `Bobot: ${g.asal.bobotDari}`]);
    if (cc && g.asal.nama && H.normNamaMk(g.asal.nama) !== H.normNamaMk(H.namaMk(cc))) m.push(["i", `Nama di berkas: ${g.asal.nama}`]);
    if (kosong) m.push(["i", `${kosong} mahasiswa punya komponen kosong`]);
    if (g.asal.ditolak) m.push(["i", `${g.asal.ditolak} nilai di luar 0–100 diabaikan`]);
    const semua = g.mhs.flatMap(x => Object.values(x.nilai)).filter(v => v !== null);
    if (semua.length && Math.max(...semua) <= 10) m.push(["i", "Semua nilai ≤ 10, cek skalanya"]);
    return m;
  };

  /* ---------- Layar ---------- */
  let wz = { grup: [], pesan: [], mentah: [], sibuk: false };
  H.sibuk = () => wz.sibuk;
  const susunGrup = () => {
    const semua = wz.mentah.flatMap(H.pasangkan);
    wz.grup = semua.filter(g => g.mhs.length); wz.lewat = semua.length - wz.grup.length;
    const macet = g => !g.ccId || H.masalah(g).some(m => m[0] === "x") || !g.pilih;   // yang perlu diperiksa tampil paling atas
    wz.grup = [...wz.grup.filter(macet), ...wz.grup.filter(g => !macet(g))];
  };
  H.layar.impor = () => {
    if (wz.prodi !== H.prodi) { wz.prodi = H.prodi; susunGrup(); }   // berkas yang sudah dibaca dipakai lagi saat ganti prodi
    const siap = wz.grup.filter(g => g.pilih && !H.masalah(g).some(m => m[0] === "x"));
    const komp = g => ["tugas", "uts", "uas", "akhir"].filter(k => g.asal.mhs.some(m => m.nilai[k] !== null)).map(k => ({ tugas: "Tugas", uts: "UTS", uas: "UAS", akhir: "Nilai akhir" })[k]).join(", ");
    const baris = wz.grup.map((g, i) => {
      const m = H.masalah(g), ada = H.ctx.pf.some(p => p.historis.kunci === H.kunciGrup(g)), b = g.asal.bobot;
      return `<tr><td><input type="checkbox" aria-label="Impor baris ini" ${g.pilih ? "checked" : ""} onchange="CplHistoris.ubahGrup(${i},'pilih',this.checked)"></td>
        <td class="sel-sub">${esc(g.asal.berkas)}</td>
        <td><select aria-label="Mata kuliah" onchange="CplHistoris.ubahGrup(${i},'ccId',this.value)"><option value="">Pilih MK…</option>${H.ctx.ccs.filter(c => c.curriculum_id === g.kurId).map(c => `<option value="${c.id}" ${c.id === g.ccId ? "selected" : ""}>${esc(H.kodeMk(c))} ${esc(H.namaMk(c))}</option>`).join("")}</select></td>
        <td><input class="hs-th" aria-label="Tahun akademik" placeholder="2021/2022" value="${esc(g.tahun)}" onchange="CplHistoris.ubahGrup(${i},'tahun',this.value)">
          <select aria-label="Semester" onchange="CplHistoris.ubahGrup(${i},'semester',this.value)"><option value="">Semester</option>${["Ganjil", "Genap", "Pendek"].map(s => `<option ${s === g.semester ? "selected" : ""}>${s}</option>`).join("")}</select></td>
        <td><input class="hs-kl" aria-label="Kelas" value="${esc(g.kelas)}" onchange="CplHistoris.ubahGrup(${i},'kelas',this.value)"></td>
        <td>${g.mhs.length} mhs<div class="sel-sub">${g.asal.portofolio ? (g.ringkas ? "Portofolio, 3 komponen" : `Portofolio lengkap, ${g.asal.portofolio.asesmen.length} asesmen`) : esc(komp(g))}${b ? `<br>Bobot ${b.tugas || 0}/${b.uts || 0}/${b.uas || 0}` : ""}</div></td>
        <td>${m.map(x => `<div class="hs-${x[0]}">${esc(x[1])}</div>`).join("")}${ada ? '<div class="hs-i">Sudah pernah diimpor, akan diperbarui</div>' : ""}${m.length || ada ? "" : "Siap"}${g.asal.portofolio ? H.pilihanCpl(g, i) : ""}</td></tr>`;
    }).join("");
    H.isi(`<div class="kartu"><h4 class="sec-judul">1. Pilih berkas nilai</h4>
        <p class="lap-ket">Pilih folder nilai dari SharePoint sekaligus. Ekspor SAP "Nilai dan bobot" langsung dikenali. Portofolio dosen (.json) masuk utuh dengan semua asesmennya. Untuk mahasiswa, MK, dan semester yang sama, yang dipakai adalah portofolio dosen, lalu laporan BKD, lalu SAP. Berkas lain cukup punya kolom NIM serta Tugas, UTS, dan UAS (atau nilai akhir).</p>
        <div class="a2-filter"><label class="tbl tbl-utama krk-impor">Pilih folder<input type="file" webkitdirectory multiple hidden onchange="CplHistoris.pilihBerkas(this)"></label>
          <label class="tbl tbl-garis krk-impor">Pilih berkas Excel atau JSON<input type="file" accept=".xlsx,.xls,.csv,.json" multiple hidden onchange="CplHistoris.pilihBerkas(this)"></label>
          <button class="tbl tbl-garis" onclick="CplHistoris.templat()">Unduh templat</button><span id="hsProgres"></span></div></div>
      ${wz.pesan.length ? `<div class="auth-info" style="display:block"><b>${wz.judulPesan || `${wz.pesan.length} catatan`}</b><br>${wz.pesan.slice(0, 15).map(esc).join("<br>")}${wz.pesan.length > 15 ? "<br>…" : ""}</div>` : ""}
      ${wz.lewat ? `<p class="lap-ket">${wz.lewat} kelas tanpa mahasiswa ${esc(H.prodi)} angkatan 2021 ke atas tidak ditampilkan.</p>` : ""}
      ${wz.grup.length ? `<h4 class="sec-judul">2. Periksa lalu simpan</h4>
        <div class="lap-scroll"><table class="auth-tabel a2-tabel hs-impor"><thead><tr><th></th><th>Asal</th><th>Mata kuliah</th><th>Tahun & semester</th><th>Kelas</th><th>Nilai</th><th>Catatan</th></tr></thead><tbody>${baris}</tbody></table></div>
        <div class="b2-aksi"><button class="tbl tbl-utama" id="hsSimpan" onclick="CplHistoris.simpanImpor()" ${siap.length ? "" : "disabled"}>Simpan ${siap.length} kelas ${esc(H.prodi)}</button>
          ${H.admin() ? '<button class="tbl tbl-garis" onclick="CplHistoris.simpanSemuaProdi()">Simpan semua prodi sekaligus</button>' : ""}</div>` : ""}`);
  };
  H.ubahGrup = (i, k, v) => { const g = wz.grup[i]; g[k] = typeof v === "string" ? v.trim() : v; if (k === "ccId") { const cc = H.ctx.ccs.find(c => c.id === v); if (g.asal.portofolio) H.siapkanCpl(g, cc); if (cc) lengkapiPeriode(g, cc); } if (k === "tahun" || k === "semester") g.perkiraan = false; H.render(); };
  H.ubahCpl = (i, j, kode) => { const g = wz.grup[i], id = g.asal.portofolio.cpl[j].id; g.petaCpl[id] = kode; g.raguCpl = g.raguCpl.filter(x => x !== id); H.render(); };
  H.pilihBerkas = async input => {
    const peta = [...input.files].find(f => /^peta-rps.*\.json$/i.test(f.name));
    if (peta) { try { H.pasangPetaRps(JSON.parse(await peta.text())); } catch (e) { toast("peta-rps.json tidak terbaca: " + e.message); } }
    const json = [...input.files].filter(f => /\.json$/i.test(f.name) && f !== peta);
    const berkas = [...input.files].filter(f => /\.(xlsx?|csv)$/i.test(f.name) && !f.name.startsWith("~$")); input.value = "";
    if (!berkas.length && !json.length) { toast("Tidak ada berkas Excel atau portofolio di pilihan ini"); return; }
    wz.mentah = []; wz.pesan = []; wz.judulPesan = "";
    for (const f of json) {
      try { const d = JSON.parse(await f.text()); if (H.adalahPortofolio(d)) wz.mentah.push(H.kelompokPortofolio(d, f.name)); else wz.pesan.push(`${f.name}: bukan portofolio dari aplikasi ini`); }
      catch (e) { wz.pesan.push(`${f.name}: tidak terbaca (${e.message})`); }
    }
    if (wz.mentah.length) { try { await H.muatAkunDosen(); } catch (e) { wz.pesan.push("Daftar akun dosen tidak terbaca: " + e.message); } }
    for (let i = 0; i < berkas.length; i++) {
      const p = document.getElementById("hsProgres"); if (p) p.textContent = `Membaca ${i + 1} dari ${berkas.length}…`;
      try {
        const wb = XLSX.read(await berkas[i].arrayBuffer(), { type: "array" });
        wb.SheetNames.forEach(sheet => {
          const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, raw: true, defval: null }); if (!aoa.length) return;
          const r = H.bacaSheet(aoa, { berkas: berkas[i].name, jalur: berkas[i].webkitRelativePath || "", sheet });
          if (r.pesan) wz.pesan.push(r.pesan); wz.mentah.push(...r.kelompok);
        });
      } catch (e) { wz.pesan.push(`${berkas[i].name}: tidak terbaca (${e.message})`); }
    }
    H.lengkapiBobot(wz.mentah); susunGrup();
    if (!wz.grup.length) toast("Tidak ada nilai mahasiswa prodi ini di berkas");
    H.render();
  };
  H.templat = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Kode MK", "Mata Kuliah", "Kelas", "Tahun Akademik", "Semester", "NIM", "Nama", "Tugas", "UTS", "UAS"]]), "Nilai");
    XLSX.writeFile(wb, "Templat_Nilai_Historis.xlsx");
  };
  /* Urutan sumber nilai: portofolio lengkap dosen, lalu laporan BKD, lalu SAP. Kelas BKD punya kunci sendiri supaya tidak menimpa kelas SAP bernama sama. */
  H.idMk = g => g.ccId || H.idLuar(g.asal.kode, g.asal.nama);
  H.kunciGrup = g => H.kunci(H.idMk(g), `${g.tahun} ${g.semester}`, g.kelas) + (g.asal.bkd ? "|BKD" : "");
  H.nimDidahulukan = g => H.nimPortofolio(H.idMk(g), `${g.tahun} ${g.semester}`, !g.asal.bkd);
  H.simpanSatu = async g => {
    if (g.asal.portofolio) return H.simpanPortofolio(g);
    const sudah = H.nimDidahulukan(g);
    if (sudah.size) {
      const sisa = g.mhs.filter(m => !sudah.has(m.nim)); if (!sisa.length) return;
      /* Komponen yang ada di kelas ini tetap dihitung walau semua mahasiswa yang tersisa kosong nilainya (kosong = 0). */
      H.KOMP.filter(x => g.mhs.some(m => m.nilai[x.k] !== null)).forEach(x => sisa.forEach(m => { if (m.nilai[x.k] === null) m.nilai[x.k] = 0; }));
      g.mhs = sisa;
    }
    const cc = H.ctx.ccs.find(c => c.id === g.ccId) || H.mkLuar(g.asal.kode, g.asal.nama, g.kurId), term = `${g.tahun} ${g.semester}`, kunci = H.kunciGrup(g), kur = H.ctx.curs.find(c => c.id === cc.curriculum_id);
    if (cc.cpl.length && H.statusPeta(cc) === "belum") await H.simpanPeta(cc, H.petaUntuk(cc));
    const nim = new Set(g.mhs.map(m => m.nim)), sap = g.asal.bkd ? await H.bacaSap(cc.id, term, nim) : { huruf: {}, kelas: [] };
    if (g.ccId) sap.kelas.push(...(await H.bacaSap(H.idLuar(g.asal.kode, g.asal.nama), term, nim, true)).kelas);   // dulu tersimpan tanpa kaitan kurikulum
    const data = H.susunPortofolio({ cc, prog: H.ctx.prog, peta: H.statusPeta(cc) === "belum" ? H.PETA_KOSONG : cc.rancangan.petaAsesmen, mhs: g.mhs, bkd: g.asal.bkd, dosen: g.asal.dosen, tahun: g.tahun, semester: g.semester, kelas: g.kelas, kunci, berkas: g.asal.berkas, bobot: g.asal.bobot, bobotDari: g.asal.bobotDari, huruf: Object.assign(sap.huruf, Object.fromEntries(g.mhs.filter(m => m.huruf).map(m => [m.nim, m.huruf]))), ambang: kur && kur.ambang_capaian });
    const baris = { judul: `${H.namaMk(cc)} — ${H.kodeMk(cc)} (${term}, kelas ${g.kelas})`, mk: H.namaMk(cc), kode: H.kodeMk(cc), tahun: g.tahun, kelas: g.kelas, academic_year: g.tahun, semester: g.semester, term, data, status: "final" };
    const lama = H.ctx.pf.find(p => p.historis.kunci === kunci && !p.historis.lengkap);
    if (lama) { const r = await H.data(_sb.from("portfolios").update(baris).eq("id", lama.id).select("id")); if (!r.length) throw new Error("diimpor akun lain, hanya Admin STEM yang bisa memperbarui"); lama.historis = data.historis; return H.lepasDariSap(sap.kelas); }
    const baru = await H.data(_sb.from("portfolios").insert(Object.assign({ owner: H.ctx.pemilik, program_id: H.ctx.prog.id, kind: "course" }, baris)).select("id,owner,program_id,judul,mk,term").single());
    H.ctx.pf.push(Object.assign(baru, { historis: data.historis }));
    await H.lepasDariSap(sap.kelas);
  };
  const siapSimpan = () => wz.grup.filter(g => g.pilih && !H.masalah(g).some(m => m[0] === "x"));
  const simpanDaftar = async (daftar, kabar) => {
    const urutan = g => g.asal.portofolio ? 0 : g.asal.bkd ? 1 : 2, kunci = daftar.map(H.kunciGrup), gagal = []; let ok = 0;
    /* Dua kode berbeda bisa menuju satu MK di semester yang sama; bedakan kelasnya agar tidak saling menimpa. */
    daftar.forEach((g, i) => { let n = 0; while (kunci.indexOf(kunci[i]) !== i) { g.kelas = String.fromCharCode(66 + n++); kunci[i] = H.kunciGrup(g); } });
    for (const g of [...daftar].sort((a, b) => urutan(a) - urutan(b))) {
      kabar(ok + gagal.length + 1, daftar.length);
      try { await H.simpanSatu(g); ok++; g.selesai = true; } catch (e) { gagal.push(`${g.asal.kode} ${g.asal.nama} ${g.tahun} ${g.semester}: ${e.message}`); }
    }
    return { ok, gagal };
  };
  H.simpanImpor = async () => {
    if (wz.sibuk) return; wz.sibuk = true;
    const b = document.getElementById("hsSimpan"); if (b) b.disabled = true;
    const r = await simpanDaftar(siapSimpan(), (i, n) => { if (b) b.textContent = `Menyimpan ${i} dari ${n}…`; });
    wz.sibuk = false; wz.grup = wz.grup.filter(g => !g.selesai); wz.pesan = r.gagal;
    toast(`${r.ok} kelas tersimpan${r.gagal.length ? `, ${r.gagal.length} gagal` : ""}`); H.render();
  };
  /* Admin: simpan baris yang sudah siap untuk keenam prodi dalam satu kali jalan. */
  H.simpanSemuaProdi = async () => {
    if (wz.sibuk || !confirm("Simpan semua kelas yang siap untuk semua prodi? Baris yang bermasalah dilewati dan tetap bisa diperiksa per prodi.")) return;
    wz.sibuk = true; const asal = H.prodi, hasil = [], b = document.getElementById("hsSimpan"); if (b) b.disabled = true;
    try {
      for (const p of await H.data(_sb.from("programs").select("code").order("code"))) {
        await H.muat(p.code); susunGrup();
        const siap = siapSimpan(), r = await simpanDaftar(siap, (i, n) => { if (b) b.textContent = `${p.code}: ${i} dari ${n}…`; });
        const luar = siap.filter(g => g.selesai && !g.ccId && !g.asal.portofolio).length;
        hasil.push(`${p.code}: ${r.ok} kelas tersimpan${luar ? ` (${luar} di antaranya MK yang tidak ada di kurikulum, disimpan tanpa CPL)` : ""}, ${wz.grup.length - r.ok} perlu diperiksa`, ...r.gagal);
      }
    } catch (e) { hasil.push("Berhenti: " + e.message); }
    wz.sibuk = false; await H.muat(asal); susunGrup(); wz.pesan = hasil; wz.judulPesan = "Hasil simpan semua prodi"; H.render();
  };
})(window.CplHistoris);
