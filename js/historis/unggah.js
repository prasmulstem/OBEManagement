/* CPL HISTORIS — tombol "Unggah RPS" di tab Pemetaan asesmen: berkas RPS → peta CPMK → CPL, diperiksa dulu, lalu disimpan. */
(function (H) {
  "use strict";
  let daftar = [];
  /* Prodi pemilik RPS dari awalan kode MK. STEM… dan UNI… dipakai bersama, jadi dianggap milik prodi yang mengunggah. */
  const PEMILIK = [[/^MBS/, "BM"], [/^FBT/, "FBT"], [/^REE/, "REE"], [/^(CSE|AIR)/, "AIR"], [/^(ESE|DBT)/, "DBT"], [/^(PDE|PDI)/, "PDI"]];
  const prodiKode = kode => (PEMILIK.find(x => x[0].test(H.normKode(kode))) || [0, H.ctx.prog.code])[1];
  const namaBerkas = n => n.replace(/\.\w+$/, "").replace(/[_\-–]+/g, " ");

  const cariMkRps = r => {
    const id = r.json ? r.json.identitas : null, kel = { kode: id ? id.kode : r.rps.kode, nama: id ? id.mk : r.rps.nama, petunjuk: [namaBerkas(r.berkas)] };
    return H.cariMk(H.ctx.ccs, kel) || H.cariMk(H.ctx.ccs, { kode: "", nama: "", petunjuk: kel.petunjuk });
  };
  /* MK bernama sama di kurikulum lain prodi ini (mis. tiap angkatan AIR) memakai RPS yang sama. */
  const mkSenama = cc => H.ctx.ccs.filter(c => H.normNamaMk(H.namaMk(c)) === H.normNamaMk(H.namaMk(cc)));
  const cplMk = (r, cc) => cc.cpl.length ? cc.cpl : r.rps ? H.cplUsulan(cc, r.rps) : [];

  const petaJson = (d, cc, kode) => {
    const P = H.cocokkanCpl(d, cc).peta, cpmk = d.cpmk.map(c => Object.assign({}, c, { cplIds: (c.cplIds || []).map(k => P[k]).filter(Boolean) }));
    const p = H.petaDariRps({ cpmk, subcpmk: d.subcpmk, asesmen: d.asesmen, program_id: H.ctx.prog.id }, kode); if (!p) return null;
    const kosong = p.cpmk.filter(c => !c.cplIds.length);
    if (kosong.length) { kosong.forEach(c => { c.cplIds = kode.slice(); }); p.status = "usulan"; p.catatan.push(`CPL untuk ${kosong.map(c => c.id).join(", ")} tidak ada di MK ini, jadi dihubungkan ke semua CPL MK.`); }
    return p;
  };
  const susun = r => {
    const cc = H.ctx.ccs.find(c => c.id === r.ccId); r.peta = null; r.catatan = []; if (!cc) return;
    const cpl = cplMk(r, cc), kode = cpl.map(c => c.code); r.cplBaru = cc.cpl.length ? [] : cpl;
    r.peta = r.json ? petaJson(r.json, cc, kode) : H.petaDariBerkas(r.rps, kode);
    if (!r.peta) { r.catatan.push(kode.length ? "Asesmen di berkas ini tidak bisa dipetakan" : "MK ini belum dibebani CPL di Kurikulum OBE, dan RPS-nya tidak menyebut CPL yang dikenal"); return; }
    r.peta.dari = r.berkas; r.catatan.push(...r.peta.catatan);
    if (r.cplBaru.length) r.catatan.push(`MK ini belum dibebani CPL. CPL dari RPS akan ditambahkan ke Kurikulum OBE: ${kode.join(", ")}`);
    const luar = r.rps && cc.cpl.length && r.rps.prodi === H.ctx.prog.code ? [...new Set(r.rps.cpmk.flatMap(c => c.cplIds))].filter(k => !kode.includes(k)) : [];
    if (luar.length) r.catatan.push(`RPS juga menyebut ${luar.join(", ")}, tetapi CPL itu tidak dibebankan ke MK ini di kurikulum`);
    if (mkSenama(cc).length > 1) r.catatan.push("Disimpan juga untuk MK bernama sama di kurikulum lain prodi ini");
    if (H.statusPeta(cc) === "disahkan") r.catatan.push("Peta MK ini sudah disahkan. Centang hanya bila ingin menggantinya");
  };
  /* Dua berkas untuk MK yang sama: hanya periode terbaru yang dicentang. */
  const pilihAwal = () => daftar.forEach(r => {
    const cc = H.ctx.ccs.find(c => c.id === r.ccId), periode = x => (x.rps && x.rps.periode) || (x.json && String(x.json.identitas.tahun || "")) || "";
    const lebihBaru = r.peta && daftar.find(x => x !== r && x.peta && x.ccId === r.ccId && (periode(x) > periode(r) || (periode(x) === periode(r) && daftar.indexOf(x) < daftar.indexOf(r))));
    if (lebihBaru) r.catatan.push(`Ada RPS lain untuk MK ini: ${lebihBaru.berkas}`);
    r.pilih = !!r.peta && !lebihBaru && H.statusPeta(cc) !== "disahkan";
  });

  H.unggahRps = async input => {
    const berkas = [...input.files].filter(f => !f.name.startsWith("~$")); input.value = ""; if (!berkas.length) return;
    const kabar = t => { const e = document.getElementById("hsProgresRps"); if (e) e.textContent = t; };
    daftar = [];
    for (let i = 0; i < berkas.length; i++) {
      kabar(`Membaca RPS ${i + 1} dari ${berkas.length}…`);
      const r = { berkas: berkas[i].name, ccId: "", pilih: false, catatan: [] };
      try {
        Object.assign(r, await H.bacaBerkasRps(berkas[i])); if (r.rps) r.rps.prodi = prodiKode(r.rps.kode);
        const cc = cariMkRps(r); r.ccId = cc ? cc.id : ""; susun(r);
      } catch (e) { r.galat = e.message; }
      daftar.push(r);
    }
    pilihAwal(); kabar(""); a3Modal("<div></div>"); gambar();
  };
  H.ubahRps = (i, k, v) => { const r = daftar[i]; r[k] = v; if (k === "ccId") { susun(r); r.pilih = !!r.peta; } gambar(); };

  const gambar = () => {
    const el = document.getElementById("a3ModalIsi"); if (!el) return;
    const n = daftar.filter(r => r.pilih && r.peta).length, urut = H.ctx.ccs.slice().sort((a, b) => H.namaMk(a).localeCompare(H.namaMk(b))), banyakKur = H.ctx.curs.length > 1;
    const namaKur = c => banyakKur ? ` · ${(H.ctx.curs.find(k => k.id === c.curriculum_id) || {}).name || ""}` : "";
    el.innerHTML = `<h3 class="a3-judul">Periksa hasil baca RPS</h3>
      <p class="pg-sub">Berkas dibaca di browser ini dan tidak diunggah ke server. Yang disimpan hanya petanya, dengan status "perlu dicek" sampai Kaprodi mengesahkan.</p>
      <div class="hs-gulir"><table class="auth-tabel a2-tabel hs-rps"><thead><tr><th></th><th>Berkas dan mata kuliah</th><th>Komponen → CPMK → CPL</th><th>Catatan</th></tr></thead><tbody>${daftar.map((r, i) => `<tr>
        <td><input type="checkbox" aria-label="Simpan peta dari berkas ini" ${r.pilih ? "checked" : ""} ${r.peta ? "" : "disabled"} onchange="CplHistoris.ubahRps(${i},'pilih',this.checked)"></td>
        <td><div class="sel-sub">${esc(r.berkas)}</div>${r.galat ? "" : `<select aria-label="Mata kuliah" onchange="CplHistoris.ubahRps(${i},'ccId',this.value)"><option value="">Pilih MK…</option>${urut.map(c => `<option value="${c.id}" ${c.id === r.ccId ? "selected" : ""}>${esc(H.kodeMk(c))} ${esc(H.namaMk(c))}${esc(namaKur(c))}</option>`).join("")}</select>`}</td>
        <td class="hs-peta">${r.peta ? H.ringkasPeta(r.peta) : "–"}</td>
        <td>${r.galat ? `<div class="hs-x">Tidak bisa dibaca: ${esc(r.galat)}. Isi petanya lewat tombol Isi di MK itu.</div>` : !r.ccId ? '<div class="hs-x">Mata kuliah tidak dikenali, pilih sendiri</div>' : r.catatan.map(c => `<div class="hs-i">${esc(c)}</div>`).join("")}</td></tr>`).join("")}</tbody></table></div>
      <div class="b2-aksi"><button class="tbl tbl-utama" id="hsSimpanRps" onclick="CplHistoris.simpanRps()" ${n ? "" : "disabled"}>Simpan ${n} peta</button></div>`;
  };

  H.simpanRps = async () => {
    const b = document.getElementById("hsSimpanRps"); b.disabled = true; b.textContent = "Menyimpan…";
    const t = { n: 0, tertunda: 0 }, gagal = []; let ok = 0;
    for (const r of daftar.filter(x => x.pilih && x.peta)) {
      try {
        const utama = H.ctx.ccs.find(c => c.id === r.ccId);
        for (const cc of mkSenama(utama)) {
          if (cc !== utama && H.statusPeta(cc) === "disahkan") continue;
          const lokal = Object.assign({}, r, { ccId: cc.id }); susun(lokal); if (!lokal.peta) continue;
          if (lokal.cplBaru.length) {
            await H.data(_sb.from("cpl_course_map").insert(lokal.cplBaru.map(c => ({ curriculum_course_id: cc.id, cpl_id: c.id }))).select("id"));
            cc.cpl = lokal.cplBaru.slice().sort((x, y) => caUrutKode(x.code, y.code));
          }
          const h = await H.simpanPeta(cc, lokal.peta); t.n += h.n; t.tertunda += h.tertunda;
        }
        if (r.rps) H.rpsBerkas = [r.rps].concat(H.rpsBerkas.filter(o => o.berkas !== r.rps.berkas));
        r.selesai = true; ok++;
      } catch (e) { gagal.push(`${r.berkas}: ${e.message}`); }
    }
    toast(`${ok} peta tersimpan${H.kabarHitung(t)}${gagal.length ? `, ${gagal.length} gagal: ${gagal[0]}` : " ✓"}`);
    daftar = daftar.filter(r => !r.selesai);
    if (gagal.length) gambar(); else a3Tutup();
    H.render();
  };
})(window.CplHistoris);
