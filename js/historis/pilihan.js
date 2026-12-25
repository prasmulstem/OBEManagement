/* MATA KULIAH PILIHAN — "Elective I" di kurikulum adalah slot, "Elective I: Quantitative Finance" adalah isinya.
   Tiap mahasiswa mengisi slot dengan MK yang ia ambil, jadi yang dijumlahkan ke SKS kurikulum hanya slotnya.
   Dikenali dari nama MK. Kurikulum yang slotnya belum punya daftar MK pilihan berjalan seperti sebelumnya. */
(function (w, H) {
  "use strict";
  /* "Elective II: X" → {no:"II", isi:"X"}; "Electives (Sem 6) [1]" → {no:"", isi:""}; selain itu null. */
  H.uraiPilihan = nama => {
    const m = String(nama || "").match(/^\s*electives?\b\s*([ivx]+\b|\d+\b)?\s*(?:\([^)]*\)|\[[^\]]*\]|\s)*(?:[:·–-]\s*(\S.*))?$/i);
    return m ? { no: (m[1] || "").toUpperCase(), isi: (m[2] || "").trim() } : null;
  };
  /* Tandai c.slot dan c.opsi pada daftar MK satu kurikulum. */
  H.tandaiPilihan = daftar => {
    const u = daftar.map(c => H.uraiPilihan(H.namaMk(c))), ada = u.some(x => x && !x.isi) && u.some(x => x && x.isi);
    daftar.forEach((c, i) => { const x = ada && u[i]; c.slot = !!x && !x.isi; c.opsi = !!x && !!x.isi; c.noPilihan = x ? x.no : ""; });
    return daftar;
  };
  H.slotUntuk = (opsi, daftar) => { const s = daftar.filter(c => c.slot); return s.find(c => opsi.noPilihan && c.noPilihan === opsi.noPilihan) || s.find(c => (c.cpl || []).length) || s[0]; };
  /* Slot yang sudah terisi: slot bernomor oleh MK pilihan bernomor sama, sisanya oleh MK pilihan lain, masing-masing satu kali. */
  H.slotTerisi = (daftar, punya) => {
    const isi = daftar.filter(c => c.opsi && punya(c)), slot = daftar.filter(c => c.slot), out = new Set(slot.filter(s => s.noPilihan && isi.some(c => c.noPilihan === s.noPilihan)).map(s => s.id));
    const sisa = isi.filter(c => !slot.some(s => s.noPilihan && s.noPilihan === c.noPilihan)); slot.filter(s => !out.has(s.id)).slice(0, sisa.length).forEach(s => out.add(s.id));
    return out;
  };
  const perKurikulum = ccs => { const m = new Map(); ccs.forEach(c => { if (!m.has(c.curriculum_id)) m.set(c.curriculum_id, []); m.get(c.curriculum_id).push(c); }); return [...m.values()]; };
  H.tandaiSemua = ccs => { perKurikulum(ccs).forEach(H.tandaiPilihan); return ccs; };

  /* MK pilihan yang belum dipetakan memakai CPL slotnya. */
  const muatAsli = H.muat;
  H.muat = async function () {
    const ctx = await muatAsli.apply(this, arguments);
    perKurikulum(ctx.ccs).forEach(d => H.tandaiPilihan(d).filter(c => c.opsi && !c.cpl.length).forEach(c => { c.cpl = H.slotUntuk(c, d).cpl.slice(); }));
    return ctx;
  };

  /* ---------- Layar Kurikulum OBE ---------- */
  const gambar = w.krkRender;
  w.krkRender = function () {
    const r = gambar.apply(this, arguments), tabel = document.querySelector("#krkMK table"); if (!tabel || !_krk.mk.length) return r;
    const mk = H.tandaiPilihan(_krk.mk), opsi = mk.filter(c => c.opsi); if (!opsi.length) return r;
    const badan = tabel.tBodies[0], tr = new Map([...badan.rows].map((x, i) => [mk[i], x])), sks = d => d.reduce((t, c) => t + (c.sks || 0), 0), slot = mk.filter(c => c.slot);
    slot.forEach(s => {
      const isi = opsi.filter(c => H.slotUntuk(c, mk) === s); let akhir = tr.get(s);
      tr.get(s).classList.add("hs-slot");
      if (isi.length) tr.get(s).cells[2].insertAdjacentHTML("beforeend", `<div class="sel-sub">Diisi salah satu dari ${isi.length} MK pilihan di bawah ini</div>`);
      isi.forEach(c => { const x = tr.get(c); x.classList.add("hs-opsi"); x.cells[0].innerHTML = '<span class="lencana netral">Pilihan</span>'; akhir.after(x); akhir = x; });
    });
    tabel.tFoot.rows[0].cells[1].textContent = sks(mk) - sks(opsi);
    tabel.insertAdjacentHTML("afterend", `<p class="lap-ket">${opsi.length} MK pilihan tidak dijumlahkan ke total SKS, karena tiap mahasiswa hanya mengambil ${slot.length} di antaranya untuk mengisi slot Elective.</p>`);
    const sub = document.getElementById("krkSub"); if (sub) sub.textContent = sub.textContent.replace(/\d+ MK \(\d+ SKS\)/, `${mk.length - opsi.length} MK (${sks(mk) - sks(opsi)} SKS) dan ${opsi.length} MK pilihan`);
    const tab = document.querySelector(".krk-tabs .krk-tab"); if (tab) tab.textContent = `Mata Kuliah (${mk.length - opsi.length} + ${opsi.length} pilihan)`;
    return r;
  };

  /* ---------- MK di luar kurikulum → MK pilihan ---------- */
  H.punyaSlot = () => H.mkKur().some(c => { const x = H.uraiPilihan(H.namaMk(c)); return x && !x.isi; });
  H.jadikanPilihan = async id => {
    const milik = H.ctx.pf.filter(p => p.historis.ccId === id), slot = H.mkKur().filter(c => { const x = H.uraiPilihan(H.namaMk(c)); return x && !x.isi; });
    if (!milik.length || !slot.length) return;
    const contoh = slot.find(c => c.cpl.length) || slot[0], sks = Math.min(...slot.map(c => c.sks || 3)), kode = id.slice(5), nama = "Elective: " + milik[0].mk;
    if (!confirm(`Masukkan ${kode} ${milik[0].mk} sebagai MK pilihan ${H.prodi} (${sks} SKS)? CPL-nya mengikuti slot Elective, dan nilai yang sudah masuk langsung dihitung.`)) return;
    try {
      const co = (await H.data(_sb.from("courses").select("id").eq("program_id", H.ctx.prog.id).eq("code", kode).eq("name", nama).limit(1)))[0]
        || (await H.data(_sb.from("courses").insert({ program_id: H.ctx.prog.id, code: kode, name: nama, default_sks: sks }).select("id")))[0];
      const baru = (await H.data(_sb.from("curriculum_courses").insert({ curriculum_id: H.kurId, course_id: co.id, code: kode, sks, semester: null, category: contoh.category, is_elective: true }).select("id")))[0];
      const cpl = await H.data(_sb.from("cpl_course_map").select("cpl_id").eq("curriculum_course_id", contoh.id));
      if (cpl.length) await H.data(_sb.from("cpl_course_map").insert(cpl.map(c => ({ curriculum_course_id: baru.id, cpl_id: c.cpl_id }))).select("id"));
      await H.muat(H.prodi);
      const cc = H.ctx.ccs.find(c => c.id === baru.id), pindah = H.ctx.pf.filter(p => p.historis.ccId === id);
      pindah.forEach(p => { p.historis.ccId = cc.id; p.historis.kunci = p.historis.kunci.replace(id, cc.id); });
      const r = cc.cpl.length ? await H.simpanPeta(cc, H.petaUntuk(cc)) : await H.terapkanPeta(Object.assign({}, cc, { rancangan: { petaAsesmen: H.PETA_KOSONG } }));
      for (const p of pindah) await H.data(_sb.from("portfolios").update({ mk: nama, judul: p.judul.replace(milik[0].mk, nama) }).eq("id", p.id).select("id"));
      toast(`${milik[0].mk} masuk sebagai MK pilihan${H.kabarHitung(r)} ✓`); await H.muat(H.prodi);
    } catch (e) { toast("Gagal: " + e.message); }
    H.render();
  };
})(window, window.CplHistoris);
