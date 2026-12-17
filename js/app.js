"use strict";
/* =========================================================
   MODEL DATA & PENYIMPANAN LOKAL
========================================================= */
const KUNCI = "portofolio_obe_v1";
const dataAwal = () => ({
  identitas:{ universitas:"Universitas Prasetiya Mulya", fakultas:"STEM", prodi:"", jenjang:"", logo:"", mk:"", kode:"", rumpun:"", sks:"3",
              semester:"Ganjil", tahun:"", kelas:"", dosen:"", nidn:"", koordinator:"", kaprodi:"", kaprodiNidn:"",
              modeTim:false, tim:[] },
  cpl:[], cpmk:[], subcpmk:[], asesmen:[], mahasiswa:[],
  evaluasi:{ batasCapaian:70, pendahuluan:"", pelaksanaan:"", kendala:"", teachingEval:"", hasilEvaluasi:"", rtl:"" },
  kelompok:{ aktif:false, jenis:["Quiz","Assignment","Project","Presentation","Essay","UTS","UAS","Case Study"], bobot:{} },
  portofolio:{ sembunyikanPerbaikan:false, orientasi:"potret" },
  rps: rpsAwal()
});
const rpsAwal = () => ({
  periode:"", email:"", deskripsi:"", tujuan:[], materi:[],
  pustakaUtama:"", pustakaPendukung:"", prasyarat:"",
  tataTertib:"Mahasiswa hadir dalam perkuliahan tatap muka minimal 70% dari jumlah pertemuan.\nMahasiswa hadir tepat waktu; toleransi keterlambatan 10 menit.\nSetiap mahasiswa aktif dan partisipatif dalam perkuliahan.\nSaling menghargai dan tidak membuat kegaduhan/gangguan di kelas.\nMenggunakan pakaian rapi dan sopan sesuai aturan yang disepakati.\nTidak boleh ada plagiasi dan bentuk pelanggaran norma lainnya.",
  catatanLulus:"", tanggal:"", minggu:[], gabungPekan:false, rubrikTabel:[],
  software:"", hardware:"", team:"",
  rubrik:"Effective communication: pemilihan kata, cara & ekspresi presentasi, penguasaan media, memberi kesempatan diskusi\nCooperation/collaboration: kontribusi kerjasama tim, keaktifan, leadership dalam peran\nInformation processing: penggalian informasi, penginterpretasian & pensintesisan informasi\nComplex thinking: penguasaan materi, ide/pemikiran yang cerdas, penyajian makalah",
  tugas:[],
  /* Peta kompetensi (lampiran wajib RPS): otomatis dari struktur CPMK/Sub-CPMK,
     digambar sendiri di kanvas, atau diunggah sebagai gambar. */
  peta:{ mode:"otomatis", gambar:"", gambarNama:"", catatan:"", kanvas:{kotak:[], panah:[]} }
});
let S = dataAwal();
let memori = null; // cadangan bila localStorage tidak tersedia

/* Migrasi: versi awal memetakan asesmen langsung ke CPMK.
   Kini asesmen dipetakan ke Sub-CPMK; CPMK dihitung dari rata-rata Sub-CPMK-nya. */
function migrasi(){
  /* Pengaman awal: field-field inti harus ada bentuknya (array/objek) sebelum diproses.
     Ekspor sangat lama bisa saja miss salah satu field atau berisi null. */
  if(!S.identitas || typeof S.identitas!=="object") S.identitas = dataAwal().identitas;
  if(!S.evaluasi || typeof S.evaluasi!=="object") S.evaluasi = dataAwal().evaluasi;
  if(!Array.isArray(S.cpl)) S.cpl = [];
  if(!Array.isArray(S.cpmk)) S.cpmk = [];
  if(!Array.isArray(S.subcpmk)) S.subcpmk = [];
  if(!Array.isArray(S.asesmen)) S.asesmen = [];
  if(!Array.isArray(S.mahasiswa)) S.mahasiswa = [];
  /* Pastikan tiap asesmen punya field dasar (ekspor lama bisa miss subIds/subBobot) */
  S.asesmen.forEach(a=>{
    if(!Array.isArray(a.subIds)) a.subIds = [];
    if(!a.subBobot || typeof a.subBobot!=="object") a.subBobot = {};
    if(!Array.isArray(a.soal)) a.soal = [];   /* rincian soal opsional: [{id,nama,maks,subIds}] */
    a.soal.forEach(s=>{ if(!Array.isArray(s.subIds)) s.subIds = []; });   /* pemetaan tiap soal ke Sub-CPMK */
  });
  /* Pastikan tiap cpmk punya cplIds (ekspor lama bisa miss) */
  S.cpmk.forEach(c=>{
    if(!Array.isArray(c.cplIds)) c.cplIds = [];
    if(!c.cplBobot || typeof c.cplBobot!=="object") c.cplBobot = {};
  });
  /* Pastikan tiap mahasiswa punya nilai object */
  S.mahasiswa.forEach(m=>{
    if(!m.nilai || typeof m.nilai!=="object") m.nilai = {};
    if(!m.nilaiSoal || typeof m.nilaiSoal!=="object") m.nilaiSoal = {};  /* {aid:{soalId:rawScore}} */
  });
  if(!S.kelompok || typeof S.kelompok!=="object") S.kelompok = {aktif:false, jenis:[], bobot:{}};
  if(!Array.isArray(S.kelompok.jenis) || !S.kelompok.jenis.length) S.kelompok.jenis = ["Quiz","Assignment","Project","Presentation","Essay","UTS","UAS","Case Study"];
  if(!S.kelompok.bobot || typeof S.kelompok.bobot!=="object") S.kelompok.bobot = {};
  S.asesmen.forEach(a=>{
    if(a.kelompok===undefined) a.kelompok = "";
    if(a.maks===undefined || a.maks==="") a.maks = 100;
  });
  const idn = S.identitas;
  if(idn.kaprodiNidn===undefined) idn.kaprodiNidn = "";
  if(S.evaluasi.teachingEval===undefined) S.evaluasi.teachingEval = "";
  if(idn.modeTim===undefined) idn.modeTim = false;
  if(!Array.isArray(idn.tim)) idn.tim = [];
  idn.tim.forEach(t=>{ if(t.nidn===undefined) t.nidn=""; if(t.pj===undefined) t.pj=false; });
  if(idn.modeTim && idn.tim.length && !idn.tim.some(t=>t.pj)) idn.tim[0].pj = true;
  if(!S.rps) S.rps = rpsAwal();
  S.rps = Object.assign(rpsAwal(), S.rps);
  if(!Array.isArray(S.rps.tujuan)) S.rps.tujuan = [];
  if(!Array.isArray(S.rps.materi)) S.rps.materi = [];
  if(!Array.isArray(S.rps.minggu)) S.rps.minggu = [];
  S.rps.minggu.forEach(m=>{
    if(!Array.isArray(m.subIds)) m.subIds=[];
    if(m.moda===undefined) m.moda = "";
    if(m.bp===undefined) m.bp = "";
    if(!Array.isArray(m.mp)) m.mp = [];
    if(m.mpLain===undefined) m.mpLain = "";
    if(m.waktu===undefined) m.waktu = "";
    if(m.penugasan===undefined) m.penugasan = m.daring||"";
    if(!Array.isArray(m.pustaka)) m.pustaka = [];
    if(m.teknik===undefined) m.teknik = "";
    if(!Array.isArray(m.teknikAsesmen)) m.teknikAsesmen = [];
  });
  if(!Array.isArray(S.rps.rubrikTabel)) S.rps.rubrikTabel = [];
  S.rps.rubrikTabel.forEach(rb=>{
    if(!Array.isArray(rb.kolom)) rb.kolom = ["Kolom 1","Kolom 2"];
    if(!Array.isArray(rb.baris)) rb.baris = [];
    rb.baris.forEach((b,ix)=>{ while(b.length<rb.kolom.length) b.push(""); rb.baris[ix] = b.slice(0, rb.kolom.length); });
  });
  if(S.rps.gabungPekan===undefined) S.rps.gabungPekan = false;
  if(S.rps.cetakTugas===undefined) S.rps.cetakTugas = true;
  if(S.rps.cetakSampul===undefined) S.rps.cetakSampul = true;
  delete S.rps.isiPotret;
  if(S.rps.tanggal) S.rps.tanggal = keISO(S.rps.tanggal) || S.rps.tanggal;
  if(S.rps.cetakRubrik===undefined) S.rps.cetakRubrik = true;
  delete S.rps.berkasTugas;
  if(!S.rps.peta || typeof S.rps.peta!=="object") S.rps.peta = {mode:"otomatis", gambar:"", gambarNama:"", catatan:"", kanvas:{kotak:[], panah:[]}};
  if(!["otomatis","kanvas","gambar"].includes(S.rps.peta.mode)) S.rps.peta.mode = "otomatis";
  if(S.rps.peta.gambar===undefined) S.rps.peta.gambar = "";
  if(S.rps.peta.gambarNama===undefined) S.rps.peta.gambarNama = "";
  if(S.rps.peta.catatan===undefined) S.rps.peta.catatan = "";
  if(!S.rps.peta.kanvas || typeof S.rps.peta.kanvas!=="object") S.rps.peta.kanvas = {kotak:[], panah:[]};
  if(!Array.isArray(S.rps.peta.kanvas.kotak)) S.rps.peta.kanvas.kotak = [];
  if(!Array.isArray(S.rps.peta.kanvas.panah)) S.rps.peta.kanvas.panah = [];
  if(!Array.isArray(S.rps.tugas)) S.rps.tugas = [];
  S.rps.tugas.forEach(t=>{
    if(!Array.isArray(t.subIds)) t.subIds=[];
    if(t.judul===undefined) t.judul = t.nama||"";
    if(t.bentukTugas===undefined) t.bentukTugas = t.metode||"";
    if(t.waktu===undefined) t.waktu = t.minggu? ("Minggu ke-"+t.minggu) : "";
    if(t.deskripsi===undefined) t.deskripsi = [t.tujuan,t.batasan].filter(Boolean).join("\n");
    if(t.metodePengerjaan===undefined) t.metodePengerjaan = t.cara||"";
    if(t.obyek===undefined) t.obyek = t.obyek||"";
    if(t.bentukLuaran===undefined) t.bentukLuaran = t.luaran||"";
    if(t.indikatorKriteria===undefined) t.indikatorKriteria = t.kriteria||"";
    if(t.jadwal===undefined) t.jadwal = t.jadwal||"";
    if(t.lain===undefined) t.lain = t.catatan||"";
    if(t.rujukan===undefined) t.rujukan = "";
  });
  S.asesmen.forEach(a=>{
    if(!a.kategori || ["Kuis/Tugas","Ujian","PjBL","Formatif"].includes(a.kategori)){
      a.kategori = /uts|uas|ujian|exam|kuis|quiz/i.test(a.nama||"")? "Tes Tertulis"
        : (/presentasi|seminar/i.test(a.nama||"")? "Unjuk Kerja"
        : (/project|pjbl|proyek|tugas|laporan/i.test(a.nama||"")? "Unjuk Kerja" : "Tes Tertulis"));
    }
    if(a.kelompok && !JENIS().includes(a.kelompok)) a.kelompok = "";
    if(a.maks===undefined || angka(a.maks)<=0) a.maks = 100;
    if(a.rata===undefined) a.rata = true;
    if(!a.subBobot || typeof a.subBobot!=="object") a.subBobot = {};
  });
  S.cpmk.forEach(c=>{
    if(c.rata===undefined) c.rata = true;
    if(!c.cplBobot || typeof c.cplBobot!=="object") c.cplBobot = {};
  });
  S.mahasiswa.forEach(m=>{
    if(m.perbaikan===undefined) m.perbaikan="";
    if(!m.nilaiPerbaikan || typeof m.nilaiPerbaikan!=="object") m.nilaiPerbaikan = {};
    if(m.tglPerbaikan===undefined) m.tglPerbaikan = "";
    else if(m.tglPerbaikan) m.tglPerbaikan = keISO(m.tglPerbaikan) || m.tglPerbaikan;
  });
  /* Preferensi pelaporan portofolio */
  if(!S.portofolio || typeof S.portofolio!=="object") S.portofolio = {sembunyikanPerbaikan:false};
  if(S.portofolio.sembunyikanPerbaikan===undefined) S.portofolio.sembunyikanPerbaikan = false;
  if(S.portofolio.orientasi!=="lanskap") S.portofolio.orientasi = "potret";
  delete S.portofolio.sembunyikanKatrolan;
  delete S.portofolio.sembunyikanKeaktifan;
  delete S.portofolio.rescaleBobot;
  /* Fitur konversi & katrolan keaktifan telah dihapus — buang sisa data impor lama */
  delete S.konversi; delete S.keaktifan; delete S.historiNilai;
  S.mahasiswa.forEach(m=>{ delete m.konversi; delete m.nilaiAsli; delete m.nilaiSoalAsli; delete m.keaktifan; });
  /* Sinkronkan nilai komponen dari rincian soal (bila ada) agar m.nilai konsisten */
  S.asesmen.forEach(a=>{
    if(komponenAdaSoal(a)) S.mahasiswa.forEach(m=>sinkronNilaiSoal(m, a));
  });
  if(S.evaluasi.maksPerbaikan===undefined) S.evaluasi.maksPerbaikan = "";   /* kosong = ikut batas kelulusan */
  if(S.evaluasi.perbaikanUbahAkhir===undefined) S.evaluasi.perbaikanUbahAkhir = true;
  S.subcpmk.forEach(s=>{ if(s.perbaikan===undefined) s.perbaikan=""; });
  S.asesmen.forEach(a=>{
    if(!Array.isArray(a.subIds)){
      const lama = Array.isArray(a.cpmkIds)? a.cpmkIds : [];
      a.subIds = S.subcpmk.filter(s=>lama.includes(s.cpmkId)).map(s=>s.id);
    }
    delete a.cpmkIds;
  });
}

function simpan(){
  try{ localStorage.setItem(KUNCI+(_portfolioId?":"+_portfolioId:""), JSON.stringify(S)); }
  catch(e){ memori = JSON.stringify(S); }
  segarkanNav();
  jadwalSimpanDB();
}
function muat(){
  try{
    const t = localStorage.getItem(KUNCI);
    if(t) S = Object.assign(dataAwal(), JSON.parse(t));
  }catch(e){ if(memori) S = JSON.parse(memori); }
  migrasi();
}

/* =========================================================
   LANGKAH / ALUR (mengikuti alur OBE: CPL → CPMK → Sub-CPMK
   → Rencana Asesmen → Nilai → Capaian → Evaluasi → Portofolio)
========================================================= */
const LANGKAH = [
  {id:"identitas", judul:"Identitas Mata Kuliah", ket:"Data MK, dosen, dan prodi"},
  {id:"cpl",       judul:"CPL", ket:"Capaian Pembelajaran Lulusan"},
  {id:"cpmk",      judul:"CPMK", ket:"Capaian MK & relasi ke CPL"},
  {id:"subcpmk",   judul:"Sub-CPMK", ket:"Kemampuan akhir tiap tahap"},
  {id:"asesmen",   judul:"Rencana Asesmen", ket:"Komponen nilai & bobot"},
  {id:"rps",       judul:"RPS", ket:"Rencana Pembelajaran Semester"},
  {id:"nilai",     judul:"Mahasiswa & Nilai", ket:"Peserta kelas dan skor"},
  {id:"capaian",   judul:"Capaian CPMK & CPL", ket:"Perhitungan otomatis"},
  {id:"evaluasi",  judul:"Evaluasi & RTL", ket:"Refleksi dan tindak lanjut"},
  {id:"portofolio",judul:"Generate Portofolio", ket:"Pratinjau & cetak PDF"},
];
let langkahAktif = 0;

function langkahTerisi(id){
  switch(id){
    case "identitas": return !!(S.identitas.mk && S.identitas.dosen);
    case "cpl": return S.cpl.length>0;
    case "cpmk": return S.cpmk.length>0;
    case "subcpmk": return S.subcpmk.length>0;
    case "asesmen": return S.asesmen.length>0;
    case "rps": return S.rps.minggu.length>0;
    case "nilai": return S.mahasiswa.length>0;
    case "capaian": return S.mahasiswa.length>0 && S.asesmen.length>0;
    case "evaluasi": return !!(S.evaluasi.hasilEvaluasi || S.evaluasi.rtl);
    default: return false;
  }
}
function segarkanNav(){
  const ol = document.getElementById("alurNav");
  ol.innerHTML = LANGKAH.map((l,i)=>`
    <li class="${i===langkahAktif?'aktif':''} ${langkahTerisi(l.id)?'terisi':''}">
      <button onclick="keLangkah(${i})">
        <span class="no-langkah">${langkahTerisi(l.id)?'✓':i+1}</span>
        <span class="label-langkah">${l.judul}<small>${l.ket}</small></span>
      </button>
    </li>`).join("");
}
function keLangkah(i){ langkahAktif = Math.max(0, Math.min(LANGKAH.length-1, i)); render(); window.scrollTo({top:0}); }

/* =========================================================
   UTIL
========================================================= */
const esc = s => String(s??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const angka = v => { const n = parseFloat(String(v).replace(",",".")); return isNaN(n)?0:n; };
const f1 = n => (Math.round(n*100)/100).toLocaleString("id-ID",{maximumFractionDigits:2});
const f2 = n => (n===null||n===undefined||isNaN(n))? "—" : Number(n).toLocaleString("id-ID",{minimumFractionDigits:2, maximumFractionDigits:2});
const b2 = n => Math.round(Number(n)*100)/100; // untuk Excel: dua desimal
function toast(pesan){
  const t = document.getElementById("toast");
  t.textContent = pesan; t.classList.add("tampil");
  clearTimeout(t._w); t._w = setTimeout(()=>t.classList.remove("tampil"), 2400);
}
function kakiNav(){
  const ada = i => i>=0 && i<LANGKAH.length;
  return `<div class="kaki-nav">
    <span>${ada(langkahAktif-1)?`<button class="tbl tbl-garis" onclick="keLangkah(${langkahAktif-1})">← ${LANGKAH[langkahAktif-1].judul}</button>`:""}</span>
    <span>${ada(langkahAktif+1)?`<button class="tbl tbl-utama" onclick="keLangkah(${langkahAktif+1})">${LANGKAH[langkahAktif+1].judul} →</button>`:""}</span>
  </div>`;
}
function kepala(no){
  const l = LANGKAH[no];
  const desk = {
    identitas:"Lengkapi identitas mata kuliah sebagaimana tercantum pada RPS. Data ini menjadi kop dan bagian identitas pada portofolio.",
    cpl:"Masukkan CPL (Capaian Pembelajaran Lulusan) yang dibebankan pada mata kuliah ini, sesuai kurikulum program studi.",
    cpmk:"Rumuskan CPMK (Capaian Pembelajaran Mata Kuliah) dan petakan setiap CPMK ke CPL yang didukungnya.",
    subcpmk:"Uraikan Sub-CPMK: kemampuan akhir yang direncanakan pada tiap tahap pembelajaran, dan kaitkan ke CPMK induknya.",
    asesmen:"Susun rencana asesmen: komponen penilaian (tugas, kuis, UTS, UAS, praktikum, dsb.), bobot, dan CPMK yang diukur. Total bobot harus 100%.",
    rps:"Susun Rencana Pembelajaran Semester: deskripsi mata kuliah, tujuan, materi kajian, pustaka, tata tertib, dan rincian rencana kegiatan per pekan. CPL, CPMK, Sub-CPMK, korelasi asesmen, dan kriteria kelulusan diambil otomatis dari data yang sudah Anda isi.",
    nilai:"Masukkan daftar mahasiswa peserta kelas beserta nilai tiap komponen (skala 0–100). Nilai akhir, huruf, serta capaian dihitung otomatis.",
    capaian:"Hasil perhitungan capaian CPMK dan CPL kelas berdasarkan nilai yang dimasukkan, beserta distribusi nilai akhir.",
    evaluasi:"Tuliskan refleksi pelaksanaan perkuliahan, hasil evaluasi ketercapaian, serta rencana tindak lanjut (RTL) untuk semester berikutnya.",
    portofolio:"Semua bagian dirangkai menjadi satu dokumen Portofolio Perkuliahan. Periksa pratinjau, lalu cetak ke PDF.",
  }[l.id];
  return `<header class="kepala-halaman">
    <div class="langkah-ke">Langkah ${no+1} dari ${LANGKAH.length}</div>
    <h2>${l.judul}</h2><p>${desk}</p></header>`;
}

/* =========================================================
   RENDER PER LANGKAH
========================================================= */
function render(){
  segarkanNav();
  const k = document.getElementById("konten");
  const id = LANGKAH[langkahAktif].id;
  const gambar = {identitas:rIdentitas, cpl:rCPL, cpmk:rCPMK, subcpmk:rSub, asesmen:rAsesmen, rps:rRPS,
                  nilai:rNilai, capaian:rCapaian, evaluasi:rEvaluasi, portofolio:rPortofolio}[id];
  k.innerHTML = kepala(langkahAktif) + gambar() + kakiNav();
  if(id==="asesmen") segarkanTotalBobot();
  if(id==="rps") segarkanBobotMinggu();
}

/* ---------- 1. Identitas ---------- */
function ubahIden(kunci, el){ S.identitas[kunci] = el.value; simpan(); }
function isian(kunci, label, ph="", tipe="text"){
  return `<div class="isian"><label for="id_${kunci}">${label}</label>
    <input type="${tipe}" id="id_${kunci}" value="${esc(S.identitas[kunci])}" placeholder="${ph}" oninput="ubahIden('${kunci}',this)"></div>`;
}
const DAFTAR_PRODI = [
  "S1 Matematika (Business Mathematics)",
  "S1 Teknologi Pangan (Food Business Technology)",
  "S1 Rekayasa Sistem Komputer (Artificial Intelligence and Robotics)",
  "S1 Rekayasa Perangkat Lunak (Digital Business Technology)",
  "S1 Desain Produk (Product Design Innovation)",
  "S1 Teknik Energi Terbarukan (Renewable Energy Engineering)"
];
function rIdentitas(){
  const i = S.identitas;
  return `
  <div class="kartu"><h3>Institusi</h3><div class="grid-3">
    ${isian("universitas","Perguruan Tinggi","Universitas Prasetiya Mulya")}
    ${isian("fakultas","Fakultas / Sekolah","STEM")}
    <div class="isian"><label for="id_prodi">Program Studi</label>
      <select id="id_prodi" onchange="ubahIden('prodi',this)">
        <option value="" ${!i.prodi?"selected":""}>— pilih program studi —</option>
        ${(DAFTAR_PRODI.includes(i.prodi)||!i.prodi? DAFTAR_PRODI : [i.prodi].concat(DAFTAR_PRODI)).map(p=>`<option ${i.prodi===p?"selected":""}>${esc(p)}</option>`).join("")}
      </select></div>
    ${isian("jenjang","Jenjang (baris sampul)","Sarjana Matematika")}
  </div>
  <div style="margin-top:14px; display:flex; gap:16px; align-items:center; flex-wrap:wrap">
    <div>
      <label style="font-size:.78rem; font-weight:600; color:var(--tinta-2); display:block; margin-bottom:5px">Logo untuk sampul</label>
      <button class="tbl tbl-garis" onclick="document.getElementById('fileLogo').click()">🖼 Pilih berkas logo</button>
      ${i.logo?`<button class="tbl tbl-garis" style="margin-left:6px" onclick="hapusLogo()">Hapus logo</button>`:""}
      <input type="file" id="fileLogo" accept="image/*" style="display:none" onchange="unggahLogo(this)">
    </div>
    ${i.logo?`<img src="${i.logo}" alt="Logo" style="height:76px; border:1px solid var(--garis); border-radius:8px; padding:6px; background:#fff">`
            :`<span style="font-size:.82rem; color:var(--tinta-2)">Belum ada logo — sampul tetap dicetak tanpa logo.</span>`}
  </div></div>
  <div class="kartu"><h3>Mata Kuliah</h3><div class="grid-3">
    ${isian("mk","Nama Mata Kuliah","Operation Research I")}
    ${isian("kode","Kode MK","MBSU2210")}
    ${isian("rumpun","Rumpun / Kelompok MK","MK Keahlian")}
    ${isian("sks","Bobot sks","3")}
    <div class="isian"><label for="id_semester">Semester</label>
      <select id="id_semester" onchange="ubahIden('semester',this)">
        ${["Ganjil","Genap","Pendek/Antara"].map(x=>`<option ${i.semester===x?"selected":""}>${x}</option>`).join("")}
      </select></div>
    ${isian("tahun","Tahun Akademik","2024/2025")}
    ${isian("kelas","Kelas / Rombel","A")}
  </div></div>
  <div class="kartu"><h3>Pengampu Mata Kuliah</h3>
    <div style="display:flex; gap:18px; flex-wrap:wrap; align-items:center; margin-bottom:14px">
      <label style="font-size:.86rem; font-weight:600">Model pengampuan:</label>
      <select style="width:auto" onchange="ubahModeTim(this)">
        <option value="tunggal" ${!i.modeTim?"selected":""}>Dosen tunggal</option>
        <option value="tim" ${i.modeTim?"selected":""}>Team teaching</option>
      </select>
      <span style="font-size:.82rem; color:var(--tinta-2)">Tanda tangan dokumen hanya oleh <b>koordinator / penanggung jawab</b> mata kuliah.</span>
    </div>
    ${!i.modeTim? `<div class="grid-2">
      ${isian("dosen","Dosen Pengampu (penanggung jawab)","Nama lengkap beserta gelar")}
      ${isian("nidn","NIDN / NIP","0322029701")}
    </div>`
    : `<table><thead><tr><th style="width:52px">PJ</th><th>Nama dosen (lengkap dengan gelar)</th><th style="width:170px">NIDN / NIP</th><th style="width:40px"></th></tr></thead>
      <tbody>${i.tim.map((t,ix)=>`
        <tr><td style="text-align:center"><input type="radio" name="pjTim" ${t.pj?"checked":""} title="Tetapkan sebagai koordinator/PJ" onchange="jadikanPJ(${ix})"></td>
        <td><input type="text" value="${esc(t.nama)}" placeholder="Nama dosen" oninput="ubahAnggota(${ix},'nama',this)"></td>
        <td><input type="text" value="${esc(t.nidn)}" placeholder="NIDN / NIP" oninput="ubahAnggota(${ix},'nidn',this)"></td>
        <td><button class="tbl-hapus" onclick="hapusAnggota(${ix})" title="Hapus">\u2715</button></td></tr>`).join("")}
      </tbody></table>
      <div style="margin-top:10px; display:flex; gap:10px; align-items:center; flex-wrap:wrap">
        <button class="tbl tbl-utama" onclick="tambahAnggota()">+ Tambah anggota tim</button>
        <span style="font-size:.82rem; color:var(--tinta-2)">Kolom <b>PJ</b> menandai koordinator; namanya yang muncul pada tanda tangan RPS, portofolio, dan RTM.</span>
      </div>`}
  </div>
  <div class="kartu"><h3>Pengesahan</h3><div class="grid-2">
    ${isian("kaprodi","Ketua Program Studi (untuk tanda tangan pengesahan)","")}
    ${isian("kaprodiNidn","NIDN / NIP Ketua Program Studi","")}
  </div></div>`;
}
function unggahLogo(input){
  const f = input.files[0]; if(!f) return;
  if(f.size > 1.5*1024*1024) { input.value=""; return toast("Logo terlalu besar (maks 1,5 MB). Perkecil gambarnya dahulu."); }
  const r = new FileReader();
  r.onload = () => { S.identitas.logo = r.result; simpan(); render(); toast("Logo tersimpan"); };
  r.readAsDataURL(f); input.value = "";
}
function hapusLogo(){ S.identitas.logo = ""; simpan(); render(); }

/* ---------- 2. CPL ---------- */
function tambahCPL(){ S.cpl.push({id:"CPL "+(S.cpl.length+1), deskripsi:""}); simpan(); render(); }
function hapusCPL(ix){
  const kode = S.cpl[ix].id;
  S.cpl.splice(ix,1);
  S.cpmk.forEach(c=> c.cplIds = c.cplIds.filter(x=>x!==kode));
  simpan(); render();
}
function ubahCPL(ix, kunci, el){ S.cpl[ix][kunci] = el.value; simpan(); }
function rCPL(){
  if(!S.cpl.length) return `<div class="kosong">Belum ada CPL. Tambahkan CPL yang dibebankan pada mata kuliah ini.<br><br>
    <button class="tbl tbl-utama" onclick="tambahCPL()">+ Tambah CPL</button></div>`;
  return `<div class="kartu"><table>
    <thead><tr><th style="width:110px">Kode</th><th>Deskripsi CPL</th><th style="width:40px"></th></tr></thead>
    <tbody>${S.cpl.map((c,ix)=>`
      <tr><td><input type="text" value="${esc(c.id)}" oninput="ubahCPL(${ix},'id',this)" aria-label="Kode CPL"></td>
      <td><textarea oninput="ubahCPL(${ix},'deskripsi',this)" placeholder="Mampu ..." aria-label="Deskripsi CPL">${esc(c.deskripsi)}</textarea></td>
      <td><button class="tbl-hapus" title="Hapus" onclick="hapusCPL(${ix})">✕</button></td></tr>`).join("")}
    </tbody></table>
    <div style="margin-top:12px"><button class="tbl tbl-utama" onclick="tambahCPL()">+ Tambah CPL</button></div></div>`;
}

/* ---------- 3. CPMK ---------- */
function tambahCPMK(){ S.cpmk.push({id:"CPMK "+(S.cpmk.length+1), deskripsi:"", cplIds:[], rata:true, cplBobot:{}}); simpan(); render(); }
function hapusCPMK(ix){
  const kode = S.cpmk[ix].id;
  S.cpmk.splice(ix,1);
  S.subcpmk.forEach(s=>{ if(s.cpmkId===kode) s.cpmkId=""; });
  simpan(); render();
}
function ubahCPMK(ix, kunci, el){
  const lama = S.cpmk[ix].id;
  S.cpmk[ix][kunci] = el.value;
  if(kunci==="id") S.subcpmk.forEach(s=>{ if(s.cpmkId===lama) s.cpmkId=el.value; });
  simpan();
}
function centangCPMK(ix, kode, el){
  const arr = S.cpmk[ix].cplIds;
  el.checked ? (arr.includes(kode)||arr.push(kode)) : S.cpmk[ix].cplIds = arr.filter(x=>x!==kode);
  simpan(); render();
}
function ubahModeCPMK(ix, el){
  const c = S.cpmk[ix];
  if(!c.cplBobot || typeof c.cplBobot!=="object") c.cplBobot = {};
  c.rata = el.value==="rata"; simpan(); render();
}
function ubahBobotCPL(ix, kode, el){
  const c = S.cpmk[ix];
  if(!c.cplBobot || typeof c.cplBobot!=="object") c.cplBobot = {};
  c.cplBobot[kode] = angka(el.value); simpan();
  const t = document.getElementById("tbC"+ix);
  if(t){ const tot = totalBobotCpl(S.cpmk[ix]);
    t.innerHTML = `total <b>${f1(tot)}%</b>/100% ${tot>100?'<span class="lencana gagal">melebihi</span>':(tot===100?'<span class="lencana capai">pas</span>':"")}`; }
}
function rCPMK(){
  if(!S.cpl.length) return `<div class="peringatan">Isi dahulu <b>CPL</b> pada langkah 2 agar CPMK dapat dipetakan.</div>`;
  if(!S.cpmk.length) return `<div class="kosong">Belum ada CPMK.<br><br><button class="tbl tbl-utama" onclick="tambahCPMK()">+ Tambah CPMK</button></div>`;
  return `<div class="info">Kontribusi CPMK ke tiap CPL dapat dibagi <b>rata-rata</b> atau diberi <b>bobot manual</b> (total maksimal 100% per CPMK). Bobot ini dipakai saat menghitung capaian CPL.</div>
  <div class="kartu"><table>
    <thead><tr><th style="width:105px">Kode</th><th>Deskripsi CPMK</th><th style="width:300px">Mendukung CPL</th><th style="width:40px"></th></tr></thead>
    <tbody>${S.cpmk.map((c,ix)=>{
      const rata = c.rata!==false;
      const tot = totalBobotCpl(c);
      return `
      <tr><td><input type="text" value="${esc(c.id)}" oninput="ubahCPMK(${ix},'id',this)" aria-label="Kode CPMK"></td>
      <td><textarea oninput="ubahCPMK(${ix},'deskripsi',this)" placeholder="Mahasiswa mampu ...">${esc(c.deskripsi)}</textarea></td>
      <td>
        <div class="ceklis">${S.cpl.map(p=>`
          <label title="${esc(p.deskripsi)}"><input type="checkbox" ${c.cplIds.includes(p.id)?"checked":""} onchange="centangCPMK(${ix},'${esc(p.id)}',this)">${esc(p.id)}${!rata&&c.cplIds.includes(p.id)?`
            <input type="number" min="0" max="100" step="0.5" value="${angka(c.cplBobot[p.id])||0}" style="width:58px;padding:2px 5px;margin-left:2px" title="Bobot ${esc(p.id)} (%)" onclick="event.stopPropagation()" oninput="ubahBobotCPL(${ix},'${esc(p.id)}',this)">%`:""}</label>`).join("")}
        </div>
        <div style="margin-top:6px; display:flex; gap:10px; align-items:center; font-size:.78rem; color:var(--tinta-2)">
          <select style="width:auto; font-size:.78rem; padding:3px 6px" onchange="ubahModeCPMK(${ix},this)">
            <option value="rata" ${rata?"selected":""}>Bagi rata-rata</option>
            <option value="manual" ${!rata?"selected":""}>Bobot manual</option>
          </select>
          ${rata? (c.cplIds.length? `= ${f1(100/c.cplIds.length)}% per CPL` : "")
                : `<span id="tbC${ix}">total <b>${f1(tot)}%</b>/100% ${tot>100?'<span class="lencana gagal">melebihi</span>':(tot===100?'<span class="lencana capai">pas</span>':"")}</span>`}
        </div>
      </td>
      <td><button class="tbl-hapus" title="Hapus" onclick="hapusCPMK(${ix})">✕</button></td></tr>`;}).join("")}
    </tbody></table>
    <div style="margin-top:12px"><button class="tbl tbl-utama" onclick="tambahCPMK()">+ Tambah CPMK</button></div></div>`;
}

/* ---------- 4. Sub-CPMK ---------- */
function tambahSub(){ S.subcpmk.push({id:"Sub-CPMK "+(S.subcpmk.length+1), deskripsi:"", cpmkId:S.cpmk[0]?S.cpmk[0].id:"", perbaikan:""}); simpan(); render(); }
function hapusSub(ix){
  const kode = S.subcpmk[ix].id;
  S.subcpmk.splice(ix,1);
  S.asesmen.forEach(a=>{
    a.subIds = a.subIds.filter(x=>x!==kode);
    (a.soal||[]).forEach(s=>{ if(Array.isArray(s.subIds)) s.subIds = s.subIds.filter(x=>x!==kode); });
  });
  simpan(); render();
}
function ubahSub(ix, kunci, el){
  const lama = S.subcpmk[ix].id;
  S.subcpmk[ix][kunci] = el.value;
  if(kunci==="id") S.asesmen.forEach(a=>{
    a.subIds = a.subIds.map(x=> x===lama? el.value : x);
    (a.soal||[]).forEach(s=>{ if(Array.isArray(s.subIds)) s.subIds = s.subIds.map(x=> x===lama? el.value : x); });
  });
  simpan();
}
function rSub(){
  if(!S.cpmk.length) return `<div class="peringatan">Isi dahulu <b>CPMK</b> pada langkah 3 agar Sub-CPMK dapat dikaitkan.</div>`;
  if(!S.subcpmk.length) return `<div class="kosong">Belum ada Sub-CPMK.<br><br><button class="tbl tbl-utama" onclick="tambahSub()">+ Tambah Sub-CPMK</button></div>`;
  return `<div class="kartu"><table>
    <thead><tr><th style="width:135px">Induk CPMK</th><th style="width:125px">Kode</th><th>Kemampuan akhir yang direncanakan</th><th style="width:40px"></th></tr></thead>
    <tbody>${S.subcpmk.map((s,ix)=>{
      const c = S.cpmk.find(x=>x.id===s.cpmkId);
      return `
      <tr><td><select title="${esc(c?c.deskripsi:"")}" onchange="ubahSub(${ix},'cpmkId',this)">
        ${S.cpmk.map(cc=>`<option title="${esc(cc.deskripsi)}" ${s.cpmkId===cc.id?"selected":""}>${esc(cc.id)}</option>`).join("")}</select></td>
      <td><input type="text" value="${esc(s.id)}" oninput="ubahSub(${ix},'id',this)"></td>
      <td><textarea oninput="ubahSub(${ix},'deskripsi',this)" placeholder="Mahasiswa mampu menerapkan ...">${esc(s.deskripsi)}</textarea></td>
      <td><button class="tbl-hapus" onclick="hapusSub(${ix})" title="Hapus">\u2715</button></td></tr>`;}).join("")}
    </tbody></table>
    <div style="margin-top:12px"><button class="tbl tbl-utama" onclick="tambahSub()">+ Tambah Sub-CPMK</button></div></div>`;
}

/* ---------- 5. Rencana asesmen (dipetakan ke Sub-CPMK) ---------- */
/* ---------- Pengelompokan komponen: Assignment / UTS / UAS ---------- */
/* Jenis asesmen DINAMIS — dikelola pengguna, disimpan di S.kelompok.jenis */
function JENIS(){ return Array.isArray(S.kelompok.jenis)? S.kelompok.jenis : []; }
let bukaPanelKelompok = null;
/* Tebak kelompok dari nama komponen (untuk data lama) */
function tebakKelompok(nama){
  const t = String(nama||"").trim(), J = JENIS();
  const cari = re => J.find(k=>re.test(k)) || "";
  if(/^uts|tengah semester|mid/i.test(t)) return cari(/uts/i);
  if(/^uas|akhir semester|final/i.test(t)) return cari(/uas/i);
  if(/kuis|quiz/i.test(t)) return cari(/quiz|kuis/i);
  if(/presentasi|present/i.test(t)) return cari(/present/i);
  if(/project|proyek|pjbl/i.test(t)) return cari(/project|proyek/i);
  if(/essay|esai/i.test(t)) return cari(/essay|esai/i);
  if(/case|kasus/i.test(t)) return cari(/case|kasus/i);
  return cari(/assignment|tugas/i) || J[0] || "";
}
function bobotKelompok(nama){ return angka((S.kelompok.bobot||{})[nama])||0; }
function totalBobotKelompok(){ return JENIS().reduce((t,k)=>t+bobotKelompok(k),0); }
/* Bobot kelompok yang benar-benar terpakai = jumlah bobot komponen anggotanya */
function bobotKelompokAktual(nama){
  return S.asesmen.filter(a=>a.kelompok===nama).reduce((t,a)=>t+angka(a.bobot),0);
}
function anggotaKelompok(nama){ return S.asesmen.filter(a=>a.kelompok===nama); }
/* Bobot sebuah Sub-CPMK di dalam satu kelompok (jumlah andil komponen anggota kelompok) */
function bobotSubDiKelompok(subId, nama){
  return anggotaKelompok(nama).reduce((t,a)=>t+bobotAsSub(a,subId),0);
}
/* ===========================================================
   RINCIAN SOAL PER KOMPONEN — satu komponen (mis. UAS) dapat dipecah
   menjadi beberapa soal dengan skor maksimum masing-masing. Nilai mentah
   mahasiswa per soal dikonversi ke skala 0-100 pada tingkat komponen:
       nilai komponen = (Σ skor mentah) / (Σ skor maks) × 100
   Bobot tiap soal terhadap nilai akhir = (maks soal / Σ maks) × bobot komponen.
   Nilai komponen hasil (m.nilai[a.id]) menjadi sumber kebenaran untuk semua
   perhitungan Sub-CPMK/CPMK/CPL — tidak ada perubahan di hilir.
   =========================================================== */
function komponenAdaSoal(a){ return a && Array.isArray(a.soal) && a.soal.length>0; }
function totalMaksSoal(a){ return (a.soal||[]).reduce((t,s)=>t+(angka(s.maks)||0),0); }
/* Bobot satu soal terhadap nilai akhir (dari bobot komponen) */
function bobotSoal(a, soal){
  const tot = totalMaksSoal(a);
  return tot>0 ? (angka(soal.maks)/tot)*angka(a.bobot) : 0;
}
/* Hitung nilai komponen (0-100) dari skor mentah per soal. undefined bila belum ada skor. */
function hitungNilaiDariSoal(m, a){
  if(!komponenAdaSoal(a)) return undefined;
  const totMaks = totalMaksSoal(a);
  if(totMaks<=0) return undefined;
  const ns = (m.nilaiSoal && m.nilaiSoal[a.id]) || {};
  let ada=false, jml=0;
  a.soal.forEach(s=>{
    const raw = ns[s.id];
    if(raw!==undefined && raw!==null && raw!==""){ ada=true; jml += angka(raw); }
  });
  if(!ada) return undefined;
  return Math.round((jml/totMaks)*100*100)/100;
}
/* Tulis ulang m.nilai[a.id] dari skor soal (dipanggil tiap kali skor soal diubah) */
function sinkronNilaiSoal(m, a){
  const v = hitungNilaiDariSoal(m, a);
  if(v===undefined) delete m.nilai[a.id];
  else m.nilai[a.id] = v;
}
/* Skor satu soal untuk seorang mahasiswa pada skala 0-100 (raw/maks × 100). undefined bila kosong. */
function skorSoal(m, a, s){
  const raw = (m.nilaiSoal && m.nilaiSoal[a.id]) ? m.nilaiSoal[a.id][s.id] : undefined;
  if(raw===undefined||raw===null||raw==="") return undefined;
  const maks = angka(s.maks);
  if(maks<=0) return undefined;
  return (angka(raw)/maks)*100;
}
/* Bobot satu soal terhadap satu Sub-CPMK (soal dibagi rata ke Sub-CPMK yang dipetakan) */
function bobotSoalAsSub(a, s, subId){
  const ids = Array.isArray(s.subIds)? s.subIds : [];
  if(!ids.includes(subId) || ids.length===0) return 0;
  return bobotSoal(a, s) / ids.length;
}
/* Himpunan Sub-CPMK yang diukur sebuah komponen — dari soal bila ada rincian soal, selain itu dari komponen */
function subIdsAsesmen(a){
  if(komponenAdaSoal(a)){
    const set = new Set();
    a.soal.forEach(s=> (Array.isArray(s.subIds)?s.subIds:[]).forEach(id=>set.add(id)));
    return [...set];
  }
  return Array.isArray(a.subIds)? a.subIds : [];
}
/* Nilai komponen mentah (0-100) untuk seorang mahasiswa; undefined bila kosong. */
function nilaiKomp(m, aid){
  const raw = m.nilai[aid];
  return (raw===undefined||raw===null||raw==="")? undefined : angka(raw);
}
/* Nilai satu kelompok untuk seorang mahasiswa, diskalakan ke 0-100.
   nilaiKelompokMhs(m,k)      -> setelah katrolan & asesmen perbaikan
   nilaiKelompokMhs(m,k,true) -> nilai awal (setelah katrolan, sebelum perbaikan) */
function nilaiKelompokMhs(m, nama, mentah){
  let jml = 0, bobot = 0;
  anggotaKelompok(nama).forEach(a=>{
    const w = angka(a.bobot);
    if(w<=0) return;
    const vB = nilaiKomp(m, a.id);
    jml += (vB===undefined?0:vB) * w; bobot += w;
  });
  if(bobot<=0) return null;
  const awal = jml/bobot;
  if(mentah || S.evaluasi.perbaikanUbahAkhir===false) return awal;
  /* kenaikan hasil perbaikan yang menjadi andil kelompok ini */
  let delta = 0;
  S.subcpmk.forEach(s=>{
    const a0 = capaianSubMhs(m, s.id, true), a1 = capaianSubMhs(m, s.id);
    if(a0!==null && a1!==null && a1>a0) delta += (a1-a0) * bobotSubDiKelompok(s.id, nama) / bobot;
  });
  return Math.min(100, awal + delta);
}
/* Rata-rata kelas untuk satu kelompok */
function rataKelompok(nama){
  const v = S.mahasiswa.map(m=>nilaiKelompokMhs(m,nama)).filter(x=>x!==null);
  return v.length? v.reduce((a,b)=>a+b,0)/v.length : null;
}

function totalMaksKelompok(nama){ return anggotaKelompok(nama).reduce((t,a)=>t+(angka(a.maks)||0),0); }
/* Bobot tiap komponen = bobot kelompok x (skor maksimum komponen / total skor maksimum kelompok) */
function hitungBobotOtomatis(){
  if(!S.kelompok.aktif) return;
  JENIS().forEach(k=>{
    const anggota = anggotaKelompok(k), totalMaks = totalMaksKelompok(k);
    anggota.forEach(a=>{
      a.bobot = totalMaks>0 ? bulat2(bobotKelompok(k) * (angka(a.maks)||0) / totalMaks) : 0;
    });
  });
  S.asesmen.filter(a=>!JENIS().includes(a.kelompok)).forEach(a=>{ /* di luar kelompok: bobot tetap manual */ });
  simpan();
}
const bulat2 = v => Math.round(v*100)/100;
function ubahAktifKelompok(el){
  S.kelompok.aktif = el.checked;
  if(S.kelompok.aktif){
    S.asesmen.forEach(a=>{ if(!JENIS().includes(a.kelompok)) a.kelompok = tebakKelompok(a.nama); });
    hitungBobotOtomatis();
  }
  simpan(); renderJagaPosisi();
}
function ubahBobotKelompok(nama, el){
  S.kelompok.bobot[nama] = angka(el.value);
  hitungBobotOtomatis(); simpan(); renderJagaPosisi();
}
function ubahKelompokKomponen(ix, el){
  const a = S.asesmen[ix];
  a.kelompok = el.value;
  a.kelompokManual = (el.value !== tebakKelompok(a.nama));   /* sama dengan tebakan = tetap otomatis */
  hitungBobotOtomatis(); simpan(); renderJagaPosisi();
}
function ubahMaksKomponen(ix, el){
  S.asesmen[ix].maks = angka(el.value);
  hitungBobotOtomatis(); simpan(); renderJagaPosisi();
}
function samakanMaks(nama){
  const anggota = anggotaKelompok(nama);
  if(!anggota.length){ toast("Belum ada komponen pada kelompok "+nama); return; }
  anggota.forEach(a=>a.maks = 100);
  hitungBobotOtomatis(); simpan(); renderJagaPosisi();
  toast("Skor maksimum kelompok "+nama+" disamakan \u2014 bobot dibagi rata");
}
function tambahJenis(){
  const n = (prompt("Nama jenis asesmen baru (mis. Portfolio, Lab Report):","")||"").trim();
  if(!n) return;
  if(JENIS().includes(n)){ toast("Jenis sudah ada"); return; }
  S.kelompok.jenis.push(n); simpan(); render();
}
function hapusJenis(nama){
  const pakai = S.asesmen.filter(a=>a.kelompok===nama).length;
  if(pakai){ toast(`Tidak bisa dihapus: ${pakai} komponen masih memakai "${nama}"`); return; }
  if(!confirm(`Hapus jenis asesmen "${nama}"?`)) return;
  S.kelompok.jenis = JENIS().filter(k=>k!==nama);
  delete S.kelompok.bobot[nama]; simpan(); render();
}
function ubahJenisNama(lama, el){
  const baru = el.value.trim();
  if(!baru || baru===lama) return;
  if(JENIS().includes(baru)){ toast("Nama jenis sudah dipakai"); el.value = lama; return; }
  S.kelompok.jenis = JENIS().map(k=>k===lama? baru : k);
  if(S.kelompok.bobot[lama]!==undefined){ S.kelompok.bobot[baru] = S.kelompok.bobot[lama]; delete S.kelompok.bobot[lama]; }
  S.asesmen.forEach(a=>{ if(a.kelompok===lama) a.kelompok = baru; });
  simpan(); render();
}
function panelKelompok(){
  const aktif = S.kelompok.aktif, tk = totalBobotKelompok();
  return `<div class="kartu">
    <h3>Jenis Asesmen (dinamis)</h3>
    <p style="font-size:.84rem; color:var(--tinta-2); margin-bottom:10px">Kelola jenis asesmen yang tersedia untuk mata kuliah ini. Tidak ada jenis yang dipatok — tambah, ubah, atau hapus sesuai kebutuhan prodi.</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:6px">
      ${JENIS().map(k=>`<span class="kode-tag biru" style="display:inline-flex; align-items:center; gap:6px; padding:3px 6px">
        <input type="text" value="${esc(k)}" onchange="ubahJenisNama('${esc(k)}',this)" style="border:none; background:transparent; width:${Math.max(70,k.length*9)}px; font-weight:700; color:var(--biru-2); padding:0">
        <button class="tbl-hapus" style="padding:0 4px; font-size:.9rem" title="Hapus jenis" onclick="hapusJenis('${esc(k)}')">×</button></span>`).join("") || "<i style='color:var(--tinta-2)'>Belum ada jenis asesmen.</i>"}
    </div>
    <button class="tbl tbl-garis" style="padding:4px 10px; font-size:.78rem" onclick="tambahJenis()">+ Tambah jenis</button>
  </div>
  <div class="kartu">
    <label style="display:flex; gap:9px; align-items:center; font-weight:700; color:var(--biru); font-size:.95rem; cursor:pointer">
      <input type="checkbox" ${aktif?"checked":""} onchange="ubahAktifKelompok(this)">
      Kelompokkan komponen ke jenis asesmen di atas dan hitung bobotnya otomatis</label>
    <p style="font-size:.84rem; color:var(--tinta-2); margin:9px 0 0">
      Tetapkan bobot tiap jenis (total 100%), lalu isi <b>skor maksimum</b> tiap komponen.
      Bobot komponen dihitung sendiri: <i>bobot jenis \u00d7 (skor maks komponen \u00f7 total skor maks jenisnya)</i>.</p>
    ${aktif? `<div style="display:flex; gap:14px; flex-wrap:wrap; align-items:flex-end; margin-top:14px">
      ${JENIS().map(k=>`<div class="isian" style="width:200px">
        <label>Bobot ${esc(k)} (%)</label>
        <div style="display:flex; gap:6px; align-items:center">
          <input type="number" min="0" max="100" step="0.5" value="${bobotKelompok(k)}" data-fokus="bk-${esc(k)}" oninput="ubahBobotKelompok('${esc(k)}',this)">
          <button class="tbl tbl-garis" style="padding:6px 9px; font-size:.76rem; white-space:nowrap" title="Samakan skor maksimum semua komponen ${esc(k)}" onclick="samakanMaks('${esc(k)}')">bagi rata</button>
        </div>
        <small style="color:var(--tinta-2)">${anggotaKelompok(k).length} komponen \u00b7 total skor maks ${f1(totalMaksKelompok(k))}</small>
      </div>`).join("")}
      <div style="margin-left:auto; align-self:center; font-size:.86rem">Total: <b>${f1(tk)}%</b>
        ${tk===100?'<span class="lencana capai">pas 100%</span>':'<span class="lencana gagal">harus 100%</span>'}</div>
    </div>`:""}
  </div>`;
}
function tambahAsesmen(){
  S.asesmen.push({id:"A"+Date.now(), nama:"", bobot:0, subIds:[], kategori:SARAN_KATEGORI[0], rata:true, subBobot:{},
                  kelompok: S.kelompok.aktif? (JENIS()[0]||"") : "", kelompokManual:false, maks:100, soal:[]});
  hitungBobotOtomatis(); simpan(); render();
}
function hapusAsesmen(ix){
  const id = S.asesmen[ix].id;
  S.asesmen.splice(ix,1);
  S.mahasiswa.forEach(m=>{ delete m.nilai[id]; if(m.nilaiSoal) delete m.nilaiSoal[id]; });
  simpan(); render();
}
function ubahAsesmen(ix, kunci, el){
  const a = S.asesmen[ix];
  a[kunci] = kunci==="bobot"? angka(el.value) : el.value;
  /* Kelompok terisi otomatis dari nama komponen, kecuali sudah ditetapkan manual oleh dosen */
  if(kunci==="nama" && S.kelompok.aktif && !a.kelompokManual){
    const tebakan = tebakKelompok(a.nama);
    if(tebakan!==a.kelompok){
      a.kelompok = tebakan; hitungBobotOtomatis(); simpan(); renderJagaPosisi(); return;
    }
  }
  simpan(); segarkanTotalBobot(); if(kunci==="bobot") segarkanBobotBaris(ix);
}
function ubahModeAsesmen(ix, el){
  const a = S.asesmen[ix];
  if(!a.subBobot || typeof a.subBobot!=="object") a.subBobot = {};
  a.rata = el.value==="rata"; simpan(); render();
}
function ubahBobotSub(ix, sid, el){
  const a = S.asesmen[ix];
  if(!a.subBobot || typeof a.subBobot!=="object") a.subBobot = {};
  a.subBobot[sid] = angka(el.value); simpan(); segarkanBobotBaris(ix);
}
function segarkanBobotBaris(ix){
  const el = document.getElementById("tbA"+ix); if(!el) return;
  const a = S.asesmen[ix], tot = totalBobotSub(a), maks = angka(a.bobot);
  el.innerHTML = `terpakai <b>${f1(tot)}%</b>/${f1(maks)}% ${tot>maks?'<span class="lencana gagal">melebihi</span>':(tot===maks&&maks>0?'<span class="lencana capai">pas</span>':"")}`;
}
function centangAsesmen(ix, kode, el){
  const arr = S.asesmen[ix].subIds;
  el.checked ? (arr.includes(kode)||arr.push(kode)) : S.asesmen[ix].subIds = arr.filter(x=>x!==kode);
  simpan(); render();
}
function cpmkDariAsesmen(a){
  const set = new Set();
  subIdsAsesmen(a).forEach(sid=>{ const s = S.subcpmk.find(x=>x.id===sid); if(s&&s.cpmkId) set.add(s.cpmkId); });
  return [...set];
}

/* ---------- Rincian Soal per Komponen (modal) ---------- */
let _soalAktif = null, _soalMode = "definisi";
function bukaEditorSoal(aid){ _soalAktif = aid; _soalMode = "definisi"; segarkanSoalModal(); document.getElementById("soalLatar").classList.add("tampil"); }
function bukaInputSoal(aid){ _soalAktif = aid; _soalMode = "input"; segarkanSoalModal(); document.getElementById("soalLatar").classList.add("tampil"); }
function tutupSoal(){
  const perlu = _soalAktif;
  document.getElementById("soalLatar").classList.remove("tampil");
  _soalAktif = null;
  if(perlu) render();   /* refresh tabel utama agar nilai komponen ter-update */
}
function segarkanSoalModal(){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a) return;
  document.getElementById("soalJudul").textContent =
    (_soalMode==="definisi"? "Rincian soal — " : "Input nilai per soal — ") + (a.nama||"Komponen");
  document.getElementById("soalIsi").innerHTML = _soalMode==="definisi"? htmlDefinisiSoal(a) : htmlInputSoal(a);
}
function tambahSoal(){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a) return;
  if(!Array.isArray(a.soal)) a.soal = [];
  a.soal.push({id:"S"+Date.now()+"_"+a.soal.length, nama:"Soal "+(a.soal.length+1), maks:10, subIds:[]});
  S.mahasiswa.forEach(m=>sinkronNilaiSoal(m,a));
  simpan(); segarkanSoalModal();
}
function toggleSubSoal(si, subId, el){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a||!a.soal[si]) return;
  if(!Array.isArray(a.soal[si].subIds)) a.soal[si].subIds = [];
  const arr = a.soal[si].subIds;
  if(el.checked){ if(!arr.includes(subId)) arr.push(subId); }
  else { a.soal[si].subIds = arr.filter(x=>x!==subId); }
  simpan();
  const cel = document.getElementById("cpmkSoal"+si);
  if(cel){ const cs = cpmkDariSoal(a.soal[si]); cel.textContent = cs.length? cs.join(", ") : "—"; }
}
function cpmkDariSoal(s){
  const set = new Set();
  (Array.isArray(s.subIds)?s.subIds:[]).forEach(sid=>{ const x=S.subcpmk.find(y=>y.id===sid); if(x&&x.cpmkId) set.add(x.cpmkId); });
  return [...set];
}
function hapusSoal(si){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a||!a.soal[si]) return;
  const sid = a.soal[si].id;
  a.soal.splice(si,1);
  S.mahasiswa.forEach(m=>{ if(m.nilaiSoal && m.nilaiSoal[a.id]) delete m.nilaiSoal[a.id][sid]; sinkronNilaiSoal(m,a); });
  simpan(); segarkanSoalModal();
}
function ubahSoalNama(si, el){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a||!a.soal[si]) return;
  a.soal[si].nama = el.value; simpan();
}
function ubahSoalMaks(si, el){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a||!a.soal[si]) return;
  a.soal[si].maks = Math.max(0, angka(el.value));
  S.mahasiswa.forEach(m=>sinkronNilaiSoal(m,a));
  simpan(); segarkanBobotSoal(a);
}
function segarkanBobotSoal(a){
  a.soal.forEach((s,si)=>{ const el = document.getElementById("bobotSoal"+si); if(el) el.textContent = f2(bobotSoal(a,s))+"%"; });
  const tm = document.getElementById("totMaksSoal"); if(tm) tm.textContent = f1(totalMaksSoal(a));
}
function hapusSemuaSoal(){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a) return;
  if(!confirm("Hapus semua rincian soal untuk komponen ini? Nilai komponen kembali diisi manual (0-100); nilai terakhir dipertahankan sebagai titik awal.")) return;
  a.soal = [];
  S.mahasiswa.forEach(m=>{ if(m.nilaiSoal) delete m.nilaiSoal[a.id]; });
  simpan(); segarkanSoalModal();
}
function ubahSkorSoal(mix, soalId, el){
  const a = S.asesmen.find(x=>x.id===_soalAktif); if(!a) return;
  const m = S.mahasiswa[mix]; if(!m) return;
  if(!m.nilaiSoal[a.id]) m.nilaiSoal[a.id] = {};
  const soal = a.soal.find(s=>s.id===soalId);
  const maks = soal? angka(soal.maks) : 0;
  if(el.value===""){ delete m.nilaiSoal[a.id][soalId]; }
  else {
    const v = angka(el.value), clamped = Math.max(0, Math.min(maks, v));
    m.nilaiSoal[a.id][soalId] = clamped;
    if(clamped!==v) el.value = clamped;
  }
  sinkronNilaiSoal(m, a);
  simpan();
  const cel = document.getElementById("nilaiSoalMhs"+mix);
  if(cel){ const nv = hitungNilaiDariSoal(m,a); cel.textContent = nv===undefined? "—" : f2(nv); }
  /* Perbarui padanan 0-100 soal ini */
  const sp = document.getElementById("soal100_"+mix+"_"+soalId);
  if(sp && soal){ const sc = skorSoal(m, a, soal); sp.textContent = sc===undefined? "" : "= "+f1(sc); }
}
function htmlDefinisiSoal(a){
  const totBobot = a.soal.reduce((t,s)=>t+bobotSoal(a,s),0);
  const adaSub = S.subcpmk.length>0;
  const baris = a.soal.map((s,si)=>{
    const cs = cpmkDariSoal(s);
    const selSub = adaSub
      ? `<div class="ceklis">${S.subcpmk.map(sc=>`<label title="${esc(sc.deskripsi)}" style="font-size:.74rem; padding:2px 7px 2px 6px"><input type="checkbox" ${(s.subIds||[]).includes(sc.id)?"checked":""} onchange="toggleSubSoal(${si},'${esc(sc.id)}',this)">${esc(sc.id.replace(/Sub-?CPMK\s*/i,"S"))}</label>`).join("")}</div>
         <div style="font-size:.72rem; color:var(--tinta-2); margin-top:3px">CPMK: <span id="cpmkSoal${si}">${cs.length?cs.join(", "):"—"}</span></div>`
      : `<small style="color:var(--tinta-2)">Belum ada Sub-CPMK</small>`;
    return `
    <tr>
      <td style="width:34px;text-align:center;vertical-align:top;padding-top:12px">${si+1}</td>
      <td style="vertical-align:top;padding-top:9px"><input type="text" value="${esc(s.nama)}" placeholder="Soal ${si+1}" oninput="ubahSoalNama(${si},this)" style="width:100%"></td>
      <td style="width:92px;vertical-align:top;padding-top:9px"><input type="number" min="0" step="0.5" value="${s.maks}" oninput="ubahSoalMaks(${si},this)" style="width:100%; text-align:center"></td>
      <td style="width:92px; text-align:center;vertical-align:top;padding-top:12px"><b id="bobotSoal${si}">${f2(bobotSoal(a,s))}%</b></td>
      <td style="min-width:240px;vertical-align:top;padding-top:8px">${selSub}</td>
      <td style="width:34px;vertical-align:top;padding-top:9px"><button class="tbl-hapus" onclick="hapusSoal(${si})" title="Hapus soal">✕</button></td>
    </tr>`;
  }).join("");
  const takTerpeta = a.soal.filter(s=>!(s.subIds||[]).length).length;
  return `
  <p style="font-size:.86rem; color:var(--tinta-2); margin-bottom:12px">
    Pecah komponen <b>${esc(a.nama||"ini")}</b> (bobot ${f1(a.bobot)}%) menjadi beberapa soal dengan skor maksimum masing-masing,
    dan petakan <b>tiap soal ke Sub-CPMK</b> yang diukurnya. Sistem menghitung bobot tiap soal terhadap nilai akhir dan
    mengkonversi skor mentah ke skala 0-100: <code>nilai komponen = (Σ skor mentah ÷ Σ skor maks) × 100</code>.
    Capaian Sub-CPMK dihitung dari skor soal yang dipetakan ke Sub-CPMK tsb.</p>
  ${a.soal.length? `<table><thead><tr><th style="width:34px">No</th><th>Nama soal</th><th style="width:92px">Skor maks</th><th style="width:92px">Bobot akhir</th><th style="min-width:240px">Mengukur Sub-CPMK</th><th style="width:34px"></th></tr></thead>
    <tbody>${baris}</tbody>
    <tfoot><tr style="font-weight:700; background:#EDF2F6"><td></td><td style="text-align:right">Total:</td><td style="text-align:center"><span id="totMaksSoal">${f1(totalMaksSoal(a))}</span></td><td style="text-align:center">${f2(totBobot)}%</td><td colspan="2"></td></tr></tfoot>
    </table>
    ${takTerpeta? `<div class="peringatan" style="margin-top:8px; font-size:.82rem">${takTerpeta} soal belum dipetakan ke Sub-CPMK mana pun — soal tsb ikut nilai akhir tetapi tidak menyumbang capaian Sub-CPMK.</div>`:""}`
    : `<div class="kosong">Belum ada soal. Tambahkan soal pertama di bawah.</div>`}
  <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap">
    <button class="tbl tbl-utama" onclick="tambahSoal()">+ Tambah soal</button>
    ${a.soal.length? `<button class="tbl tbl-emas" onclick="_soalMode='input';segarkanSoalModal()">✏️ Input nilai mahasiswa per soal →</button>`:""}
    ${a.soal.length? `<button class="tbl tbl-garis" onclick="hapusSemuaSoal()">Hapus semua soal</button>`:""}
  </div>
  <div class="info" style="margin-top:12px; font-size:.82rem">Selama komponen ini memiliki rincian soal, nilai 0-100 di tabel utama <b>dihitung otomatis</b> dari skor per soal, dan pemetaan Sub-CPMK komponen diambil dari pemetaan tiap soal (bukan dari centang di Rencana Asesmen).</div>`;
}
function htmlInputSoal(a){
  if(!komponenAdaSoal(a)) return `<div class="kosong">Komponen ini belum memiliki rincian soal.<br><button class="tbl tbl-garis" style="margin-top:8px" onclick="_soalMode='definisi';segarkanSoalModal()">Definisikan soal dulu</button></div>`;
  if(!S.mahasiswa.length) return `<div class="kosong">Belum ada mahasiswa. Tambahkan mahasiswa di tabel nilai dahulu.</div>`;
  const kolSoal = a.soal.map(s=>`<th style="text-align:center; min-width:72px">${esc(s.nama)}<br><small style="text-transform:none; font-weight:400">maks ${f1(s.maks)}</small></th>`).join("");
  const baris = S.mahasiswa.map((m,mix)=>{
    const ns = m.nilaiSoal[a.id]||{};
    const nv = hitungNilaiDariSoal(m,a);
    return `<tr><td style="text-align:center">${mix+1}</td><td>${esc(m.nim)}</td><td>${esc(m.nama)}</td>
      ${a.soal.map(s=>{ const sc = skorSoal(m,a,s);
        return `<td style="text-align:center"><input type="number" min="0" max="${angka(s.maks)}" step="0.5" value="${ns[s.id]??""}" oninput="ubahSkorSoal(${mix},'${s.id}',this)" style="width:62px; text-align:center"><br><small id="soal100_${mix}_${s.id}" style="color:#2F7D4F; font-size:.7rem">${sc===undefined?"":"= "+f1(sc)}</small></td>`;
      }).join("")}
      <td style="text-align:center; background:#EFF5EA; font-weight:700"><span id="nilaiSoalMhs${mix}">${nv===undefined?"—":f2(nv)}</span></td></tr>`;
  }).join("");
  return `
  <p style="font-size:.86rem; color:var(--tinta-2); margin-bottom:12px">Masukkan <b>skor mentah</b> tiap soal (0 sampai skor maks). Angka hijau <small style="color:#2F7D4F">= nilai</small> di bawahnya adalah <b>padanan tiap soal dalam skala 0-100</b> (skor ÷ maks × 100). Kolom <b>Nilai (0-100)</b> di kanan dihitung otomatis dan menjadi nilai komponen <b>${esc(a.nama||"")}</b> di tabel utama.</p>
  <div style="overflow:auto; max-height:58vh"><table style="font-size:.85rem"><thead><tr><th style="width:36px">No</th><th style="width:110px">NIM</th><th>Nama</th>${kolSoal}<th style="text-align:center; min-width:84px">Nilai (0-100)</th></tr></thead><tbody>${baris}</tbody></table></div>
  <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap">
    <button class="tbl tbl-garis" onclick="_soalMode='definisi';segarkanSoalModal()">← Kembali ke definisi soal</button>
  </div>`;
}
function totalBobot(){ return S.asesmen.reduce((t,a)=>t+angka(a.bobot),0); }
function segarkanTotalBobot(){
  const el = document.getElementById("totalBobot");
  if(!el) return;
  const t = totalBobot();
  el.innerHTML = `Total bobot: <b>${f1(t)}%</b> ${t===100?'<span class="lencana capai">sesuai (100%)</span>':'<span class="lencana gagal">harus 100%</span>'}`;
}
/* Teknik penilaian sesuai Tabel 11, Panduan KPT Dikti Edisi 3 (2019) */
const SARAN_KATEGORI = ["Tes Tertulis","Tes Lisan","Unjuk Kerja","Observasi","Partisipasi","Angket"];
function rAsesmen(){
  if(!S.subcpmk.length) return `<div class="peringatan">Isi dahulu <b>Sub-CPMK</b> (langkah 4) — tiap komponen penilaian dipetakan ke Sub-CPMK yang diukurnya, dan capaian CPMK dihitung dari rata-rata Sub-CPMK di bawahnya.</div>`;
  const takTerukur = S.subcpmk.filter(s=> !S.asesmen.some(a=>subIdsAsesmen(a).includes(s.id))).map(s=>s.id);
  const isiTabel = S.asesmen.length ? `<table>
    <thead><tr><th>Komponen Penilaian</th><th style="width:118px">Kelompok</th>${S.kelompok.aktif?`<th style="width:88px">Skor maks</th>`:""}
      <th style="width:118px">Kategori</th><th style="width:90px">Bobot (%)</th><th style="width:260px">Mengukur Sub-CPMK</th><th style="width:105px">CPMK</th><th style="width:40px"></th></tr></thead>
    <tbody>${S.asesmen.map((a,ix)=>`
      <tr><td><input type="text" value="${esc(a.nama)}" placeholder="UTS No 1 / Kuis 1 / Project" data-fokus="nm-${ix}" oninput="ubahAsesmen(${ix},'nama',this)">
        <div style="margin-top:5px"><button class="tbl tbl-garis" style="padding:3px 9px; font-size:.73rem" onclick="bukaEditorSoal('${a.id}')" title="Pecah komponen ini menjadi beberapa soal dengan skor maks berbeda, lalu konversi otomatis ke 0-100">⊞ Rincian soal${komponenAdaSoal(a)?` · ${a.soal.length}`:""}</button></div></td>
      <td><select data-fokus="kl-${ix}" title="Kelompok komponen \u2014 menentukan akumulasi nilai Assignment / UTS / UAS" onchange="ubahKelompokKomponen(${ix},this)">
        <option value="" ${!JENIS().includes(a.kelompok)?"selected":""}>\u2014 di luar \u2014</option>
        ${JENIS().map(k=>`<option ${a.kelompok===k?"selected":""}>${k}</option>`).join("")}</select></td>
      ${S.kelompok.aktif?`
      <td><input type="number" min="0" step="0.5" value="${a.maks}" data-fokus="mk-${ix}" title="Skor maksimum soal/komponen ini" oninput="ubahMaksKomponen(${ix},this)"></td>`:""}
      <td><select onchange="ubahAsesmen(${ix},'kategori',this)" title="Teknik penilaian — Tabel 11 Panduan KPT Dikti 2019">
        ${(SARAN_KATEGORI.includes(a.kategori)||!a.kategori? SARAN_KATEGORI : [a.kategori].concat(SARAN_KATEGORI)).map(k=>`<option ${a.kategori===k?"selected":""}>${k}</option>`).join("")}</select></td>
      <td>${S.kelompok.aktif && JENIS().includes(a.kelompok)
        ? `<b title="Dihitung otomatis dari kelompok ${esc(a.kelompok)}">${f1(a.bobot)}</b>`
        : `<input type="number" min="0" max="100" step="0.5" value="${a.bobot}" data-fokus="bb-${ix}" oninput="ubahAsesmen(${ix},'bobot',this)">`}</td>
      <td>${komponenAdaSoal(a)
        ? `<div style="font-size:.8rem; color:var(--tinta-2)">Pemetaan Sub-CPMK diatur <b>per soal</b> (${a.soal.length} soal). Diukur: ${subIdsAsesmen(a).map(id=>`<span class="kode-tag biru">${esc(id.replace(/Sub-?CPMK\s*/i,"S"))}</span>`).join(" ")||"<i>belum ada</i>"}<br><button class="tbl tbl-garis" style="padding:3px 9px; font-size:.73rem; margin-top:6px" onclick="bukaEditorSoal('${a.id}')">⊞ Atur pemetaan soal</button></div>`
        : `<div class="ceklis">${S.subcpmk.map(s=>`
          <label title="${esc(s.deskripsi)}"><input type="checkbox" ${a.subIds.includes(s.id)?"checked":""} onchange="centangAsesmen(${ix},'${esc(s.id)}',this)">${esc(s.id)}${a.rata===false&&a.subIds.includes(s.id)?`
            <input type="number" min="0" max="100" step="0.5" value="${angka(a.subBobot[s.id])||0}" style="width:58px;padding:2px 5px;margin-left:2px" title="Bobot untuk ${esc(s.id)} (%)" onclick="event.stopPropagation()" oninput="ubahBobotSub(${ix},'${esc(s.id)}',this)">%`:""}</label>`).join("")}
        </div>
        <div style="margin-top:6px; display:flex; gap:10px; align-items:center; flex-wrap:wrap; font-size:.78rem; color:var(--tinta-2)">
          <select style="width:auto; font-size:.78rem; padding:3px 6px" onchange="ubahModeAsesmen(${ix},this)">
            <option value="rata" ${a.rata!==false?"selected":""}>Bagi rata-rata</option>
            <option value="manual" ${a.rata===false?"selected":""}>Bobot manual per Sub</option>
          </select>
          ${a.rata!==false? (a.subIds.length? `= ${f1(angka(a.bobot)/a.subIds.length)}% per Sub-CPMK` : "")
            : (()=>{const tot=totalBobotSub(a), maks=angka(a.bobot);
               return `<span id="tbA${ix}">terpakai <b>${f1(tot)}%</b>/${f1(maks)}% ${tot>maks?'<span class="lencana gagal">melebihi</span>':(tot===maks&&maks>0?'<span class="lencana capai">pas</span>':"")}</span>`;})()}
        </div>`}
      </td>
      <td>${cpmkDariAsesmen(a).map(c=>{const cc=S.cpmk.find(x=>x.id===c);return `<span class="kode-tag biru" title="${esc(cc?cc.deskripsi:"")}">${esc(c)}</span>`;}).join(" ")||"—"}</td>
      <td><button class="tbl-hapus" onclick="hapusAsesmen(${ix})" title="Hapus">✕</button></td></tr>`).join("")}
    </tbody></table>` : `<div class="kosong">Belum ada komponen penilaian.</div>`;
  return `${panelKelompok()}${takTerukur.length? `<div class="peringatan">Belum ada asesmen yang mengukur: <b>${takTerukur.join(", ")}</b>. Sub-CPMK tanpa asesmen tidak dapat dinilai ketercapaiannya.</div>`:""}
    <div class="kartu">${isiTabel}
    <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px">
      <button class="tbl tbl-utama" onclick="tambahAsesmen()">+ Tambah komponen</button>
      <span id="totalBobot"></span>
    </div></div>
    <div class="info">Alur perhitungan: <b>nilai asesmen → Sub-CPMK</b> (tertimbang bobot per Sub: rata-rata atau manual) → <b>CPMK</b> (rata-rata Sub-CPMK di bawahnya) → <b>CPL</b> (tertimbang bobot CPMK→CPL). Arahkan kursor ke nama Sub-CPMK untuk melihat deskripsinya. Kolom <b>kategori</b> dipakai pada tabel korelasi CP–asesmen di RPS.</div>`;
}


/* ---------- 6. RPS: Rencana Pembelajaran Semester ---------- */
function ubahRPS(kunci, el){ S.rps[kunci] = el.value; simpan(); }
function tambahItemRPS(kunci){ S.rps[kunci].push(""); simpan(); render(); }
function ubahItemRPS(kunci, ix, el){ S.rps[kunci][ix] = el.value; simpan(); }
function hapusItemRPS(kunci, ix){ S.rps[kunci].splice(ix,1); simpan(); render(); }

const DAFTAR_BP = [
  "Kuliah",
  "Responsi dan Tutorial",
  "Seminar",
  "Praktikum, Praktik Studio, Praktik Bengkel, Praktik Lapangan",
  "Penelitian, Perancangan, atau Pengembangan",
  "Pelatihan Militer",
  "Pertukaran Pelajar",
  "Magang",
  "Wirausaha",
  "Bentuk lain Pengabdian Kepada Masyarakat"
];
const DAFTAR_MP = [
  "Diskusi kelompok (Small Group Discussion)",
  "Simulasi (Role-Play & Simulation)",
  "Studi Kasus (Case Study)",
  "Pembelajaran kooperatif (Cooperative Learning)",
  "Pembelajaran kolaboratif (Collaborative Learning)",
  "Pembelajaran Berbasis Projek (Project-based Learning)",
  "Pembelajaran Berbasis Masalah (Problem-based Learning)",
  "Lainnya"
];
/* Daftar teknik penilaian pada kolom Kriteria & Teknik RPS */
const DAFTAR_TEKNIK = [
  "Tes (quiz, laporan, dll)",
  "Non-tes (unjuk kerja, diskusi, presentasi, dll)"
];
/* Daftar pustaka bernomor menerus: utama dulu, lalu pendukung */
function daftarPustaka(){
  const u = barisTeks(S.rps.pustakaUtama), p = barisTeks(S.rps.pustakaPendukung);
  return u.map((t,i)=>({kunci:"U"+i, no:i+1, teks:t, grup:"Utama"}))
    .concat(p.map((t,i)=>({kunci:"P"+i, no:u.length+i+1, teks:t, grup:"Pendukung"})));
}
function nomorPustaka(kunci){ const d = daftarPustaka().find(x=>x.kunci===kunci); return d? d.no : null; }
function teksPembelajaran(m){
  const mp = m.mp.filter(x=>x!=="Lainnya").concat(m.mp.includes("Lainnya")&&m.mpLain? [m.mpLain]:[]);
  const bagian = [];
  if(m.bp) bagian.push("BP: "+m.bp);
  if(mp.length) bagian.push("MP: "+mp.join(", "));
  if(!bagian.length && m.luring) return m.luring.replace(/\n/g,"; ");
  if(m.moda) bagian.push("("+m.moda+")");
  bagian.push(waktuOtomatis(m));
  return bagian.join("; ");
}
/* Jumlah pekan dari label kolom "Pekan ke-": "3" = 1 pekan, "1-2" = 2 pekan, "1,3,5" = 3 pekan */
function jumlahPekanDariLabel(label){
  let n = 0;
  String(label||"").split(",").forEach(bag=>{
    bag = bag.trim(); if(!bag) return;
    const m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(bag);
    if(m) n += Math.abs((+m[2])-(+m[1]))+1; else n += 1;
  });
  return Math.max(1, n);
}
/* Estimasi waktu otomatis sesuai jumlah pekan:
   TM = Tatap Muka [3 x pekan x 50'], PT = Penugasan Terstruktur [3 x pekan x 60'], BM = Belajar Mandiri [2 x pekan x 60'] */
function waktuOtomatis(m){
  const n = jumlahPekanDariLabel(m.pekan);
  return `TM: [3x${n}x50']; PT: [3x${n}x60']; BM: [2x${n}x60']`;
}
/* Asesmen yang berkaitan dengan Sub-CPMK pekan ini (untuk dropdown teknik penilaian) */
function daftarAsesmenMinggu(m){
  return S.asesmen.filter(a=> !m.subIds.length || subIdsAsesmen(a).some(s=>m.subIds.includes(s)));
}
/* Bobot pekan otomatis dari asesmen terpilih: jumlah andil bobot asesmen pada Sub-CPMK pekan tsb. */
function bobotPekanOtomatis(m){
  let t = 0;
  (m.teknikAsesmen||[]).forEach(aid=>{
    const a = S.asesmen.find(x=>x.id===aid); if(!a) return;
    const asub = subIdsAsesmen(a);
    const subs = m.subIds.length? asub.filter(s=>m.subIds.includes(s)) : asub;
    if(subs.length) subs.forEach(s=> t += bobotAsSub(a, s));
    else t += angka(a.bobot);
  });
  return bulat2(t);
}
function segarkanBobotPekan(ix){
  const m = S.rps.minggu[ix];
  if(m.teknikAsesmen && m.teknikAsesmen.length) m.bobot = bobotPekanOtomatis(m);
}
/* Teks kolom "Kriteria & Teknik" pada dokumen RPS */
function teknikTeksMinggu(m){
  const as = (m.teknikAsesmen||[]).map(aid=>{ const a = S.asesmen.find(x=>x.id===aid); return a? (a.nama||"(tanpa nama)") : ""; }).filter(Boolean);
  const b = [];
  if(m.teknik) b.push(m.teknik);
  if(as.length) b.push("Asesmen: "+as.join(", "));
  return b.join("; ");
}
/* Penggabungan baris pekan berurutan yang Sub-CPMK-nya sama (untuk cetak RPS) */
function gabungMingguCetak(){
  if(!S.rps.gabungPekan) return S.rps.minggu;
  const hasil = [];
  const setSama = (a,b)=> a.length===b.length && a.every(x=>b.includes(x));
  const gabungTeks = (lama, baru)=> (baru && !String(lama||"").includes(baru))? [lama,baru].filter(Boolean).join("\n") : lama;
  S.rps.minggu.forEach(m=>{
    const akhir = hasil[hasil.length-1];
    if(akhir && akhir.jenis==="reguler" && m.jenis==="reguler" && akhir.subIds.length && setSama(akhir.subIds, m.subIds)){
      akhir.pekan = `${akhir._awal}-${m.pekan}`;
      ["indikator","kriteria","materi","penugasan"].forEach(k=>{ akhir[k] = gabungTeks(akhir[k], m[k]); });
      if(!akhir.bp && m.bp) akhir.bp = m.bp;
      if(!akhir.teknik && m.teknik) akhir.teknik = m.teknik;
      akhir.mp = [...new Set((akhir.mp||[]).concat(m.mp||[]))];
      if(!akhir.mpLain && m.mpLain) akhir.mpLain = m.mpLain;
      akhir.teknikAsesmen = [...new Set((akhir.teknikAsesmen||[]).concat(m.teknikAsesmen||[]))];
      akhir.pustaka = [...new Set((akhir.pustaka||[]).concat(m.pustaka||[]))];
      akhir.bobot = bulat2(angka(akhir.bobot)+angka(m.bobot));
    } else {
      const salinan = JSON.parse(JSON.stringify(m));
      salinan._awal = String(m.pekan);
      hasil.push(salinan);
    }
  });
  return hasil;
}
function kerangkaMinggu(){
  if(S.rps.minggu.length && !confirm("Rincian pekan yang ada akan diganti kerangka 16 pekan baru. Lanjutkan?")) return;
  S.rps.minggu = [];
  for(let p=1;p<=16;p++){
    const jenis = p===8? "uts" : p===16? "uas" : "reguler";
    /* Kerangka sengaja dibiarkan kosong: tidak ada kriteria, bentuk/metode pembelajaran,
       moda, maupun penugasan yang terpilih otomatis — semua dipilih sendiri oleh dosen. */
    S.rps.minggu.push({pekan:String(p), jenis, subIds:[], indikator:"", kriteria:"",
      teknik:"", teknikAsesmen:[],
      moda:"", bp:"", mp:[], mpLain:"", waktu:"",
      penugasan:"", materi:"", pustaka:[], bobot:0});
  }
  simpan(); render(); toast("Kerangka 16 pekan dibuat (UTS pekan 8, UAS pekan 16)");
}
function tambahMinggu(){ S.rps.minggu.push({pekan:String(S.rps.minggu.length+1), jenis:"reguler", subIds:[], indikator:"", kriteria:"",
  teknik:"", teknikAsesmen:[], moda:"", bp:"", mp:[], mpLain:"", waktu:"", penugasan:"", materi:"", pustaka:[], bobot:0}); simpan(); render(); }
function hapusMinggu(ix){ S.rps.minggu.splice(ix,1); simpan(); render(); }
function ubahMinggu(ix, kunci, el){ S.rps.minggu[ix][kunci] = kunci==="bobot"? angka(el.value) : el.value; simpan(); if(kunci==="jenis") render(); if(kunci==="bobot") segarkanBobotMinggu(); }
/* MP: dropdown tambah — boleh lebih dari satu, tampil sebagai chip */
function tambahMP(ix, el){
  const v = el.value; el.value = "";
  if(!v) return;
  const arr = S.rps.minggu[ix].mp;
  if(!arr.includes(v)) arr.push(v);
  simpan(); render();
}
function hapusMP(ix, k){
  S.rps.minggu[ix].mp.splice(k,1);
  simpan(); render();
}
/* Sub-CPMK per pekan: dropdown tambah — boleh lebih dari satu */
function tambahSubMinggu(ix, el){
  const v = el.value; el.value = "";
  if(!v) return;
  const m = S.rps.minggu[ix];
  if(!m.subIds.includes(v)) m.subIds.push(v);
  segarkanBobotPekan(ix);
  simpan(); render();
}
function hapusSubMinggu(ix, k){
  const m = S.rps.minggu[ix];
  m.subIds.splice(k,1);
  m.teknikAsesmen = (m.teknikAsesmen||[]).filter(aid=>{
    const a = S.asesmen.find(x=>x.id===aid);
    return a && (!m.subIds.length || a.subIds.some(s=>m.subIds.includes(s)));
  });
  segarkanBobotPekan(ix);
  simpan(); render();
}
/* Asesmen terkait Sub-CPMK sebagai teknik penilaian — bobot pekan terisi otomatis */
function tambahAsesmenMinggu(ix, el){
  const v = el.value; el.value = "";
  if(!v) return;
  const m = S.rps.minggu[ix];
  if(!Array.isArray(m.teknikAsesmen)) m.teknikAsesmen = [];
  if(!m.teknikAsesmen.includes(v)) m.teknikAsesmen.push(v);
  segarkanBobotPekan(ix);
  simpan(); render();
}
function hapusAsesmenMinggu(ix, k){
  const m = S.rps.minggu[ix];
  m.teknikAsesmen.splice(k,1);
  if(m.teknikAsesmen.length) segarkanBobotPekan(ix);
  simpan(); render();
}
function centangPustaka(ix, kunci, el){
  const arr = S.rps.minggu[ix].pustaka;
  el.checked ? (arr.includes(kunci)||arr.push(kunci)) : S.rps.minggu[ix].pustaka = arr.filter(x=>x!==kunci);
  simpan();
}
function centangMinggu(ix, kode, el){
  const arr = S.rps.minggu[ix].subIds;
  el.checked ? (arr.includes(kode)||arr.push(kode)) : S.rps.minggu[ix].subIds = arr.filter(x=>x!==kode);
  simpan();
}
function totalBobotMinggu(){ return S.rps.minggu.reduce((t,m)=>t+angka(m.bobot),0); }
function segarkanBobotMinggu(){
  const el = document.getElementById("totalBobotMinggu"); if(!el) return;
  const t = totalBobotMinggu();
  el.innerHTML = `Total bobot pekan: <b>${f1(t)}%</b> ${t===100?'<span class="lencana capai">sesuai (100%)</span>':'<span class="lencana gagal">disarankan 100%</span>'}`;
}
function tambahTugas(){
  S.rps.tugas.push({judul:"Tugas-"+(S.rps.tugas.length+1)+": ", bentukTugas:"", waktu:"", subIds:[],
    deskripsi:"", metodePengerjaan:"", obyek:"", bentukLuaran:"", indikatorKriteria:"", jadwal:"", lain:"", rujukan:""});
  simpan(); render();
}
/* Rincian tiap rencana tugas ditampilkan terlipat agar hemat tempat;
   dibuka satu per satu lewat tombol judulnya. */
let tugasTerbuka = new Set();
function alihTugas(ix){
  tugasTerbuka.has(ix)? tugasTerbuka.delete(ix) : tugasTerbuka.add(ix);
  renderJagaPosisi();
}
function hapusTugas(ix){
  S.rps.tugas.splice(ix,1);
  tugasTerbuka = new Set([...tugasTerbuka].filter(i=>i!==ix).map(i=>i>ix? i-1 : i));
  simpan(); render();
}
function ubahTugas(ix, kunci, el){ S.rps.tugas[ix][kunci] = el.value; simpan(); }
function centangTugas(ix, kode, el){
  const arr = S.rps.tugas[ix].subIds;
  el.checked ? (arr.includes(kode)||arr.push(kode)) : S.rps.tugas[ix].subIds = arr.filter(x=>x!==kode);
  simpan();
}
/* ---------- Rubrik penilaian manual: tabel Holistik / Analitik ---------- */
function tambahRubrik(tipe){
  const rb = tipe==="Holistik"
    ? {nama:"Rubrik Holistik "+(S.rps.rubrikTabel.filter(r=>r.tipe==="Holistik").length+1), tipe:"Holistik",
       kolom:["Grade","Skor","Deskripsi kriteria"],
       baris:[["Sangat baik","80–100",""],["Baik","70–79,99",""],["Cukup","55–69,99",""],["Kurang","< 55",""]]}
    : {nama:"Rubrik Analitik "+(S.rps.rubrikTabel.filter(r=>r.tipe==="Analitik").length+1), tipe:"Analitik",
       kolom:["Aspek / dimensi","Sangat Baik (80–100)","Baik (70–79)","Cukup (55–69)","Kurang (< 55)"],
       baris:[["","","","",""],["","","","",""],["","","","",""]]};
  S.rps.rubrikTabel.push(rb);
  simpan(); render();
}
function hapusRubrik(ix){ if(confirm("Hapus tabel rubrik ini?")){ S.rps.rubrikTabel.splice(ix,1); simpan(); render(); } }
function ubahRubrikNama(ix, el){ S.rps.rubrikTabel[ix].nama = el.value; simpan(); }
function ubahRubrikKolom(ix, k, el){ S.rps.rubrikTabel[ix].kolom[k] = el.value; simpan(); }
function ubahRubrikSel(ix, b, k, el){ S.rps.rubrikTabel[ix].baris[b][k] = el.value; simpan(); }
function tambahKolomRubrik(ix){
  const rb = S.rps.rubrikTabel[ix];
  rb.kolom.push("Kolom "+(rb.kolom.length+1));
  rb.baris.forEach(r=>r.push(""));
  simpan(); render();
}
function hapusKolomRubrik(ix){
  const rb = S.rps.rubrikTabel[ix];
  if(rb.kolom.length<=2) return toast("Minimal dua kolom");
  rb.kolom.pop(); rb.baris.forEach(r=>r.pop());
  simpan(); render();
}
function tambahBarisRubrik(ix){
  const rb = S.rps.rubrikTabel[ix];
  rb.baris.push(rb.kolom.map(()=>""));
  simpan(); render();
}
function hapusBarisRubrik(ix, b){ S.rps.rubrikTabel[ix].baris.splice(b,1); simpan(); render(); }
function editorRubrik(rb, ix){
  return `<div style="border:1px solid var(--garis); border-radius:8px; padding:14px 16px; margin-bottom:12px">
    <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-bottom:10px">
      <span class="kode-tag ${rb.tipe==="Analitik"?"biru":""}">${esc(rb.tipe)}</span>
      <input type="text" value="${esc(rb.nama)}" placeholder="Nama rubrik (mis. Rubrik penilaian presentasi)" style="flex:1; min-width:220px" oninput="ubahRubrikNama(${ix},this)">
      <button class="tbl tbl-garis" onclick="tambahKolomRubrik(${ix})">+ Kolom</button>
      <button class="tbl tbl-garis" onclick="hapusKolomRubrik(${ix})">− Kolom</button>
      <button class="tbl-hapus" title="Hapus rubrik" onclick="hapusRubrik(${ix})">✕</button>
    </div>
    <div style="overflow-x:auto"><table>
      <thead><tr>${rb.kolom.map((k,ki)=>`<th style="min-width:130px"><input type="text" value="${esc(k)}" style="font-size:.78rem; font-weight:700" oninput="ubahRubrikKolom(${ix},${ki},this)"></th>`).join("")}<th style="width:38px"></th></tr></thead>
      <tbody>${rb.baris.map((b,bi)=>`<tr>${b.map((sel,ki)=>`<td><textarea rows="2" style="min-height:44px" oninput="ubahRubrikSel(${ix},${bi},${ki},this)">${esc(sel)}</textarea></td>`).join("")}
        <td><button class="tbl-hapus" title="Hapus baris" onclick="hapusBarisRubrik(${ix},${bi})">✕</button></td></tr>`).join("")}
      </tbody></table></div>
    <div style="margin-top:8px"><button class="tbl tbl-garis" onclick="tambahBarisRubrik(${ix})">+ Baris</button></div>
  </div>`;
}
function isianTugas(ix, kunci, label, ph, baris){
  return `<div class="isian"><label>${label}</label>
    ${baris? `<textarea rows="${baris}" placeholder="${ph}" oninput="ubahTugas(${ix},'${kunci}',this)">${esc(S.rps.tugas[ix][kunci])}</textarea>`
           : `<input type="text" value="${esc(S.rps.tugas[ix][kunci])}" placeholder="${ph}" oninput="ubahTugas(${ix},'${kunci}',this)">`}</div>`;
}
function daftarRPS(kunci, judul, ph){
  const isi = S.rps[kunci].map((t,ix)=>`
    <tr><td style="width:40px;color:var(--tinta-2)">${ix+1}.</td>
    <td><input type="text" value="${esc(t)}" placeholder="${ph}" oninput="ubahItemRPS('${kunci}',${ix},this)"></td>
    <td style="width:40px"><button class="tbl-hapus" onclick="hapusItemRPS('${kunci}',${ix})" title="Hapus">✕</button></td></tr>`).join("");
  return `<div class="kartu"><h3>${judul}</h3>
    ${S.rps[kunci].length? `<table><tbody>${isi}</tbody></table>` : `<p style="font-size:.85rem;color:var(--tinta-2)">Belum ada butir.</p>`}
    <div style="margin-top:10px"><button class="tbl tbl-garis" onclick="tambahItemRPS('${kunci}')">+ Tambah butir</button></div></div>`;
}
function rRPS(){
  const r = S.rps;
  const pust = daftarPustaka();
  const barisMinggu = S.rps.minggu.map((m,ix)=>{
    const khusus = m.jenis!=="reguler";
    const adaAsesmenTeknik = Array.isArray(m.teknikAsesmen) && m.teknikAsesmen.length>0;
    return `<tr>
      <td style="width:52px"><input type="text" value="${esc(m.pekan)}" data-fokus="pk-${ix}" title="Boleh gabungan, mis. 1-2 atau 3,4 — estimasi waktu mengikuti jumlah pekan" oninput="ubahMinggu(${ix},'pekan',this)" onchange="renderJagaPosisi()" aria-label="Pekan"></td>
      <td style="width:92px"><select onchange="ubahMinggu(${ix},'jenis',this)">
        ${[["reguler","Reguler"],["uts","UTS"],["uas","UAS"]].map(j=>`<option value="${j[0]}" ${m.jenis===j[0]?"selected":""}>${j[1]}</option>`).join("")}</select></td>
      ${khusus? `<td colspan="6" style="text-align:center;font-weight:700;color:var(--biru)">${m.jenis==="uts"?"UJIAN TENGAH SEMESTER":"UJIAN AKHIR SEMESTER"}</td>`
      : `<td style="min-width:165px">
          <select style="width:100%" title="Pilih Sub-CPMK — boleh lebih dari satu" onchange="tambahSubMinggu(${ix},this)">
            <option value="">+ Sub-CPMK (boleh &gt;1)</option>
            ${S.subcpmk.filter(s=>!m.subIds.includes(s.id)).map(s=>`<option value="${esc(s.id)}" title="${esc(s.deskripsi)}">${esc(s.id)}</option>`).join("")}
          </select>
          <div style="margin-top:4px">${m.subIds.map((id,k)=>{ const s=S.subcpmk.find(x=>x.id===id);
            return `<span class="chip" title="${esc(s?s.deskripsi:"")}">${esc(id.replace(/Sub-?CPMK\s*/i,"S"))}<button title="Hapus" onclick="hapusSubMinggu(${ix},${k})">✕</button></span>`;}).join("")}</div>
        </td>
        <td style="min-width:150px"><textarea rows="3" placeholder="Ketepatan mahasiswa dalam ..." oninput="ubahMinggu(${ix},'indikator',this)">${esc(m.indikator)}</textarea></td>
        <td style="min-width:185px">
          <label style="font-size:.68rem; font-weight:600; color:var(--tinta-2); text-transform:uppercase; letter-spacing:.04em">Kriteria</label>
          <textarea rows="2" placeholder="Ketepatan, kesesuaian, sistematika ..." oninput="ubahMinggu(${ix},'kriteria',this)">${esc(m.kriteria)}</textarea>
          <label style="font-size:.68rem; font-weight:600; color:var(--tinta-2); text-transform:uppercase; letter-spacing:.04em; display:block; margin-top:4px">Teknik penilaian</label>
          <select style="width:100%" onchange="ubahMinggu(${ix},'teknik',this)">
            <option value="">— pilih teknik —</option>
            ${(DAFTAR_TEKNIK.includes(m.teknik)||!m.teknik? DAFTAR_TEKNIK : [m.teknik].concat(DAFTAR_TEKNIK)).map(t=>`<option ${m.teknik===t?"selected":""}>${t}</option>`).join("")}
          </select>
          <select style="width:100%; margin-top:4px" title="Pilih asesmen yang berkaitan dengan Sub-CPMK pekan ini — bobot pekan terisi otomatis" onchange="tambahAsesmenMinggu(${ix},this)">
            <option value="">+ asesmen terkait Sub-CPMK</option>
            ${daftarAsesmenMinggu(m).filter(a=>!(m.teknikAsesmen||[]).includes(a.id)).map(a=>`<option value="${a.id}">${esc(a.nama||"(tanpa nama)")}</option>`).join("")}
          </select>
          <div style="margin-top:4px">${(m.teknikAsesmen||[]).map((aid,k)=>{ const a=S.asesmen.find(x=>x.id===aid);
            return a? `<span class="chip">${esc(a.nama||"(tanpa nama)")}<button title="Hapus" onclick="hapusAsesmenMinggu(${ix},${k})">✕</button></span>` : "";}).join("")}</div>
        </td>
        <td style="min-width:215px">
          <div style="display:flex; gap:5px; margin-bottom:5px">
            <select style="flex:1" title="Moda pembelajaran" onchange="ubahMinggu(${ix},'moda',this)">
              <option value="">Moda — pilih</option>
              ${["Tatap Muka","Daring","Hybrid"].map(x=>`<option ${m.moda===x?"selected":""}>${x}</option>`).join("")}</select>
          </div>
          <select style="width:100%; margin-bottom:5px" title="Bentuk Pembelajaran (BP)" onchange="ubahMinggu(${ix},'bp',this)">
            <option value="">BP — pilih</option>
            ${(DAFTAR_BP.includes(m.bp)||!m.bp? DAFTAR_BP : [m.bp].concat(DAFTAR_BP)).map(x=>`<option ${m.bp===x?"selected":""}>${x}</option>`).join("")}</select>
          <select style="width:100%" title="Metode Pembelajaran (MP) — pilih untuk menambahkan, boleh lebih dari satu" onchange="tambahMP(${ix},this)">
            <option value="">MP — pilih (boleh &gt;1)</option>
            ${DAFTAR_MP.filter(x=>!m.mp.includes(x)).map(x=>`<option>${x}</option>`).join("")}</select>
          <div style="margin-top:4px">${m.mp.map((x,k)=>`<span class="chip">${esc(x)}<button title="Hapus" onclick="hapusMP(${ix},${k})">✕</button></span>`).join("")}</div>
          ${m.mp.includes("Lainnya")?`<input type="text" value="${esc(m.mpLain)}" placeholder="Metode lainnya ..." style="margin:5px 0" oninput="ubahMinggu(${ix},'mpLain',this)">`:""}
          <div style="font-size:.74rem; color:var(--tinta-2); background:var(--kertas); border:1px dashed var(--garis); border-radius:6px; padding:4px 7px; margin-top:5px"
            title="Waktu otomatis sesuai jumlah pekan — TM = Tatap Muka [3×pekan×50'], PT = Penugasan Terstruktur [3×pekan×60'], BM = Belajar Mandiri [2×pekan×60']">⏱ ${esc(waktuOtomatis(m))}</div>
        </td>
        <td style="min-width:140px"><textarea rows="3" placeholder="Penugasan mahasiswa / aktivitas daring (URL LMS)" oninput="ubahMinggu(${ix},'penugasan',this)">${esc(m.penugasan)}</textarea></td>
        <td style="min-width:180px">
          <textarea rows="3" placeholder="Materi pembelajaran" oninput="ubahMinggu(${ix},'materi',this)">${esc(m.materi)}</textarea>
          ${pust.length? `<div class="ceklis" style="margin-top:5px">${pust.map(d=>`
            <label title="${esc(d.teks)}"><input type="checkbox" ${m.pustaka.includes(d.kunci)?"checked":""} onchange="centangPustaka(${ix},'${d.kunci}',this)">[${d.no}]</label>`).join("")}</div>`
            : `<small style="color:var(--tinta-2)">Isi <b>Pustaka</b> di atas agar bisa dipilih di sini.</small>`}
        </td>`}
      <td style="width:66px">${adaAsesmenTeknik
        ? `<b title="Terisi otomatis dari bobot asesmen terpilih pada kolom Kriteria &amp; Teknik">${f1(m.bobot)}</b>`
        : `<input type="number" min="0" max="100" step="0.5" value="${m.bobot}" oninput="ubahMinggu(${ix},'bobot',this)" aria-label="Bobot">`}</td>
      <td style="width:34px"><button class="tbl-hapus" onclick="hapusMinggu(${ix})" title="Hapus">\u2715</button></td></tr>`;
  }).join("");
  return `
  <div class="kartu" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <label style="display:flex; gap:7px; align-items:center; font-size:.85rem; cursor:pointer; margin-right:6px">
      <input type="checkbox" ${r.cetakSampul!==false?"checked":""} onchange="S.rps.cetakSampul=this.checked; simpan();"> Sertakan halaman sampul</label>
    <button class="tbl tbl-emas" onclick="bukaRPS()">🖨️ Cetak RPS (PDF)</button>
    <span style="font-size:.82rem;color:var(--tinta-2)">Kertas <b>A4</b> — halaman sampul dicetak <b>potret</b>, seluruh isi RPS <b>lanskap</b>.</span>
  </div>
  <div class="kartu"><h3>Informasi umum</h3><div class="grid-3">
    <div class="isian"><label>Periode kuliah (Course Term)</label><input type="text" value="${esc(r.periode)}" placeholder="Januari – Mei 2026" oninput="ubahRPS('periode',this)"></div>
    <div class="isian"><label>Email dosen</label><input type="text" value="${esc(r.email)}" placeholder="nama@kampus.ac.id" oninput="ubahRPS('email',this)"></div>
    <div class="isian"><label>Tanggal penyusunan RPS</label>
      <input type="date" value="${esc(keISO(r.tanggal))}" onchange="ubahRPS('tanggal',this)">
      <small style="font-size:.74rem; color:var(--tinta-2)">Tercetak sebagai <b>${esc(tglIndo(keISO(r.tanggal))||"—")}</b></small></div>
  </div></div>
  <div class="kartu"><h3>Deskripsi mata kuliah</h3>
    <textarea style="min-height:130px" placeholder="Uraian singkat isi mata kuliah, kaitan dengan bidang, dan kompetensi yang dituju ..." oninput="ubahRPS('deskripsi',this)">${esc(r.deskripsi)}</textarea></div>
  ${daftarRPS("materi","Materi kajian","First-Order Differential Equations")}
  <div class="kartu"><h3>Pustaka</h3><div class="grid-2">
    <div class="isian"><label>Utama (satu pustaka per baris)</label><textarea style="min-height:90px" oninput="ubahRPS('pustakaUtama',this)" placeholder="Boyce, W.E. & DiPrima, R.C., Elementary Differential Equations, ...">${esc(r.pustakaUtama)}</textarea></div>
    <div class="isian"><label>Pendukung (satu pustaka per baris)</label><textarea style="min-height:90px" oninput="ubahRPS('pustakaPendukung',this)" placeholder="Ross, S.L., 1984, Differential Equations, ...">${esc(r.pustakaPendukung)}</textarea></div>
  </div></div>
  <div class="kartu"><h3>Mata kuliah prasyarat & kriteria kelulusan</h3><div class="grid-2">
    <div class="isian"><label>Prasyarat (satu MK per baris)</label><textarea oninput="ubahRPS('prasyarat',this)" placeholder="Calculus&#10;Advanced Calculus">${esc(r.prasyarat)}</textarea></div>
    <div class="isian"><label>Catatan kriteria kelulusan (opsional — tabel skala huruf otomatis)</label><textarea oninput="ubahRPS('catatanLulus',this)" placeholder="Batas minimum tiap Sub-CPMK adalah ${f1(angka(S.evaluasi.batasCapaian)||70)}; jika tidak terlampaui, mahasiswa mengulang asesmen bagian tersebut.">${esc(r.catatanLulus)}</textarea></div>
  </div></div>
  <div class="kartu"><h3>Media pembelajaran & tim pengajar</h3><div class="grid-3">
    <div class="isian"><label>Software</label><input type="text" value="${esc(r.software)}" placeholder="OS, Office, MATLAB & SIMULINK" oninput="ubahRPS('software',this)"></div>
    <div class="isian"><label>Hardware</label><input type="text" value="${esc(r.hardware)}" placeholder="PC & LCD projector, modul praktikum" oninput="ubahRPS('hardware',this)"></div>
    <div class="isian"><label>Team teaching (jika tim)</label><input type="text" value="${esc(r.team)}" placeholder="Nama-nama dosen tim" oninput="ubahRPS('team',this)"></div>
  </div></div>
  <div class="kartu"><h3>Peraturan / tata tertib (satu aturan per baris)</h3>
    <textarea style="min-height:120px" oninput="ubahRPS('tataTertib',this)">${esc(r.tataTertib)}</textarea></div>
  <div class="kartu"><h3>Rincian rencana kegiatan per pekan</h3>
    <p style="font-size:.82rem;color:var(--tinta-2);margin-bottom:8px">💡 <b>Klik dua kali</b> pada kotak isian mana pun untuk membukanya dalam jendela besar agar lebih jelas saat mengetik. Pilihan <b>[nomor]</b> pada kolom materi diambil dari daftar pustaka utama/pendukung — arahkan kursor untuk melihat judulnya. Kolom <b>Sub-CPMK</b>, <b>MP</b>, dan <b>asesmen</b> berupa dropdown yang bisa dipilih lebih dari satu; estimasi <b>waktu</b> terhitung otomatis dari jumlah pekan (TM [3×pekan×50'], PT [3×pekan×60'], BM [2×pekan×60']).</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <button class="tbl tbl-utama" onclick="kerangkaMinggu()">⚡ Buat kerangka 16 pekan</button>
      <button class="tbl tbl-garis" onclick="tambahMinggu()">+ Tambah pekan</button>
      <span id="totalBobotMinggu" style="margin-left:auto;align-self:center"></span>
    </div>
    <label style="display:flex; gap:7px; align-items:center; font-size:.85rem; cursor:pointer; margin-bottom:12px">
      <input type="checkbox" ${r.gabungPekan?"checked":""} onchange="S.rps.gabungPekan=this.checked; simpan();">
      Saat dicetak, <b>gabungkan pekan berurutan yang Sub-CPMK-nya sama</b> menjadi satu baris (mis. pekan 1 dan 2 → "1-2"; bobot dijumlahkan, waktu mengikuti jumlah pekan gabungan)</label>
    ${S.rps.minggu.length? `<div style="overflow-x:auto"><table>
      <thead><tr><th>Pekan</th><th>Jenis</th><th>Sub-CPMK</th><th>Indikator</th><th>Kriteria & teknik</th><th>Tatap Muka/Daring (BP & MP)</th><th>Penugasan mahasiswa</th><th>Materi [pustaka]</th><th>Bobot</th><th></th></tr></thead>
      <tbody>${barisMinggu}</tbody></table></div>`
    : `<div class="kosong">Belum ada rincian pekan. Klik <b>Buat kerangka 16 pekan</b> untuk memulai (UTS otomatis di pekan 8, UAS di pekan 16).</div>`}
  </div>
  ${kartuPetaKompetensi()}
  <div class="kartu"><h3>Lampiran: Rencana Tugas Mahasiswa (RTM) — opsional</h3>
    <label style="display:flex;gap:7px;align-items:center;font-size:.85rem;margin-bottom:10px;cursor:pointer">
      <input type="checkbox" ${r.cetakTugas!==false?"checked":""} onchange="S.rps.cetakTugas=this.checked; simpan();"> Sertakan Rencana Tugas Mahasiswa saat mencetak RPS (dilampirkan di bagian paling akhir)</label>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Format mengikuti <b>Panduan Penyusunan KPT — Rencana Tugas Mahasiswa</b>. Boleh dibuat, boleh tidak — isi hanya bila diperlukan. Klik dua kali kotak isian untuk editor besar dengan format teks.</p>
    ${S.rps.tugas.map((t,ix)=>`
      <div style="border:1px solid var(--garis); border-radius:8px; padding:${tugasTerbuka.has(ix)?"14px 16px":"8px 12px"}; margin-bottom:8px">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; ${tugasTerbuka.has(ix)?"margin-bottom:10px":""}">
          <button class="tbl tbl-garis" style="flex:1; text-align:left; border:none; background:none; padding:4px 0; font-weight:700; color:var(--biru)"
            onclick="alihTugas(${ix})" aria-expanded="${tugasTerbuka.has(ix)}" title="${tugasTerbuka.has(ix)?"Tutup":"Buka"} rincian tugas ini">
            ${tugasTerbuka.has(ix)?"▾":"▸"} ${esc(t.judul)||("Tugas-"+(ix+1))}
            ${!tugasTerbuka.has(ix)&&t.bentukTugas?`<small style="font-weight:400; color:var(--tinta-2)"> — ${esc(t.bentukTugas)}</small>`:""}
            ${!tugasTerbuka.has(ix)&&t.subIds.length?`<small style="font-weight:400; color:var(--tinta-2)"> · ${t.subIds.length} Sub-CPMK</small>`:""}
          </button>
          <button class="tbl-hapus" onclick="hapusTugas(${ix})" title="Hapus tugas">✕</button></div>
        ${!tugasTerbuka.has(ix)? "" : `
        <div class="grid-3">
          ${isianTugas(ix,"judul","Judul tugas","Tugas-1: Menyusun ringkasan jurnal ...")}
          ${isianTugas(ix,"bentukTugas","Bentuk tugas","Final Project / Makalah / Presentasi")}
          ${isianTugas(ix,"waktu","Waktu pengerjaan tugas","3 minggu")}
        </div>
        <div style="margin:10px 0 4px"><label style="font-size:.78rem;font-weight:600;color:var(--tinta-2)">Sub-CPMK yang dibebankan</label>
          <div class="ceklis" style="margin-top:4px">${S.subcpmk.map(s=>`
            <label title="${esc(s.deskripsi)}"><input type="checkbox" ${t.subIds.includes(s.id)?"checked":""} onchange="centangTugas(${ix},'${esc(s.id)}',this)">${esc(s.id.replace(/Sub-?CPMK\s*/i,"S"))}</label>`).join("")}</div></div>
        <div class="grid-2" style="margin-top:8px">
          ${isianTugas(ix,"deskripsi","Deskripsi tugas","Obyek garapan tugas, batas-batasannya, relevansi dan manfaat tugas",3)}
          ${isianTugas(ix,"metodePengerjaan","Metode pengerjaan tugas","1. Memilih dan mengkaji ...\n2. Membuat ringkasan ...",3)}
          ${isianTugas(ix,"obyek","Bentuk & format luaran — a. Obyek garapan","Penyusunan Proposal Penelitian ...",2)}
          ${isianTugas(ix,"bentukLuaran","Bentuk & format luaran — b. Bentuk luaran","1. Kumpulan ringkasan jurnal (*.rtf, sistematika nama file ...)\n2. Proposal (*.rtf)\n3. Slide presentasi (*.ppt)",3)}
          ${isianTugas(ix,"indikatorKriteria","Indikator, kriteria, dan bobot penilaian","a. Ringkasan hasil kajian jurnal (bobot 20%): ...\nb. Proposal penelitian (30%): ...",3)}
          ${isianTugas(ix,"jadwal","Jadwal pelaksanaan","1. Penetapan judul : tgl ...\n2. Presentasi : tgl ...",2)}
          ${isianTugas(ix,"lain","Lain-lain","Bobot penilaian tugas ini ...% dari 100% penilaian MK ini; tugas dikerjakan mandiri/kelompok ...",2)}
          ${isianTugas(ix,"rujukan","Daftar rujukan","Conducting Educational Research (6 ed.) ...",2)}
        </div>`}
      </div>`).join("")}
    <button class="tbl tbl-utama" onclick="tambahTugas()">+ Tambah rencana tugas</button>
  </div>
  <div class="kartu"><h3>Rubrik penilaian — tabel manual (Holistik / Analitik)</h3>
    <label style="display:flex;gap:7px;align-items:center;font-size:.85rem;margin-bottom:8px;cursor:pointer">
      <input type="checkbox" ${r.cetakRubrik!==false?"checked":""} onchange="S.rps.cetakRubrik=this.checked; simpan();"> Sertakan rubrik saat mencetak RPS</label>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Tambahkan rubrik sesuai tipenya: <b>Holistik</b> (deskripsi kriteria menyeluruh per tingkat/grade) atau <b>Analitik</b> (aspek/dimensi × skala penilaian). Judul kolom, jumlah kolom, dan baris dapat diubah bebas — tabel ikut dicetak pada lampiran rubrik RPS.</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px">
      <button class="tbl tbl-utama" onclick="tambahRubrik('Holistik')">+ Rubrik Holistik</button>
      <button class="tbl tbl-utama" onclick="tambahRubrik('Analitik')">+ Rubrik Analitik</button>
    </div>
    ${r.rubrikTabel.length? r.rubrikTabel.map((rb,ix)=>editorRubrik(rb,ix)).join("") : `<p style="font-size:.85rem;color:var(--tinta-2)">Belum ada tabel rubrik manual.</p>`}
  </div>`;
}

/* ---------- 7. Mahasiswa & nilai ---------- */
function tambahMhs(){ S.mahasiswa.push({nim:"", nama:"", nilai:{}, perbaikan:"", nilaiPerbaikan:{}, tglPerbaikan:"", nilaiSoal:{}}); simpan(); render(); }
function hapusMhs(ix){ S.mahasiswa.splice(ix,1); simpan(); render(); }
function ubahMhs(ix, kunci, el){ S.mahasiswa[ix][kunci] = el.value; simpan(); }
function ubahNilai(ix, aid, el){
  let v = angka(el.value); v = Math.max(0, Math.min(100, v));
  S.mahasiswa[ix].nilai[aid] = el.value===""? undefined : v;
  simpan(); segarkanAkhir(ix); segarkanKelompokBaris(ix);
}
/* Perbarui kolom akumulasi Assignment/UTS/UAS pada baris yang sedang diisi */
function segarkanKelompokBaris(ix){
  if(!S.kelompok.aktif) return;
  const m = S.mahasiswa[ix];
  JENIS().forEach((k,ki)=>{
    const sel = document.getElementById("kel"+ix+"-"+ki);
    if(sel){ const v = nilaiKelompokMhs(m,k); sel.textContent = v===null? "\u2014" : f2(v); }
  });
}
function nilaiAkhir(m, mentah){
  let t = 0;
  S.asesmen.forEach(a=>{
    const vB = nilaiKomp(m, a.id);
    t += (vB===undefined?0:vB) * angka(a.bobot)/100;
  });
  if(mentah || S.evaluasi.perbaikanUbahAkhir===false) return t;
  /* Tambahkan kenaikan hasil perbaikan, ditimbang bobot Sub-CPMK terhadap nilai akhir */
  let delta = 0;
  S.subcpmk.forEach(s=>{
    const a0 = capaianSubMhs(m, s.id, true), a1 = capaianSubMhs(m, s.id);
    if(a0!==null && a1!==null && a1>a0) delta += (a1-a0) * bobotSubTotal(s.id)/100;
  });
  return Math.min(100, t + delta);
}
const SKALA = [
  {h:"A", min:80},{h:"AB", min:75},{h:"B", min:70},{h:"BC", min:65},
  {h:"C", min:55},{h:"D", min:45},{h:"E", min:0}
];
const huruf = n => SKALA.find(s=>n>=s.min).h;
function segarkanAkhir(ix){
  const el = document.getElementById("akhir"+ix);
  if(!el) return;
  const na = nilaiAkhir(S.mahasiswa[ix]);
  el.innerHTML = `<b>${f1(na)}</b> <span class="kode-tag">${huruf(na)}</span>`;
}
function imporMhs(){
  const teks = document.getElementById("teksImpor").value.trim();
  if(!teks) return;
  let n = 0;
  teks.split(/\r?\n/).forEach(baris=>{
    const kolom = baris.split(/[;,\t]/).map(x=>x.trim());
    if(kolom[0]){ S.mahasiswa.push({nim:kolom[0], nama:kolom[1]||"", nilai:{}, perbaikan:"", nilaiPerbaikan:{}, tglPerbaikan:"", nilaiSoal:{}}); n++; }
  });
  simpan(); render(); toast(n+" mahasiswa ditambahkan");
}
function rNilai(){
  if(!S.asesmen.length) return `<div class="peringatan">Susun dahulu <b>Rencana Asesmen</b> (langkah 5) agar kolom nilai tersedia.</div>`;
  const kolomA = S.asesmen.map(a=>{
    const adaSoal = komponenAdaSoal(a);
    return `<th style="min-width:82px;${adaSoal?' background:#EFF5EA;':''}">${esc(a.nama||"—")}<br><small style="text-transform:none">${f1(a.bobot)}%${adaSoal?` · ${a.soal.length} soal`:""}</small></th>`;
  }).join("");
  const kolomK = S.asesmen.length
    ? JENIS().map(k=>`<th style="min-width:92px; background:#E7F0F8">${esc(k)}<br><small style="text-transform:none">${f1(bobotKelompokAktual(k))}%</small></th>`).join("")
    : "";
  const baris = S.mahasiswa.map((m,ix)=>{
    return `
    <tr><td class="lekat lekat1">${ix+1}</td>
    <td class="lekat lekat2"><input type="text" value="${esc(m.nim)}" placeholder="NIM" oninput="ubahMhs(${ix},'nim',this)" style="width:100%"></td>
    <td class="lekat lekat3"><input type="text" value="${esc(m.nama)}" placeholder="Nama" oninput="ubahMhs(${ix},'nama',this)" style="width:100%"></td>
    ${S.asesmen.map(a=>{
      if(komponenAdaSoal(a)){
        const nv = hitungNilaiDariSoal(m, a);
        return `<td style="background:#EFF5EA; text-align:center; cursor:pointer" title="Nilai dari ${a.soal.length} soal — klik untuk input skor per soal" onclick="bukaInputSoal('${a.id}')"><b>${nv===undefined?"—":f2(nv)}</b> <small style="color:var(--biru-3)">⊞</small></td>`;
      }
      return `<td><input type="number" min="0" max="100" value="${m.nilai[a.id]??""}" oninput="ubahNilai(${ix},'${a.id}',this)"></td>`;
    }).join("")}
    ${S.asesmen.length? JENIS().map((k,ki)=>{
        const v=nilaiKelompokMhs(m,k);
        return `<td id="kel${ix}-${ki}" style="text-align:center; background:#F4F8FB; font-weight:600">${v===null?"—":f2(v)}</td>`;
      }).join("") : ""}
    <td id="akhir${ix}" style="white-space:nowrap"><b>${f1(nilaiAkhir(m))}</b> <span class="kode-tag">${huruf(nilaiAkhir(m))}</span></td>
    <td><button class="tbl-hapus" onclick="hapusMhs(${ix})" title="Hapus">✕</button></td></tr>`;}).join("");
  return `
  <div class="kartu"><h3>Isi nilai lewat Excel</h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:12px">Cara tercepat: unduh template, isi di Excel, lalu impor kembali. Impor mencocokkan baris berdasarkan <b>NIM</b> — mahasiswa lama diperbarui, NIM baru ditambahkan.</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap">
      <button class="tbl tbl-utama" onclick="unduhTemplateExcel()">⬇ Unduh template Excel</button>
      <button class="tbl tbl-garis" onclick="document.getElementById('fileExcel').click()">⬆ Impor dari Excel / CSV</button>
      <button class="tbl tbl-garis" onclick="eksporNilaiExcel()">📊 Ekspor nilai ke Excel</button>
      <input type="file" id="fileExcel" accept=".xlsx,.xls,.xlsm,.csv" style="display:none" onchange="imporExcel(this)">
    </div>
  </div>
  <div class="kartu"><h3>Atau tempel daftar peserta</h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:8px">Satu mahasiswa per baris, format: <b>NIM; Nama</b> (pemisah titik koma, koma, atau tab).</p>
    <textarea id="teksImpor" placeholder="230001; Andi Saputra&#10;230002; Bunga Lestari"></textarea>
    <div style="margin-top:10px"><button class="tbl tbl-garis" onclick="imporMhs()">Tambahkan ke daftar</button></div></div>
  ${(()=>{
    const lebarSticky = 52+140+200;
    const lebarAsesmen = S.asesmen.length * 95;
    const lebarKelompok = S.asesmen.length ? JENIS().length * 105 : 0;
    const lebarAkhir = 110, lebarHapus = 48;
    window._lebarTabelNilai = Math.max(900, lebarSticky + lebarAsesmen + lebarKelompok + lebarAkhir + lebarHapus + 60);
    return "";
  })()}
  <div class="kartu" style="overflow-x:auto; overflow-y:visible; position:relative; -webkit-overflow-scrolling:touch">
    ${S.mahasiswa.length? `<p style="font-size:.8rem;color:var(--tinta-2);margin-bottom:8px">
      <span style="display:inline-block; background:#E7F0F8; color:var(--biru-2); border:1px solid #C3D8EA; font-weight:600; font-size:.74rem; padding:2px 8px; border-radius:10px; margin-right:6px">❄ Dibekukan</span>
      Kolom <b>No, NIM, Nama</b> tetap menempel di kiri saat tabel digulir ke kanan.</p>
      <table class="tabel-nilai" style="min-width:${window._lebarTabelNilai}px"><thead><tr><th class="lekat lekat1">No</th><th class="lekat lekat2">NIM</th><th class="lekat lekat3">Nama</th>${kolomA}${kolomK}<th>Nilai Akhir</th><th></th></tr></thead><tbody>${baris}</tbody></table>`
      : `<div class="kosong">Belum ada mahasiswa.</div>`}
    <div style="margin-top:12px"><button class="tbl tbl-utama" onclick="tambahMhs()">+ Tambah mahasiswa</button></div></div>`;
}

/* ---------- 6b. Impor & ekspor Excel (SheetJS, tersemat — bekerja offline) ---------- */
const norm = s => String(s??"").trim().toLowerCase().replace(/\s+/g," ");
function namaBerkas(imbuhan, ext){
  const i = S.identitas;
  const bagian = [i.kode||"MK", i.kelas?"Kelas-"+i.kelas:"", (i.tahun||"").replace(/\W+/g,"-"), imbuhan].filter(Boolean);
  return bagian.join("_").replace(/\s+/g,"-") + "." + ext;
}
function unduhTemplateExcel(){
  if(!S.asesmen.length) return toast("Susun rencana asesmen dahulu agar kolom nilai terbentuk");
  const kolKA = [];
  const kepala = ["NIM","Nama"].concat(S.asesmen.map(a=>a.nama||"Komponen")).concat(kolKA);
  const isi = S.mahasiswa.length
    ? S.mahasiswa.map(m=>[m.nim, m.nama].concat(S.asesmen.map(a=> m.nilai[a.id] ?? "")).concat([]))
    : [["230001","Contoh — hapus baris ini"].concat(S.asesmen.map(()=>"")).concat([])];
  const ws = XLSX.utils.aoa_to_sheet([kepala].concat(isi));
  ws["!cols"] = [{wch:14},{wch:28}].concat(S.asesmen.map(()=>({wch:12}))).concat([]);
  const info = XLSX.utils.aoa_to_sheet([
    ["Petunjuk pengisian"],
    ["1. Isi NIM dan Nama pada sheet 'Nilai'. Jangan mengubah baris judul kolom."],
    ["2. Isi nilai tiap komponen dengan angka 0–100. Kosongkan bila belum ada nilai."],
    ["3. Simpan berkas, lalu impor kembali lewat tombol 'Impor dari Excel / CSV'."],
    ["4. Baris dicocokkan berdasarkan NIM: NIM lama diperbarui, NIM baru ditambahkan."],
    [],
    ["Bobot komponen (%)"],
    ...S.asesmen.map(a=>[a.nama||"Komponen", angka(a.bobot)]),
    ["Total", totalBobot()]
  ]);
  info["!cols"] = [{wch:64},{wch:10}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Nilai");
  XLSX.utils.book_append_sheet(wb, info, "Petunjuk");
  XLSX.writeFile(wb, namaBerkas("Template-Nilai","xlsx"));
  toast("Template diunduh — isi di Excel, lalu impor kembali");
}
function imporExcel(input){
  const f = input.files[0]; if(!f) return;
  if(!S.asesmen.length){ input.value=""; return toast("Susun rencana asesmen dahulu"); }
  const r = new FileReader();
  r.onload = ev => {
    try{
      const wb = XLSX.read(new Uint8Array(ev.target.result), {type:"array"});
      const nsheet = wb.SheetNames.find(n=>norm(n)==="nilai") || wb.SheetNames[0];
      const baris = XLSX.utils.sheet_to_json(wb.Sheets[nsheet], {header:1, blankrows:false, defval:""});
      const iKepala = baris.findIndex(b => b.some(sel => norm(sel)==="nim"));
      if(iKepala < 0) throw new Error("Kolom NIM tidak ditemukan");
      const kepala = baris[iKepala].map(norm);
      const kolNim = kepala.indexOf("nim");
      const kolNama = kepala.findIndex(h=>h==="nama"||h==="nama mahasiswa");
      const petaKolom = S.asesmen.map(a=>{
        const target = norm(a.nama);
        let k = kepala.indexOf(target);
        if(k<0 && target) k = kepala.findIndex(h=>h && (h.includes(target)||target.includes(h)));
        return k;
      });
      const takTerbaca = S.asesmen.filter((a,ix)=>petaKolom[ix]<0).map(a=>a.nama||"(tanpa nama)");
      let baru=0, ubah=0;
      baris.slice(iKepala+1).forEach(b=>{
        const nim = String(b[kolNim]??"").trim();
        if(!nim) return;
        let m = S.mahasiswa.find(x=>String(x.nim).trim()===nim);
        if(m){ ubah++; } else { m = {nim, nama:"", nilai:{}, perbaikan:"", nilaiPerbaikan:{}, tglPerbaikan:"", nilaiSoal:{}}; S.mahasiswa.push(m); baru++; }
        if(!m.nilaiSoal) m.nilaiSoal = {};
        if(kolNama>=0 && String(b[kolNama]??"").trim()) m.nama = String(b[kolNama]).trim();
        S.asesmen.forEach((a,ix)=>{
          const k = petaKolom[ix]; if(k<0) return;
          if(komponenAdaSoal(a)) return;   /* nilai komponen bersoal berasal dari skor soal, bukan impor langsung */
          const sel = b[k];
          if(sel===""||sel===undefined||sel===null) return;
          m.nilai[a.id] = Math.max(0, Math.min(100, angka(sel)));
        });
      });
      simpan(); render();
      toast(`Impor selesai: ${baru} mahasiswa baru, ${ubah} diperbarui` + (takTerbaca.length? ` — kolom tak ditemukan: ${takTerbaca.join(", ")}` : ""));
    }catch(e){
      toast("Gagal membaca berkas: " + e.message + ". Pastikan ada kolom NIM pada baris judul.");
    }
  };
  r.readAsArrayBuffer(f); input.value = "";
}
function eksporNilaiExcel(){
  if(!S.mahasiswa.length) return toast("Belum ada mahasiswa untuk diekspor");
  const H = hitungCapaian();
  const subD = H.sub.filter(s=>s.jumlahDinilai);
  const kolKel = S.asesmen.length? JENIS().map(k=>`${k} (${f1(bobotKelompokAktual(k))}%)`) : [];
  const kolKA = [];
  const kepala = ["No","NIM","Nama"].concat(S.asesmen.map(a=>`${a.nama||"Komponen"} (${f1(a.bobot)}%)`))
                 .concat(kolKel).concat(kolKA)
                 .concat(subD.map(s=>s.id)).concat(S.cpmk.map(c=>c.id))
                 .concat(["Nilai Akhir","Huruf","Nilai Akhir (sebelum perbaikan)","Sub-CPMK belum tercapai (nilai awal)",
                          "Asesmen perbaikan","Hasil perbaikan","Status perbaikan"]);
  const isi = S.mahasiswa.map((m,ix)=>{
    const na = nilaiAkhir(m), naAwal = nilaiAkhir(m, true);
    const gagal = subD.map(s=>({s, v:capaianSubMhs(m,s.id,true), hasil:nilaiPerbaikanSub(m,s.id), akhir:capaianSubMhs(m,s.id)}))
                      .filter(x=>x.v!==null && x.v<H.batas);
    const adaHasil = gagal.some(g=>g.hasil!==null);
    return [ix+1, m.nim, m.nama]
      .concat(S.asesmen.map(a=> m.nilai[a.id] ?? ""))
      .concat(S.asesmen.length? JENIS().map(k=>{ const v = nilaiKelompokMhs(m,k); return v===null? "" : b2(v); }) : [])
      .concat(subD.map(s=>{ const v = capaianSubMhs(m,s.id); return v===null? "" : b2(v); }))
      .concat(S.cpmk.map(c=>{ const v = capaianCPMKMhs(m,c.id); return v===null? "" : b2(v); }))
      .concat([b2(na), huruf(na), b2(naAwal),
        gagal.map(g=>`${g.s.id} (${b2(g.v)})`).join("; "),
        m.perbaikan || gagal.map(g=> g.s.perbaikan || `perbaikan pada ${g.s.asesmen.join(", ")||"asesmen terkait"}`).join("; "),
        adaHasil? gagal.filter(g=>g.hasil!==null).map(g=>`${g.s.id}: ${b2(g.v)} -> ${b2(g.akhir)}`).join("; ") : "",
        !gagal.length? "" : (!adaHasil? "Belum dinilai" : (gagal.every(g=>g.akhir!==null && g.akhir>=H.batas)? "Tuntas" : "Belum tuntas"))]);
  });
  const ws = XLSX.utils.aoa_to_sheet([kepala].concat(isi));
  ws["!cols"] = [{wch:5},{wch:14},{wch:26}]
    .concat(S.asesmen.map(()=>({wch:13}))).concat(S.asesmen.length? JENIS().map(()=>({wch:12})) : [])
    .concat(subD.map(()=>({wch:12}))).concat(S.cpmk.map(()=>({wch:11})))
    .concat([{wch:11},{wch:7},{wch:14},{wch:30},{wch:30},{wch:38},{wch:14}]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Nilai");
  if(S.asesmen.length) XLSX.utils.book_append_sheet(wb, sheetKomponen(), "Kelompok Asesmen");
  XLSX.utils.book_append_sheet(wb, sheetRekap(), "Rekap Capaian");
  XLSX.writeFile(wb, namaBerkas("Daftar-Nilai","xlsx"));
  toast("Daftar nilai (per Sub-CPMK + kelompok asesmen) diekspor ke Excel");
}
/* Sheet khusus tiga komponen nilai: Assignment, UTS, UAS (skala 0-100, siap disalin ke sistem kampus) */
function sheetKomponen(){
  const kepala = ["No","NIM","Nama"]
    .concat(JENIS().map(k=>`${k} (${f1(bobotKelompokAktual(k))}%)`))
    .concat(["Nilai Akhir","Huruf"]);
  const isi = S.mahasiswa.map((m,ix)=>{
    const na = nilaiAkhir(m);
    return [ix+1, m.nim, m.nama]
      .concat(JENIS().map(k=>{ const v = nilaiKelompokMhs(m,k); return v===null? "" : b2(v); }))
      .concat([b2(na), huruf(na)]);
  });
  const akhirSemua = S.mahasiswa.map(nilaiAkhir);
  const rataAkhir = akhirSemua.length? akhirSemua.reduce((a,b)=>a+b,0)/akhirSemua.length : 0;
  const rata = ["","","Rata-rata kelas"]
    .concat(JENIS().map(k=>{ const v = rataKelompok(k); return v===null? "" : b2(v); }))
    .concat([b2(rataAkhir), ""]);
  const ws = XLSX.utils.aoa_to_sheet([kepala].concat(isi).concat([rata]));
  ws["!cols"] = [{wch:5},{wch:14},{wch:26},{wch:17},{wch:13},{wch:13},{wch:11},{wch:7}];
  return ws;
}
function sheetRekap(){
  const i = S.identitas, H = hitungCapaian();
  const aoa = [
    ["PORTOFOLIO PERKULIAHAN — REKAP CAPAIAN"],
    ["Mata Kuliah", i.mk], ["Kode", i.kode], ["Kelas", i.kelas],
    ["Semester / Tahun", `${i.semester} ${i.tahun}`], ["Dosen", i.dosen],
    ["Jumlah mahasiswa", S.mahasiswa.length],
    ["Rata-rata kelas", b2(H.rataKelas)], ["IPK kelas", b2(H.ipk)],
    ["Batas ketercapaian", H.batas],
    [],
    ["CAPAIAN SUB-CPMK"], ["Kode","CPMK","Rata-rata","% Mhs tercapai","Status","Diukur oleh"],
    ...H.sub.map(s=>[s.id, s.cpmkId, s.jumlahDinilai? b2(s.rata):"", s.jumlahDinilai? b2(s.persenTercapai):"",
                     s.jumlahDinilai? (s.tercapai?"Tercapai":"Belum tercapai") : "Tanpa asesmen", s.asesmen.join(", ")]),
    [],
    ["CAPAIAN CPMK"], ["Kode","Deskripsi","Rata-rata","% Mhs tercapai","Status"],
    ...H.cpmk.map(c=>[c.id, c.deskripsi, c.jumlahDinilai? b2(c.rata):"", c.jumlahDinilai? b2(c.persenTercapai):"", c.jumlahDinilai?(c.tercapai?"Tercapai":"Belum tercapai"):""]),
    [],
    ["CAPAIAN CPL"], ["Kode","Deskripsi","Rata-rata","Jumlah CPMK pendukung","Status"],
    ...H.cpl.map(c=>[c.id, c.deskripsi, c.jumlahDinilai? b2(c.rata):"", c.jumlahCPMK, c.jumlahDinilai?(c.tercapai?"Tercapai":"Belum tercapai"):""]),
    [],
    ["DISTRIBUSI NILAI"], H.distribusi.map(d=>d.h), H.distribusi.map(d=>d.n)
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{wch:16},{wch:46},{wch:12},{wch:18},{wch:18},{wch:28}];
  return ws;
}
function eksporRekapExcel(){
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheetRekap(), "Rekap Capaian");
  XLSX.writeFile(wb, namaBerkas("Rekap-Capaian","xlsx"));
  toast("Rekap capaian diekspor ke Excel");
}

/* Bobot komponen asesmen untuk satu Sub-CPMK: rata-rata (bobot/n) atau manual per Sub */
function bobotAsSub(a, subId){
  if(!a) return 0;
  /* Komponen bersoal: andil ke Sub-CPMK = jumlah bobot soal yang memetakan Sub-CPMK itu */
  if(komponenAdaSoal(a)) return a.soal.reduce((t,s)=>t+bobotSoalAsSub(a,s,subId),0);
  if(!Array.isArray(a.subIds) || !a.subIds.includes(subId)) return 0;
  if(a.rata!==false) return a.subIds.length? angka(a.bobot)/a.subIds.length : 0;
  return angka((a.subBobot||{})[subId])||0;
}
function totalBobotSub(a){ return a.subIds.reduce((t,sid)=>t+bobotAsSub(a,sid),0); }
/* Bobot CPMK untuk satu CPL: rata-rata (100/n) atau manual per CPL */
function bobotCpmkCpl(c, cplId){
  if(!c || !Array.isArray(c.cplIds) || !c.cplIds.includes(cplId)) return 0;
  if(c.rata!==false) return c.cplIds.length? 100/c.cplIds.length : 0;
  return angka((c.cplBobot||{})[cplId])||0;
}
function totalBobotCpl(c){ return c.cplIds.reduce((t,pid)=>t+bobotCpmkCpl(c,pid),0); }

/* ---------- 7. Perhitungan capaian: asesmen → Sub-CPMK → CPMK → CPL ---------- */
/* ---------- Pengampu: dosen tunggal atau team teaching ---------- */
function dosenPJ(){
  const i = S.identitas;
  if(i.modeTim && i.tim.length){
    const pj = i.tim.find(t=>t.pj) || i.tim[0];
    return {nama: pj.nama||"", nidn: pj.nidn||""};
  }
  return {nama: i.dosen||"", nidn: i.nidn||""};
}
function daftarPengampu(){
  const i = S.identitas;
  if(i.modeTim && i.tim.length)
    return i.tim.filter(t=>t.nama).map(t=>t.nama + (t.nidn?" (NIDN. "+t.nidn+")":"") + (t.pj?" \u2014 PJ":"")).join("; ");
  return i.dosen + (i.nidn?" (NIDN. "+i.nidn+")":"");
}
function jumlahPengampu(){
  const i = S.identitas;
  return i.modeTim? i.tim.filter(t=>t.nama).length : (i.dosen?1:0);
}
function ubahModeTim(el){
  const i = S.identitas;
  i.modeTim = el.value==="tim";
  if(i.modeTim && !i.tim.length) i.tim = [{nama:i.dosen||"", nidn:i.nidn||"", pj:true}];
  simpan(); render();
}
function tambahAnggota(){
  S.identitas.tim.push({nama:"", nidn:"", pj:!S.identitas.tim.some(t=>t.pj)});
  simpan(); render();
}
function hapusAnggota(ix){
  const t = S.identitas.tim, adalahPJ = t[ix].pj;
  t.splice(ix,1);
  if(adalahPJ && t.length) t[0].pj = true;
  simpan(); render();
}
function ubahAnggota(ix, kunci, el){ S.identitas.tim[ix][kunci] = el.value; simpan(); }
function jadikanPJ(ix){ S.identitas.tim.forEach((t,k)=>t.pj = (k===ix)); simpan(); render(); }

/* Batas maksimum nilai hasil perbaikan (kosong = mengikuti batas kelulusan) */
function maksPerbaikan(){
  const b = angka(S.evaluasi.maksPerbaikan);
  return b>0 ? b : (angka(S.evaluasi.batasCapaian)||70);
}
function nilaiPerbaikanSub(m, subId){
  const v = (m && m.nilaiPerbaikan)? m.nilaiPerbaikan[subId] : undefined;
  return (v===undefined || v===null || v==="")? null : angka(v);
}
/* Bobot total sebuah Sub-CPMK terhadap nilai akhir (%) */
function bobotSubTotal(subId){ return S.asesmen.reduce((t,a)=>t+bobotAsSub(a,subId),0); }
/* capaianSubMhs(m,sub)        → setelah perbaikan (dipakai semua perhitungan)
   capaianSubMhs(m,sub,true)   → nilai awal, sebelum perbaikan */
function capaianSubMhs(m, subId, mentah){
  let jumlah = 0, bobot = 0;
  S.asesmen.forEach(a=>{
    if(komponenAdaSoal(a)){
      /* Komponen bersoal: tiap soal menyumbang skornya sendiri ke Sub-CPMK yang dipetakannya */
      a.soal.forEach(s=>{
        const w = bobotSoalAsSub(a, s, subId);
        if(w<=0) return;
        const sc = skorSoal(m, a, s);
        if(sc!==undefined){ jumlah += sc*w; bobot += w; }
      });
    } else {
      const w = bobotAsSub(a, subId);
      if(w>0){
        const vB = nilaiKomp(m, a.id);
        if(vB!==undefined){ jumlah += vB*w; bobot += w; }
      }
    }
  });
  const awal = bobot>0 ? jumlah/bobot : null;
  if(mentah || awal===null) return awal;
  const p = nilaiPerbaikanSub(m, subId);
  if(p===null) return awal;
  return Math.min(maksPerbaikan(), Math.max(awal, p));
}
function capaianCPMKMhs(m, cpmkId, mentah){
  const nilai = S.subcpmk.filter(s=>s.cpmkId===cpmkId).map(s=>capaianSubMhs(m,s.id,mentah)).filter(v=>v!==null);
  return nilai.length? nilai.reduce((a,b)=>a+b,0)/nilai.length : null;
}
function capaianCPLMhs(m, cplId, mentah){
  let jumlah = 0, bobot = 0;
  S.cpmk.forEach(c=>{
    const w = bobotCpmkCpl(c, cplId);
    if(w>0){
      const v = capaianCPMKMhs(m, c.id, mentah);
      if(v!==null){ jumlah += v*w; bobot += w; }
    }
  });
  return bobot>0 ? jumlah/bobot : null;
}
/* Apakah mahasiswa punya nilai perbaikan yang benar-benar menaikkan capaian? */
function adaPerbaikan(m){
  return S.subcpmk.some(s=>{
    const a0 = capaianSubMhs(m,s.id,true), a1 = capaianSubMhs(m,s.id);
    return a0!==null && a1!==null && a1>a0+1e-9;
  });
}
function rekap(nilaiPerMhs, batas){
  const v = nilaiPerMhs.filter(x=>x!==null);
  const rata = v.length? v.reduce((a,b)=>a+b,0)/v.length : 0;
  const lulus = v.filter(x=>x>=batas).length;
  return {rata, persenTercapai: v.length? lulus/v.length*100 : 0, jumlahDinilai:v.length, tercapai: v.length>0 && rata>=batas};
}
function hitungCapaian(){
  const batas = angka(S.evaluasi.batasCapaian)||70;
  const sub = S.subcpmk.map(s=>Object.assign({id:s.id, deskripsi:s.deskripsi, cpmkId:s.cpmkId, perbaikan:s.perbaikan||"",
      asesmen: S.asesmen.filter(a=>subIdsAsesmen(a).includes(s.id)).map(a=>a.nama||"(tanpa nama)"),
      awal: rekap(S.mahasiswa.map(m=>capaianSubMhs(m,s.id,true)), batas)},
      rekap(S.mahasiswa.map(m=>capaianSubMhs(m,s.id)), batas)));
  const cpmk = S.cpmk.map(c=>Object.assign({id:c.id, deskripsi:c.deskripsi, cplIds:c.cplIds,
      subIds: S.subcpmk.filter(s=>s.cpmkId===c.id).map(s=>s.id),
      awal: rekap(S.mahasiswa.map(m=>capaianCPMKMhs(m,c.id,true)), batas)},
      rekap(S.mahasiswa.map(m=>capaianCPMKMhs(m,c.id)), batas)));
  const cpl = S.cpl.map(p=>Object.assign({id:p.id, deskripsi:p.deskripsi,
      jumlahCPMK: S.cpmk.filter(c=>c.cplIds.includes(p.id)).length,
      awal: rekap(S.mahasiswa.map(m=>capaianCPLMhs(m,p.id,true)), batas)},
      rekap(S.mahasiswa.map(m=>capaianCPLMhs(m,p.id)), batas)));
  const akhir = S.mahasiswa.map(nilaiAkhir);
  const distribusi = SKALA.map(s=>({h:s.h, n:akhir.filter(v=>huruf(v)===s.h).length}));
  const bobotMutu = {A:4, AB:3.5, B:3, BC:2.5, C:2, D:1, E:0};
  const ipk = akhir.length? akhir.reduce((t,v)=>t+bobotMutu[huruf(v)],0)/akhir.length : 0;
  // mahasiswa yang belum mencapai Sub-CPMK tertentu
  const perbaikan = S.mahasiswa.map(m=>{
    const gagal = sub.map(s=>({sub:s, nilai:capaianSubMhs(m,s.id,true),
        hasil:nilaiPerbaikanSub(m,s.id), akhir:capaianSubMhs(m,s.id)}))
      .filter(x=>x.nilai!==null && x.nilai<batas);
    const nAwal = nilaiAkhir(m,true), nAkhir = nilaiAkhir(m);
    return {nim:m.nim, nama:m.nama, gagal, nAwal, nAkhir,
            tuntas: gagal.length>0 && gagal.every(g=>g.akhir!==null && g.akhir>=batas)};
  }).filter(x=>x.gagal.length);
  const adaHasilPerbaikan = perbaikan.some(p=>p.gagal.some(g=>g.hasil!==null));
  return {batas, sub, cpmk, cpl, distribusi, ipk, perbaikan, adaHasilPerbaikan,
          rataKelas: akhir.length? akhir.reduce((a,b)=>a+b,0)/akhir.length : 0,
          maks: akhir.length? Math.max(...akhir):0, min: akhir.length? Math.min(...akhir):0};
}
/* ---------- Grafik SVG (dipakai di layar maupun cetak) ---------- */
/* Grafik perbandingan capaian sebelum & sesudah perbaikan */
function svgBatangGanda(judul, data, batas){
  const W = 720, kiriP = 44, kananP = 14, atasP = 34, bawahP = 66;
  const n = Math.max(1, data.length);
  const jarak = (W - kiriP - kananP) / n;
  const lebarBar = Math.min(26, jarak/2 - 8);
  const H = 268, tinggiPlot = H - atasP - bawahP;
  const y = v => atasP + tinggiPlot * (1 - Math.min(100, Math.max(0, v))/100);
  const sumbuY = [0,25,50,75,100].map(v=>`
    <line x1="${kiriP}" y1="${y(v)}" x2="${W-kananP}" y2="${y(v)}" stroke="#DDE3E9" stroke-width="1"/>
    <text x="${kiriP-8}" y="${y(v)+4}" text-anchor="end" font-size="10" fill="#7A8896">${v}</text>`).join("");
  const bar = data.map((d,i)=>{
    const xT = kiriP + jarak*i + jarak/2;
    const x1 = xT - lebarBar - 3, x2 = xT + 3;
    const t1 = Math.max(1, atasP + tinggiPlot - y(d.awal)), t2 = Math.max(1, atasP + tinggiPlot - y(d.akhir));
    return `<rect x="${x1}" y="${y(d.awal)}" width="${lebarBar}" height="${t1}" fill="#9FB3C8" rx="2"/>
      <text x="${x1+lebarBar/2}" y="${y(d.awal)-4}" text-anchor="middle" font-size="9" fill="#5A6B7B">${f1(d.awal)}</text>
      <rect x="${x2}" y="${y(d.akhir)}" width="${lebarBar}" height="${t2}" fill="${d.akhir>=batas?"#2F7D4F":"#B3402E"}" rx="2"/>
      <text x="${x2+lebarBar/2}" y="${y(d.akhir)-4}" text-anchor="middle" font-size="9" fill="#16324F">${f1(d.akhir)}</text>
      <text x="${xT}" y="${H-bawahP+16}" text-anchor="middle" font-size="10" fill="#33475B">${esc(d.label)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(judul)}" font-family="Arial, Helvetica, sans-serif">
    <text x="${W/2}" y="18" text-anchor="middle" font-size="12" font-weight="700" fill="#16324F">${esc(judul)}</text>
    ${sumbuY}
    <line x1="${kiriP}" y1="${y(batas)}" x2="${W-kananP}" y2="${y(batas)}" stroke="#C99117" stroke-width="1.4" stroke-dasharray="6 4"/>
    <text x="${W-kananP}" y="${y(batas)-5}" text-anchor="end" font-size="10" fill="#8A6410">batas ${f1(batas)}</text>
    ${bar}
    <g transform="translate(${kiriP},${H-16})" font-size="10" fill="#33475B">
      <rect x="0" y="-9" width="12" height="10" fill="#9FB3C8" rx="2"/><text x="17" y="0">Sebelum perbaikan</text>
      <rect x="130" y="-9" width="12" height="10" fill="#2F7D4F" rx="2"/><text x="147" y="0">Setelah perbaikan</text>
    </g></svg>`;
}
function svgBatang(judul, data, batas, opsi){
  opsi = opsi || {};
  const W = 720, kiriP = 44, kananP = 14, atasP = 34, bawahP = 58;
  const n = Math.max(1, data.length);
  const lebarBar = Math.min(64, (W - kiriP - kananP) / n - 12);
  const jarak = (W - kiriP - kananP) / n;
  const H = 260, tinggiPlot = H - atasP - bawahP;
  const y = v => atasP + tinggiPlot * (1 - Math.min(100, Math.max(0, v))/100);
  const sumbuY = [0,25,50,75,100].map(v=>`
    <line x1="${kiriP}" y1="${y(v)}" x2="${W-kananP}" y2="${y(v)}" stroke="#DDE3E9" stroke-width="1"/>
    <text x="${kiriP-8}" y="${y(v)+4}" text-anchor="end" font-size="10" fill="#7A8896">${v}</text>`).join("");
  const bar = data.map((d,i)=>{
    const x = kiriP + jarak*i + (jarak-lebarBar)/2;
    const tinggi = Math.max(1, atasP + tinggiPlot - y(d.nilai));
    const warna = d.nilai>=batas ? "#2F7D4F" : "#B3402E";
    return `<rect x="${x}" y="${y(d.nilai)}" width="${lebarBar}" height="${tinggi}" fill="${warna}" rx="2"/>
      <text x="${x+lebarBar/2}" y="${y(d.nilai)-5}" text-anchor="middle" font-size="10" font-weight="700" fill="#1C2733">${f2(d.nilai)}</text>
      <text x="${x+lebarBar/2}" y="${H-bawahP+15}" text-anchor="middle" font-size="10" fill="#5A6B7B">${esc(d.label)}</text>`;
  }).join("");
  const garisBatas = `<line x1="${kiriP}" y1="${y(batas)}" x2="${W-kananP}" y2="${y(batas)}" stroke="#C99117" stroke-width="1.5" stroke-dasharray="6 4"/>
    <text x="${W-kananP}" y="${y(batas)-5}" text-anchor="end" font-size="10" font-weight="700" fill="#8A6410">Batas ${f2(batas)}</text>`;
  const legenda = opsi.tanpaLegenda? "" : `
    <rect x="${kiriP}" y="${H-16}" width="10" height="10" fill="#2F7D4F"/><text x="${kiriP+15}" y="${H-7}" font-size="10" fill="#5A6B7B">Tercapai</text>
    <rect x="${kiriP+80}" y="${H-16}" width="10" height="10" fill="#B3402E"/><text x="${kiriP+95}" y="${H-7}" font-size="10" fill="#5A6B7B">Belum tercapai</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:720px" role="img" aria-label="${esc(judul)}" font-family="Arial, Helvetica, sans-serif">
    <text x="${kiriP}" y="18" font-size="12" font-weight="700" fill="#16324F">${esc(judul)}</text>
    ${sumbuY}${bar}${garisBatas}${legenda}
    <line x1="${kiriP}" y1="${atasP+tinggiPlot}" x2="${W-kananP}" y2="${atasP+tinggiPlot}" stroke="#94A5B4" stroke-width="1"/>
  </svg>`;
}
function svgDistribusi(distribusi){
  const W = 480, H = 230, kiriP = 36, bawahP = 40, atasP = 30;
  const maks = Math.max(1, ...distribusi.map(d=>d.n));
  const jarak = (W - kiriP - 14)/distribusi.length;
  const tinggiPlot = H - atasP - bawahP;
  const bar = distribusi.map((d,i)=>{
    const h = tinggiPlot * d.n/maks, x = kiriP + jarak*i + jarak*0.2, w = jarak*0.6, yy = atasP + tinggiPlot - h;
    return `<rect x="${x}" y="${yy}" width="${w}" height="${Math.max(d.n?2:0,h)}" fill="#24558A" rx="2"/>
      <text x="${x+w/2}" y="${yy-5}" text-anchor="middle" font-size="10" font-weight="700" fill="#1C2733">${d.n}</text>
      <text x="${x+w/2}" y="${H-bawahP+16}" text-anchor="middle" font-size="11" font-weight="700" fill="#5A6B7B">${d.h}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:480px" role="img" aria-label="Distribusi nilai akhir" font-family="Arial, Helvetica, sans-serif">
    <text x="${kiriP}" y="16" font-size="12" font-weight="700" fill="#16324F">Distribusi nilai akhir</text>
    ${bar}
    <line x1="${kiriP}" y1="${atasP+tinggiPlot}" x2="${W-14}" y2="${atasP+tinggiPlot}" stroke="#94A5B4" stroke-width="1"/>
  </svg>`;
}
/* Radar Sub-CPMK: data = [{label, nilai}], skala 0-100, garis batas ketercapaian */
function svgRadar(data, batas){
  const W = 460, H = 440, cx = W/2, cy = 212, R = 148;
  const n = data.length;
  const titik = (i, r) => {
    const a = -Math.PI/2 + i*2*Math.PI/n;
    return [cx + r*Math.cos(a), cy + r*Math.sin(a)];
  };
  const poli = r => data.map((_,i)=>titik(i, r).map(v=>v.toFixed(1)).join(",")).join(" ");
  const cincin = [25,50,75,100].map(v=>`
    <polygon points="${poli(R*v/100)}" fill="none" stroke="#DDE3E9" stroke-width="1"/>
    <text x="${cx+4}" y="${cy - R*v/100 - 3}" font-size="9" fill="#7A8896">${v}</text>`).join("");
  const sumbu = data.map((d,i)=>{
    const [x,y] = titik(i, R);
    const [lx,ly] = titik(i, R+20);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#C9D4DE" stroke-width="1"/>
      <text x="${lx.toFixed(1)}" y="${(ly+4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#33475B">${esc(d.label)}</text>`;
  }).join("");
  const nilaiPoli = data.map((d,i)=>titik(i, R*Math.min(100,Math.max(0,d.nilai))/100).map(v=>v.toFixed(1)).join(",")).join(" ");
  const titikNilai = data.map((d,i)=>{
    const [x,y] = titik(i, R*Math.min(100,Math.max(0,d.nilai))/100);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${d.nilai>=batas?"#2F7D4F":"#B3402E"}"/>
      <text x="${x.toFixed(1)}" y="${(y-7).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#1C2733">${f1(d.nilai)}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Radar capaian Sub-CPMK" font-family="Arial, Helvetica, sans-serif">
    ${cincin}${sumbu}
    <polygon points="${poli(R*Math.min(100,Math.max(0,batas))/100)}" fill="none" stroke="#C99117" stroke-width="1.4" stroke-dasharray="6 4"/>
    <polygon points="${nilaiPoli}" fill="rgba(36,85,138,.22)" stroke="#24558A" stroke-width="1.8"/>
    ${titikNilai}
    <g transform="translate(${cx-110},${H-16})" font-size="10" fill="#33475B">
      <rect x="0" y="-9" width="12" height="10" fill="rgba(36,85,138,.35)" stroke="#24558A"/><text x="17" y="0">Capaian Sub-CPMK</text>
      <line x1="140" y1="-4" x2="160" y2="-4" stroke="#C99117" stroke-width="1.6" stroke-dasharray="5 3"/><text x="165" y="0">Batas ${f1(batas)}</text>
    </g></svg>`;
}
function bukaRadar(ix){
  const m = S.mahasiswa[ix]; if(!m) return;
  const H = hitungCapaian();
  const data = H.sub.filter(s=>s.jumlahDinilai)
    .map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), nilai:capaianSubMhs(m,s.id)}))
    .filter(d=>d.nilai!==null);
  document.getElementById("radarJudul").textContent = "Radar Sub-CPMK — " + (m.nama||m.nim||("Mahasiswa "+(ix+1)));
  document.getElementById("radarIsi").innerHTML = !data.length
    ? `<p style="font-size:.9rem;color:var(--tinta-2)">Belum ada nilai Sub-CPMK yang dapat dihitung untuk mahasiswa ini.</p>`
    : (data.length>=3
        ? svgRadar(data, H.batas)
        : `<p style="font-size:.82rem;color:var(--tinta-2);margin-bottom:8px">Radar membutuhkan minimal 3 Sub-CPMK ternilai — ditampilkan sebagai grafik batang.</p>`
          + svgBatang("Capaian Sub-CPMK — "+(m.nama||m.nim||""), data, H.batas))
    + `<p style="font-size:.82rem;color:var(--tinta-2);margin-top:8px">Nilai akhir: <b>${f2(nilaiAkhir(m))}</b> (${huruf(nilaiAkhir(m))}) · batas ketercapaian ${f1(H.batas)}.</p>`;
  document.getElementById("radarLatar").classList.add("tampil");
}
function tutupRadar(){ document.getElementById("radarLatar").classList.remove("tampil"); }
function ubahBatas(el){ S.evaluasi.batasCapaian = angka(el.value); simpan(); renderJagaPosisi(); }
function ubahPerbaikanMhs(nim, el){
  const m = S.mahasiswa.find(x=>String(x.nim)===String(nim));
  if(m){ m.perbaikan = el.value; simpan(); }
}
function ubahNilaiPerbaikan(nim, subId, el){
  const m = S.mahasiswa.find(x=>String(x.nim)===String(nim));
  if(!m) return;
  if(!m.nilaiPerbaikan || typeof m.nilaiPerbaikan!=="object") m.nilaiPerbaikan = {};
  const v = el.value.trim();
  if(v==="") delete m.nilaiPerbaikan[subId]; else m.nilaiPerbaikan[subId] = angka(v);
  simpan();
  segarkanBarisPerbaikan(m, subId, el);   /* baris diperbarui di tempat */
  segarkanRingkasCapaian(el);             /* dasbor di atas ikut diperbarui, layar tetap di tempatnya */
}
/* Segarkan blok ringkasan (statistik, grafik, tabel sebelum/sesudah) tanpa membuat halaman melompat:
   posisi elemen acuan dikunci, perubahan tinggi di atasnya dikompensasi dengan menggeser gulir. */
function segarkanRingkasCapaian(acuan){
  const wadah = document.getElementById("ringkasCapaian");
  if(!wadah) return;
  const atasLama = acuan? acuan.getBoundingClientRect().top : null;
  wadah.innerHTML = ringkasCapaian(hitungCapaian());
  if(atasLama!==null){
    const selisih = acuan.getBoundingClientRect().top - atasLama;
    if(Math.abs(selisih) > 0.5) window.scrollBy(0, selisih);
  }
}
/* Perbarui lencana hasil & status baris tanpa membangun ulang halaman */
function segarkanBarisPerbaikan(m, subId, el){
  const batas = angka(S.evaluasi.batasCapaian)||70;
  const lencana = el.parentElement.querySelector(".lencana-hasil");
  if(lencana){
    const ada = nilaiPerbaikanSub(m, subId)!==null;
    const akhir = capaianSubMhs(m, subId);
    lencana.textContent = ada? `jadi ${f2(akhir)}` : "";
    lencana.className = "lencana lencana-hasil" + (ada? (akhir>=batas? " capai":" gagal") : " sembunyi");
  }
  const sel = document.querySelector(`[data-status="${String(m.nim).replace(/"/g,"")}"]`);
  if(sel){
    const gagal = S.subcpmk.map(s=>({s, awal:capaianSubMhs(m,s.id,true), akhir:capaianSubMhs(m,s.id)}))
      .filter(x=>x.awal!==null && x.awal<batas);
    const adaHasil = gagal.some(x=>nilaiPerbaikanSub(m,x.s.id)!==null);
    const tuntas = gagal.length>0 && gagal.every(x=>x.akhir!==null && x.akhir>=batas);
    const nA = nilaiAkhir(m,true), nB = nilaiAkhir(m);
    sel.innerHTML = (!adaHasil? `<span class="lencana">belum dinilai</span>`
      : (tuntas? `<span class="lencana capai">tuntas</span>` : `<span class="lencana gagal">belum tuntas</span>`))
      + (S.evaluasi.perbaikanUbahAkhir!==false && nB>nA+0.005
        ? `<div style="font-size:.78rem; color:var(--tinta-2); margin-top:5px">nilai akhir<br>${f2(nA)} → <b>${f2(nB)}</b> (${huruf(nB)})</div>` : "");
  }
}
/* Tanggal ISO (yyyy-mm-dd) → "12 Juli 2026" untuk dokumen cetak */
const BULAN_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
function tglIndo(t){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t||"").trim());
  return m? `${+m[3]} ${BULAN_ID[+m[2]-1]} ${m[1]}` : String(t||"");
}
/* Teks bebas ("12 Juli 2026", "12/07/2026") → ISO agar terbaca pemilih tanggal */
function keISO(t){
  t = String(t||"").trim();
  if(!t || /^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  let m = /^(\d{1,2})\s+([A-Za-z\u00C0-\u024F]+)\s+(\d{4})$/.exec(t);
  if(m){
    const bi = BULAN_ID.findIndex(b=>b.toLowerCase().startsWith(m[2].toLowerCase().slice(0,3)));
    if(bi>=0) return `${m[3]}-${String(bi+1).padStart(2,"0")}-${String(+m[1]).padStart(2,"0")}`;
  }
  m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(t);
  return m? `${m[3]}-${String(+m[2]).padStart(2,"0")}-${String(+m[1]).padStart(2,"0")}` : "";
}
function ubahTglPerbaikan(nim, el){
  const m = S.mahasiswa.find(x=>String(x.nim)===String(nim));
  if(m){ m.tglPerbaikan = el.value; simpan(); }
}
function ubahKebijakanPerbaikan(kunci, el){
  S.evaluasi[kunci] = kunci==="perbaikanUbahAkhir"? el.checked : el.value;
  simpan(); renderJagaPosisi();
}
function saranPerbaikan(gagal){
  return gagal.map(g=> g.sub.perbaikan? g.sub.perbaikan : `perbaikan pada ${g.sub.asesmen.join(", ")||"asesmen terkait"} (${g.sub.id})`).join("; ");
}
function ringkasCapaian(H){
  const dataSub = H.sub.filter(s=>s.jumlahDinilai).map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), nilai:s.rata}));
  const dataCpmk = H.cpmk.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  const dataCpl = H.cpl.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  return `
  <div class="statistik">
    <div class="stat"><div class="angka">${S.mahasiswa.length}</div><div class="ket">Mahasiswa</div></div>
    <div class="stat"><div class="angka">${f2(H.rataKelas)}</div><div class="ket">Rata-rata kelas</div></div>
    <div class="stat"><div class="angka">${H.sub.filter(s=>s.tercapai).length}/${H.sub.filter(s=>s.jumlahDinilai).length}</div><div class="ket">Sub-CPMK tercapai</div></div>
    <div class="stat"><div class="angka">${H.cpl.filter(c=>c.tercapai).length}/${H.cpl.length}</div><div class="ket">CPL tercapai</div></div>
    ${H.perbaikan.length? `<div class="stat"><div class="angka">${H.perbaikan.filter(p=>p.tuntas).length}/${H.perbaikan.length}</div><div class="ket">Tuntas setelah perbaikan</div></div>`:""}
  </div>
  ${H.adaHasilPerbaikan? `<div class="info">Sebagian mahasiswa telah mengikuti <b>asesmen perbaikan</b>. Seluruh tabel dan grafik di bawah menampilkan capaian <b>setelah perbaikan</b>, dengan nilai <b>sebelum perbaikan</b> ditampilkan sebagai pembanding.</div>`:""}
  <div class="kartu">${H.adaHasilPerbaikan
      ? svgBatangGanda("Capaian Sub-CPMK (rata-rata kelas) — sebelum vs sesudah perbaikan",
          H.sub.filter(s=>s.jumlahDinilai).map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), awal:s.awal.rata, akhir:s.rata})), H.batas)
      : svgBatang("Capaian Sub-CPMK (rata-rata kelas)", dataSub, H.batas)}</div>
  <div class="kartu">${H.adaHasilPerbaikan
      ? svgBatangGanda("Capaian CPMK (rata-rata kelas) — sebelum vs sesudah perbaikan",
          H.cpmk.filter(c=>c.jumlahDinilai).map(c=>({label:c.id.replace(/CPMK\s*/i,"C"), awal:c.awal.rata, akhir:c.rata})), H.batas)
      : svgBatang("Capaian CPMK (rata-rata kelas)", dataCpmk, H.batas)}</div>
  <div class="kartu">${H.adaHasilPerbaikan
      ? svgBatangGanda("Capaian CPL — sebelum vs sesudah perbaikan",
          H.cpl.filter(c=>c.jumlahDinilai).map(c=>({label:c.id.replace(/CPL\s*/i,"CPL"), awal:c.awal.rata, akhir:c.rata})), H.batas)
      : svgBatang("Capaian CPL", dataCpl, H.batas)}</div>
  <div class="kartu">${svgDistribusi(H.distribusi)}<p style="font-size:.84rem;color:var(--tinta-2);margin-top:6px">IPK kelas: <b>${f2(H.ipk)}</b></p></div>
  ${S.asesmen.length? `<div class="kartu"><h3>Rekap komponen penilaian \u2014 Assignment / UTS / UAS</h3>
    <p style="font-size:.84rem; color:var(--tinta-2); margin-bottom:10px">
      Nilai tiap kelompok diskalakan ke 0\u2013100 dari komponen anggotanya
      (${JENIS().map(k=>`<b>${k}</b> ${f1(bobotKelompokAktual(k))}% \u00b7 ${anggotaKelompok(k).length} komponen`).join(" \u00b7 ")}).
      Inilah tiga angka yang tinggal disalin ke sistem kampus. Kelompok tiap komponen terisi otomatis dan dapat diubah pada tabel komponen di langkah Rencana Asesmen.
      ${H.adaHasilPerbaikan?`Nilai di bawah <b>sudah termasuk hasil asesmen perbaikan</b>; angka dalam kurung adalah nilai sebelum perbaikan.`:""}
      Tersedia juga pada <b>ekspor Excel</b>; dokumen portofolio tetap memakai rincian komponen.</p>
    <div style="overflow-x:auto"><table><thead><tr><th style="width:44px">No</th><th style="width:110px">NIM</th><th>Nama</th>
      ${JENIS().map(k=>`<th style="width:120px; text-align:center">${k}<br><small style="font-weight:400; color:var(--tinta-2)">${f1(bobotKelompokAktual(k))}%</small></th>`).join("")}
      <th style="width:96px; text-align:center">Nilai Akhir</th><th style="width:74px; text-align:center">Huruf</th>
      <th style="width:64px; text-align:center" title="Pratinjau radar Sub-CPMK tiap mahasiswa">Radar</th></tr></thead>
    <tbody>${S.mahasiswa.map((m,ix)=>{
      const na = nilaiAkhir(m);
      return `<tr><td>${ix+1}</td><td>${esc(m.nim)}</td><td>${esc(m.nama)}</td>
        ${JENIS().map(k=>{const v=nilaiKelompokMhs(m,k), v0=nilaiKelompokMhs(m,k,true);
          return `<td style="text-align:center">${v===null?"\u2014":f2(v)}${v!==null&&v0!==null&&v>v0+0.005?`<br><small style="color:var(--tinta-2)">(awal ${f2(v0)})</small>`:""}</td>`;}).join("")}
        <td style="text-align:center"><b>${f2(na)}</b></td><td style="text-align:center">${huruf(na)}</td>
        <td style="text-align:center"><button class="tbl tbl-garis" style="padding:2px 8px; font-size:.95rem; line-height:1.3"
          onclick="bukaRadar(${ix})" title="Tinjau radar Sub-CPMK — ${esc(m.nama||m.nim||("Mahasiswa "+(ix+1)))}"
          aria-label="Tinjau radar Sub-CPMK ${esc(m.nama||m.nim||("Mahasiswa "+(ix+1)))}">👁</button></td></tr>`;}).join("")}
      <tr style="background:var(--abu); font-weight:700"><td colspan="3" style="text-align:right">Rata-rata kelas</td>
        ${JENIS().map(k=>{const v=rataKelompok(k); return `<td style="text-align:center">${v===null?"\u2014":f2(v)}</td>`;}).join("")}
        <td style="text-align:center">${f2(H.rataKelas)}</td><td></td><td></td></tr>
    </tbody></table></div></div>`:""}
  <div class="kartu"><h3>Rincian Sub-CPMK</h3>
    <table><thead><tr><th>Sub-CPMK</th>${H.adaHasilPerbaikan?`<th style="width:110px">Sebelum perbaikan</th>`:""}
      <th style="width:90px">${H.adaHasilPerbaikan?"Setelah perbaikan":"Rata-rata"}</th><th style="width:120px">% Mhs tercapai</th><th style="width:110px">Status</th><th>Diukur oleh</th></tr></thead>
    <tbody>${H.sub.map(s=>`<tr><td><b title="${esc(s.deskripsi)}" style="cursor:help; border-bottom:1px dotted var(--tinta-2)">${esc(s.id)}</b></td>
      ${H.adaHasilPerbaikan?`<td style="color:var(--tinta-2)">${s.jumlahDinilai? f2(s.awal.rata):"—"}${s.jumlahDinilai&&s.rata>s.awal.rata+0.005?` <span style="color:var(--hijau)">↑</span>`:""}</td>`:""}
      <td><b>${s.jumlahDinilai? f2(s.rata):"—"}</b></td><td>${s.jumlahDinilai? f2(s.persenTercapai)+"%":"—"}${H.adaHasilPerbaikan&&s.jumlahDinilai&&s.persenTercapai>s.awal.persenTercapai+0.005?`<br><small style="color:var(--tinta-2)">(awal ${f2(s.awal.persenTercapai)}%)</small>`:""}</td>
      <td>${s.jumlahDinilai? `<span class="lencana ${s.tercapai?'capai':'gagal'}">${s.tercapai?'Tercapai':'Belum'}</span>`:'<span class="lencana gagal">Tanpa asesmen</span>'}</td>
      <td style="font-size:.8rem;color:var(--tinta-2)">${s.asesmen.map(esc).join(", ")||"—"}</td></tr>`).join("")}
    </tbody></table></div>
  ${H.adaHasilPerbaikan? `<div class="kartu"><h3>Nilai sebelum dan sesudah perbaikan</h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Rincian tiap mahasiswa yang mengikuti asesmen perbaikan: capaian tiap Sub-CPMK yang diperbaiki, serta nilai akhir dan huruf mutunya.</p>
    <table><thead><tr><th style="width:92px">NIM</th><th style="width:140px">Nama</th>
      <th>Sub-CPMK yang diperbaiki (sebelum → sesudah)</th>
      <th style="width:150px">Nilai akhir</th><th style="width:90px">Huruf</th></tr></thead>
    <tbody>${H.perbaikan.filter(p=>p.gagal.some(g=>g.hasil!==null)).map(p=>{
      const naik = p.gagal.filter(g=>g.hasil!==null);
      const hA = huruf(p.nAwal), hB = huruf(p.nAkhir);
      return `<tr><td>${esc(p.nim)}</td><td>${esc(p.nama)}</td>
        <td>${naik.map(g=>`<span class="kode-tag" title="${esc(g.sub.deskripsi)}">${esc(g.sub.id)}</span>
          <span style="color:var(--merah)">${f2(g.nilai)}</span> → <b style="color:${g.akhir>=H.batas?"var(--hijau)":"var(--merah)"}">${f2(g.akhir)}</b>`).join("<br>")}</td>
        <td>${f2(p.nAwal)} → <b>${f2(p.nAkhir)}</b>${p.nAkhir>p.nAwal+0.005?` <span style="color:var(--hijau)">↑${f2(p.nAkhir-p.nAwal)}</span>`:""}</td>
        <td>${hA===hB? hB : `${hA} → <b>${hB}</b>`}</td></tr>`;}).join("")}
    </tbody></table></div>`:""}`;
}

function rCapaian(){
  if(!S.mahasiswa.length || !S.asesmen.length)
    return `<div class="peringatan">Lengkapi <b>Rencana Asesmen</b> dan <b>Nilai mahasiswa</b> terlebih dahulu untuk melihat capaian.</div>`;
  const H = hitungCapaian();
  const dataSub = H.sub.filter(s=>s.jumlahDinilai).map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), nilai:s.rata}));
  const dataCpmk = H.cpmk.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  const dataCpl = H.cpl.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  return `
  <div class="kartu" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
    <label for="batas" style="font-weight:600;font-size:.86rem">Batas ketercapaian (nilai minimal dianggap tercapai):</label>
    <input type="number" id="batas" data-fokus="batas" value="${H.batas}" min="0" max="100" style="width:90px" onchange="ubahBatas(this)">
    <button class="tbl tbl-garis" style="margin-left:auto" onclick="eksporRekapExcel()">📊 Ekspor rekap ke Excel</button>
  </div>
  <div id="ringkasCapaian">${ringkasCapaian(H)}</div>
  <div class="kartu"><h3>Radar Sub-CPMK per mahasiswa</h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Klik nama mahasiswa untuk membuka <b>pratinjau radar chart</b> capaian tiap Sub-CPMK-nya (dibandingkan dengan garis batas ketercapaian ${f1(H.batas)}).</p>
    <div style="display:flex; gap:8px; flex-wrap:wrap">
      ${S.mahasiswa.map((m,ix)=>`<button class="tbl tbl-garis" onclick="bukaRadar(${ix})" title="Pratinjau radar Sub-CPMK">📈 ${esc(m.nama||m.nim||("Mahasiswa "+(ix+1)))}</button>`).join("")}
    </div>
  </div>
  ${H.perbaikan.length? `<div class="kartu"><h3>Perbaikan Sub-CPMK (${H.perbaikan.length} mahasiswa)</h3>
    <div style="display:flex; gap:16px; flex-wrap:wrap; align-items:center; background:var(--abu); border-radius:8px; padding:10px 14px; margin-bottom:12px; font-size:.84rem">
      <span><b>Kebijakan nilai perbaikan:</b></span>
      <label style="display:flex; gap:6px; align-items:center">Nilai maksimum hasil perbaikan
        <input type="number" min="0" max="100" step="0.5" value="${esc(S.evaluasi.maksPerbaikan)}" placeholder="${f1(H.batas)}"
          style="width:78px" data-fokus="maksPerbaikan" title="Kosongkan agar mengikuti batas kelulusan (${f1(H.batas)})"
          oninput="ubahKebijakanPerbaikan('maksPerbaikan',this)"></label>
      <span style="color:var(--tinta-2)">berlaku sekarang: <b>${f1(maksPerbaikan())}</b></span>
      <label style="display:flex; gap:6px; align-items:center; cursor:pointer">
        <input type="checkbox" ${S.evaluasi.perbaikanUbahAkhir!==false?"checked":""} onchange="ubahKebijakanPerbaikan('perbaikanUbahAkhir',this)">
        Nilai akhir & huruf mutu ikut diperbarui</label>
    </div>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Isi <b>rencana asesmen perbaikan</b>, lalu masukkan <b>nilai hasil perbaikan</b> tiap Sub-CPMK setelah mahasiswa mengerjakannya. Nilai awal tetap tersimpan; capaian akhir memakai nilai tertinggi antara keduanya, dibatasi maksimum ${f1(maksPerbaikan())}.</p>
    <table><thead><tr><th style="width:92px">NIM</th><th style="width:130px">Nama</th>
      <th style="width:36%">Sub-CPMK belum tercapai — nilai awal → hasil perbaikan</th>
      <th>Asesmen perbaikan yang harus dilakukan</th><th style="width:112px">Status</th></tr></thead>
    <tbody>${H.perbaikan.map(p=>{
      const m = S.mahasiswa.find(x=>String(x.nim)===String(p.nim));
      const adaHasil = p.gagal.some(g=>g.hasil!==null);
      return `<tr><td>${esc(p.nim)}</td><td>${esc(p.nama)}</td>
      <td>${p.gagal.map(g=>`<div style="display:flex; gap:6px; align-items:center; margin-bottom:4px">
          <span class="kode-tag" title="${esc(g.sub.deskripsi)}" style="flex:none">${esc(g.sub.id)}</span>
          <span style="color:var(--merah); font-variant-numeric:tabular-nums">${f2(g.nilai)}</span>
          <span style="color:var(--tinta-2)">→</span>
          <input type="number" min="0" max="100" step="0.5" value="${g.hasil===null?"":g.hasil}" placeholder="nilai"
            style="width:76px" data-fokus="np-${esc(p.nim)}-${esc(g.sub.id)}" title="Nilai hasil perbaikan ${esc(g.sub.id)}"
            oninput="ubahNilaiPerbaikan('${esc(p.nim)}','${esc(g.sub.id)}',this)"
            onchange="renderJagaPosisi()">
          <span class="lencana lencana-hasil ${g.hasil!==null? (g.akhir>=H.batas?"capai":"gagal") : "sembunyi"}">${g.hasil!==null? `jadi ${f2(g.akhir)}`:""}</span>
        </div>`).join("")}
        <label style="display:flex; gap:6px; align-items:center; margin-top:4px; font-size:.78rem; color:var(--tinta-2)">Tanggal perbaikan
          <input type="date" value="${esc(keISO(m&&m.tglPerbaikan||""))}" style="font-size:.8rem; width:auto"
            title="Tanggal pelaksanaan asesmen perbaikan (opsional)" onchange="ubahTglPerbaikan('${esc(p.nim)}',this)"></label></td>
      <td><textarea rows="3" placeholder="${esc(saranPerbaikan(p.gagal))}" oninput="ubahPerbaikanMhs('${esc(p.nim)}',this)">${esc(m&&m.perbaikan||"")}</textarea></td>
      <td data-status="${esc(p.nim)}">${!adaHasil? `<span class="lencana">belum dinilai</span>`
        : (p.tuntas? `<span class="lencana capai">tuntas</span>` : `<span class="lencana gagal">belum tuntas</span>`)}
        ${S.evaluasi.perbaikanUbahAkhir!==false && p.nAkhir>p.nAwal+0.005? `<div style="font-size:.78rem; color:var(--tinta-2); margin-top:5px">nilai akhir<br>${f2(p.nAwal)} → <b>${f2(p.nAkhir)}</b> (${huruf(p.nAkhir)})</div>`:""}</td></tr>`;}).join("")}
    </tbody></table></div>`
   : `<div class="info">Semua mahasiswa mencapai seluruh Sub-CPMK pada batas ${f2(H.batas)}.</div>`}`;
}

/* ---------- 8. Evaluasi & RTL ---------- */
function ubahEval(kunci, el){ S.evaluasi[kunci] = el.value; simpan(); }
function areaEval(kunci, label, ph){
  return `<div class="kartu"><h3>${label}</h3>
    <textarea style="min-height:110px" placeholder="${ph}" oninput="ubahEval('${kunci}',this)">${esc(S.evaluasi[kunci])}</textarea></div>`;
}
function rEvaluasi(){
  return areaEval("pendahuluan","Pendahuluan","Mata kuliah ... merupakan mata kuliah wajib pada program studi ... Portofolio ini merupakan dokumen evaluasi diri mengenai ketercapaian CPMK–CPL pelaksanaan kuliah pada semester ...")
    + areaEval("pelaksanaan","Deskripsi pelaksanaan perkuliahan & penyampaian feedback","Jumlah pertemuan, metode pembelajaran, media, kesesuaian dengan RPS, serta cara feedback dikembalikan kepada mahasiswa ...")
    + areaEval("kendala","Kendala / hambatan","Kendala yang dihadapi selama perkuliahan berlangsung ...")
    + areaEval("teachingEval","Hasil teaching evaluation","Ringkasan hasil teaching evaluation (survei mahasiswa/institusi): skor keseluruhan, aspek yang dinilai baik, masukan utama mahasiswa, serta catatan dosen ...")
    + areaEval("hasilEvaluasi","Hasil evaluasi ketercapaian","Analisis terhadap capaian Sub-CPMK/CPMK/CPL: mana yang tercapai dan yang belum, beserta dugaan penyebabnya ...")
    + areaEval("rtl","Rencana tindak lanjut (RTL)","Perbaikan untuk semester berikutnya: sebaran Sub-CPMK pada asesmen, revisi RPS, metode pembelajaran ...");
}

/* ---------- 9. Portofolio ---------- */
function htmlPortofolio(){
  const i = S.identitas, H = hitungCapaian();
  const tgl = new Date().toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
  const naratif = t => t? `<div class="naratif">${tampilTeks(t)}</div>` : `<p class="naratif"><i>(belum diisi)</i></p>`;
  const dataSub  = H.sub.filter(s=>s.jumlahDinilai).map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), nilai:s.rata}));
  const dataCpmk = H.cpmk.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  const dataCpl  = H.cpl.filter(c=>c.jumlahDinilai).map(c=>({label:c.id, nilai:c.rata}));
  const tahunCetak = new Date().getFullYear();

  /* --- Preferensi pelaporan --- */
  const pref = S.portofolio || {};
  const sembP = !!pref.sembunyikanPerbaikan;
  const asesmenLap = S.asesmen;
  const bobotLap = a => angka(a.bobot);
  const totalBobotLap = totalBobot();
  const asesmenUkur = subId => S.asesmen
    .filter(a => subIdsAsesmen(a).includes(subId))
    .map(a => a.nama||"(tanpa nama)")
    .join(", ") || "—";

  /* --- Sampul --- */
  const orientasi = (S.portofolio && S.portofolio.orientasi==="lanskap")? "lanskap" : "potret";
  const timAktif = i.modeTim && i.tim.filter(t=>t.nama).length;
  const kelasSampul = [orientasi,
    String(i.mk||"").length>34? "judul-panjang" : "",
    (timAktif && i.tim.filter(t=>t.nama).length>=3)? "tim-banyak" : ""].filter(Boolean).join(" ");
  const sampul = `<section class="sampul sampul-porto ${kelasSampul}">
    <div class="s-blok s-blok-judul">
      ${i.logo?`<img class="s-logo" src="${i.logo}" alt="Logo institusi">`:`<div class="s-logo-kosong"></div>`}
      <p class="s-atas">PORTOFOLIO PERKULIAHAN</p>
      <h1 class="s-mk">${esc(i.mk)||"NAMA MATA KULIAH"}</h1>
      <p class="s-kode">(${esc(i.kode)||"KODE MK"})</p>
      <div class="s-garis"></div>
      ${i.prodi?`<p class="s-prodi">${esc(i.prodi)}</p>`:""}
      <p class="s-prodi">Semester ${esc(i.semester)} \u2014 ${esc(i.tahun)||"\u2014"}${i.kelas?" \u2014 Kelas "+esc(i.kelas):""}</p>
    </div>
    <div class="s-blok s-blok-dosen">
      <p class="s-dosen">${timAktif?"Tim Dosen:":"Dosen:"}</p>
      ${timAktif
        ? i.tim.filter(t=>t.nama).map(t=>`<p class="s-nama">${esc(t.nama)}${t.pj?" <i>(Koordinator)</i>":""}</p>${t.nidn?`<p class="s-nidn">NIDN. ${esc(t.nidn)}</p>`:""}`).join("")
        : `<p class="s-nama">${esc(i.dosen)||"\u2014"}</p>${i.nidn?`<p class="s-nidn">NIDN. ${esc(i.nidn)}</p>`:""}`}
    </div>
    <div class="s-blok s-blok-kaki">
      ${(i.jenjang||i.prodi)?`<p class="s-kaki">${esc(i.jenjang)||esc(i.prodi)}</p>`:""}
      ${i.fakultas?`<p class="s-kaki">${esc(i.fakultas)}</p>`:""}
      ${i.universitas?`<p class="s-kaki">${esc(i.universitas)}</p>`:""}
      <p class="s-kaki">${tahunCetak}</p>
    </div>
  </section>`;

  /* --- Matriks pemetaan CPMK–CPL dan CPMK–Sub-CPMK --- */
  const matriksCPL = `<table><thead><tr><th></th>${S.cpl.map(p=>`<th style="text-align:center">${esc(p.id)}</th>`).join("")}</tr></thead>
    <tbody>${S.cpmk.map(c=>`<tr><td><b>${esc(c.id)}</b></td>${S.cpl.map(p=>`<td style="text-align:center">${c.cplIds.includes(p.id)?"V":""}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const matriksSub = `<table><thead><tr><th></th>${S.subcpmk.map(s=>`<th style="text-align:center">${esc(s.id)}</th>`).join("")}</tr></thead>
    <tbody>${S.cpmk.map(c=>`<tr><td><b>${esc(c.id)}</b></td>${S.subcpmk.map(s=>`<td style="text-align:center">${s.cpmkId===c.id?"V":""}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  /* --- Tabel nilai: kolom Sub-CPMK saja, dua desimal, sel merah bila di bawah batas --- */
  const subDinilai = H.sub.filter(s=>s.jumlahDinilai);
  const tabelNilai = `<table class="kecil"><thead><tr><th style="width:4%">No</th><th style="width:12%">NIM</th><th>Nama</th>
    ${subDinilai.map(s=>`<th style="text-align:center">${esc(s.id.replace(/Sub-?CPMK\s*/i,"S"))}</th>`).join("")}
    <th style="text-align:center">NA</th><th style="text-align:center">Huruf</th></tr></thead>
    <tbody>${S.mahasiswa.map((m,ix)=>{
      const na = nilaiAkhir(m), naAwal = nilaiAkhir(m, true);
      return `<tr><td>${ix+1}</td><td>${esc(m.nim)}</td><td>${esc(m.nama)}</td>
        ${subDinilai.map(s=>{ const v = capaianSubMhs(m,s.id,true), vAkhir = capaianSubMhs(m,s.id);
          const kurang = v!==null && v<H.batas;
          const naik = v!==null && vAkhir!==null && vAkhir>v+0.005;
          return `<td style="text-align:center" class="${kurang&&!naik?'sel-kurang':''}">${v===null?"—":f2(v)}${kurang?"*":""}${naik?`<br><small>→ ${f2(vAkhir)}ᵖ</small>`:""}</td>`;}).join("")}
        <td style="text-align:center"><b>${f2(na)}</b>${na>naAwal+0.005?`<br><small>(awal ${f2(naAwal)})</small>`:""}</td>
        <td style="text-align:center">${huruf(na)}</td></tr>`;
    }).join("")}</tbody></table>
    <p class="kaki-tabel">* nilai Sub-CPMK di bawah batas ketercapaian (${f2(H.batas)}) — ditandai dan dirinci pada tabel tindak lanjut di bawah.${H.adaHasilPerbaikan?` &nbsp; ᵖ nilai setelah asesmen perbaikan (maksimum ${f1(maksPerbaikan())}); kolom NA memuat nilai akhir setelah perbaikan dengan nilai awal dalam kurung.`:""}</p>`;

  const tabelPerbaikan = H.perbaikan.length
    ? `<table class="kecil"><thead><tr><th style="width:4%">No</th><th style="width:11%">NIM</th><th style="width:17%">Nama</th>
        <th style="width:17%">Sub-CPMK belum tercapai (nilai awal)</th><th style="width:24%">Asesmen perbaikan yang dilakukan</th>
        <th style="width:15%">Hasil perbaikan</th><th>Status</th></tr></thead>
      <tbody>${H.perbaikan.map((p,ix)=>{
        const m = S.mahasiswa.find(x=>String(x.nim)===String(p.nim));
        const adaHasil = p.gagal.some(g=>g.hasil!==null);
        return `<tr><td>${ix+1}</td><td>${esc(p.nim)}</td><td>${esc(p.nama)}</td>
        <td>${p.gagal.map(g=>`${esc(g.sub.id)} (${f2(g.nilai)})`).join("; ")}</td>
        <td>${m&&m.perbaikan? tampilTeks(m.perbaikan) : esc(saranPerbaikan(p.gagal))}${m&&m.tglPerbaikan?`<br><i>Pelaksanaan: ${esc(tglIndo(m.tglPerbaikan))}</i>`:""}</td>
        <td>${adaHasil? p.gagal.filter(g=>g.hasil!==null).map(g=>`${esc(g.sub.id)}: ${f2(g.nilai)} → <b>${f2(g.akhir)}</b>`).join("<br>") : "<i>belum dilaksanakan</i>"}
          ${adaHasil && S.evaluasi.perbaikanUbahAkhir!==false && p.nAkhir>p.nAwal+0.005? `<br>Nilai akhir: ${f2(p.nAwal)} → <b>${f2(p.nAkhir)} (${huruf(p.nAkhir)})</b>`:""}</td>
        <td style="text-align:center">${!adaHasil? "Belum dinilai" : (p.tuntas? "<b>Tuntas</b>" : "Belum tuntas")}</td></tr>`;}).join("")}
      </tbody></table>
      ${H.adaHasilPerbaikan? `<p class="kaki-tabel">Nilai awal tetap ditampilkan sebagai jejak asesmen; capaian akhir memakai nilai tertinggi antara nilai awal dan hasil perbaikan, dengan batas maksimum ${f1(maksPerbaikan())}${S.evaluasi.perbaikanUbahAkhir!==false?" — nilai akhir dan huruf mutu diperbarui sesuai kenaikan tersebut":""}.</p>`:""}`
    : `<p class="naratif">Seluruh mahasiswa mencapai semua Sub-CPMK pada batas ${f2(H.batas)}. Tidak ada asesmen perbaikan yang perlu dilakukan.</p>`;

  return `
  ${sampul}
  <section class="isi">
  <h3 class="bab">I. Pendahuluan</h3>
  ${naratif(S.evaluasi.pendahuluan)}

  <h3 class="bab">II. Informasi Mata Kuliah</h3>
  <table><tbody>
    <tr><td style="width:32%"><b>Mata Kuliah</b></td><td>${esc(i.mk)}</td></tr>
    <tr><td><b>Kode / Rumpun MK</b></td><td>${esc(i.kode)}${i.rumpun?" / "+esc(i.rumpun):""}</td></tr>
    <tr><td><b>Bobot sks</b></td><td>${esc(i.sks)} sks</td></tr>
    <tr><td><b>Semester / Kelas</b></td><td>${esc(i.semester)} ${esc(i.tahun)}${i.kelas?" / Kelas "+esc(i.kelas):""}</td></tr>
    <tr><td><b>${i.modeTim&&jumlahPengampu()>1?"Tim Dosen Pengampu":"Dosen Pengampu"}</b></td><td>${esc(daftarPengampu())||"—"}</td></tr>
    ${jumlahPengampu()>1?`<tr><td><b>Koordinator / PJ MK</b></td><td>${esc(dosenPJ().nama)||"—"}</td></tr>`:""}
    <tr><td><b>Jumlah Mahasiswa</b></td><td>${S.mahasiswa.length} orang</td></tr>
  </tbody></table>

  <p class="judul-tabel">Tabel 1. Pemetaan CPMK terhadap CPL</p>
  ${matriksCPL}
  <p class="judul-tabel">Tabel 2. Pemetaan CPMK terhadap Sub-CPMK</p>
  ${matriksSub}

  <p class="judul-tabel">Tabel 3. Rumusan CPL</p>
  <table><thead><tr><th style="width:15%">Kode</th><th>Deskripsi</th></tr></thead>
  <tbody>${S.cpl.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.deskripsi)}</td></tr>`).join("")||"<tr><td colspan=2>—</td></tr>"}</tbody></table>

  <p class="judul-tabel">Tabel 4. Rumusan CPMK</p>
  <table><thead><tr><th style="width:15%">Kode</th><th>Deskripsi</th><th style="width:16%">CPL</th></tr></thead>
  <tbody>${S.cpmk.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.deskripsi)}</td><td>${c.cplIds.map(esc).join(", ")}</td></tr>`).join("")||"<tr><td colspan=3>—</td></tr>"}</tbody></table>

  <p class="judul-tabel">Tabel 5. Rumusan Sub-CPMK</p>
  <table><thead><tr><th style="width:16%">Kode</th><th>Deskripsi</th><th style="width:12%">CPMK</th></tr></thead>
  <tbody>${S.subcpmk.map(s=>`<tr><td>${esc(s.id)}</td><td>${esc(s.deskripsi)}</td><td>${esc(s.cpmkId)}</td></tr>`).join("")||"<tr><td colspan=3>—</td></tr>"}</tbody></table>

  <h3 class="bab">III. Komponen Nilai Akhir</h3>
  <p class="judul-tabel">Tabel 6. Komponen penilaian, bobot, dan Sub-CPMK yang diukur</p>
  <table><thead><tr><th style="width:5%">No</th><th style="width:26%">Komponen</th><th style="width:11%">Bobot</th><th>Sub-CPMK yang diukur</th><th style="width:14%">CPMK</th></tr></thead>
  <tbody>${asesmenLap.map((a,ix)=>`<tr><td>${ix+1}</td><td>${esc(a.nama)}</td><td>${f2(bobotLap(a))}%</td>
    <td>${subIdsAsesmen(a).map(esc).join(", ")||"—"}</td><td>${cpmkDariAsesmen(a).map(esc).join(", ")||"—"}</td></tr>`).join("")}
  <tr><td></td><td><b>Total</b></td><td><b>${f2(totalBobotLap)}%</b></td><td></td><td></td></tr></tbody></table>

  <h3 class="bab">IV. Pelaksanaan Perkuliahan dan Feedback</h3>
  ${naratif(S.evaluasi.pelaksanaan)}
  ${S.evaluasi.kendala?`<div class="naratif"><b>Kendala:</b> ${tampilTeks(S.evaluasi.kendala)}</div>`:""}

  <h3 class="bab">V. Ketercapaian Sub-CPMK, CPMK, dan CPL</h3>
  <p class="judul-tabel">Tabel 7. Hasil pengukuran Sub-CPMK</p>
  <table class="kecil"><thead><tr><th style="width:16%">Sub-CPMK</th><th style="width:12%">CPMK</th><th style="width:12%">Rata-rata</th>
    <th style="width:16%">% Mhs tercapai</th><th style="width:14%">Status</th><th>Diukur oleh</th></tr></thead>
  <tbody>${H.sub.map(s=>`<tr><td>${esc(s.id)}</td><td>${esc(s.cpmkId)}</td><td>${s.jumlahDinilai?f2(s.rata):"—"}${H.adaHasilPerbaikan&&s.jumlahDinilai&&s.rata>s.awal.rata+0.005?`<br><small>(awal ${f2(s.awal.rata)})</small>`:""}</td>
    <td>${s.jumlahDinilai?f2(s.persenTercapai)+"%":"—"}</td>
    <td class="${s.jumlahDinilai&&!s.tercapai?'sel-kurang':''}">${s.jumlahDinilai?(s.tercapai?"Tercapai":"Belum tercapai"):"Tanpa asesmen"}</td>
    <td>${asesmenUkur(s.id)}</td></tr>`).join("")}</tbody></table>
  <div class="grafik">${svgBatang("Grafik 1. Capaian Sub-CPMK (rata-rata kelas)", dataSub, H.batas)}</div>

  <p class="judul-tabel">Tabel 8. Hasil pengukuran CPMK</p>
  <table class="kecil"><thead><tr><th style="width:14%">CPMK</th><th style="width:24%">Sub-CPMK penyusun</th><th style="width:14%">Rata-rata</th>
    <th style="width:16%">% Mhs tercapai</th><th style="width:16%">Status</th><th>CPL</th></tr></thead>
  <tbody>${H.cpmk.map(c=>`<tr><td>${esc(c.id)}</td><td>${c.subIds.map(esc).join(", ")||"—"}</td><td>${c.jumlahDinilai?f2(c.rata):"—"}</td>
    <td>${c.jumlahDinilai?f2(c.persenTercapai)+"%":"—"}</td>
    <td class="${c.jumlahDinilai&&!c.tercapai?'sel-kurang':''}">${c.jumlahDinilai?(c.tercapai?"Tercapai":"Belum tercapai"):"—"}</td>
    <td>${c.cplIds.map(esc).join(", ")}</td></tr>`).join("")}</tbody></table>
  <div class="grafik">${svgBatang("Grafik 2. Capaian CPMK (rata-rata kelas)", dataCpmk, H.batas)}</div>

  <p class="judul-tabel">Tabel 9. Hasil pengukuran CPL</p>
  <table class="kecil"><thead><tr><th style="width:14%">CPL</th><th style="width:16%">Jumlah CPMK</th><th style="width:16%">Rata-rata</th>
    <th style="width:18%">% Mhs tercapai</th><th style="width:18%">Status</th></tr></thead>
  <tbody>${H.cpl.map(c=>`<tr><td>${esc(c.id)}</td><td>${c.jumlahCPMK}</td><td>${c.jumlahDinilai?f2(c.rata):"—"}</td>
    <td>${c.jumlahDinilai?f2(c.persenTercapai)+"%":"—"}</td>
    <td class="${c.jumlahDinilai&&!c.tercapai?'sel-kurang':''}">${c.jumlahDinilai?(c.tercapai?"Tercapai":"Belum tercapai"):"—"}</td></tr>`).join("")}</tbody></table>
  <div class="grafik">${svgBatang("Grafik 3. Capaian CPL", dataCpl, H.batas)}</div>

  <h3 class="bab">VI. Distribusi Nilai Akhir</h3>
  <p class="judul-tabel">Tabel 10. Distribusi nilai mata kuliah</p>
  <table><thead><tr><th>Nilai</th>${H.distribusi.map(d=>`<th style="text-align:center">${d.h}</th>`).join("")}</tr></thead>
  <tbody><tr><td><b>Jml mahasiswa</b></td>${H.distribusi.map(d=>`<td style="text-align:center">${d.n}</td>`).join("")}</tr></tbody></table>
  <table><tbody>
    <tr><td style="width:32%"><b>Rata-rata kelas</b></td><td>${f2(H.rataKelas)}</td></tr>
    <tr><td><b>Nilai tertinggi / terendah</b></td><td>${f2(H.maks)} / ${f2(H.min)}</td></tr>
    <tr><td><b>IPK kelas</b></td><td>${f2(H.ipk)}</td></tr>
    <tr><td><b>Batas ketercapaian</b></td><td>${f2(H.batas)}</td></tr>
  </tbody></table>
  <div class="grafik">${svgDistribusi(H.distribusi)}</div>

  <h3 class="bab">VII. Daftar Nilai Sub-CPMK Mahasiswa</h3>
  ${tabelNilai}

  ${sembP? "" : `<h3 class="bab">VIII. Mahasiswa Belum Mencapai Sub-CPMK dan Tindak Lanjut Asesmen</h3>
  ${tabelPerbaikan}
  ${H.adaHasilPerbaikan? (()=>{
    const naik = H.sub.filter(s=>s.jumlahDinilai && s.rata>s.awal.rata+0.005);
    const data = naik.map(s=>({label:s.id.replace(/Sub-?CPMK\s*/i,"S"), awal:s.awal.rata, akhir:s.rata}));
    const kalimat = naik.map(s=>`${esc(s.id)} naik dari ${f2(s.awal.rata)} menjadi ${f2(s.rata)}`).join("; ");
    const tuntas = H.perbaikan.filter(p=>p.tuntas).length;
    return `<div class="grafik hindari-potong">${svgBatangGanda("Grafik 4. Capaian Sub-CPMK sebelum dan sesudah perbaikan", data, H.batas)}</div>
    <p class="naratif">Setelah pelaksanaan asesmen perbaikan, ${kalimat}. Sebanyak <b>${tuntas} dari ${H.perbaikan.length} mahasiswa</b> yang mengikuti perbaikan telah memenuhi batas ketercapaian ${f2(H.batas)}.</p>`;
  })() : ""}`}

  <h3 class="bab">${sembP?"VIII":"IX"}. Evaluasi Dosen dan Rencana Tindak Lanjut</h3>
  <p><b>Hasil teaching evaluation:</b></p>${naratif(S.evaluasi.teachingEval)}
  <p><b>Hasil evaluasi ketercapaian:</b></p>${naratif(S.evaluasi.hasilEvaluasi)}
  <p><b>Rencana tindak lanjut:</b></p>${naratif(S.evaluasi.rtl)}

  <div class="ttd hindari-potong">
    <div><p>Mengetahui,<br>Ketua Program Studi</p><div class="ruang"></div><p><b><u>${esc(i.kaprodi)||"(............................)"}</u></b>${i.kaprodiNidn?`<br>NIDN. ${esc(i.kaprodiNidn)}`:""}</p></div>
    <div><p>${tgl}<br>${jumlahPengampu()>1?"Koordinator / Penanggung Jawab MK":"Dosen Pengampu"}</p><div class="ruang"></div>
      <p><b><u>${esc(dosenPJ().nama)||"(............................)"}</u></b>${dosenPJ().nidn?`<br>NIDN. ${esc(dosenPJ().nidn)}`:""}</p></div>
  </div>
   </section>`;
}


/* =========================================================
   PETA KOMPETENSI — lampiran wajib RPS
   Tiga cara pengisian: otomatis (dari struktur CPMK/Sub-CPMK),
   digambar sendiri pada kanvas, atau diunggah sebagai gambar.
========================================================= */
const PETA_W = 960, PETA_H = 560;
const PETA_GAYA = {
  cp:        {label:"CP-MK (puncak)",  isi:"#FBF3DF", garis:"#C99117", tebal:true},
  cpmk:      {label:"CPMK",            isi:"#E7F0F8", garis:"#24558A", tebal:true},
  sub:       {label:"Sub-CPMK",        isi:"#FFFFFF", garis:"#7A93AA", tebal:false},
  prasyarat: {label:"Prasyarat",       isi:"#F4E9E6", garis:"#B3402E", tebal:false}
};
let petaPilih = null, petaAsalSambung = null, petaModeSambung = false, petaSeret = null;

const petaK = () => S.rps.peta.kanvas;
const petaCari = id => petaK().kotak.find(k=>k.id===id);

/* Pemenggalan teks sederhana agar muat di dalam kotak */
function petaBarisTeks(teks, lebar){
  const maks = Math.max(6, Math.floor((lebar-14)/6.1));
  const hasil = [];
  String(teks||"").split(/\n/).forEach(par=>{
    let baris = "";
    (par.split(/\s+/).filter(Boolean)).forEach(kata=>{
      if(!baris){ baris = kata; }
      else if((baris+" "+kata).length <= maks){ baris += " " + kata; }
      else { hasil.push(baris); baris = kata; }
    });
    hasil.push(baris);
  });
  return hasil.length? hasil : [""];
}
const petaTinggi = k => Math.max(30, petaBarisTeks(k.teks, k.w).length*14 + 14);

function petaTambahKotak(gaya){
  const kt = petaK().kotak;
  const n = kt.length;
  const kotak = {id:"K"+Date.now()+"_"+n, gaya:gaya||"sub", teks:PETA_GAYA[gaya||"sub"].label,
                 x: 40 + (n%5)*180, y: 40 + Math.floor(n/5)*70, w:160};
  kt.push(kotak);
  petaPilih = kotak.id; petaModeSambung = false; petaAsalSambung = null;
  simpan(); segarkanPeta();
}
function petaHapusKotak(){
  if(!petaPilih) return;
  petaK().kotak = petaK().kotak.filter(k=>k.id!==petaPilih);
  petaK().panah = petaK().panah.filter(p=>p.dari!==petaPilih && p.ke!==petaPilih);
  petaPilih = null; simpan(); segarkanPeta();
}
function petaUbahTeks(el){ const k = petaCari(petaPilih); if(k){ k.teks = el.value; simpan(); segarkanPeta(true); } }
function petaUbahGaya(el){ const k = petaCari(petaPilih); if(k){ k.gaya = el.value; simpan(); segarkanPeta(); } }
function petaUbahLebar(d){
  const k = petaCari(petaPilih); if(!k) return;
  k.w = Math.max(80, Math.min(PETA_W-20, k.w + d));
  simpan(); segarkanPeta();
}
function petaAlihSambung(){
  petaModeSambung = !petaModeSambung; petaAsalSambung = null;
  segarkanPeta();
  toast(petaModeSambung? "Mode hubungkan: klik kotak asal, lalu kotak tujuan." : "Mode hubungkan dimatikan.");
}
function petaKlikKotak(id){
  if(petaModeSambung){
    if(!petaAsalSambung){ petaAsalSambung = id; segarkanPeta(); return; }
    if(petaAsalSambung !== id){
      const ada = petaK().panah.some(p=>p.dari===petaAsalSambung && p.ke===id);
      if(!ada) petaK().panah.push({dari:petaAsalSambung, ke:id});
      simpan();
    }
    petaAsalSambung = null; segarkanPeta(); return;
  }
  petaPilih = id; segarkanPeta();
}
function petaHapusPanah(ix){ petaK().panah.splice(ix,1); simpan(); segarkanPeta(); }
function petaBersihkan(){
  if(!confirm("Kosongkan seluruh gambar pada kanvas peta kompetensi?")) return;
  S.rps.peta.kanvas = {kotak:[], panah:[]};
  petaPilih = null; simpan(); segarkanPeta();
}
/* Salin hasil peta otomatis ke kanvas sebagai titik awal menggambar manual */
function petaDariOtomatis(){
  if(!S.cpmk.length) return toast("Isi CPMK dan Sub-CPMK dahulu.");
  if(petaK().kotak.length && !confirm("Gambar pada kanvas akan diganti dengan susunan otomatis. Lanjutkan?")) return;
  const kotak = [], panah = [];
  const buat = (gaya, teks, x, y, w) => {
    const k = {id:"K"+kotak.length+"_"+Date.now(), gaya, teks, x, y, w:w||160};
    kotak.push(k); return k;
  };
  const kolom = S.cpmk.map(c=>({cpmk:c, sub:S.subcpmk.filter(s=>s.cpmkId===c.id)}));
  const lebarKol = Math.min(190, (PETA_W-60)/Math.max(1,kolom.length));
  const puncak = buat("cp", "CP-MK: "+(S.identitas.mk||"Mata Kuliah"), PETA_W/2-150, 20, 300);
  kolom.forEach((kol,i)=>{
    const x = 30 + i*lebarKol + (lebarKol-(lebarKol-20))/2;
    const kc = buat("cpmk", kol.cpmk.id, x, 110, lebarKol-20);
    panah.push({dari:kc.id, ke:puncak.id});
    let sebelum = kc;
    kol.sub.forEach((s,j)=>{
      const ks = buat("sub", s.id, x, 190 + j*56, lebarKol-20);
      panah.push({dari:ks.id, ke:sebelum.id});
      sebelum = ks;
    });
  });
  barisTeks(S.rps.prasyarat).forEach((p,i)=>{
    buat("prasyarat", p, 40 + i*190, PETA_H-70, 170);
  });
  S.rps.peta.kanvas = {kotak, panah};
  petaPilih = null; simpan(); segarkanPeta();
  toast("Susunan otomatis disalin ke kanvas — silakan geser dan ubah sesuai kebutuhan.");
}

/* Gambar SVG kanvas. interaktif=true menambah pegangan seret & sorotan pilihan. */
function svgKanvasPeta(interaktif){
  const K = petaK();
  const posisi = {};
  K.kotak.forEach(k=>{ posisi[k.id] = {x:k.x, y:k.y, w:k.w, h:petaTinggi(k)}; });
  const garis = K.panah.map(p=>{
    const a = posisi[p.dari], b = posisi[p.ke];
    if(!a || !b) return "";
    const ax = a.x + a.w/2, bx = b.x + b.w/2;
    /* sambung dari tepi terdekat secara vertikal */
    const dariAtas = (a.y + a.h/2) > (b.y + b.h/2);
    const y1 = dariAtas? a.y : a.y + a.h;
    const y2 = dariAtas? b.y + b.h : b.y;
    return `<line x1="${ax}" y1="${y1}" x2="${bx}" y2="${y2}" stroke="#40566B" stroke-width="1.3" marker-end="url(#ujungPanahK)"/>`;
  }).join("");
  const kotak = K.kotak.map(k=>{
    const g = PETA_GAYA[k.gaya] || PETA_GAYA.sub;
    const h = petaTinggi(k);
    const baris = petaBarisTeks(k.teks, k.w);
    const y0 = k.y + h/2 - (baris.length-1)*7 + 4;
    const pilih = interaktif && petaPilih===k.id;
    const asal  = interaktif && petaAsalSambung===k.id;
    return `<g ${interaktif?`class="peta-kotak" data-id="${esc(k.id)}" style="cursor:${petaModeSambung?"crosshair":"move"}"`:""}>
      <rect x="${k.x}" y="${k.y}" width="${k.w}" height="${h}" rx="4" fill="${g.isi}"
        stroke="${asal?"#C99117":(pilih?"#24558A":g.garis)}" stroke-width="${pilih||asal?2.4:1.2}"/>
      ${baris.map((b,i)=>`<text x="${k.x+k.w/2}" y="${y0+i*14}" text-anchor="middle" font-size="11"
        ${g.tebal?'font-weight="700"':''} fill="#16324F">${esc(b)}</text>`).join("")}
    </g>`;
  }).join("");
  return `<svg id="${interaktif?"svgPetaKanvas":""}" viewBox="0 0 ${PETA_W} ${PETA_H}" width="100%"
    style="max-width:${PETA_W}px; ${interaktif?"background:#fff; border:1px solid var(--garis); border-radius:8px; touch-action:none;":""}"
    role="img" aria-label="Peta kompetensi" font-family="Arial, Helvetica, sans-serif">
    <defs><marker id="ujungPanahK" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
      <path d="M0,0 L6,3 L0,6 z" fill="#40566B"/></marker></defs>
    ${garis}${kotak}</svg>`;
}

/* Perbarui hanya area kanvas agar posisi gulir & fokus tidak hilang.
   lewatiPanel=true dipakai saat mengetik teks agar kursor tetap di kotak isian. */
function segarkanPeta(lewatiPanel){
  const host = document.getElementById("petaKanvasHost");
  if(host) host.innerHTML = svgKanvasPeta(true);
  const panel = document.getElementById("petaPanel");
  if(panel && !lewatiPanel) panel.innerHTML = panelPeta();
  const daftar = document.getElementById("petaDaftarPanah");
  if(daftar) daftar.innerHTML = daftarPanahPeta();
  const tblS = document.getElementById("petaTblSambung");
  if(tblS) tblS.textContent = petaModeSambung? "✓ Mode hubungkan aktif" : "🔗 Hubungkan kotak";
}
function panelPeta(){
  const k = petaCari(petaPilih);
  if(!k) return `<p style="font-size:.82rem; color:var(--tinta-2); margin:0">
    Belum ada kotak terpilih. Klik salah satu kotak pada kanvas untuk mengubah teks, warna, atau lebarnya.</p>`;
  return `<div style="display:flex; gap:8px; align-items:flex-start; flex-wrap:wrap">
    <div style="flex:1; min-width:220px">
      <label style="font-size:.72rem; font-weight:700; color:var(--tinta-2); display:block; margin-bottom:3px">Teks kotak terpilih</label>
      <textarea rows="2" style="width:100%" placeholder="Tulis isi kotak — tekan Enter untuk baris baru"
        oninput="petaUbahTeks(this)">${esc(k.teks)}</textarea>
    </div>
    <div>
      <label style="font-size:.72rem; font-weight:700; color:var(--tinta-2); display:block; margin-bottom:3px">Jenis</label>
      <select onchange="petaUbahGaya(this)">
        ${Object.keys(PETA_GAYA).map(g=>`<option value="${g}" ${k.gaya===g?"selected":""}>${PETA_GAYA[g].label}</option>`).join("")}
      </select>
    </div>
    <div>
      <label style="font-size:.72rem; font-weight:700; color:var(--tinta-2); display:block; margin-bottom:3px">Lebar</label>
      <button class="tbl tbl-garis" onclick="petaUbahLebar(-20)">−</button>
      <button class="tbl tbl-garis" onclick="petaUbahLebar(20)">+</button>
    </div>
    <div>
      <label style="font-size:.72rem; font-weight:700; color:var(--tinta-2); display:block; margin-bottom:3px">&nbsp;</label>
      <button class="tbl-hapus" onclick="petaHapusKotak()" title="Hapus kotak terpilih">✕ Hapus kotak</button>
    </div>
  </div>`;
}
function daftarPanahPeta(){
  const K = petaK();
  if(!K.panah.length) return `<span style="font-size:.8rem; color:var(--tinta-2)">Belum ada garis penghubung.</span>`;
  return K.panah.map((p,ix)=>{
    const a = petaCari(p.dari), b = petaCari(p.ke);
    const nm = x => x? (String(x.teks||"").split(/\n/)[0].slice(0,22) || "(kosong)") : "(terhapus)";
    return `<span class="chip">${esc(nm(a))} → ${esc(nm(b))}<button title="Hapus garis" onclick="petaHapusPanah(${ix})">✕</button></span>`;
  }).join("");
}
/* Seret kotak dengan pointer (mouse & sentuh) */
function petaKoordinat(evt, svg){
  const ctm = svg.getScreenCTM(); if(!ctm) return null;
  const p = svg.createSVGPoint(); p.x = evt.clientX; p.y = evt.clientY;
  return p.matrixTransform(ctm.inverse());
}
document.addEventListener("pointerdown", e=>{
  const g = e.target.closest && e.target.closest(".peta-kotak");
  if(!g) return;
  const svg = document.getElementById("svgPetaKanvas"); if(!svg) return;
  const id = g.getAttribute("data-id"), k = petaCari(id); if(!k) return;
  petaKlikKotak(id);
  if(petaModeSambung) return;
  const t = petaKoordinat(e, svg); if(!t) return;
  petaSeret = {id, dx: t.x - k.x, dy: t.y - k.y, geser:false};
  e.preventDefault();
});
document.addEventListener("pointermove", e=>{
  if(!petaSeret) return;
  const svg = document.getElementById("svgPetaKanvas"); if(!svg) return;
  const t = petaKoordinat(e, svg); if(!t) return;
  const k = petaCari(petaSeret.id); if(!k) return;
  k.x = Math.max(0, Math.min(PETA_W - k.w, Math.round(t.x - petaSeret.dx)));
  k.y = Math.max(0, Math.min(PETA_H - petaTinggi(k), Math.round(t.y - petaSeret.dy)));
  petaSeret.geser = true;
  const host = document.getElementById("petaKanvasHost");
  if(host) host.innerHTML = svgKanvasPeta(true);
});
document.addEventListener("pointerup", ()=>{
  if(petaSeret && petaSeret.geser) simpan();
  petaSeret = null;
});
/* Unggah gambar peta kompetensi */
function unggahPeta(input){
  const f = input.files[0]; if(!f) return;
  if(f.size > 3*1024*1024){ input.value=""; return toast("Gambar terlalu besar (maks 3 MB)."); }
  const rd = new FileReader();
  rd.onload = () => { S.rps.peta.gambar = rd.result; S.rps.peta.gambarNama = f.name; simpan(); render(); toast("Gambar peta kompetensi tersimpan"); };
  rd.readAsDataURL(f); input.value = "";
}
function hapusGambarPeta(){ S.rps.peta.gambar = ""; S.rps.peta.gambarNama = ""; simpan(); render(); }
function ubahModePeta(el){ S.rps.peta.mode = el.value; petaPilih = null; simpan(); render(); }

/* Peta yang benar-benar dicetak pada lampiran RPS */
function svgPetaCetak(){
  const p = S.rps.peta;
  if(p.mode==="gambar")
    return p.gambar? `<img src="${p.gambar}" alt="Peta kompetensi" style="max-width:100%; display:block; margin:0 auto">`
                   : `<p class="naratif">Gambar peta kompetensi belum diunggah.</p>`;
  if(p.mode==="kanvas")
    return petaK().kotak.length? svgKanvasPeta(false)
                              : `<p class="naratif">Peta kompetensi pada kanvas belum digambar.</p>`;
  return svgPetaKompetensi() || `<p class="naratif">Peta otomatis membutuhkan data CPMK dan Sub-CPMK.</p>`;
}

/* Kartu editor peta kompetensi pada langkah RPS */
function kartuPetaKompetensi(){
  const p = S.rps.peta;
  const pilihan = [["otomatis","Otomatis dari CPMK & Sub-CPMK"],["kanvas","Gambar sendiri (kanvas)"],["gambar","Unggah gambar"]];
  return `<div class="kartu"><h3>Lampiran: Peta Kompetensi <span class="kode-tag">wajib</span></h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">
      Peta kompetensi <b>selalu disertakan</b> pada lampiran RPS. Pilih cara penyusunannya:
      dibangkitkan otomatis dari struktur CPMK/Sub-CPMK, digambar sendiri pada kanvas, atau diunggah sebagai gambar.</p>
    <div style="display:flex; gap:14px; flex-wrap:wrap; margin-bottom:12px">
      ${pilihan.map(([v,l])=>`<label style="display:flex; gap:6px; align-items:center; font-size:.86rem; cursor:pointer">
        <input type="radio" name="modePeta" value="${v}" ${p.mode===v?"checked":""} onchange="ubahModePeta(this)"> ${l}</label>`).join("")}
    </div>
    ${p.mode==="otomatis"? `
      <p style="font-size:.82rem;color:var(--tinta-2);margin-bottom:8px">Disusun otomatis: CP-MK di puncak, CPMK di bawahnya, Sub-CPMK menurun tiap kolom, serta mata kuliah prasyarat di bawah garis <i>entry behaviour</i>.</p>
      <div style="overflow:auto; background:#fff; border:1px solid var(--garis); border-radius:8px; padding:10px">
        ${svgPetaKompetensi() || `<p style="font-size:.85rem;color:var(--tinta-2);margin:0">Isi <b>CPMK</b> dan <b>Sub-CPMK</b> terlebih dahulu agar peta otomatis terbentuk.</p>`}
      </div>` : ""}
    ${p.mode==="kanvas"? `
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px">
        ${Object.keys(PETA_GAYA).map(g=>`<button class="tbl tbl-garis" onclick="petaTambahKotak('${g}')">+ ${PETA_GAYA[g].label}</button>`).join("")}
        <button class="tbl tbl-garis" id="petaTblSambung" onclick="petaAlihSambung()">${petaModeSambung?"✓ Mode hubungkan aktif":"🔗 Hubungkan kotak"}</button>
        <button class="tbl tbl-garis" onclick="petaDariOtomatis()" title="Salin susunan otomatis lalu ubah sesuai kebutuhan">⚡ Isi dari peta otomatis</button>
        <button class="tbl-hapus" onclick="petaBersihkan()">Kosongkan kanvas</button>
      </div>
      <p style="font-size:.8rem;color:var(--tinta-2);margin-bottom:8px">Klik kotak untuk memilih, seret untuk memindahkan. Untuk membuat garis: tekan <b>Hubungkan kotak</b>, klik kotak asal, lalu kotak tujuan.</p>
      <div id="petaKanvasHost" style="overflow:auto">${svgKanvasPeta(true)}</div>
      <div id="petaPanel" style="margin-top:10px; border:1px solid var(--garis); border-radius:8px; padding:10px 12px">${panelPeta()}</div>
      <div style="margin-top:8px">
        <label style="font-size:.72rem; font-weight:700; color:var(--tinta-2); display:block; margin-bottom:4px">Garis penghubung</label>
        <div id="petaDaftarPanah">${daftarPanahPeta()}</div>
      </div>` : ""}
    ${p.mode==="gambar"? `
      <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:10px">
        <button class="tbl tbl-garis" onclick="document.getElementById('filePeta').click()">🖼 Pilih gambar peta kompetensi</button>
        <input type="file" id="filePeta" accept="image/*" style="display:none" onchange="unggahPeta(this)">
        ${p.gambar? `<button class="tbl-hapus" onclick="hapusGambarPeta()">Hapus gambar</button>
          <span style="font-size:.82rem; color:var(--tinta-2)">${esc(p.gambarNama)}</span>` : ""}
      </div>
      ${p.gambar? `<img src="${p.gambar}" alt="Peta kompetensi" style="max-width:100%; border:1px solid var(--garis); border-radius:8px; background:#fff">`
        : `<p style="font-size:.85rem;color:var(--tinta-2)">Belum ada gambar. Unggah hasil peta kompetensi yang Anda buat sendiri (maks 3 MB).</p>`}` : ""}
    <div class="isian" style="margin-top:12px"><label>Keterangan peta (opsional — dicetak di bawah gambar)</label>
      <textarea rows="2" placeholder="Penjelasan singkat alur kompetensi ..." oninput="S.rps.peta.catatan=this.value; simpan();">${esc(p.catatan)}</textarea></div>
  </div>`;
}

/* Peta kompetensi: prasyarat (bawah garis entry behaviour) -> Sub-CPMK per CPMK -> CPMK -> CP-MK */
function svgPetaKompetensi(){
  if(!S.cpmk.length) return "";
  const kolom = S.cpmk.map(c=>({cpmk:c, sub:S.subcpmk.filter(s=>s.cpmkId===c.id)}));
  const nKol = kolom.length;
  const lebarKol = Math.max(150, Math.min(220, 900/nKol));
  const W = Math.max(640, nKol*lebarKol + 40);
  const maksSub = Math.max(1, ...kolom.map(k=>k.sub.length));
  const hKotak = 30, jarakY = 14;
  const yCP = 24, yCPMK = yCP + hKotak + 34;
  const ySubAwal = yCPMK + hKotak + 30;
  const yEntry = ySubAwal + maksSub*(hKotak+jarakY) + 8;
  const prasyarat = barisTeks(S.rps.prasyarat);
  const H = yEntry + (prasyarat.length? 62 : 26);
  const tengah = W/2;
  let s = "";
  const kotak = (x,y,w,teks,isi,garis,tebal)=>`
    <rect x="${x}" y="${y}" width="${w}" height="${hKotak}" rx="4" fill="${isi}" stroke="${garis}" stroke-width="1.2"/>
    <text x="${x+w/2}" y="${y+hKotak/2+4}" text-anchor="middle" font-size="11" ${tebal?'font-weight="700"':''} fill="#16324F">${esc(teks)}</text>`;
  const panah = (x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#40566B" stroke-width="1.2" marker-end="url(#ujungPanah)"/>`;
  // CP-MK puncak
  const wCP = Math.min(300, W-80);
  s += kotak(tengah-wCP/2, yCP, wCP, "CP-MK: "+(S.identitas.mk||"Mata Kuliah"), "#FBF3DF", "#C99117", true);
  kolom.forEach((k,i)=>{
    const xT = 20 + i*((W-40)/nKol) + ((W-40)/nKol - (lebarKol-26))/2;
    const w = lebarKol-26, xTengah = xT+w/2;
    s += kotak(xT, yCPMK, w, k.cpmk.id, "#E7F0F8", "#24558A", true);
    s += panah(xTengah, yCPMK, tengah, yCP+hKotak);
    k.sub.forEach((sub,j)=>{
      const y = ySubAwal + j*(hKotak+jarakY);
      s += kotak(xT, y, w, sub.id, "#FFFFFF", "#7A93AA", false);
      s += panah(xTengah, y, xTengah, j===0? yCPMK+hKotak : y-jarakY);
    });
  });
  // garis entry behaviour + prasyarat
  s += `<line x1="16" y1="${yEntry}" x2="${W-16}" y2="${yEntry}" stroke="#B3402E" stroke-width="1.4" stroke-dasharray="8 5"/>
    <text x="${W-18}" y="${yEntry-5}" text-anchor="end" font-size="10" font-style="italic" fill="#B3402E">garis entry behaviour</text>`;
  if(prasyarat.length){
    const wP = Math.min(210, (W-60)/prasyarat.length);
    prasyarat.forEach((p,i)=>{
      const x = tengah - (prasyarat.length*wP + (prasyarat.length-1)*14)/2 + i*(wP+14);
      s += kotak(x, yEntry+16, wP, p, "#F4E9E6", "#B3402E", false);
      s += panah(x+wP/2, yEntry+16, x+wP/2, yEntry+2);
    });
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="Peta kompetensi" font-family="Arial, Helvetica, sans-serif">
    <defs><marker id="ujungPanah" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#40566B"/></marker></defs>
    ${s}</svg>`;
}

const tahunCetakSekarang = () => new Date().getFullYear();
/* Sampul RPS \u2014 sejajar dengan sampul portofolio */
function sampulRPS(){
  const i = S.identitas, r = S.rps;
  const tim = i.modeTim && i.tim.filter(t=>t.nama).length;
  return `<section class="sampul sampul-rps">
    ${i.logo?`<img class="s-logo" src="${i.logo}" alt="Logo institusi">`:`<div class="s-logo-kosong"></div>`}
    <p class="s-atas">RENCANA PEMBELAJARAN SEMESTER</p>
    <h1 class="s-mk">${esc(i.mk)||"NAMA MATA KULIAH"}</h1>
    <p class="s-kode">(${esc(i.kode)||"KODE MK"}) \u00b7 ${esc(i.sks)} sks</p>
    <p class="s-prodi">Semester ${esc(i.semester)} \u2014 ${esc(i.tahun)||"\u2014"}${i.kelas?" \u2014 Kelas "+esc(i.kelas):""}</p>
    <p class="s-dosen">${tim?"Tim Dosen Pengampu :":"Dosen Pengampu :"}</p>
    ${tim
      ? i.tim.filter(t=>t.nama).map(t=>`<p class="s-nama">${esc(t.nama)}${t.nidn?" \u2014 NIDN. "+esc(t.nidn):""}${t.pj?" <i>(Koordinator)</i>":""}</p>`).join("")
      : `<p class="s-nama">${esc(i.dosen)||"\u2014"}</p>${i.nidn?`<p class="s-nama">NIDN. ${esc(i.nidn)}</p>`:""}`}
    <div class="s-tutup">
      <p class="s-kaki">${esc(i.prodi)}</p>
      <p class="s-kaki">${esc(i.fakultas)}</p>
      <p class="s-kaki">${esc(i.universitas)}</p>
      <p class="s-kaki">${esc(tglIndo(r.tanggal))||tahunCetakSekarang()}</p>
    </div>
  </section>`;
}

/* ---------- Dokumen RPS (cetak lanskap) ---------- */
const barisTeks = t => String(t||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);

function htmlRPS(){
  const i = S.identitas, r = S.rps;
  const batas = angka(S.evaluasi.batasCapaian)||70;
  const naratif = t => t? `<div class="naratif">${tampilTeks(t)}</div>` : `<p class="naratif"><i>(belum diisi)</i></p>`;
  const noSub = id => String(id).replace(/\D+/g,"") || esc(id);

  /* korelasi CP dan asesmen: satu baris per Sub-CPMK; kolom mengikuti kategori yang dipakai */
  const kategoriUnik = [...new Set(S.asesmen.map(a=>(a.kategori||"Lainnya").trim()||"Lainnya"))];
  const selKat = (s, kategori) => {
    const daftar = S.asesmen.filter(a=>((a.kategori||"Lainnya").trim()||"Lainnya")===kategori && subIdsAsesmen(a).includes(s.id));
    return daftar.map(a=>`${esc(a.nama||"—")} (${f1(bobotAsSub(a, s.id))}%)`).join("<br>");
  };
  const barisKorelasi = S.subcpmk.map(s=>{
    const cpmk = S.cpmk.find(c=>c.id===s.cpmkId);
    const cpls = cpmk? cpmk.cplIds.map(x=>String(x).replace(/\D+/g,"")||x).join(", ") : "—";
    const bpmp = [...new Set(S.rps.minggu.filter(m=>m.jenis==="reguler" && m.subIds.includes(s.id)).map(m=>teksPembelajaran(m)).filter(Boolean))].join(" | ");
    const bobot = S.asesmen.reduce((t,a)=>t+bobotAsSub(a, s.id),0);
    return `<tr><td style="text-align:center">${esc(cpls)}</td><td style="text-align:center">${cpmk? noSub(cpmk.id):"—"}</td>
      <td style="text-align:center">${noSub(s.id)}</td><td>${esc(bpmp)||"—"}</td>
      ${kategoriUnik.map(k=>`<td>${selKat(s,k)||""}</td>`).join("")}
      <td style="text-align:center">${f1(bobot)}</td></tr>`;
  }).join("");
  const totalKorelasi = S.asesmen.reduce((t,a)=> t + totalBobotSub(a), 0);

  const tabelKorelasi = `<table class="kecil"><thead>
    <tr><th rowspan="2" style="width:6%">CPL</th><th rowspan="2" style="width:7%">CPMK</th><th rowspan="2" style="width:7%">Sub-CPMK</th>
      <th rowspan="2" style="width:24%">Bentuk dan Metode Pembelajaran</th><th colspan="${kategoriUnik.length}">Bentuk Asesmen</th><th rowspan="2" style="width:8%">Bobot (%)</th></tr>
    <tr>${kategoriUnik.map(k=>`<th style="width:${Math.round(48/Math.max(1,kategoriUnik.length))}%">${esc(k)}</th>`).join("")}</tr></thead>
    <tbody>${barisKorelasi}
    <tr><td colspan="${4+kategoriUnik.length}" style="text-align:right"><b>Total</b></td><td style="text-align:center"><b>${f1(totalKorelasi)}</b></td></tr></tbody></table>`;

  /* Penomoran lampiran RPS: Peta Kompetensi selalu ada, sisanya menyesuaikan pilihan dosen. */
  let noLampiran = 0;
  const adaRubrik = S.rps.cetakRubrik!==false && (S.rps.rubrikTabel||[]).length;
  const adaTugas  = S.rps.cetakTugas!==false && S.rps.tugas.length;

  /* kriteria kelulusan dari SKALA */
  const bobotMutu = {A:4, AB:3.5, B:3, BC:2.5, C:2, D:1, E:0};
  const barisSkala = SKALA.map((s,ix)=>{
    const atas = ix===0? 100 : SKALA[ix-1].min - 0.01;
    const rentang = ix===0? `${s.min} – 100` : `${s.min} – ${f2(atas)}`;
    return `<tr><td style="text-align:center">${rentang}</td><td style="text-align:center">${s.h}</td><td style="text-align:center">${String(bobotMutu[s.h]).replace(".",",")}</td></tr>`;
  }).join("");

  /* rincian rencana kegiatan — pekan berurutan dengan Sub-CPMK sama dapat digabung menjadi satu baris */
  const barisPekan = gabungMingguCetak().map(m=>{
    if(m.jenis!=="reguler") return `<tr><td style="text-align:center"><b>${esc(m.pekan)}</b></td>
      <td colspan="6" style="text-align:center"><b>${m.jenis==="uts"?"UJIAN TENGAH SEMESTER":"UJIAN AKHIR SEMESTER"}</b></td>
      <td style="text-align:center"><b>${f1(m.bobot)}</b></td></tr>`;
    const kemampuan = m.subIds.map(id=>{ const s=S.subcpmk.find(x=>x.id===id); return s? `${esc(s.deskripsi)} (${esc(s.id)})` : esc(id); }).join("<br>");
    const mpList = m.mp.filter(x=>x!=="Lainnya").concat(m.mp.includes("Lainnya")&&m.mpLain? [m.mpLain]:[]);
    const selTMD = (m.bp||mpList.length)
      ? `${m.moda?`<i>${esc(m.moda)}</i><br>`:""}${m.bp?`BP: ${esc(m.bp)}<br>`:""}${mpList.length?`MP: ${mpList.map(esc).join(", ")}<br>`:""}${esc(waktuOtomatis(m))}`
      : (esc(m.luring||"").replace(/\n/g,"<br>") + "<br>" + esc(waktuOtomatis(m)));
    const teknik = teknikTeksMinggu(m);
    const selKriteria = `${m.kriteria?`<b>Kriteria:</b> ${tampilTeks(m.kriteria)}`:""}${m.kriteria&&teknik?"<br>":""}${teknik?`<b>Teknik:</b> ${esc(teknik)}`:""}` || "—";
    const refP = m.pustaka.map(nomorPustaka).filter(n=>n!==null).sort((a,b)=>a-b);
    return `<tr><td style="text-align:center">${esc(m.pekan)}</td><td>${kemampuan||"—"}</td>
      <td>${tampilTeks(m.indikator)}</td><td>${selKriteria}</td>
      <td>${selTMD}</td><td>${tampilTeks(m.penugasan||"")}</td>
      <td>${tampilTeks(m.materi)}${refP.length?`<br>[${refP.join("], [")}]`:""}</td><td style="text-align:center">${f1(m.bobot)}</td></tr>`;
  }).join("");

  const daftarLi = arr => arr.length? `<ol class="rps-ol">${arr.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>` : `<p class="naratif"><i>(belum diisi)</i></p>`;
  const pustakaLi = t => barisTeks(t).length? `<ol class="rps-ol">${barisTeks(t).map(x=>`<li>${esc(x)}</li>`).join("")}</ol>` : `<p class="naratif">—</p>`;

  return `
  ${S.rps.cetakSampul!==false? sampulRPS() : ""}
  <div class="rps-kop">
    <p class="r1">LECTURING UNIT FOR</p>
    <p class="r2">${esc(i.kode)||"KODE"} – ${esc(i.mk)||"Nama Mata Kuliah"}</p>
    <p class="r3">Semester ${esc(i.semester)}, Academic Year ${esc(i.tahun)||"—"}</p>
  </div>
  <table class="tanpa-garis"><tbody>
    <tr><td style="width:16%">Course Term</td><td style="width:34%">: ${esc(r.periode)||"—"}</td>
        <td style="width:16%">Class</td><td>: ${esc(i.kelas)||"—"}</td></tr>
    <tr><td>Faculty</td><td>: ${esc(dosenPJ().nama)||"—"}${jumlahPengampu()>1?" (Koordinator)":""}</td><td>Credit</td><td>: ${esc(i.sks)} sks</td></tr>
    <tr><td>Email address</td><td>: ${esc(r.email)||"—"}</td><td>Program</td><td>: ${esc(i.prodi)||"—"}</td></tr>
    ${r.software||r.hardware?`<tr><td>Media (software)</td><td>: ${esc(r.software)||"—"}</td><td>Media (hardware)</td><td>: ${esc(r.hardware)||"—"}</td></tr>`:""}
    ${(i.modeTim&&jumlahPengampu()>1)||r.team?`<tr><td>Team teaching</td><td colspan="3">: ${esc((i.modeTim&&jumlahPengampu()>1)? daftarPengampu() : r.team)}</td></tr>`:""}
  </tbody></table>

  <h3 class="bab">Deskripsi Mata Kuliah</h3>
  ${naratif(r.deskripsi)}

  <h3 class="bab">CPL-PRODI yang Dibebankan pada Mata Kuliah</h3>
  <table><thead><tr><th style="width:12%">Kode</th><th>Deskripsi</th></tr></thead>
  <tbody>${S.cpl.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.deskripsi)}</td></tr>`).join("")||"<tr><td colspan=2>—</td></tr>"}</tbody></table>

  <h3 class="bab">Capaian Pembelajaran Mata Kuliah (CPMK)</h3>
  <table><thead><tr><th style="width:12%">Kode</th><th>Deskripsi</th><th style="width:14%">CPL</th></tr></thead>
  <tbody>${S.cpmk.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.deskripsi)}</td><td>${c.cplIds.map(esc).join(", ")}</td></tr>`).join("")||"<tr><td colspan=3>—</td></tr>"}</tbody></table>

  <h3 class="bab">Sub-Capaian Pembelajaran Mata Kuliah (Sub-CPMK)</h3>
  <table><thead><tr><th style="width:14%">Kode</th><th>Deskripsi</th><th style="width:12%">CPMK</th></tr></thead>
  <tbody>${S.subcpmk.map(s=>`<tr><td>${esc(s.id)}</td><td>${esc(s.deskripsi)}</td><td>${esc(s.cpmkId)}</td></tr>`).join("")||"<tr><td colspan=3>—</td></tr>"}</tbody></table>

  <h3 class="bab">Korelasi antara CP dan Asesmen</h3>
  ${tabelKorelasi}

  <h3 class="bab">Materi Kajian</h3>
  ${daftarLi(r.materi)}

  <h3 class="bab">Pustaka</h3>
  ${(()=>{const d=daftarPustaka(), u=d.filter(x=>x.grup==="Utama"), pd=d.filter(x=>x.grup==="Pendukung");
    const li=arr=>arr.length?`<ol class="rps-ol">${arr.map(x=>`<li value="${x.no}">${esc(x.teks)}</li>`).join("")}</ol>`:`<p class="naratif">—</p>`;
    return `<p class="naratif"><b>Utama:</b></p>${li(u)}<p class="naratif"><b>Pendukung:</b></p>${li(pd)}`;})()}

  <h3 class="bab">Mata Kuliah Prasyarat</h3>
  ${barisTeks(r.prasyarat).length? `<ul class="rps-ol">${barisTeks(r.prasyarat).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="naratif">—</p>`}

  <h3 class="bab">Kriteria Kelulusan</h3>
  <table style="max-width:120mm"><thead><tr><th style="text-align:center">Rentang Nilai</th><th style="text-align:center">Huruf Mutu</th><th style="text-align:center">Bobot</th></tr></thead>
  <tbody>${barisSkala}</tbody></table>
  ${r.catatanLulus? naratif(r.catatanLulus) : `<p class="naratif">Batas minimum yang harus dipenuhi mahasiswa pada tiap Sub-CPMK adalah ${f1(batas)}; jika tidak terlampaui, mahasiswa mengikuti asesmen perbaikan pada bagian tersebut.</p>`}

  <h3 class="bab">Peraturan (Tata Tertib)</h3>
  ${barisTeks(r.tataTertib).length? `<ol class="rps-ol">${barisTeks(r.tataTertib).map(x=>`<li>${esc(x)}</li>`).join("")}</ol>` : `<p class="naratif">—</p>`}

  <h3 class="bab">Rincian Rencana Kegiatan</h3>
  <table class="kecil"><thead>
    <tr><th rowspan="2" style="width:4%">Pekan Ke-</th><th rowspan="2" style="width:17%">Kemampuan akhir tiap tahapan belajar (Sub-CPMK)</th>
      <th colspan="2">Penilaian</th><th colspan="2">Bentuk & Metode Pembelajaran; Penugasan [Estimasi Waktu]</th>
      <th rowspan="2" style="width:18%">Materi Pembelajaran [Pustaka]</th><th rowspan="2" style="width:5%">Bobot (%)</th></tr>
    <tr><th style="width:14%">Indikator</th><th style="width:11%">Kriteria & Teknik</th><th style="width:13%">Tatap Muka/Daring</th><th style="width:11%">Penugasan Mahasiswa</th></tr>
    <tr>${["(1)","(2)","(3)","(4)","(5)","(6)","(7)","(8)"].map(x=>`<th style="text-align:center">${x}</th>`).join("")}</tr></thead>
    <tbody>${barisPekan}
    <tr><td colspan="7" style="text-align:right"><b>Total Bobot</b></td><td style="text-align:center"><b>${f1(totalBobotMinggu())}</b></td></tr></tbody></table>
  <div class="hindari-potong"><p class="judul-tabel">Catatan (sesuai Panduan Penyusunan KPT Dikti Edisi 3, 2019):</p>
  <ol class="rps-ol" style="font-size:8.5pt">
    <li><b>Capaian Pembelajaran Lulusan PRODI (CPL-PRODI)</b> adalah kemampuan yang dimiliki oleh setiap lulusan PRODI yang merupakan internalisasi dari sikap, penguasaan pengetahuan dan keterampilan sesuai dengan jenjang prodinya yang diperoleh melalui proses pembelajaran.</li>
    <li><b>CPL yang dibebankan pada mata kuliah</b> adalah beberapa capaian pembelajaran lulusan program studi (CPL-PRODI) yang digunakan untuk pembentukan/pengembangan sebuah mata kuliah.</li>
    <li><b>CP Mata kuliah (CPMK)</b> adalah kemampuan yang dijabarkan secara spesifik dari CPL yang dibebankan pada mata kuliah.</li>
    <li><b>Sub-CP Mata kuliah (Sub-CPMK)</b> adalah kemampuan yang dijabarkan secara spesifik dari CPMK yang dapat diukur atau diamati dan merupakan kemampuan akhir yang direncanakan pada tiap tahap pembelajaran.</li>
    <li><b>Indikator penilaian</b> adalah pernyataan spesifik dan terukur yang mengidentifikasi kemampuan atau kinerja hasil belajar mahasiswa yang disertai bukti-bukti.</li>
    <li><b>Kriteria Penilaian</b> adalah patokan yang digunakan sebagai tolok ukur ketercapaian pembelajaran, berdasarkan indikator yang telah ditetapkan; pedoman agar penilaian konsisten dan tidak bias, dapat kuantitatif maupun kualitatif.</li>
    <li><b>Bentuk penilaian:</b> tes dan non-tes.</li>
    <li><b>Bentuk pembelajaran:</b> Kuliah, Responsi, Tutorial, Seminar atau yang setara, Praktikum, Praktik Studio, Praktik Bengkel, Praktik Lapangan, Penelitian, Pengabdian Kepada Masyarakat dan/atau bentuk pembelajaran lain yang setara.</li>
    <li><b>Metode Pembelajaran:</b> Small Group Discussion, Role-Play & Simulation, Discovery Learning, Self-Directed Learning, Cooperative Learning, Collaborative Learning, Contextual Learning, Project Based Learning, dan metode lainnya yang setara.</li>
    <li><b>Materi Pembelajaran</b> adalah rincian atau uraian dari bahan kajian yang dapat disajikan dalam bentuk beberapa pokok dan sub-pokok bahasan.</li>
    <li><b>Bobot penilaian</b> adalah persentase penilaian terhadap setiap pencapaian Sub-CPMK yang besarnya proporsional dengan tingkat kesulitan pencapaiannya, dan totalnya 100%.</li>
    <li>1 sks = (50′ TM + 50′ PT + 60′ BM)/minggu; <b>TM</b>=Tatap Muka, <b>PT</b>=Penugasan Terstruktur, <b>BM</b>=Belajar Mandiri. Semester = 16 minggu pembelajaran efektif.</li>
  </ol></div>

  <div class="ttd hindari-potong" style="margin-top:26px">
    <div><p>Approved by,<br>Head of Department</p><div class="ruang"></div><p><b><u>${esc(i.kaprodi)||"(............................)"}</u></b>${i.kaprodiNidn?`<br>NIDN. ${esc(i.kaprodiNidn)}`:""}</p></div>
    <div><p>${esc(tglIndo(r.tanggal))||""}<br>${jumlahPengampu()>1?"Course Coordinator,":"Prepared by,"}</p><div class="ruang"></div>
      <p><b><u>${esc(dosenPJ().nama)||"(............................)"}</u></b>${dosenPJ().nidn?`<br>NIDN. ${esc(dosenPJ().nidn)}`:""}</p></div>
  </div>

  <h3 class="bab">Lampiran ${++noLampiran}. Peta Kompetensi</h3>
  <div class="grafik hindari-potong">${svgPetaCetak()}</div>
  ${S.rps.peta.catatan? `<p class="kaki-tabel">${tampilTeks(S.rps.peta.catatan)}</p>` : ""}

  ${adaRubrik? `<h3 class="bab">Lampiran ${++noLampiran}. Rubrik Penilaian Hasil Belajar</h3>
  ${(S.rps.rubrikTabel||[]).map((rb,ri)=>`<div class="hindari-potong">
    <p class="judul-tabel">Rubrik ${esc(rb.tipe)}${rb.nama?` — ${esc(rb.nama)}`:""}</p>
    <table class="kecil"><thead><tr>${rb.kolom.map(k=>`<th>${esc(k)}</th>`).join("")}</tr></thead>
    <tbody>${rb.baris.map(b=>`<tr>${b.map(sel=>`<td>${tampilTeks(sel)||"&nbsp;"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`).join("")}` : ""}

  ${adaTugas? `<h3 class="bab">Lampiran ${++noLampiran}. Rencana Tugas Mahasiswa</h3>
  ${S.rps.tugas.map((t,ix)=>{
    const subDesk = t.subIds.map(id=>{const s=S.subcpmk.find(x=>x.id===id); return s? `${tampilTeks(s.deskripsi)} (${esc(s.id)})` : esc(id);}).join("<br>");
    return `<div class="hindari-potong" style="margin-bottom:14px">
    <table class="rtm"><tbody>
      <tr><td colspan="4" style="text-align:center; padding:8px">
        ${i.logo?`<img src="${i.logo}" alt="Logo" style="height:44px; vertical-align:middle; margin-right:12px">`:""}
        <span style="display:inline-block; vertical-align:middle; text-align:center">
          <b style="font-size:12pt">${esc(i.universitas)||"NAMA PERGURUAN TINGGI"}</b><br>
          <b>${esc(i.fakultas)||"NAMA FAKULTAS"}</b><br>
          ${esc(i.prodi)||"NAMA DEPARTEMEN / JURUSAN / PRODI"}</span></td></tr>
      <tr><td colspan="4" style="text-align:center; background:#EAEAEA"><b style="font-size:11pt; letter-spacing:.5px">RENCANA TUGAS MAHASISWA</b></td></tr>
      <tr><td style="width:18%"><b>MATA KULIAH</b></td><td colspan="3">${esc(i.mk)||"\u2014"}</td></tr>
      <tr><td><b>KODE</b></td><td style="width:38%">${esc(i.kode)||"\u2014"}</td>
        <td style="width:16%"><b>sks</b> ${esc(i.sks)||"\u2014"}</td><td><b>SEMESTER</b> ${esc(i.semester)||"\u2014"}</td></tr>
      <tr><td><b>DOSEN PENGAMPU</b></td><td colspan="3">${esc(daftarPengampu())||"\u2014"}</td></tr>
      <tr><td><b>METODE PENUGASAN</b></td><td>${tampilTeks(t.bentukTugas)||"\u2014"}</td>
        <td colspan="2"><b>WAKTU PENGERJAAN TUGAS</b><br>${tampilTeks(t.waktu)||"\u2014"}</td></tr>
      <tr><td><b>JUDUL TUGAS</b></td><td colspan="3">${tampilTeks(t.judul)||"\u2014"}</td></tr>
      <tr><td><b>SUB CAPAIAN PEMBELAJARAN MATA KULIAH</b></td><td colspan="3">${subDesk||"\u2014"}</td></tr>
      <tr><td><b>DISKRIPSI TUGAS</b></td><td colspan="3">${tampilTeks(t.deskripsi)||"\u2014"}</td></tr>
      <tr><td><b>LANGKAH PENGERJAAN TUGAS</b></td><td colspan="3">${tampilTeks(t.metodePengerjaan)||"\u2014"}</td></tr>
      <tr><td><b>BENTUK DAN FORMAT LUARAN</b></td><td colspan="3">
        <b>a. Obyek Garapan:</b> ${tampilTeks(t.obyek)||"\u2014"}<br>
        <b>b. Bentuk Luaran:</b><br>${tampilTeks(t.bentukLuaran)||"\u2014"}</td></tr>
      <tr><td><b>INDIKATOR, KRETERIA DAN BOBOT PENILAIAN</b></td><td colspan="3">${tampilTeks(t.indikatorKriteria)||"\u2014"}</td></tr>
      <tr><td><b>JADWAL PELAKSANAAN</b></td><td colspan="3">${(()=>{
        const br = barisTeks(t.jadwal);
        if(!br.length) return "\u2014";
        const berpasangan = br.filter(x=>x.includes(":")).length >= Math.ceil(br.length/2);
        if(!berpasangan) return tampilTeks(t.jadwal);
        return `<table style="margin:0"><tbody>${br.map(x=>{
          const k = x.indexOf(":");
          return `<tr><td style="border:1px solid #888">${esc(k>0? x.slice(0,k).trim() : x)}</td>
            <td style="border:1px solid #888; width:38%">${esc(k>0? x.slice(k+1).trim() : "")}</td></tr>`;}).join("")}</tbody></table>`;
      })()}</td></tr>
      <tr><td><b>LAIN-LAIN</b></td><td colspan="3">${tampilTeks(t.lain)||"\u2014"}</td></tr>
      <tr><td><b>DAFTAR RUJUKAN</b></td><td colspan="3">${tampilTeks(t.rujukan)||"\u2014"}</td></tr>
    </tbody></table></div>`;}).join("")}` : ""}`;
}
/* ---------- Templat Rencana Tugas Mahasiswa (kosong, untuk diisi dosen) ---------- */
/* Kolom skor rubrik mengikuti skala kelulusan yang berlaku di aplikasi */
function kolomSkala(){
  return SKALA.map((s,ix)=>{
    const atas = ix===0? 100 : SKALA[ix-1].min - 0.01;
    return {h:s.h, rentang: ix===0? `${s.min}\u2013100` : `${s.min}\u2013${f2(atas)}`};
  }).slice().reverse();
}
function barisRubrikKosong(n, isi){
  const kol = kolomSkala();
  const daftar = isi && isi.length? isi : Array.from({length:n}, ()=>"");
  return daftar.map((teks,ix)=>`<tr><td style="text-align:center">${ix+1}</td>
    <td>${teks? esc(teks) : "&nbsp;"}</td>${kol.map(()=>"<td>&nbsp;</td>").join("")}</tr>`).join("");
}
function tabelRubrikKosong(judulAspek, isi, jumlah){
  const kol = kolomSkala();
  return `<table class="kecil"><thead>
    <tr><th style="width:5%">No</th><th style="width:30%">${judulAspek}</th>
      ${kol.map(k=>`<th style="text-align:center">(${k.h})<br><small style="font-weight:400">${k.rentang}</small></th>`).join("")}</tr></thead>
    <tbody>${barisRubrikKosong(jumlah||9, isi)}
      <tr><td colspan="2" style="text-align:right"><b>Nilai rerata skor</b></td>${kol.map(()=>"<td>&nbsp;</td>").join("")}</tr>
      <tr><td colspan="2" style="text-align:right"><b>Nilai total</b></td>${kol.map(()=>"<td>&nbsp;</td>").join("")}</tr>
    </tbody></table>`;
}
function htmlTemplatTugas(){
  const i = S.identitas;
  const garis = (lebar) => `<span style="display:inline-block; border-bottom:1px dotted #666; width:${lebar||"100%"}">&nbsp;</span>`;
  const barisIsi = (label, isi, tinggi) => `<tr><td style="width:26%"><b>${label}</b></td>
    <td colspan="3" style="height:${tinggi||"auto"}">${isi||"&nbsp;"}</td></tr>`;
  return `<section class="templat-tugas">
  <p class="judul-tabel" style="font-size:11pt">A. Templat Rencana Tugas Mahasiswa</p>
  <table class="rtm"><tbody>
    <tr><td colspan="4" style="text-align:center; padding:8px">
      ${i.logo?`<img src="${i.logo}" alt="Logo" style="height:44px; vertical-align:middle; margin-right:12px">`:"<b>LOGO</b>&nbsp;&nbsp;"}
      <span style="display:inline-block; vertical-align:middle; text-align:center">
        <b style="font-size:12pt">${esc(i.universitas)||"NAMA PERGURUAN TINGGI"}</b><br>
        <b>${esc(i.fakultas)||"NAMA FAKULTAS"}</b><br>
        ${esc(i.prodi)||"NAMA DEPARTEMEN / JURUSAN / PRODI"}</span></td></tr>
    <tr><td colspan="4" style="text-align:center; background:#EAEAEA"><b style="font-size:11pt; letter-spacing:.5px">RENCANA TUGAS MAHASISWA</b></td></tr>
    <tr><td style="width:26%"><b>MATA KULIAH</b></td><td colspan="3">${esc(i.mk)||garis()}</td></tr>
    <tr><td><b>KODE</b></td><td style="width:34%">${esc(i.kode)||garis()}</td>
      <td style="width:18%"><b>sks</b> ${esc(i.sks)||"\u2026"}</td><td><b>SEMESTER</b> ${esc(i.semester)||"\u2026"}</td></tr>
    <tr><td><b>DOSEN PENGAMPU</b></td><td colspan="3">${esc(daftarPengampu())||garis()}</td></tr>
    ${barisIsi("METODE PENUGASAN","", "34px")}
    ${barisIsi("JUDUL TUGAS","", "34px")}
    ${barisIsi("SUB CAPAIAN PEMBELAJARAN MATA KULIAH","", "52px")}
    ${barisIsi("DISKRIPSI TUGAS","", "110px")}
    ${barisIsi("LANGKAH PENGERJAAN TUGAS","", "150px")}
    ${barisIsi("BENTUK DAN FORMAT LUARAN","<b>a. Obyek Garapan:</b><br><br><b>b. Bentuk Luaran:</b><br><br><br>", "")}
    ${barisIsi("INDIKATOR, KRETERIA DAN BOBOT PENILAIAN","", "150px")}
    <tr><td><b>JADWAL PELAKSANAAN</b></td><td colspan="3">
      <table style="margin:0"><tbody>${[1,2,3,4,5].map(()=>`<tr><td style="border:1px solid #888; height:22px">&nbsp;</td><td style="border:1px solid #888; width:38%">&nbsp;</td></tr>`).join("")}</tbody></table></td></tr>
    ${barisIsi("LAIN-LAIN","", "60px")}
    ${barisIsi("DAFTAR RUJUKAN","", "110px")}
  </tbody></table>

  <div style="page-break-before:always">
  <p class="judul-tabel" style="font-size:11pt">B. Anatomi Luaran Tugas <span style="font-weight:400; font-style:italic">(contoh untuk tugas berbentuk proposal/laporan \u2014 sesuaikan dengan mata kuliah)</span></p>
  <table><tbody>
    <tr><td style="height:230px; vertical-align:top">
      <b>HALAMAN SAMPUL \u00b7 DAFTAR ISI \u00b7 DAFTAR GAMBAR \u00b7 DAFTAR TABEL</b><br><br>
      <b>RINGKASAN</b> (maksimum \u2026 kata)<br>
      Uraikan secara singkat latar belakang, permasalahan, metode, serta cara memperoleh dan menganalisis data.<br><br>
      <b>BAB I. PENDAHULUAN</b> \u2014 latar belakang, permasalahan, hipotesis/dugaan, tujuan, manfaat.<br><br>
      <b>BAB II. TINJAUAN PUSTAKA</b> \u2014 ringkasan hasil kajian rujukan primer dan teori yang melandasi.<br><br>
      <b>BAB III. METODE</b> \u2014 alur/diagram kerja, tahapan, tempat pelaksanaan, indikator capaian, jadwal.<br><br>
      <b>DAFTAR RUJUKAN</b> \u2014 ditulis dengan gaya sitasi yang ditetapkan.</td></tr>
  </tbody></table>

  <p class="judul-tabel" style="font-size:11pt">C. Format Ringkasan Artikel / Jurnal</p>
  <table><tbody>
    ${["I. JUDUL / IDENTITAS ARTIKEL","II. MASALAH & PERTANYAAN PENELITIAN","III. PROSEDUR / METODE","IV. TEMUAN","V. KESIMPULAN"]
      .map(x=>`<tr><td style="width:32%"><b>${x}</b></td><td style="height:56px">&nbsp;</td></tr>`).join("")}
  </tbody></table>
  </div>

  <div style="page-break-before:always">
  <p class="judul-tabel" style="font-size:11pt">D. Rubrik Penilaian Luaran Tugas</p>
  <table style="margin-bottom:6px"><tbody>
    <tr><td style="width:18%"><b>Nama Mahasiswa</b></td><td>&nbsp;</td><td style="width:10%"><b>NIM</b></td><td style="width:22%">&nbsp;</td></tr>
    <tr><td><b>Judul / Topik</b></td><td colspan="3">&nbsp;</td></tr>
  </tbody></table>
  ${tabelRubrikKosong("Aspek yang dinilai", [], 9)}

  <p class="judul-tabel" style="font-size:11pt; margin-top:16px">E. Rubrik Penilaian Presentasi</p>
  <table style="margin-bottom:6px"><tbody>
    <tr><td style="width:18%"><b>Nama Mahasiswa</b></td><td>&nbsp;</td><td style="width:10%"><b>NIM</b></td><td style="width:22%">&nbsp;</td></tr>
  </tbody></table>
  ${tabelRubrikKosong("Aspek yang dinilai", [
    "Effective communication \u2014 pemilihan kata yang memotivasi",
    "Cara & ekspresi dalam presentasi",
    "Penguasaan media presentasi",
    "Memberi kesempatan berdiskusi pada audiensi",
    "Cooperation/collaboration \u2014 kontribusi kerjasama dalam tim",
    "Keaktifan dalam kerjasama tim",
    "Leadership dalam menjalankan peran",
    "Information processing \u2014 penggalian informasi",
    "Penginterpretasian & pensintesisan informasi",
    "Complex thinking \u2014 penguasaan materi",
    "Memberi ide/pemikiran/penjelasan yang cerdas",
    "Keruntutan & sistematika berpikir"], 12)}
  </div>
  </section>`;
}
function bukaTemplatTugas(){
  document.getElementById("cetak").innerHTML = htmlTemplatTugas();
  setOrientasi("potret");
  window.print();
}
/* Semua dokumen memakai kertas A4.
   "potret" : seluruh halaman A4 potret (portofolio, templat tugas)
   "rps"    : HANYA halaman sampul A4 potret, seluruh isi RPS A4 lanskap */
function setOrientasi(mode){
  if(mode===true) mode = "rps";
  if(mode===false || mode===undefined) mode = "potret";
  let st = document.getElementById("orientasiCetak");
  if(!st){ st = document.createElement("style"); st.id = "orientasiCetak"; document.head.appendChild(st); }
  st.textContent = mode==="rps"
    ? `@media print{
         @page{ size:A4 landscape; margin:12mm 12mm; }
         @page sampulPotret{ size:A4 portrait; margin:16mm 16mm; }
         #cetak .sampul-rps{ page:sampulPotret; }
       }`
    : mode==="lanskap"
    ? `@media print{ @page{ size:A4 landscape; margin:15mm 18mm; } }`
    : `@media print{ @page{ size:A4 portrait; margin:18mm 16mm; } }`;
}
function bukaRPS(){
  document.getElementById("cetak").innerHTML = `<div class="dok-rps">${htmlRPS()}</div>`;
  setOrientasi("rps");   /* sampul potret, isi lanskap */
  window.print();
}

function bukaPortofolio(){
  document.getElementById("cetak").innerHTML = htmlPortofolio();
  setOrientasi(S.portofolio && S.portofolio.orientasi==="lanskap"? "lanskap" : "potret");
  window.print();
}
function ubahPrefPortofolio(k, el){
  S.portofolio[k] = el.checked;
  simpan(); render();
}
function rPortofolio(){
  const kurang = [];
  if(!S.identitas.mk) kurang.push("identitas mata kuliah");
  if(!S.cpl.length) kurang.push("CPL");
  if(!S.cpmk.length) kurang.push("CPMK");
  if(!S.asesmen.length) kurang.push("rencana asesmen");
  if(!S.mahasiswa.length) kurang.push("nilai mahasiswa");
  if(totalBobot()!==100 && S.asesmen.length) kurang.push("total bobot asesmen belum 100%");
  const p = S.portofolio || {};
  return `
  ${kurang.length? `<div class="peringatan">Portofolio tetap bisa dicetak, tetapi bagian berikut belum lengkap: <b>${kurang.join(", ")}</b>.</div>`
    : `<div class="info">Semua bagian sudah terisi. Tekan tombol di bawah untuk mencetak — pilih <b>"Save as PDF"</b> pada dialog cetak untuk menyimpan sebagai berkas PDF.</div>`}
  <div class="kartu" style="margin-bottom:16px">
    <h3>Opsi Pelaporan Portofolio</h3>
    <p style="font-size:.84rem;color:var(--tinta-2);margin-bottom:10px">Pengaturan tampilan dokumen portofolio yang dicetak (tidak mengubah data atau perhitungan di aplikasi).</p>
    <div style="display:flex; flex-direction:column; gap:10px">
      <label style="display:flex; gap:10px; align-items:center; font-size:.88rem; flex-wrap:wrap">
        <b>Orientasi kertas A4:</b>
        <select onchange="S.portofolio.orientasi=this.value; simpan(); render();" style="width:auto; min-width:150px">
          <option value="potret" ${p.orientasi!=="lanskap"?"selected":""}>Potret (tegak)</option>
          <option value="lanskap" ${p.orientasi==="lanskap"?"selected":""}>Lanskap (mendatar)</option>
        </select>
        <small style="color:var(--tinta-2)">Sampul otomatis menyesuaikan ukuran logo, huruf, dan jarak agar pas satu halaman.</small>
      </label>
      <label style="display:flex; gap:9px; align-items:flex-start; cursor:pointer; font-size:.88rem">
        <input type="checkbox" ${p.sembunyikanPerbaikan?"checked":""} onchange="ubahPrefPortofolio('sembunyikanPerbaikan',this)" style="margin-top:3px">
        <span><b>Sembunyikan bab "Mahasiswa Belum Mencapai Sub-CPMK dan Tindak Lanjut Asesmen"</b><br>
          <small style="color:var(--tinta-2)">Bab VIII beserta tabel dan grafik perbaikannya tidak dicetak. Bab Evaluasi &amp; RTL di bawahnya akan menjadi bab VIII.</small></span>
      </label>
    </div>
  </div>
  <div style="margin-bottom:16px"><button class="tbl tbl-emas" onclick="bukaPortofolio()">🖨️ Cetak / Simpan sebagai PDF</button></div>
  <div class="kartu" style="max-height:640px; overflow:auto; background:#fff">
    <div class="pratinjau lembar-${p.orientasi==="lanskap"?"lanskap":"potret"}">${htmlPortofolio()}</div>
  </div>`;
}

/* ---------- Ekspor / impor / reset ---------- */
function eksporJSON(){
  const nama = (S.identitas.kode||"portofolio")+"_"+(S.identitas.tahun||"").replace(/\W+/g,"-")+".json";
  const blob = new Blob([JSON.stringify(S,null,2)], {type:"application/json"});
  const a = Object.assign(document.createElement("a"), {href:URL.createObjectURL(blob), download:nama});
  a.click(); URL.revokeObjectURL(a.href);
  toast("Data diekspor: "+nama);
}
function imporJSON(input){
  const f = input.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = () => {
    let parsed;
    try{ parsed = JSON.parse(r.result); }
    catch(e){ toast("Berkas tidak valid: bukan JSON yang bisa dibaca"); return; }
    if(!parsed || typeof parsed!=="object" || Array.isArray(parsed)){
      toast("Berkas tidak valid: struktur bukan ekspor Portofolio OBE"); return;
    }
    const backup = JSON.parse(JSON.stringify(S));
    try{
      S = Object.assign(dataAwal(), parsed);
      /* Migrasi WAJIB: ekspor lama memiliki struktur berbeda (mis. S.bonus,
         S.keaktifan.maksBonus, entri A_KEAKTIFAN di asesmen, m.keaktifan di m.nilai).
         Tanpa migrasi, render akan error atau menampilkan data tak konsisten. */
      migrasi();
      simpan(); render();
      toast("Data berhasil diimpor" + (parsed._v?" (versi "+parsed._v+")":""));
    }catch(e){
      S = backup;
      try{ render(); }catch(_){ }
      toast("Gagal memproses berkas: " + (e.message||e) + ". Data sebelumnya dipulihkan.");
      console.error("Impor JSON gagal:", e);
    }
  };
  r.readAsText(f); input.value = "";
}
function resetData(){
  if(confirm("Hapus seluruh data dan mulai dari awal? Ekspor dahulu jika data masih diperlukan.")){
    S = dataAwal(); simpan(); langkahAktif = 0; render(); toast("Data dikosongkan");
  }
}

/* Render ulang tanpa melompat ke atas: posisi gulir & fokus dipulihkan */
function renderJagaPosisi(){
  const y = window.scrollY;
  const el = document.activeElement;
  const kunci = (el && el.dataset)? el.dataset.fokus : null;
  let posKursor = null;
  try{ posKursor = el? el.selectionStart : null; }catch(e){}
  render();
  window.scrollTo(0, y);
  if(kunci){
    const baru = document.querySelector(`[data-fokus="${kunci}"]`);
    if(baru){
      baru.focus({preventScroll:true});
      if(posKursor!==null){ try{ baru.setSelectionRange(posKursor, posKursor); }catch(e){} }
    }
  }
}

/* ---------- Sidebar & pembesar isian ---------- */
function toggleSisi(){
  const app = document.querySelector(".app");
  app.classList.toggle("sisi-sembunyi");
  document.body.classList.toggle("sisi-sembunyi", app.classList.contains("sisi-sembunyi"));
}
/* Sanitasi HTML dari editor kaya: hanya tag format dasar yang diizinkan */
const TAG_AMAN = new Set(["B","I","U","EM","STRONG","UL","OL","LI","BR","P","DIV"]);
function htmlAman(t){
  const wadah = document.createElement("div");
  wadah.innerHTML = String(t||"");
  const jalan = n => [...n.childNodes].map(anak=>{
    if(anak.nodeType===3) return esc(anak.textContent.replace(/\s*\n\s*/g," "));
    if(anak.nodeType!==1) return "";
    const tag = anak.tagName;
    if(!TAG_AMAN.has(tag)) return jalan(anak);
    if(tag==="BR") return "<br>";
    if(tag==="DIV"||tag==="P") return jalan(anak)+"<br>";
    const t2 = tag==="EM"?"i":tag==="STRONG"?"b":tag.toLowerCase();
    return `<${t2}>${jalan(anak)}</${t2}>`;
  }).join("");
  return jalan(wadah).replace(/(<br>)+$/,"");
}
/* Tampilkan isi teks: teks polos → esc + baris baru; HTML dari editor → disanitasi */
function tampilTeks(t){
  t = String(t||"");
  if(!t) return "";
  return /<[a-z]/i.test(t)? htmlAman(t) : esc(t).replace(/\n/g,"<br>");
}
let elZoom = null;
function bukaZoom(ta){
  elZoom = ta;
  const label = ta.getAttribute("placeholder") || ta.getAttribute("aria-label") || "Perbesar isian";
  document.getElementById("zoomJudul").textContent = label.length>90? label.slice(0,90)+"…" : label;
  const z = document.getElementById("zoomIsi");
  z.innerHTML = /<[a-z]/i.test(ta.value)? htmlAman(ta.value) : esc(ta.value).replace(/\n/g,"<br>");
  document.getElementById("zoomLatar").classList.add("tampil");
  z.focus();
}
function perintahZoom(cmd){ document.execCommand(cmd, false, null); sinkronZoom(); }
function sinkronZoom(){
  if(!elZoom) return;
  const html = htmlAman(document.getElementById("zoomIsi").innerHTML);
  elZoom.value = html;
  elZoom.dispatchEvent(new Event("input", {bubbles:true}));
}
function tutupZoom(){
  document.getElementById("zoomLatar").classList.remove("tampil");
  elZoom = null;
}
document.addEventListener("dblclick", e=>{
  const ta = e.target.closest("textarea");
  if(ta && e.target.closest(".konten")) bukaZoom(ta);
});
document.addEventListener("input", e=>{ if(e.target.id==="zoomIsi") sinkronZoom(); });
document.addEventListener("keydown", e=>{ if(e.key==="Escape"){ tutupZoom(); tutupRadar(); if(document.getElementById("soalLatar").classList.contains("tampil")) tutupSoal(); } });


/* =========================================================
   SUPABASE — autentikasi, peran, penyimpanan dokumen portofolio
   (menggantikan localStorage sebagai penyimpanan utama)
========================================================= */
const ROLE_LABEL = { admin_stem:"Admin STEM", kaprodi:"Kaprodi", dosen:"Dosen", upm:"UPM" };
const PRODI_LIST = [["BM","S1 Matematika"],["PDI","S1 Desain Produk"],
  ["REE","S1 Teknik Energi Terbarukan"],["FBT","S1 Teknologi Pangan"],
  ["DBT","S1 Rekayasa Perangkat Lunak"],["AIR","S1 Rekayasa Sistem Komputer"]];
let _sb=null, _profile=null, _portfolioId=null, _saveTimer=null, _saving=false, _statusSimpan="";
/* Peran aktif disalin ke _profile.role/.prodi_code/.program_id/.nama agar kode lama tetap jalan. */
const prodiId  = () => (_profile && _profile.program_id) || null;
function aktifkanPeran(r){
  _profile.active=r; _profile.role=r.role;
  _profile.prodi_code=r.program_code||null; _profile.program_id=r.program_id||null;
  _profile.nama=_profile.full_name||_profile.email;
}
const SB_URL_DEFAULT = "https://vtedwtiikptcwvajzevc.supabase.co";
const SB_KEY_DEFAULT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ0ZWR3dGlpa3B0Y3d2YWp6ZXZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MDk4MTUsImV4cCI6MjExMjk4NTgxNX0.ulrgbaYXQL6ZIZMTUS6C-UqueUwiHrlrBK5RpAsytJE";
const sbCfg = () => ({ url:(localStorage.getItem("sb_url")||SB_URL_DEFAULT).trim(), key:(localStorage.getItem("sb_key")||SB_KEY_DEFAULT).trim() });
const val = id => { const e=document.getElementById(id); return e? String(e.value).trim() : ""; };
function authErr(m){ const e=document.getElementById("authErr"); if(e){ e.textContent=m||""; e.style.display=m?"block":"none"; } }
function bukaAuth(html){ const e=document.getElementById("authLatar"); const _p=e.querySelector(".auth-panel"); if(_p) _p.classList.remove("lebar"); e.querySelector(".auth-kotak").innerHTML=html; e.classList.add("tampil"); document.body.classList.remove("siap"); }
function tutupAuth(){ document.getElementById("authLatar").classList.remove("tampil"); }
function terjemahAuth(m){ m=String(m||"");
  if(/Invalid login/i.test(m)) return "Email atau password salah";
  if(/already registered|already been registered|User already/i.test(m)) return "Email sudah terdaftar";
  if(/at least 6|password should be|weak/i.test(m)) return "Password terlalu pendek/lemah";
  if(/Email not confirmed/i.test(m)) return "Email belum dikonfirmasi — nonaktifkan 'Confirm email' di Supabase";
  return m; }

async function booting(){
  const {url,key}=sbCfg();
  if(!window.supabase || !window.supabase.createClient){ layarKonfig("Pustaka Supabase gagal dimuat — butuh koneksi internet saat pertama membuka aplikasi."); return; }
  if(!url || !key){ layarKonfig(""); return; }
  try{ _sb = window.supabase.createClient(url,key); }
  catch(e){ layarKonfig("URL/Key tidak valid: "+(e.message||e)); return; }
  try{
    const { data:{session} } = await _sb.auth.getSession();
    if(session) await setelahMasuk(); else layarMasuk();
  }catch(e){ layarKonfig("Gagal menghubungi Supabase: "+(e.message||e)); }
}
function simpanKonfig(){
  localStorage.setItem("sb_url", val("cfgUrl")); localStorage.setItem("sb_key", val("cfgKey")); booting();
}
function layarKonfig(msg){
  const {url,key}=sbCfg();
  bukaAuth(`<h2>Hubungkan ke Supabase</h2>
    <p class="auth-sub">Tempel <b>Project URL</b> dan <b>anon public key</b> dari dasbor Supabase (Settings → API). Anon key memang dirancang aman dipakai di sisi klien.</p>
    ${msg?`<div class="auth-galat" style="display:block">${esc(msg)}</div>`:""}
    <label>Project URL</label><input id="cfgUrl" value="${esc(url)}" placeholder="https://xxxx.supabase.co">
    <label>Anon public key</label><input id="cfgKey" value="${esc(key)}" placeholder="eyJhbGciOi...">
    <button class="auth-btn" onclick="simpanKonfig()">Simpan &amp; lanjut</button>`);
}
function layarMasuk(){
  bukaAuth(`<h2>Masuk</h2><div id="authErr" class="auth-galat"></div>
    <label>Email</label><input id="inEmail" type="email" autocomplete="username">
    <label>Password</label><input id="inPass" type="password" autocomplete="current-password">
    <button class="auth-btn" onclick="aksiMasuk()">Masuk</button>
    <div class="auth-link"><a onclick="layarDaftar()">Daftar akun baru</a> · <a onclick="layarLupa()">Lupa password?</a></div>`);
  const p=document.getElementById("inPass"); if(p) p.addEventListener("keydown",e=>{ if(e.key==="Enter") aksiMasuk(); });
}
async function aksiMasuk(){
  authErr("");
  const { error } = await _sb.auth.signInWithPassword({ email:val("inEmail"), password:(document.getElementById("inPass")||{}).value||"" });
  if(error){ authErr(terjemahAuth(error.message)); return; }
  await setelahMasuk();
}
function layarDaftar(){
  bukaAuth(`<h2>Daftar akun</h2><div id="authErr" class="auth-galat"></div>
    <div class="auth-grid2">
      <div><label>Nama lengkap</label><input id="rgNama"></div>
      <div><label>Email</label><input id="rgEmail" type="email"></div>
      <div><label>Password (min. 8)</label><input id="rgPass" type="password"></div>
      <div><label>Peran</label><input value="Dosen" disabled><input id="rgRole" type="hidden" value="dosen"></div>
      <div class="full" id="rgProdiWrap"><label>Program studi</label><select id="rgProdi">${PRODI_LIST.map(p=>`<option value="${p[0]}">${p[0]} — ${esc(p[1])}</option>`).join("")}</select></div>
    </div>
    <p class="auth-sub" style="margin-top:2px">Form ini khusus <b>Dosen</b> (langsung aktif). Akun <b>Kaprodi</b>, <b>Admin STEM</b>, dan <b>UPM</b> sudah disiapkan pengelola — cukup masuk dengan email Anda.</p>
    <button class="auth-btn" onclick="aksiDaftar()">Daftar</button>
    <div class="auth-link"><a onclick="layarMasuk()">Sudah punya akun? Masuk</a></div>`);
  toggleProdiDaftar();
}
function toggleProdiDaftar(){
  const r=val("rgRole"), w=document.getElementById("rgProdiWrap");
  if(w) w.style.display=(r==="admin_stem"||r==="upm")? "none" : "";
}
async function aksiDaftar(){
  authErr("");
  const pass=(document.getElementById("rgPass")||{}).value||"";
  if(pass.length<8){ authErr("Password minimal 8 karakter"); return; }
  const peran=val("rgRole");
  const prodi=(peran==="admin_stem"||peran==="upm")? null : val("rgProdi");
  const { data, error } = await _sb.auth.signUp({ email:val("rgEmail"), password:pass,
    options:{ data:{ full_name:val("rgNama"), role:peran, prodi_code:prodi } } });
  if(error){ authErr(terjemahAuth(error.message)); return; }
  if(data.session){ await setelahMasuk(); return; }
  const { error:e2 } = await _sb.auth.signInWithPassword({ email:val("rgEmail"), password:pass });
  if(e2){ toast("Akun dibuat. Jika belum bisa masuk, nonaktifkan 'Confirm email' di Supabase."); layarMasuk(); }
  else await setelahMasuk();
}
async function setelahMasuk(){
  const { data:{ user } } = await _sb.auth.getUser();
  let prof=null;
  try{ const r = await _sb.from("profiles").select("id,email,full_name").eq("id", user.id).maybeSingle(); prof=r.data; }catch(e){}
  let roles=[];
  try{ const r = await _sb.from("v_my_roles").select("role,program_id,program_code,program_name"); roles=r.data||[]; }catch(e){}
  _profile = { id:user.id, email:(prof&&prof.email)||user.email,
    full_name:(prof&&prof.full_name)||user.email, roles:roles, active:null,
    role:null, prodi_code:null, program_id:null, nama:(prof&&prof.full_name)||user.email };
  if(roles.length===0){
    bukaAuth(`<div class="auth-top"><div><h2>Peran belum ditetapkan</h2>
        <p class="auth-sub">Akun <b>${esc(_profile.nama)}</b> belum diberi peran. Minta Admin STEM menetapkan peran & program studi Anda, lalu masuk kembali.</p></div></div>
      <button class="auth-btn" onclick="aksiKeluar()">Keluar</button>`);
    return;
  }
  if(roles.length===1){ aktifkanPeran(roles[0]); await layarPortofolio(); return; }
  layarPilihPeran();
}
function layarPilihPeran(){
  const rows=_profile.roles.map((r,i)=>`<button class="auth-btn auth-peran" onclick="pilihPeran(${i})">
     ${ROLE_LABEL[r.role]||r.role}${r.program_code?` · ${esc(r.program_code)}`:""}
     ${r.program_name?`<small style="display:block;font-weight:400;opacity:.8">${esc(r.program_name)}</small>`:""}</button>`).join("");
  bukaAuth(`<div class="auth-top"><div><h2>Pilih peran</h2>
      <p class="auth-sub">${esc(_profile.nama)} — akun Anda punya beberapa peran. Pilih yang ingin dipakai sesi ini.</p></div>
      <button class="tbl tbl-garis" onclick="aksiKeluar()">Keluar</button></div>
    <div class="auth-perans">${rows}</div>`);
}
async function pilihPeran(i){ aktifkanPeran(_profile.roles[i]); await layarPortofolio(); }
function gantiPeran(){ if(_profile && _profile.roles && _profile.roles.length>1){ clearTimeout(_saveTimer); _portfolioId=null; document.body.classList.remove("siap","peran-upm"); layarPilihPeran(); } }
async function layarPortofolio(){
  const r=_profile.role;
  let list=[];
  try{ const res = await _sb.from("portfolios")
      .select("id,judul,mk,kode,tahun,kelas,program_id,owner,updated_at,programs(code)")
      .order("updated_at",{ascending:false}); list=res.data||[]; }catch(e){}
  const rows=list.map(p=>{ const pk=p.programs&&p.programs.code; return `<tr>
     <td><b>${esc(p.judul||p.mk||"(tanpa judul)")}</b><br><small style="color:var(--tinta-2)">${esc([p.kode,p.kelas,p.tahun].filter(Boolean).join(" · "))}${pk?" · "+esc(pk):""}</small></td>
     <td style="text-align:right;white-space:nowrap"><button class="tbl tbl-utama" style="padding:5px 12px" onclick="bukaPortofolioDB('${p.id}')">Buka</button>
     ${(p.owner===_profile.id||r==='admin_stem')?` <button class="tbl-hapus" onclick="hapusPortofolioDB('${p.id}')" title="Hapus">✕</button>`:""}</td></tr>`; }).join("");
  bukaAuth(`<div class="auth-top"><div><h2>Portofolio</h2>
      <p class="auth-sub">${esc(_profile.nama||_profile.email)} · <b>${ROLE_LABEL[r]||r}</b>${_profile.prodi_code?" · "+esc(_profile.prodi_code):""}</p></div>
      <div style="display:flex;gap:8px">${(_profile.roles&&_profile.roles.length>1)?`<button class="tbl tbl-garis" onclick="gantiPeran()">Ganti peran</button>`:""}<button class="tbl tbl-garis" onclick="aksiKeluar()">Keluar</button></div></div>
    <div id="authErr" class="auth-galat"></div>
    ${r==='upm'?`<div class="auth-info">Peran <b>UPM</b>: akses baca untuk laporan CPL. Buka portofolio mana pun untuk melihat capaian (mode baca).</div>`:""}
    <table class="auth-tabel"><tbody>${rows||`<tr><td><i style="color:var(--tinta-2)">Belum ada portofolio.</i></td></tr>`}</tbody></table>
    ${r!=='upm'?`<button class="auth-btn" onclick="buatPortofolioDB()">+ Portofolio baru</button>`:""}
    <div class="auth-link nav-lama"><a onclick="lihatArsip()">Lihat arsip semester</a>${(r==='admin_stem'||r==='upm')?` · <a onclick="layarDashboard()">Dashboard STEM</a>`:""}${(r==='admin_stem'||r==='kaprodi')?` · <a onclick="layarKurikulum()">Kurikulum</a>`:""}${(r==='admin_stem'||r==='kaprodi'||r==='upm')?` · <a onclick="layarLaporan()">Laporan</a>`:""}${r==='admin_stem'?` · <a onclick="layarKewajiban()">Kelola MK berjalan</a> · <a onclick="layarManajemenUser()">Manajemen pengguna</a>`:""}</div>`);
}
async function bukaPortofolioDB(id){
  authErr("");
  const { data, error } = await _sb.from("portfolios").select("data").eq("id",id).single();
  if(error){ authErr(error.message); return; }
  _portfolioId=id;
  S = Object.assign(dataAwal(), (data && data.data) || {});
  migrasi();
  masukAplikasi();
}
async function buatPortofolioDB(){
  authErr("");
  S = dataAwal();
  const { data, error } = await _sb.from("portfolios")
    .insert({ owner:_profile.id, program_id:prodiId(), kind:"course", judul:"Portofolio baru", data:S })
    .select("id").single();
  if(error){ authErr(error.message); return; }
  _portfolioId=data.id; migrasi(); masukAplikasi();
}
async function hapusPortofolioDB(id){
  if(!confirm("Hapus portofolio ini? Tindakan tidak dapat dibatalkan.")) return;
  const { error } = await _sb.from("portfolios").delete().eq("id",id);
  if(error){ authErr(error.message); return; }
  layarPortofolio();
}
function masukAplikasi(){
  document.body.classList.add("siap");
  document.body.classList.toggle("peran-upm", _profile.role==="upm");
  tutupAuth(); perbaruiTopbar();
  langkahAktif = _profile.role==="upm"? 7 : 0;
  render(); window.scrollTo({top:0});
}
async function aksiKeluar(){ try{ if(_sb) await _sb.auth.signOut(); }catch(e){} _portfolioId=null; _profile=null; S=dataAwal(); document.body.classList.remove("siap","peran-upm"); layarMasuk(); }
function kePortofolio(){ clearTimeout(_saveTimer); _portfolioId=null; document.body.classList.remove("siap","peran-upm"); layarPortofolio(); }
function perbaruiTopbar(){
  if(!_profile) return;
  const u=document.querySelector("#topbar .tb-user");
  if(u) u.textContent=(_profile.nama||_profile.email)+" · "+(ROLE_LABEL[_profile.role]||_profile.role)+(_profile.prodi_code?" · "+_profile.prodi_code:"");
  tandaiSimpan(_statusSimpan);
}
function judulPortofolio(){ const i=S.identitas; return [i.mk, i.kelas].filter(Boolean).join(" — ") || "Portofolio baru"; }
function tandaiSimpan(t){ _statusSimpan=t; const e=document.querySelector("#topbar .tb-simpan"); if(e) e.textContent=t||""; }
function jadwalSimpanDB(){
  if(!_sb || !_portfolioId) return;
  if(_profile && _profile.role==="upm") return;   /* UPM read-only */
  clearTimeout(_saveTimer); tandaiSimpan("menyimpan…");
  _saveTimer=setTimeout(simpanDBSekarang, 1200);
}
async function simpanDBSekarang(){
  if(!_sb || !_portfolioId || _saving) return;
  _saving=true;
  const patch={ data:S, mk:S.identitas.mk||"", kode:S.identitas.kode||"", tahun:S.identitas.tahun||"",
    kelas:S.identitas.kelas||"", academic_year:S.identitas.tahun||"", semester:S.identitas.semester||"",
    program_id:prodiId(), judul:judulPortofolio() };
  let err=null;
  try{ const r = await _sb.from("portfolios").update(patch).eq("id",_portfolioId); err=r.error; }
  catch(e){ err=e; }
  _saving=false; tandaiSimpan(err? "gagal simpan ✕" : "tersimpan ✓");
}

async function arsipkanSemester(){
  if(!_sb || !_portfolioId){ toast("Buka portofolio dahulu"); return; }
  if(_profile && _profile.role==="upm"){ toast("UPM tidak mengarsip"); return; }
  if(!S.identitas.tahun || !S.identitas.semester){ toast("Isi Tahun Ajaran & Semester di langkah Identitas dahulu"); keLangkah(0); return; }
  if(!confirm(`Arsipkan portofolio & RPS untuk ${S.identitas.semester} ${S.identitas.tahun}? Snapshot ini terkunci untuk pendataan admin.`)) return;
  await simpanDBSekarang();
  let rpsHtml="", pfHtml="";
  try{ rpsHtml = htmlRPS(); }catch(e){}
  try{ pfHtml = htmlPortofolio(); }catch(e){}
  const row={ portfolio_id:_portfolioId, program_id:prodiId(), owner:_profile.id,
    academic_year:S.identitas.tahun||"", semester:S.identitas.semester||"", mk:S.identitas.mk||"",
    kode:S.identitas.kode||"", kelas:S.identitas.kelas||"", data:S, rps_html:rpsHtml, portfolio_html:pfHtml, locked:true };
  let err=null;
  try{ const r = await _sb.from("portfolio_archive").insert(row); err=r.error; }catch(e){ err=e; }
  if(err){ toast("Gagal arsip: "+(err.message||err)); return; }
  try{ await _sb.from("portfolios").update({status:"archived", academic_year:S.identitas.tahun||"", semester:S.identitas.semester||""}).eq("id",_portfolioId); }catch(e){}
  toast("Tersimpan ke arsip semester ✓");
}
async function lihatArsip(){
  let list=[];
  try{ const r=await _sb.from("portfolio_archive").select("id,mk,kode,kelas,program_id,academic_year,semester,archived_at,programs(code)").order("archived_at",{ascending:false}); list=r.data||[]; }catch(e){}
  const rows=list.map(a=>`<tr><td><b>${esc(a.mk||"(MK)")}</b> ${esc(a.kelas||"")}<br><small style="color:var(--tinta-2)">${esc((a.programs&&a.programs.code)||"")} · ${esc(a.semester||"")} ${esc(a.academic_year||"")}</small></td>
    <td style="text-align:right;white-space:nowrap"><small style="color:var(--tinta-2)">${esc(String(a.archived_at||"").slice(0,10))}</small></td></tr>`).join("");
  bukaAuth(`<div class="auth-top"><div><h2>Arsip semester</h2><p class="auth-sub">${esc(_profile.nama||_profile.email)} · ${ROLE_LABEL[_profile.role]||_profile.role}</p></div>
    <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <table class="auth-tabel"><tbody>${rows||`<tr><td><i style="color:var(--tinta-2)">Belum ada arsip.</i></td></tr>`}</tbody></table>`);
}

async function layarKewajiban(){
  if(!_profile || _profile.role!=="admin_stem"){ toast("Hanya Admin STEM"); return; }
  let offs=[], ccs=[], terms=[], progs=[], stat=[];
  try{ const r=await _sb.from("programs").select("id,code"); progs=r.data||[]; }catch(e){}
  const progCode=id=>{ const p=progs.find(x=>x.id===id); return p?p.code:""; };
  try{ const r=await _sb.from("offerings").select("id,term,academic_year,semester,is_running,requires_rps,requires_portfolio,curriculum_courses(code,sks,courses(code,name,program_id),curricula(name))").order("term",{ascending:false}); offs=r.data||[]; }catch(e){}
  try{ const r=await _sb.from("v_offering_status").select("offering_id,portfolio_status,rps_status"); stat=r.data||[]; }catch(e){}
  const rank=v=>({final:3,archived:3,submitted:2,draft:1,none:0})[v]||0;
  const smap={}; stat.forEach(s=>{ const cur=smap[s.offering_id]; if(!cur||rank(s.portfolio_status)>rank(cur.portfolio_status)) smap[s.offering_id]=s; });
  try{ const r=await _sb.from("curriculum_courses").select("id,code,sks,courses(code,name,program_id),curricula(name)"); ccs=r.data||[]; }catch(e){}
  try{ const r=await _sb.from("terms").select("id,label,academic_year,semester").order("label",{ascending:false}); terms=r.data||[]; }catch(e){}
  const ccLabel=cc=>{ const co=cc.courses||{}; const pc=progCode(co.program_id); const cu=cc.curricula||{}; return `${pc?pc+" · ":""}${esc(cc.code||co.code||"")} ${esc(co.name||"")}${cc.sks?` (${cc.sks} SKS)`:""}${cu.name?" — "+esc(cu.name):""}`; };
  const rows=offs.map(o=>{
    const cc=o.curriculum_courses||{}; const co=cc.courses||{}; const pc=progCode(co.program_id);
    const st=smap[o.id]; const ok=!!(st && ["final","submitted","archived"].indexOf(st.portfolio_status)>=0);
    const wajib=[o.requires_rps?"RPS":null,o.requires_portfolio?"Portofolio":null].filter(Boolean).join(" + ")||"—";
    return `<tr><td><b>${esc(cc.code||co.code||"")} ${esc(co.name||"")}</b><br><small style="color:var(--tinta-2)">${pc?esc(pc)+" · ":""}${esc(o.term||"")}${o.is_running?"":" · (tidak berjalan)"} · wajib: ${esc(wajib)}</small></td>
      <td style="text-align:center">${ok?'<span class="lencana capai">Terkumpul</span>':'<span class="lencana gagal">Belum</span>'}</td>
      <td style="text-align:right"><button class="tbl-hapus" onclick="hapusKewajiban('${o.id}')" title="Hapus">✕</button></td></tr>`;
  }).join("");
  const ccOpts=ccs.length? ccs.map(cc=>`<option value="${cc.id}">${ccLabel(cc)}</option>`).join("") : `<option value="">(belum ada mata kuliah kurikulum — isi lewat data/CSV dahulu)</option>`;
  const tOpts=terms.length? terms.map(t=>`<option value="${t.id}" data-ay="${esc(t.academic_year||"")}" data-sem="${esc(t.semester||"")}" data-label="${esc(t.label||"")}">${esc(t.label||"")}</option>`).join("") : `<option value="">(belum ada term — tambahkan baris di tabel terms)</option>`;
  bukaAuth(`<div class="auth-top"><div><h2>MK berjalan & kewajiban</h2><p class="auth-sub">Admin STEM · tetapkan mata kuliah yang berjalan tiap term. Kewajiban RPS/Portofolio tercatat di sini; status “Terkumpul” muncul saat portofolio kelasnya di-finalkan/diarsipkan.</p></div>
      <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <div id="authErr" class="auth-galat"></div>
    <div class="auth-grid2">
      <div class="full"><label>Mata kuliah (dari kurikulum prodi)</label><select id="obCC">${ccOpts}</select></div>
      <div><label>Term / semester</label><select id="obTerm">${tOpts}</select></div>
      <div style="display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap">
        <label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="obRps" checked> Wajib RPS</label>
        <label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="obPf" checked> Wajib Portofolio</label>
      </div>
    </div>
    <button class="auth-btn" onclick="tambahKewajiban()">+ Tetapkan MK berjalan</button>
    <table class="auth-tabel"><thead><tr><th>Mata kuliah</th><th style="text-align:center">Status</th><th></th></tr></thead>
      <tbody>${rows||`<tr><td colspan="3"><i style="color:var(--tinta-2)">Belum ada MK berjalan ditetapkan.</i></td></tr>`}</tbody></table>`);
}
async function tambahKewajiban(){
  authErr("");
  const cc=val("obCC");
  const tsel=document.getElementById("obTerm");
  const opt=tsel&&tsel.selectedOptions&&tsel.selectedOptions[0];
  if(!cc){ authErr("Pilih mata kuliah kurikulum"); return; }
  if(!opt||!opt.getAttribute("data-label")){ authErr("Pilih term (buat dahulu di tabel terms bila kosong)"); return; }
  const row={ curriculum_course_id:cc, term_id:val("obTerm")||null, term:opt.getAttribute("data-label"),
    academic_year:opt.getAttribute("data-ay")||"", semester:opt.getAttribute("data-sem")||"",
    is_running:true,
    requires_rps:!!(document.getElementById("obRps")||{}).checked,
    requires_portfolio:!!(document.getElementById("obPf")||{}).checked };
  const { error } = await _sb.from("offerings").insert(row);
  if(error){ authErr(error.message); return; }
  layarKewajiban();
}
async function hapusKewajiban(id){
  if(!confirm("Hapus penetapan MK berjalan ini?")) return;
  const { error } = await _sb.from("offerings").delete().eq("id",id);
  if(error){ authErr(error.message); return; }
  layarKewajiban();
}

let _muUsers=[];
async function layarManajemenUser(){
  if(!_profile || _profile.role!=="admin_stem"){ toast("Hanya Admin STEM"); return; }
  let profs=[], roles=[];
  try{ const r=await _sb.from("profiles").select("id,email,username,full_name,requested_role,requested_prodi_code,is_active").order("full_name"); profs=r.data||[]; }catch(e){}
  try{ const r=await _sb.from("user_roles").select("user_id,role,program_id,programs(code)"); roles=r.data||[]; }catch(e){}
  _muUsers=profs;
  const rmap={}; roles.forEach(x=>{ (rmap[x.user_id]=rmap[x.user_id]||[]).push(x); });
  const rows=profs.map(p=>{
    const rs=rmap[p.id]||[];
    const roleStr = rs.length? rs.map(x=>`<span class="lencana capai">${ROLE_LABEL[x.role]||x.role}${x.programs&&x.programs.code?" · "+esc(x.programs.code):""}</span>`).join(" ") : `<span class="lencana gagal">tanpa peran</span>`;
    const req = (p.requested_role && rs.length===0)? `<br><small style="color:var(--tinta-2)">minta: <b>${ROLE_LABEL[p.requested_role]||esc(p.requested_role)}</b>${p.requested_prodi_code?" · "+esc(p.requested_prodi_code):""}</small>` : "";
    return `<tr><td><b>${esc(p.full_name||p.username||p.email)}</b>${p.is_active===false?' <span class="lencana gagal">nonaktif</span>':''}<br><small style="color:var(--tinta-2)">${esc(p.email||"")}</small></td>
      <td>${roleStr}${req}</td>
      <td style="text-align:right;white-space:nowrap">${(p.requested_role && rs.length===0)?`<button class="tbl tbl-utama" style="padding:5px 10px" onclick="muSetujui('${p.id}')">Setujui</button> `:""}<button class="tbl tbl-garis" style="padding:5px 10px" onclick="layarKelolaUser('${p.id}')">Kelola</button></td></tr>`;
  }).join("");
  const nReq=profs.filter(p=>p.requested_role && !(rmap[p.id]||[]).length).length;
  bukaAuth(`<div class="auth-top"><div><h2>Manajemen pengguna</h2><p class="auth-sub">Admin STEM · setujui permintaan peran, atur peran, edit data, reset password.${nReq?` <b>${nReq} menunggu persetujuan.</b>`:""}</p></div>
      <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <div id="authErr" class="auth-galat"></div>
    <table class="auth-tabel"><thead><tr><th>Pengguna</th><th>Peran / permintaan</th><th></th></tr></thead>
      <tbody>${rows||`<tr><td colspan="3"><i style="color:var(--tinta-2)">Belum ada pengguna.</i></td></tr>`}</tbody></table>`);
}
function muUser(id){ return _muUsers.find(u=>u.id===id); }
function prodiOptions(selId){ return PRODI_LIST.map(p=>`<option value="${p[0]}"${selId===p[0]?" selected":""}>${p[0]} — ${esc(p[1])}</option>`).join(""); }
async function muSetujui(id){
  authErr("");
  const { data, error } = await _sb.rpc("admin_approve_requested_role", { p_target: id });
  if(error){ authErr(error.message); return; }
  if(data && data.ok===false){ authErr(data.error||"Gagal menyetujui"); return; }
  toast("Permintaan peran disetujui ✓"); layarManajemenUser();
}
function layarKelolaUser(id){
  const u=muUser(id); if(!u){ layarManajemenUser(); return; }
  bukaAuth(`<div class="auth-top"><div><h2>Kelola pengguna</h2><p class="auth-sub">${esc(u.full_name||u.email)}</p></div>
      <button class="tbl tbl-garis" onclick="layarManajemenUser()">← Kembali</button></div>
    <div id="authErr" class="auth-galat"></div>
    ${u.requested_role?`<div class="auth-info">Pengguna meminta peran: <b>${ROLE_LABEL[u.requested_role]||esc(u.requested_role)}</b>${u.requested_prodi_code?" · "+esc(u.requested_prodi_code):""} — <a onclick="muSetujui('${id}')" style="cursor:pointer;text-decoration:underline">Setujui</a></div>`:""}
    <h3 style="margin:6px 0 4px;font-size:1rem">Data pengguna</h3>
    <div class="auth-grid2">
      <div><label>Nama lengkap</label><input id="kuNama" value="${esc(u.full_name||"")}"></div>
      <div><label>Username</label><input id="kuUser" value="${esc(u.username||"")}"></div>
      <div class="full"><label>Email</label><input id="kuEmail" type="email" value="${esc(u.email||"")}"></div>
    </div>
    <button class="auth-btn" onclick="muSimpanData('${id}')">Simpan data</button>
    <h3 style="margin:18px 0 4px;font-size:1rem">Peran</h3>
    <div class="auth-grid2">
      <div><label>Peran</label><select id="kuRole" onchange="muToggleProdi()">
        <option value="dosen">Dosen</option><option value="kaprodi">Kaprodi</option>
        <option value="upm">UPM</option><option value="admin_stem">Admin STEM</option></select></div>
      <div id="kuProdiWrap"><label>Program studi</label><select id="kuProdi">${prodiOptions(u.requested_prodi_code)}</select></div>
    </div>
    <button class="auth-btn" onclick="muSetRole('${id}')">Tetapkan peran ini</button>
    <div class="auth-link"><a onclick="muClearRole('${id}')" style="color:var(--merah)">Hapus semua peran pengguna ini</a></div>
    <h3 style="margin:18px 0 4px;font-size:1rem">Reset password</h3>
    <label>Password baru (min. 8 karakter)</label><input id="kuPw" type="password">
    <button class="auth-btn" onclick="muResetPw('${id}')">Setel password baru</button>`);
  const rsel=document.getElementById("kuRole"); if(rsel && u.requested_role) rsel.value=u.requested_role;
  muToggleProdi();
}
function muToggleProdi(){ const r=val("kuRole"), w=document.getElementById("kuProdiWrap"); if(w) w.style.display=(r==="admin_stem"||r==="upm")?"none":""; }
async function muSimpanData(id){
  authErr("");
  const { data, error } = await _sb.rpc("admin_update_user", { p_target:id, p_full_name:val("kuNama"), p_username:val("kuUser"), p_email:val("kuEmail") });
  if(error){ authErr(error.message); return; }
  if(data && data.ok===false){ authErr(data.error||"Gagal menyimpan"); return; }
  toast("Data pengguna disimpan ✓"); await layarManajemenUser();
}
async function muSetRole(id){
  authErr("");
  const role=val("kuRole"); const prodi=(role==="admin_stem"||role==="upm")?null:val("kuProdi");
  const { data, error } = await _sb.rpc("admin_set_user_role", { p_target:id, p_role:role, p_prodi_code:prodi });
  if(error){ authErr(error.message); return; }
  if(data && data.ok===false){ authErr(data.error||"Gagal menetapkan peran"); return; }
  toast("Peran ditetapkan ✓"); layarManajemenUser();
}
async function muClearRole(id){
  if(!confirm("Hapus semua peran pengguna ini? Dia akan jadi tanpa peran.")) return;
  const { data, error } = await _sb.rpc("admin_clear_user_roles", { p_target:id });
  if(error){ authErr(error.message); return; }
  if(data && data.ok===false){ authErr(data.error||"Gagal"); return; }
  toast("Semua peran dihapus ✓"); layarManajemenUser();
}
async function muResetPw(id){
  authErr("");
  const pw=(document.getElementById("kuPw")||{}).value||"";
  if(pw.length<8){ authErr("Password baru minimal 8 karakter"); return; }
  const { data, error } = await _sb.rpc("admin_reset_password", { p_target:id, p_new_password:pw });
  if(error){ authErr(error.message); return; }
  if(data && data.ok===false){ authErr(data.error||"Gagal reset password"); return; }
  toast("Password pengguna berhasil diubah ✓"); layarManajemenUser();
}

let _capLupa="";
function genCaptcha(){ const c="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s=""; for(let i=0;i<5;i++) s+=c[Math.floor(Math.random()*c.length)]; return s; }
function layarLupa(){
  _capLupa=genCaptcha();
  bukaAuth(`<h2>Lupa password</h2>
    <p class="auth-sub">Masukkan email akun, ketik kode captcha, lalu password baru. Tanpa email verifikasi.</p>
    <div id="authErr" class="auth-galat"></div>
    <label>Email</label><input id="lpEmail" type="email" autocomplete="username">
    <label>Captcha — ketik kode ini: <b id="lpCapCode" class="auth-cap">${_capLupa}</b> <a onclick="ulangCaptcha()" style="cursor:pointer;font-size:.8rem">&#8635; ganti</a></label>
    <input id="lpCap" autocomplete="off" maxlength="5" style="text-transform:uppercase; letter-spacing:3px">
    <label>Password baru (min. 8 karakter)</label><input id="lpNew" type="password">
    <button class="auth-btn" onclick="aksiLupaReset()">Setel password baru</button>
    <div class="auth-link"><a onclick="layarMasuk()">Kembali ke Masuk</a></div>`);
}
function ulangCaptcha(){ _capLupa=genCaptcha(); const e=document.getElementById("lpCapCode"); if(e) e.textContent=_capLupa; const i=document.getElementById("lpCap"); if(i) i.value=""; }
async function aksiLupaReset(){
  authErr("");
  const email=val("lpEmail"); const cap=(val("lpCap")||"").toUpperCase(); const npw=(document.getElementById("lpNew")||{}).value||"";
  if(cap!==_capLupa){ authErr("Captcha salah, coba lagi"); ulangCaptcha(); return; }
  if(!email){ authErr("Isi email akun"); return; }
  if(npw.length<8){ authErr("Password baru minimal 8 karakter"); return; }
  const { data, error } = await _sb.rpc("self_reset_password", { p_email: email, p_new_password: npw });
  if(error){ authErr(error.message); ulangCaptcha(); return; }
  if(!data || data.ok===false){ authErr((data && data.error) || "Gagal reset password"); ulangCaptcha(); return; }
  toast("Password berhasil diubah. Silakan masuk."); layarMasuk();
}

/* ===== Dashboard STEM + Kurikulum (admin_stem / upm / kaprodi) ===== */
function lebarPanel(on){ const p=document.querySelector(".auth-panel"); if(p) p.classList[on?"add":"remove"]("lebar"); }
const KRK_ERA="2021_2025";
function krkCat(code){ const c=String(code||"").trim().toUpperCase(); if(c[0]==="S")return"S"; if(c.slice(0,2)==="KK")return"KK"; if(c.slice(0,2)==="KU")return"KU"; if(c[0]==="P")return"P"; return"P"; }
function krkInst(code){ const c=String(code||"").trim().toUpperCase(); if(c[0]==="S")return true; const m=c.match(/^KU(\d+)$/); return !!m && parseInt(m[1],10)<=4; }

/* ---------- DASHBOARD (admin_stem + upm) ---------- */
async function layarDashboard(){
  if(!_profile || (_profile.role!=="admin_stem" && _profile.role!=="upm")){ toast("Hanya Admin STEM / UPM"); return; }
  bukaAuth(`<div class="auth-top"><div><h2>Dashboard STEM</h2><p class="auth-sub" id="dashSub">Ringkasan lintas prodi: kurikulum, portofolio & RPS. Memuat…</p></div>
    <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <div id="dashIsi"><div class="dash-load">Memuat data…</div></div>`);
  lebarPanel(true);
  let progs=[],ccs=[],cpls=[],pfs=[],offs=[],ostat=[];
  try{ progs=(await _sb.from("programs").select("id,code,name").order("code")).data||[]; }catch(e){}
  try{ ccs=(await _sb.from("curriculum_courses").select("sks,curricula(program_id)")).data||[]; }catch(e){}
  try{ cpls=(await _sb.from("cpl").select("program_id")).data||[]; }catch(e){}
  try{ pfs=(await _sb.from("portfolios").select("program_id,status")).data||[]; }catch(e){}
  try{ offs=(await _sb.from("offerings").select("id,is_running,curriculum_courses(curricula(program_id))")).data||[]; }catch(e){}
  try{ ostat=(await _sb.from("v_offering_status").select("offering_id,portfolio_status")).data||[]; }catch(e){}
  const stat={}; progs.forEach(p=>stat[p.id]={mk:0,sks:0,cpl:0,pf:0,pfFinal:0,run:0,terkumpul:0});
  ccs.forEach(c=>{ const pid=c.curricula&&c.curricula.program_id; if(stat[pid]){ stat[pid].mk++; stat[pid].sks+=(c.sks||0);} });
  cpls.forEach(c=>{ if(c.program_id&&stat[c.program_id]) stat[c.program_id].cpl++; });
  const fin=v=>["final","submitted","archived"].indexOf(v)>=0;
  pfs.forEach(p=>{ if(stat[p.program_id]){ stat[p.program_id].pf++; if(fin(p.status)) stat[p.program_id].pfFinal++; } });
  const srank=v=>({final:3,archived:3,submitted:2,draft:1,none:0})[v]||0;
  const smap={}; ostat.forEach(s=>{ const c=smap[s.offering_id]; if(!c||srank(s.portfolio_status)>srank(c.portfolio_status)) smap[s.offering_id]=s; });
  offs.forEach(o=>{ const pid=o.curriculum_courses&&o.curriculum_courses.curricula&&o.curriculum_courses.curricula.program_id; if(stat[pid]){ if(o.is_running) stat[pid].run++; const st=smap[o.id]; if(st&&fin(st.portfolio_status)) stat[pid].terkumpul++; } });
  const T={mk:0,sks:0,cpl:0,pf:0,pfFinal:0,run:0,terkumpul:0}; Object.keys(stat).forEach(k=>{ for(const j in T) T[j]+=stat[k][j]; });
  const inst=cpls.filter(c=>!c.program_id).length;
  const kartu=progs.map(p=>{ const s=stat[p.id]; const pct=s.run?Math.round(100*s.terkumpul/s.run):0;
    return `<div class="dash-kartu">
      <div class="dash-kop"><b>${esc(p.code)}</b><span>${esc(p.name||"")}</span></div>
      <div class="dash-stat">
        <div><div class="dash-angka">${s.mk}</div><div class="dash-label">Mata kuliah</div></div>
        <div><div class="dash-angka">${s.sks}</div><div class="dash-label">Total SKS</div></div>
        <div><div class="dash-angka">${s.cpl}</div><div class="dash-label">CPL prodi</div></div>
        <div><div class="dash-angka">${s.pf}</div><div class="dash-label">Portofolio</div></div>
      </div>
      <div class="dash-bar" title="${s.terkumpul} dari ${s.run} MK berjalan terkumpul"><div class="dash-bar-isi" style="width:${pct}%"></div></div>
      <div class="dash-ket"><span class="lencana ${s.run&&s.terkumpul>=s.run?'capai':'gagal'}">${s.terkumpul}/${s.run} MK terkumpul</span> · ${s.pfFinal} portofolio final${_profile.role==="admin_stem"?` · <a onclick="layarKurikulum('${esc(p.code)}')">Kelola kurikulum →</a>`:""}</div>
    </div>`; }).join("");
  const html=`<div class="dash-ring">
      <div class="dash-ring-it"><div class="dash-angka">${progs.length}</div><div class="dash-label">Prodi</div></div>
      <div class="dash-ring-it"><div class="dash-angka">${T.mk}</div><div class="dash-label">Mata kuliah</div></div>
      <div class="dash-ring-it"><div class="dash-angka">${T.sks}</div><div class="dash-label">Total SKS</div></div>
      <div class="dash-ring-it"><div class="dash-angka">${T.cpl+inst}</div><div class="dash-label">CPL (${inst} institusi)</div></div>
      <div class="dash-ring-it"><div class="dash-angka">${T.pf}</div><div class="dash-label">Portofolio</div></div>
      <div class="dash-ring-it"><div class="dash-angka">${T.terkumpul}/${T.run}</div><div class="dash-label">MK terkumpul</div></div>
    </div>
    <div class="dash-grid">${kartu||'<i style="color:var(--tinta-2)">Belum ada data prodi.</i>'}</div>`;
  const box=document.getElementById("dashIsi"); if(box) box.innerHTML=html;
  const sub=document.getElementById("dashSub"); if(sub) sub.textContent=`Ringkasan lintas prodi (peran ${ROLE_LABEL[_profile.role]||_profile.role}). Angka portofolio & "MK terkumpul" terhubung ke data RPS/portofolio yang dikumpulkan dosen.`;
}

/* ---------- KURIKULUM (kaprodi: prodinya; admin: semua) ---------- */
let _krk={prodi:null,progId:null,curId:null,cpl:[],mk:[],tab:"mk"};
async function layarKurikulum(prodiCode){
  const r=_profile.role;
  if(r!=="admin_stem" && r!=="kaprodi"){ toast("Hanya Admin STEM / Kaprodi"); return; }
  const prodi=prodiCode||(r==="kaprodi"?_profile.prodi_code:null);
  if(r==="admin_stem" && !prodi){ return krkPilihProdi(); }
  _krk.prodi=prodi; _krk.tab="mk";
  bukaAuth(`<div class="auth-top"><div><h2>Kurikulum — ${esc(prodi)}</h2><p class="auth-sub" id="krkSub">Memuat…</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${r==="admin_stem"?`<button class="tbl tbl-garis" onclick="layarKurikulum()">Ganti prodi</button>`:""}<button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div></div>
    <div id="krkIsi"><div class="dash-load">Memuat kurikulum…</div></div>`);
  lebarPanel(true);
  await krkMuat();
}
async function krkPilihProdi(){
  let progs=[]; try{ progs=(await _sb.from("programs").select("code,name").order("code")).data||[]; }catch(e){}
  bukaAuth(`<div class="auth-top"><div><h2>Kurikulum</h2><p class="auth-sub">Pilih program studi untuk dilihat/diedit.</p></div>
    <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <div class="auth-perans">${progs.map(p=>`<button class="auth-peran" onclick="layarKurikulum('${esc(p.code)}')">${esc(p.code)} — ${esc(p.name||"")}</button>`).join("")||'<i>Belum ada prodi.</i>'}</div>`);
  lebarPanel(false);
}
async function krkMuat(){
  const prodi=_krk.prodi; let prog=null,cur=null,cpl=[],ccs=[];
  try{ prog=(await _sb.from("programs").select("id,code,name").eq("code",prodi).single()).data; }catch(e){}
  const box=()=>document.getElementById("krkIsi");
  if(!prog){ if(box()) box().innerHTML='<div class="auth-galat" style="display:block">Prodi tidak ditemukan.</div>'; return; }
  _krk.progId=prog.id;
  try{ cur=(await _sb.from("curricula").select("id,name,total_sks").eq("program_id",prog.id).eq("era",KRK_ERA).order("name").limit(1).maybeSingle()).data; }catch(e){}
  if(!cur){
    if(box()) box().innerHTML=`<div class="auth-info" style="display:block">Prodi ini belum punya data kurikulum di database. Jalankan skrip impor kurikulum, atau impor dari Excel di sini.</div>
      <div class="krk-aksi"><label class="tbl tbl-garis krk-impor">⇧ Impor dari Excel<input type="file" accept=".xlsx,.xls" onchange="krkImport(this)" hidden></label></div>`;
    _krk.curId=null; _krk.cpl=[]; _krk.mk=[]; return;
  }
  _krk.curId=cur.id;
  try{ cpl=(await _sb.from("cpl").select("id,category,code,description,program_id").eq("era",KRK_ERA).or(`program_id.eq.${prog.id},program_id.is.null`).order("category").order("code")).data||[]; }catch(e){}
  try{ ccs=(await _sb.from("curriculum_courses").select("id,code,sks,semester,category,course_id,courses(id,name,code)").eq("curriculum_id",cur.id).order("semester").order("code")).data||[]; }catch(e){}
  _krk.cpl=cpl; _krk.mk=ccs;
  krkRender(cur,prog);
}
function krkRender(cur,prog){
  const adm=_profile.role==="admin_stem", kap=_profile.role==="kaprodi";
  const editable=adm||kap;
  const totSks=_krk.mk.reduce((a,c)=>a+(c.sks||0),0);
  const dis=editable?"":"disabled";
  const tabMK=_krk.tab==="mk";
  const mkRows=_krk.mk.map(c=>{ const co=c.courses||{};
    return `<tr>
      <td style="width:70px"><input value="${esc(c.semester==null?'':c.semester)}" ${dis} onchange="krkUpd('${c.id}','semester',this.value)" inputmode="numeric" style="width:54px"></td>
      <td style="width:120px"><input value="${esc(c.code||co.code||'')}" ${dis} onchange="krkUpd('${c.id}','code',this.value)"></td>
      <td><input value="${esc(co.name||'')}" ${dis} onchange="krkUpdNama('${c.course_id}',this.value)"></td>
      <td style="width:70px"><input value="${esc(c.sks==null?'':c.sks)}" ${dis} onchange="krkUpd('${c.id}','sks',this.value)" inputmode="numeric" style="width:54px"></td>
      <td style="width:160px"><input value="${esc(c.category||'')}" ${dis} onchange="krkUpd('${c.id}','category',this.value)"></td>
      ${editable?`<td style="width:36px;text-align:right"><button class="tbl-hapus" title="Hapus" onclick="krkDelMK('${c.id}')">✕</button></td>`:""}
    </tr>`; }).join("");
  const cplRows=_krk.cpl.map(c=>{ const inst=!c.program_id; const d=(editable&&!inst)?"":"disabled";
    return `<tr>
      <td style="width:70px"><b>${esc(c.code)}</b></td>
      <td style="width:64px">${esc(c.category)}${inst?' <span class="lencana capai" title="CPL institusi, dipakai bersama semua prodi">inst</span>':''}</td>
      <td><input value="${esc(c.description||'')}" ${d} onchange="krkUpdCPL('${c.id}','description',this.value)"></td>
      ${editable?`<td style="width:36px;text-align:right">${inst?'':`<button class="tbl-hapus" title="Hapus" onclick="krkDelCPL('${c.id}')">✕</button>`}</td>`:""}
    </tr>`; }).join("");
  const html=`<div class="krk-bar">
      <div class="krk-tabs">
        <button class="krk-tab ${tabMK?'aktif':''}" onclick="krkTab('mk')">Mata Kuliah (${_krk.mk.length})</button>
        <button class="krk-tab ${!tabMK?'aktif':''}" onclick="krkTab('cpl')">CPL (${_krk.cpl.length})</button>
      </div>
      <div class="krk-aksi">
        <button class="tbl tbl-garis" onclick="krkExport()">⇩ Ekspor Excel</button>
        ${editable?`<label class="tbl tbl-garis krk-impor">⇧ Impor Excel<input type="file" accept=".xlsx,.xls" onchange="krkImport(this)" hidden></label>`:""}
      </div>
    </div>
    <div ${tabMK?'':'style="display:none"'} id="krkMK">
      <table class="auth-tabel krk-tabel"><thead><tr><th>Sem</th><th>Kode</th><th>Nama mata kuliah</th><th>SKS</th><th>Kategori / BK</th>${editable?'<th></th>':''}</tr></thead>
        <tbody>${mkRows||`<tr><td colspan="${editable?6:5}"><i style="color:var(--tinta-2)">Belum ada mata kuliah.</i></td></tr>`}</tbody>
        <tfoot><tr><td colspan="3" style="text-align:right;font-weight:700">Total SKS (katalog)</td><td style="font-weight:700">${totSks}</td><td colspan="${editable?2:1}"></td></tr></tfoot>
      </table>
      ${editable?`<button class="auth-btn" style="margin-top:8px" onclick="krkAddMK()">+ Tambah mata kuliah</button>`:""}
    </div>
    <div ${!tabMK?'':'style="display:none"'} id="krkCPL">
      <p class="auth-sub">CPL bertanda <span class="lencana capai">inst</span> adalah capaian institusi (S &amp; KU1–KU4), dipakai bersama semua prodi dan tidak diedit di sini. CPL prodi (P, KK) bisa diedit.</p>
      <table class="auth-tabel krk-tabel"><thead><tr><th>Kode</th><th>Jenis</th><th>Deskripsi</th>${editable?'<th></th>':''}</tr></thead>
        <tbody>${cplRows||`<tr><td colspan="${editable?4:3}"><i style="color:var(--tinta-2)">Belum ada CPL.</i></td></tr>`}</tbody>
      </table>
      ${editable?`<button class="auth-btn" style="margin-top:8px" onclick="krkAddCPL()">+ Tambah CPL prodi</button>`:""}
    </div>`;
  const box=document.getElementById("krkIsi"); if(box) box.innerHTML=html;
  const sub=document.getElementById("krkSub"); if(sub) sub.textContent=`${prog?esc(prog.name||''):''} · ${cur.name} · ${_krk.mk.length} MK (${totSks} SKS), ${_krk.cpl.length} CPL. ${editable?'Perubahan tersimpan otomatis.':'Mode baca.'}`;
}
function krkTab(t){ _krk.tab=t; const mk=document.getElementById("krkMK"),cp=document.getElementById("krkCPL");
  if(mk) mk.style.display=(t==="mk")?"":"none"; if(cp) cp.style.display=(t==="cpl")?"":"none";
  document.querySelectorAll(".krk-tab").forEach((b,i)=>b.classList.toggle("aktif",(i===0)===(t==="mk"))); }
function krkToast(err){ toast(err? ("Gagal: "+(err.message||err)) : "Tersimpan ✓"); }
async function krkUpd(id,field,value){
  let v=value; if(field==="sks"||field==="semester"){ v=String(value).trim()===""?null:Math.max(0,parseInt(value,10)||0); }
  const {error}=await _sb.from("curriculum_courses").update({[field]:v}).eq("id",id); krkToast(error);
  const row=_krk.mk.find(x=>x.id===id); if(row&&!error) row[field]=v;
}
async function krkUpdNama(courseId,value){ const {error}=await _sb.from("courses").update({name:value}).eq("id",courseId); krkToast(error); }
async function krkUpdCPL(id,field,value){ const {error}=await _sb.from("cpl").update({[field]:value}).eq("id",id); krkToast(error); }
async function krkAddMK(){
  const nm=prompt("Nama mata kuliah baru:"); if(!nm) return;
  const ins=await _sb.from("courses").insert({program_id:_krk.progId,name:nm,code:null}).select("id").single();
  if(ins.error){ toast("Gagal: "+ins.error.message); return; }
  const {error}=await _sb.from("curriculum_courses").insert({curriculum_id:_krk.curId,course_id:ins.data.id,sks:3,semester:1});
  if(error){ toast("Gagal: "+error.message); return; }
  await krkMuat();
}
async function krkDelMK(id){ if(!confirm("Hapus mata kuliah ini dari kurikulum?")) return;
  const {error}=await _sb.from("curriculum_courses").delete().eq("id",id); if(error){ toast("Gagal: "+error.message); return; } await krkMuat(); }
async function krkAddCPL(){
  const code=prompt("Kode CPL prodi (mis. P4 atau KK3):"); if(!code) return;
  const cat=krkCat(code);
  if(cat==="S"){ toast("CPL S adalah institusi, tidak ditambah per prodi."); return; }
  const desc=prompt("Deskripsi CPL "+code+":")||"";
  const {error}=await _sb.from("cpl").insert({era:KRK_ERA,program_id:_krk.progId,category:cat,code:String(code).trim().toUpperCase(),description:desc});
  if(error){ toast("Gagal: "+error.message); return; } await krkMuat();
}
async function krkDelCPL(id){ if(!confirm("Hapus CPL ini?")) return;
  const {error}=await _sb.from("cpl").delete().eq("id",id); if(error){ toast("Gagal: "+error.message); return; } await krkMuat(); }
function krkExport(){
  if(typeof XLSX==="undefined"){ toast("Pustaka Excel belum siap, coba lagi."); return; }
  const wb=XLSX.utils.book_new();
  const mkAoa=[["Semester","Kode","Nama MK","SKS","Kategori"]].concat(_krk.mk.map(c=>[c.semester,c.code||(c.courses&&c.courses.code)||"",(c.courses&&c.courses.name)||"",c.sks,c.category||""]));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(mkAoa),"Mata Kuliah");
  const cplAoa=[["Kode","Jenis","Milik","Deskripsi"]].concat(_krk.cpl.map(c=>[c.code,c.category,c.program_id?"Prodi":"Institusi",c.description||""]));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(cplAoa),"CPL");
  XLSX.writeFile(wb,`Kurikulum_${_krk.prodi}.xlsx`);
}
async function krkImport(input){
  const f=input.files&&input.files[0]; if(input) input.value="";
  if(!f) return;
  if(typeof XLSX==="undefined"){ toast("Pustaka Excel belum siap, coba lagi."); return; }
  if(!_krk.curId){ toast("Prodi ini belum punya kurikulum. Jalankan impor SQL dahulu."); return; }
  if(!confirm("Impor dari Excel akan menamb/memperbarui MK & CPL prodi ini berdasarkan Kode. Lanjut?")) return;
  let buf; try{ buf=await f.arrayBuffer(); }catch(e){ toast("Gagal membaca file"); return; }
  let wb; try{ wb=XLSX.read(buf,{type:"array"}); }catch(e){ toast("File Excel tidak terbaca"); return; }
  let nMK=0,nCPL=0,gagal=0;
  const shMK=wb.Sheets["Mata Kuliah"]||wb.Sheets[wb.SheetNames[0]];
  if(shMK){ const rows=XLSX.utils.sheet_to_json(shMK,{header:1});
    for(let i=1;i<rows.length;i++){ const r=rows[i]||[]; const sem=r[0],kode=r[1],nama=r[2],sks=r[3],kat=r[4];
      if(!nama && !kode) continue;
      const nm=String(nama||"").trim(); if(!nm) continue;
      const exist=_krk.mk.find(c=>(c.code||(c.courses&&c.courses.code)||"")===String(kode||"").trim() && (c.courses&&c.courses.name||"")===nm) || _krk.mk.find(c=>(c.courses&&c.courses.name||"")===nm);
      const semV=String(sem).trim()===""?null:(parseInt(sem,10)||null), sksV=String(sks).trim()===""?null:(parseInt(sks,10)||0);
      if(exist){ const e=await _sb.from("curriculum_courses").update({code:String(kode||"").trim()||null,sks:sksV,semester:semV,category:String(kat||"").trim()||null}).eq("id",exist.id);
        if(e.error) gagal++; else nMK++;
      } else {
        const ins=await _sb.from("courses").insert({program_id:_krk.progId,name:nm,code:String(kode||"").trim()||null}).select("id").single();
        if(ins.error){ gagal++; continue; }
        const e=await _sb.from("curriculum_courses").insert({curriculum_id:_krk.curId,course_id:ins.data.id,code:String(kode||"").trim()||null,sks:sksV,semester:semV,category:String(kat||"").trim()||null});
        if(e.error) gagal++; else nMK++;
      }
    }
  }
  const shC=wb.Sheets["CPL"];
  if(shC){ const rows=XLSX.utils.sheet_to_json(shC,{header:1});
    for(let i=1;i<rows.length;i++){ const r=rows[i]||[]; const code=r[0],desc=r[3]!=null?r[3]:r[2];
      if(!code) continue; const cc=String(code).trim().toUpperCase(); if(krkInst(cc)) continue;
      const exist=_krk.cpl.find(x=>x.code===cc && x.program_id);
      if(exist){ const e=await _sb.from("cpl").update({description:String(desc||"")}).eq("id",exist.id); if(e.error) gagal++; else nCPL++; }
      else { const e=await _sb.from("cpl").insert({era:KRK_ERA,program_id:_krk.progId,category:krkCat(cc),code:cc,description:String(desc||"")}); if(e.error) gagal++; else nCPL++; }
    }
  }
  toast(`Impor selesai: ${nMK} MK, ${nCPL} CPL${gagal?`, ${gagal} gagal`:""}.`);
  await krkMuat();
}

/* ===== LAPORAN: transkrip mahasiswa + CPL per angkatan =====
   admin_stem: pilih prodi · kaprodi: prodinya · upm: pilih prodi (baca). */
let _lap={prodi:null,progId:null,progNama:"",tab:"cpl",mk:[],q:""};

/* Angkatan dari NIM: NIM 8+ digit berawalan tahun -> 4 digit; selain itu 2 digit awal = tahun. */
function lapAngkatan(nim){
  const d=String(nim||"").replace(/\D/g,"");
  if(d.length>=8 && /^(19|20)\d{2}/.test(d)) return d.slice(0,4);
  if(d.length>=2){ const yy=d.slice(0,2); return (parseInt(yy,10)<=70?"20":"19")+yy; }
  return "Lainnya";
}
const LAP_MUTU={A:4,AB:3.5,B:3,BC:2.5,C:2,D:1,E:0};

/* Olah semua portofolio satu prodi dengan ENGINE aplikasi (tukar S sementara). */
function lapOlah(rows){
  const bak=S, out=[];
  try{
    (rows||[]).forEach(row=>{
      S=Object.assign(dataAwal(), row.data||{}); migrasi();
      const id=S.identitas||{};
      const cplDefs=S.cpl.map(p=>({code:p.id, desc:p.deskripsi||""}));
      const mhs=S.mahasiswa.map(m=>{
        const na=nilaiAkhir(m), cpl={};
        S.cpl.forEach(p=>{ const v=capaianCPLMhs(m,p.id); if(v!==null) cpl[p.id]=v; });
        return {nim:String(m.nim||"").trim(), nama:(m.nama||"").trim(), na, huruf:huruf(na), cpl};
      });
      out.push({kode:id.kode||"", nama:id.mk||"(tanpa nama)", sks:angka(id.sks)||0,
                tahun:id.tahun||"", semester:id.semester||"", kelas:id.kelas||"",
                batas:angka(S.evaluasi&&S.evaluasi.batasCapaian)||70, cplDefs, mhs});
    });
  } finally { S=bak; }
  return out;
}

/* ---------- entry ---------- */
async function layarLaporan(prodiCode){
  const r=_profile&&_profile.role;
  if(r!=="admin_stem" && r!=="kaprodi" && r!=="upm"){ toast("Hanya Admin STEM / Kaprodi / UPM"); return; }
  const prodi=prodiCode||(r==="kaprodi"?_profile.prodi_code:null);
  if((r==="admin_stem"||r==="upm") && !prodi){ return lapPilihProdi(); }
  _lap.prodi=prodi; _lap.tab="cpl"; _lap.q="";
  bukaAuth(`<div class="auth-top"><div><h2>Laporan — ${esc(prodi)}</h2><p class="auth-sub" id="lapSub">Memuat…</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${(r==="admin_stem"||r==="upm")?`<button class="tbl tbl-garis" onclick="layarLaporan()">Ganti prodi</button>`:""}<button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div></div>
    <div id="lapIsi"><div class="dash-load">Memuat portofolio prodi…</div></div>`);
  lebarPanel(true);
  await lapMuat();
}
async function lapPilihProdi(){
  let progs=[]; try{ progs=(await _sb.from("programs").select("code,name").order("code")).data||[]; }catch(e){}
  bukaAuth(`<div class="auth-top"><div><h2>Laporan prodi</h2><p class="auth-sub">Pilih program studi untuk melihat transkrip & capaian CPL.</p></div>
    <button class="tbl tbl-garis" onclick="layarPortofolio()">← Kembali</button></div>
    <div class="auth-perans">${progs.map(p=>`<button class="auth-peran" onclick="layarLaporan('${esc(p.code)}')">${esc(p.code)} — ${esc(p.name||"")}</button>`).join("")||'<i>Belum ada prodi.</i>'}</div>`);
  lebarPanel(false);
}
async function lapMuat(){
  const prodi=_lap.prodi; const box=()=>document.getElementById("lapIsi");
  let prog=null; try{ prog=(await _sb.from("programs").select("id,code,name").eq("code",prodi).single()).data; }catch(e){}
  if(!prog){ if(box()) box().innerHTML='<div class="auth-galat" style="display:block">Prodi tidak ditemukan.</div>'; return; }
  _lap.progId=prog.id; _lap.progNama=prog.name||"";
  let rows=[]; try{ rows=(await _sb.from("portfolios").select("data,status").eq("program_id",prog.id)).data||[]; }catch(e){}
  _lap.mk=lapOlah(rows);
  lapRender();
}

/* ---------- agregasi ---------- */
function lapRekapCPL(){
  const agg={}; // code -> {desc, sum, n, lulus, cat}
  _lap.mk.forEach(k=>{
    const desc={}; k.cplDefs.forEach(d=>desc[d.code]=d.desc);
    k.mhs.forEach(m=>{ Object.keys(m.cpl).forEach(code=>{
      const v=m.cpl[code]; if(!agg[code]) agg[code]={code,desc:desc[code]||"",sum:0,n:0,lulus:0,cat:krkCat(code)};
      if(desc[code]&&!agg[code].desc) agg[code].desc=desc[code];
      agg[code].sum+=v; agg[code].n++; if(v>=k.batas) agg[code].lulus++;
    }); });
  });
  return Object.values(agg).sort((a,b)=> a.cat===b.cat? a.code.localeCompare(b.code,undefined,{numeric:true}) : "SPKKKU".indexOf(a.cat)-"SPKKKU".indexOf(b.cat))
    .map(x=>({code:x.code,desc:x.desc,cat:x.cat,rata:x.n?x.sum/x.n:null,pct:x.n?100*x.lulus/x.n:0,n:x.n}));
}
function lapPerAngkatan(){
  const ang={}; // year -> code -> {sum,n,lulus}
  _lap.mk.forEach(k=>{ k.mhs.forEach(m=>{ const y=lapAngkatan(m.nim);
    if(!ang[y]) ang[y]={};
    Object.keys(m.cpl).forEach(code=>{ const v=m.cpl[code];
      if(!ang[y][code]) ang[y][code]={sum:0,n:0,lulus:0}; ang[y][code].sum+=v; ang[y][code].n++; if(v>=k.batas) ang[y][code].lulus++; });
  }); });
  const years=Object.keys(ang).sort();
  const codes=[...new Set(lapRekapCPL().map(x=>x.code))];
  return {years,codes,ang};
}
function lapTranskrip(){
  const stu={}; // nim -> {nim,nama,angkatan, mk:[{kode,nama,sks,na,huruf}], cplSum:{code:{sum,n}}}
  _lap.mk.forEach(k=>{ k.mhs.forEach(m=>{ if(!m.nim) return;
    if(!stu[m.nim]) stu[m.nim]={nim:m.nim,nama:m.nama,angkatan:lapAngkatan(m.nim),mk:[],cplSum:{}};
    if(m.nama && !stu[m.nim].nama) stu[m.nim].nama=m.nama;
    stu[m.nim].mk.push({kode:k.kode,nama:k.nama,sks:k.sks,na:m.na,huruf:m.huruf});
    Object.keys(m.cpl).forEach(code=>{ const c=stu[m.nim].cplSum; if(!c[code]) c[code]={sum:0,n:0}; c[code].sum+=m.cpl[code]; c[code].n++; });
  }); });
  return Object.values(stu).map(s=>{
    let tsks=0,tmutu=0; s.mk.forEach(x=>{ tsks+=x.sks; tmutu+=(LAP_MUTU[x.huruf]||0)*x.sks; });
    s.ipk= tsks? tmutu/tsks : 0; s.totalSks=tsks;
    s.cpl=Object.keys(s.cplSum).map(code=>({code, rata:s.cplSum[code].n? s.cplSum[code].sum/s.cplSum[code].n:null}));
    return s;
  }).sort((a,b)=> a.angkatan===b.angkatan? a.nim.localeCompare(b.nim,undefined,{numeric:true}) : a.angkatan.localeCompare(b.angkatan));
}

/* ---------- render ---------- */
function lapRender(){
  const nMhs=new Set(); _lap.mk.forEach(k=>k.mhs.forEach(m=>{ if(m.nim) nMhs.add(m.nim); }));
  const sub=document.getElementById("lapSub");
  if(sub) sub.textContent=`${_lap.progNama||_lap.prodi} · ${_lap.mk.length} portofolio · ${nMhs.size} mahasiswa. Dihitung langsung dari nilai pada portofolio (engine CPL yang sama dengan layar Capaian).`;
  const tab=(id,t)=>`<button class="krk-tab ${_lap.tab===id?"aktif":""}" onclick="lapTab('${id}')">${t}</button>`;
  const body = _lap.tab==="cpl"? lapViewCPL() : _lap.tab==="angkatan"? lapViewAngkatan() : lapViewTranskrip();
  const html=`<div class="krk-bar">
      <div class="krk-tabs">${tab("cpl","Rekap CPL prodi")}${tab("angkatan","CPL per angkatan")}${tab("transkrip","Transkrip mahasiswa")}</div>
      <div class="krk-aksi"><button class="tbl tbl-garis" onclick="lapExport()">⤓ Ekspor Excel</button></div>
    </div>
    ${_lap.mk.length? body : '<div class="auth-info" style="display:block">Belum ada portofolio untuk prodi ini. Minta dosen mengisi & menyimpan portofolio, lalu buka laporan lagi.</div>'}`;
  const box=document.getElementById("lapIsi"); if(box) box.innerHTML=html;
}
function lapTab(t){ _lap.tab=t; lapRender(); }
function lapBar(v){ const p=Math.max(0,Math.min(100,v||0)); const c= v>=70?"#2E8B57": v>=55?"#C99117":"#B4433B";
  return `<div class="lap-bar"><div class="lap-bar-isi" style="width:${p}%;background:${c}"></div></div>`; }

function lapViewCPL(){
  const rek=lapRekapCPL();
  if(!rek.length) return '<div class="auth-info" style="display:block">Belum ada nilai CPL yang dapat dihitung.</div>';
  const CATN={S:"Sikap",P:"Pengetahuan",KK:"Keterampilan Khusus",KU:"Keterampilan Umum"};
  let out="", cur=null;
  rek.forEach(x=>{ if(x.cat!==cur){ cur=x.cat; out+=`<tr class="lap-grp"><td colspan="4">${CATN[cur]||cur}</td></tr>`; }
    out+=`<tr><td><b>${esc(x.code)}</b></td><td class="lap-desc">${esc(x.desc||"")}</td>
      <td style="white-space:nowrap"><b>${x.rata==null?"–":x.rata.toFixed(1)}</b> ${lapBar(x.rata)}</td>
      <td style="text-align:center"><span class="lencana ${x.pct>=70?"capai":"gagal"}">${x.pct.toFixed(0)}%</span><div class="lap-n">${x.n} nilai</div></td></tr>`; });
  const all=rek.filter(x=>x.rata!=null); const rata=all.length? all.reduce((a,b)=>a+b.rata,0)/all.length:0;
  return `<div class="lap-ket">Rata-rata capaian tiap CPL untuk seluruh angkatan di prodi ini. Persentase = mahasiswa yang mencapai ambang kelulusan tiap mata kuliah.</div>
    <table class="tbl-data lap-tabel"><thead><tr><th>CPL</th><th>Deskripsi</th><th>Rata-rata capaian</th><th style="text-align:center">% tercapai</th></tr></thead>
    <tbody>${out}</tbody>
    <tfoot><tr><td colspan="2"><b>Rata-rata seluruh CPL</b></td><td><b>${rata.toFixed(1)}</b></td><td></td></tr></tfoot></table>`;
}
function lapViewAngkatan(){
  const {years,codes,ang}=lapPerAngkatan();
  if(!years.length) return '<div class="auth-info" style="display:block">Belum ada data angkatan.</div>';
  const head=`<th>Angkatan</th>`+codes.map(c=>`<th title="${esc(c)}">${esc(c)}</th>`).join("")+`<th>Rata-rata</th>`;
  const rows=years.map(y=>{ let sum=0,n=0;
    const tds=codes.map(c=>{ const o=ang[y][c]; if(!o||!o.n) return `<td class="lap-kosong">–</td>`;
      const v=o.sum/o.n; sum+=v; n++; const cl=v>=70?"baik":v>=55?"sedang":"kurang";
      return `<td class="lap-sel ${cl}" title="${c}: ${v.toFixed(1)} (${o.n} nilai)">${v.toFixed(0)}</td>`; }).join("");
    return `<tr><td><b>${esc(y)}</b></td>${tds}<td><b>${n?(sum/n).toFixed(1):"–"}</b></td></tr>`; }).join("");
  return `<div class="lap-ket">Rata-rata capaian CPL per angkatan (dari NIM). Warna: hijau ≥70, kuning 55–69, merah &lt;55. Arahkan kursor ke sel untuk detail.</div>
    <div class="lap-scroll"><table class="tbl-data lap-matriks"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function lapViewTranskrip(){
  const stu=lapTranskrip();
  const q=_lap.q.trim().toLowerCase();
  const list=q? stu.filter(s=> (s.nim+" "+s.nama).toLowerCase().includes(q)) : stu;
  const cards=list.map(s=>{
    const mkRows=s.mk.map(x=>`<tr><td>${esc(x.kode||"")}</td><td>${esc(x.nama)}</td><td style="text-align:center">${x.sks}</td>
        <td style="text-align:right"><b>${x.na.toFixed(1)}</b></td><td style="text-align:center"><span class="kode-tag">${x.huruf}</span></td></tr>`).join("");
    const cpl=s.cpl.filter(c=>c.rata!=null).sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true}))
      .map(c=>`<span class="lap-pil"><b>${esc(c.code)}</b> ${c.rata.toFixed(0)}</span>`).join("");
    return `<details class="lap-mhs"><summary><span class="lap-mhs-nim">${esc(s.nim)}</span> <span class="lap-mhs-nama">${esc(s.nama||"(tanpa nama)")}</span>
        <span class="lap-mhs-meta">Angk. ${esc(s.angkatan)} · ${s.totalSks} SKS · IPK ${s.ipk.toFixed(2)}</span></summary>
      <div class="lap-mhs-isi">
        <table class="tbl-data lap-tabel"><thead><tr><th>Kode</th><th>Mata kuliah</th><th style="text-align:center">SKS</th><th style="text-align:right">Nilai</th><th style="text-align:center">Huruf</th></tr></thead>
          <tbody>${mkRows}</tbody></table>
        <div class="lap-cpl-lampiran"><div class="lap-cpl-judul">Lampiran capaian CPL mahasiswa</div><div class="lap-pils">${cpl||'<i style="color:var(--tinta-2)">—</i>'}</div></div>
      </div></details>`; }).join("");
  return `<div class="lap-ket">Transkrip tiap mahasiswa: nilai per mata kuliah (gabungan semua portofolio prodi) beserta lampiran hasil pengukuran CPL. IPK dari bobot mutu × SKS.</div>
    <input class="lap-cari" placeholder="Cari NIM atau nama…" value="${esc(_lap.q)}" oninput="_lap.q=this.value; lapRenderList()">
    <div id="lapList" class="lap-daftar">${cards||'<i style="color:var(--tinta-2)">Tidak ada mahasiswa cocok.</i>'}</div>`;
}
function lapRenderList(){
  const stu=lapTranskrip(); const q=_lap.q.trim().toLowerCase();
  const list=q? stu.filter(s=>(s.nim+" "+s.nama).toLowerCase().includes(q)):stu;
  const cards=list.map(s=>{
    const mkRows=s.mk.map(x=>`<tr><td>${esc(x.kode||"")}</td><td>${esc(x.nama)}</td><td style="text-align:center">${x.sks}</td>
        <td style="text-align:right"><b>${x.na.toFixed(1)}</b></td><td style="text-align:center"><span class="kode-tag">${x.huruf}</span></td></tr>`).join("");
    const cpl=s.cpl.filter(c=>c.rata!=null).sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true}))
      .map(c=>`<span class="lap-pil"><b>${esc(c.code)}</b> ${c.rata.toFixed(0)}</span>`).join("");
    return `<details class="lap-mhs"><summary><span class="lap-mhs-nim">${esc(s.nim)}</span> <span class="lap-mhs-nama">${esc(s.nama||"(tanpa nama)")}</span>
        <span class="lap-mhs-meta">Angk. ${esc(s.angkatan)} · ${s.totalSks} SKS · IPK ${s.ipk.toFixed(2)}</span></summary>
      <div class="lap-mhs-isi">
        <table class="tbl-data lap-tabel"><thead><tr><th>Kode</th><th>Mata kuliah</th><th style="text-align:center">SKS</th><th style="text-align:right">Nilai</th><th style="text-align:center">Huruf</th></tr></thead>
          <tbody>${mkRows}</tbody></table>
        <div class="lap-cpl-lampiran"><div class="lap-cpl-judul">Lampiran capaian CPL mahasiswa</div><div class="lap-pils">${cpl||'<i style="color:var(--tinta-2)">—</i>'}</div></div>
      </div></details>`; }).join("");
  const box=document.getElementById("lapList"); if(box) box.innerHTML=cards||'<i style="color:var(--tinta-2)">Tidak ada mahasiswa cocok.</i>';
}

/* ---------- Ekspor Excel ---------- */
function lapExport(){
  if(typeof XLSX==="undefined"){ toast("Modul Excel belum siap"); return; }
  const wb=XLSX.utils.book_new();
  const rek=lapRekapCPL();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(
    [["Kode CPL","Kategori","Deskripsi","Rata-rata capaian","% tercapai","Jumlah nilai"]].concat(
      rek.map(x=>[x.code,x.cat,x.desc,x.rata==null?"":Number(x.rata.toFixed(2)),Number(x.pct.toFixed(1)),x.n]))), "Rekap CPL");
  const {years,codes,ang}=lapPerAngkatan();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(
    [["Angkatan"].concat(codes)].concat(years.map(y=>[y].concat(codes.map(c=>{ const o=ang[y][c]; return o&&o.n? Number((o.sum/o.n).toFixed(2)):""; }))))), "CPL per Angkatan");
  const stu=lapTranskrip();
  const tr=[["Angkatan","NIM","Nama","Kode MK","Mata kuliah","SKS","Nilai","Huruf"]];
  stu.forEach(s=>s.mk.forEach(x=>tr.push([s.angkatan,s.nim,s.nama,x.kode,x.nama,x.sks,Number(x.na.toFixed(2)),x.huruf])));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tr), "Transkrip");
  const cp=[["Angkatan","NIM","Nama","Kode CPL","Capaian"]];
  stu.forEach(s=>s.cpl.filter(c=>c.rata!=null).forEach(c=>cp.push([s.angkatan,s.nim,s.nama,c.code,Number(c.rata.toFixed(2))])));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cp), "Capaian CPL Mhs");
  const ipk=[["Angkatan","NIM","Nama","Total SKS","IPK"]];
  stu.forEach(s=>ipk.push([s.angkatan,s.nim,s.nama,s.totalSks,Number(s.ipk.toFixed(2))]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ipk), "IPK");
  XLSX.writeFile(wb, `Laporan_${_lap.prodi}_${new Date().toISOString().slice(0,10)}.xlsx`);
  toast("Excel laporan diunduh ✓");
}

/* ===== APP SHELL profesional (sidebar + topbar) + Dashboard Dosen + Penugasan ===== */
let _navAktif=null;

const SHELL_IKON={
  beranda:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  grafik:'<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
  buku:'<path d="M4 4h10a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M17 7h3v13H7"/>',
  orang:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5"/>',
  tugas:'<path d="M9 4h6v3H9z"/><path d="M6 6h2m8 0h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1"/><path d="M9 13l2 2 4-4"/>',
  kalender:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  arsip:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><path d="M10 12h4"/>',
  keluar:'<path d="M15 5V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1"/><path d="M19 12H9m10 0-3-3m3 3-3 3"/>'
};
const ikon=n=>`<svg class="sb-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${SHELL_IKON[n]||""}</svg>`;

function shellMenu(role){
  const M=[];
  if(role==="dosen")      M.push(["beranda","Beranda","layarDashboardDosen()","beranda"],["folder","Portofolio & RPS saya","layarPortofolio()","portofolio"]);
  if(role==="kaprodi")    M.push(["folder","Portofolio prodi","layarPortofolio()","portofolio"],["tugas","Penugasan dosen","layarPenugasan()","penugasan"],["buku","Kurikulum","layarKurikulum()","kurikulum"],["grafik","Laporan","layarLaporan()","laporan"]);
  if(role==="admin_stem") M.push(["beranda","Dashboard STEM","layarDashboard()","dashboard"],["folder","Portofolio","layarPortofolio()","portofolio"],["tugas","Penugasan dosen","layarPenugasan()","penugasan"],["buku","Kurikulum","layarKurikulum()","kurikulum"],["grafik","Laporan","layarLaporan()","laporan"],["kalender","MK berjalan","layarKewajiban()","kewajiban"],["orang","Manajemen pengguna","layarManajemenUser()","pengguna"]);
  if(role==="upm")        M.push(["beranda","Dashboard STEM","layarDashboard()","dashboard"],["folder","Portofolio (baca)","layarPortofolio()","portofolio"],["grafik","Laporan","layarLaporan()","laporan"]);
  M.push(["arsip","Arsip semester","lihatArsip()","arsip"]);
  return M;
}
function shellNav(active){
  const p=_profile||{}, role=p.role||"";
  const items=shellMenu(role).map(([ic,label,act,key])=>
    `<a class="sb-it ${key===active?"aktif":""}" onclick="${act}">${ikon(ic)}<span>${label}</span></a>`).join("");
  const inisial=(p.nama||p.email||"?").trim().charAt(0).toUpperCase();
  return `<div class="sb-brand"><div class="sb-logo">OBE</div><div><b>STEM OBE</b><small>Management System</small></div></div>
    <nav class="sb-nav">${items}</nav>
    <div class="sb-user"><div class="sb-av">${esc(inisial)}</div>
      <div class="sb-id"><b>${esc(p.nama||p.email||"")}</b><small>${esc(ROLE_LABEL[role]||role||"")}${p.prodi_code?" · "+esc(p.prodi_code):""}</small></div>
      <a class="sb-keluar" title="Keluar" onclick="aksiKeluar()">${ikon("keluar")}</a></div>`;
}
/* Bungkus layar manajemen dengan shell; layar login tetap kartu di tengah. */
const _bukaAuthAsli=bukaAuth;
bukaAuth=function(html){
  const e=document.getElementById("authLatar");
  if(_navAktif && _profile){
    html=String(html).replace(/<button[^>]*>\s*←\s*Kembali\s*<\/button>/g,"");
    _bukaAuthAsli(`<div class="shell"><aside class="sb">${shellNav(_navAktif)}</aside><section class="sb-main">${html}</section></div>`);
    e.classList.add("mode-shell");
  } else {
    e.classList.remove("mode-shell");
    _bukaAuthAsli(html);
  }
};
/* Pasang penanda menu aktif ke tiap layar (fungsi global). */
(function(){
  const SHELL={layarPortofolio:"portofolio",layarDashboard:"dashboard",layarDashboardDosen:"beranda",
    layarKurikulum:"kurikulum",layarLaporan:"laporan",layarKewajiban:"kewajiban",
    layarManajemenUser:"pengguna",layarKelolaUser:"pengguna",layarPenugasan:"penugasan",lihatArsip:"arsip"};
  const POLOS=["layarMasuk","layarDaftar","layarLupa","layarPilihPeran","layarKonfig"];
  Object.keys(SHELL).forEach(fn=>{ const asli=window[fn]; if(typeof asli!=="function") return;
    window[fn]=function(){ _navAktif=SHELL[fn]; return asli.apply(this,arguments); }; });
  POLOS.forEach(fn=>{ const asli=window[fn]; if(typeof asli!=="function") return;
    window[fn]=function(){ _navAktif=null; return asli.apply(this,arguments); }; });
})();

/* ---------- DASHBOARD DOSEN ---------- */
function dsnIsiRps(d){ const r=(d&&d.rps)||{}; return !!(String(r.deskripsi||"").trim() || (Array.isArray(r.minggu)&&r.minggu.length) || (Array.isArray(r.materi)&&r.materi.length)); }
function dsnNilaiTerisi(d){
  const mhs=(d&&d.mahasiswa)||[]; if(!mhs.length) return {n:0,total:0};
  const n=mhs.filter(m=>m&&m.nilai&&Object.keys(m.nilai).some(k=>{const v=m.nilai[k]; return v!==undefined&&v!==null&&v!=="";})).length;
  return {n, total:mhs.length};
}
async function layarDashboardDosen(){
  const r=_profile&&_profile.role;
  if(r!=="dosen" && r!=="kaprodi" && r!=="admin_stem"){ toast("Dashboard dosen untuk peran dosen"); return layarPortofolio(); }
  bukaAuth(`<header class="pg-head"><div><h2>Beranda</h2><p class="pg-sub" id="dsnSub">Memuat mata kuliah yang ditugaskan…</p></div></header>
    <div class="pg-body" id="dsnIsi"><div class="dash-load">Memuat…</div></div>`);
  let cls=[],pfs=[];
  try{ cls=(await _sb.from("v_class_submission_status").select("class_id,program_id,academic_year,term,course_code,course_name,lecturer_id,class_status").eq("lecturer_id",_profile.id)).data||[]; }catch(e){}
  try{ pfs=(await _sb.from("portfolios").select("id,class_id,status,judul,mk,kode,data").eq("owner",_profile.id)).data||[]; }catch(e){}
  const byClass={}; pfs.forEach(p=>{ if(p.class_id) byClass[p.class_id]=p; });
  const lepas=pfs.filter(p=>!p.class_id);
  let nFinal=0,nRps=0,nNilai=0;
  const kartu=cls.map(c=>{
    const pf=byClass[c.class_id]; const d=pf&&pf.data||null;
    const adaRps=d?dsnIsiRps(d):false; const nl=d?dsnNilaiTerisi(d):{n:0,total:0};
    const fin=pf&&["final","submitted","archived"].indexOf(pf.status)>=0;
    if(fin) nFinal++; if(adaRps) nRps++; if(nl.n) nNilai++;
    const chip=(ok,txt)=>`<span class="chip ${ok?"ok":"no"}">${ok?"✓":"○"} ${txt}</span>`;
    return `<article class="kartu tugas-kartu">
      <div class="tugas-kop"><div><span class="kode-tag">${esc(c.course_code||"")}</span><h3>${esc(c.course_name||"(tanpa nama)")}</h3></div>
        <span class="lencana ${fin?"capai":"netral"}">${fin?"Selesai":(pf?"Dikerjakan":"Belum mulai")}</span></div>
      <div class="tugas-meta">${esc(c.term||"")}${c.academic_year?" · "+esc(c.academic_year):""}</div>
      <div class="chips">${chip(adaRps,"RPS")}${chip(nl.n>0,`Nilai ${nl.n}/${nl.total||0}`)}${chip(fin,"Portofolio")}</div>
      <div class="tugas-aksi">${pf
        ? `<button class="tbl tbl-utama" onclick="bukaPortofolioDB('${pf.id}')">Buka portofolio & RPS</button>`
        : `<button class="tbl tbl-utama" onclick="mulaiPortofolioKelas('${c.class_id}','${esc(c.course_code||"")}','${esc((c.course_name||"").replace(/'/g,""))}','${esc(c.term||"")}','${c.program_id||""}')">Mulai portofolio & RPS</button>`}</div>
    </article>`; }).join("");
  const html=`<div class="stat-ring">
      <div class="stat"><div class="stat-n">${cls.length}</div><div class="stat-l">MK ditugaskan</div></div>
      <div class="stat"><div class="stat-n">${nRps}</div><div class="stat-l">RPS terisi</div></div>
      <div class="stat"><div class="stat-n">${nNilai}</div><div class="stat-l">Sudah ada nilai</div></div>
      <div class="stat"><div class="stat-n">${nFinal}</div><div class="stat-l">Portofolio selesai</div></div>
    </div>
    ${cls.length? `<h4 class="sec-judul">Mata kuliah yang ditugaskan</h4><div class="kartu-grid">${kartu}</div>`
      : `<div class="auth-info" style="display:block">Belum ada mata kuliah yang ditugaskan kepadamu. Hubungi Kaprodi atau Admin STEM untuk penugasan.</div>`}
    ${lepas.length? `<h4 class="sec-judul">Portofolio lain milikmu</h4><div class="kartu-grid">${lepas.map(p=>
      `<article class="kartu tugas-kartu"><div class="tugas-kop"><div><span class="kode-tag">${esc(p.kode||"-")}</span><h3>${esc(p.mk||p.judul||"Portofolio")}</h3></div></div>
       <div class="tugas-meta">Tidak terkait penugasan</div>
       <div class="tugas-aksi"><button class="tbl tbl-garis" onclick="bukaPortofolioDB('${p.id}')">Buka</button></div></article>`).join("")}</div>`:""}`;
  const box=document.getElementById("dsnIsi"); if(box) box.innerHTML=html;
  const sub=document.getElementById("dsnSub");
  if(sub) sub.textContent=cls.length? `${cls.length} mata kuliah ditugaskan kepadamu. Isi RPS, masukkan nilai, lalu selesaikan portofolio.` : "Belum ada penugasan mata kuliah.";
}
async function mulaiPortofolioKelas(classId, kode, nama, term, programId){
  authErr("");
  S=dataAwal();
  S.identitas.mk=nama||""; S.identitas.kode=kode||"";
  if(term){ const m=String(term).match(/(\d{4})/); if(m) S.identitas.tahun=m[1];
            if(/genap/i.test(term)) S.identitas.semester="Genap"; }
  S.identitas.dosen=_profile.nama||"";
  const row={ owner:_profile.id, program_id:programId||prodiId(), class_id:classId, kind:"course",
              judul:[nama,kode].filter(Boolean).join(" — ")||"Portofolio baru",
              mk:nama||"", kode:kode||"", data:S };
  const { data, error } = await _sb.from("portfolios").insert(row).select("id").single();
  if(error){ toast("Gagal membuat portofolio: "+error.message); return; }
  _portfolioId=data.id; migrasi(); masukAplikasi();
}

/* ---------- PENUGASAN MK -> DOSEN (Kaprodi prodinya; Admin semua) ---------- */
let _tg={prodi:null,progId:null,off:[],cls:[],dosen:[]};
async function layarPenugasan(prodiCode){
  const r=_profile&&_profile.role;
  if(r!=="admin_stem" && r!=="kaprodi"){ toast("Hanya Admin STEM / Kaprodi"); return; }
  const prodi=prodiCode||(r==="kaprodi"?_profile.prodi_code:null);
  if(r==="admin_stem" && !prodi) return tgPilihProdi();
  _tg.prodi=prodi;
  bukaAuth(`<header class="pg-head"><div><h2>Penugasan dosen — ${esc(prodi)}</h2><p class="pg-sub" id="tgSub">Memuat…</p></div>
    ${r==="admin_stem"?`<div class="pg-act"><button class="tbl tbl-garis" onclick="layarPenugasan()">Ganti prodi</button></div>`:""}</header>
    <div class="pg-body" id="tgIsi"><div class="dash-load">Memuat penugasan…</div></div>`);
  await tgMuat();
}
async function tgPilihProdi(){
  let progs=[]; try{ progs=(await _sb.from("programs").select("code,name").order("code")).data||[]; }catch(e){}
  bukaAuth(`<header class="pg-head"><div><h2>Penugasan dosen</h2><p class="pg-sub">Pilih program studi.</p></div></header>
    <div class="pg-body"><div class="auth-perans">${progs.map(p=>`<button class="auth-peran" onclick="layarPenugasan('${esc(p.code)}')">${esc(p.code)} — ${esc(p.name||"")}</button>`).join("")||"<i>Belum ada prodi.</i>"}</div></div>`);
}
async function tgMuat(){
  const box=()=>document.getElementById("tgIsi");
  let prog=null; try{ prog=(await _sb.from("programs").select("id,code,name").eq("code",_tg.prodi).single()).data; }catch(e){}
  if(!prog){ if(box()) box().innerHTML='<div class="auth-galat" style="display:block">Prodi tidak ditemukan.</div>'; return; }
  _tg.progId=prog.id;
  let offs=[],cls=[],roles=[];
  try{ offs=(await _sb.from("offerings").select("id,term,academic_year,semester,is_running,curriculum_course_id,curriculum_courses(code,sks,courses(code,name),curricula(program_id))")).data||[]; }catch(e){}
  try{ cls=(await _sb.from("classes").select("id,offering_id,curriculum_course_id,lecturer_id,term,academic_year,cohort_year,status,profiles(full_name,email)")).data||[]; }catch(e){}
  try{ roles=(await _sb.from("user_roles").select("user_id,role,program_id,profiles(id,full_name,email)")).data||[]; }catch(e){}
  _tg.off=offs.filter(o=>{ const cu=o.curriculum_courses&&o.curriculum_courses.curricula; return cu&&cu.program_id===prog.id && o.is_running; });
  const offIds=_tg.off.map(o=>o.id);
  _tg.cls=cls.filter(c=>offIds.indexOf(c.offering_id)>=0);
  _tg.dosen=roles.filter(x=>x.role==="dosen" && x.program_id===prog.id && x.profiles)
                 .map(x=>({id:x.user_id,nama:(x.profiles.full_name||x.profiles.email||"(tanpa nama)")}));
  tgRender();
}
function tgRender(){
  const opsiDosen=_tg.dosen.map(d=>`<option value="${d.id}">${esc(d.nama)}</option>`).join("");
  const baris=_tg.off.map(o=>{
    const cc=o.curriculum_courses||{}, co=cc.courses||{};
    const ass=_tg.cls.filter(c=>c.offering_id===o.id);
    const chips=ass.map(c=>`<span class="chip ok">${esc((c.profiles&&(c.profiles.full_name||c.profiles.email))||"dosen")}${c.cohort_year?" · "+c.cohort_year:""}
        <a class="chip-x" title="Hapus penugasan" onclick="tgHapus('${c.id}')">×</a></span>`).join("") || '<span class="chip no">belum ada dosen</span>';
    return `<tr>
      <td><b>${esc(cc.code||co.code||"")}</b><div class="sel-sub">${esc(co.name||"")}${cc.sks?` · ${cc.sks} SKS`:""}</div></td>
      <td>${esc(o.term||"")}</td>
      <td><div class="chips">${chips}</div></td>
      <td class="tg-form">
        ${_tg.dosen.length? `<select id="tgD${o.id}"><option value="">Pilih dosen…</option>${opsiDosen}</select>
          <input id="tgA${o.id}" type="number" placeholder="Angkatan" style="width:96px">
          <button class="tbl tbl-utama" onclick="tgTugaskan('${o.id}','${o.curriculum_course_id}','${esc(o.term||"")}','${esc(o.academic_year||"")}')">Tugaskan</button>`
          : '<i class="sel-sub">Belum ada dosen terdaftar di prodi ini.</i>'}
      </td></tr>`; }).join("");
  const html=_tg.off.length
    ? `<div class="kartu"><table class="tbl-data lap-tabel"><thead><tr><th>Mata kuliah berjalan</th><th>Term</th><th>Dosen ditugaskan</th><th>Tambah penugasan</th></tr></thead><tbody>${baris}</tbody></table></div>`
    : `<div class="auth-info" style="display:block">Belum ada mata kuliah berjalan untuk prodi ini. Admin STEM perlu menetapkannya di menu <b>MK berjalan</b> dahulu.</div>`;
  const box=document.getElementById("tgIsi"); if(box) box.innerHTML=html;
  const sub=document.getElementById("tgSub");
  if(sub) sub.textContent=`${_tg.off.length} MK berjalan · ${_tg.cls.length} penugasan · ${_tg.dosen.length} dosen di prodi ini.`;
}
async function tgTugaskan(offeringId, ccId, term, ay){
  const sel=document.getElementById("tgD"+offeringId), ang=document.getElementById("tgA"+offeringId);
  const dosenId=sel?sel.value:""; if(!dosenId){ toast("Pilih dosen dahulu"); return; }
  const row={ offering_id:offeringId, curriculum_course_id:ccId, lecturer_id:dosenId, term:term||"-",
              academic_year:ay||null, status:"active" };
  const cy=ang&&ang.value? parseInt(ang.value,10):null; if(cy) row.cohort_year=cy;
  const { error } = await _sb.from("classes").insert(row);
  if(error){ toast("Gagal menugaskan: "+error.message); return; }
  toast("Dosen ditugaskan ✓"); await tgMuat();
}
async function tgHapus(classId){
  if(!confirm("Hapus penugasan ini? Portofolio yang sudah dibuat tidak ikut terhapus.")) return;
  const { error } = await _sb.from("classes").delete().eq("id",classId);
  if(error){ toast("Gagal menghapus: "+error.message); return; }
  toast("Penugasan dihapus"); await tgMuat();
}

/* ---------- Mulai ---------- */
const elTahun = document.getElementById("tahunKredit");
if(elTahun) elTahun.textContent = new Date().getFullYear();
booting();
