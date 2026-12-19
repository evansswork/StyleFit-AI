# StyleFit AI Architecture

## Status dan pilihan utama

Baseline versi 1.3 menargetkan biaya layanan/API Rp0 dengan mesin rekomendasi TypeScript buatan sendiri. Next.js menangani web; backend data dan admin ditambahkan pada tahap masing-masing. Landing dan stylist guest sudah diimplementasikan tanpa model lokal, API, database, atau login. Build ini belum merupakan rilis seluruh roadmap. Keputusan biaya dan batasnya ada pada COSTS.md.

| Komponen | Keputusan | Mulai digunakan |
| --- | --- | --- |
| Web dan backend | Next.js App Router, React, TypeScript, Tailwind CSS | Landing dan fondasi |
| Data utama | PostgreSQL, Drizzle ORM, driver node-postgres (`pg`), migrasi Drizzle Kit | Penyimpanan akun serta lemari |
| Auth | Better Auth dengan adapter Drizzle, session server, email/password | Akun; hashing, session, dan pemulihan memakai library |
| Media | Direktori privat `private-data/media`, dibaca melalui endpoint terotorisasi | Unggahan tersimpan; tidak berada di `public` |
| Mesin styling | Fungsi TypeScript deterministik pada `src/features/styling/engine.ts` | Aktif pada stylist guest; tanpa model atau jaringan inference |
| Multimodal | Belum dipilih atau diaktifkan; evaluasi cloud gratis bila kelak diperlukan | Analisis screenshot terpisah dari rekomendasi dasar |
| Antrean | Worker Node.js dan pg-boss pada PostgreSQL aplikasi | Pekerjaan berdurasi panjang; tanpa Redis terpisah |
| Layanan vision | Belum ada dependensi runtime Python/model | Diputuskan setelah kebutuhan dan provider layak dibuktikan |
| Landmark | MediaPipe | Scan opsional |
| Segmentasi | GroundingDINO dan SAM | Pemisahan pakaian yang diperlukan |
| Kemiripan | FashionCLIP dan pgvector | Pencarian visual |
| 3D | Three.js + WebGL 2, dimuat dinamis di beranda, di studio dan saat preview 3D aktif di stylist, studio GLB lokal dengan mesh dan tekstur pakaian terpisah | Avatar dan layering dasar |
| Photo try-on | Pipeline belum dipilih; nonaktif | T41 memerlukan provider, lisensi, resource, privasi, kualitas, dan biaya yang sesuai |
| Video | FFmpeg | Pemilihan frame |
| Cuaca | Input manual dahulu; MET Norway Locationforecast untuk otomatisasi | Tahap perjalanan, dengan cache dan atribusi |
| Paket dan lingkungan | Node.js 24 LTS, npm, lockfile; Docker ketika service membutuhkannya | Bootstrap dan layanan terkait |

Node.js 24 dipilih karena sudah tersedia di mesin dan berada pada jalur LTS. Pin dependensi stabil yang kompatibel saat bootstrap dan commit lockfile; hasil metadata registry bukan bukti instalasi atau build berhasil. Better Auth menyediakan [integrasi Next.js](https://better-auth.com/docs/integrations/next) dan [adapter Drizzle](https://better-auth.com/docs/adapters/drizzle); Drizzle mendukung [PostgreSQL melalui node-postgres](https://orm.drizzle.team/docs/get-started-postgresql).

Hosting belum dipilih dan Vercel tidak menjadi dependensi. Gunakan deployment Node.js biasa pada server yang mendukung proses worker dan volume persisten. Email pengujian ditangkap Mailpit lokal; email publik memakai SMTP yang sudah tersedia pada hosting atau layanan tanpa biaya yang syaratnya sudah diverifikasi. Pengiriman publik tetap merupakan prasyarat sebelum akun dibuka. Jangan memasang seluruh stack hanya untuk demo landing atau memakai prerelease hanya karena contoh dokumentasi menampilkannya.

## Konfigurasi dan akun

`.env.example` adalah kontrak konfigurasi target. Pada tahap 0 tidak ada rahasia atau layanan eksternal yang wajib. Periksa variabel saat fitur pemiliknya diaktifkan, bukan memaksa seluruh key agar demo bisa dibuka. Jangan mengimpor koneksi database atau client AI ke komponen demo bersama.

Konfigurasi dijaga oleh `scripts/check-zero-budget.mjs`: `STYLING_ENGINE=rules`, `AI_PROVIDER=none`, layanan berbayar false, key API dan endpoint/model inference kosong, database bila diisi hanya lokal, serta target media privat. Pemeriksaan dijalankan sebelum build dan dalam CI. Skrip bukan firewall. Alur aktif tidak mengimpor SDK/provider, membuka endpoint inference, atau mengunggah foto; tes browser memeriksa request saat demo dan handoff. Integrasi provider baru memerlukan perubahan kontrak, evaluasi, dan tes tersendiri.

Sebelum akun diaktifkan, siapkan database khusus StyleFit, secret session, origin yang benar, migrasi auth, dan validasi otorisasi server untuk setiap operasi. Cookie yang terlihat di browser tidak membuktikan session valid. Rute auth ditangani library; role admin ditentukan server dan tidak dapat diklaim lewat formulir pendaftaran atau body permintaan.

Email/password menjadi jalur awal akun. Pengiriman verifikasi email serta pemulihan password harus teruji sebelum akun dibuka ke publik. Pada pengujian lokal gunakan email sandbox dan akun fixture; jangan mengirim email ke pengguna nyata sebagai bagian tes otomatis.

Konfigurasi database yang sudah ada di mesin tidak dianggap milik aplikasi. Buat database serta akun dengan lingkup yang tepat pada T10 tanpa mereset atau memakai data layanan lain.

## Batas tanggung jawab

Browser menangani interaksi, demo lokal, input, dan rendering. Backend memvalidasi input, mengotorisasi akses, membaca data, menyusun aturan rekomendasi, menghitung harga, serta mengirim pekerjaan. Provider atau model membantu memahami gambar dan membuat visual; hasilnya melewati validasi sebelum menjadi data aplikasi.

AI dipakai dalam dua konteks berbeda: agen pengembang bekerja pada repositori; AI produk memproses permintaan pengguna melalui backend. Keduanya tidak berbagi izin atau kredensial secara otomatis.

```mermaid
flowchart LR
  User[Browser pengguna] --> Web[Next.js web dan backend]
  Web --> Engine[Mesin styling TypeScript tanpa model]
  Web -. tahap akun .-> DB[(PostgreSQL)]
  Web --> Media[(Direktori media privat)]
  DB --> Worker[pg-boss dan worker Node.js]
  Worker -. belum dipilih .-> Vision[Layanan vision opsional]
  Worker --> DB
  Worker --> Media
```

Diagram mencakup layanan tahap lanjut. The guest path uses the browser and the TypeScript rules engine. The account path also uses PostgreSQL and Mailpit. Guest wardrobe data reaches the database only after the user chooses to import it.

## Struktur kode yang ditargetkan

```text
src/app/                 route, layout, dan endpoint web
src/components/          komponen UI yang benar-benar digunakan bersama
src/features/            fitur: demo, wardrobe, styling, inspiration, dan seterusnya
src/server/              session, akses data, aturan, dan integrasi server
src/workers/             pemrosesan antrean ketika diperlukan
services/vision/         layanan Python ketika diperlukan
public/demo/            aset demo berizin dan tidak sensitif
tests/                  tes yang menguji perilaku dan alur pengguna
```

Struktur ini adalah target, bukan direktori yang semuanya harus dibuat sekarang. Jaga aturan harga, kepemilikan, dan item terkunci pada fungsi domain yang bisa diuji terpisah dari provider.

## Kontrak data inti

- Setiap barang memiliki identifier stabil, kategori, atribut yang diketahui, dan sumber. Item lemari terikat ke pemilik; produk katalog memiliki referensi toko serta status pemeriksaan.
- Harga IDR disimpan sebagai integer rupiah atau kosong. Status verifikasi dan waktu pemeriksaan terpisah dari harga. Total tambahan hanya memakai pembelian yang benar-benar diperlukan.
- Permintaan styling membawa konteks, batas wajib, preferensi, dan identifier item terkunci. Backend mengambil atribut serta kepemilikan dari data yang diotorisasi, bukan mempercayai klaim browser.
- Hasil rekomendasi membawa identifier item, asal lemari/katalog, alasan, kebutuhan tambahan, dan informasi yang belum diketahui. Provider tidak menciptakan identifier katalog sendiri.
- Referensi memiliki sumber dan klasifikasi verifikasi. Representasi 3D membawa jenis spesifik/serupa serta pemetaan aset yang tersedia.
- Outfit dan packing mengacu ke identifier barang yang sama. Menghapus barang yang sudah dipakai outfit harus memberi keadaan item tidak tersedia atau aturan penghapusan yang jelas, tanpa menghapus outfit diam-diam.

## Alur guest dan pemindahan data

Tahap 0 membawa identifier fixture lewat URL yang divalidasi. Profil tubuh, foto, token session, dan rahasia tidak masuk URL. Pada tahap lemari, draft guest memakai memori client selama navigasi aplikasi; data pribadi tidak disimpan otomatis ke localStorage atau sessionStorage. Foto lokal memakai objek browser yang dilepas saat tidak lagi diperlukan. UI menjelaskan bahwa reload atau menutup tab dapat menghilangkan draft dan menawarkan login untuk menyimpan.

T10 mengimplementasikan draft tersebut pada state client yang bertahan selama navigasi internal, bukan variabel global server. Pemindahan ke akun dilakukan setelah login dan pilihan pengguna, divalidasi server, serta idempoten agar retry tidak menggandakan item. Server tidak menerima ownerId atau role dari draft sebagai otoritas. Menghapus draft dan berpindah akun tidak membuka data pengguna sebelumnya.

Jika analisis model disediakan untuk guest pada T21, sesi guest harus memiliki otorisasi pekerjaan sendiri, masa berlaku media, serta batas penggunaan. Analisis hanya diaktifkan setelah provider dan kebijakan data dipilih; request melewati backend yang memvalidasi akses, bukan mengekspos credential di browser. Perilaku tersebut diuji sebelum unggahan guest diaktifkan; hak memakai demo tidak otomatis memberi akses ke pekerjaan atau foto orang lain.

## Pekerjaan AI

Backend membuat pekerjaan setelah akses, input, dan batas penggunaan diperiksa. Worker memanggil provider atau model, memvalidasi hasil, lalu menyimpan status serta output yang boleh disimpan. Browser melihat status melalui endpoint yang diotorisasi.

Status yang ditargetkan: queued, running, succeeded, failed, dan cancelled. Identifier permintaan mencegah pengiriman berulang menghabiskan resource ganda. Retry memakai batas serta penanganan kegagalan yang jelas. Penghapusan data membatalkan pekerjaan terkait atau mencegah hasilnya disimpan kembali.

Koreksi atribut pengguna menjadi data terbaru. Hasil dari versi input lama tidak boleh menimpa koreksi baru. Kegagalan provider tidak diganti dengan hasil fixture tanpa label.

## Media dan privasi

Rahasia dan konfigurasi internal berada di server. Media pribadi tidak masuk direktori publik atau Git. Periksa format serta batas file dan tangani path media dari identifier yang diotorisasi, bukan path yang diberikan browser. Foto tubuh, foto lemari, referensi, dan output memiliki retensi masing-masing. Endpoint media membaca volume privat dan memeriksa session; lokasi tersebut harus persisten saat deployment.

Catatan proses memakai identifier dan status yang diperlukan, tanpa foto atau kredensial. Akses akun diuji pada setiap operasi data pribadi. Kebijakan penghapusan mencakup pekerjaan tertunda, volume media, layanan model, serta cadangan sesuai retensi yang dijelaskan.

## Lingkungan dan verifikasi

Development, staging, dan production menggunakan data serta kredensial terpisah. Tes memakai fixture yang diberi label; evaluasi model mendatang memakai data yang boleh diproses, dengan waktu, konsumsi memori, kualitas, dan keterbatasan tercatat.

T00 menyiapkan script nyata untuk lint, typecheck, test, dan build. Pengujian UI memakai Playwright ketika alurnya diimplementasikan; tes aturan domain memakai runner ringan seperti Vitest. Workflow CI ditambahkan bersama manifest yang bisa dijalankan, sehingga tidak ada workflow hijau yang hanya melewati pemeriksaan karena aplikasi belum ada.

Kontrak script pada bootstrap: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, dan `test:e2e`. `lint` memanggil ESLint langsung; build Next.js tidak dianggap menjalankan lint. Tes otomatis tidak boleh lulus karena opsi yang membiarkan suite kosong. Browser Playwright dipasang pada lingkungan pengujian ketika T01-T02 dijalankan.

CI tahap 0 menjalankan instalasi dari lockfile, lint, typecheck, unit test yang relevan, build, dan tes browser demo tanpa secret provider. Gunakan izin repository minimum dan jangan memberi rahasia production pada kode PR. Workflow tersedia pada `.github/workflows/ci.yml`; hasil lokal dan hasil GitHub Actions dicatat terpisah.

## Referensi keputusan

- [Next.js Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route)
- [pg-boss](https://github.com/timgit/pg-boss)
- [MediaPipe Pose](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker)
- [MET Norway](https://api.met.no/doc/TermsOfService)
- [Kandidat try-on lokal dan batas lisensinya](COSTS.md)

## Implementasi rilis uji pertama

`src/features/demo/data.ts` memiliki fixture, preset, validasi query identifier, dan handoff. `src/features/styling/engine.ts` memiliki aturan kombinasi/harga/kunci; dipakai komponen stylist dan unit test. `src/features/wardrobe/guest-wardrobe.tsx` menyimpan draft pada context client di layout agar bertahan saat navigasi internal; tidak memakai global server atau browser storage. `src/features/styling/stylist.tsx` menangani input dan hasil rekomendasi. The account, wardrobe and lookbook paths use Next.js and PostgreSQL. Media, admin and AI provider routes remain future work. Batas browser 40 item membatasi pencarian kombinasi.

Next.js memakai build server standar; `npm run start` menjalankan hasil build beserta dependensi runtime. Tidak memerlukan Vercel. Bind default ke loopback untuk testing; hosting nanti menentukan reverse proxy, HTTPS, bind, environment, serta backup. Build lokal tidak berarti server sudah dideploy. `agentRules: false` mencegah `next dev` menambahkan instruksi generator ke AGENTS.md proyek.

ESLint 9.39.5 dipin karena peer dependencies plugin import/React/a11y pada konfigurasi Next.js belum menerima ESLint 10. Registry memberi peringatan dukungan ESLint 9 berakhir; ini alat development, bukan runtime web. Perbarui stack lint bersama plugin kompatibel, tanpa `--force` atau `--legacy-peer-deps`. Lockfile dan instalasi bersih menjadi bukti kompatibilitas praktis.

## Account and lookbook implementation

Better Auth verifies email and validates the session at each account operation. The server scopes every profile, wardrobe and lookbook query to that session. Mutations also check that the active session matches the account rendered in the tab. Registration, verification and password reset use a loopback SMTP sandbox. Public delivery and a public origin need a separate setup.

Drizzle migrations store accounts, wardrobe items, preferences and saved outfits. Guest imports use stable item IDs and a per-account transaction. Retrying the same import preserves existing items. Concurrent inserts respect the wardrobe limit. Saved outfits use IDs from the current wardrobe and deduplicate the same selection and context. A saved outfit shows missing items when a wardrobe entry has been deleted. Feedback and notes are stored with the look for later review.

## Curated inspiration catalog

The public explorer and stylist resolve published entries on the server. The bundled inspiration works without PostgreSQL. In an account-enabled environment, a row with the same slug overrides the bundled entry, including when unpublished. Catalog writes check the verified session against `STYLEFIT_ADMIN_EMAIL`; a stale form from another session is rejected.

Source URLs and editorial notes are data. The stylist uses the selected style and a small preference for the matching top color. Availability, locks, ownership, and budget rules stay authoritative.

## Browser-rendered avatar

The [bundled studio wardrobe](public/avatar/README.md) contains a portrait, hands, trousers, jeans, sneakers, leather shoes, two tops and one outer jacket. The existing item category, name and color select a similar mesh and tint. Unrecognized clothing names use the slot's default template. Changing a selection in the demo studio uses the current combination, respects locked pieces and keeps the view. The scene has separate inner garment panels for the jacket. Visibility changes never modify recommendations, cost or ownership.

The homepage loads Three.js dynamically for the fabric backdrop and on-demand garment previews. The dressed mannequin lives at `/studio`. Studio controls support 360° rotation and 80–160% zoom. The stylist retains 80–130% zoom and relative fine tuning of height and width. Both use the same scene lifecycle. The client redraws on input and resize. Renderer and mesh resources are disposed when the viewer closes. WebGL failure returns to the existing 2D illustration.

The viewer decodes the local meshopt-compressed GLB on demand. Full-body, portrait and trouser framing use the same scene. No user photo is used to construct the model.

The demo can load one product scan identified by source and SKU. It lives in a separate compressed GLB and loads only when requested. The avatar keeps the generic footwear visible until the asset is ready. The optional scan changes the rendering for the footwear slot while keeping the selected item IDs and recommendations intact. The source package supplies one shoe. The preview mirrors it for the opposite foot and reports exterior bounds measured from the original mesh.

## Footwear sizing

The demo size guide uses a local manufacturer chart and a curated selection keyed by SKU. Only Ultraboost 5 ID8812 has a linked chart. Adistar Boost M F32290 exposes its scan source without a size result. The calculator compares the longer foot’s manually entered length in integer millimetres against the chart. Exact matches show one row and measurements between rows show both. Results and measurements stay in ephemeral component state. The guide runs independently of WebGL, account services, and avatar measurements.

The winter example selects one of three cumulative top layers within the existing avatar. A fitted vest, a narrowed vest panel inside the jacket and separate shirt coverage prevent overlapping surfaces in the supported pose. Winter materials and visibility are local to the viewer. Layer changes do not update item IDs, prices, wardrobe or recommendations. Lack of WebGL preserves the base 2D outfit and the text breakdown.

## Mannequin and private handoff

Body values are optional whole numbers in the studio template range of 140–205 cm and 35–150 kg. The 172 cm, 65 kg starting pose is an example. Height scales the upright pose. Weight and stature drive a smooth lateral and depth adjustment based on each vertex's rest height. The same transform is applied across garment layers, tapering away from shoes and neck. The neutral head is a procedural surface fitted to the collar. The alternate portrait remains a separate mesh. This static approximation does not calculate fit, body composition, size or cloth dynamics.

The root client provider holds measurements and the personal handoff in memory. Reload resets them. Only fixture IDs travel in the demo URL. The personal route carries generic view flags and reconciles selection IDs and locks against the current owner's wardrobe. Authenticated additions use the existing wardrobe action without body parameters. Missing slots have neutral display meshes and never create wardrobe rows. A 2D fallback uses the actual selected list.

## Foto pakaian di tab aktif

`src/features/photo/analyze.ts` memeriksa ukuran dan penanda JPG, PNG atau WebP, lalu browser mendekode gambar. Batas file 10 MB diperiksa sebelum dekode. Batas 32 megapiksel dan panjang minimal 64 piksel per sisi diperiksa setelah dekode. Sisi terpanjang diperkecil hingga 896 piksel. Warna dominan di tepi menjadi titik awal untuk memisahkan latar yang tersambung. Analisis lebar, celah kaki dan rentang lengan memberi tebakan potongan awal. Tidak ada inferensi model atau layanan eksternal.

`PhotoProvider` menampung kanvas dan koreksi dalam memori tab, terpisah dari `Item`. Penyimpanan akun hanya meneruskan atribut item biasa. Memasang ulang foto ke item lama hanya mengganti tampilan lokal. Muat ulang dan keluar akun menghapus foto. Pengguna juga dapat membatalkan draft, melepas tekstur, atau menghapus item. Perubahan kategori atau warna di stylist membatalkan tekstur lama.

`photo-material.ts` memproyeksikan dua sisi dari posisi awal mesh. Setiap sisi memiliki skala dan offset sendiri. Sisi belakang membalik sumbu horizontal pada koordinat model agar teks terbaca dari belakang. Warna dasar menangani sisi yang tidak difoto. Perubahan badan dan potongan memakai vertex acuan yang sama agar motif tidak bergeser saat model diputar. Saat mengganti item, tekstur GPU dilepas dan material awal dipulihkan. Tanpa WebGL, foto dapat dilihat di panel 2D. Foto miring, kerah, sambungan lengan dan bagian tertutup bisa berbeda dari barang asli.

## Siluet dan jatuh kain dari foto

`measureContour` membaca 101 baris mask foto setelah latar dipisahkan. Rentang kiri dan kanan mengarahkan proyeksi foto secara terpisah untuk kedua sisi. Median lebar badan, pinggang, ujung baju, lengan terpisah dan kaki menghasilkan proporsi awal dari foto depan. Angka bukan pengukuran sentimeter. Bila latar tidak berhasil dipisahkan, kontrol memakai nilai awal generik.

`drape` menghitung perpindahan vertex secara statis dari koordinat awal. Kerah dan ban pinggang ditahan, sementara kelonggaran, bentuk ujung, panjang, gelombang lipatan dan turunnya kain bervariasi menurut area. Preset bahan mengatur jumlah dan amplitudo lipatan, penurunan dan kekasaran permukaan. Pelebaran horizontal dibatasi agar tidak terlalu dekat dengan tangan. Belum ada solver tumbukan atau pola jahit baru. Posisi berubah bersama proporsi tubuh, normal dihitung kembali pada mesh yang disesuaikan dan atribut normal sumber dipulihkan saat efek dinonaktifkan. Rotasi kamera dan koreksi motif memakai kembali hasil geometri yang sama. Panel atasan bagian dalam yang tertutup jaket tetap menggunakan bentuk khusus layering studio.

Pilihan visual mengikuti masa hidup foto dalam memori tab. Tidak ada perubahan skema, unggahan media atau layanan inferensi.

## Sambungan leher dan detail kemeja

Saat menyiapkan GLB, studio membatasi volume bawah potret serta memberi ruang pada panel dada kaus. Kerah berupa cincin berprofil yang ikut tampil saat kaus dikenakan. Ketinggian awal berasal dari lebar kontur di atas bahu bila bentuknya cukup jelas. Kamera detail memakai tinggi badan saat ini. Model berlapis memakai kerah dasar agar tidak menembus jaket.

Detektor lokal mencari 3–8 lingkaran kecil kontras yang sejajar di tengah foto. Untuk kemeja tanpa jaket, koordinat foto depan beserta koreksi motif dipetakan kembali ke segitiga permukaan dengan interpolasi barisentris. Satu InstancedMesh memuat semua kancing yang masih di dalam panel. Foto, hasil deteksi, dan koreksi tetap dalam memori tab. Tidak ada klasifikasi bahan atau verifikasi kancing asli.

Editor memakai ID pratinjau terpisah dan mengubah foto pada ID item asli hanya ketika perubahan disimpan. Riwayat memuat maksimal 20 langkah dengan kanvas yang sama. Mengganti atau melepas sumber gambar mengosongkan riwayat. Pembatalan mempertahankan versi tersimpan sampai foto dihapus atau tab dimuat ulang.

## Rencana dan daftar bawaan

Halaman /trips menggunakan lemari terotorisasi dari readAccountWardrobe atau konteks tamu. Kegagalan membaca akun menghasilkan status gagal. Trip berada di memori provider tab dengan pemilik akun atau null untuk tamu. Hanya ID, konteks, tujuan, tanggal, jumlah serta status dicatat. Navigasi dari lookbook dan stylist tidak menaruh item pada URL. Logout membersihkan rencana. resolveActivity memeriksa keberadaan dan kecocokan setiap kategori. packing menghitung berdasarkan ID serta menahan status selesai jika ada kegiatan yang belum lengkap. Tidak ada permintaan cuaca eksternal.

## Gravitasi pada potongan foto

Setelah deformasi kontur, settle.ts mengelompokkan titik yang berimpit pada batas UV dan membangun daftar sisi segitiga unik. Enam iterasi vertikal menerapkan gravitasi dan membatasi pemanjangan sisi dari bentuk awal. Bobot gerak berkurang di bahu atau pinggang. Jenis kain mengatur besar penurunan dan koreksi regangan. Bentuk dihitung ulang dari posisi istirahat saat ukuran tubuh atau bentuk berubah. Rotasi kamera tidak menambah penurunan. Ini perkiraan pada pose berdiri, tanpa tumbukan kain dinamis atau jaminan ukuran fisik.

Kandidat Sketchfab yang ditinjau untuk penggantian avatar meliputi [Daren](https://sketchfab.com/3d-models/daren-lod-man-character-682af9b4e83b4bcbba145b2596ba2abe) dan [Antony](https://sketchfab.com/3d-models/antony-lod-man-character-5d85c11507974daea2b9410c58ee23aa). Keduanya mencantumkan tekstur terpisah. Kontinuitas tubuh di balik pakaian belum terverifikasi. [Tommy](https://sketchfab.com/3d-models/tommy-character-rigged-cbc25603e8504bbabaece230c9470526) mencantumkan objek pakaian terpisah tetapi ditawarkan berbayar. Tidak ada aset dari ketiga kandidat yang dibundel.

## Wajah lokal

Foto depan opsional diperkecil di browser. MediaPipe Face Landmarker mendeteksi satu wajah dan titik 3D relatif. Posisi iris menentukan orientasi dan skala. Kedalaman relatif dan posisi titik hidung, bibir, pipi, rahang serta dagu mengubah geometri kepala dasar secara terbatas. Shader memadukan tekstur depan. Foto kedua opsional dari sudut tiga perempat memberi koreksi kedalaman setelah normalisasi kemiringan dan rotasi. Titik berpasangan dirata-ratakan. Tab hanya mempertahankan koreksi geometri dari foto kedua. Tekstur tetap dari depan dan bagian belakang tetap berupa model dasar. Foto tidak masuk database atau URL. Hapus wajah, logout dan reload melepas data sesi.

Saat instalasi, scripts/prepare-face.mjs menyalin runtime WASM dan mengambil model float16 versi 1 dari Google dengan verifikasi SHA-256. Aset publik hasil instalasi tidak masuk Git. Browser memuatnya dari origin aplikasi saat pengguna memilih foto. Pertahankan public/face-runtime pada deployment. Provider rekomendasi tetap nonaktif.

Masker lokal dari kontur MediaPipe memisahkan kulit, mata dan detail alis serta bibir. Shader mengurangi bayangan frekuensi rendah pada foto, membaurkan warna pipi ke tepi dan mengatur kekasaran area mata. Rambut belah tengah memakai sampel di atas dahi bila cukup gelap dan konsisten. Bentuk rambut dan mata mengikuti aset dasar. Tidak ada penyimpanan tambahan di server.

## Proporsi tubuh lokal

MediaPipe Pose Landmarker Lite float16 versi 1 memakai runtime WASM yang sama dengan wajah. Aset diambil saat instalasi dan diperiksa dengan SHA-256. Saat pemindaian, browser mendeteksi hingga dua pose dan menerima satu subjek. Lebar bahu berasal dari jarak landmark. Lebar pinggang dan pinggul memakai median sembilan irisan mask segmentasi di sekitar sumbu tubuh. Posisi pinggul terhadap tinggi siluet memperkirakan proporsi kaki. Rasio acuan adalah heuristik model, belum dikalibrasi terhadap pengukuran fisik.

Hasil awal dan koreksi disimpan di konteks tab. Foto dan mask tidak dikirim atau disimpan di database. Deformasi melintang dibatasi ±18% dan pergeseran panggul ±5% tinggi model. Kedalaman tetap memakai parameter manual. Pakaian dan tubuh memakai koordinat asal yang sama agar koreksi tidak menumpuk.

### Jatuh kain berdasarkan ukuran

Ukuran datar opsional menggantikan slider lebar dan panjang. Selisih dari templat, tinggi, proporsi hasil pindai dan berat manual mengatur kelonggaran, lipatan dan posisi kelim. Solver vertikal memakai posisi setelah deformasi tubuh. Preset bahan menggunakan beban dan kelenturan relatif. Ini simulasi pose statis tanpa tumbukan penuh atau kalibrasi ukuran pabrik.
