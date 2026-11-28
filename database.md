# DATABASE.md

Dokumen ini menjelaskan bagaimana data disimpan. Ada dua fase:

- **Fase 1 (sekarang):** tanpa server, hanya `localStorage` di peramban.
- **Fase 2 (rencana):** database relasional untuk akun, banyak anak, dan riwayat latihan.

---

## Fase 1: localStorage (v1, sudah berjalan)

Soal **tidak disimpan**. Soal dibuat ulang setiap sesi oleh generator ber-seed (lihat `tech.md`). Yang disimpan hanya kemajuan.

### Kunci `prog`

Objek JSON: kunci = indeks bank (0-19, string), nilai = skor terbaik (0-25).

```json
{ "0": 22, "1": 19, "4": 25 }
```

| Bagian | Arti |
|---|---|
| Kunci `"0"` | Bank 1 (Penjumlahan sampai 100). Indeks di kode 0-19, di layar 1-20 |
| Nilai `22` | Skor terbaik 22 dari 25 |
| Kunci yang tidak ada | Bank belum dicoba |

### Aturan akses

- Baca dan tulis **selalu** dalam `try/catch`. Bila gagal, aplikasi memakai objek kosong `{}`.
- Skor hanya diperbarui bila lebih tinggi: `prog[bank] = Math.max(prog[bank] || 0, skorBaru)`.
- Data bersifat **pribadi per peramban dan per perangkat**. Tidak ada sinkronisasi dan bisa hilang bila data situs dihapus.

### Usulan kunci tambahan (v1.1)

| Kunci | Isi | Contoh |
|---|---|---|
| `attempts` | Riwayat singkat sesi (maksimal 100 terakhir) | `[{"b":4,"s":18,"t":"2026-12-01T09:30:00Z","d":412}]` (bank, skor, waktu, durasi detik) |
| `wrong` | Soal yang salah pada sesi terakhir per bank, untuk "Ulangi yang salah" | `{"4":[{"q":"7 × 8 = ...","o":["48","54","56","63","64"],"a":2,"ex":"7 × 8 = 56."}]}` |
| `settings` | Preferensi | `{"timer":false,"theme":"auto"}` |

---

## Fase 2: Database Relasional (v2, rencana)

Dirancang untuk PostgreSQL; mudah disesuaikan ke SQLite atau MySQL.

### Diagram Relasi

```
users (orang tua) 1───* children 1───* attempts 1───* attempt_answers
                               │                │
                               │                └──* banks (bank_id)
                               └──* plan_items *───1 plans
banks 1───* questions 1───* question_options
```

### Tabel

```sql
-- Akun orang tua
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Anak (profil di bawah akun orang tua)
CREATE TABLE children (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname   TEXT NOT NULL,              -- gunakan nama panggilan, bukan nama lengkap
  grade      SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 20 bank soal
CREATE TABLE banks (
  id        SMALLINT PRIMARY KEY CHECK (id BETWEEN 1 AND 20),
  title     TEXT NOT NULL,
  stage     SMALLINT NOT NULL CHECK (stage BETWEEN 1 AND 4),
  topic     TEXT NOT NULL,               -- contoh: 'pola', 'perkalian'
  generator TEXT                         -- nama generator di kode; NULL bila soal manual
);

-- Soal manual (kurasi). Soal hasil generator tidak disimpan di sini.
CREATE TABLE questions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id     SMALLINT NOT NULL REFERENCES banks(id),
  no          SMALLINT NOT NULL CHECK (no BETWEEN 1 AND 25),
  prompt      TEXT NOT NULL,
  correct     CHAR(1) NOT NULL CHECK (correct IN ('A','B','C','D','E')),
  explanation TEXT NOT NULL,
  difficulty  SMALLINT NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  UNIQUE (bank_id, no)
);

CREATE TABLE question_options (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label       CHAR(1) NOT NULL CHECK (label IN ('A','B','C','D','E')),
  text        TEXT NOT NULL,
  PRIMARY KEY (question_id, label)
);

-- Satu sesi latihan (25 soal)
CREATE TABLE attempts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id    UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  bank_id     SMALLINT NOT NULL REFERENCES banks(id),
  seed_shift  INTEGER NOT NULL DEFAULT 0,   -- parameter "Latihan soal baru"
  score       SMALLINT CHECK (score BETWEEN 0 AND 25),
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  duration_s  INTEGER
);
CREATE INDEX idx_attempts_child_bank ON attempts(child_id, bank_id, started_at DESC);

-- Jawaban per soal. Menyimpan SNAPSHOT soal agar riwayat tidak berubah
-- bila generator atau soal di kemudian hari diperbarui.
CREATE TABLE attempt_answers (
  attempt_id  UUID NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  no          SMALLINT NOT NULL CHECK (no BETWEEN 1 AND 25),
  prompt      TEXT NOT NULL,
  options     JSONB NOT NULL,               -- {"A":"12","B":"14",...}
  correct     CHAR(1) NOT NULL,
  chosen      CHAR(1),                      -- NULL bila dilewati
  explanation TEXT NOT NULL,
  is_correct  BOOLEAN NOT NULL,
  PRIMARY KEY (attempt_id, no)
);

-- Rencana belajar (v1.1-v2)
CREATE TABLE plans (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id   UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  starts_on  DATE NOT NULL,
  ends_on    DATE NOT NULL
);

CREATE TABLE plan_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id    UUID NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  bank_id    SMALLINT NOT NULL REFERENCES banks(id),
  week_start DATE NOT NULL,
  target_min SMALLINT NOT NULL DEFAULT 20,  -- menit per hari
  done_at    TIMESTAMPTZ
);
```

### View Skor Terbaik (pengganti `prog`)

```sql
CREATE VIEW best_scores AS
SELECT child_id, bank_id, MAX(score) AS best_score, COUNT(*) AS tries
FROM attempts
WHERE finished_at IS NOT NULL
GROUP BY child_id, bank_id;
```

### Pemetaan Fase 1 → Fase 2

| Fase 1 | Fase 2 |
|---|---|
| `prog["3"] = 22` | Baris di `best_scores` untuk `bank_id = 4` |
| `attempts` (localStorage) | Tabel `attempts` |
| `wrong` | `attempt_answers WHERE is_correct = false` |
| Tidak ada | `users`, `children`, `plans` |

Migrasi: saat anak pertama kali masuk, tawarkan impor skor dari `localStorage` sebagai satu `attempt` ringkasan per bank.

### Keputusan Desain

1. **Soal hasil generator tidak disimpan.** Cukup `bank_id` + `seed_shift`, soal dibuat ulang secara deterministik. Namun `attempt_answers` menyimpan snapshot supaya riwayat tetap utuh.
2. **Soal manual disimpan di tabel `questions`** karena butuh kurasi dan revisi.
3. **Nama panggilan saja** untuk anak; tidak menyimpan nama lengkap, tanggal lahir, foto, atau sekolah.
4. **Hapus berantai** (`ON DELETE CASCADE`): menghapus akun menghapus seluruh data anak dan riwayatnya.

### Privasi dan Keamanan (khusus data anak)

- Kumpulkan data seminimal mungkin; tanpa pelacak pihak ketiga.
- Kata sandi disimpan sebagai hash (argon2 atau bcrypt), tidak pernah teks biasa.
- Sediakan tombol "Hapus semua data anak" dan "Ekspor data (JSON)" untuk orang tua.
- Gunakan HTTPS, kontrol akses per `user_id`, dan pencadangan terenkripsi.
- Patuhi regulasi pelindungan data pribadi yang berlaku (di Indonesia: UU PDP, dengan perhatian khusus pada data anak). Konsultasikan dengan ahli hukum sebelum merilis layanan berakun kepada publik.
