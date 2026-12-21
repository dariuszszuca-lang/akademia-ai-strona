// Mechaniczna bramka przed pracą wizualną z generatorem obrazów (np. gemini-nano-banana-3).
// Zwraca: 0 = PASS, 2 = BLOCK (402 wyczerpane kredyty), 3 = BLOCK (429 limit free tier), 4 = BLOCK (brak klucza / błąd).
// Nigdy nie wypisuje wartości kluczy API.

import fs from 'fs';
import os from 'os';
import path from 'path';

const MODEL = process.argv[2] || 'gemini-nano-banana-3';
const SECRETS_DIR = path.join(os.homedir(), '.secrets');
const PLIKI_KLUCZY = ['ads-image.env', 'tools-myway-ai-reels.env', 'tools-mail-asystent.env'];

function wczytajKlucze() {
  const znalezione = [];
  const widziane = new Set();
  for (const plik of PLIKI_KLUCZY) {
    const pelna = path.join(SECRETS_DIR, plik);
    if (!fs.existsSync(pelna)) continue;
    const linie = fs.readFileSync(pelna, 'utf8').split(/\r?\n/);
    for (const l of linie) {
      const m = l.trim().match(/^(?:export\s+)?([A-Z0-9_]*(?:GEMINI|GOOGLE_AI|NANOBANANA)[A-Z0-9_]*)=(.+)$/);
      if (!m) continue;
      const val = m[2].trim().replace(/^["']|["']$/g, '');
      if (val.length > 20 && !widziane.has(val)) {
        widziane.add(val);
        znalezione.push({ zrodlo: plik, zmienna: m[1], klucz: val });
      }
    }
  }
  return znalezione;
}

async function sprawdzKlucz({ zrodlo, zmienna, klucz }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(klucz)}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: 'a single pink dot on white background' }] }],
      generationConfig: { responseModalities: ['IMAGE'] }
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (r.ok) return { ok: true, kod: r.status, zrodlo, zmienna };
  const txt = await r.text();
  return { ok: false, kod: r.status, zrodlo, zmienna, info: txt.replace(/\s+/g, ' ').slice(0, 140) };
}

const klucze = wczytajKlucze();
if (!klucze.length) {
  console.log(`BLOCK: brak lokalnych kluczy API dla modelu ${MODEL}`);
  process.exit(4);
}

const wyniki = [];
for (const k of klucze) {
  try {
    const w = await sprawdzKlucz(k);
    wyniki.push(w);
    if (w.ok) {
      console.log(`PASS: ${MODEL} dostępny (${w.zrodlo} / ${w.zmienna})`);
      process.exit(0);
    }
  } catch (e) {
    wyniki.push({ ok: false, kod: 0, zrodlo: k.zrodlo, zmienna: k.zmienna, info: String(e.message || e) });
  }
}

for (const w of wyniki) {
  console.log(`FAIL ${w.zrodlo} (${w.zmienna}) -> HTTP ${w.kod}: ${w.info}`);
}

if (wyniki.some(w => w.kod === 402)) {
  console.log('BLOCK: 402 wyczerpane kredyty prepayment w Google AI Studio (https://ai.studio/projects). Zatrzymaj przed generowaniem lub uzgodnij alternatywę.');
  process.exit(2);
}
if (wyniki.some(w => w.kod === 429)) {
  console.log('BLOCK: 429 brak kwoty na free tier dla modelu image.');
  process.exit(3);
}
console.log('BLOCK: generator obrazów niedostępny.');
process.exit(4);
