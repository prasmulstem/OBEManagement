/* CPL HISTORIS — tab Penawaran MK (Course Offering): Excel semester → kurikulum 2026, MK berjalan, dan penugasan dosen. Khusus Admin. */
(function (H) {
  "use strict";
  const KUNCI_DOSEN = "obe.inisialDosen";
  /* Kode REE semester 1 Kurikulum 2026 yang sudah berganti (lama → baru). Excel penawaran masih memuat kode lama. */
  const KODE_BARU = { REEV1W01: "REE1W01", REEV1W02: "REE1L01", REEV1W03: "REE1W02", REEV1W04: "REE1L02", REEV1W05: "REE1W03" };
  const kodeBaru = kode => KODE_BARU[H.normKode(kode)] || kode;
  let pn = null, dosen = [];   // pn = {berkas, baris:[…]}; dosen = [{id,nama}]
  const bacaKelas = t => String(t || "").split(/[,;]/).map(x => x.trim().match(/^([A-Z]{2,3})(\d{2})([A-Z]?)$/i)).filter(Boolean).map(m => ({ prodi: m[1].toUpperCase(), angkatan: 2000 + Number(m[2]), huruf: m[3].toUpperCase() }));

  /* Tiap sheet berisi satu blok per prodi, dipisah baris jumlah SKS. Baris prodi X diambil dari blok X saja;
     sebutan X di blok lain hanyalah kelas gabungan yang sama. */
  H.bacaPenawaran = (sheets, prodiSah) => {
    const out = [];
    sheets.forEach(({ nama, aoa }) => {
      const m = nama.match(/(20\d{2})\D*([12])/); if (!m) return;
      const tahun = `${m[1]}/${Number(m[1]) + 1}`, semester = m[2] === "1" ? "Ganjil" : "Genap", ang = Number(m[1]);
      const h = aoa.findIndex(r => (r || []).some(c => H.normKode(c) === "KODEMK")); if (h < 0) return;
      const kol = {}; aoa[h].forEach((c, i) => { const k = H.normKode(c); if (k) kol[k] = i; });
      const blok = [[]];
      aoa.slice(h + 1).forEach(r => { r = r || []; if (String(r[kol.KODEMK] || "").trim()) blok[blok.length - 1].push(r); else if (blok[blok.length - 1].length) blok.push([]); });
      blok.filter(b => b.length).forEach(b => {
        const hit = {}; b.forEach(r => new Set(bacaKelas(r[kol.KELAS]).map(k => k.prodi)).forEach(p => { hit[p] = (hit[p] || 0) + 1; }));
        const prodi = Object.keys(hit).filter(p => prodiSah.includes(p)).sort((x, y) => hit[y] - hit[x])[0]; if (!prodi) return;
        const ada = new Map();
        b.forEach(r => {
          const tertulis = String(r[kol.KODEMK]).trim(), kode = kodeBaru(tertulis), namaMk = String(r[kol.NAMAMK] || "").trim(), kelas = bacaKelas(r[kol.KELAS]).filter(k => k.prodi === prodi);
          const inisial = String(r[kol.DOSEN] || "").split(/[,;]/).map(x => x.trim().toUpperCase()).filter(Boolean);
          if (ada.has(kode)) { ada.get(kode).catatan.push("Tertulis dua kali di berkas, dimasukkan sekali"); return; }
          (kelas.length ? kelas : [{ prodi, angkatan: null, huruf: "" }]).forEach(k => {
            const x = { prodi, kode, nama: namaMk, sks: H.angkaAtauNull(r[kol.SKS]) || 0, praktikum: !!r[kol.LAB], tahun, semester, term: `${tahun} ${semester}`, angkatan: k.angkatan, kelas: k.huruf, inisial, catatan: [], pilih: true };
            if (kode !== tertulis) x.catatan.push(`Kode ${tertulis} di berkas diganti kode baru ${kode}`);
            if (k.angkatan === null) { x.angkatan = ang; x.pilih = false; x.catatan.push(`Kelas ${prodi} tidak disebut: "${r[kol.KELAS] || "kosong"}"`); }
            else if (k.angkatan > ang) { x.catatan.push(`Di berkas tertulis ${k.prodi}${String(k.angkatan).slice(2)}, dibaca sebagai angkatan ${ang}`); x.angkatan = ang; }
            else if (k.angkatan < ang) { x.pilih = false; x.catatan.push(`Angkatan ${k.angkatan}: mengulang atau kelas penuh?`); }
            out.push(x); if (!ada.has(kode)) ada.set(kode, x);
          });
        });
      });
    });
    return out;
  };

  /* Tebakan pemilik inisial: huruf inisial muncul berurutan di nama, diawali huruf depan nama. Dipakai hanya bila tepat satu calon. */
  H.tebakDosen = (inisial, daftar) => {
    const cocok = d => { const kata = H.normNama(d.nama.split(",")[0]).split(" ").filter(x => !["dr", "ir", "prof", "drs"].includes(x)), t = kata.join(""), n = inisial.toLowerCase();
      if (t[0] !== n[0]) return 0;
      if (kata.length >= n.length && kata.slice(0, n.length).map(x => x[0]).join("") === n) return 2;
      let i = 0; for (const c of t) if (c === n[i]) i++; return i === n.length ? 1 : 0; };
    for (const batas of [2, 1]) { const c = daftar.filter(d => cocok(d) === batas); if (c.length === 1) return c[0].id; if (c.length) return ""; }
    return "";
  };
  const simpananDosen = () => { try { return JSON.parse(localStorage.getItem(KUNCI_DOSEN)) || {}; } catch (e) { return {}; } };

  H.layar.penawaran = async () => {
    if (!pn) return H.isi(`<div class="kartu"><h4 class="sec-judul">1. Pilih Excel semester</h4><p class="lap-ket">Contoh: "Semester 1-2 Kurikulum Baru.xlsx", dengan sheet 2026-1 (ganjil) dan 2026-2 (genap) serta kolom KodeMK, NamaMK, SKS, Lab, Kelas, Dosen.</p>
      <label class="tbl tbl-utama krk-impor">Pilih berkas Excel<input type="file" accept=".xlsx,.xls" hidden onchange="CplHistoris.pilihPenawaran(this)"></label></div>
      <div class="kartu"><h4 class="sec-judul">Atau susun dari kurikulum 2021–2025</h4><p class="lap-ket">Angkatan 2023–2025 masih memakai kurikulum 2021–2025. Sistem menyusun MK 2026/2027 ganjil dan genap untuk semua prodi menurut semester tiap angkatan. Anda memeriksanya dulu sebelum disimpan.</p>
      <button class="tbl tbl-garis" id="hsSusun" onclick="CplHistoris.susunBerjalan(2026)">Susun MK 2026/2027</button></div>`);
    const inisial = [...new Set(pn.baris.flatMap(b => b.inisial))].sort(), dipilih = pn.baris.filter(b => b.pilih);
    const pilihan = i => `<select aria-label="Dosen ${esc(i)}" onchange="CplHistoris.setInisial('${esc(i)}',this.value)"><option value="">Belum ada akunnya</option>${dosen.map(d => `<option value="${d.id}" ${pn.peta[i] === d.id ? "selected" : ""}>${esc(d.nama)}</option>`).join("")}</select>`;
    const baris = pn.baris.map((b, i) => `<tr><td><input type="checkbox" aria-label="Masukkan baris ini" ${b.pilih ? "checked" : ""} onchange="CplHistoris.pilihBarisPenawaran(${i},this.checked)"></td><td>${esc(b.prodi)} ${b.angkatan}${b.kelas ? " " + b.kelas : ""}</td>
      <td><b>${esc(b.kode)}</b> ${esc(b.nama)}</td><td>${b.sks}</td><td>${esc(b.semester)}</td><td>${esc(b.inisial.join(", "))}</td><td>${b.catatan.map(c => `<div class="hs-i">${esc(c)}</div>`).join("")}${b.hasil ? `<div>${esc(b.hasil)}</div>` : ""}</td></tr>`).join("");
    H.isi(`${pn.susunan ? `<div class="kartu"><h4 class="sec-judul">2. Tentang susunan ini</h4><p class="lap-ket">Dosen belum ditentukan, isi lewat menu Penugasan setelah disimpan. MK pilihan tidak dicentang, centang yang memang dibuka.</p>${pn.kosong.length ? `<p class="lap-ket">Tidak ada MK: ${esc(pn.kosong.join("; "))}.</p>` : ""}</div>` : `<div class="kartu"><h4 class="sec-judul">2. Cocokkan inisial dosen</h4><p class="lap-ket">Tebakan diambil dari nama akun dosen, jadi cek dulu. Inisial tanpa akun tetap bisa disimpan. MK-nya masuk ke MK berjalan tanpa dosen.</p>
        <div class="hs-dosen">${inisial.map(i => `<label><b>${esc(i)}</b>${pilihan(i)}</label>`).join("")}</div></div>`}
      <h4 class="sec-judul">3. Periksa lalu simpan</h4><p class="lap-ket">${pn.susunan ? "" : "MK baru ditambahkan ke Kurikulum 2026 tiap prodi (status draf bila kurikulumnya belum ada). "}MK, semester, dan penugasan yang sudah ada tidak digandakan.</p>
      <div class="lap-scroll"><table class="auth-tabel a2-tabel"><thead><tr><th></th><th>Kelas</th><th>Mata kuliah</th><th>SKS</th><th>Semester</th><th>Dosen</th><th>Catatan</th></tr></thead><tbody>${baris}</tbody></table></div>
      <div class="b2-aksi"><button class="tbl tbl-garis" onclick="CplHistoris.ulangPenawaran()">Ganti berkas</button><button class="tbl tbl-utama" id="hsPn" ${dipilih.length ? "" : "disabled"} onclick="CplHistoris.simpanPenawaran()">Simpan ${dipilih.length} penawaran</button></div>`);
  };
  H.ulangPenawaran = () => { pn = null; H.render(); };
  H.setInisial = (i, id) => { pn.peta[i] = id; const s = simpananDosen(); s[i] = id; try { localStorage.setItem(KUNCI_DOSEN, JSON.stringify(s)); } catch (e) { /* penyimpanan browser penuh: tebakan diulang lain kali */ } };
  H.pilihBarisPenawaran = (i, on) => { pn.baris[i].pilih = on; H.render(); };
  /* Semester ke-n angkatan a pada tahun akademik t: 2(t−a)+1 ganjil, +2 genap. Hanya angkatan yang masih punya mahasiswa aktif. */
  H.susunBerjalan = async th => {
    const b = document.getElementById("hsSusun"); if (b) { b.disabled = true; b.textContent = "Menyusun…"; }
    try {
      const semua = async buat => { const r = await a3Semua(buat); if (r.error) throw new Error(r.error.message); return r.data; };
      const [prog, kur, ccs, mhs] = await Promise.all([H.data(_sb.from("programs").select("id,code").order("code")), H.data(_sb.from("curricula").select("id,program_id,era,start_year,end_year,status").eq("era", "2021_2025")),
        semua(() => _sb.from("curriculum_courses").select(`id,code,sks,semester,is_elective,curriculum_id,rancangan,${CC_FK}(id,name,code)`).order("id")), semua(() => _sb.from("students").select("nim,program_id,cohort_year,status").eq("status", "aktif").order("nim"))]);
      H.tandaiSemua(ccs); const semesterOpsi = c => (H.slotUntuk(c, ccs.filter(x => x.curriculum_id === c.curriculum_id)) || {}).semester;
      const baris = [], kosong = [], tahun = `${th}/${th + 1}`;
      prog.forEach(p => [2023, 2024, 2025].forEach(a => {
        if (!mhs.some(m => m.program_id === p.id && m.cohort_year === a)) return;
        const k = kur.find(c => c.program_id === p.id && c.status !== "archived" && c.start_year <= a && (!c.end_year || a <= c.end_year));
        ["Ganjil", "Genap"].forEach((semester, i) => {
          const n = 2 * (th - a) + i + 1, d = k ? ccs.filter(c => c.curriculum_id === k.id && c.semester === n && !c.is_elective && !c.slot && !c.opsi) : [];
          if (!d.length) kosong.push(`${p.code} ${a} semester ${n}`);
          d.sort((x, y) => H.kodeMk(x).localeCompare(H.kodeMk(y))).forEach(cc => baris.push({ prodi: p.code, cc, kode: H.kodeMk(cc), nama: H.namaMk(cc), sks: cc.sks || 0, tahun, semester, term: `${tahun} ${semester}`, angkatan: a, kelas: "", inisial: [], catatan: [`Semester ${n}`], pilih: true }));
          (k ? ccs.filter(c => c.curriculum_id === k.id && c.opsi && semesterOpsi(c) === n) : []).forEach(cc => baris.push({ prodi: p.code, cc, kode: H.kodeMk(cc), nama: H.namaMk(cc), sks: cc.sks || 0, tahun, semester, term: `${tahun} ${semester}`, angkatan: a, kelas: "", inisial: [], catatan: [`Semester ${n}, MK pilihan. Centang bila dibuka`], pilih: false }));
        });
      }));
      if (!baris.length) throw new Error("tidak ada MK bersemester di kurikulum 2021–2025");
      pn = { berkas: "", baris, peta: {}, susunan: true, kosong }; H.render();
    } catch (e) { toast("Gagal menyusun: " + e.message); if (b) { b.disabled = false; b.textContent = "Susun MK 2026/2027"; } }
  };
  H.pilihPenawaran = async input => {
    const f = input.files[0]; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" }), prodi = (await H.data(_sb.from("programs").select("code"))).map(p => p.code);
      const baris = H.bacaPenawaran(wb.SheetNames.map(n => ({ nama: n, aoa: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }) })), prodi);
      if (!baris.length) throw new Error("tidak ada sheet bernama tahun-semester (mis. 2026-1) dengan kolom KodeMK");
      const peran = await H.data(_sb.from("user_roles").select("user_id,role,profiles(full_name,email)")), m = new Map();
      peran.filter(r => ["dosen", "kaprodi"].includes(r.role) && r.profiles).forEach(r => m.set(r.user_id, { id: r.user_id, nama: r.profiles.full_name || r.profiles.email }));
      dosen = [...m.values()].sort((a, b) => a.nama.localeCompare(b.nama));
      const lama = simpananDosen(), peta = {}; baris.flatMap(b => b.inisial).forEach(i => { peta[i] = i in lama && (!lama[i] || m.has(lama[i])) ? lama[i] : H.tebakDosen(i, dosen); });
      pn = { berkas: f.name, baris, peta }; H.render();
    } catch (e) { toast("Berkas tidak terbaca: " + e.message); }
  };

  /* ---------- Simpan ---------- */
  const pertama = async janji => (await H.data(janji.limit(1)))[0] || null;
  const pastikanTerm = async b => await pertama(_sb.from("terms").select("id,label,academic_year,semester").eq("label", b.term))
    || (await H.data(_sb.from("terms").insert({ academic_year: b.tahun, semester: b.semester, label: b.term, is_open: b.semester === "Ganjil" }).select("id,label,academic_year,semester")))[0];
  const pastikanKurikulum = async (prog, angkatan) => {
    const d = await H.data(_sb.from("curricula").select("id,era,start_year,end_year,status").eq("program_id", prog.id).order("start_year"));
    const k = d.filter(c => c.start_year <= angkatan && (!c.end_year || angkatan <= c.end_year)).pop();
    if (k) return k;
    if (angkatan < 2026) throw new Error(`Kurikulum untuk angkatan ${angkatan} belum ada`);
    return (await H.data(_sb.from("curricula").insert({ program_id: prog.id, name: `Kurikulum ${prog.code} 2026`, era: "2026_plus", start_year: 2026, end_year: null, status: "draft" }).select("id,era,start_year,end_year,status")))[0];
  };
  const pastikanMk = async (prog, kur, b) => {
    const isi = await H.data(_sb.from("curriculum_courses").select(`id,code,rancangan,${CC_FK}(id,name,code)`).eq("curriculum_id", kur.id));
    const ada = isi.find(c => H.normKode(H.kodeMk(c)) === H.normKode(b.kode)); if (ada) return ada;
    const lama = isi.find(c => kodeBaru(H.kodeMk(c)) === b.kode);
    if (lama) {   // MK yang telanjur tersimpan dengan kode lama: ganti kodenya, penugasan dan RPS tetap
      await H.data(_sb.from("curriculum_courses").update({ code: b.kode }).eq("id", lama.id).select("id"));
      if (lama.courses) await H.data(_sb.from("courses").update({ code: b.kode }).eq("id", lama.courses.id).select("id"));
      return lama;
    }
    if (kur.start_year < 2026) throw new Error(`${b.kode} tidak ada di kurikulum angkatan ${b.angkatan}`);
    const co = await pertama(_sb.from("courses").select("id,name,code").eq("program_id", prog.id).eq("code", b.kode).eq("name", b.nama))
      || (await H.data(_sb.from("courses").insert({ program_id: prog.id, code: b.kode, name: b.nama, default_sks: b.sks }).select("id,name,code")))[0];
    return (await H.data(_sb.from("curriculum_courses").insert({ curriculum_id: kur.id, course_id: co.id, code: b.kode, sks: b.sks, semester: b.semester === "Ganjil" ? 1 : 2 }).select("id,code,rancangan")))[0];
  };
  /* MK berjalan + kelas untuk tiap dosen. Yang sudah ada tidak digandakan. Mengembalikan id kelas dosen pertama. */
  H.pastikanKelas = async (b, idDosen) => {
    const cc = b.cc, term = await pastikanTerm(b);
    const off = await pertama(_sb.from("offerings").select("id").eq("curriculum_course_id", cc.id).eq("term", b.term).eq("cohort_year", b.angkatan))
      || (await H.data(_sb.from("offerings").insert(kwBaris(cc.id, term, b.angkatan, true, true)).select("id")))[0];
    const kelas = await H.data(_sb.from("classes").select("id,lecturer_id").eq("offering_id", off.id));
    const tugas = [...new Set(idDosen)].filter(id => !kelas.some(k => k.lecturer_id === id));
    if (tugas.length) kelas.push(...await H.data(_sb.from("classes").insert(tugas.map(id => ({ offering_id: off.id, curriculum_course_id: cc.id, lecturer_id: id, term: b.term, academic_year: b.tahun, semester: b.semester, cohort_year: b.angkatan, name: b.kelas || null, status: "active" }))).select("id,lecturer_id")));
    return (kelas.find(k => k.lecturer_id === idDosen[0]) || {}).id || null;
  };
  H.simpanSatuPenawaran = async (b, prog, peta) => {
    const cc = b.cc || await pastikanMk(prog, await pastikanKurikulum(prog, b.angkatan), b);
    await H.pastikanKelas(Object.assign({}, b, { cc }), b.inisial.map(i => peta[i]).filter(Boolean));
    const tanpa = b.inisial.filter(i => !peta[i]), rps = cc.rancangan && (cc.rancangan.cpmk || []).length;
    return `Tersimpan ✓${tanpa.length ? ` · belum ada akun: ${tanpa.join(", ")}` : ""}${rps ? "" : " · CPMK (master RPS) belum diisi"}`;
  };
  H.simpanPenawaran = async () => {
    const d = pn.baris.filter(b => b.pilih), tombol = document.getElementById("hsPn"); tombol.disabled = true; let ok = 0;
    try {
      const prog = new Map((await H.data(_sb.from("programs").select("id,code,name"))).map(p => [p.code, p]));
      for (const [i, b] of d.entries()) {
        tombol.textContent = `Menyimpan ${i + 1} dari ${d.length}…`;
        try { b.hasil = await H.simpanSatuPenawaran(b, prog.get(b.prodi), pn.peta); b.pilih = false; ok++; } catch (e) { b.hasil = "Gagal: " + e.message; }
      }
    } catch (e) { toast("Gagal: " + e.message); }
    Object.keys(_kerjaCache).forEach(k => delete _kerjaCache[k]);   // kurikulum baru harus terbaca di menu lain
    toast(`${ok} dari ${d.length} penawaran tersimpan`); H.render();
  };
})(window.CplHistoris);
