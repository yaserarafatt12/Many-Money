# Hasil perbaikan Many Money

29 Desember 2026

## Gaji Desember untuk Januari

Catat gaji sekali sebagai **Pemasukan** ke Bank pada 28 Desember. Di **Untuk anggaran**, pilih **Januari 2027**. Kosongkan nominal yang disisihkan untuk memakai seluruh gaji, atau isi sebagian lalu pilih pos. Tanggal masuk di Bank tetap 28 Desember.

| Tanggal uji | Saldo Bank | Pemasukan Januari | Dana Januari |
| --- | ---: | ---: | ---: |
| 28 Des 2026 | Rp3.000.000 | Rp0 | Rp3.000.000 disiapkan |
| 1 Jan 2027, dibuka ulang dua kali | Rp3.000.000 | Rp0 | Rp3.000.000 tersedia |
| 2 Jan 2027, setelah belanja Rp120.000 | Rp2.880.000 | Rp0 | Rp2.880.000 tersisa |

Saat seluruh gaji disisihkan, dana bebas Desember tinggal Rp0. Pada uji pembagian, Rp2.400.000 disisihkan dan Rp400.000 dipakai di Desember. Januari mendapat Rp2.400.000 ditambah sisa Rp200.000.

## Perubahan utama

- **Menu → Siklus gajian** mengatur hari awal, saldo bawaan dan sisa pos. Awal tanggal 28 membuat periode Januari berjalan dari 28 Desember sampai 27 Januari. Pada mode kalender, dana Januari tersedia mulai 1 Januari. Belanja mendatang baru mengurangi saldo pada tanggalnya.
- Batas lama menjadi templat. Mengubah Januari dari Rp700.000 ke Rp800.000 tetap menyisakan batas Desember Rp450.000. Perubahan baru berlaku setelah disimpan.
- Rp25.000 tersimpan sebagai 25000 dan EGP 12,50 sebagai 12,50. Catatan “terima transfer gaji 3 juta ke bank” masuk sebagai pemasukan. Transfer antar rekening wajib punya dua rekening berbeda. Catatan lama yang bermasalah bisa dikoreksi lewat **Perlu diperiksa**. Nominal lama tidak diubah otomatis.
- **Kosongkan Semua Transaksi** hanya mengosongkan transaksi beserta alokasinya. Reset dan pemulihan perlu konfirmasi tertulis. Aplikasi memeriksa isi berkas, menampilkan perbandingan dan menyimpan satu salinan lokal sebelum mengganti buku. PIN perangkat tetap. Berkas parsial ditolak.
- Enam peran teks menggantikan 22 ukuran acak. Nominal panjang bisa turun ke baris berikutnya agar judul tetap terbaca.

## Hasil uji

- `tsc --noEmit` dan `npm run build` lulus. Vite memberi peringatan ukuran berkas JavaScript utama di atas 500 kB.
- `npm test` lulus 11 dari 11 pengujian. Cakupannya termasuk pergantian tahun, Februari kabisat, saldo bawaan, nominal, transfer, cadangan rusak dan ruang penyimpanan penuh.
- `npm run test:mobile` lulus di Chrome dengan lebar 360, 390 dan 430 piksel. Tidak ditemukan luapan horizontal pada layar yang diuji. Pembatalan reset, impor lengkap, penolakan berkas parsial dan pemulihan salinan lokal juga lulus.

Pengujian memakai profil sementara, zona waktu Kairo dan data buatan. Data pengguna dan file `.env` tidak diubah. Perangkat fisik dan sinkronisasi ke Supabase produksi belum diuji.
