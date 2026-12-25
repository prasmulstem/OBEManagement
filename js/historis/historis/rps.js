/* CPL HISTORIS — baca berkas RPS (PDF, Word, atau JSON aplikasi ini) menjadi peta CPMK → CPL.
   Berkas dibaca di browser dan tidak dikirim ke mana pun; yang disimpan hanya petanya. */
(function (H) {
  "use strict";
  const rapat = t => String(t || "").replace(/\s+/g, " ").trim();
  const unik = a => [...new Set(a)];

  /* ---------- Isi berkas → { teks, tabel } ; tabel = [[[sel]]] ---------- */
  let pdfjs = null;
  const muatPdf = async () => {
    if (!pdfjs) {
      const dasar = new URL("js/pdf/", document.baseURI);
      pdfjs = await import(new URL("pdf.min.js", dasar).href);
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.js", dasar).href;
    }
    return pdfjs;
  };
  const kali = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

  /* Garis tabel di halaman: tepi kotak dan garis yang benar-benar digambar (bukan jalur potong). */
  const garisHalaman = async (page, O) => {
    const ops = await page.getOperatorList(), tegak = [], datar = [], tumpuk = [];
    let m = [1, 0, 0, 1, 0, 0], tunda = [];
    const titik = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    const ruas = (a, b) => { if (Math.abs(a[0] - b[0]) < 1.5) tunda.push(["v", (a[0] + b[0]) / 2, Math.min(a[1], b[1]), Math.max(a[1], b[1])]); else if (Math.abs(a[1] - b[1]) < 1.5) tunda.push(["h", (a[1] + b[1]) / 2, Math.min(a[0], b[0]), Math.max(a[0], b[0])]); };
    const kotak = (x, y, w, h) => {
      const [x0, y0] = titik(x, y), [x1, y1] = titik(x + w, y + h);
      if (Math.abs(x1 - x0) < 3) ruas([(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]);
      else if (Math.abs(y1 - y0) < 3) ruas([x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]);
      else { ruas([x0, y0], [x1, y0]); ruas([x0, y1], [x1, y1]); ruas([x0, y0], [x0, y1]); ruas([x1, y0], [x1, y1]); }
    };
    ops.fnArray.forEach((fn, i) => {
      const a = ops.argsArray[i];
      if (fn === O.save) tumpuk.push(m); else if (fn === O.restore) m = tumpuk.pop() || m;
      else if (fn === O.transform) m = kali(m, a);
      else if (fn === O.paintFormXObjectBegin) { tumpuk.push(m); if (a && a[0]) m = kali(m, a[0]); }
      else if (fn === O.paintFormXObjectEnd) m = tumpuk.pop() || m;
      else if (fn === O.constructPath) {
        let j = 0, awal = null, kini = null; const c = a[1];
        a[0].forEach(op => {
          if (op === O.rectangle) { kotak(c[j], c[j + 1], c[j + 2], c[j + 3]); j += 4; }
          else if (op === O.moveTo) { awal = kini = titik(c[j], c[j + 1]); j += 2; }
          else if (op === O.lineTo) { const t = titik(c[j], c[j + 1]); if (kini) ruas(kini, t); kini = t; j += 2; }
          else if (op === O.curveTo) { kini = titik(c[j + 4], c[j + 5]); j += 6; } else if (op === O.curveTo2 || op === O.curveTo3) { kini = titik(c[j + 2], c[j + 3]); j += 4; }
          else if (op === O.closePath) { if (kini && awal) ruas(kini, awal); kini = awal; }
        });
      }
      else if (fn === O.endPath) tunda = [];
      else if ([O.stroke, O.closeStroke, O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.closeFillStroke, O.closeEOFillStroke].includes(fn)) { tunda.forEach(([j, p, a0, a1]) => (j === "v" ? tegak : datar).push([p, a0, a1])); tunda = []; }
    });
    return { tegak, datar };
  };
  /* Satukan garis yang berimpit atau bersambung (jarak ≤ 3 titik). */
  const satukan = garis => {
    const g = garis.sort((a, b) => a[0] - b[0]), kel = [];
    g.forEach(x => { const k = kel[kel.length - 1]; if (k && x[0] - k.akhir <= 3) { k.isi.push(x); k.akhir = x[0]; } else kel.push({ akhir: x[0], isi: [x] }); });
    return kel.flatMap(k => {
      const p = k.isi.reduce((t, x) => t + x[0], 0) / k.isi.length, out = [];
      k.isi.sort((a, b) => a[1] - b[1]).forEach(x => { const u = out[out.length - 1]; if (u && x[1] - u[2] <= 3) u[2] = Math.max(u[2], x[2]); else out.push([p, x[1], x[2]]); });
      return out.filter(x => x[2] - x[1] > 3);
    });
  };
  const selHalaman = ({ tegak, datar }) => {
    const V = satukan(tegak), D = satukan(datar), T = 3, titik = new Map();   // kunci "ix,iy" → garis tegak & datar yang bertemu
    const X = unik(V.map(v => v[0])), Y = unik(D.map(d => d[0])).sort((a, b) => b - a);
    X.sort((a, b) => a - b);
    V.forEach((v, iv) => D.forEach((d, id) => { if (d[0] >= v[1] - T && d[0] <= v[2] + T && v[0] >= d[1] - T && v[0] <= d[2] + T) titik.set(X.indexOf(v[0]) + "," + Y.indexOf(d[0]), [iv, id]); }));
    const sel = [];
    titik.forEach(([iv, id], k) => {
      const [ix, iy] = k.split(",").map(Number);
      const bawah = [], kanan = [];
      for (let j = iy + 1; j < Y.length; j++) { const t = titik.get(ix + "," + j); if (t && t[0] === iv) bawah.push([j, t]); }
      for (let i = ix + 1; i < X.length; i++) { const t = titik.get(i + "," + iy); if (t && t[1] === id) kanan.push([i, t]); }
      for (const [j, b] of bawah) for (const [i, r] of kanan) { const s = titik.get(i + "," + j); if (s && s[0] === r[0] && s[1] === b[1]) { sel.push({ ix, iy, jx: i, jy: j, x0: X[ix], x1: X[i], y1: Y[iy], y0: Y[j] }); return; } }
    });
    return sel;
  };
  const susunTeks = item => {
    const baris = [];
    item.sort((a, b) => b.y - a.y || a.x - b.x).forEach(t => { const b = baris[baris.length - 1]; if (b && Math.abs(b.y - t.y) <= Math.max(2, t.h * 0.35)) b.isi.push(t); else baris.push({ y: t.y, isi: [t] }); });
    return baris.map(b => b.isi.sort((p, q) => p.x - q.x).reduce((s, t, i, a) => s + (i && t.x - (a[i - 1].x + a[i - 1].w) > t.h * 0.12 ? " " : "") + t.s, "")).join("\n");
  };
  const tabelHalaman = (sel, item) => {
    const induk = sel.map((_, i) => i), cari = i => induk[i] === i ? i : (induk[i] = cari(induk[i])), sudut = new Map();
    sel.forEach((s, i) => [[s.ix, s.iy], [s.jx, s.iy], [s.ix, s.jy], [s.jx, s.jy]].forEach(t => { const k = t.join(); if (sudut.has(k)) induk[cari(i)] = cari(sudut.get(k)); else sudut.set(k, i); }));
    const kel = new Map(); sel.forEach((s, i) => { const a = cari(i); if (!kel.has(a)) kel.set(a, []); kel.get(a).push(s); });
    return [...kel.values()].filter(k => k.length > 1).sort((a, b) => Math.min(...a.map(s => s.iy)) - Math.min(...b.map(s => s.iy))).map(k => {
      const kol = unik(k.map(s => s.ix)).sort((a, b) => a - b);
      return unik(k.map(s => s.iy)).sort((a, b) => a - b).map(iy => kol.map(ix => { const s = k.find(q => q.ix === ix && q.iy === iy); return s ? rapat(susunTeks(item.filter(t => { const x = t.x + t.w / 2, y = t.y + t.h * 0.3; return x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1; }))) : ""; }));
    });
  };
  const isiPdf = async data => {
    const P = await muatPdf(), tugas = P.getDocument({ data, isEvalSupported: false }), doc = await tugas.promise, teks = [], tabel = [];
    try {
      for (let i = 1; i <= Math.min(doc.numPages, 22); i++) {
        const page = await doc.getPage(i), item = (await page.getTextContent()).items.filter(t => t.str && t.str.trim()).map(t => ({ s: t.str, x: t.transform[4], y: t.transform[5], w: t.width, h: Math.hypot(t.transform[2], t.transform[3]) || t.height || 10 }));
        teks.push(susunTeks(item.slice())); tabel.push(...tabelHalaman(selHalaman(await garisHalaman(page, P.OPS)), item)); page.cleanup();
      }
    } finally { tugas.destroy(); }
    return { teks: teks.join("\n"), tabel };
  };
  const isiWord = data => {
    const zip = XLSX.CFB.read(new Uint8Array(data), { type: "array" }), f = XLSX.CFB.find(zip, "/word/document.xml") || XLSX.CFB.find(zip, "word/document.xml");
    if (!f) throw new Error("bukan berkas Word (.docx)");
    const x = new DOMParser().parseFromString(new TextDecoder().decode(new Uint8Array(f.content)), "application/xml"), teks = [], tabel = [];
    const anak = (n, nama) => [...n.children].flatMap(c => c.localName === nama ? [c] : c.localName === "sdt" || c.localName === "sdtContent" ? anak(c, nama) : []);
    const isi = n => [...n.getElementsByTagName("*")].map(e => e.localName === "t" ? e.textContent : e.localName === "tab" || e.localName === "br" ? " " : e.localName === "p" ? "\n" : "").join("");
    const jelajah = n => [...n.children].forEach(c => {
      if (c.localName === "p") teks.push(rapat(isi(c)));
      else if (c.localName === "tbl") {
        const t = anak(c, "tr").map(r => anak(r, "tc").flatMap(s => {
          const pr = [...s.children].find(e => e.localName === "tcPr"), ambil = k => pr && [...pr.children].find(e => e.localName === k), nilai = e => e && [...e.attributes].filter(a => a.localName === "val").map(a => a.value)[0];
          const gab = ambil("vMerge"), lebar = Number(nilai(ambil("gridSpan"))) || 1;
          return [gab && nilai(gab) !== "restart" ? "" : rapat(isi(s)), ...Array(lebar - 1).fill("")];
        }));
        tabel.push(t); t.forEach(r => teks.push(r.filter(Boolean).join(" ")));
        [...c.getElementsByTagName("*")].filter(e => e.localName === "tbl").forEach(e => tabel.push(anak(e, "tr").map(r => anak(r, "tc").map(s => rapat(isi(s))))));
      } else if (/^(sdt|sdtContent|body)$/.test(c.localName)) jelajah(c);
    });
    jelajah(x.documentElement);
    return { teks: teks.join("\n"), tabel };
  };

  /* ---------- Isi → peta ---------- */
  const KODE_CPL = (t, longgar) => unik([...t.matchAll(longgar ? /\b(KU|Ku|KK|Kk|S|P)[\s\-–._]?(\d{1,2})\b/g : /(?:CPL|CP|PLO)[\s\-–._]*(KU|Ku|KK|Kk|S|P)[\s\-–._]*(\d{1,2})/g)].map(m => m[1].toUpperCase() + Number(m[2])));
  const cpl = t => { const a = KODE_CPL(t); return a.length ? a : KODE_CPL(t, true); };
  const HANYA_CPL = /^(?:(?:CPL|CP|PLO)?[\s\-–._]*(?:KU|Ku|KK|Kk|S|P)[\s\-–._]*\d{1,2}\s*(?:\([a-z,\s]+\)|[a-z]\b)?[\s,;&/.]*(?:dan|and)?\s*)+$/;
  const SUB = "(?:Sub[\\s\\-]*CPMK|SCPMK|L-?CPMK)[\\s\\-.]*";
  const angkaDaftar = s => [...s.replace(/(\d+)\s*[-–]\s*(\d+)/g, (x, a, b) => b - a > 0 && b - a < 12 ? Array.from({ length: b - a + 1 }, (_, i) => +a + i).join() : x).matchAll(/\d+/g)].map(m => String(Number(m[0])));
  const persen = (t, pola) => { const m = t.match(new RegExp(pola + "[^%]{0,45}?(\\d{1,2}(?:[.,]\\d)?)\\s*%", "i")); return m ? Number(m[1].replace(",", ".")) : null; };

  const nomor = t => t.replace(/^\.+|\.+$/g, "").replace(/^0+(?=[1-9]\d*$)/, "");
  /* Daftar "CPMK 1 …" dan "Sub-CPMK 1 …" yang ditulis sebagai kalimat, bukan tabel. */
  const bacaKalimat = depan => {
    const cp = {}, sub = {}; let kini = null;
    depan.split("\n").forEach(l => {
      const m = l.match(/^\s*(Sub[\s\-]*)?CPMK[\s\-.]*(\d+(?:\.\d+)*)[\s:.)\-–]+([A-Za-z(].{11,})$/i);
      if (m) { const [d, k] = m[1] ? [sub, nomor(m[2])] : [cp, "CPMK " + nomor(m[2])]; if (d[k]) kini = null; else { d[k] = m[3].trim(); kini = [d, k]; } }
      else if (!l.trim() || /CPMK|CPL|PENJAMINAN|RENCANA PEM|Revisi|Halaman/i.test(l)) kini = null; else if (kini) kini[0][kini[1]] += " " + l.trim();
    });
    return { cp, sub };
  };
  const bacaCpmk = (tabel, kalimat) => {
    const cp = {}, sub = {}; let kini = null, milik = [], aktif = false, ambigu = false;
    const adaKode = r => r.some(c => new RegExp("^" + SUB, "i").test(c) || /^CPMK/.test(c)), polaSub = new RegExp("^" + SUB + "([\\d.]+)$", "i");
    tabel.forEach(T => {
      const kepala = T.slice(0, 4).flat().join(" ");
      if (T.slice(0, 4).flat().some(c => /^\(?\W*(Week|Topic|Minggu|General Topic)/.test(c) || (c.length < 60 && /Week|Topic|Minggu/.test(c)))) { aktif = false; return; }
      const korelasi = T.slice(0, 4).some(r => r.includes("CPL") && r.includes("CPMK") && r.some(c => /^Sub[\s\-]*CPMK$/i.test(c)));
      if (korelasi || (/CPMK/.test(kepala) && /Statement|Supported|Pernyataan/i.test(kepala))) aktif = true; else if (!(aktif && T.some(adaKode))) return;
      T.forEach(r => {
        if (/Statement|Supported/i.test(r.join(" ")) || r.includes("CPL")) return;
        const punyaCpmk = r.some(c => /^C[PM]{2}K(?![a-z])/.test(c));
        r.forEach((c, n) => {
          if (!c) return;
          if (c.length < 90 && HANYA_CPL.test(c)) { milik = cpl(c); if (!punyaCpmk && kini && r.some(x => polaSub.test(x))) kini.forEach(id => { cp[id].cpl = unik(cp[id].cpl.concat(milik)); }); return; }
          const berkode = c.match(/^CPMK\.\s?[A-Z]{3,5}\s?[A-Z]?\d\w*\s?\.\s?(\d+)$/), polos = c === "CPMK" && !T.flat().some(x => /^CPMK[\s.\-]*\d/.test(x));
          if (berkode || polos || /^(?:C(?:PM|MP)K[\s.\-]*[\d.]+[\s,]*)+$/.test(c)) {
            kini = berkode ? ["CPMK " + nomor(berkode[1])] : polos ? ["CPMK 1"] : [...c.matchAll(/C(?:PM|MP)K[\s.\-]*([\d.]+)/g)].map(m => "CPMK " + m[1].replace(/^\.+|\.+$/g, "")); if (kini.length > 1) ambigu = true;
            kini.forEach(id => { const e = cp[id] = cp[id] || { desk: "", cpl: [] }; e.desk = e.desk || kalimat.cp[id] || (korelasi ? "" : r.slice(n + 1).find(v => v.length > 12 && !new RegExp("^" + SUB, "i").test(v))) || ""; e.cpl = unik(e.cpl.concat(milik)); });
            return;
          }
          const m = c.match(polaSub);
          if (m && kini) { const k = m[1].replace(/^\.+|\.+$/g, ""); sub[k] = unik((sub[k] || []).concat(kini)); }
        });
      });
    });
    if (!Object.keys(cp).length) Object.entries(kalimat.cp).forEach(([k, v]) => { cp[k] = { desk: v, cpl: [] }; });
    return { cp, sub, ambigu };
  };
  /* Templat lama: tujuan belajar bernomor, tanpa tabel CPMK. */
  const bacaTujuan = depan => {
    const akhir = "([\\s\\S]*?)(?:RELATION WITH|contributes? to|SUBJECT MATTER|COURSE DELIVERY|INTENDED LEARNING|METODE PEMBELAJARAN|REFERENSI|$)", lo = {}; let kini = 0;
    const awal = ["(?:LEARNING OBJECTIVES?|LEARNING OUTCOMES?|students?[^.\\n]{0,40}(?:able|expected) to[^\\n]*:)", "(?:CAPAIAN PEMBELAJARAN MATA KULIAH|mahasiswa[^.\\n]{0,40}mampu[^\\n]*:)", "(?:will be able to|able to)[^\\n]*:?"];
    const m = awal.map(p => depan.match(new RegExp(p + akhir, "i"))).find(x => x && /^\s*(?:1|a)[.)][^\n%]*$/m.test(x[1]));
    if (m) m[1].split("\n").forEach(l => {
      const q = l.match(/^\s*(\d{1,2}|[a-z])[.)]\s*(.+)/), n = q && (/\d/.test(q[1]) ? Number(q[1]) : q[1].charCodeAt(0) - 96);
      if (q && n === Object.keys(lo).length + 1) lo[kini = n] = q[2].trim();
      else if (kini && l.trim() && !/PENJAMINAN|RENCANA PEM|Revisi|Halaman/.test(l)) lo[kini] += " " + l.trim();
    });
    if (Object.values(lo).some(v => /\(\s*\d+\s*%/.test(v))) return {};   // daftar bobot nilai, bukan CPMK
    if (!kini) { const satu = depan.match(/LEARNING OBJECTIVES?\s*\n([\s\S]{20,400}?)\nRELATION WITH/i); if (satu && !/^\s*\W?\s*\d[.)]/m.test(satu[1])) lo[1] = rapat(satu[1]); }
    return lo;
  };
  const bacaMinggu = (tabel, kalimat) => {
    const W = [], awal = t => H.normNama(t).slice(0, 45), sub = Object.entries(kalimat.sub).map(([k, v]) => [k, awal(v)]).filter(x => x[1].length > 25); let kol = null;
    tabel.forEach(T => T.forEach(r => {
      const j = r.join(" ");
      r.forEach((c, n) => { if (/^(LOs?|L\.?O\.?|Learning|Learning Outcomes?|CLO|(Sub-?\s?)?CPMK( Code)?|Objectives?)$/i.test(c) && r.some(v => /^(Week|Topic|General)/.test(v))) kol = n; });
      const w = r.slice(0, 2).filter(v => v && v.length < 45).map(v => v.match(/^\(?\s*(\d{1,2})(?:\s*[-–,&]\s*(\d{1,2}))?\s*\)?/)).find(Boolean);
      if (j.length < 140 && !/CPMK/.test(j)) {
        if (/\b(MID[- ]?(TERM|SEM\w*|TEST|EXAM\w*)?( EXAM\w*)?|UTS)\b/i.test(j)) { W.push({ uji: "uts" }); return; }
        if (/FINAL (EXAM|TERM|TEST|SEM)|\bUAS\b/i.test(j)) { W.push({ uji: "uas" }); return; }
      }
      if (!w) return;
      const rujuk = r.filter(v => /CPMK/.test(v) && v.length < 110), pl = r.find(v => v && v.length < 40 && /^(?:(?:CP-?)?(?:KU|KK|S|P)[\s\-]?\d{1,2}[\s,;&]*)+$/.test(v));
      let dari = "sub", acu;
      if (rujuk.length) { let z = rujuk.join(" "); dari = new RegExp(SUB, "i").test(z) ? "sub" : "cpmk"; z = z.replace(new RegExp(SUB + "|CPMK", "gi"), ""); const t = z.match(/\d+(?:\.\d+)+/g); acu = t || angkaDaftar(z); }
      else if (pl) { acu = KODE_CPL(pl, true); dari = "cpl"; }
      else if (kol !== null && kol < r.length && /^([\d\s,.&\-–]+|(LO\s*\d+[\s,]*)+|all)$/i.test(r[kol])) { acu = angkaDaftar(r[kol]); dari = "lo"; }
      else { const c = r.map(v => sub.find(x => x[1] === awal(v))).find(Boolean); if (!c) return; acu = [c[0]]; }
      const b = r.slice(-2).join(" ").match(/(\d{1,2}(?:[.,]\d+)?)\s*%/);
      W.push({ minggu: Number(w[1]), acu, dari, bobot: b ? Number(b[1].replace(",", ".")) : 0, uts: r.some(v => /\bUTS\b/.test(v)), uas: r.some(v => /\bUAS\b/.test(v)) });
    }));
    return W;
  };

  /* Istilah lain untuk hal yang sama: CLO = CPMK, Sub-CLO = Sub-CPMK. */
  const samakan = t => t.replace(/[\u2010\u2011]/g, "-").replace(/\bSub[\s\-]*CLO\b/gi, "Sub-CPMK").replace(/\bCLO\b/g, "CPMK").replace(/\bSupported LO\b/g, "Supported CPL");
  /* Tabel berkepala "CPMK" yang barisnya hanya bernomor ("1. Persamaan garis …"). */
  const bacaBernomor = tabel => {
    const cp = {}, sub = {}; let kini = null, milik = [], aktif = false;
    tabel.forEach(T => {
      const kepala = T.slice(0, 3).flat();
      if (kepala.some(c => /^(Week|Minggu|Topic|Pertemuan)/i.test(c))) { aktif = false; return; }
      if (kepala.some(c => /^CPMK( Statement)?$/i.test(c)) && kepala.some(c => /SUB-?\s?CPMK|INDIKATOR|INDICATOR/i.test(c))) aktif = true; else if (!aktif) return;
      T.forEach(r => r.forEach(c => {
        if (c.length < 90 && HANYA_CPL.test(c)) { milik = cpl(c); if (kini) cp[kini].cpl = unik(cp[kini].cpl.concat(milik)); return; }
        const a = c.match(/^(\d{1,2})[.)]\s*([A-Za-z].{5,})/), b = c.match(/^(\d{1,2})\.(\d{1,2})\.?\s+[A-Za-z]/);
        if (a && !/\d\s*%/.test(c) && Number(a[1]) === Object.keys(cp).length + 1) { kini = "CPMK " + a[1]; cp[kini] = { desk: a[2], cpl: milik.slice() }; milik = []; }
        else if (b && cp["CPMK " + b[1]]) sub[b[1] + "." + b[2]] = ["CPMK " + b[1]];
      }));
    });
    return { cp, sub, ambigu: false };
  };

  H.uraiRps = ({ teks, tabel }, berkas) => {
    teks = samakan(teks); tabel = tabel.map(T => T.map(r => r.map(samakan)));
    const batas = teks.search(/LECTUR\w* OUTLINE|SUPPORTING MEDIA/), depan = batas > 0 ? teks.slice(0, batas) : teks.slice(0, 7000);
    const nm = berkas.replace(/(\.(pdf|docx?))+(\s*\(\d+\))?(\.pdf)?$/i, ""), POLA = /(?:STEM|MBS|FBT|REE|CSE|ESE|PDE|UNI|MJN|AIR|DBT|PDI)[A-Z]{0,2}\s?\d[A-Z0-9]{2,4}(?![a-z]{2})/g;
    const kode = ((nm.match(POLA) || [])[0] || (teks.slice(0, 1500).match(POLA) || [])[0] || "").replace(/\s/g, "").replace(/^STEM202\d$/, "");
    const jd = teks.match(/(?:LECTURING UNIT FOR|LECTURE UNIT FOR|SEMESTER LEARNING PLAN)\s*\n\s*(.+?)\n/i);
    let nama = rapat(jd ? jd[1] : "").replace(/^\s*[A-Z]{3,5}\s?\w{4,6}\s*[-–—:]+\s*/, "");
    if (!nama || nama.length > 70 || /Semester|PENJAMINAN|^\d/i.test(nama)) nama = rapat((kode && nm.toUpperCase().includes(kode) ? nm.slice(nm.toUpperCase().indexOf(kode) + kode.length) : nm).replace(/\(?RPS\)?|\[RPS\]|_STEM_?|20\d{2,4}([12]|SP)?|final|signed|\(\d\)/gi, " ").replace(/[_–—-]+/g, " "));
    const per = (nm.match(/20(2\d)\s?([12])(?!\d)/) || []), semuaCpl = cpl(depan).slice(0, 12), kalimat = bacaKalimat(depan), hasil = bacaCpmk(tabel, kalimat), { cp: baru, sub, ambigu } = Object.keys(hasil.cp).length ? hasil : bacaBernomor(tabel), lo = bacaTujuan(depan), W = bacaMinggu(tabel, kalimat);
    const iUts = W.findIndex(w => w.uji === "uts"), isi = W.map((w, i) => [i, w]).filter(([, w]) => !w.uji && w.acu.length), hit = {};
    isi.forEach(([, w]) => { hit[w.dari] = (hit[w.dari] || 0) + 1; });
    const dari = Object.keys(hit).sort((a, b) => hit[b] - hit[a])[0] || "";
    let cp = {}, rujuk = () => [];
    if (Object.keys(baru).length) {
      Object.entries(baru).forEach(([k, v]) => { cp[k] = { desk: v.desk, cpl: v.cpl.length ? v.cpl : semuaCpl }; });
      rujuk = w => unik(w.acu.flatMap(n => w.dari === "sub" ? sub[n] || [] : cp["CPMK " + n] ? ["CPMK " + n] : []));
    } else if (Object.keys(lo).length && dari !== "cpl") {
      Object.entries(lo).forEach(([k, v]) => { cp["CPMK " + k] = { desk: v, cpl: semuaCpl.slice() }; });
      rujuk = w => unik(w.acu.map(n => "CPMK " + n).filter(k => cp[k]));
    } else if (dari === "cpl") {
      unik(isi.flatMap(([, w]) => w.acu)).sort().forEach((k, i) => { cp["CPMK " + (i + 1)] = { desk: "", cpl: [k] }; });
      rujuk = w => Object.keys(cp).filter(k => w.acu.includes(cp[k].cpl[0]));
    } else return null;
    let A = {}; Object.keys(cp).forEach(k => { A[k] = { tugas: 0, uts: 0, uas: 0 }; });
    let pakai = 0; const berbobot = isi.every(([, w]) => w.bobot);
    isi.forEach(([i, w]) => {
      const g = rujuk(w); if (!g.length) return; pakai++;
      const q = (berbobot ? w.bobot : 1) / g.length, awal = iUts >= 0 ? i < iUts : w.minggu <= 7, tertulis = w.uts || w.uas;
      g.forEach(k => { A[k].tugas += q; if (tertulis ? w.uts : awal) A[k].uts += q; if (tertulis ? w.uas : !awal) A[k].uas += q; });
    });
    const hidup = Object.keys(A).filter(k => A[k].tugas > 0), n = Object.keys(A).length;
    const tingkat = pakai >= 3 && hidup.length * 2 >= n && !(hidup.length === 1 && n > 1) ? "minggu" : "daftar";
    const kaitan = (Object.keys(baru).length > 0 && !ambigu && unik(Object.values(baru).map(v => v.cpl.join())).length > 1) || dari === "cpl" || (n === 1 && semuaCpl.length > 0);
    if (tingkat === "minggu") A = Object.fromEntries(hidup.map(k => [k, A[k]])); else Object.values(A).forEach(a => { a.tugas = a.uts = a.uas = 1; });
    const cpmk = Object.keys(A).map(k => ({ id: k, deskripsi: cp[k].desk.slice(0, 300), cplIds: cp[k].cpl, andil: A[k] })); H.normalkanAndil(cpmk);
    const e = depan.search(/COURSE EVALUATION|Mid[- ]?(?:Term|Sem)/i), ev = e >= 0 ? depan.slice(e, e + 1500) : depan.slice(-1500);
    const bobot = { tugas: persen(ev, "(?:Teach\\w+ Ass\\w+|Assignments?|Assessments?)"), uts: persen(ev, "(?:Mid[- ]?(?:term|sem\\w*|test|exam)|UTS)"), uas: persen(ev, "(?:Final[- ]?(?:term|sem\\w*|test|exam\\w*|project|presentation)?|UAS)") };
    const o = { kode, nama, prodi: H.ctx.prog.code, periode: per[1] ? "20" + per[1] + per[2] : "", berkas: nm, tingkat, kaitan, cpmk };
    if (Object.values(bobot).every(v => v !== null) && Math.abs(bobot.tugas + bobot.uts + bobot.uas - 100) < 0.6) o.bobot = bobot;
    return o;
  };
  /* Mengembalikan { rps } dari dokumen, atau { json } dari portofolio/RPS aplikasi ini. */
  H.bacaBerkasRps = async f => {
    if (/\.json$/i.test(f.name)) { const d = JSON.parse(await f.text()); if (!d.identitas || !Array.isArray(d.cpmk) || !d.cpmk.length) throw new Error("bukan RPS dari aplikasi ini"); return { json: d }; }
    if (/\.doc$/i.test(f.name)) throw new Error("format .doc lama, simpan ulang sebagai .docx atau PDF");
    const isi = /\.docx$/i.test(f.name) ? isiWord(await f.arrayBuffer()) : await isiPdf(await f.arrayBuffer());
    if (isi.teks.replace(/\s/g, "").length < 200) throw new Error("tidak ada teksnya, kemungkinan hasil pindai (foto)");
    const rps = H.uraiRps(isi, f.name); if (!rps) throw new Error("CPMK tidak ditemukan di berkas ini");
    return { rps };
  };
})(window.CplHistoris);
