# PRD: Latihan Olimpiade Matematika Kelas 2

| | |
|---|---|
| Versi | 1.0 |
| Tanggal | 28 November 2026 |
| Status | v1 sudah berjalan, v1.1 dan v2 direncanakan |

## 1. Latar Belakang

Orang tua ingin mempersiapkan anak kelas 2 SD untuk mengikuti kompetisi matematika (olimpiade) di kelas 3, yaitu sekitar Juli 2027 ke atas. Anak butuh latihan rutin yang pendek, bertahap, menyenangkan, dan disertai pembahasan agar ia belajar dari kesalahan. Orang tua butuh rencana yang jelas tanpa harus menyusun soal sendiri.

## 2. Tujuan

1. Menyediakan latihan terstruktur mengikuti 4 tahap persiapan (Fondasi, Pola Olimpiade, Materi Kelas 3, Simulasi).
2. Membuat anak terbiasa dengan format pilihan ganda A-E dan berpikir logis, bukan hanya menghitung.
3. Memberi pembahasan langkah demi langkah yang bisa dipahami anak 7-8 tahun.
4. Menjaga latihan tetap ringan: 15-20 menit per hari.

**Bukan tujuan (v1):** mengganti guru atau bimbel, menjamin kemenangan di kompetisi tertentu, memberi peringkat antar anak.

## 3. Pengguna

| Pengguna | Kebutuhan |
|---|---|
| **Anak (7-8 tahun)** | Tampilan besar dan jelas, satu soal per layar, umpan balik cepat dan menyemangati |
| **Orang tua** | Rencana latihan yang jelas, soal siap pakai yang benar, melihat perkembangan per bank |

## 4. Masalah yang Diselesaikan

- Soal olimpiade SD sulit dicari yang sesuai tingkat kelas 2.
- Menyusun soal dan pembahasan sendiri memakan waktu dan rawan salah hitung.
- Anak cepat bosan bila latihan tidak berjenjang atau terlalu panjang.

## 5. Ruang Lingkup

### v1 (sudah dibangun)
- 20 bank soal × 25 soal pilihan ganda A-E (500 soal)
- Tampilan 1 layar = 1 soal
- Pembahasan setelah menjawab
- Halaman hasil dan skor terbaik per bank (disimpan di perangkat)
- Soal baru untuk bank yang sama lewat tombol "Latihan soal baru"
- Mode terang dan gelap

### v1.1 (usulan)
- Pengatur waktu opsional per sesi (untuk Tahap 4)
- Ringkasan soal yang salah di halaman hasil, dengan opsi mengulang hanya soal yang salah
- Penanda bank "selesai" bila skor ≥ 20/25
- Rekomendasi bank berikutnya berdasarkan skor
- Rencana mingguan dengan target (contoh: 1-2 bank per minggu) dan penanda hari latihan

### v2 (usulan)
- Profil beberapa anak dan akun orang tua
- Riwayat latihan dan grafik perkembangan per topik
- Soal tulisan manual (kurasi) untuk topik pola dan logika
- Soal bergambar sederhana (bangun datar, pola gambar)
- Mode offline (PWA)

## 6. Konten: 20 Bank Soal

| No | Judul | Tahap | Periode |
|---|---|---|---|
| 1 | Penjumlahan sampai 100 | 1 Fondasi | Des 2026 - Mar 2027 |
| 2 | Pengurangan sampai 100 | 1 | |
| 3 | Tambah-kurang sampai 1.000 | 1 | |
| 4 | Nilai tempat | 1 | |
| 5 | Perkalian dasar (2, 3, 4, 5, 10) | 1 | |
| 6 | Pembagian dasar | 1 | |
| 7 | Pola bilangan | 2 Pola Olimpiade | Apr - Jun 2027 |
| 8 | Soal cerita 1 langkah | 2 | |
| 9 | Soal cerita 2 langkah | 2 | |
| 10 | Uang dan berhitung | 2 | |
| 11 | Membandingkan bilangan | 2 | |
| 12 | Teka-teki angka | 2 | |
| 13 | Keliling bangun datar | 3 Materi Kelas 3 | Jul - Agu 2027 |
| 14 | Luas persegi panjang dan persegi | 3 | |
| 15 | Pecahan sederhana | 3 | |
| 16 | Perkalian lanjut (2 angka × 1 angka) | 3 | |
| 17 | Bekerja mundur | 3 | |
| 18 | Pembagian cerita | 3 | |
| 19 | Simulasi campuran 1 (dari bank 7-12) | 4 Simulasi | Sep - Nov 2027 |
| 20 | Simulasi campuran 2 (dari bank 13-18) | 4 | |

## 7. Kebutuhan Fungsional

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-1 | Beranda menampilkan 20 bank, dikelompokkan per tahap, dengan skor terbaik atau "Belum dicoba" | Wajib |
| FR-2 | Satu sesi = 25 soal pilihan ganda, satu soal per layar | Wajib |
| FR-3 | Setiap soal punya 5 pilihan (A-E), tepat satu benar, posisi jawaban benar diacak | Wajib |
| FR-4 | Setelah memilih, pilihan benar berwarna hijau, pilihan salah merah, dan pembahasan tampil | Wajib |
| FR-5 | Indikator kemajuan "Soal n/25" dan progress bar | Wajib |
| FR-6 | Halaman hasil: skor X/25, pesan penyemangat, tombol "Latihan soal baru" dan "Kembali" | Wajib |
| FR-7 | Skor terbaik per bank tersimpan di perangkat dan tetap ada setelah halaman dibuka ulang | Wajib |
| FR-8 | "Latihan soal baru" menghasilkan 25 soal berbeda dari sesi sebelumnya untuk bank yang sama | Wajib |
| FR-9 | Tombol "Keluar" selama sesi kembali ke beranda | Wajib |
| FR-10 | Pengatur waktu opsional | Sebaiknya (v1.1) |
| FR-11 | Ulangi hanya soal yang salah | Sebaiknya (v1.1) |
| FR-12 | Rencana mingguan dan penanda kebiasaan | Sebaiknya (v1.1) |

## 8. Kebutuhan Non-Fungsional

- **Ketepatan:** jawaban dan pembahasan harus benar 100%. Ini syarat utama kepercayaan orang tua.
- **Keterbacaan anak:** teks soal ≥ 24px, tombol pilihan ≥ 56px tingginya, kontras tinggi.
- **Responsif:** nyaman di HP (≥ 360px) dan tablet.
- **Kinerja:** soal siap dalam waktu kurang dari 1 detik, tanpa menunggu jaringan.
- **Privasi:** tanpa akun, tanpa pelacak, tanpa data pribadi anak dikirim ke luar perangkat (v1).
- **Aksesibilitas:** mode terang dan gelap; jangan mengandalkan warna saja (ada huruf pilihan dan teks "Benar/Belum tepat").
- **Ketahanan:** aplikasi tetap berjalan bila penyimpanan lokal diblokir.

## 9. Alur Pengguna

1. Orang tua atau anak membuka aplikasi → beranda.
2. Memilih bank sesuai tahap → soal 1 tampil.
3. Memilih jawaban → umpan balik dan pembahasan → "Lanjut".
4. Ulangi sampai soal 25 → halaman hasil.
5. Pilih "Latihan soal baru" atau kembali ke beranda; skor terbaik diperbarui.

**Ritme yang disarankan** (dari rencana persiapan): Senin, Rabu, Jumat latihan soal 20 menit; Selasa dan Kamis permainan logika 15 menit; Sabtu review kesalahan 30 menit; Minggu libur. Satu bank (25 soal) dapat dibagi menjadi 2-3 sesi pendek bila anak lelah.

## 10. Metrik Keberhasilan

| Metrik | Target |
|---|---|
| Frekuensi latihan | ≥ 4 hari per minggu |
| Bank Tahap 1 mencapai skor ≥ 20/25 | Sebelum Maret 2027 |
| Rata-rata skor Tahap 2 | ≥ 18/25 pada Juni 2027 |
| Laporan soal bermasalah (kunci salah, ambigu) | 0 |
| Anak mau berlatih tanpa dipaksa (laporan orang tua) | Ya |

## 11. Risiko dan Mitigasi

| Risiko | Mitigasi |
|---|---|
| Anak bosan karena soal berpola mirip | Variasi nama dan benda, bank campuran, tambah soal manual (v2) |
| Soal terlalu mudah atau terlalu sulit | Rekomendasi bank berdasarkan skor, penyesuaian rentang angka per generator |
| Kunci jawaban keliru | Pembahasan dihitung dari variabel yang sama dengan jawaban; skrip verifikasi di `agent.md` |
| Tekanan berlebihan pada anak | Pesan penyemangat, tanpa peringkat, ritme singkat, hari libur |
| Skor hilang bila data peramban dihapus | Terima untuk v1, solusi sinkronisasi di v2 (`database.md`) |
| Soal tidak mewakili kompetisi sebenarnya | Soal ini latihan dasar; uji dengan soal tahun lalu dari penyelenggara yang dituju |

## 12. Kompetisi Sasaran

Kompetisi tingkat kelas 3 umumnya diselenggarakan swasta (contoh yang dikenal: SASMO dan Math Kangaroo). Jadwal, biaya, dan syarat berubah setiap tahun, jadi **periksa situs resmi sekitar Juni-Juli 2027**. Format dan jenis soal sebenarnya perlu dicocokkan dengan aplikasi saat mendekati tanggal pendaftaran.

## 13. Pertanyaan Terbuka

1. Kompetisi mana yang akan diikuti dan apa formatnya (jumlah soal, durasi, ada isian singkat atau tidak)?
2. Perlu satu atau beberapa profil anak?
3. Apakah orang tua butuh laporan mingguan yang bisa dibagikan?
4. Perlu soal bergambar pada Tahap 2-3?
5. Apakah aplikasi akan dipakai di banyak perangkat (memerlukan sinkronisasi)?
