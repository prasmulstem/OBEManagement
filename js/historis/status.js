/* SEMESTER STATUS MAHASISWA — kapan Lulus, DO, Keluar, atau Cuti (kolom students.status_term, SQL 028).
   Dipakai di menu Mahasiswa dan di semua perhitungan CPL prodi: nilai sesudah semester itu tidak ikut dihitung.
     - Lulus, DO, Keluar : dihitung sampai dengan semester status (tugas akhir ada di semester kelulusan)
     - Cuti              : dihitung sampai semester sebelum cuti
   Semester status kosong berarti semua nilai dihitung, sama seperti sebelumnya. */
(function (w, H) {
  "use strict";
  const POLA = /^20\d{2}\/20\d{2} (Ganjil|Genap|Pendek)$/;
  const uraiTerm = t => { const [tahun, semester] = String(t || "").split(" "); return { tahun, semester }; };
  const urutLabel = t => { const x = uraiTerm(t); return H.urutTerm(x.tahun, x.semester); };
  let ada = null, status = new Map();   // ada: kolom status_term sudah ada di database

  /* ---------- Aturan hitung ---------- */
  H.dihitung = (m, tahun, semester) => {
    if (!m || !m.status_term || m.status === "aktif") return true;
    const batas = urutLabel(m.status_term), kini = H.urutTerm(tahun, semester);
    if (!batas || !kini) return true;
    return m.status === "cuti" ? kini < batas : kini <= batas;
  };
  const muatStatus = async () => {
    const r = await a3Semua(() => _sb.from("students").select("nim,status,status_term").not("status_term", "is", null).order("nim"));
    ada = !r.error; status = new Map((r.data || []).filter(m => m.status_term).map(m => [String(m.nim).trim(), m]));
  };
  w.lapOlah = function () {
    return H.lapOlahAsli.apply(this, arguments).map(k => Object.assign(k, { mhs: k.mhs.filter(m => H.dihitung(status.get(m.nim), k.tahun, k.semester)) }));
  };
  /* Status dibaca ulang tiap kali laporan dibuka, supaya perubahan di menu Mahasiswa langsung berlaku. */
  ["lapMuat", "ppMuat"].forEach(n => { const asli = w[n]; w[n] = async function () { await muatStatus(); return asli.apply(this, arguments); }; });
  const muatAsli = H.muat; H.muat = async function () { await muatStatus(); return muatAsli.apply(this, arguments); };

  /* ---------- Menu Mahasiswa ---------- */
  const daftarTerm = () => {
    const out = [], akhir = new Date().getFullYear() + 1;
    for (let t = 2021; t <= akhir; t++) ["Ganjil", "Genap", "Pendek"].forEach(s => out.push(`${t}/${t + 1} ${s}`));
    return out.sort((a, b) => urutLabel(b) - urutLabel(a));
  };
  const opsi = kini => daftarTerm().map(t => `<option ${t === kini ? "selected" : ""}>${t}</option>`).join("");
  const simpanTerm = async (ids, term) => {
    for (let i = 0; i < ids.length; i += 200) {
      const r = await _sb.from("students").update({ status_term: term }).in("id", ids.slice(i, i + 200)); if (r.error) throw new Error(r.error.message);
    }
    const s = new Set(ids); _mh.list.forEach(m => { if (s.has(m.id)) m.status_term = term; });
  };
  const bungkus = async (kerja, kabar) => { try { await kerja(); if (kabar) toast(kabar); } catch (e) { toast("Gagal: " + e.message); } w.mhRender(); };
  const kosong = () => _mh.list.filter(m => m.status !== "aktif" && !m.status_term);

  const muatMh = w.mhMuat; let jmlMuat = 0;
  w.mhMuat = async function () {
    ada = null; await muatMh.apply(this, arguments); jmlMuat++;
    const p = _mh.progs.find(x => x.code === _mh.prodi);
    const r = await a3Semua(() => { let q = _sb.from("students").select("id,status_term").order("id"); if (p) q = q.eq("program_id", p.id); return q; });
    ada = !r.error; const t = new Map((r.data || []).map(x => [x.id, x.status_term])); _mh.list.forEach(m => { m.status_term = t.get(m.id) || null; });
    w.mhRender();
  };
  const gambarMh = w.mhRender;
  w.mhRender = function () {
    gambarMh.apply(this, arguments);
    const box = document.getElementById("mhIsi"), tabel = box && box.querySelector("table.a2-tabel"); if (!tabel || ada === null) return;
    if (!ada) { if (_profile.role === "admin_stem") tabel.insertAdjacentHTML("beforebegin", '<p class="pg-sub">Kolom semester status muncul setelah SQL 28 dijalankan di Supabase.</p>'); return; }
    const perId = new Map(_mh.list.map(m => [m.id, m]));
    tabel.tHead.rows[0].cells[5].insertAdjacentHTML("afterend", '<th title="Semester mulai Lulus, DO, Keluar, atau Cuti">Semester status</th>');
    [...tabel.tBodies[0].rows].forEach(tr => {
      const cek = tr.querySelector(".mhCek"), m = cek && perId.get(cek.value); if (!m) { tr.cells[0].colSpan = 8; return; }
      const td = tr.insertCell(6);
      td.innerHTML = m.status === "aktif" ? "–" : `<select class="mh-st ${m.status_term ? "" : "hs-kosong"}" aria-label="Semester status ${esc(m.name || m.nim)}" onchange="mhUbahTerm('${m.id}',this.value)"><option value="">Pilih semester…</option>${opsi(m.status_term)}</select>`;
    });
    document.getElementById("mhStMassal").insertAdjacentHTML("afterend", ` <select id="mhTermMassal" aria-label="Semester status untuk yang dicentang"><option value="">Semester status…</option>${opsi("")}</select>`);
    const n = kosong().length;
    if (n) tabel.insertAdjacentHTML("beforebegin", `<div class="auth-info" style="display:block">${n} mahasiswa lulus, DO, keluar, atau cuti belum punya semester status, jadi semua nilainya masih dihitung. <button class="tbl tbl-garis" onclick="mhIsiTerm()">Isi dari nilai terakhir</button></div>`);
  };
  w.mhUbahTerm = (id, v) => bungkus(() => simpanTerm([id], v || null), "Tersimpan ✓");
  const ubahMh = w.mhUbah;
  w.mhUbah = async function (id, kol, v) {
    await ubahMh.apply(this, arguments);
    const m = _mh.list.find(x => x.id === id);
    if (ada && kol === "status" && v === "aktif" && m && m.status === "aktif" && m.status_term) await bungkus(() => simpanTerm([id], null));
  };
  const massalMh = w.mhStatusMassal;
  w.mhStatusMassal = async function () {
    const ids = [...document.querySelectorAll(".mhCek:checked")].map(x => x.value), st = val("mhStMassal"), term = ada ? val("mhTermMassal") : "";
    await massalMh.apply(this, arguments);
    const kena = _mh.list.filter(m => ids.includes(m.id) && m.status === st).map(m => m.id);
    if (ada && kena.length && (st === "aktif" || term)) await bungkus(() => simpanTerm(kena, st === "aktif" ? null : term), `${kena.length} mahasiswa → ${MH_LABEL[st]}${term && st !== "aktif" ? " " + term : ""} ✓`);
  };
  const formMh = w.mhFormBaru;
  w.mhFormBaru = function () {
    formMh.apply(this, arguments); const s = document.getElementById("mhSt");
    if (ada && s) s.closest("label").insertAdjacentHTML("afterend", `<label>Semester status (selain Aktif)<select id="mhTermBaru"><option value="">–</option>${opsi("")}</select></label>`);
  };
  const baruMh = w.mhSimpanBaru;
  w.mhSimpanBaru = async function () {
    const term = document.getElementById("mhTermBaru") ? val("mhTermBaru") : "", nim = val("mhNim").trim(), sebelum = jmlMuat;
    await baruMh.apply(this, arguments);
    const m = jmlMuat > sebelum && term && _mh.list.find(x => x.nim === nim && x.status !== "aktif"); if (m) await bungkus(() => simpanTerm([m.id], term));
  };

  /* ---------- Excel ---------- */
  const KOLOM = ["NIM", "Nama", "Prodi", "Angkatan", "Status", "Semester status"];
  const tulis = (baris, nama) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([KOLOM].concat(baris)), "Mahasiswa"); XLSX.writeFile(wb, nama); };
  const eksporMh = w.mhEkspor, templatMh = w.mhTemplat, imporMh = w.mhImpor;
  w.mhEkspor = function () {
    if (!ada || typeof XLSX === "undefined") return eksporMh.apply(this, arguments);
    tulis(mhSaring().map(s => [s.nim, s.name, mhPc(s.program_id), s.cohort_year || "", MH_LABEL[s.status] || s.status, s.status_term || ""]), `Mahasiswa_${_mh.prodi || "semua"}${_mh.ang ? "_" + _mh.ang : ""}.xlsx`);
  };
  w.mhTemplat = function () {
    if (!ada || typeof XLSX === "undefined") return templatMh.apply(this, arguments);
    tulis([["2401001", "Contoh Mahasiswa", _mh.prodi || "DBT", 2024, "Aktif", ""], ["2101001", "Contoh Lulusan", _mh.prodi || "DBT", 2021, "Lulus", "2024/2025 Genap"]], "Templat_impor_mahasiswa.xlsx");
  };
  w.mhImpor = async function () {
    const baca = w.a2BacaExcel, sebelum = jmlMuat; let baris = null;
    w.a2BacaExcel = async input => (baris = await baca(input));
    try { await imporMh.apply(this, arguments); } finally { w.a2BacaExcel = baca; }
    if (!ada || !baris || jmlMuat === sebelum) return;   // batal atau gagal: semester status tidak disentuh
    const perNim = new Map(_mh.list.map(m => [String(m.nim).trim(), m])), isi = new Map(), salah = [];
    const punyaKolom = baris.some(x => Object.keys(x).some(k => k.trim().toLowerCase() === "semester status"));
    baris.forEach(x => {
      const m = perNim.get(String(a2Kolom(x, "NIM")).trim()); if (!m) return;
      let term = m.status === "aktif" ? null : m.status_term;
      if (punyaKolom && m.status !== "aktif") {
        const teks = String(a2Kolom(x, "Semester status")).trim(), p = H.bacaPeriode(teks); term = teks ? `${p.tahun} ${p.semester}` : null;
        if (term && !POLA.test(term)) { salah.push(`${m.nim}: "${teks}"`); return; }
      }
      if (term !== m.status_term) { if (!isi.has(term)) isi.set(term, []); isi.get(term).push(m.id); }
    });
    if (isi.size) await bungkus(async () => { for (const [term, ids] of isi) await simpanTerm(ids, term); });
    if (salah.length) authErr(`Semester status tidak dikenal, tulis seperti 2024/2025 Genap:\n${salah.slice(0, 10).join("\n")}`);
  };

  /* ---------- Isi dari nilai terakhir ---------- */
  let usul = [];
  const sesudah = t => { const { tahun, semester } = uraiTerm(t), a = Number(tahun.slice(0, 4)); return semester === "Ganjil" || (semester === "Pendek" && a < 2024) ? `${tahun} Genap` : `${a + 1}/${a + 2} Ganjil`; };
  w.mhIsiTerm = async () => {
    a3Modal('<div class="dash-load">Membaca nilai yang sudah masuk…</div>');
    const el = () => document.getElementById("a3ModalIsi");
    try {
      const r = await a3Semua(() => _sb.from("portfolios").select("id,judul,identitas:data->identitas,mhs:data->mahasiswa").eq("kind", "course").order("id")); if (r.error) throw new Error(r.error.message);
      const akhir = new Map();
      r.data.filter(p => !H.adalahContoh(p.judul) && p.identitas).forEach(p => {
        const x = H.bacaPeriode(`${p.identitas.tahun || ""} ${p.identitas.semester || ""}`), term = `${x.tahun} ${x.semester}`; if (!POLA.test(term)) return;
        (p.mhs || []).forEach(m => { const nim = String(m.nim || "").trim(); if (!Object.keys(m.nilai || {}).length) return; if (!akhir.has(nim) || urutLabel(term) > urutLabel(akhir.get(nim))) akhir.set(nim, term); });
      });
      const semua = kosong(); usul = semua.filter(m => akhir.has(String(m.nim).trim())).map(m => { const t = akhir.get(String(m.nim).trim()); return { m, term: m.status === "cuti" ? sesudah(t) : t }; });
      const kel = new Map(); usul.forEach(u => { const k = [u.m.cohort_year || "–", MH_LABEL[u.m.status], u.term].join("|"); kel.set(k, (kel.get(k) || 0) + 1); });
      el().innerHTML = `<h3 class="a3-judul">Isi semester status dari nilai terakhir</h3>
        <p class="pg-sub">Lulus, DO, dan Keluar diisi semester terakhir yang ada nilainya. Cuti diisi semester sesudahnya. Bila nilai semester terakhir belum lengkap diimpor, hasilnya bisa terlalu awal, jadi cek dulu dan perbaiki per mahasiswa bila perlu.</p>
        ${usul.length ? `<div class="hs-gulir"><table class="auth-tabel a2-tabel"><thead><tr><th>Angkatan</th><th>Status</th><th>Semester status</th><th>Mahasiswa</th></tr></thead><tbody>${[...kel].sort().map(([k, n]) => `<tr>${k.split("|").map(x => `<td>${esc(x)}</td>`).join("")}<td>${n}</td></tr>`).join("")}</tbody></table></div>` : ""}
        ${semua.length > usul.length ? `<p class="lap-ket">${semua.length - usul.length} mahasiswa belum punya nilai, jadi dibiarkan kosong.</p>` : ""}
        <div class="b2-aksi"><button class="tbl tbl-utama" id="mhSimpanTerm" onclick="mhSimpanIsiTerm()" ${usul.length ? "" : "disabled"}>Isi ${usul.length} mahasiswa</button></div>`;
    } catch (e) { if (el()) el().innerHTML = `<div class="auth-galat" style="display:block">Gagal: ${esc(e.message)}</div>`; }
  };
  w.mhSimpanIsiTerm = async () => {
    document.getElementById("mhSimpanTerm").disabled = true;
    const kel = new Map(); usul.forEach(u => { if (!kel.has(u.term)) kel.set(u.term, []); kel.get(u.term).push(u.m.id); });
    await bungkus(async () => { for (const [t, ids] of kel) await simpanTerm(ids, t); }, `${usul.length} mahasiswa diisi ✓`); a3Tutup();
  };
})(window, window.CplHistoris);
