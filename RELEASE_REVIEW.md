# Review rilis uji StyleFit AI 0.1.0

Tanggal: 21 November 2026. Branch: `codex/rules-first-foundation`. Build diuji lokal pada macOS Apple Silicon, Node.js 24.14.0. Laporan ini berlaku pada source perubahan branch ini; tidak mengklaim seluruh visi produk selesai.

## Keputusan produk sebelum implementasi

Pemilik memilih opsi 1: mesin rekomendasi sendiri. Rekomendasi kombinasi tidak memerlukan model bahasa, GPU, Ollama, atau API. Atribut manual serta aturan dapat memecahkan alur awal pengguna dengan pakaian terbatas. Kualitas saran tetap membutuhkan pengujian pengguna; kode yang berjalan tidak membuktikan orang akan menyukai outfit.

| Kemampuan | Layak tanpa layanan berbayar | Implementasi build ini |
| --- | --- | --- |
| Padu padan dari lemari manual | Ya, mesin aturan deterministik | Tersedia untuk guest |
| Kunci item dan ganti konteks | Ya | Tersedia; konflik dijelaskan tanpa membuka kunci diam-diam |
| Bujet dan harga tidak diketahui | Ya, hitungan domain | Aturan teruji; katalog belanja belum ada di UI |
| Inspirasi K-drama | Ya untuk koleksi yang dikurasi dan bersumber | Belum ada koleksi, admin, atau explorer |
| Avatar 3D dari aset | Ya tanpa LLM; tetap memerlukan produksi aset | Belum tersedia; build memakai ilustrasi 2D original |
| Analisis screenshot sembarang | Memerlukan model/provider yang dievaluasi | Tidak tersedia; mesin aturan tidak diklaim membaca gambar |
| Photo try-on realistis | Memerlukan pipeline khusus, lisensi, komputasi, privasi, dan biaya yang sesuai | Tidak tersedia |
| Akun dan simpan lintas perangkat | Bisa memakai software sendiri; hosting/email tetap perlu resource | Tidak tersedia |

**Rekomendasi: lanjut UAT build guest awal; belum go-live penuh.** Tidak ada prasyarat API berbayar untuk alur aktif. Tidak ada pembelian domain, hosting, atau pengaktifan billing. Penyedia hosting belum dipilih.

## Hasil teknis aktual

| Pemeriksaan | Hasil |
| --- | --- |
| `npm ci --no-fund` | Lulus instalasi bersih dari lockfile |
| Audit otomatis npm saat instalasi | 0 vulnerabilities terlapor; bukan jaminan bebas kerentanan |
| `npm run lint` | Lulus tanpa warning lint |
| `npm run typecheck` | Lulus |
| `npm test` | 10 tes konfigurasi + 16 tes domain lulus; 0 gagal, 0 dilewati |
| `npm run build` | Lulus; landing statis dan route stylist berhasil dibangun |
| `npm run test:e2e` | 9 tes Chromium lulus; 0 gagal, 0 dilewati |
| Visual | Screenshot landing dan stylist desktop/360 px diperiksa; tidak ada konten penting terpotong pada gambar yang diperiksa |
| GitHub Actions | Workflow tersedia; hasil remote harus diperiksa setelah push, terpisah dari hasil lokal |
| UAT pemilik/peserta | Belum diuji; belum ada penerimaan produk |

Tes browser menjalankan tiga skenario pada desktop 1440 px, mobile 360 px dengan reduced motion, dan mobile 390 px. Skenario mencakup preview berubah, ganti item, konflik kunci, handoff, tambah/edit pakaian, hasil dari barang milik pengguna, larangan menghapus item terkunci, outer yang belum tersedia, draft selama navigasi internal, penghapusan draft saat reload, query tidak dikenal, serta keyboard. Tes memastikan tidak ada overflow horizontal pada landing dan stylist. Request alur demo sampai hasil diperiksa; tidak ada tujuan eksternal yang teramati. Ini bukan audit seluruh kemungkinan traffic browser atau pengujian jaringan hosting.

Screenshot aktual berada di `test-results/landing-desktop.png`, `landing-mobile-360.png`, `landing-mobile-390.png`, serta padanannya `stylist-*.png`. Artefak ini lokal dan diabaikan Git. Jalankan kembali tes browser untuk membuatnya pada checkout lain. Emulasi Chromium tidak menggantikan uji HP fisik, Safari, atau screen reader.

## Cara UAT pemilik

Jalankan `npm ci` lalu `npm run dev`, dan buka `http://127.0.0.1:3000`.

1. Coba ganti gaya/cuaca di landing. Ganti atasan, kunci, lalu coba konteks yang tidak cocok. Preview dan status kunci harus sesuai; konflik tidak diabaikan.
2. Lanjut ke stylist dari demo. Pastikan item dan kunci terbawa; buat kombinasi lalu periksa semua alternatif.
3. Gunakan lemari sendiri. Masukkan minimal satu atasan, bawahan, dan sepatu dengan atribut yang sesuai. Buat kombinasi tanpa API key atau service tambahan.
4. Koreksi nama/gaya item, kunci item, dan buat ulang. Atribut terbaru dipakai; item yang dikunci tetap sama atau kendala dijelaskan.
5. Pindah ke beranda melalui navigasi lalu kembali ke stylist. Item manual masih ada. Reload halaman harus mengosongkan draft sesuai pemberitahuan.
6. Catat apakah ada kombinasi yang ingin benar-benar dipakai, apa yang terasa tidak sesuai, dan berapa lama sampai memilih. Catat hasil U20-U21 dan bagian aktif U01-U04/U19 pada TESTING.

Jangan menguji dengan data atau foto pribadi yang tidak diperlukan. Tidak ada unggahan pada versi ini. Keputusan penerimaan tetap milik pemilik; passing otomatis tidak mengisi hasil sesi manual.

## Batas dan tindak lanjut

- Draft adalah memori browser. Reload/menutup tab menghapus item dan hasil; navigasi internal mempertahankan item, tetapi konteks/kunci/hasil stylist dapat kembali ke awal. Akun dan penyimpanan permanen adalah pekerjaan berikutnya, bukan tombol yang pura-pura berfungsi.
- Mesin memakai atribut yang dimasukkan, penyaringan gaya/cuaca, prioritas kepemilikan, dan preferensi warna sederhana. Tidak ada pelatihan model, penilaian bentuk tubuh, atau klaim setara stylist profesional/model premium. Maksimal 40 item dan tiga alternatif.
- Tidak ada data produk, harga live, afiliasi, scan, katalog drama, avatar 3D, atau try-on. Ilustrasi hanya kategori/warna dan bukan prediksi ukuran.
- ESLint 9.39.5 memberi peringatan dukungan versi berakhir saat instalasi, tetapi cocok dengan peer dependencies konfigurasi Next.js yang dipin. ESLint 10 menimbulkan konflik peer plugin. Pertahankan instalasi tanpa force/legacy-peer-deps; perbarui stack lint saat plugin mendukungnya. Ini keterbatasan tooling development, bukan dependensi runtime.
- Hosting publik, HTTPS/reverse proxy, pengujian beban, monitoring, backup akun/media, serta evaluasi keamanan alur akun perlu dibuktikan ketika bagian tersebut dibangun. Tidak ada server atau database production yang dianggap siap dari build lokal ini.

Urutan berikutnya: UAT guest dan perbaikan yang ditemukan; T10-T13 untuk akun/penyimpanan/lemari lengkap; T20/T22 untuk inspirasi terkurasi; evaluasi analisis gambar secara terpisah. Tidak perlu mengunduh model lokal untuk melanjutkan rekomendasi dasar.

## Account integration follow-up, 22 November 2026

The account sandbox was tested with local PostgreSQL and Mailpit. The guest suite passed all nine browser runs, and the account suite passed all four runs across desktop and a 390 px mobile viewport. The latter covers verification, password reset, explicit import, per-account wardrobe and lookbook isolation, reload persistence, profile preferences, feedback, and handling a deleted garment in a saved outfit. The draft stays in browser memory until the user chooses to save it.

The studio and landing use Sunrise Through the Rain Concept Idea as their visual reference. The label matches the owner's requested title. No owner test session was needed for this milestone. The evidence above comes from automated browser scenarios and does not measure outfit preferences or public SMTP delivery.

## Curated inspiration follow-up, 22 November 2026

Lint, type checking, all 27 configuration and unit checks, database migrations, and the optimized build passed. All 12 guest browser runs passed at 1440, 390, and 360 px. The new scenario verifies the sourced concept title, unknown title recovery, keyboard search, and wardrobe continuity through the stylist handoff. Desktop and 360 px screenshots were visually reviewed.

All four account browser runs passed. Coverage includes an ordinary account denied access to the editor, the allowed account publishing and unpublishing a fixture, and a stale inspiration link recovering to the regular stylist. Tests used disposable addresses and local Mailpit. Only the built-in editorial inspiration ships by default.

## Marketplace search fallback, 22 November 2026

Lint, type checking, 27 configuration and unit checks, the optimized build, 15 guest browser runs, and four account browser runs passed. A collapsed recovery panel appears only after the stylist identifies missing categories. Browser checks cover both outgoing URLs, removal after adding a suitable garment, no outfit or price claim, and no external request before following a link. The open panel was visually reviewed at 360 px.

The Shopee search destination responded with HTTP 200. The Tokopedia URL was generated and validated locally; the destination could not be reached through this environment. Product prices, stock, affiliate links, and a shopping wishlist are outside this slice.

## Editable reference preferences, 22 November 2026

The stylist applies an edited or cleared top-color preference immediately to the next outfit and shopping search. The editorial source entry keeps its original value. The unit suite verifies the corrected ranking and lock priority. The guest browser suite verifies that changing the preference clears old shopping results and the next search uses the selected color. All 27 configuration and unit checks, 15 guest browser runs, and four account browser runs passed on the optimized build.

## Stylist layout pass, 22 November 2026

The wardrobe shows which categories match the current style and weather. An untouched add form suggests the next missing category. Optional garment preferences stay in a disclosure. Once the wardrobe is ready, the primary action moves above the add form. Links move focus between the wardrobe and the result.

Lint, type checking, 27 configuration and unit checks, the production build, 15 guest browser runs, and four account browser runs passed. The guest scenarios verify sequential category defaults, readiness after corrections and weather changes, the primary action order, lock preservation, and keyboard links in both directions. The layout was visually reviewed from Chromium screenshots at 1440, 390, and 360 px. A WebKit check at 390 px also passed for touch entry, category defaults, result navigation, and cool-weather mode. Physical devices and participant usability sessions were outside this pass.

## Interactive 3D avatar, 22 November 2026

The stylist can display the selected look as a WebGL 2 avatar with original procedural meshes. The viewer supports rotation, zoom, relative height and width, switching combinations, and hiding one outer to reveal the top. Clothing templates are labeled similar. Measurements, drape, exact garment models, physical fit, and multiple winter layers remain open.

Lint, type checking, all 27 configuration and unit checks, and the optimized build passed. All 21 guest Chromium browser runs and four account browser runs passed. Tests compare rendered frames after rotation, changing combinations, and hiding the outer, and verify recovery from both startup failure and context loss. Desktop and 360 px screenshots were visually reviewed. A separate 390 px WebKit run used guest wardrobe entries to verify touch, rendered rotation, and switching to 2D. Physical devices and sustained GPU performance have not been tested.

## Textured portrait template, 22 November 2026

The avatar now loads the credited Infinite human head scan and lets users inspect the same rotating model through a face close-up. The existing drama still is presented as a separate outfit reference. The licensed source and changes to the scan package are recorded in public/avatar/README.md.

Lint, type checking, the production build, 27 configuration and unit checks, 24 guest browser runs, and four account browser runs passed. Browser checks cover face framing and rotation via actual rendered differences, source attribution, the reference image, and 2D recovery when the head asset or WebGL fails. A 390 px WebKit run also verified switching away during asset loading and reopening the portrait. Physical device testing remains open.

## Studio wardrobe preview, November 22, 2026

F08 / U10 now includes a textured portrait, two top silhouettes, two trouser cuts, two footwear shapes and a removable jacket. In the guest studio, picking a demo item changes that piece on the currently displayed outfit. The viewer accepts a horizontal drag and keyboard rotation.

Local verification passed lint, typecheck, build, 10 budget checks, 17 unit tests, 27 guest browser cases and 4 account cases. The guest suite covered Chromium desktop and 360/390 px mobile layouts, including reduced motion at 360 px. It checked visible changes after garment swaps, retention of the camera angle and locked shoes, and recovery after a failed model load. Visual review inspected front, profile and rear views, shirt cuffs and neckline, the portrait and trouser detail. The source index is in public/avatar/README.md. Owner acceptance, physical garment comparison and performance on real phones remain pending.

## Scanned footwear pilot, November 22, 2026

U10 adds a demo comparison between the generic shoe and a physical Adidas Adistar Boost M scan, sourced from Google Scanned Objects (SKU F32290). Chromium desktop and 360/390 px mobile checks covered the visual swap, angle presets, locked footwear, lazy loading, asset failure and retry. WebKit at 390 px also rendered the source views and the full outfit. Local lint, typecheck, build, 27 budget/unit checks, 30 guest browser checks and 4 account checks passed.

The source and optimized model both contain 32,918 triangles. The source exterior bounding box is 304.7 × 112.6 × 123.3 mm and mesh quantization changes the dimensions by less than 0.02 mm. The lazy-loaded GLB is 534 KiB. Visual review compared laces, midsole and heel against the three thumbnails supplied with the original scan. Independent physical comparison, size guidance, and user acceptance remain pending.

## Footwear size guide pilot, November 22, 2026

U12/P07 covers one footwear guide in the stylist demo. Adidas lists Ultraboost 5 ID8812 as true to size. The 28 length/EU/UK entries were compared against the manufacturer's general footwear table. The UI accepts Indonesian decimal commas, shows adjacent sizes for lengths between table rows, and validates out-of-range values. The F32290 comparison exposes its scan source and has no size calculation. Changing inputs clears results. Reloading clears the entered length.

Manual browser checks on macOS used sample values at 1440 px, 360 px and 390 px. Keyboard input, the comparison result and the no-chart view were verified. Actual fit on feet and owner acceptance are pending.

## Winter layering preview, November 22, 2026

U10 now covers a cumulative shirt, knit vest, and jacket example. Desktop Chromium and 390 px WebKit renders were reviewed at front, side and rear angles. The browser suite checks the torso’s rendered change between each stage, keyboard operation, rotation retained when returning to the original outfit, and the layer list when WebGL fails.

Local build, lint, typecheck, 39 budget and unit checks, 36 guest browser checks and 4 account checks passed. The winter clothes use a fixed standing pose and template materials. Warmth ratings, trip-specific apparel, physical fitting and owner acceptance remain pending.

## Mannequin studio, December 15, 2026

Branch `codex/mannequin-studio` starts at `2838621`. The homepage opens an interactive dressed mannequin with optional height and weight, portrait mode and separate example and personal collections. U10/U20/U21 checks cover garment swaps, rotation, body edits and invalid inputs, keyboard controls, reduced motion, mobile panels, WebGL recovery and the stylist handoff. The signed-in flow verifies that a garment persists across reload while body inputs reset.

Local macOS production build, lint, typecheck, 43 unit and budget checks, 42 Chromium guest cases and 4 account cases passed. Desktop and 390 px WebKit screenshots were reviewed. A rear-view sneaker overlap was corrected and visually rechecked with denim. The studio uses a single standing template, neutral filler garments and seven approximate meshes. No claim of accurate sizing, automatic reconstruction from photos or cloth simulation. Owner acceptance and public deployment remain pending.

## Local garment photos and runway, December 15, 2026

Branch `codex/photo-fitting` follows `codex/mannequin-studio` at `a3433ee`. The public gallery opens at `/`. Select a front photo there or go directly to `/studio`. The first gallery image is editorial photography generated for StyleFit. The cloth backdrop, shirt and trainer previews use Three.js. Existing manual entry, styling, locks and the inspiration reference remain available.

Local macOS checks passed with Node 24.14.0. The run included lint, typecheck, 10 budget checks, 38 unit tests, the production build, 51 Chromium guest cases across desktop and 360/390 px emulation, and four PostgreSQL and Mailpit account cases. A WebKit smoke check rendered a synthetic printed shirt on the mannequin at desktop and 390 px. The photo test samples red and green pixels on the WebGL output, validates independent front/back positioning, removes and reapplies a photo without duplicating the garment and checks guest network traffic. The account suite inspects the save payload and checks that reload retains the wardrobe item without the image.

For U24, use a flat garment with a contrasting background. Check the print at multiple angles, switch sides, adjust the silhouette and compare against the source. See `test-results/landing-desktop.png` and `test-results/photo-fit-desktop.png` or the mobile equivalents after running the guest suite. These local screenshots are excluded from Git.

The projection approximates the photographed surface on one of five existing cuts. Angled photos, complex backgrounds, side seams and missing views limit fidelity. No garment-specific sewing pattern, physical sizing, body scan or provider inference is included. Real-device testing, owner acceptance and deployment remain open.

## Shared fashion studio interface, December 16, 2026

The main branch integrates photo fitting from #1 and applies the runway palette, local garment imagery, typography and navigation across studio, stylist, inspiration search, lookbook, account, profile, catalog editing and missing pages. The former drama still, unused Caveat font directory and retired portrait prototype were removed. The catalog retains the original drama as a searchable source and preserves existing URLs.

Local checks passed with Node 24.14.0. Lint, typecheck and the production build passed. The suite passed 10 budget checks, 38 unit tests, 54 Chromium guest cases and four local account cases. WebKit opened the public screens at 1366 and 360 px. U25 covers navigation, layout and garment labels. The signed-in lookbook now checks label bounds for each outfit tile. Local evidence is in test-results. Physical devices and owner acceptance remain untested.

## 16 Desember 2026 · Siluet pakaian dari foto

Kontur depan mengubah bentuk templat pakaian. Pengguna dapat membandingkan bentuk pada sudut yang sama dan mengatur kelenturan kain. Lipatan statis memperkirakan jatuh kain. Lengan yang terbentang pada foto dapat meregangkan detail bahu saat tangan manekin turun.

Lint, pemeriksaan tipe, build, 42 tes unit, 10 pemeriksaan anggaran, 57 tes tamu dan 4 tes akun lulus lokal. Pemeriksaan visual memakai aset contoh di Chromium dan WebKit. Belum ada pembandingan dengan pakaian fisik pengguna atau pengujian pada ponsel fisik.

## 16 Desember 2026 · Kerah dan kancing

U27 diperiksa di Chromium desktop dan WebKit dengan viewport ponsel. Kaus putih 172 cm / 65 kg menutup pangkal leher pada sudut 352° di desktop. Pemeriksaan tambahan mencakup berat 35 dan 150 kg, tampak samping dan belakang, serta peralihan model. Fixture sintetis kemeja menghasilkan lima kandidat kancing. Akurasi pada koleksi pengguna dan perangkat fisik belum diuji.

Lint, typecheck, build, 45 tes unit, 10 pemeriksaan anggaran, 60 tes tamu, dan 4 tes akun lulus lokal. Penerimaan pemilik masih menunggu.

## 16 Desember 2026 · Edit ulang dan perjalanan

U28 diperiksa pada browser desktop serta viewport ponsel. Riwayat edit, pembatalan, pembukaan kembali, jumlah item dan status pemakaian tercakup. U16 diuji menggunakan dua kegiatan, satu lemari dan penambahan cadangan. Pengalihan dari lookbook akun, pratinjau 3D, cetak PDF di Chromium dan layout WebKit pada 390 px diperiksa. Cuaca masih manual. U17 belum lengkap.

Lint, typecheck, build, 50 tes unit, 10 pemeriksaan anggaran, 66 tes tamu dan 4 tes akun lulus lokal. Satu percobaan tes akun desktop melewati waktu tunggu saat menambah item. Pengulangan seluruh suite akun berhasil tanpa perubahan kode. Belum diuji pada perangkat fisik atau oleh pemilik.
