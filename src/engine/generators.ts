import type {
  BankMeta,
  BuiltQuestion,
  CuratedQuestionInput,
  GeneratorFn,
  StageMeta
} from "../types.ts";
import { computeSeed, fmt, pk, R, ri, shuf } from "./rng.ts";
import {
  svgCutoutRect,
  svgFractionBar,
  svgRect,
  svgSquare,
  svgTriangle
} from "./svg.ts";

export const NM = [
  "Adi", "Budi", "Cici", "Dina", "Edo",
  "Fani", "Gilang", "Hana", "Irfan", "Joni",
  "Kiki", "Lina", "Mila", "Nando", "Oki",
  "Putri", "Rafi", "Sari", "Tono", "Wulan"
] as const;

export const IT = [
  "kelereng", "pensil", "buku", "permen", "stiker",
  "jeruk", "apel", "balon", "kartu", "kue"
] as const;

export const G: GeneratorFn[] = [
  // Bank 1 (0): Penjumlahan sampai 100
  r => {
    const mode = ri(r, 0, 2);
    if (mode === 0) {
      const a = ri(r, 12, 84);
      const b = ri(r, 6, 99 - a);
      const c = a + b;
      const s1 = a % 10;
      const s2 = b % 10;
      const p1 = Math.floor(a / 10) * 10;
      const p2 = Math.floor(b / 10) * 10;
      const ex = s1 + s2 >= 10
        ? `Satuan: ${s1} + ${s2} = ${s1 + s2} (tulis ${(s1 + s2) % 10}, simpan 10). Puluhan: ${p1} + ${p2} + 10 = ${p1 + p2 + 10}. Jadi hasilnya ${c}.`
        : `Satuan: ${s1} + ${s2} = ${s1 + s2}. Puluhan: ${p1} + ${p2} = ${p1 + p2}. Jadi ${p1 + p2} + ${s1 + s2} = ${c}.`;
      return {
        q: `${a} + ${b} = ...`,
        c,
        ex,
        pref: [c + 10, c - 10, c + 1, c - 1, Math.abs(a - b)]
      };
    }
    if (mode === 1) {
      const a = ri(r, 11, 75);
      const c = ri(r, 6, 99 - a);
      const tot = a + c;
      return {
        q: `${a} + ... = ${tot}`,
        c,
        ex: `Untuk mencari bilangan yang hilang, kurangi hasil dengan bilangan yang diketahui: ${tot} − ${a} = ${c}.`,
        pref: [c + 10, c - 10, c + 1, tot + a, c + 2]
      };
    }
    const a = ri(r, 10, 40);
    const b = ri(r, 10, 35);
    const d = ri(r, 5, 99 - a - b);
    const c = a + b + d;
    return {
      q: `${a} + ${b} + ${d} = ...`,
      c,
      ex: `Jumlahkan berurutan: ${a} + ${b} = ${a + b}, lalu ${a + b} + ${d} = ${c}.`,
      pref: [c + 10, c - 10, a + b, c + 1, c - 2]
    };
  },

  // Bank 2 (1): Pengurangan sampai 100
  r => {
    const mode = ri(r, 0, 2);
    if (mode === 0) {
      const a = ri(r, 25, 99);
      const b = ri(r, 7, a - 5);
      const c = a - b;
      const s1 = a % 10;
      const s2 = b % 10;
      const p1 = Math.floor(a / 10);
      const p2 = Math.floor(b / 10);
      const ex = s1 < s2
        ? `Satuan ${s1} lebih kecil dari ${s2}, pinjam 1 puluhan sehingga ${10 + s1} − ${s2} = ${c % 10}. Puluhan sisa ${p1 - 1} − ${p2} = ${Math.floor(c / 10)}. Jadi hasilnya ${c}.`
        : `Satuan: ${s1} − ${s2} = ${s1 - s2}. Puluhan: ${p1} − ${p2} = ${p1 - p2}. Jadi hasilnya ${c}.`;
      const wrongDigit = Math.abs(p1 - p2) * 10 + Math.abs(s1 - s2);
      return {
        q: `${a} − ${b} = ...`,
        c,
        ex,
        pref: [c + 10, c - 10, wrongDigit, c + 1, a + b]
      };
    }
    if (mode === 1) {
      const a = ri(r, 30, 99);
      const c = ri(r, 8, a - 6);
      const d = a - c;
      return {
        q: `${a} − ... = ${d}`,
        c,
        ex: `Kurangi ${a} dengan ${d} untuk mencari pengurangnya: ${a} − ${d} = ${c}.`,
        pref: [c + 10, c - 10, a + d, c + 1, d]
      };
    }
    const b = ri(r, 12, 45);
    const d = ri(r, 12, 99 - b);
    const c = b + d;
    return {
      q: `... − ${b} = ${d}`,
      c,
      ex: `Tambahkan hasil dengan pengurangnya: ${d} + ${b} = ${c}.`,
      pref: [Math.abs(d - b), c + 10, c - 10, c + 1, c - 1]
    };
  },

  // Bank 3 (2): Tambah-kurang sampai 1.000
  r => {
    const mode = ri(r, 0, 2);
    if (mode === 0) {
      const a = ri(r, 125, 650);
      const b = ri(r, 115, 999 - a);
      const c = a + b;
      return {
        q: `${fmt(a)} + ${fmt(b)} = ...`,
        c,
        ex: `Jumlahkan ratusan (${Math.floor(a / 100) * 100} + ${Math.floor(b / 100) * 100} = ${(Math.floor(a / 100) + Math.floor(b / 100)) * 100}) dan sisa puluhan-satuannya (${a % 100} + ${b % 100} = ${(a % 100) + (b % 100)}). Total = ${fmt(c)}.`,
        pref: [c + 10, c - 10, c + 100, c - 100, Math.abs(a - b)]
      };
    }
    if (mode === 1) {
      const a = ri(r, 320, 995);
      const b = ri(r, 105, a - 45);
      const c = a - b;
      return {
        q: `${fmt(a)} − ${fmt(b)} = ...`,
        c,
        ex: `Kurangkan ratusan dahulu atau susun ke bawah: ${fmt(a)} − ${fmt(b)} = ${fmt(c)}. Cek balik: ${fmt(c)} + ${fmt(b)} = ${fmt(a)}.`,
        pref: [c + 10, c - 10, c + 100, c - 100, c + 1]
      };
    }
    const a = ri(r, 150, 480);
    const b = ri(r, 100, 350);
    const d = ri(r, 50, a + b - 40);
    const c = a + b - d;
    return {
      q: `${fmt(a)} + ${fmt(b)} − ${fmt(d)} = ...`,
      c,
      ex: `Langkah 1: ${fmt(a)} + ${fmt(b)} = ${fmt(a + b)}. Langkah 2: ${fmt(a + b)} − ${fmt(d)} = ${fmt(c)}.`,
      pref: [a + b + d, c + 10, c - 10, c + 100, Math.abs(a - b + d)]
    };
  },

  // Bank 4 (3): Nilai tempat
  r => {
    const digits = shuf([1, 2, 3, 4, 5, 6, 7, 8, 9], r);
    const h = digits[0];
    const t = digits[1];
    const o = digits[2];
    const num = h * 100 + t * 10 + o;
    const mode = ri(r, 0, 4);

    if (mode === 0) {
      const place = ri(r, 0, 2);
      const d = [h, t, o][place];
      const c = [h * 100, t * 10, o][place];
      const label = ["ratusan", "puluhan", "satuan"][place];
      return {
        q: `Berapakah nilai angka ${d} pada bilangan ${num}?`,
        c,
        ex: `Pada ${num}, angka ${d} menempati nilai tempat ${label}, sehingga nilainya ${c}.`,
        pref: [d, d * 10, d * 100, c + 10, Math.abs(c - 10)]
      };
    }
    if (mode === 1) {
      return {
        q: `Bilangan yang terdiri dari ${h} ratusan, ${t} puluhan, dan ${o} satuan adalah ...`,
        c: num,
        ex: `${h} ratusan = ${h * 100}, ${t} puluhan = ${t * 10}, dan ${o} satuan = ${o}. Jadi ${h * 100} + ${t * 10} + ${o} = ${num}.`,
        pref: [h * 100 + o * 10 + t, t * 100 + h * 10 + o, h + t + o, num + 10, num - 10]
      };
    }
    if (mode === 2) {
      const valH = h * 100;
      const valT = t * 10;
      const c = valH - valT;
      return {
        q: `Selisih nilai angka ${h} dan nilai angka ${t} pada bilangan ${num} adalah ...`,
        c,
        ex: `Nilai angka ${h} adalah ${valH} dan nilai angka ${t} adalah ${valT}. Selisihnya = ${valH} − ${valT} = ${c}.`,
        pref: [Math.abs(h - t), valH + valT, valH - o, c + 10, c - 10]
      };
    }
    if (mode === 3) {
      const c = h * 100 + o;
      return {
        q: `Jumlah nilai angka ratusan dan angka satuan pada bilangan ${num} adalah ...`,
        c,
        ex: `Angka ratusan bernilai ${h * 100} dan angka satuan bernilai ${o}. Jumlahnya = ${h * 100} + ${o} = ${c}.`,
        pref: [h + o, h * 100 + t * 10, t * 10 + o, num, c + 10]
      };
    }
    return {
      q: `Pada bilangan ${num}, angka yang menempati nilai tempat puluhan adalah ...`,
      c: t,
      ex: `Urutan nilai tempat pada ${num}: ${h} ratusan, ${t} puluhan, ${o} satuan. Jadi angka puluhannya adalah ${t}.`,
      pref: [t * 10, h, o, h * 100, t + 1]
    };
  },

  // Bank 5 (4): Perkalian dasar (2, 3, 4, 5, 10)
  r => {
    const base = pk(r, [2, 3, 4, 5, 10]);
    const other = ri(r, 2, 10);
    const prod = base * other;
    const mode = ri(r, 0, 4);

    if (mode === 0) {
      return {
        q: `${base} × ${other} = ...`,
        c: prod,
        ex: `${base} × ${other} sama dengan menjumlahkan ${other} sebanyak ${base} kali, hasilnya ${prod}.`,
        pref: [prod + base, prod - base, prod + other, base + other, prod + 2]
      };
    }
    if (mode === 1) {
      return {
        q: `${other} × ${base} = ...`,
        c: prod,
        ex: `Perkalian bersifat bolak-balik: ${other} × ${base} = ${base} × ${other} = ${prod}.`,
        pref: [prod + base, prod - base, prod + 1, other + base, prod + 10]
      };
    }
    if (mode === 2) {
      return {
        q: `${base} × ... = ${prod}`,
        c: other,
        ex: `Cari bilangan yang jika dikali ${base} hasilnya ${prod}: ${prod} ÷ ${base} = ${other}.`,
        pref: [other + 1, other - 1, other + 2, base, prod - base]
      };
    }
    if (mode === 3) {
      return {
        q: `... × ${other} = ${prod}`,
        c: base,
        ex: `Karena ${base} × ${other} = ${prod}, maka bilangan yang hilang adalah ${base}.`,
        pref: [base + 1, base - 1, other, base + 2, prod - other]
      };
    }
    const it = pk(r, IT);
    return {
      q: `Ada ${base} kotak, tiap kotak berisi ${other} ${it}. Jumlah seluruh ${it} adalah ...`,
      c: prod,
      ex: `Banyak ${it} = ${base} kotak × ${other} ${it} = ${prod}.`,
      unit: ` ${it}`,
      pref: [prod + base, prod - base, base + other, prod + other, prod + 1]
    };
  },

  // Bank 6 (5): Pembagian dasar
  r => {
    const d = ri(r, 2, 10);
    const qVal = ri(r, 2, 10);
    const n = d * qVal;
    const mode = ri(r, 0, 3);

    if (mode === 0) {
      return {
        q: `${n} ÷ ${d} = ...`,
        c: qVal,
        ex: `Ingat perkalian kebalikannya: karena ${d} × ${qVal} = ${n}, maka ${n} ÷ ${d} = ${qVal}.`,
        pref: [qVal + 1, qVal - 1, qVal + 2, d, n - d]
      };
    }
    if (mode === 1) {
      return {
        q: `... ÷ ${d} = ${qVal}`,
        c: n,
        ex: `Kalikan hasil bagi dengan pembaginya: ${qVal} × ${d} = ${n}.`,
        pref: [n + d, n - d, qVal + d, n + 1, n - 1]
      };
    }
    if (mode === 2) {
      return {
        q: `${n} ÷ ... = ${qVal}`,
        c: d,
        ex: `Bagikan ${n} dengan ${qVal} untuk mencari pembaginya: ${n} ÷ ${qVal} = ${d}.`,
        pref: [d + 1, d - 1, qVal, d + 2, n - qVal]
      };
    }
    const it = pk(r, IT);
    return {
      q: `Sebanyak ${n} buah ${it} dibagi rata kepada ${d} anak. Tiap anak mendapat ...`,
      c: qVal,
      ex: `Pembagian sama rata: ${n} ÷ ${d} = ${qVal} ${it} per anak.`,
      unit: ` ${it}`,
      pref: [qVal + 1, qVal - 1, d, n - d, qVal + 2]
    };
  },

  // Bank 7 (6): Pola bilangan
  r => {
    const mode = ri(r, 0, 4);
    if (mode === 0) {
      const start = ri(r, 2, 40);
      const step = ri(r, 2, 14);
      const seq = [0, 1, 2, 3, 4].map(i => start + i * step);
      const c = start + 5 * step;
      return {
        q: `Lanjutkan pola bilangan berikut: ${seq.join(", ")}, ...`,
        c,
        ex: `Setiap langkah bertambah ${step} (+${step}). Maka setelah ${seq[4]} adalah ${seq[4]} + ${step} = ${c}.`,
        pref: [c + step, c - step, c + 1, c - 1, c + 2]
      };
    }
    if (mode === 1) {
      const step = ri(r, 2, 11);
      const end = ri(r, 3, 25);
      const seq = [5, 4, 3, 2, 1].map(i => end + i * step);
      return {
        q: `Lanjutkan pola bilangan berikut: ${seq.join(", ")}, ...`,
        c: end,
        ex: `Setiap langkah berkurang ${step} (−${step}). Setelah ${seq[4]} adalah ${seq[4]} − ${step} = ${end}.`,
        pref: [end + step, Math.max(0, end - step), end + 1, end + 2, end + 3]
      };
    }
    if (mode === 2) {
      const start = ri(r, 1, 18);
      const mul = pk(r, [1, 2]);
      const seq = [start];
      for (let i = 1; i <= 5; i++) seq.push(seq[i - 1] + i * mul);
      const c = seq.pop() as number;
      return {
        q: `Bilangan berikutnya pada pola ${seq.join(", ")}, ... adalah ...`,
        c,
        ex: `Selisihnya naik teratur: +${mul}, +${2 * mul}, +${3 * mul}, +${4 * mul}. Langkah berikutnya +${5 * mul}, jadi ${seq[4]} + ${5 * mul} = ${c}.`,
        pref: [c + mul, c - mul, seq[4] + 4 * mul, c + 2, c - 2]
      };
    }
    if (mode === 3) {
      const start = ri(r, 6, 25);
      const up = ri(r, 4, 9);
      const down = ri(r, 1, up - 2);
      const seq = [
        start,
        start + up,
        start + up - down,
        start + 2 * up - down,
        start + 2 * up - 2 * down
      ];
      const c = seq[4] + up;
      return {
        q: `Perhatikan pola: ${seq.join(", ")}, ... Bilangan selanjutnya adalah ...`,
        c,
        ex: `Polanya bergantian +${up} lalu −${down}. Setelah ${seq[4]} gilirannya +${up}, hasilnya ${seq[4]} + ${up} = ${c}.`,
        pref: [seq[4] - down, c + up, c - 2, c + 2, seq[4] + up - down]
      };
    }
    const a = ri(r, 1, 5);
    const b = ri(r, a + 1, a + 5);
    const seq = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
    const c = seq[3] + seq[4];
    return {
      q: `Tentukan bilangan berikutnya: ${seq.join(", ")}, ...`,
      c,
      ex: `Setiap bilangan adalah jumlah dua bilangan sebelumnya (${seq[0]}+${seq[1]}=${seq[2]}, dst.). Jadi ${seq[3]} + ${seq[4]} = ${c}.`,
      pref: [seq[4] + (seq[4] - seq[3]), c + 1, c - 1, c + seq[3], c - 2]
    };
  },

  // Bank 8 (7): Soal cerita 1 langkah
  r => {
    const nm = pk(r, NM);
    const nm2 = pk(r, NM.filter(x => x !== nm));
    const it = pk(r, IT);
    const mode = ri(r, 0, 3);

    if (mode === 0) {
      const a = ri(r, 14, 58);
      const b = ri(r, 8, 39);
      const c = a + b;
      return {
        q: `${nm} mempunyai ${a} ${it}. Ibu memberinya ${b} ${it} lagi. Banyak ${it} ${nm} sekarang adalah ...`,
        c,
        ex: `Karena bertambah, kita jumlahkan: ${a} + ${b} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [c + 10, c - 10, Math.abs(a - b), c + 1, c - 1]
      };
    }
    if (mode === 1) {
      const a = ri(r, 25, 85);
      const b = ri(r, 7, a - 8);
      const c = a - b;
      return {
        q: `${nm} memiliki ${a} ${it}, sedangkan ${nm2} memiliki ${b} ${it}. Selisih banyak ${it} mereka adalah ...`,
        c,
        ex: `Selisih dicari dengan mengurangi bilangan lebih besar dengan yang lebih kecil: ${a} − ${b} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [a + b, c + 10, c - 10, c + 1, c - 1]
      };
    }
    if (mode === 2) {
      const g = ri(r, 3, 9);
      const per = ri(r, 4, 12);
      const c = g * per;
      return {
        q: `${nm} menyusun ${g} baris ${it}. Setiap baris berisi ${per} ${it}. Jumlah seluruh ${it} adalah ...`,
        c,
        ex: `Banyaknya = ${g} baris × ${per} ${it} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [g + per, c + per, c - per, c + g, c + 2]
      };
    }
    const k = ri(r, 3, 9);
    const qVal = ri(r, 4, 12);
    const n = k * qVal;
    return {
      q: `Sebanyak ${n} ${it} dibagikan sama banyak ke dalam ${k} kantong oleh ${nm}. Isi setiap kantong adalah ...`,
      c: qVal,
      ex: `Dibagi sama banyak berarti pembagian: ${n} ÷ ${k} = ${qVal} ${it}.`,
      unit: ` ${it}`,
      pref: [qVal + 1, qVal - 1, k, n - k, qVal + 2]
    };
  },

  // Bank 9 (8): Soal cerita 2 langkah
  r => {
    const nm = pk(r, NM);
    const nm2 = pk(r, NM.filter(x => x !== nm));
    const it = pk(r, IT);
    const mode = ri(r, 0, 3);

    if (mode === 0) {
      const a = ri(r, 18, 48);
      const b = ri(r, 10, 32);
      const d = ri(r, 6, a + b - 8);
      const c = a + b - d;
      return {
        q: `${nm} punya ${a} ${it}. Ia membeli ${b} ${it} lagi, lalu memberikan ${d} ${it} kepada ${nm2}. Sisa ${it} ${nm} adalah ...`,
        c,
        ex: `Langkah 1: ${a} + ${b} = ${a + b} ${it}. Langkah 2: ${a + b} − ${d} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [a + b + d, a + b, Math.abs(a - b + d), c + 10, c + 1]
      };
    }
    if (mode === 1) {
      const k = ri(r, 3, 7);
      const m = ri(r, 4, 9);
      const extra = ri(r, 3, 15);
      const add = ri(r, 0, 1) === 1;
      if (add) {
        const c = k * m + extra;
        return {
          q: `${nm} memiliki ${k} bungkus berisi masing-masing ${m} ${it}, ditambah ${extra} ${it} di luar bungkus. Jumlah seluruh ${it} adalah ...`,
          c,
          ex: `Langkah 1: isi bungkus = ${k} × ${m} = ${k * m}. Langkah 2: tambah sisanya = ${k * m} + ${extra} = ${c} ${it}.`,
          unit: ` ${it}`,
          pref: [k * m, k * m - extra, k + m + extra, c + m, c - 1]
        };
      }
      const used = ri(r, 3, Math.min(15, k * m - 2));
      const c = k * m - used;
      return {
        q: `${nm} membeli ${k} pak ${it} (tiap pak isi ${m}). Lalu ${used} ${it} dibagikan ke temannya. Sisa ${it} ${nm} adalah ...`,
        c,
        ex: `Langkah 1: total beli = ${k} × ${m} = ${k * m}. Langkah 2: sisa = ${k * m} − ${used} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [k * m, k * m + used, k + m, c + m, c + 2]
      };
    }
    if (mode === 2) {
      const x = ri(r, 12, 35);
      const d = ri(r, 4, 16);
      const y = x + d;
      const c = x + y;
      return {
        q: `${nm} mempunyai ${x} ${it}. ${nm2} mempunyai ${d} ${it} lebih banyak daripada ${nm}. Jumlah ${it} mereka berdua adalah ...`,
        c,
        ex: `Langkah 1: milik ${nm2} = ${x} + ${d} = ${y}. Langkah 2: jumlah berdua = ${x} + ${y} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [y, x + d + 1, c + d, c - d, Math.abs(2 * x - d)]
      };
    }
    const keep = ri(r, 4, 12);
    const k = ri(r, 3, 6);
    const qVal = ri(r, 4, 11);
    const tot = keep + k * qVal;
    return {
      q: `${nm} membuat ${tot} ${it}. Sebanyak ${keep} ${it} disimpan sendiri, sisanya dibagi rata ke ${k} temannya. Tiap teman menerima ...`,
      c: qVal,
      ex: `Langkah 1: sisa yang dibagi = ${tot} − ${keep} = ${k * qVal}. Langkah 2: tiap teman mendapat ${k * qVal} ÷ ${k} = ${qVal} ${it}.`,
      unit: ` ${it}`,
      pref: [k * qVal, qVal + 1, qVal - 1, Math.floor(tot / k), qVal + 2]
    };
  },

  // Bank 10 (9): Uang dan berhitung
  r => {
    const nm = pk(r, NM);
    const mode = ri(r, 0, 2);

    if (mode === 0) {
      const d1 = pk(r, [2000, 5000, 10000]);
      const d2 = pk(r, [500, 1000, 2000].filter(x => x !== d1));
      const k1 = ri(r, 1, 5);
      const k2 = ri(r, 2, 6);
      const c = k1 * d1 + k2 * d2;
      return {
        q: `${nm} mempunyai ${k1} lembar uang Rp${fmt(d1)} dan ${k2} lembar uang Rp${fmt(d2)}. Jumlah uang ${nm} seluruhnya adalah ...`,
        c,
        ex: `Hitung masing-masing: ${k1} × ${fmt(d1)} = ${fmt(k1 * d1)}, lalu ${k2} × ${fmt(d2)} = ${fmt(k2 * d2)}. Total = ${fmt(c)} rupiah.`,
        unit: " rupiah",
        pref: [c + d2, c - d2, c + d1, Math.max(0, c - 1000), d1 + d2, c + 500]
      };
    }
    if (mode === 1) {
      const price = pk(r, [1500, 2000, 2500, 3000, 3500, 4000, 5000]);
      const qty = ri(r, 2, 5);
      const cost = price * qty;
      const pays = [10000, 20000, 50000].filter(p => p > cost);
      const pay = pk(r, pays);
      const c = pay - cost;
      return {
        q: `${nm} membeli ${qty} buku tulis seharga Rp${fmt(price)} per buah. Jika ia membayar dengan uang Rp${fmt(pay)}, uang kembaliannya adalah ...`,
        c,
        ex: `Langkah 1: total belanja = ${qty} × ${fmt(price)} = ${fmt(cost)}. Langkah 2: kembalian = ${fmt(pay)} − ${fmt(cost)} = ${fmt(c)} rupiah.`,
        unit: " rupiah",
        pref: [cost, pay - price, c + 1000, Math.max(0, c - 1000), c + 2000, c + 500]
      };
    }
    const price = pk(r, [12000, 15000, 18000, 20000, 25000, 30000]);
    const saved = ri(r, 3, Math.floor(price / 1000) - 2) * 1000;
    const c = price - saved;
    return {
      q: `Harga sebuah mainan Rp${fmt(price)}. Uang tabungan ${nm} baru Rp${fmt(saved)}. Berapa kekurangan uang ${nm}?`,
      c,
      ex: `Kekurangan uang = harga mainan − tabungan = ${fmt(price)} − ${fmt(saved)} = ${fmt(c)} rupiah.`,
      unit: " rupiah",
      pref: [price + saved, c + 1000, Math.max(0, c - 1000), c + 2000, c + 5000, c + 500]
    };
  },

  // Bank 11 (10): Membandingkan bilangan
  r => {
    const mode = ri(r, 0, 3);
    if (mode === 0) {
      const base = ri(r, 1, 8) * 100;
      const set = new Set<number>();
      while (set.size < 5) set.add(base + ri(r, 11, 98));
      const nums = [...set];
      const findMax = ri(r, 0, 1) === 1;
      const c = findMax ? Math.max(...nums) : Math.min(...nums);
      const others = nums.filter(x => x !== c);
      const sorted = [...nums].sort((a, b) => a - b);
      return {
        q: `Bilangan manakah yang paling ${findMax ? "besar" : "kecil"} di antara: ${nums.join(", ")}?`,
        c,
        ex: `Urutan dari yang paling kecil ke paling besar: ${sorted.join(" < ")}. Jadi yang paling ${findMax ? "besar" : "kecil"} adalah ${c}.`,
        pref: others
      };
    }
    if (mode === 1) {
      const set = new Set<number>();
      while (set.size < 4) set.add(ri(r, 25, 250));
      const nums = [...set];
      const mx = Math.max(...nums);
      const mn = Math.min(...nums);
      const c = mx - mn;
      return {
        q: `Selisih antara bilangan terbesar dan terkecil dari ${nums.join(", ")} adalah ...`,
        c,
        ex: `Bilangan terbesar = ${mx} dan terkecil = ${mn}. Selisihnya = ${mx} − ${mn} = ${c}.`,
        pref: [c + 10, Math.max(0, c - 10), c + 1, c - 1, mx + mn]
      };
    }
    if (mode === 2) {
      const a = ri(r, 11, 65);
      const gap = ri(r, 5, 19);
      const b = a + gap;
      const c = gap - 1;
      return {
        q: `Ada berapa bilangan bulat di antara ${a} dan ${b} (tidak termasuk ${a} dan ${b})?`,
        c,
        ex: `Bilangan di antara ${a} dan ${b} dimulai dari ${a + 1} sampai ${b - 1}. Banyaknya = (${b} − ${a}) − 1 = ${c}.`,
        pref: [gap, gap + 1, Math.max(0, c - 1), c + 2, c + 3]
      };
    }
    const digits = shuf([1, 2, 3, 4, 5, 6, 7, 8, 9], r).slice(0, 3);
    const sorted = [...digits].sort((a, b) => a - b);
    const wantMax = ri(r, 0, 1) === 1;
    const maxN = sorted[2] * 100 + sorted[1] * 10 + sorted[0];
    const minN = sorted[0] * 100 + sorted[1] * 10 + sorted[2];
    const c = wantMax ? maxN : minN;
    const perms = [
      sorted[2] * 100 + sorted[0] * 10 + sorted[1],
      sorted[1] * 100 + sorted[2] * 10 + sorted[0],
      sorted[1] * 100 + sorted[0] * 10 + sorted[2],
      sorted[0] * 100 + sorted[2] * 10 + sorted[1],
      wantMax ? minN : maxN
    ];
    return {
      q: `Dari angka ${digits.join(", ")}, bilangan 3 angka paling ${wantMax ? "besar" : "kecil"} yang dapat disusun tanpa mengulang angka adalah ...`,
      c,
      ex: `Untuk mendapat bilangan paling ${wantMax ? "besar" : "kecil"}, urutkan angka dari yang ${wantMax ? "terbesar ke terkecil" : "terkecil ke terbesar"}: ${c}.`,
      pref: perms
    };
  },

  // Bank 12 (11): Teka-teki angka
  r => {
    const mode = ri(r, 0, 3);
    if (mode === 0) {
      const x = ri(r, 3, 18);
      const a = ri(r, 2, 12);
      const b = ri(r, 2, 5);
      const result = (x + a) * b;
      return {
        q: `Aku adalah suatu bilangan. Jika aku ditambah ${a}, lalu hasilnya dikali ${b}, menjadi ${result}. Bilangan berapakah aku?`,
        c: x,
        ex: `Kerjakan mundur: ${result} ÷ ${b} = ${x + a}, lalu ${x + a} − ${a} = ${x}.`,
        pref: [x + a, x + 1, x - 1, x + 2, Math.floor(result / b) + a]
      };
    }
    if (mode === 1) {
      const small = ri(r, 3, 25);
      const d = ri(r, 2, 14);
      const big = small + d;
      const sum = big + small;
      const askBig = ri(r, 0, 1) === 1;
      const c = askBig ? big : small;
      return {
        q: `Jumlah dua bilangan adalah ${sum} dan selisihnya ${d}. Bilangan yang lebih ${askBig ? "besar" : "kecil"} adalah ...`,
        c,
        ex: askBig
          ? `Bilangan besar = (${sum} + ${d}) ÷ 2 = ${sum + d} ÷ 2 = ${big}. Cek: ${big} + ${small} = ${sum}.`
          : `Bilangan kecil = (${sum} − ${d}) ÷ 2 = ${sum - d} ÷ 2 = ${small}. Cek: ${big} − ${small} = ${d}.`,
        pref: [askBig ? small : big, c + 1, Math.max(0, c - 1), c + 2, Math.floor(sum / 2)]
      };
    }
    if (mode === 2) {
      const small = ri(r, 5, 35);
      const sum = small + (small + 1);
      return {
        q: `Jumlah dua bilangan berurutan adalah ${sum}. Bilangan yang lebih kecil adalah ...`,
        c: small,
        ex: `Jika dua bilangan berurutan dijumlahkan, (${sum} − 1) ÷ 2 = ${small}. Pasangannya ${small} dan ${small + 1} (${small} + ${small + 1} = ${sum}).`,
        pref: [small + 1, small - 1, small + 2, Math.floor(sum / 2) + 1, small - 2]
      };
    }
    const a = ri(r, 4, 18);
    const b = ri(r, 3, 15);
    const t1 = 2 * a + b;
    const t2 = a + b;
    return {
      q: `Diketahui A + A + B = ${t1} dan A + B = ${t2}. Nilai A adalah ...`,
      c: a,
      ex: `Karena A + B = ${t2}, maka A + ${t2} = ${t1}. Jadi A = ${t1} − ${t2} = ${a}.`,
      pref: [b, a + 1, a - 1, a + 2, t2]
    };
  },

  // Bank 13 (12): Keliling bangun datar (dilengkapi SVG visual)
  r => {
    const mode = ri(r, 0, 3);
    if (mode === 0) {
      const s = ri(r, 3, 25);
      const c = 4 * s;
      return {
        q: `Perhatikan gambar persegi berikut. Keliling persegi dengan sisi ${s} cm adalah ...`,
        c,
        ex: `Persegi punya 4 sisi sama panjang. Keliling = 4 × ${s} = ${c} cm.`,
        unit: " cm",
        pref: [s * s, 2 * s, c + 4, Math.max(0, c - 4), s + 4],
        svg: svgSquare(s)
      };
    }
    if (mode === 1) {
      const l = ri(r, 3, 18);
      const p = ri(r, l + 2, 30);
      const c = 2 * (p + l);
      return {
        q: `Hitung keliling persegi panjang berukuran panjang ${p} cm dan lebar ${l} cm pada gambar berikut:`,
        c,
        ex: `Keliling persegi panjang = 2 × (${p} + ${l}) = 2 × ${p + l} = ${c} cm.`,
        unit: " cm",
        pref: [p + l, p * l, 2 * p + l, p + 2 * l, c + 2],
        svg: svgRect(p, l)
      };
    }
    if (mode === 2) {
      const a = ri(r, 5, 16);
      const b = ri(r, 5, 16);
      const d = ri(r, Math.abs(a - b) + 2, a + b - 2);
      const c = a + b + d;
      return {
        q: `Sebuah segitiga memiliki sisi ${a} cm, ${b} cm, dan ${d} cm seperti pada gambar. Kelilingnya adalah ...`,
        c,
        ex: `Keliling segitiga adalah jumlah ketiga sisinya: ${a} + ${b} + ${d} = ${c} cm.`,
        unit: " cm",
        pref: [a + b, c + 2, Math.max(0, c - 2), c + 1, a * 3],
        svg: svgTriangle(a, b, d)
      };
    }
    if (ri(r, 0, 1) === 0) {
      const s = ri(r, 4, 24);
      const k = 4 * s;
      return {
        q: `Keliling sebuah persegi adalah ${k} cm. Panjang satu sisi persegi tersebut adalah ...`,
        c: s,
        ex: `Karena keliling persegi = 4 × sisi, maka panjang sisi = ${k} ÷ 4 = ${s} cm.`,
        unit: " cm",
        pref: [Math.floor(k / 2), s + 2, Math.max(0, s - 2), s + 4, k - 4]
      };
    }
    const l = ri(r, 3, 14);
    const p = ri(r, l + 2, 24);
    const k = 2 * (p + l);
    return {
      q: `Keliling sebuah persegi panjang adalah ${k} cm dan lebarnya ${l} cm. Panjangnya adalah ...`,
      c: p,
      ex: `Setengah keliling (panjang + lebar) = ${k} ÷ 2 = ${p + l} cm. Jadi panjang = ${p + l} − ${l} = ${p} cm.`,
      unit: " cm",
      pref: [k - l, p + l, p + 2, Math.max(0, p - 2), l]
    };
  },

  // Bank 14 (13): Luas persegi panjang dan persegi (dilengkapi SVG visual)
  r => {
    const mode = ri(r, 0, 3);
    if (mode === 0) {
      const s = ri(r, 2, 16);
      const c = s * s;
      return {
        q: `Luas persegi pada gambar berikut dengan panjang sisi ${s} cm adalah ...`,
        c,
        ex: `Luas persegi = sisi × sisi = ${s} × ${s} = ${c} cm².`,
        unit: " cm²",
        pref: [4 * s, 2 * s, c + s, Math.max(0, c - s), c + 1],
        svg: svgSquare(s)
      };
    }
    if (mode === 1) {
      const l = ri(r, 2, 14);
      const p = ri(r, l + 2, 22);
      const c = p * l;
      return {
        q: `Hitung luas persegi panjang dengan panjang ${p} cm dan lebar ${l} cm berikut:`,
        c,
        ex: `Luas persegi panjang = panjang × lebar = ${p} × ${l} = ${c} cm².`,
        unit: " cm²",
        pref: [2 * (p + l), p + l, c + l, Math.max(0, c - l), c + p],
        svg: svgRect(p, l)
      };
    }
    if (mode === 2) {
      const l = ri(r, 3, 12);
      const p = ri(r, l + 2, 20);
      const luas = p * l;
      return {
        q: `Luas sebuah persegi panjang adalah ${luas} cm². Jika lebarnya ${l} cm, panjangnya adalah ...`,
        c: p,
        ex: `Panjang = luas ÷ lebar = ${luas} ÷ ${l} = ${p} cm.`,
        unit: " cm",
        pref: [p + 1, p - 1, p + 2, l, Math.max(0, luas - l)]
      };
    }
    const P = ri(r, 8, 16);
    const L = ri(r, 6, P - 1);
    const s = ri(r, 2, L - 2);
    const c = P * L - s * s;
    return {
      q: `Karton berukuran ${P} cm × ${L} cm dilubangi tengahnya berbentuk persegi bersisi ${s} cm seperti pada gambar. Luas karton tersisa adalah ...`,
      c,
      ex: `Luas awal = ${P} × ${L} = ${P * L} cm². Luas lubang = ${s} × ${s} = ${s * s} cm². Sisa = ${P * L} − ${s * s} = ${c} cm².`,
      unit: " cm²",
      pref: [P * L + s * s, P * L, P * L - 4 * s, c + s, Math.max(0, c - s)],
      svg: svgCutoutRect(P, L, s)
    };
  },

  // Bank 15 (14): Pecahan sederhana (dilengkapi diagram batang SVG)
  r => {
    const mode = ri(r, 0, 3);
    const pairs: [number, number][] = [
      [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5]
    ];

    if (mode === 0) {
      const [num, den] = pk(r, pairs);
      const mult = ri(r, 2, 12);
      const total = den * mult;
      const c = num * mult;
      return {
        q: `Nilai dari ${num}/${den} bagian dari ${total} adalah ...`,
        c,
        ex: `Bagilah ${total} dengan ${den}: ${total} ÷ ${den} = ${mult}. Lalu kalikan ${num}: ${num} × ${mult} = ${c}.`,
        pref: [mult, (den - num) * mult, c + 1, Math.max(0, c - 1), total - num],
        svg: svgFractionBar(num, den)
      };
    }
    if (mode === 1) {
      const nm = pk(r, NM);
      const it = pk(r, IT);
      const [num, den] = pk(r, pairs);
      const mult = ri(r, 2, 10);
      const total = den * mult;
      const given = num * mult;
      const c = total - given;
      return {
        q: `${nm} mempunyai ${total} ${it}. Sebanyak ${num}/${den} bagian diberikan kepada temannya. Sisa ${it} ${nm} adalah ...`,
        c,
        ex: `Yang diberikan = ${num}/${den} × ${total} = ${given}. Jadi sisanya = ${total} − ${given} = ${c} ${it}.`,
        unit: ` ${it}`,
        pref: [given, mult, c + mult, Math.max(0, c - 1), total - num],
        svg: svgFractionBar(num, den)
      };
    }
    if (mode === 2) {
      const nm = pk(r, NM);
      const den = ri(r, 4, 10);
      const eaten = ri(r, 1, den - 2);
      const c = den - eaten;
      return {
        q: `Sebuah kue dipotong menjadi ${den} bagian sama besar. ${nm} memakan ${eaten} potong (bagian berwarna). Berapa potong kue yang tersisa?`,
        c,
        ex: `Kue mula-mula ada ${den} potong. Setelah dimakan ${eaten} potong, sisanya ${den} − ${eaten} = ${c} potong.`,
        unit: " potong",
        pref: [eaten, c + 1, Math.max(0, c - 1), den, c + 2],
        svg: svgFractionBar(eaten, den)
      };
    }
    const den = ri(r, 4, 10);
    const a = ri(r, 1, den - 2);
    const b = ri(r, 1, den - a);
    const c = a + b;
    return {
      q: `Pada penjumlahan ${a}/${den} + ${b}/${den} = .../${den}, bilangan yang tepat untuk mengisi titik-titik adalah ...`,
      c,
      ex: `Karena penyebutnya sudah sama (${den}), jumlahkan pembilangnya saja: ${a} + ${b} = ${c}.`,
      pref: [a + b + den, Math.abs(a - b), c + 1, Math.max(0, c - 1), den]
    };
  },

  // Bank 16 (15): Perkalian lanjut (2 angka × 1 angka)
  r => {
    const a = ri(r, 12, 96);
    const b = ri(r, 2, 9);
    const prod = a * b;
    const p = Math.floor(a / 10) * 10;
    const s = a % 10;
    const mode = ri(r, 0, 2);

    if (mode === 0) {
      const noCarry = p * b + ((s * b) % 10);
      return {
        q: `${a} × ${b} = ...`,
        c: prod,
        ex: `Uraikan ${a} = ${p} + ${s}. Hitung (${p} × ${b}) + (${s} × ${b}) = ${p * b} + ${s * b} = ${fmt(prod)}.`,
        pref: [noCarry, prod + 10, Math.max(0, prod - 10), prod + b, prod - b]
      };
    }
    if (mode === 1) {
      const nm = pk(r, NM);
      const it = pk(r, IT);
      return {
        q: `${nm} membeli ${b} dus ${it}. Setiap dus berisi ${a} buah. Jumlah seluruh ${it} adalah ...`,
        c: prod,
        ex: `Total = ${b} × ${a} = (${b} × ${p}) + (${b} × ${s}) = ${b * p} + ${b * s} = ${fmt(prod)} ${it}.`,
        unit: ` ${it}`,
        pref: [a + b, prod + a, Math.max(0, prod - a), prod + 10, Math.max(0, prod - 10)]
      };
    }
    const b2 = ri(r, 2, 6);
    const a2 = ri(r, 12, 55);
    const d = ri(r, 5, 30);
    const c = a2 * b2 + d;
    return {
      q: `${a2} × ${b2} + ${d} = ...`,
      c,
      ex: `Kerjakan perkalian dahulu: ${a2} × ${b2} = ${a2 * b2}. Lalu tambahkan ${d}: ${a2 * b2} + ${d} = ${fmt(c)}.`,
      pref: [a2 * (b2 + d), a2 * b2, c + 10, Math.max(0, c - 10), a2 + b2 + d]
    };
  },

  // Bank 17 (16): Bekerja mundur
  r => {
    const nm = pk(r, NM);
    const it = pk(r, IT);
    const mode = ri(r, 0, 3);

    if (mode === 0) {
      const start = ri(r, 10, 60);
      const a = ri(r, 5, 25);
      const b = ri(r, 3, start + a - 2);
      const result = start + a - b;
      return {
        q: `${nm} memikirkan suatu bilangan. Setelah ditambah ${a} lalu dikurangi ${b}, hasilnya adalah ${result}. Bilangan mula-mula adalah ...`,
        c: start,
        ex: `Bekerja mundur dari ${result}: tambah kembali ${b} (${result} + ${b} = ${result + b}), lalu kurangi ${a} (${result + b} − ${a} = ${start}).`,
        pref: [result + a - b, start + 1, start - 1, start + 2, result]
      };
    }
    if (mode === 1) {
      const start = ri(r, 3, 20);
      const m = ri(r, 2, 5);
      const a = ri(r, 2, 20);
      const result = start * m + a;
      return {
        q: `Suatu bilangan dikali ${m} lalu ditambah ${a} menghasilkan ${result}. Bilangan mula-mula adalah ...`,
        c: start,
        ex: `Kerjakan mundur: (${result} − ${a}) ÷ ${m} = ${result - a} ÷ ${m} = ${start}.`,
        pref: [Math.floor((result + a) / m), start + 1, start - 1, start + 2, result - a]
      };
    }
    if (mode === 2) {
      const half = ri(r, 5, 28);
      const start = half * 2;
      const bought = ri(r, 3, 18);
      const result = half + bought;
      return {
        q: `Setengah dari ${it} ${nm} diberikan ke adiknya. Lalu ${nm} membeli ${bought} ${it} lagi sehingga sekarang ada ${result} ${it}. Banyak ${it} mula-mula adalah ...`,
        c: start,
        ex: `Sebelum membeli ${bought}, sisa ${it} ada ${result} − ${bought} = ${half}. Karena itu setengah dari mula-mula, mula-mula = 2 × ${half} = ${start}.`,
        unit: ` ${it}`,
        pref: [half, result + bought, start + bought, start - 2, start + 2]
      };
    }
    const start = ri(r, 12, 40);
    const out1 = ri(r, 4, start - 3);
    const in1 = ri(r, 3, 18);
    const result = start - out1 + in1;
    return {
      q: `Di dalam bus ada sejumlah penumpang. Di halte pertama ${out1} orang turun dan ${in1} orang naik, sehingga sekarang ada ${result} penumpang. Banyak penumpang mula-mula adalah ...`,
      c: start,
      ex: `Bekerja mundur: ${result} − ${in1} + ${out1} = ${result - in1} + ${out1} = ${start} penumpang.`,
      unit: " orang",
      pref: [result + in1 - out1, start + 2, Math.max(0, start - 2), result - in1, result + out1]
    };
  },

  // Bank 18 (17): Pembagian cerita
  r => {
    const nm = pk(r, NM);
    const it = pk(r, IT);
    const mode = ri(r, 0, 2);

    if (mode === 0) {
      const k = ri(r, 3, 12);
      const qVal = ri(r, 4, 24);
      const n = k * qVal;
      return {
        q: `${nm} akan memasukkan ${n} ${it} ke dalam kotak. Setiap kotak berisi tepat ${k} ${it}. Banyak kotak yang dibutuhkan adalah ...`,
        c: qVal,
        ex: `Banyak kotak = ${n} ÷ ${k} = ${qVal} kotak.`,
        unit: " kotak",
        pref: [qVal + 1, qVal - 1, qVal + 2, k, n - k]
      };
    }
    if (mode === 1) {
      const k = ri(r, 4, 9);
      const qVal = ri(r, 3, 14);
      const rem = ri(r, 1, k - 1);
      const n = k * qVal + rem;
      const askBoxes = ri(r, 0, 1) === 1;
      if (askBoxes) {
        const c = qVal + 1;
        return {
          q: `Ada ${n} ${it} yang akan dimasukkan ke dalam dus. Setiap dus maksimal memuat ${k} ${it}. Paling sedikit berapa dus yang dibutuhkan agar semua masuk?`,
          c,
          ex: `${n} ÷ ${k} = ${qVal} dus penuh bersisa ${rem} ${it}. Sisa ${rem} ${it} tetap perlu 1 dus lagi, jadi ${qVal} + 1 = ${c} dus.`,
          unit: " dus",
          pref: [qVal, rem, c + 1, Math.max(0, qVal - 1), k]
        };
      }
      return {
        q: `Sebanyak ${n} ${it} dibagi rata kepada ${k} anak sebanyak mungkin. Berapa sisa ${it} yang tidak terbagi rata?`,
        c: rem,
        ex: `${k} × ${qVal} = ${k * qVal}. Maka sisa yang tidak terbagi rata adalah ${n} − ${k * qVal} = ${rem} ${it}.`,
        unit: ` ${it}`,
        pref: [qVal, rem + 1, Math.max(0, rem - 1), k - rem, qVal + rem]
      };
    }
    const eaten = ri(r, 3, 15);
    const k = ri(r, 3, 8);
    const qVal = ri(r, 4, 15);
    const n = eaten + k * qVal;
    return {
      q: `${nm} mempunyai ${n} ${it}. Sebanyak ${eaten} ${it} disimpan sendiri, sisanya dibagi sama rata kepada ${k} temannya. Tiap teman menerima ...`,
      c: qVal,
      ex: `Sisa yang dibagikan = ${n} − ${eaten} = ${k * qVal}. Tiap teman mendapat ${k * qVal} ÷ ${k} = ${qVal} ${it}.`,
      unit: ` ${it}`,
      pref: [qVal + 1, qVal - 1, k, k * qVal, qVal + 2]
    };
  },

  // Bank 19 (18): Simulasi campuran 1 (dari bank 7-12)
  r => G[ri(r, 6, 11)](r),

  // Bank 20 (19): Simulasi campuran 2 (dari bank 13-18)
  r => G[ri(r, 12, 17)](r)
];

export const TT = [
  "Penjumlahan sampai 100",
  "Pengurangan sampai 100",
  "Tambah-kurang sampai 1.000",
  "Nilai tempat",
  "Perkalian dasar (2, 3, 4, 5, 10)",
  "Pembagian dasar",
  "Pola bilangan",
  "Soal cerita 1 langkah",
  "Soal cerita 2 langkah",
  "Uang dan berhitung",
  "Membandingkan bilangan",
  "Teka-teki angka",
  "Keliling bangun datar",
  "Luas persegi panjang dan persegi",
  "Pecahan sederhana",
  "Perkalian lanjut (2 angka × 1 angka)",
  "Bekerja mundur",
  "Pembagian cerita",
  "Simulasi campuran 1 (bank 7–12)",
  "Simulasi campuran 2 (bank 13–18)"
] as const;

export const BANK_TOPICS = [
  "penjumlahan",
  "pengurangan",
  "campuran_1000",
  "nilai_tempat",
  "perkalian_dasar",
  "pembagian_dasar",
  "pola",
  "cerita_1_langkah",
  "cerita_2_langkah",
  "uang",
  "perbandingan",
  "teka_teki",
  "keliling",
  "luas",
  "pecahan",
  "perkalian_lanjut",
  "bekerja_mundur",
  "pembagian_cerita",
  "simulasi_1",
  "simulasi_2"
] as const;

export const ST: StageMeta[] = [
  { stage: 1, name: "Tahap 1: Fondasi", period: "Des 2026 – Mar 2027", banks: [0, 1, 2, 3, 4, 5] },
  { stage: 2, name: "Tahap 2: Pola Olimpiade", period: "Apr – Jun 2027", banks: [6, 7, 8, 9, 10, 11] },
  { stage: 3, name: "Tahap 3: Materi Kelas 3", period: "Jul – Agu 2027", banks: [12, 13, 14, 15, 16, 17] },
  { stage: 4, name: "Tahap 4: Simulasi", period: "Sep – Nov 2027", banks: [18, 19] }
];

export const BANKS_META: BankMeta[] = TT.map((title, index) => {
  const stageObj = ST.find(s => s.banks.includes(index));
  return {
    id: index + 1,
    index,
    title,
    stage: stageObj ? stageObj.stage : 1,
    topic: BANK_TOPICS[index],
    generator: index < 18 ? `G[${index}]` : `mix(G[${index === 18 ? "6..11" : "12..17"}])`
  };
});

/**
 * Membangun 25 soal unik untuk satu bank berdasarkan seed deterministik.
 * Dapat menyisipkan soal kurasi manual (jika disediakan) untuk bank pola/logika.
 */
export function build(
  bi: number,
  shift = 0,
  curated: CuratedQuestionInput[] = []
): BuiltQuestion[] {
  const qs: BuiltQuestion[] = [];
  const seen = new Set<string>();
  const letters = ["A", "B", "C", "D", "E"] as const;

  // Jika ada soal kurasi manual untuk bank ini dan shift == 0, masukkan terlebih dahulu
  if (shift === 0 && curated.length > 0) {
    for (const item of curated) {
      if (qs.length >= 25) break;
      if (seen.has(item.prompt)) continue;
      seen.add(item.prompt);
      qs.push({
        q: item.prompt,
        o: letters.map(l => item.options[l]),
        a: letters.indexOf(item.correct),
        ex: item.explanation,
        svg: item.svg
      });
    }
  }

  for (let s = 0; s < 800 && qs.length < 25; s++) {
    const seed = computeSeed(bi, s, shift);
    const r = R(seed);
    const { q, c, ex, unit = "", pref = [], svg } = G[bi](r);

    if (seen.has(q)) continue;
    seen.add(q);

    const dSet = new Set<number>();
    const cleanPref = shuf(
      [...new Set(pref)].filter(x => Number.isInteger(x) && x >= 0 && x !== c),
      r
    );
    for (const x of cleanPref) {
      if (dSet.size < 4) dSet.add(x);
    }

    const fallbacks = [
      c + 1, c - 1, c + 2, c - 2, c + 3, c - 3,
      c + 4, c - 4, c + 5, c - 5, c + 10, c - 10,
      c + 6, c * 2, c + 7, c + 8, c + 9, c + 11, c + 12
    ];
    for (const x of fallbacks) {
      if (dSet.size >= 4) break;
      if (Number.isInteger(x) && x >= 0 && x !== c) dSet.add(x);
    }

    const rawOpts = shuf([c, ...dSet], r);
    const a = rawOpts.indexOf(c);
    const o = rawOpts.map(v => fmt(v) + unit);
    qs.push({ q, o, a, ex, svg });
  }

  return qs;
}
