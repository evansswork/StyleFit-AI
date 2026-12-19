# StyleFit AI Design

## Arah visual

Beranda memasangkan judul editorial Unbounded dan Georgia dengan model berjaket di panggung kain biru malam. Tiga pilihan warna memperbarui jaket tanpa mengubah rotasi. Di HP, model berada di atas judul. Jaket, kemeja dan sneaker dapat diputar dengan sentuhan, mouse atau tombol panah. Hormati jeda dan reduced motion. Jika WebGL tidak tersedia, tampilkan gambar lokal dan sembunyikan pilihan warna.

Di studio, model berwajah tampil lebih dahulu dengan opsi manekin putih di atas panggung biru keabuan dengan garis lantai dan penanda tinggi. Panel biru gelap memakai warna #101521, teks terang, tipografi sistem, serta aksen #A1E6DD untuk pilihan dan tindakan utama. Tombol terpilih juga memiliki tanda centang atau status aksesibel. Gunakan bahasa Indonesia yang singkat dan tidak menghakimi bentuk tubuh.

Semua halaman memakai latar biru malam, aksen mint, judul Unbounded dan render pakaian studio. Pada HP, ikon navigasi tetap disertai teks. Halaman akun menampilkan jaket editorial. Panggung model memakai pencahayaan terpusat dan alas elips. Gerak mengikuti preferensi reduced motion.

## Alur pertama

1. Pilih **Studio 3D** atau **Unggah foto baju** untuk membuka manekin berpakaian. Di desktop, tubuh dan outfit di kiri, panggung di tengah, lemari di kanan. Pada HP, panggung tetap terlihat saat pengguna berpindah panel **Lemari**, **Tubuh**, dan **Outfit**.
2. Ubah tinggi dan berat lewat angka atau penggeser, ganti manekin dengan model berwajah, lalu putar dan perbesar. Angka awal adalah contoh. Jelaskan batas perkiraan visual dan masa simpan.
3. Pilih gambar untuk mengganti satu item. **Tambah** membuka dialog kategori, nama, dan warna. Pakaian baru masuk ke **Milikku** dan langsung dipakai kecuali kategorinya terkunci. Bagian kosong mendapat pakaian dasar netral. Item contoh dan pakaian dasar tidak menjadi milik pengguna.
4. **Lanjutkan pilihan ke stylist** membawa koleksi aktif beserta pilihan dan kunci. Ukuran tubuh tidak masuk URL. Navigasi **Coba stylist** membuka stylist langsung.
5. Saat 3D gagal, tampilkan pakaian yang dipilih dalam 2D dan sediakan percobaan ulang. Kontrol tubuh tetap tersedia untuk percobaan berikutnya.

## Kontrak demo dan penerusan pilihan

- Gaya awal: `casual` dan `smart-casual`; konteks awal: `tropical` dan `cool`. Keduanya adalah preset demo, bukan prakiraan cuaca langsung.
- Fixture memiliki identifier tetap untuk look dan item per slot. Gambar, label, dan harga ilustrasi berasal dari fixture yang sama agar tidak saling berbeda.
- Contoh penerusan: `/stylist?demo=1&style=casual&weather=tropical&top=tee-white&bottom=jeans-indigo&shoes=sneakers-white&locked=top`. Semua identifier adalah data contoh; top, bottom, shoes, dan outer hanya diterima jika ada pada fixture.
- Gaya, konteks, identifier item, dan nama slot terkunci diperiksa terhadap daftar yang didukung. Nilai tak dikenal dipulihkan ke default yang valid, tanpa menyalin data mentah ke tampilan.
- Item terkunci tidak boleh terbuka otomatis saat preset berubah. Bila pilihan baru tidak mungkin dipenuhi, pertahankan pilihan dan tampilkan alasan serta tindakan melepas kunci.
- T02 membuat halaman stylist demo yang menampilkan pilihan terbawa, bisa diedit, serta memberi hasil demo yang konsisten. Penyelesaian T01 saja belum memenuhi CTA L04.
- Aset awal memakai pakaian generik dari sumber berizin atau ilustrasi original. Catat asal dan izin tiap aset sebelum dipakai; foto aktor atau merek tidak dianggap bebas digunakan.

## Interaksi wajib

| Kontrol | Perilaku | Keadaan yang terlihat |
| --- | --- | --- |
| Pilihan gaya | Mengubah kombinasi sesuai preset | Pilihan aktif, nama look, dan preview baru |
| Pilihan cuaca | Menyesuaikan item atau cara styling | Konteks baru dan alasan adaptasi singkat |
| Ganti item | Mengganti satu bagian | Item baru; pilihan lain tetap konsisten |
| Pertahankan item | Mempertahankan item saat kombinasi berubah | Tombol dengan status terpilih dan akses keyboard |
| Lanjutkan pilihan ke stylist | Membuka alur berikutnya | Pilihan demo dipindahkan atau dijelaskan jika tidak didukung |

Motion berdurasi singkat dipakai untuk transisi keadaan. Hormati `prefers-reduced-motion`; fungsi serta informasi tetap tersedia tanpa animasi. Kontrol tidak hanya bergantung pada hover atau gerakan menyeret.

## Halaman aplikasi

| Rute yang ditargetkan | Tujuan |
| --- | --- |
| `/` | Galeri dan pemilih foto |
| `/studio` | Manekin, demo, foto dan lemari |
| `/stylist` | Kebutuhan dan rekomendasi |
| `/wardrobe` | Lemari serta edit atribut |
| `/inspirasi` | Drama, karakter, dan referensi |
| `/lookbook` | Outfit tersimpan dan wishlist |
| `/trips` | Rencana perjalanan dan packing |
| `/akun` | Preferensi, parameter tubuh, serta kontrol data |
| `/admin/inspirasi` | Pengelolaan oleh akun yang berwenang |

Rute tahap lanjut hanya diaktifkan ketika alurnya tersedia. Area publik menjelaskan visi produk tanpa memberi kesan fitur yang belum tersedia sudah bisa dipakai.

## Keadaan komponen

- Saat mencoba foto, panel kanan menampilkan foto depan, belakang, potongan, nama dan koreksi motif. Ukuran tubuh dan detail foto aktif berada di kiri. Pada HP pengguna menggulir panel di bawah manekin dan bisa membuka **Atur ukuran tubuh**. Tombol simpan, penjelasan masa simpan dan tombol batal harus mudah ditemukan.
- Kamera Detail kerah dapat kembali ke Seluruh tubuh dengan sudut yang sama. Sembunyikan penggaris saat kamera mendekat. Tampilkan pengaturan kerah hanya untuk kaus dan kontrol kancing bila ada kandidat pada kemeja.
- Pada editor foto, tampilkan pembanding model dasar dan hasil kontur sebelum preset kelenturan. Perubahan bahan dan ukuran tidak mengubah sudut kamera. Nonaktifkan kontrol bentuk pada model dasar dan pertahankan koreksi saat pengguna beralih kembali.
- Stylist memasangkan kolom input dengan papan outfit di desktop dan menumpuknya di HP. Status kategori lemari mengikuti gaya dan cuaca saat ini. Form memakai kategori pertama yang belum cocok sebagai pilihan awal. Pengaturan gaya dan cuaca tiap pakaian bisa dibuka bila perlu. Tombol buat kombinasi berada sebelum daftar item. Jika semua kategori sudah siap, tombol muncul sebelum form tambah pakaian. Tautan hasil serta kembali ke lemari memindahkan fokus ke judul tujuan. Contoh pakaian mengikuti gaya pilihan sampai ada outfit. Setelah kombinasi dibuat, pengguna dapat memilih alternatif yang tampil di preview. Hasil lama dibersihkan saat data yang mendasarinya berubah.
- Item pakaian memperlihatkan gambar, kategori, warna, status dimiliki, dan tindakan yang relevan.
- Hasil outfit memperlihatkan kombinasi, alasan, kebutuhan tambahan, serta visual yang tersedia. Harga belum diketahui ditulis apa adanya.
- Form memiliki label, satuan, validasi dekat field, dan data yang tetap ada setelah kegagalan yang dapat dipulihkan.
- Area kosong membantu tindakan berikutnya. Loading nyata menunjukkan proses; error memberi cara mencoba lagi atau memakai jalur manual.
- Gambar gagal memiliki fallback yang informatif. Kegagalan 3D mempertahankan rincian outfit 2D.
- Pilihan yang terkunci memiliki indikator teks atau state aksesibilitas, bukan warna saja.

## Aksesibilitas dan bukti visual

Gunakan elemen semantik, focus terlihat, label yang terhubung, alt text yang menjelaskan item, dan area sentuh minimal 44 px untuk kontrol utama. Uji desktop serta lebar 360 px dan 390 px tanpa isi penting terpotong. Konten dinamis diumumkan seperlunya tanpa memindahkan fokus secara mengejutkan.

Sebelum menyerahkan perubahan UI, coba tugas L01 sampai L06 pada PRD, U20 dan U21 pada TESTING, serta skenario fitur terkait. Simpan bukti screenshot atau rekaman tanpa data pribadi jika alat tersedia. Jangan menyebut aksesibilitas atau performa sudah lulus berdasarkan inspeksi kode saja.

## Inspiration explorer

Use the shared header, Unbounded headings and midnight blue panels. The search accepts a drama or inspiration title. An empty result links into the wardrobe stylist. The example uses wardrobe renders tinted to match the suggested top. Each card separates the show title, the editorial styling note, and its source link. The handoff shows the selected inspiration and preserves the wardrobe during client-side navigation.

## Preview avatar

Pada stylist, mode **Avatar 3D** tersedia ketika ada kombinasi atau pilihan demo. Label model serupa muncul di bawah avatar. Kontrol rotasi, zoom, dan proporsi memakai slider berlabel dan bisa dijalankan lewat sentuhan atau keyboard. Jika ada outer, kotak centang menyembunyikan lapisan itu hanya dari preview. Mode 2D bisa dipilih kapan saja dan muncul kembali otomatis jika 3D gagal dimuat.

**Detail wajah** dan **Detail celana** mendekatkan kamera ke bagian yang dipilih. Saat pengguna mencoba satu pakaian contoh, kamera tetap pada sudut yang sama. Kredit aset avatar tersedia di bawah pratinjau.

Di ruang coba demo, **Bandingkan scan sepatu** memperlihatkan tiga tampak sumber. Pemilihan tampak mengarahkan kamera 3D ke detail sepatu. Tombol perbandingan menukar model serupa dengan scan yang bersumber dari satu SKU dan mengikuti kunci sepatu. Jika scan gagal, template tetap tersedia dengan tombol untuk mencoba lagi.

Panel **Panduan ukuran sepatu** tampil di bawah preview demo dan bekerja di mode 2D. Pengguna memilih SKU dan mengisi panjang kaki yang lebih panjang dalam sentimeter. Tampilkan acuan EU dan UK beserta sumber. Jika ukuran berada di antara dua baris, tampilkan kedua opsi. Perubahan input atau SKU menghapus hasil sebelumnya.

**Layering musim dingin** menampilkan tiga pilihan kumulatif di atas avatar. **Dasar** melihat kemeja, **Tengah** menambahkan rompi, dan **Luar** menambahkan jaket. Detail lapisan mendekatkan kamera ke badan atas tanpa menggeser sudut rotasi. Jika WebGL gagal, tampilkan daftar tiga lapisan dan pertahankan ilustrasi outfit sebelumnya.
- Kartu pakaian berfoto di Milikku menyediakan aksi Edit dan Hapus foto, terpisah dari Pakai dan Lepas. Kamera detail mengikuti kategori yang diedit.

## Perjalanan

Halaman /trips menampilkan tujuan, jumlah item unik, total bawaan dan progres packing. Di desktop, form kegiatan berada di kiri dan jadwal serta daftar packing di kanan. Di HP tersedia tautan lompat ke tiga bagian tersebut. Foto hanya muncul jika masih ada di tab. Tampilan cetak memakai teks dan status barang tanpa kontrol edit atau foto.
