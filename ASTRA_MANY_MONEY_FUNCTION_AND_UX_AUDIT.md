# Audit Many Money | Uang masuk Desember untuk dipakai Januari

29 Desember 2026 | Versi 1.0.0 | Git `9a9e3e2` | Audit fungsi, tampilan, dan tipografi

**Keputusan utama.** Pertahankan 28 Desember sebagai tanggal uang masuk. Tambahkan pilihan **“Pakai untuk Januari 2027”** dan nominal yang disisihkan saat mencatat atau mengedit pemasukan. Tampilkan dana itu di rencana Januari sejak hari transfer. Pada 1 Januari, dana siap dipakai tanpa mencatat gaji kedua.

Ada dua masalah yang bisa tampak sama. Gaji yang benar-benar dicatat sebagai **Pemasukan** sudah masuk saldo Bank lintas bulan, tetapi layar Januari hanya menampilkan selisih arus kas Januari. Sebaliknya, kalimat **“terima transfer gaji 3 juta ke bank”** bisa tersimpan sebagai **Bank ke Bank** dengan perubahan saldo nol. Perubahan tampilan saja akan menyisakan masalah kedua.

**Prioritas produk** adalah memisahkan saldo rekening, arus kas dan uang yang bisa dibelanjakan. **Prioritas sebelum rilis** adalah mencegah nominal salah, catatan tak terlihat, dan data tertimpa. Polesan visual paling berguna dimulai dari nama angka dan periode yang sedang dibaca.

## 1. Bukti kasus utama

Uji di Chrome pada 29 Desember, zona waktu Kairo. Gunakan data kosong, saldo awal nol, IDR, dan satu pemasukan Bank Rp3.000.000 pada 28 Desember 2026. Anggaran belum diatur. Pindah ke Januari dengan panah kanan.

| Langkah | Hasil yang terlihat | Arti bagi pemakaian harian |
|---|---|---|
| Buka Harian Desember | Saldo Periode Rp3.000.000, 100% tersisa | Tidak ada cara menandai bahwa seluruh uang sudah untuk Januari. |
| Buka Harian Januari 2027 | Saldo Periode Rp0, Masuk Rp0, Keluar Rp0, daftar kosong | Arus kas Januari memang nol. Dana untuk Januari juga tak terlihat. |
| Buka Ringkas Januari | Limit Rp0, terpakai Rp0, 0%, ada penanda Hari ini | Belum ada batas. Hari pengujian masih di Desember. |
| Pindah ke Statistik lalu Anggaran | Kembali ke Desember, sisa Rp0 | Periode berpindah tanpa diminta. Tidak ada hubungan antara dana masuk dan batas belanja. |
| Buka Aset | Bank dan kekayaan bersih Rp3.000.000 | Uang tercatat. Menambah pemasukan lagi pada 1 Januari akan menggandakan saldo. |
| Tambah pengeluaran Bank Rp120.000 bertanggal 2 Januari pada data uji, set `monthStartDay` ke 28 | Januari menunjukkan −Rp120.000. Aset sudah turun ke Rp2.880.000 pada 29 Desember | Transaksi masa depan sudah mengubah saldo hari ini. Hari awal 28 tidak mengubah pengelompokan. |

**Uji pembanding.** Dengan saldo awal Tunai Rp450.000 dan batas bulanan Rp450.000, Harian Januari tetap Rp0, sedangkan Anggaran Januari menampilkan sisa Rp450.000. Batas Januari diubah menjadi Rp700.000. Setelah kembali ke Desember, batas Desember juga Rp700.000. Anggaran hanya mengenal satu angka per kategori untuk semua periode. Jadi Januari bisa menampilkan batas lama sekalipun belum ada dana yang disiapkan.

### Mengapa hasilnya seperti ini

Rujukan file di bawah relatif terhadap `src/`, kecuali jika disebutkan lain. Nomor baris mengikuti versi yang diaudit.

| Bagian | Bukti kode | Dampak |
|---|---|---|
| Tanggal dan alokasi | `types.ts:65–96`, `components/TransactionModal.tsx:351–388,700–723` | Hanya ada `date` dan `time`. Tidak ada periode tujuan, nominal yang disisihkan, status rencana, atau sumber dana pos. |
| Saldo rekening | `store/useMoneyStore.tsx:243–261` | Saldo awal ditambah semua mutasi sepanjang waktu. Dua sisi transfer dihitung. Belum ada batas tanggal saldo. |
| Angka utama | `views/TransaksiView.tsx:122–192,478–525` | `totals.net` berasal dari pemasukan dikurangi pengeluaran setelah filter. Saldo awal dan sisa sebelumnya tidak masuk. Tab Bulanan malah memakai seluruh tahun. |
| Siklus | `types.ts:126–127`, `data/seed.ts:58–59` | `monthStartDay = 1` dan `carryOverBalance = true` ada di awal. Pencarian di sumber tidak menemukan pemakai dalam perhitungan atau kontrol pengaturan. |
| Anggaran | `store/useMoneyStore.tsx:326–341`, `views/StatistikView.tsx:226–240,605–645,787–829` | Kunci pembaruan hanya `categoryId`, termasuk `total`. Sisa berasal dari batas dikurangi pengeluaran. Tidak ada buku alokasi. |

**Yang masih aman dilakukan di versi sekarang.** Catat kiriman dari luar satu kali sebagai Pemasukan ke Bank, simpan tanggal asli, beri judul “Dana Januari 2027”, lalu cocokkan dengan mutasi rekening. Periksa Aset sambil memperhitungkan transaksi bertanggal mendatang. Memo bisa menyimpan rincian pembagian sementara. Judul dan memo tidak menahan dana. Menyetel batas saat membuka Januari akan ikut mengubah angka bulan lain.

## 2. Perilaku yang disarankan

### Satu alur untuk gaji yang datang lebih awal

1. Pilih **Pemasukan** lalu **Bank**. Isi Rp3.000.000 dan **Diterima 28 Des 2026**.
2. Di bawah tanggal tampilkan **Untuk anggaran** dengan pilihan **Periode ini**, **Januari 2027**, **Pilih periode**, dan **Bagi dana**. Tampilkan rentang tanggal di bawah nama periode. Pilihan awal mengikuti periode tanggal terima. Jangan menebak dari tanggal 28 saja.
3. Pilih Januari. Sebelum simpan, tampilkan **Bank bertambah Rp3.000.000** dan **Disiapkan untuk Januari Rp3.000.000**. Beri pilihan membagi ke pos sekarang atau nanti.
4. Setelah disimpan, baris transaksi Desember memuat **Untuk Januari**. Rencana Januari menampilkan **Dari gaji 28 Des** yang membuka transaksi asal. Tombol **Ubah pembagian** tersedia dari kedua arah.
5. Pada 1 Januari penanda berubah dari **Disiapkan** menjadi **Tersedia**. Pembukaan aplikasi beberapa kali tidak membuat transaksi tambahan.

Contoh berikut memakai bulan kalender, seluruh gaji untuk Januari, dan pengeluaran Rp120.000 yang baru dibukukan pada 2 Januari. Dana siap pakai mencakup dana dalam pos yang masih boleh dibelanjakan.

| Saat dilihat | Saldo Bank aktual | Arus kas bersih bulan yang berjalan | Dana Januari yang tersisa | Bisa dipakai di bulan berjalan |
|---|---:|---:|---:|---:|
| 28 Des setelah transfer | Rp3.000.000 | +Rp3.000.000 | Rp3.000.000 disiapkan | Rp0 |
| 1 Jan sebelum belanja | Rp3.000.000 | Rp0 | Rp3.000.000 tersedia | Rp3.000.000 |
| 2 Jan setelah makan | Rp2.880.000 | −Rp120.000 | Rp2.880.000 tersedia | Rp2.880.000 |

**Bila hanya sebagian untuk Januari**, sisihkan Rp2.400.000 dan biarkan Rp600.000 untuk Desember. Bagi Rp2.400.000 menjadi Kos Rp1.200.000, Konsumsi Rp800.000, Transport Rp250.000 dan Belum dibagi Rp150.000. Setelah makan Rp120.000, pos Konsumsi tersisa Rp680.000 dan total bagian Januari Rp2.280.000. Contoh ini menganggap Rp600.000 sudah habis di Desember. Jika masih tersisa, tampilkan sebagai saldo bebas bawaan tersendiri.

### Tiga aturan yang perlu dipisahkan

| Kebutuhan | Aturan yang disarankan | Batas yang harus dijaga |
|---|---|---|
| Saldo rekening lintas bulan | Saldo penutup menjadi dasar saldo berikutnya. Hitung dari saldo awal bertanggal dan mutasi yang sudah terjadi. | Tidak pernah menambah transaksi pendapatan hanya karena bulan berganti. |
| Sisa uang bebas dan sisa pos | Dana bebas yang belum dipakai tetap ada. Setiap pos boleh membawa sisa atau mengembalikannya ke Belum dibagi. | Pos Kos yang tersisa Rp100.000 hanya masuk ke satu tempat. Batas belanja yang belum terpakai tidak otomatis menjadi uang. |
| Periode gajian | Satu pengaturan hari awal untuk rencana rutin. Tetap sediakan alokasi manual per pemasukan. | Memindahkan awal siklus seluruh buku hanya untuk satu gaji akan ikut menggeser transaksi lain. |

Gunakan **tanggal transaksi** untuk mutasi, laporan kas dan rekonsiliasi. Gunakan **periode tujuan** untuk uang yang dicadangkan. Tanggal efektif anggaran mengikuti awal periode tujuan, kecuali ada kebutuhan nyata untuk tanggal pelepasan khusus. Untuk pengeluaran biasa, gunakan siklus yang mencakup tanggal belanja. Pembayaran di muka dari pos periode mendatang perlu pilihan eksplisit dengan pratinjau dampaknya.

### Siklus dan pergantian tahun

- Tawarkan **Bulan kalender**, **Mulai tanggal 25**, **Mulai tanggal 28**, dan **Pilih tanggal**. Tampilkan contoh rentang sebelum menyimpan. Gunakan nama bulan akhir untuk siklus lintas bulan, misalnya **Januari 2027, 25 Des 2026 – 24 Jan 2027** atau **28 Des 2026 – 27 Jan 2027**.
- Hitung interval dari awal sampai sebelum awal berikutnya dalam tanggal lokal. Tanggal 24 Des masih di periode lama jika awalnya 25. Tanggal 25 Jan sudah membuka periode berikutnya. Kalender tetap menampilkan tanggal asli dengan arsiran rentang aktif.
- Untuk tanggal 29–31, gunakan hari terakhir bila bulan lebih pendek. Hitung setiap batas dari hari pilihan asli. Dengan awal 31, batas berikutnya 28 Feb 2027 lalu 31 Mar 2027. Pada 2028 gunakan 29 Feb. Hindari pergeseran permanen ke tanggal 28.
- Saat pengaturan berubah, pratinjau tanggal transisi. Terapkan mulai periode terbuka berikutnya. Simpan rentang lama dan buat periode peralihan pendek bila perlu agar tidak ada hari ganda atau terlewat. Perhitungan ulang riwayat harus menjadi tindakan tersendiri.
- Biarkan laporan kalender dan siklus anggaran dibuka berdampingan dengan nama rentang jelas. Gaji 28 Des pada siklus 28–27 sudah masuk rencana Januari. Jangan menggesernya lagi ke Februari secara otomatis.

## 3. Temuan fungsi lain, menurut dampak

**P0** berarti nominal bisa salah, uang tak terlihat atau data bisa tertimpa. **P1** berarti keputusan harian atau perencanaan bisa keliru. **P2** berarti alur lebih lambat atau sulit dipahami. Label **Uji** berarti terulang di formulir atau fungsi lokal. **Simulasi** memakai layanan tiruan. **Kode** berarti jalurnya terlihat di sumber dan belum diuji sampai tuntas di perangkat.

### P0 | Nominal dan jenis transaksi

**Uji.** Hasil berikut memakai akun dan kategori bawaan. Baris Catatan memakai fungsi yang juga dipakai untuk suara. Hasil parser adalah usulan sebelum simpan. Baris bertanda tersimpan diperiksa di data lokal.

| Masukan | Hasil sekarang | Perilaku yang dibutuhkan |
|---|---|---|
| Kolom Nominal IDR `25.000` | Tersimpan 25 | Tampilkan dan simpan Rp25.000. |
| Kolom Nominal IDR `1.500.000` saat edit | Form tetap terbuka tanpa alasan | Terima pemisah ribuan yang benar atau tampilkan kesalahan di kolom. |
| Kolom Nominal EGP `12,50` | Tersimpan 1.250 EGP | Baca 12,50 EGP atau minta konfirmasi. Jangan hilangkan koma. |
| Catatan `terima transfer gaji 3 juta ke bank` lalu Terapkan dan Simpan | Tersimpan Bank ke Bank. Masuk Rp0 dan saldo tetap Rp0 | Pemasukan dari luar ke Bank. Wajib bedakan kiriman masuk dengan pindah antar rekening sendiri. |
| `uang saku 3 juta` | Draf pengeluaran | Minta konfirmasi arah uang jika maknanya belum jelas. |
| `gaji 3.000.000` | Draf 3.000 | Baca seluruh kelompok ribuan menjadi 3.000.000. |
| `gaji 3 juta 28 desember` | Draf 28 | Pisahkan tanggal dari angka uang. Tanyakan tahun bila ambigu. |
| `transfer dari bank ke tunai 50rb` | Sumber Tunai, tujuan tidak dihasilkan parser | Kenali Bank sebagai sumber, Tunai sebagai tujuan. |
| `spp 100rb` dan `air pdam 125rb` | Transport dan Konsumsi | Utamakan kata utuh dan frasa spesifik agar masuk Edukasi dan Kebutuhan. |
| Teks struk `TOTAL EGP 12.5` dan `TOTAL EGP 0.75` | 125 dan tanpa nominal | Terima satu angka desimal dan pecahan di bawah 1 EGP. |
| Teks struk `31/02/2027` | Menghasilkan `2027-02-31` | Tolak tanggal yang tidak ada. |

Contoh yang sudah benar di parser cepat adalah `kopi 25rb`, `kopi 25.000` dan `gaji 1,5jt`. Teks struk `TOTAL Rp 1.500.000` juga terbaca tepat. Pertahankan sebagai uji pembanding.

**Akar masalah.** `components/TransactionModal.tsx:19–31,135–143,351–369,649–658` membersihkan input seperti ekspresi kalkulator, membuang koma dan menganggap titik sebagai desimal. `utils/smartParser.ts:226–264,282–372` memilih angka valid terakhir, mendahulukan kata transfer, mencocokkan akun berdasarkan urutan daftar dan menghapus nama mata uang dari judul. `utils/smartParser.ts:421–443,525–543` memakai aturan berbeda untuk struk.

**Perbaikan.** Satukan pembacaan nominal di formulir, saldo awal, anggaran, pengulangan, teks dan struk. Pisahkan mode kalkulator. Simpan satuan terkecil berupa bilangan bulat, misalnya 1.250 satuan untuk 12,50 EGP. Tampilkan hasil yang akan disimpan dengan mata uang dan arah uang. Jika ada dua kemungkinan, minta pilihan. Validasi lagi saat menyimpan. Wajib ada dua rekening aktif yang berbeda untuk transfer. Jika hanya ada satu, tawarkan tambah rekening. Sediakan biaya transfer sebagai pengeluaran terkait.

### P0 | Koreksi bisa membuat catatan menghilang

**Uji.** Edit lewat Harian berfungsi. Mengosongkan tanggal lalu menyimpan Rp50.000 membuat daftar Desember kosong, sementara Aset menjadi −Rp50.000. Data masih berisi `date: ""`. **Kode.** Kalender juga membuka editor. Formulir hanya memeriksa nominal positif. Tanggal kosong jatuh ke tahun 1900 saat dibaca oleh `parseISODate`. Hapus transaksi langsung menghapus baris. Tidak ada pembatalan setelah tersimpan.

- Periksa tanggal nyata, akun sumber, kategori yang cocok, tujuan dan nominal di satu pintu untuk tambah, edit, impor dan pemulihan. Kumpulkan catatan lama yang gagal pemeriksaan di **Perlu diperiksa**, lengkap dengan nilai asli.
- Sebelum mengubah gaji Rp3 juta yang sudah dialokasikan penuh menjadi Rp2,5 juta, tampilkan **Kurang Rp500.000 untuk Januari** dan minta penyesuaian. Simpan transaksi dan pembagiannya sekaligus. Bila gaji dihapus, tampilkan pos terdampak dan cara menutup kekurangannya. Pertahankan pengeluaran yang sudah terjadi.
- Setelah pindah tanggal, tampilkan **Dipindahkan ke Januari** dan **Lihat transaksi**. Sediakan **Urungkan** untuk hapus, konfirmasi jika ada kaitan, dan riwayat koreksi untuk periode yang ditutup.

Bukti di `views/TransaksiView.tsx:595,758`, `components/TransactionModal.tsx:80–110,343–391,532–545`, `utils/format.ts:86–89` dan `store/useMoneyStore.tsx:268–282`.

### P0 | Hapus, pulihkan dan sinkronkan data

| Bukti | Risiko nyata | Perubahan yang didahulukan |
|---|---|---|
| **Uji** Hapus Bank yang punya gaji dan transfer. Gaji kemudian terbaca “Gaji / Tunai” dan transfer menjadi “Akun → Tunai”. | Transaksi tetap menunjuk ID lama, rekeningnya hilang dari Aset. Kategori yang dihapus juga bisa meninggalkan pos dan jadwal tanpa induk. | Arsipkan akun dan kategori yang pernah dipakai. Tampilkan nama historis, blokir hapus permanen bila ada kaitan, sediakan pemindahan dengan rincian dampak. |
| **Uji** Tekan “Kosongkan Semua Transaksi”. Memo dan anggaran uji hilang, tagihan kartu kembali nol. **Kode** Akun, kategori dan jadwal juga direset. | Label tombol menjanjikan cakupan lebih sempit dari tindakan sebenarnya. | Pisahkan hapus transaksi dari reset seluruh buku. Cantumkan jumlah tiap data, buat salinan pemulihan dan minta konfirmasi. |
| **Uji** Impor `{"transactions":[]}` diterima. Anggaran hilang, saldo awal Tunai kembali nol, pengenalan awal aktif lagi. | Berkas yang kurang lengkap dapat mengganti seluruh buku. | Validasi versi, isi, relasi dan mata uang. Tampilkan perbandingan sebelum impor. Pulihkan salinan sebelumnya jika proses gagal. |
| **Kode** Kunci v7 dihapus sebelum v8 dibaca. Gagal membaca JSON dapat menghasilkan data awal yang ditulis kembali. Kegagalan menulis lokal diabaikan. | Riwayat lama atau perubahan terakhir berisiko hilang tanpa pemberitahuan. | Baca dan simpan salinan mentah dahulu. Blokir penulisan saat pembacaan gagal. Tampilkan status belum tersimpan dan pilihan ekspor. |
| **Simulasi** Pembacaan awal ditunda 1.550 ms. Sebelum sekitar 1.100 ms sudah ada percobaan unggah gaji lokal. Data dari layanan tiruan yang kosong kemudian mengganti daftar lokal. | Perangkat lama dapat menimpa data baru, atau perubahan lokal lenyap saat hasil unduhan tiba. | Selesaikan pemuatan dan bandingkan revisi sebelum unggah. Simpan perubahan yang tertunda. Tolak penulisan atas revisi lama dan sediakan pilihan gabung. |
| **Simulasi** Saat penyimpanan mengembalikan galat, “Tersinkron ke Supabase” dan “Gagal sync” muncul bersamaan. | Pengguna mengira data sudah aman untuk pindah perangkat. | Kembalikan hasil sukses atau gagal dari `syncNow`. Tampilkan waktu sukses terakhir, perubahan tertunda dan tombol coba lagi. |
| **Kode** Satu kunci lokal digunakan bersama. Keluar hanya mengubah sesi. Seluruh pengaturan termasuk PIN ikut dalam JSON dan data sinkronisasi. | Riwayat akun lama dapat tertinggal di mode tamu. Salinan buku membawa PIN. | Pisahkan data tamu dan tiap akun. Saat masuk, tawarkan impor data tamu secara eksplisit. Keluarkan PIN dari salinan dan pisahkan kunci perangkat dari isi buku. |

Rujukan di `store/useMoneyStore.tsx:22–72,132–230,295–314,377–426,450–459`, `views/AsetView.tsx:256–272`, `views/TransaksiView.tsx:589–608`, `views/LainnyaView.tsx:122–131,235–271,643–664,792–815,893–958` dan `App.tsx:33,139–154`. Simulasi hanya menguji urutan tindakan aplikasi. Belum ada bukti kehilangan data pada server nyata.

### P1 | Batas belanja, periode dan filter saling memengaruhi

| Uji atau jejak kode | Dampak | Perbaikan |
|---|---|---|
| **Uji** Belanja Rp1.275.000, batas Rp1.000.000. Anggaran menampilkan Rp0 dan 100%. | Sama dengan tepat habis. Selisih Rp275.000 tersembunyi. | Tulis **Lewat Rp275.000** dan **127,5%**. Batasi panjang batang saja. Bedakan Belum diatur, Habis dan Lewat. |
| **Uji** Isian total Rp700.000 dan pos Konsumsi Rp900.000 langsung tersimpan sebelum editor ditutup. | Tidak ada peringatan atau cara membatalkan salah ketik. | Gunakan draf dengan Simpan dan Batal. Bedakan target belanja dari dana yang benar-benar dialokasikan. Tampilkan kekurangan dan sisa yang belum dibagi. |
| **Uji** Dalam contoh belanja tadi, cari “Kopi” lalu tutup pencarian. Ringkas menjadi 3% dan Rp25.000. Seluruh hasil berasal dari Kartu, tetapi diberi nama “Pengeluaran Tunai & Bank”. | Kelebihan belanja hilang dari ringkasan hanya karena pencarian. Ekspor dari Ringkas juga mengikuti filter. | Pisahkan ringkasan seluruh periode dari subtotal hasil. Tampilkan penanda pencarian aktif, hapus semua filter, nama akun yang sesuai dan jumlah baris sebelum ekspor. |
| **Uji** Transfer Bank ke Tunai Rp200.000. Di filter Aset, Tunai bertanda kosong dan hasilnya tanpa transaksi. | Penerima tidak bisa menelusuri dana masuk. | Cocokkan kedua sisi. Tampilkan mutasi masuk di penerima dan keluar di sumber. Total seluruh rekening tetap netral. |
| **Uji** Mingguan masih memuat belanja 18 dan 28 Desember sekaligus. **Kode** Periode dan Ringkasan juga jatuh ke bulan penuh. | Pilihan rentang tidak sesuai isinya. Panah Mingguan melompat sebulan. | Gunakan satu fungsi untuk menentukan rentang dan langkah navigasi. Tambahkan pemilih tanggal awal dan akhir. Sembunyikan pilihan yang belum berfungsi. |
| **Kode** Tren memakai total setahun dan grafik enam bulan. Batang nol tetap setinggi 8%. Tahunan membandingkan belanja setahun dengan satu batas bulanan. | Angka atas dan grafik tidak mewakili rentang yang sama. | Hitung semua bagian dari rentang yang tertulis. Jumlahkan batas setiap periode relevan atau tampilkan anggaran hanya di satu siklus. Nol harus kosong. |
| **Uji** Saat melihat Januari, tombol tambah utama menawarkan 29 Desember. **Kode** Tambah di detail kalender memakai tanggal pilihan, tetapi ganti bulan tidak membersihkan pilihan lama. | Catatan baru bisa muncul di bulan lain. Sel bulan tetangga terlihat kosong karena daftar sudah difilter. | Pertahankan tanggal terpilih bersama periode. Bedakan **Catat hari ini** dari **Rencanakan untuk Januari**. Ketuk tanggal tetangga untuk berpindah bulan. |

Bukti di `App.tsx:117–137,286–350`, `views/TransaksiView.tsx:111–165,281–290,329–367,410–469,679–748,871–925,1105–1115,1293–1368` dan `views/StatistikView.tsx:41–85,192–207,226–235,297–395,558–645,723–745,787–829`.

### P1 | Mata uang, kartu dan kebiasaan harian

**IDR dan EGP. Uji.** Ganti mata uang utama dari IDR ke EGP. Gaji Rp3.000.000 tampil sebagai E£ 3,000,000. Tidak ada kurs. `sarapan 10 le` menghasilkan angka 10 tanpa kode mata uang. CSV mengambil kode global saat ekspor. Risiko menjadi P0 jika dua mata uang sudah tercampur.

- Langkah pertama yang aman adalah satu mata uang per buku. Setelah ada nilai uang, pisahkan bahasa dan format angka dari mata uang buku. Tawarkan buku EGP terpisah atau koreksi satuan yang disengaja dengan pratinjau. Tandai masukan yang menyebut LE saat buku IDR.
- Jika dua mata uang memang dipakai bersamaan, simpan mata uang per akun dan nilai asli per transaksi. Transfer lintas mata uang memerlukan nominal keluar dan diterima, biaya, tanggal dan kurs yang disepakati. Contoh uji buatan, Rp300.000 keluar, E£900 masuk, biaya Rp5.000 terpisah. Saldo sumber turun Rp305.000, tujuan naik E£900, hanya biaya masuk pengeluaran. Tanpa kurs laporan, tampilkan dua subtotal.
- `utils/format.ts:34–65,133–164` memisahkan opsi simbol dan desimal. `views/TransaksiView.tsx:1156,1187,1195,1331` mengirim `dec` sebagai argumen simbol. `components/TransactionModal.tsx:872` memakai format Indonesia untuk saran meski mata uang berbeda. Gunakan opsi bernama dan satu penyaji uang. Lihat juga `views/LainnyaView.tsx:572–603` dan `types.ts:65–96`.

**Kartu dan saldo awal. Uji.** Satu belanja Kartu Rp25.000 ditambah tagihan manual Rp25.000 untuk belanja yang sama menghasilkan liabilitas Rp50.000. Baris kartu hanya menampilkan Tagihan Rp25.000 dan Belum Rp0. Aplikasi tidak tahu apakah tagihan itu utang tambahan atau transaksi yang sama. Hitung tagihan dari buku kartu, pisahkan utang awal bertanggal, dan catat pembayaran sebagai pemindahan rekening. Buat rincian mutasi dan tindakan **Cocokkan saldo**. Mengubah saldo awal setiap kali ada selisih menyulitkan penelusuran. Bedakan **Masuk kekayaan bersih** dari **Bisa dipakai untuk anggaran** agar tabungan, investasi dan utang tidak otomatis menjadi uang belanja. Bukti di `views/AsetView.tsx:74–128,217–230,345–374`.

**Pengulangan. Uji.** Pilih Mingguan, tutup tanpa simpan, buka transaksi baru lalu simpan. Aturan mingguan ikut tersimpan. **Kode.** Pilihan frekuensi baru direset setelah simpan. Aturan bisa dibuat dan diaktifkan, tetapi tidak ditemukan proses pembuat transaksi jatuh tempo. Daftar menulis Bulanan untuk semua jadwal. Form di Menu menetapkan tanggal 1, akun pertama dan kategori pertama. Pengingat pukul 21.00 memeriksa aktivitas saat aplikasi berjalan, tanpa penjadwalan tagihan saat tertutup.

Reset draf setiap kali membuka form. Tampilkan frekuensi dan jatuh tempo sebenarnya. Awali dari daftar **Perlu dikonfirmasi**. Simpan tanggal mulai, frekuensi, akun, kategori, akhir jadwal dan kaitan transaksi. Gunakan pasangan unik ID aturan dan tanggal kejadian agar membuka ulang atau sinkronisasi tidak menggandakan tagihan. Sediakan lewati, ubah satu kejadian, atau ubah mulai periode ini. Lihat `components/TransactionModal.tsx:63–133,376–390,920–949`, `views/LainnyaView.tsx:671–729`, `store/useMoneyStore.tsx:357–371` dan `App.tsx:67–115`.

**Koreksi lain yang masih sulit. Kode.** Belum ada pengembalian dana terkait transaksi asal, pemecahan satu struk ke beberapa pos, atau pencarian lintas periode melalui tag. Refund dikenali sebagai pemasukan oleh parser sehingga belanja pos tidak berkurang. Tambahkan pengembalian sebagian yang menambah saldo dan mengurangi pemakaian pos, tanpa menaikkan gaji. Simpan rincian satu struk dengan jumlah tepat sama dengan total. Perluas pencarian ke akun, nominal, tag dan semua tanggal. CSV perlu mengutip nama kategori atau akun yang mengandung koma dan menyertakan ID, deskripsi, tag, mata uang asli serta periode alokasi. Ekspor alokasi terpisah agar satu gaji yang dibagi tidak menjadi dua baris pemasukan. Lihat `utils/smartParser.ts:209–224`, `views/TransaksiView.tsx:122–165` dan `utils/format.ts:139–164`.

## 4. UI dan tipografi yang membantu membaca uang

**Pertahankan** angka rata kanan, digit tabular, tanda plus dan minus di Harian, daftar per tanggal, serta tombol simpan yang tetap terlihat saat formulir digulir. Ketukan pada baris sudah membuka edit. Di layar 430 piksel judul panjang dan angka besar masih bisa terbaca bersama.

**Masalah yang paling terasa** adalah perhatian tertuju ke selisih kas 40 piksel, sementara pertanyaan “berapa yang masih bisa dipakai sampai gajian?” belum terjawab. Tampilan juga mengulang bentuk kapsul, panel bulat, ikon berwarna dan efek kaca, tetapi tidak punya pola khas untuk menjelaskan asal dan tujuan uang.

### Rancangan isi layar pertama

Contoh setelah belanja 2 Januari. Gunakan satu blok angka utama, garis pemisah ringan dan baris rincian yang bisa dibuka.

```text
Januari 2027                         Ubah
1–31 Jan

Bisa dipakai sampai 31 Jan
Rp2.880.000
Dari gaji 28 Des                Rp3.000.000
Sudah dipakai                     Rp120.000

Lihat pembagian dana                     >

Arus kas Januari
Masuk Rp0                 Keluar Rp120.000

2 Jan                            −Rp120.000
Makan                            −Rp120.000
Konsumsi, Bank
```

Pada 28 Desember, ganti judul angka Januari menjadi **Disiapkan untuk Januari**. Di Desember tampilkan **Rp3.000.000 disisihkan untuk Januari** di bawah jumlah yang bebas dipakai. Jika ada pos terkunci, tampilkan nilai yang dikecualikan dan cara menghitungnya. Jangan menjumlahkan saldo Bank dengan dana yang berasal dari Bank.

Gunakan pola **asal dana → periode → pos** sebagai ciri Many Money. Contoh di detail transaksi, **Gaji 28 Des → Januari → Kos Rp1.200.000**. Di daftar cukup tampilkan satu penanda **Untuk Jan 2027**. Di Anggaran, ketuk Kos untuk melihat sumber, pemakaian dan tindakan **Pindah dana**. Pemindahan antardua pos tidak mengubah saldo rekening.

### Temuan visual dan tindakan

| Prioritas dan bukti | Masalah yang terlihat | Arahan |
|---|---|---|
| P1, 320 piksel terang | “Rp” pindah ke baris sendiri pada Rp1.233.292.890. Judul “Kiriman uang saku Januari” tinggal “Kiriman …”. | Satukan simbol dan angka dengan spasi tak terputus. Sesuaikan ukuran angka utama hingga batas nyaman. Jika masih sempit, taruh kode mata uang di judul dan angka lengkap di bawah. Pindah nominal baris ke baris kedua sebelum memotong judul terlalu jauh. |
| P1, 360 piksel gelap | “Hari ini” terpecah menjadi dua baris di ujung kanan dan bertabrakan dengan batang. Muncul juga di Januari saat masih Desember. | Tampilkan penanda hanya untuk rentang aktif. Gunakan satu baris yang dibatasi tepi atau teks di luar batang, misalnya **3 hari tersisa** dengan definisi hari konsisten. |
| P1, Januari kosong | Rp0 masih punya garis merah pendek karena lebar minimum 3%. Pesan hanya mengarahkan ke tombol tambah, padahal dana sudah masuk Desember. | Hilangkan garis saat belum ada dasar persentase. Tulis **Belum ada transaksi Januari** dan tampilkan **Atur dana dari Desember** bila memang ada sumber yang belum dibagi. |
| P1, Anggaran | Pemasukan dan Pengeluaran tampak seperti dua sakelar aktif, tetapi kartu sisa selalu memakai pengeluaran. Ketika batas belum dibuat, angka nol memberi kesan dana habis. | Ganti sakelar dengan rincian Dana tersedia, Batas, Terpakai dan Sisa. Gunakan **Atur batas Januari** atau **Bagi dana** sesuai tugasnya. |
| P1, tambah transaksi | Pada 360 × 800, nominal, tanggal, akun dan kategori mendahului Catatan. Bagian bawah Catatan mendekati tombol simpan. Input cepat tersendiri banyak muncul lewat jalur mikrofon. | Tempatkan **Ketik cepat** dekat nominal. Pada Pemasukan, letakkan periode tujuan tepat setelah tanggal. Pindahkan tag, catatan panjang dan pengulangan ke rincian tambahan. Pertahankan tombol simpan dan pratinjau nominal. |
| P2, Harian dan navigasi | Lima subtab di samping empat tujuan utama. Label navigasi dan nilai kalender hanya 9,5 piksel. “Bulanan” membuka daftar setahun. Memo tetap memuat semua bulan. | Utamakan Harian, Kalender dan Anggaran. Sediakan **Rekap tahunan** di laporan, beri Memo lingkup tanggal yang jujur. Uji akses Anggaran sekali ketuk sebelum mengubah navigasi permanen. |
| P2, Statistik | Lingkaran satu warna memenuhi ruang walau hanya ada satu kategori. Angka pendek seperti 1.3M tidak cocok dengan cara membaca juta dan miliar dalam bahasa Indonesia. | Untuk satu kategori tampilkan nominal dan sisa pos. Untuk beberapa kategori gunakan batang terurut yang membuka transaksi. Gunakan **1,3 jt**, **25 rb** dan angka penuh saat diketuk. Beri tanda arah juga di detail Kalender. |
| P2, kategori dan pengaturan | Kategori buatan memakai ikon kotak abu-abu. Warna di grafik bisa berubah sesuai peringkat. Menu mencampur istilah teknis, bahasa Inggris dan Indonesia. | Simpan pilihan ikon dan warna per kategori. Pakai identitas itu di semua layar. Sederhanakan menjadi **Masuk dengan Google**, **Tersimpan di perangkat**, **Jumlah transaksi**, **Nilai**, **Batas**. |
| P2, bahasa dan konteks | Uji bahasa Inggris mengubah navigasi menjadi Transactions, Stats, Assets, tetapi Saldo Periode, Harian dan Masuk tetap Indonesia. “Nanti” pada saran anggaran menyimpan penolakan permanen. | Satukan kamus tanggal, menu, formulir dan pesan. Bedakan **Ingatkan lagi** dari **Jangan tampilkan lagi**. Gunakan satu istilah untuk rekening, pos dan pemasukan. |

Rujukan visual di `views/TransaksiView.tsx:44–50,478–535,595–632,678–775,882–905,939–951`, `views/StatistikView.tsx:102–118,297–355,373–399,548–645`, `components/TransactionModal.tsx:572–659,781–850,954–965`, `components/LiquidBottomNav.tsx:208–257,332–355`, `components/CategoryIcon.tsx:18–88`, `views/LainnyaView.tsx:625–635`, `utils/i18n.ts` dan `App.tsx:45–65,244–278`.

### Skala teks dan detail interaksi

Hitungan statis pada file TSX menemukan **22 ukuran berbeda** dalam 238 pemakaian kelas `text-[…px]`. Sebanyak 100 pemakaian di bawah 13 piksel. Ini hitungan kelas di kode, bukan jumlah teks yang tampil sekaligus. `index.css:66–78,121–124` sudah menyediakan digit tabular. Daftar font mencantumkan SF Pro dan Inter tanpa pemuatan font khusus di sumber yang diperiksa. Hasilnya bergantung pada perangkat.

Gunakan font sistem terlebih dahulu dan tetapkan peran berikut sebagai titik awal pengujian. Terapkan lewat variabel dan satuan relatif. Angka di tabel adalah ukuran acuan pada skala normal.

| Peran | Ukuran / tinggi baris | Bobot | Aturan |
|---|---:|---:|---|
| Dana utama | 30–36 / 34–40 | 700 | Digit tabular. Pakai ruang penuh. Jangan singkat saldo tanpa cara melihat angka lengkap. |
| Judul halaman | 24 / 30 | 700 | Satu hierarki di Aset, Anggaran dan Pengaturan. |
| Periode dan judul bagian | 17 / 23 | 600 | Rentang tanggal tepat di bawah nama periode. |
| Judul transaksi dan nilai | 16 / 22 | 500 dan 600 | Nilai di kanan. Tanda, simbol dan angka tetap satu kelompok. |
| Keterangan, tanggal dan status | 14 / 20 | 400–500 | Keterangan cukup kontras untuk menjelaskan asal dan tujuan uang. |
| Navigasi dan label pendek | 12 / 16 | 600 | Hindari nominal penting di ukuran ini. |

- **Kontras.** Perkiraan dari warna `index.css:3–59` pada kartu putih menghasilkan rasio sekitar 3,62 banding 1 untuk teks sekunder dan 1,96 untuk tersier. Teks tersier pada kartu gelap sekitar 3,00. Gunakan sasaran internal minimal 4,5 untuk teks kecil bermakna. Coba `#60616B` pada putih dan `#B7B7C2` pada kartu gelap, lalu ukur ulang hasil akhirnya termasuk transparansi. Hindari menurunkan opasitas kedua kalinya pada nominal.
- **Ruang.** Pertahankan tepi 16 piksel, jarak kecil 4–8, jarak antarbagian 20–24. Gunakan satu permukaan untuk daftar dan garis pemisah tenang. Kurangi efek kaca di navigasi agar nominal di belakangnya tidak tampak menembus. Panel filter dan anggaran perlu pembatas baris yang lebih lembut. Di layar lebar, uji dua kolom ringkasan dan rincian karena `App.tsx:212` membatasi isi hingga 430 piksel.
- **Akses.** `index.html` di akar proyek membatasi zoom. Lepas pembatas itu. Perbesar area sentuh tombol 32 piksel menjadi sasaran 44 piksel tanpa membesarkan semua ikon. Beri nama pembaca layar pada panah Statistik dan ikon tutup, tampilkan fokus keyboard, kelola fokus di dialog, dukung Escape dan pengurangan gerak. Pastikan angka negatif, transfer dan kelebihan anggaran bisa dibedakan tanpa warna. Uji ulang dengan teks 200%, papan ketik terbuka dan navigasi pembaca layar.

## 5. Daftar perbaikan kode paling berdampak

Urutan berikut memisahkan pengamanan data dari pengembangan fitur. Semua nama modul baru di bagian ini merupakan usulan. Belum ada perubahan produksi.

| Urutan | Perubahan dan lokasi | Syarat selesai |
|---|---|---|
| 1. Cegah nilai salah | Buat `utils/money.ts` dan validasi transaksi bersama. Hubungkan `TransactionModal`, `smartParser`, `AsetView`, `StatistikView`, `LainnyaView` dan store. | Semua contoh nominal di bagian 3 benar atau meminta konfirmasi. Tidak ada Bank ke Bank, tanggal kosong, akun hilang atau perubahan mata uang diam-diam. |
| 2. Amankan penyimpanan | Pisahkan baca, validasi, migrasi, simpan lokal dan sinkronisasi dari `useMoneyStore`. Tambah versi skema dan revisi buku. Tunda unggah saat memuat. | Salinan lama bisa dipulihkan. Impor rusak dan konflik tidak mengganti buku aktif. Hapus dan reset menjelaskan cakupan. |
| 3. Perbaiki angka hari ini | Buat `utils/ledger.ts` untuk mutasi dua sisi dan saldo per tanggal. Pisahkan transaksi rencana. Ubah judul lama menjadi **Arus kas bersih**. | Pengeluaran Januari tidak mengurangi saldo aktual Desember. Filter tidak mengubah saldo atau anggaran utama. |
| 4. Satukan periode | Buat `utils/periods.ts` untuk rentang, perpindahan, label dan hari berjalan. Simpan pilihan periode di `AppShell`. Gunakan di layar Transaksi dan Statistik, modal, statistik dan ekspor. | Periode tetap sama saat pindah tab. Kalender, 25–24, 28–27, Februari dan tahun baru lulus uji. |
| 5. Danai Januari | Tambah periode, alokasi dan batas per periode di `types.ts` serta store. Buat `utils/budget.ts`. Sediakan pemilihan periode dan pembagian dana di editor tambah maupun edit. | Gaji 28 Des terlihat sebagai dana Januari dan bisa dibagi. Januari tidak menambah gaji baru. Koreksi sumber memperbarui semua pos terkait. |
| 6. Selesaikan alur pos | Pakai hasil perhitungan yang sama di Ringkas dan Anggaran. Tambah pindah dana, sisa, defisit dan jejak transaksi. | Perubahan batas Januari tidak mengubah Desember. Dana yang sama tidak bisa disisihkan dua kali. |
| 7. Rapikan tugas harian | Kaitkan aturan berulang, koreksi, refund, pembayaran kartu dan ekspor dengan catatan sumber. Tambahkan pengujian otomatis. | Satu kejadian menghasilkan satu transaksi. Pembayaran kartu tidak dihitung sebagai belanja kedua. |
| 8. Tetapkan sistem tampilan | Buat komponen bersama untuk nominal, kepala periode, baris transaksi, status anggaran dan dialog. Rapikan `index.css` dan kamus bahasa. | Nominal dapat dibaca utuh di dua tema, ukuran sempit dan teks besar. Status kosong, lewat batas, gagal simpan dan filter aktif jelas. |

**Potongan pertama yang langsung menjawab keluhan** setelah pengamanan adalah satu pemasukan bertanggal asli, satu periode tujuan kalender, nominal penuh atau sebagian dan tampilan dana Januari di kedua layar. Gunakan struktur alokasi yang bisa menampung banyak baris sejak awal. Siklus khusus, perpindahan pos dan konversi mata uang dapat dikembangkan bertahap.

### Bentuk data dan aturan hitung

- `Account` menyimpan mata uang, tanggal saldo awal, nilai awal, status arsip dan keikutsertaan dalam anggaran. Tentukan saldo awal sebagai posisi sebelum mutasi pada tanggal mulai.
- `Transaction` mempertahankan `date` sebagai tanggal kejadian, nominal satuan terkecil, kode mata uang, status rencana atau dibukukan serta kaitan pengulangan atau refund bila perlu. Waktu simpan tetap terpisah. Jangan mengganti tanggal bank untuk memindahkan rencana.
- `BudgetPeriod` menyimpan ID tetap, awal, akhir eksklusif, kebijakan siklus dan status tutup. `BudgetLimit` memiliki kunci periode, pos atau total, dan mata uang. Pisahkan templat bawaan dari batas nyata yang sudah disimpan.
- `Allocation` menghubungkan sumber dana, periode tujuan, pos opsional, nominal dan mata uang. Sumber bisa berupa pemasukan atau saldo awal yang layak. Pelihara kaitan ke sumber saat memindahkan dana. Perpindahan pos mengurangi asal dan menambah tujuan dalam satu perubahan. Pengeluaran dibebankan sekali ke pos atau Belum dibagi. Hindari pengurangan ulang bila beban pos sudah dicatat terpisah.
- Gunakan satu fungsi perubahan untuk transaksi dan seluruh pembagiannya. Tolak nilai negatif, alokasi melebihi sumber, atau penggunaan uang yang sama di dua periode. Jika belanja sungguhan melebihi pos, tetap catat pengeluaran dan tampilkan kekurangan yang perlu ditutup. Dana masa depan yang terpakai harus terlihat sebagai kekurangan pendanaan.

| Angka | Cara menghitung untuk satu mata uang |
|---|---|
| Saldo per rekening pada tanggal tertentu | Saldo awal yang berlaku + pemasukan − pengeluaran + transfer masuk − transfer keluar sampai tanggal itu, hanya yang dibukukan. |
| Arus kas bersih | Pemasukan eksternal − pengeluaran bersih dalam rentang. Transfer internal seluruh buku bernilai nol. Untuk satu akun tampilkan juga mutasi transfer. |
| Dana pos tersisa | Sisa yang diteruskan + alokasi baru + pindahan masuk − pindahan keluar − belanja bersih pos. |
| Dana belum dibagi | Dana periode yang benar-benar didanai dikurangi bagian yang sudah diberikan ke pos dan belanja langsung dari dana bebas. |
| Sisa batas | Batas yang ditetapkan − pengeluaran bersih. Biarkan bertanda negatif bila terlampaui. Tampilkan terpisah dari dana tersedia. |

**Pemeriksaan silang.** Untuk buku kas sederhana, sisa dana bebas, dana di pos dan cadangan masa depan harus tepat sama dengan saldo kas yang masuk anggaran, termasuk defisit bertanda negatif. Saat ada kartu, sisihkan kewajiban pembayaran yang sudah terbentuk sekali saja. Rekonsiliasi tiap mata uang secara terpisah. Uang yang sudah menjadi cadangan Januari tidak boleh sekaligus masuk saldo bebas bawaan Januari.

### Migrasi tanpa mengarang riwayat

1. Salin data mentah v8 dan v7 yang masih tersedia sebelum menghapus atau menulis apa pun. Catat jumlah transaksi dan total mutasi per rekening. Versi yang sudah terhapus tidak bisa dijanjikan pulih.
2. Jalankan migrasi pada salinan. Pertahankan ID dan tanggal asli. Tanyakan mata uang bila riwayatnya meragukan. Tandai nominal tidak wajar, tanggal kosong dan akun hilang. Jangan otomatis mengalikan semua angka kecil dengan 1.000.
3. Pakai batas lama sebagai templat. Tampilkan periode lama sebagai **Batas lama, belum diverifikasi** bila perlu. Tidak ada bukti angka batas tiap bulan sebelum perubahan terakhir. Hindari membuat riwayat alokasi fiktif.
4. Pilih tanggal mulai penganggaran. Hitung saldo yang sudah ada sekali dan tawarkan pembagian. Jika gaji Desember sudah termasuk saldo pembuka Januari, alokasi gaji mengurangi bagian pembuka yang bebas dengan nilai sama. Jangan membuat sumber kedua.
5. Bandingkan jumlah catatan, saldo dan selisih sebelum mengaktifkan versi baru. Simpan hasil dan revisi secara utuh, uji pemulihan, baru lanjutkan sinkronisasi. Pengulangan migrasi tidak boleh membuat duplikat.

## 6. Uji penerimaan sebelum rilis

Daftar ini adalah target perbaikan. Hasil pengujian aplikasi saat ini tercantum di bagian 1, 3 dan 4.

| ID | Skenario | Hasil yang harus terlihat |
|---|---|---|
| A01 | Gaji 28 Des Rp3 juta sepenuhnya untuk Januari. Buka ulang pada 1 Jan. | Satu pemasukan di Desember, saldo Rp3 juta, pemasukan Januari nol dan dana Januari Rp3 juta. |
| A02 | Gaji dibagi Rp600 ribu dan Rp2,4 juta. Desember memakai Rp400 ribu. | Saldo Rp2,6 juta. Januari menunjukkan Rp2,4 juta disiapkan dan Rp200 ribu sisa bebas. |
| A03 | Pos tersisa Rp100 ribu. Coba teruskan lalu ulangi dengan kebijakan kembali ke dana bebas. | Total sama. Hanya tujuan yang berbeda. Defisit tidak hilang saat tutup periode. |
| A04 | Uji batas 24/25, 27/28, 31 Jan, akhir Feb 2027 dan 2028, akhir Mar dan pergantian tahun. | Setiap tanggal masuk tepat satu siklus. Ubah siklus tanpa menggeser riwayat tertutup. |
| A05 | Ubah tanggal, jumlah atau hapus gaji yang sudah didanai. Batalkan perubahan. | Pratinjau kekurangan tepat. Pembatalan mengembalikan transaksi dan seluruh alokasi. |
| A06 | Isi rencana belanja 2 Jan saat masih Desember, lalu konfirmasi pada 2 Jan. | Hanya proyeksi yang berubah di Desember. Saldo aktual turun sekali saat dibukukan. |
| A07 | Ubah batas Januari, cari Kopi, tutup pencarian, buka Statistik dan ekspor. | Batas Desember tetap. Anggaran penuh konsisten. Subtotal, cakupan dan jumlah baris ekspor jelas. |
| A08 | Pindah Bank ke Tunai, coba rekening sama dan rekening yang sudah diarsipkan. | Kedua sisi bisa ditemukan. Kekayaan bersih tetap. Tujuan tidak valid ditolak. |
| A09 | Jalankan seluruh tabel nominal, struk dan kalimat gaji di bagian 3. | Angka pratinjau, hasil simpan, hasil edit dan CSV identik termasuk satuan. |
| A10 | Belanja kartu Rp25 ribu, terbitkan tagihan yang sama, lalu bayar dari Bank. | Kewajiban awal Rp25 ribu, setelah dibayar nol. Pengeluaran total tetap Rp25 ribu. |
| A11 | Tutup draf Mingguan lalu buat transaksi sekali. Uji jadwal tanggal 31 saat aplikasi sempat ditutup. | Draf bersih, jatuh tempo jelas, tanpa kejadian ganda setelah buka ulang. |
| A12 | Impor parsial, kuota lokal penuh, data lama rusak, unduhan lambat, dua perangkat mengedit dan berganti akun. | Data aktif terlindung. Ada status gagal, konflik, pemulihan dan isolasi akun. |
| A13 | Tema gelap dan terang, lebar 320, 360, 390 dan 430 piksel, teks besar, nominal panjang, IDR dan EGP. | Simbol, tanda dan angka utuh. Label periode terbaca, tombol terjangkau dan fokus terlihat. |

### Dasar audit dan batas bukti

- Sumber diperiksa dari model, penyimpanan, empat tampilan, formulir, pengenalan awal, parser, format, gaya dan materi praproduksi. Pemeriksaan TypeScript `node node_modules/typescript/bin/tsc --noEmit --incremental false` selesai tanpa galat. `package.json` belum menyediakan perintah uji otomatis.
- Pengujian interaksi memakai Chrome tanpa jendela melalui Playwright, sumber TSX yang dibundel di memori dan CSS hasil kompilasi yang sudah ada di `dist/assets/index-Cen8rDiv.css`. Data buatan dimuat di profil sementara. Halaman hanya menerima aset lokal yang disediakan saat uji. Tidak ada pembacaan buku uang pribadi atau transaksi nyata.
- Pemeriksaan visual mencakup 320 × 700 dan 430 × 900 terang serta 360 × 800 gelap. Uji 390 piksel, pembesaran teks, pembaca layar, papan ketik ponsel, build Android dan perangkat fisik masih diperlukan. Contoh struk memakai teks masukan langsung. Kamera, akurasi pengenalan gambar, mikrofon dan notifikasi saat aplikasi tertutup belum diuji langsung.
- Pemeriksaan sinkronisasi menggunakan layanan tiruan di memori dengan data fiktif. Tidak mengakses Supabase produksi atau memeriksa konfigurasi server. Tidak ada perubahan pada kode produksi.
