# StyleFit AI

Personal stylist yang menyusun kombinasi dari pakaian yang kamu punya. Rekomendasi memakai mesin aturan sendiri. Guest dapat mencoba tanpa login atau database.

**Status:** Studio 3D, stylist tamu, dan pencarian inspirasi sudah tersedia. PostgreSQL and Mailpit enable local accounts, saved wardrobes, lookbooks, and the inspiration editor. Hosting publik dan pengiriman email sungguhan masih tahap berikutnya. Detail ada di [RELEASE_REVIEW.md](RELEASE_REVIEW.md).

## Menyiapkan perjalanan

Buka **Milikku** di studio untuk mengedit foto yang masih aktif. Dari **Stylist** atau **Lookbook**, pilih **Rencanakan perjalanan**. Di [/trips](http://127.0.0.1:3000/trips) pilih tanggal, kegiatan, gaya dan cuaca manual. Gunakan kembali outfit yang sama, centang isi tas dan cetak daftar sebelum memuat ulang tab. Foto dan rencana tetap sementara, termasuk untuk akun.

## Menjalankan

Gunakan Node.js dari `.nvmrc` (24.14.0), lalu:

```sh
npm ci
npm run dev
```

Buka `http://127.0.0.1:3000`. Demo and guest wardrobe run without an environment file or additional services. Kontrak konfigurasi ada di `.env.example`; jangan mengisi key provider untuk build ini. Draft lemari berada di memori browser dan bertahan selama navigasi internal. Reload atau menutup tab menghapus draft.

Untuk build production secara lokal:

```sh
npm run build
npm run start
```

Build server Next.js standar tidak memerlukan Vercel. `npm run start` memakai build di `.next` beserta dependensi runtime; hosting dapat menjalankannya dengan Node.js. Bind default ke loopback untuk testing lokal; deployment menentukan reverse proxy, HTTPS, dan bind yang sesuai. Belum ada server online atau domain yang dibeli.

## Coba dari foto pakaian

Bentangkan satu pakaian di alas polos yang warnanya kontras. Ambil gambar lurus dari atas dengan seluruh bagian pakaian terlihat. Gunakan JPG, PNG, atau WebP hingga 10 MB dan 32 megapiksel. Pilih **Unggah foto baju** di beranda atau studio. Periksa potongan yang dipilih, lalu geser dan perbesar motif jika perlu. Foto belakang opsional. Klik salah satu foto untuk memilih sisi yang akan diatur.

**Simpan ke lemari** menambahkan item dan memakaikannya. Untuk item lama, pilih **Terapkan foto ke** dan **Pakai di tab ini**. **Hapus foto** melepas tekstur tanpa menghapus item. Foto dan koreksi visual hilang saat dimuat ulang. Jika masuk akun, data item yang ditambahkan tetap ada. Foto diproses di browser.

Gunakan **Detail kerah** untuk memeriksa leher dari dekat. Pada unggahan kaus kamu bisa mengubah tinggi dan warna kerah. Untuk kemeja tanpa jaket, coba foto depan dengan minimal tiga kancing kontras di tengah. Matikan **Kancing 3D** bila hasilnya keliru.

Di **Bentuk & motif**, bandingkan **Model dasar** dan **Ikuti foto** dari sudut yang sama. Pilih **Lentur**, **Sedang** atau **Kaku** sesuai bahan yang kamu pegang. Atur intensitas lipatan, bahu, pinggang, lengan, kelengkungan dan lebar bawah baju, atau lebar ujung kaki untuk celana. Tombol reset mengembalikan perkiraan awal. Foto dengan lengan terbentang jauh dari posisi manekin bisa membuat detail bahu meregang.

Pratinjau menggunakan lima potongan 3D yang tersedia. Lipatan, jatuh kain dan ukuran sebenarnya bisa berbeda. Latar ramai, pakaian yang sedang dipakai, foto miring dan bahan transparan dapat menghasilkan motif yang kurang sesuai.

## Mencoba alur utama

1. Dari beranda, pilih **Unggah foto baju** atau **Studio 3D** untuk mencoba koleksi contoh. Ubah tinggi dan berat di **Ukuran tubuh** atau tab **Tubuh** di HP. Putar manekin dan coba mode **Model**.
2. Pilih pakaian contoh dari lemari. Ubah gaya dan cuaca atau kunci satu bagian di panel **Outfit**.
3. Tekan **Tambah**, pilih kategori, isi nama dan warna, lalu **Simpan dan pakai**. Item masuk ke **Milikku**. Ulangi untuk atasan, bawahan, dan sepatu. Tambahkan outer untuk cuaca sejuk.
4. Tekan **Lanjutkan pilihan ke stylist** dan **Buat kombinasi**. Ubah atribut, ganti bagian atau pilih alternatif. Akun lokal dapat menyimpan kombinasi ke lookbook.

Ukuran tubuh hanya dipakai untuk perkiraan siluet dan hilang saat dimuat ulang. Pakaian tamu juga hanya ada di memori tab. Pilih **Avatar 3D** pada outfit hasil atau koleksi contoh untuk memutar model serupa, mengatur zoom dan proporsi, serta melihat lapisan dalam saat ada outer. Buka **Coba pakaian contoh** untuk mengganti satu item. **Detail wajah** dan **Detail celana** mendekatkan kamera. Inspirasi menampilkan padu padan dari aset studio. Mode 3D memerlukan WebGL 2. Model pakaian memakai kategori dan warna sebagai acuan visual. Konteks tropis/sejuk adalah input manual; bukan cuaca live atau panduan winter.

Search by title on `/inspirasi`. Opening a result passes its style and optional top color to the stylist, where it uses the same wardrobe. Change or clear the suggested top color in the stylist to refine the next combination and search links. The source links identify each drama title. The styling notes are editorial adaptations. When a required category has no suitable garment, the optional marketplace searches use the selected style and reference color. The links provide no live prices or stock.

## Local account environment

1. Run a dedicated PostgreSQL database and a separate test database whose name ends in `_test`. Both must be reachable through loopback.
2. Run Mailpit on loopback with SMTP port 1025 and HTTP port 8025.
3. Copy `.env.example` to `.env.local`. Set `AUTH_ENABLED=true`, fill both database URLs, and set `BETTER_AUTH_SECRET` to a fresh random value of at least 32 characters. Keep `BETTER_AUTH_URL` at `http://127.0.0.1:3000` for the default local server.
4. Run `npm run db:migrate` and `npm run dev`. Open `/akun` and register with an address such as `review@example.test`. Open Mailpit at `http://127.0.0.1:8025` for verification or reset.

To edit the inspiration catalog, set `STYLEFIT_ADMIN_EMAIL` to the single verified account allowed to publish or unpublish entries. Keep it empty to disable editing. Open `/admin/inspirasi` when signed in with that account.

Run `npm run test:account` after building. It migrates the dedicated test database and verifies the account flows at desktop and mobile widths. GitHub Actions starts isolated PostgreSQL and Mailpit containers for the same checks.

## Pemeriksaan

```sh
npm run check:budget
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Tes browser memakai build production pada port 3100 yang belum terpakai. Mencakup desktop 1440 px, HP 360/390 px, keyboard, reduced motion, handoff, kunci, input manual, koreksi, navigasi draft, serta reload. Screenshot tersimpan di `test-results` dan diabaikan Git.

Workflow `.github/workflows/ci.yml` menjalankan pemeriksaan dari lockfile tanpa secret provider. Passing lokal tidak berarti GitHub Actions atau UAT pemilik sudah lulus. Tidak ada tes yang sengaja membiarkan suite kosong.

## Acuan produk dan pekerjaan

| Berkas | Kegunaan |
| --- | --- |
| [PRD.md](PRD.md) | Kebutuhan dan batas produk versi 1.3 |
| [DESIGN.md](DESIGN.md) | Desain, interaksi, dan aksesibilitas |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Mesin aturan, state, stack, serta target layanan mendatang |
| [AGENTS.md](AGENTS.md) | Instruksi kerja AI dan GitHub |
| [ROADMAP.md](ROADMAP.md) | Tahap implementasi dan kriteria selesai |
| [TESTING.md](TESTING.md) | Skenario pengguna serta kriteria PO |
| [READINESS.md](READINESS.md) | Audit awal dan pembaruan kesiapan |
| [COSTS.md](COSTS.md) | Baseline biaya Rp0 dan riset domain |
| [RELEASE_REVIEW.md](RELEASE_REVIEW.md) | Bukti build, batas, dan langkah UAT |

Konsep versi 1.0 tetap menjadi arsip [HTML](<StyleFit AI - Konsep dan Panduan Testing.html>) dan [teks](<StyleFit AI - Konsep dan Panduan Testing.txt>). Provider serta status lama di arsip digantikan PRD, ARCHITECTURE, dan COSTS.

Skill repo: [UI](.agents/skills/stylefit-ui/SKILL.md), [AI Integration](.agents/skills/stylefit-ai-integration/SKILL.md), dan [UAT](.agents/skills/stylefit-uat/SKILL.md). Production work continues from the highest-priority ready milestone. The agent runs acceptance checks and reports evidence. Public rollout requires the deployment environment. Fitur tahap lanjut tetap dalam visi tanpa diklaim sudah tersedia.

## GitHub

`origin`: `https://github.com/evansswork/StyleFit-AI.git`. Perubahan memakai branch `codex/rules-first-foundation`; lihat riwayat commit untuk status pengiriman. Merge, pemilihan hosting, dan deployment publik belum dilakukan.

## Wajah otomatis

Buka Studio 3D → Tubuh → Model → Wajah & rambut → Pilih foto wajah. Pilih potret depan satu orang dengan cahaya merata. Pilih **Tambah foto samping** untuk menyesuaikan kedalaman wajah dari sudut 45° dengan kedua mata terlihat. Mengganti foto depan menghapus koreksi samping. Foto diproses dalam tab. Hapus wajah untuk kembali ke model awal. Instalasi npm membutuhkan akses unduh model MediaPipe saat pertama kali. Jika skrip instalasi dinonaktifkan, jalankan `node scripts/prepare-face.mjs` sebelum build.

## Pindai tubuh

Buka Studio 3D → Ukuran tubuh → Pindai tubuh dari foto. Gunakan foto depan satu orang, kepala dan kaki utuh, tangan terpisah dari badan. Kamera setinggi pinggang dan pakaian pas badan membantu pembacaan. Masukkan tinggi dan berat sendiri. Empat slider mengoreksi perkiraan model, bukan ukuran lingkar badan. Instalasi juga menyiapkan Pose Landmarker Lite di public/face-runtime melalui skrip yang sama dengan wajah.
