# STEM OBE Management System — aplikasi web

Situs statis (HTML + CSS + JS) yang tersambung ke Supabase. Peran ganda
(multi-peran): satu akun bisa punya lebih dari satu peran/prodi.

## Isi folder ini (yang diunggah ke GitHub/hosting)
```
index.html
css/styles.css
js/app.js                logika aplikasi (URL + anon key Supabase tertanam di sini)
js/vendor-sheetjs.js     pustaka Excel (SheetJS)
README.md                berkas ini
```

## Pemasangan
Lihat **`../PANDUAN.md`** untuk langkah lengkap. Ringkas:
1. Jalankan SQL di `../untuk-supabase/` (urut 1 → 2 → 3, lalu 4 bila ada skema lama).
2. Supabase → matikan **Confirm email**.
3. Unggah isi folder ini ke GitHub + hosting statis (Vercel/Netlify/GitHub Pages),
   buka URL-nya. Jangan buka `index.html` via `file://` — pakai server/hosting.

Mengganti koneksi Supabase: ubah `SB_URL_DEFAULT` / `SB_KEY_DEFAULT` di `js/app.js`
(atau minta lewat chat agar saya sesuaikan).

## Peran & fitur
- Peran dibaca dari view `v_my_roles` (tabel `user_roles`). Multi-peran → saat
  masuk muncul layar **Pilih peran**; ada tombol **Ganti peran**.
- Admin STEM & UPM lintas-prodi (tanpa prodi); Kaprodi & Dosen wajib prodi.
- Reset password tanpa email (pertanyaan keamanan dari tabel `security_questions`).
- Jenis asesmen dinamis; fitur konversi nilai & katrolan keaktifan sudah dihapus.
- Layar Admin **"MK berjalan & kewajiban"** memakai tabel `offerings` (pilih mata
  kuliah kurikulum + term + kewajiban RPS/Portofolio). Butuh data `curriculum_courses`
  dan `terms` terisi — lihat PANDUAN bagian CSV.

## Membangun ulang (pengembang)
Skrip ada di `ARSIP/build/`:
```
python3 -I ARSIP/build/build_supabase_app_v2.py "OBE PORTOFOLIO YOMI 6.html" "<keluaran>.html"
python3 -I ARSIP/build/split_web.py "<keluaran>.html" "<folder web>"
```
Jangan menyunting file keluaran langsung — ubah lewat `build_supabase_app_v2.py`
lalu bangun ulang. Diuji dengan `node --check` + smoke test jsdom
(`ARSIP/build/smoke_v2.js`, 21/21 lolos).
