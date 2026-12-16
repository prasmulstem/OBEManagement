# Skema Database STEM OBE Management System (Supabase) — Versi 2 (skema tunggal)

Tanggal: 2026-12-16 · Bahasa: Indonesia · Target: Supabase (PostgreSQL 15+)

**Versi 2 = penyatuan** skema relasional (`db/`) + skema aplikasi (`supabase/schema.sql`) menjadi **satu skema tunggal multi-peran** (tabel `user_roles`). Skema aplikasi lama tidak dipakai lagi; aplikasi akan menyesuaikan nama tabel ke skema ini.

## File & urutan jalan
**Proyek baru (database kosong):**
1. `1_schema.sql` — enum, tabel, seed (6 prodi, 5 pertanyaan keamanan, 8 jenis asesmen), trigger
2. `2_views.sql` — CPL engine + view rekap
3. `3_rls.sql` — helper, RLS semua tabel, RPC (reset password, finalize, close_term)

**Proyek yang SUDAH menjalankan `supabase/schema.sql` lama (atau error `column "program_id" does not exist`):**
Error itu muncul karena DB masih berisi tabel skema lama (mis. `cpl` lama pakai `prodi_code`), jadi `create table if not exists` dilewati dan indeks baru gagal. Pilih salah satu:
- **(A) Reset bersih — paling mudah, TERUJI** (pakai bila belum ada data penting; akun login tetap): jalankan `0_reset.sql` → `1_schema.sql` → `2_views.sql` → `3_rls.sql`, lalu blok "AKUN ADMIN" di bagian bawah `0_reset.sql` (ganti email Anda). ⚠ menghapus semua tabel & data aplikasi.
- **(B) Migrasi simpan data**: `4_migrasi_opsional.sql` (PART A → 1-3 → PART B → PART C). Tabel lama di-rename `_old_*`, data dipindah, hapus manual setelah verifikasi.

> Diuji: menjalankan skema lama lalu `1_schema.sql` mereproduksi error `program_id`; setelah `0_reset.sql`, `1`→`2`→`3` jalan bersih.

Setelah menjalankan: **Authentication → Providers → Email → matikan "Confirm email"**, lalu daftar akun pertama dan jadikan admin:
`insert into user_roles(user_id, role) select id,'admin_stem' from profiles where email='email-anda';`

## Peran & auth (MULTI-PERAN)
- Role disimpan di **`user_roles(user_id, role, program_id)`** — satu user bisa punya banyak peran/prodi.
- **admin_stem** & **upm**: lintas prodi, `program_id` NULL (tidak memilih prodi saat registrasi — dijamin CHECK constraint). Admin = akses penuh; UPM = hanya-baca.
- **kaprodi** & **dosen**: `program_id` wajib terisi. Kaprodi kelola kurikulum/CPL/MK/mapping/BK/mahasiswa prodinya; Dosen kelola kelas yang diampunya.
- View `v_my_roles` memberi aplikasi daftar peran+prodi user yang login.

## Auth tanpa email (reset password via pertanyaan keamanan)
- `security_questions` — 5 pertanyaan umum (dropdown), selaras dengan aplikasi.
- `profiles.security_question_id` + `security_answer_hash` (jawaban di-hash bcrypt).
- RPC: `security_question_for(email)`, `reset_password_with_security_answer(email, answer, new_password)`, `admin_reset_password(target, new_password)`. Tidak mengirim email apa pun.
- Metadata signUp yang dibaca trigger: `full_name`, `role`, `prodi_code`, `security_question_id`, `security_answer`.

## Entitas inti
- **programs** — 6 prodi (BM, PDI, REE, FBT, DBT, AIR) — seeded dengan nama lengkap.
- **profiles / user_roles / security_questions** — pengguna, peran multi, pertanyaan keamanan.
- **curricula** — versi kurikulum per prodi (`era`: 2021_2025 | 2026_plus; `name` = label).
- **cpl** — `program_id` NULL = institusi (S & KU) per era; terisi = prodi (P & KK).
- **courses** — MK **per prodi** (id surrogate; `code` TIDAK unik lintas prodi — temuan CSV; `shared_code` menandai MK bersama STEM*/UNIU*).
- **curriculum_courses** — penempatan MK di kurikulum; **`code` & `sks` otoritatif per prodi, editable Kaprodi**.
- **cpl_course_map** — mapping CPL-MK. **bahan_kajian / cpl_bk** — BK + pemetaan.
- **terms** — registry periode akademik (buka/tutup).
- **offerings** — MK berjalan tiap semester, **ditetapkan Admin** (= kewajiban kumpul RPS/portofolio).
- **classes** — kelas dosen untuk sebuah offering; **rps** 1:1 (snapshot + status).
- **cpmk / cpmk_cpl_weight / sub_cpmk** — mesin CPL. **learning_activities** — aktivitas.
- **assessment_types** — jenis asesmen dinamis (8 seed; bisa ditambah). **assessments / assessment_sub_cpmk_weight / assessment_items**.
- **students / enrollments / scores** — mahasiswa, enrollment, nilai mentah.
- **portfolios** — portofolio dokumen klien (`data` jsonb) + persist/rekap (status, period). **portfolio_archive** — snapshot terkunci saat semester ditutup.

## CPL Measurement Engine (rantai bobot, 0–100)
1. **Asesmen → Sub-CPMK**: tertimbang, `Σ(score_pct × weight) / Σ(weight)`; `score_pct = score/max_score × 100`.
2. **Sub-CPMK → CPMK**: rata-rata tak tertimbang.
3. **CPMK → CPL**: tertimbang (`cpmk_cpl_weight`).

Views: `v_cpl_student`, `v_cpl_class`, `v_cpl_cohort`, `v_cpl_program`, `v_course_cpl_contribution`, `v_term_recap` (rekap kewajiban per semester), `v_offering_status`, `v_class_submission_status`. Semua `security_invoker = true`.

## MK bersama & pemisahan nilai
- `courses` per prodi (kode tak unik lintas prodi); MK bersama ditandai `shared_code`. Tiap prodi punya baris sendiri → kelas, enrollment, nilai **terpisah per prodi**.
- Trigger `trg_enrollment_same_program` menolak enroll mahasiswa ke kelas beda prodi.

## Pendataan per semester (Admin)
- Admin isi `offerings` (MK berjalan + `requires_rps`/`requires_portfolio`) per `term` = daftar kewajiban.
- Snapshot: `rps.content` & `portfolios.data` (jsonb) + `status`/`submitted_at`.
- Tutup semester: `finalize_class_term(class_id)` (per kelas, dosen/admin) atau `close_term(year, semester)` (Admin: arsip semua portofolio periode ke `portfolio_archive`, kunci, set term tutup).
- Rekap: `v_term_recap` & `v_offering_status`.

## Dihapus (sesuai permintaan)
- Tanpa fitur konversi nilai; tanpa katrolan keaktifan. `scores.score` = nilai mentah.
- Auth tanpa kirim email.

## Asumsi (v2 — tandai untuk dikonfirmasi)
1. CPL institusi (S & KU) sekali per era (`program_id` NULL); CPL prodi (P & KK) `program_id` terisi.
2. Era kurikulum dua (`2021_2025`, `2026_plus`); era baru → `ALTER TYPE curriculum_era ADD VALUE`.
3. MK per prodi (kode tak unik); SKS/kode otoritatif di `curriculum_courses`.
4. CPMK/Sub-CPMK/asesmen melekat ke kelas (per dosen), bukan baku per kurikulum.
5. Nilai di tingkat asesmen; `assessment_items` opsional, belum dipakai perhitungan.
6. Baca terbuka antar-pengguna login (SELECT true). `portfolios` dibatasi: pemilik/kaprodi prodi/admin/upm.
7. Penetapan `offerings` & `terms` hanya Admin (bisa diperluas ke Kaprodi).
8. Bobot skala bebas; engine menormalkan dengan Σ(weight).

## Untuk thread lain
- **CSV**: isi programs, curricula, cpl, courses (per prodi), curriculum_courses (SKS/kode di sini), cpl_course_map, bahan_kajian. BM Business Mathematics = 3 SKS.
- **Aplikasi**: pakai nama tabel v2 (lihat bagian "Perubahan nama untuk aplikasi" di bawah). Capaian = view `v_cpl_*`; rekap = `v_term_recap`/`v_offering_status`.

## Perubahan nama untuk aplikasi (dari skema lama → v2)
- `prodi(code,nama)` → `programs(code,name)`
- `profiles.role`/`prodi_code` → **tabel `user_roles`** (baca peran via `v_my_roles`); `profiles.nama` → `full_name`; `security_question` (teks) → `security_question_id` (FK `security_questions`)
- `curriculum_version(label,...)` → `curricula(name, era enum, ...)`
- `assessment_type(nama,urutan,aktif)` → `assessment_types(name,sort_order,is_active)`
- `course(prodi_code,kode,nama)` → `courses(program_id,code,name,shared_code)`; `curriculum_course` → `curriculum_courses`
- `portfolio` → `portfolios` (kolom sama + `program_id`, `class_id`, `term`, `kind`, `status`)
- `term(is_open)` → `terms(label unique, is_open)`
- `course_obligation` → `offerings` (relasional, `curriculum_course_id` + `requires_rps`/`requires_portfolio`)
- RPC `close_term`, `reset_password_with_security_answer`, `security_question_for`, `admin_reset_password` tetap; tambahan `finalize_class_term`. Helper `is_admin_stem()` → `auth_is_admin_stem()`.
