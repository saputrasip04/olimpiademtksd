/**
 * Pembangun diagram SVG sederhana untuk soal geometri & pecahan.
 * Memakai CSS custom properties agar otomatis adaptif di mode terang/gelap.
 */

export function svgSquare(sideCm: number): string {
  return `
    <svg class="q-svg" viewBox="0 0 240 160" role="img" aria-label="Persegi dengan sisi ${sideCm} cm">
      <rect x="65" y="25" width="100" height="100" rx="4" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3" />
      <text x="115" y="18" text-anchor="middle" fill="var(--text)" font-size="14" font-weight="700">${sideCm} cm</text>
      <text x="175" y="80" text-anchor="start" fill="var(--text)" font-size="14" font-weight="700">${sideCm} cm</text>
    </svg>
  `.trim();
}

export function svgRect(p: number, l: number): string {
  const w = 150;
  const h = Math.max(55, Math.min(100, Math.round((l / Math.max(p, 1)) * w)));
  const y = Math.round((150 - h) / 2);
  return `
    <svg class="q-svg" viewBox="0 0 260 160" role="img" aria-label="Persegi panjang berukuran ${p} cm kali ${l} cm">
      <rect x="45" y="${y}" width="${w}" height="${h}" rx="4" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3" />
      <text x="${45 + w / 2}" y="${y - 8}" text-anchor="middle" fill="var(--text)" font-size="14" font-weight="700">${p} cm</text>
      <text x="${45 + w + 10}" y="${y + h / 2 + 5}" text-anchor="start" fill="var(--text)" font-size="14" font-weight="700">${l} cm</text>
    </svg>
  `.trim();
}

export function svgTriangle(a: number, b: number, c: number): string {
  return `
    <svg class="q-svg" viewBox="0 0 240 160" role="img" aria-label="Segitiga dengan sisi ${a} cm, ${b} cm, dan ${c} cm">
      <polygon points="120,24 44,130 196,130" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round" />
      <text x="72" y="72" text-anchor="end" fill="var(--text)" font-size="14" font-weight="700">${a} cm</text>
      <text x="168" y="72" text-anchor="start" fill="var(--text)" font-size="14" font-weight="700">${b} cm</text>
      <text x="120" y="150" text-anchor="middle" fill="var(--text)" font-size="14" font-weight="700">${c} cm</text>
    </svg>
  `.trim();
}

export function svgCutoutRect(P: number, L: number, s: number): string {
  return `
    <svg class="q-svg" viewBox="0 0 260 165" role="img" aria-label="Persegi panjang ${P} cm kali ${L} cm dengan lubang persegi sisi ${s} cm">
      <rect x="45" y="25" width="150" height="100" rx="4" fill="var(--primary-soft)" stroke="var(--primary)" stroke-width="3" />
      <rect x="98" y="53" width="44" height="44" rx="2" fill="var(--card)" stroke="var(--bad-border)" stroke-width="2.5" stroke-dasharray="5 3" />
      <text x="120" y="18" text-anchor="middle" fill="var(--text)" font-size="13" font-weight="700">${P} cm</text>
      <text x="204" y="80" text-anchor="start" fill="var(--text)" font-size="13" font-weight="700">${L} cm</text>
      <text x="120" y="79" text-anchor="middle" fill="var(--bad-text)" font-size="12" font-weight="700">${s}×${s}</text>
    </svg>
  `.trim();
}

export function svgFractionBar(num: number, den: number): string {
  const totalW = 220;
  const startX = 15;
  const cellW = totalW / den;
  const cells = Array.from({ length: den }, (_, idx) => {
    const filled = idx < num;
    return `<rect x="${(startX + idx * cellW).toFixed(1)}" y="35" width="${cellW.toFixed(1)}" height="44" fill="${filled ? "var(--primary)" : "var(--card)"}" stroke="var(--text)" stroke-width="2" />`;
  }).join("");
  return `
    <svg class="q-svg" viewBox="0 0 250 110" role="img" aria-label="Diagram batang pecahan ${num} dari ${den} bagian">
      ${cells}
      <text x="125" y="100" text-anchor="middle" fill="var(--muted)" font-size="13" font-weight="700">${num} bagian diwarnai dari ${den} bagian sama besar</text>
    </svg>
  `.trim();
}
