# TECH.md

Dokumen teknis aplikasi **Latihan Olimpiade Matematika Kelas 2**: arsitektur, algoritma, batasan, dan jalur pengembangan.

## 1. Ringkasan Teknis

| Aspek | Keputusan |
|---|---|
| Bentuk | Satu berkas HTML statis (`latihan-matematika.html`) |
| Bahasa | HTML5, CSS3, JavaScript (ES2015+) murni |
| Dependensi | Tidak ada (tanpa library, font, atau CDN) |
| Backend | Tidak ada |
| Penyimpanan | `localStorage` (hanya skor terbaik) |
| Pembuatan soal | Generator fungsi dengan RNG ber-seed |
| Render | Penulisan `innerHTML` pada satu elemen `#app` |
| Hosting | Halaman terbitan (artifact) atau hosting statis mana pun |

**Mengapa satu berkas tanpa dependensi?** Mudah dibagikan dan dibuka tanpa instalasi, bisa jalan di hosting dengan kebijakan keamanan ketat, kerja tanpa internet setelah dimuat, dan tidak ada risiko rantai pasok (dependensi pihak ketiga).

## 2. Arsitektur

```
┌──────────────────────────────────────────────┐
│ latihan-matematika.html                      │
│                                              │
│  Helper ──► Generator G[0..19] ──► build()   │
│  (R, ri, pk,   (soal + jawaban     (25 soal, │
│   T, fmt,       + pembahasan)       5 opsi)  │
│   shuf)                                      │
│                                  │           │
│                                  ▼           │
│  State S ◄──► Tampilan (home / quiz / res)   │
│                    │                         │
│                    ▼                         │
│               localStorage ("prog")          │
└──────────────────────────────────────────────┘
```

Alur data satu arah: **pilihan bank → `build` → state `S` → render → event (`pick`, `next`) → ubah `S` → render ulang**.

## 3. Pembuatan Soal

### 3.1 RNG ber-seed

Fungsi `R(seed)` adalah **mulberry32**: generator pseudo-acak 32-bit yang ringkas, cepat, dan deterministik. Seed yang sama selalu memberi urutan angka yang sama, sehingga soal dapat dibuat ulang persis tanpa disimpan.

```js
const R = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296 };
```

### 3.2 Rumus seed

```
seed = (bi + 1) × 7919 + s + shift × 104729
```

- `bi` : indeks bank (0-19)
- `s` : percobaan ke-s dalam satu bank (bertambah bila soal duplikat ditolak)
- `shift` : angka "Latihan soal baru" (0, 1, 2, ...). Bilangan prima 104729 membuat set soal antar-shift berbeda jauh

### 3.3 Kontrak generator

Setiap `G[i]` menerima `r` dan mengembalikan:

```js
[ pertanyaan, jawabanBenar, pembahasan, satuan = '', pengecoh = [] ]
```

Pembahasan dirangkai dari variabel yang sama dengan jawaban, jadi tidak mungkin keduanya berbeda.

### 3.4 Algoritma `build(bi, shift)`

1. Ulangi dengan `s = 0, 1, 2, ...` (maksimal 800) sampai terkumpul 25 soal.
2. Panggil generator dengan `R(seed)`. **Tolak** bila teks pertanyaan sudah ada (`Set`).
3. **Pengecoh:** ambil dari daftar pengecoh khusus generator (disaring: bukan jawaban benar, ≥ 0, unik, diacak dengan `r`, maksimal 4). Bila kurang, lengkapi dari kandidat umum: `c±1, c±2, c±3, c±4, c±5, c±10, c+6, c×2`.
4. Gabungkan jawaban benar + 4 pengecoh, **acak** posisi dengan `shuf(..., r)`, catat indeks jawaban benar `a`.
5. Format teks pilihan dengan `fmt` (pemisah ribuan `id-ID`) + satuan.
6. Hasil: `{ q, o[5], a, ex }`.

### 3.5 Bank campuran

- Bank 19 (indeks 18): memanggil `G[6..11]` secara acak menggunakan `r` (tetap deterministik).
- Bank 20 (indeks 19): memanggil `G[12..17]` secara acak menggunakan `r` (tetap deterministik).

### 3.6 Ruang soal dan keunikan

Bank dengan kombinasi terbatas (contoh: perkalian dasar sekitar 45 kombinasi) tetap mampu memberi 25 soal unik per set, tetapi ruang untuk set berikutnya lebih sempit. Untuk bank tersebut, pertimbangkan memperluas rentang angka bila anak sudah sering mengulang.

## 4. Antarmuka

### 4.1 State

```js
S = { bi, sh, qs: [25 soal], i: 0..24, n: skor, c: pilihan (null bila belum menjawab) }
```

### 4.2 Tampilan

| Fungsi | Peran |
|---|---|
| `home()` | Daftar bank per tahap, skor terbaik dari `prog` |
| `start(bi, sh)` | Membuat soal dan memulai sesi |
| `quiz()` | Satu soal, lima pilihan, dan (setelah menjawab) kotak pembahasan |
| `pick(i)` | Mencatat pilihan, menambah skor bila benar |
| `next()` | Soal berikutnya atau hasil |
| `res()` | Menyimpan skor terbaik, menampilkan hasil |

Pilihan dikunci (`disabled`) setelah dipilih, sehingga anak tidak bisa mengganti jawaban.

### 4.3 Tema dan CSS

- Warna sebagai variabel CSS di `:root`, nilai gelap lewat `@media (prefers-color-scheme: dark)` dan atribut `data-theme="dark"`.
- Satu kolom, lebar maksimal 640px, `viewport-fit=cover`, dan padding aman (`env(safe-area-inset-*)`) untuk HP dengan notch.
- Ukuran: teks soal 24px, tombol pilihan 22px dengan target sentuh besar.
- Status benar/salah ditandai **warna + huruf + teks** (tidak hanya warna).

### 4.4 Keamanan

Teks yang dimasukkan ke `innerHTML` seluruhnya dibuat oleh kode sendiri (angka dan daftar nama/benda tetap), bukan input pengguna. Bila nanti ada input teks pengguna (misalnya nama anak), **wajib di-escape** sebelum dirender.

## 5. Batasan Lingkungan Hosting

Bila diterbitkan sebagai halaman hosting dengan kebijakan keamanan konten (CSP) ketat:

- Skrip hanya dari host yang diizinkan; permintaan jaringan ke situs lain diblokir. Aplikasi ini tidak membutuhkannya.
- `localStorage` tersedia tetapi **pribadi per peramban**, bisa kosong, dan bisa terhapus. Karena itu akses dibungkus `try/catch`.
- Tautan tersimpan hanya mendukung hash sederhana (`#nama`). Aplikasi tidak memakai routing URL; semua tampilan diatur oleh state.

## 6. Pengujian

**Otomatis (konsol peramban):** skrip verifikasi di `agent.md` bagian 7. Memeriksa 20 bank × 3 shift: jumlah soal, keunikan, 5 pilihan unik, indeks jawaban valid.

**Manual:**

1. Sampel acak minimal 10 soal lintas bank: hitung ulang jawaban dan baca pembahasan.
2. Alur penuh satu bank sampai halaman hasil dan kembali ke beranda.
3. Tampilan di 360px, tablet, mode terang dan gelap.
4. Mode `localStorage` diblokir (peramban privat atau pengaturan): aplikasi harus tetap berjalan.

**Gagasan pengujian lanjutan:** untuk setiap generator, tulis penghitung independen yang memverifikasi jawaban dari teks soal (property-based testing) dan jalankan ribuan seed.

## 7. Kinerja

- Pembuatan 25 soal: beberapa milidetik, sinkron, tanpa jaringan.
- Ukuran berkas: ±14 KB.
- Render ulang penuh `innerHTML` pada tiap interaksi sudah memadai untuk satu layar kecil.

## 8. Keterbatasan yang Diketahui

- Skor tidak tersinkron antar-perangkat dan hilang bila data peramban dihapus.
- Soal bersifat teks tanpa gambar; belum ada soal geometri visual.
- Variasi soal cerita terbatas pada daftar nama dan benda tetap.
- Belum ada pengatur waktu, riwayat sesi, atau ulangi-yang-salah.
- Tidak ada pengujian otomatis yang berjalan di server (CI).

## 9. Jalur Pengembangan

| Tahap | Perubahan teknis |
|---|---|
| **v1.1** | Tambah kunci `attempts`, `wrong`, `settings` di `localStorage`; timer; ulangi soal salah. Struktur berkas tetap |
| **Modularisasi** | Pecah menjadi modul ES (`rng.js`, `generators/`, `ui/`, `storage.js`), tambah bundler ringan (Vite) bila mulai besar |
| **Kualitas** | TypeScript untuk kontrak generator, pengujian dengan Vitest, CI yang menjalankan verifikasi 20 bank × banyak seed |
| **PWA** | Service worker + manifest agar bisa dipasang dan offline penuh |
| **v2** | Backend (Node/TypeScript atau serupa) + PostgreSQL sesuai `database.md`, autentikasi orang tua, API sesi latihan |
| **Konten** | Format soal manual JSON (lihat prompt soal manual), impor ke tabel `questions`, soal bergambar (SVG sederhana) |

### API yang Diusulkan (v2)

```
POST /auth/login
GET  /children
POST /children
GET  /banks                              → daftar bank + skor terbaik anak
POST /attempts        {child_id, bank_id, seed_shift}
PUT  /attempts/:id    {answers[], finished_at}
GET  /children/:id/progress
GET  /children/:id/plan
```

## 10. Keputusan Penting (Ringkas)

| Keputusan | Alasan |
|---|---|
| Generator, bukan 500 soal statis | Isi berkas kecil, jawaban dan pembahasan selalu konsisten, set soal tak terbatas lewat `shift` |
| RNG ber-seed, bukan `Math.random()` | Soal dapat direproduksi, diuji, dan di-debug |
| Satu soal per layar | Fokus anak kecil, cocok di HP |
| Tanpa backend di v1 | Cepat dipakai, privasi terjaga, tanpa biaya server |
| Snapshot soal di riwayat (v2) | Riwayat tetap benar walau generator diperbarui |
