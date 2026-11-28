# AGENT.md

Panduan untuk AI coding agent yang mengerjakan proyek **Latihan Olimpiade Matematika Kelas 2**. Baca file ini sebelum mengubah apa pun. Dokumen pendukung: `prd.md` (apa yang dibangun), `tech.md` (bagaimana dibangun), `database.md` (data dan penyimpanan).

## 1. Ringkasan Proyek

Aplikasi web satu file (`latihan-matematika.html`) untuk melatih anak kelas 2 SD (usia 7-8 tahun) menghadapi olimpiade matematika kelas 3.

- 20 bank soal, masing-masing 25 soal pilihan ganda (A-E), total 500 soal.
- Tampilan **1 layar = 1 soal**, dengan pembahasan langkah demi langkah setelah anak menjawab.
- Soal dibuat oleh **generator berbasis fungsi dengan seed**, bukan daftar soal tetap.
- Skor terbaik per bank disimpan di `localStorage`.
- Bahasa antarmuka: **Indonesia**. Pengguna akhir: anak kecil dan orang tuanya.

## 2. Struktur Berkas

```
latihan-matematika.html   ← seluruh aplikasi (HTML + CSS + JS dalam satu berkas)
agent.md                  ← file ini
prd.md                    ← kebutuhan produk
tech.md                   ← arsitektur dan keputusan teknis
database.md               ← skema penyimpanan data
```

Di dalam `latihan-matematika.html`, urutan bagian skrip:

1. Helper: `R` (RNG ber-seed), `ri`, `pk`, `T`, `fmt`, `shuf`
2. Data: `NM`, `IT` (nama dan benda untuk soal cerita)
3. `G` : array 20 generator soal (indeks 0-19)
4. `TT` (judul bank), `ST` (pengelompokan tahap)
5. `build(bi, shift)` : membuat 25 soal untuk satu bank
6. State dan tampilan: `home`, `start`, `quiz`, `pick`, `next`, `res`

## 3. Aturan Wajib

**Jangan dilanggar tanpa persetujuan eksplisit dari pemilik proyek:**

1. **Satu berkas, tanpa dependensi.** Tidak ada library eksternal, CDN, font eksternal, atau permintaan jaringan.
2. **Satu soal per layar.** Jangan menampilkan beberapa soal sekaligus.
3. **Selalu 5 pilihan (A-E)**, tepat satu jawaban benar, tanpa pilihan duplikat.
4. **Jawaban dan pembahasan harus benar secara matematis.** Pembahasan dihitung dari variabel yang sama dengan jawaban, bukan diketik terpisah.
5. **Bahasa Indonesia** untuk semua teks yang dilihat anak. Kalimat pendek, ramah, tanpa istilah rumit.
6. **Akses `localStorage` selalu dibungkus `try/catch`** dan halaman tetap berfungsi bila penyimpanan kosong atau diblokir.
7. **Jangan mengumpulkan data pribadi anak.** Tidak ada analitik, pelacak, iklan, atau pengiriman data ke server.
8. **Dukung mode terang dan gelap** lewat variabel CSS pada `:root`. Jangan menulis warna langsung di komponen.
9. **Tombol dan teks harus besar** dan nyaman disentuh di HP (lebar maksimal konten 640px, satu kolom).

## 4. Konvensi

- Indeks bank di kode adalah **0-19**; tampilan ke pengguna adalah **1-20**.
- Pengelompokan tahap (`ST`):

| Tahap | Bank (tampilan) | Periode |
|---|---|---|
| 1 Fondasi | 1-6 | Des 2026 - Mar 2027 |
| 2 Pola Olimpiade | 7-12 | Apr - Jun 2027 |
| 3 Materi Kelas 3 | 13-18 | Jul - Agu 2027 |
| 4 Simulasi | 19-20 | Sep - Nov 2027 |

- Bank 19 mengambil dari generator indeks 6-11 (bank 7-12). Bank 20 mengambil dari indeks 12-17 (bank 13-18).
- Gunakan karakter matematika yang benar di teks: `×`, `÷`, `−`, `²`.
- Nama variabel boleh singkat di generator, tetapi beri komentar bila logikanya tidak jelas.
- Gaya tulis: indentasi 2 spasi, tanda kutip ganda di HTML, `const`/`let` (tanpa `var`).

## 5. Menambah atau Mengubah Generator Soal

Setiap generator adalah fungsi `r => [...]` yang mengembalikan:

```js
[ pertanyaan,        // string
  jawabanBenar,      // number (bilangan bulat ≥ 0)
  pembahasan,        // string, 1-3 kalimat, langkah demi langkah
  satuan = '',       // string, contoh ' cm', ' cm²', ' rupiah'
  pengecohPilihan = [] // array number, pengecoh yang paling masuk akal (opsional)
]
```

Langkah menambah generator baru:

1. Tulis fungsi dengan `r` (RNG) sebagai satu-satunya sumber acak. **Jangan pakai `Math.random()`**, karena merusak sifat deterministik seed.
2. Batasi rentang angka sesuai level kelas 2-3 (hasil biasanya ≤ 1.000).
3. Isi `pengecohPilihan` dengan kesalahan yang umum dilakukan anak (salah operasi, selisih 1 atau 10, lupa menyimpan). Sisanya diisi otomatis oleh `build`.
4. Pastikan ruang kombinasi cukup besar (minimal sekitar 60 soal berbeda) agar 25 soal unik bisa dicapai. Bank dengan ruang kecil (misalnya perkalian dasar, 45 kombinasi) tetap lolos, tetapi jangan dikecilkan lagi.
5. Daftarkan di array `G` dan tambahkan judul di `TT`. Ubah `ST` bila jumlah bank berubah.

**Jangan mengubah rumus seed** `(bi+1)*7919 + s + shift*104729`. Mengubahnya akan mengganti seluruh set soal.

## 6. Standar Kualitas Soal

- Tingkat kesulitan bertahap: Tahap 1 menumbuhkan kelancaran, Tahap 2 melatih berpikir (pola, logika), Tahap 3 materi kelas 3, Tahap 4 campuran.
- Konteks lokal dan wajar: nama Indonesia, rupiah, benda sehari-hari.
- Hindari soal ambigu, angka negatif, dan hasil yang melebihi rentang yang diajarkan.
- Pengecoh tidak boleh sama dengan jawaban benar atau dengan sesama pengecoh.
- Pembahasan menjelaskan **cara**, bukan hanya hasil.

## 7. Verifikasi Sebelum Menyatakan Selesai

Buka berkas di browser, lalu jalankan di konsol:

```js
for (let b = 0; b < 20; b++) {
  for (const shift of [0, 1, 2]) {
    const qs = build(b, shift);
    console.assert(qs.length === 25, `Bank ${b+1}: jumlah soal ${qs.length}`);
    console.assert(new Set(qs.map(q => q.q)).size === 25, `Bank ${b+1}: ada soal duplikat`);
    qs.forEach((q, i) => {
      console.assert(q.o.length === 5, `Bank ${b+1} no ${i+1}: pilihan bukan 5`);
      console.assert(new Set(q.o).size === 5, `Bank ${b+1} no ${i+1}: pilihan kembar`);
      console.assert(q.a >= 0 && q.a < 5, `Bank ${b+1} no ${i+1}: indeks jawaban tidak valid`);
    });
  }
}
console.log('Selesai: tidak ada assertion gagal berarti lolos.');
```

Lalu cek manual:

- [ ] Semua 20 bank terbuka dan menampilkan 25 soal.
- [ ] Setelah memilih, warna benar/salah dan pembahasan muncul; tombol "Lanjut" berfungsi sampai soal ke-25.
- [ ] Halaman hasil menampilkan skor, dan skor terbaik muncul di beranda setelah kembali.
- [ ] "Latihan soal baru" menghasilkan soal yang berbeda.
- [ ] Tampilan nyaman di layar sempit (±360px) serta di mode terang dan gelap.
- [ ] Sampel 10 soal acak dari bank berbeda sudah dihitung ulang manual dan benar.

## 8. Hal yang Perlu Ditanyakan, Bukan Diasumsikan

- Mengubah jumlah bank, jumlah soal per bank, atau format pilihan.
- Menambah akun, server, atau penyimpanan di luar `localStorage` (lihat `database.md` untuk rencana).
- Menambah fitur yang mengumpulkan data anak.
- Mengubah target tahap dan jadwal.

## 9. Gaya Berkomunikasi

Jelaskan perubahan dalam bahasa Indonesia yang ringkas: apa yang diubah, mengapa, dan bagaimana memeriksanya. Sebutkan terang-terangan bila ada bagian yang belum diuji.
