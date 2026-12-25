/* CPL HISTORIS — tab Pemetaan asesmen: Tugas/UTS/UAS → CPMK → CPL per mata kuliah. */
(function (H) {
  "use strict";
  const f = v => (Math.round(v * 10) / 10).toString().replace(".", ",");
  let sunting = null;

  H.ringkasPeta = p => H.KOMP.map(({ k, nama }) => {
    const c = p.cpmk.filter(x => x.andil[k] > 0);
    return `<div><b>${nama} ${f(p.bobot[k] || 0)}%</b> → ${c.map(x => esc(x.id)).join(", ") || "–"} → ${esc([...new Set(c.flatMap(x => x.cplIds))].sort(caUrutKode).join(", ")) || "–"}</div>`;
  }).join("");

  /* Yang diisi otomatis: belum ada peta, atau masih usulan merata padahal kini ada RPS-nya. Peta yang disahkan tidak disentuh. */
  const petaBaru = cc => { const lama = cc.rancangan; cc.rancangan = Object.assign({}, lama, { petaAsesmen: null }); const p = H.petaUntuk(cc); cc.rancangan = lama; return p; };
  const perluIsi = () => H.ctx.ccs.filter(c => { const s = H.statusPeta(c);
    return !c.slot && c.cpl.length && (s === "belum" || (s === "usulan" && !c.rancangan.petaAsesmen.dari && H.rpsBerkasUntuk(c).length > 0)); });

  H.layar.peta = () => {
    const mk = H.mkKur().filter(c => !c.slot), isiAda = perluIsi().length, jml = s => mk.filter(c => H.statusPeta(c) === s).length;
    const tanpaCpl = H.ctx.ccs.filter(c => !c.cpl.length && H.cplUsulan(c).length);
    const baris = mk.map(cc => {
      const st = H.statusPeta(cc), p = st === "belum" ? null : cc.rancangan.petaAsesmen;
      return `<tr><td>${cc.semester || "–"}</td><td><b>${esc(H.kodeMk(cc))}</b> ${esc(H.namaMk(cc))}</td>
        <td class="hs-peta">${p ? H.ringkasPeta(p) : cc.cpl.length ? "–" : "<i>MK ini belum dipetakan ke CPL di Kurikulum OBE</i>" + (H.cplUsulan(cc).length ? `<br>RPS menyebut: ${esc(H.cplUsulan(cc).map(c => c.code).join(", "))}` : "")}</td>
        <td>${H.lencana(st)}${p && p.dari ? `<div class="sel-sub">${esc(p.dari)}</div>` : ""}</td>
        <td class="a2-aksi">${cc.cpl.length ? `<button class="tbl tbl-garis" onclick="CplHistoris.suntingPeta('${cc.id}')">${p ? "Cek" : "Isi"}</button>` : ""}</td></tr>`;
    }).join("");
    H.isi(`<p class="lap-ket">Peta diambil dari RPS yang nama MK-nya sama. Punya RPS baru? Unggah PDF, Word, atau JSON portofolionya, lalu periksa hasilnya sebelum disimpan. Bila RPS belum ada, nilai dibagi rata ke semua CPL yang dibebankan ke MK itu. Kaprodi mengesahkan tiap peta sebelum laporan dipakai resmi.</p>
      <div class="a2-filter"><label class="tbl tbl-garis krk-impor">${H.rpsBerkas.length ? `${H.rpsBerkas.length} peta RPS dimuat` : "Muat peta-rps.json"}<input type="file" accept=".json" hidden onchange="CplHistoris.muatPetaRps(this)"></label>
        <label class="tbl tbl-garis krk-impor">Unggah RPS<input type="file" accept=".pdf,.docx,.json" multiple hidden onchange="CplHistoris.unggahRps(this)"></label><span id="hsProgresRps"></span>
        <button class="tbl tbl-utama" onclick="CplHistoris.isiOtomatis()" ${isiAda ? "" : "disabled"}>Isi otomatis ${isiAda} MK</button>
        <button class="tbl tbl-garis" onclick="CplHistoris.sahkanRps()" ${jml("rps") ? "" : "disabled"}>Sahkan ${jml("rps")} peta dari RPS</button>
        ${tanpaCpl.length ? `<button class="tbl tbl-garis" onclick="CplHistoris.pakaiCplRps()">Isi CPL ${tanpaCpl.length} MK dari RPS</button>` : ""}
        ${usang().length ? `<button class="tbl tbl-garis" onclick="CplHistoris.hitungUlang()">Hitung ulang nilai ${usang().length} MK</button>` : ""}
        <span class="a2-jml">${jml("disahkan")} dari ${mk.length} MK disahkan</span></div>
      <div class="lap-scroll"><table class="auth-tabel a2-tabel"><thead><tr><th>Smt</th><th>Mata kuliah</th><th>Komponen → CPMK → CPL</th><th>Status</th><th></th></tr></thead><tbody>${baris}</tbody></table></div>`);
  };

  /* CPL yang disebut RPS untuk MK yang belum punya pemetaan CPL di kurikulum (mis. seluruh kurikulum AIR). */
  H.cplUsulan = (cc, rps) => {
    const o = rps || H.rpsBerkasUntuk(cc)[0]; if (!o) return [];
    const kode = [...new Set(o.cpmk.flatMap(c => c.cplIds))].filter(k => o.prodi === H.ctx.prog.code || H.cplBersama(k));
    return kode.map(k => H.ctx.cpl.find(c => c.code === k && c.curriculum_id === cc.curriculum_id) || H.ctx.cpl.find(c => c.code === k && !c.curriculum_id)).filter(Boolean);
  };
  H.pakaiCplRps = async () => {
    const d = H.ctx.ccs.filter(c => !c.cpl.length && H.cplUsulan(c).length);
    if (!confirm(`Tambahkan pemetaan CPL dari RPS ke ${d.length} MK di Kurikulum OBE? Pemetaan yang sudah ada tidak diubah.`)) return;
    try {
      await H.data(_sb.from("cpl_course_map").insert(d.flatMap(cc => H.cplUsulan(cc).map(c => ({ curriculum_course_id: cc.id, cpl_id: c.id })))).select("id"));
      toast(`CPL ${d.length} MK diisi dari RPS ✓`); await H.muat(H.prodi); H.render();
    } catch (e) { toast("Gagal: " + e.message); }
  };

  /* Simpan peta (rancangan dibaca ulang dulu agar suntingan Kaprodi yang lain tidak tertimpa),
     lalu hitung ulang portofolio historis MK itu. Mengembalikan {n, tertunda}. */
  H.simpanPeta = async (cc, peta) => {
    const segar = await H.data(_sb.from("curriculum_courses").select("rancangan").eq("id", cc.id).single());
    const rancangan = Object.assign({}, segar.rancangan || {}, { petaAsesmen: Object.assign({}, peta, { diperbarui: new Date().toISOString(), oleh: _profile.nama || "" }) });
    const hasil = await H.data(_sb.from("curriculum_courses").update({ rancangan }).eq("id", cc.id).select("id"));
    if (!hasil.length) throw new Error("Akun ini tidak berhak mengubah " + H.namaMk(cc));
    cc.rancangan = rancangan;
    return H.terapkanPeta(cc);
  };
  /* RLS hanya mengizinkan pemilik atau Admin mengubah portofolio. Yang tidak bisa diubah dihitung sebagai "tertunda". */
  H.terapkanPeta = async cc => {
    const hasil = { n: 0, tertunda: 0 };
    for (const p of H.ctx.pf.filter(x => x.historis.ccId === cc.id && !x.historis.lengkap)) {
      const lama = (await H.data(_sb.from("portfolios").select("data").eq("id", p.id).single())).data, id = lama.identitas;
      const data = H.susunPortofolio({ cc, prog: H.ctx.prog, peta: cc.rancangan.petaAsesmen, mhs: H.nilaiDariPortofolio(lama), tahun: id.tahun, semester: id.semester,
        kelas: id.kelas, dosen: id.dosen, bkd: p.historis.bkd, kunci: p.historis.kunci, berkas: p.historis.berkas, bobot: p.historis.bobotBerkas, bobotDari: p.historis.bobotDari, huruf: p.historis.huruf, ambang: lama.evaluasi.batasCapaian });
      const r = await H.data(_sb.from("portfolios").update({ data }).eq("id", p.id).select("id"));
      if (r.length) { hasil.n++; p.historis = data.historis; } else hasil.tertunda++;
    }
    return hasil;
  };
  const kabarHitung = H.kabarHitung = r => (r.n ? `, ${r.n} kelas dihitung ulang` : "") + (r.tertunda ? `, ${r.tertunda} kelas menunggu dihitung ulang oleh Admin STEM` : "");
  /* Kelas yang nilainya masih memakai versi peta lama. */
  const usang = () => H.ctx.ccs.filter(c => H.statusPeta(c) !== "belum" && H.ctx.pf.some(p => p.historis.ccId === c.id && !p.historis.lengkap && p.historis.versiPeta !== (c.rancangan.petaAsesmen.diperbarui || "")));
  H.hitungUlang = async () => {
    const t = { n: 0, tertunda: 0 };
    try { for (const cc of usang()) { const r = await H.terapkanPeta(cc); t.n += r.n; t.tertunda += r.tertunda; } toast("Selesai" + kabarHitung(t)); } catch (e) { toast("Gagal: " + e.message); }
    H.render();
  };
  const massal = async (daftar, buat, kata) => {
    let ok = 0; const gagal = [];
    for (const cc of daftar) { try { const p = buat(cc); if (p) { await H.simpanPeta(cc, p); ok++; } } catch (e) { gagal.push(e.message); } }
    toast(`${ok} peta ${kata}${gagal.length ? `, ${gagal.length} gagal: ${gagal[0]}` : ""}`); H.render();
  };
  H.muatPetaRps = async input => {
    const f = input.files[0]; input.value = ""; if (!f) return;
    try { H.pasangPetaRps(JSON.parse(await f.text())); toast(`${H.rpsBerkas.length} peta RPS dimuat ✓`); H.render(); } catch (e) { toast("Berkas peta RPS tidak terbaca: " + e.message); }
  };
  H.pasangPetaRps = j => { if (!j || !Array.isArray(j.peta) || !j.peta.every(o => Array.isArray(o.cpmk))) throw new Error("isinya bukan peta RPS"); H.rpsBerkas = j.peta; };
  H.isiOtomatis = () => massal(perluIsi(), petaBaru, "diisi");
  H.sahkanRps = () => {
    const d = H.mkKur().filter(c => H.statusPeta(c) === "rps");
    if (confirm(`Sahkan ${d.length} peta yang berasal dari RPS?`)) return massal(d, c => Object.assign({}, c.rancangan.petaAsesmen, { status: "disahkan" }), "disahkan");
  };

  /* ---------- Penyunting ---------- */
  H.suntingPeta = ccId => {
    const cc = H.ctx.ccs.find(c => c.id === ccId);
    sunting = { cc, peta: JSON.parse(JSON.stringify(H.petaUntuk(cc))) };
    a3Modal("<div></div>"); gambar();
  };
  const gambar = () => {
    const { cc, peta: p } = sunting, el = document.getElementById("a3ModalIsi"); if (!el) return;
    const total = H.KOMP.reduce((t, x) => t + (p.bobot[x.k] || 0), 0), belum = H.cplBelumTerukur(cc, p);
    el.innerHTML = `<h3 class="a3-judul">${esc(H.kodeMk(cc))} ${esc(H.namaMk(cc))}</h3>
      ${p.dari ? `<p class="pg-sub">Diambil dari RPS: ${esc(p.dari)}</p>` : ""}${(p.catatan || []).map(c => `<div class="auth-info" style="display:block">${esc(c)}</div>`).join("")}
      <div class="hs-gulir"><table class="tbl-data lap-tabel hs-edit"><thead><tr><th>CPMK</th>${H.KOMP.map(x => `<th>${x.nama}</th>`).join("")}<th>CPL yang didukung</th><th></th></tr></thead><tbody>
        <tr><td><b>Bobot ke nilai akhir (%)</b></td>${H.KOMP.map(x => `<td><input aria-label="Bobot ${x.nama}" inputmode="decimal" value="${f(p.bobot[x.k] || 0)}" onchange="CplHistoris.ubahPeta('bobot','${x.k}',this.value)"></td>`).join("")}<td colspan="2">Jumlah ${f(total)}%</td></tr>
        ${p.cpmk.map((c, i) => `<tr><td><b>${esc(c.id)}</b><div class="sel-sub">${esc(c.deskripsi)}</div></td>
          ${H.KOMP.map(x => `<td><input aria-label="Andil ${x.nama} ke ${esc(c.id)}" inputmode="decimal" value="${f(c.andil[x.k])}" onchange="CplHistoris.ubahPeta(${i},'${x.k}',this.value)"></td>`).join("")}
          <td>${cc.cpl.map((q, j) => `<label class="rc-cek kecil ${c.cplIds.includes(q.code) ? "on" : ""}" title="${esc(q.description || "")}"><input type="checkbox" ${c.cplIds.includes(q.code) ? "checked" : ""} onchange="CplHistoris.centangCpl(${i},${j},this.checked)">${esc(q.code)}</label>`).join("")}</td>
          <td>${p.cpmk.length > 1 ? `<button class="tbl-hapus" title="Hapus CPMK" onclick="CplHistoris.hapusCpmk(${i})">✕</button>` : ""}</td></tr>`).join("")}</tbody></table></div>
      <p class="lap-ket">Angka di baris CPMK adalah persen nilai komponen yang mengukur CPMK itu. Tiap kolom otomatis dijadikan 100% saat disimpan.</p>
      ${belum.length ? `<div class="auth-galat" style="display:block">CPL belum terukur di MK ini: ${esc(belum.join(", "))}</div>` : ""}
      <div class="b2-aksi"><button class="tbl tbl-garis" onclick="CplHistoris.tambahCpmk()">+ CPMK</button>
        <button class="tbl tbl-utama" id="hsSah" onclick="CplHistoris.sahkanPeta()">Sahkan dan hitung ulang</button></div>`;
  };
  H.ubahPeta = (baris, k, v) => {
    const n = Math.max(0, H.angkaAtauNull(v) || 0);
    if (baris === "bobot") sunting.peta.bobot[k] = n; else sunting.peta.cpmk[baris].andil[k] = n;
    gambar();
  };
  H.centangCpl = (i, j, on) => {
    const c = sunting.peta.cpmk[i], kode = sunting.cc.cpl[j].code;
    c.cplIds = on ? [...new Set(c.cplIds.concat(kode))] : c.cplIds.filter(x => x !== kode); gambar();
  };
  H.tambahCpmk = () => {
    const p = sunting.peta; let n = p.cpmk.length + 1; while (p.cpmk.some(c => c.id === "CPMK " + n)) n++;
    p.cpmk.push({ id: "CPMK " + n, deskripsi: "", cplIds: [], andil: { tugas: 0, uts: 0, uas: 0 } }); gambar();
  };
  H.hapusCpmk = i => { sunting.peta.cpmk.splice(i, 1); gambar(); };
  H.sahkanPeta = async () => {
    const { cc, peta } = sunting, total = H.KOMP.reduce((t, x) => t + (peta.bobot[x.k] || 0), 0);
    if (Math.abs(total - 100) > 0.1) { toast("Jumlah bobot Tugas, UTS, dan UAS harus 100%"); return; }
    if (peta.cpmk.some(c => !c.cplIds.length)) { toast("Setiap CPMK perlu minimal satu CPL"); return; }
    document.getElementById("hsSah").disabled = true;
    try {
      H.normalkanAndil(peta.cpmk); peta.status = "disahkan"; peta.catatan = [];
      const r = await H.simpanPeta(cc, peta);
      a3Tutup(); toast(`Peta disahkan${kabarHitung(r)} ✓`); H.render();
    } catch (e) { toast("Gagal: " + e.message); const b = document.getElementById("hsSah"); if (b) b.disabled = false; }
  };
})(window.CplHistoris);
