// Jedno źródło prawdy dla wydarzeń: czyta na żywo tablicę W z kalendarza NSL
// (https://nieruchomoscispodlady.pl/kalendarz-wydarzen/) i normalizuje dla akademia-ai-nieruchomosci.pl.

const ZRODLO_URL = 'https://nieruchomoscispodlady.pl/kalendarz-wydarzen/';
const MIES_SKROT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const MIES_DOP = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

function offsetPL(isoDate) {
  const [, m] = isoDate.split('-').map(Number);
  return m >= 4 && m <= 10 ? '+02:00' : '+01:00';
}

function godzina(g, def) {
  const v = (g || def || '10:00').trim();
  const [h, m = '00'] = v.split(':');
  return `${String(Number(h) || 0).padStart(2, '0')}:${String(Number(m) || 0).padStart(2, '0')}:00`;
}

function miastoZ(m) {
  if (!m) return '';
  if (/^online$/i.test(m.trim())) return 'online';
  const czesci = m.split(',').map(s => s.trim()).filter(Boolean);
  const ost = czesci[czesci.length - 1] || m;
  return ost.replace(/^(Hotel|Novotel)\s+/i, '').trim();
}

function slugZ(u, d, t) {
  try {
    const p = new URL(u).pathname.replace(/^\/|\/$/g, '').split('/').pop();
    if (p) return p.replace(/[^a-z0-9-]/gi, '').slice(0, 32).toLowerCase();
  } catch {}
  return `${t || 'wyd'}-${d}`;
}

function czytajObiekt(rawObj, up) {
  const out = {};
  // Dopasuj pola klucz:"wartość" lub klucz:UP+"wartość"
  const re = /([a-zA-Z_]+)\s*:\s*(?:(UP)\s*\+\s*)?"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(rawObj)) !== null) {
    const [, k, hasUp, val] = m;
    const decoded = val.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    out[k] = hasUp ? `${up}${decoded}` : decoded;
  }
  return out;
}

export function parsujKalendarzHtml(html) {
  const upMatch = html.match(/var\s+UP\s*=\s*"([^"]+)"/);
  const up = upMatch ? upMatch[1] : 'https://nieruchomoscispodlady.pl/wp-content/uploads/2026/11/';
  const wMatch = html.match(/var\s+W\s*=\s*\[([\s\S]*?)\];/);
  if (!wMatch) return [];

  const surowe = [];
  const objRe = /\{[^{}]+\}/g;
  let om;
  while ((om = objRe.exec(wMatch[1])) !== null) {
    const item = czytajObiekt(om[0], up);
    if (item.d && item.n) surowe.push(item);
  }

  // Grupuj wielodniowe wydarzenia o tym samym URL (np. 3 dni Warsztatów AI)
  const poUrl = new Map();
  const kolejnosc = [];
  for (const s of surowe) {
    const klucz = s.u ? `${s.t}:${s.u}` : `${s.t}:${s.d}:${s.n}`;
    if (!poUrl.has(klucz)) {
      poUrl.set(klucz, [s]);
      kolejnosc.push(klucz);
    } else {
      poUrl.get(klucz).push(s);
    }
  }

  const wynik = [];
  for (const klucz of kolejnosc) {
    const grupa = poUrl.get(klucz).sort((a, b) => a.d.localeCompare(b.d));
    const pierwszy = grupa[0];
    const ostatni = grupa[grupa.length - 1];
    const [rok, mies, dzien] = pierwszy.d.split('-').map(Number);
    const [, miesO, dzienO] = ostatni.d.split('-').map(Number);
    const offStart = offsetPL(pierwszy.d);
    const offEnd = offsetPL(ostatni.d);
    const jestWarsztatAI = pierwszy.t === 'warsz' && /warsztaty\s+ai/i.test(pierwszy.n);
    const typ = pierwszy.t === 'web' ? 'webinar' : (pierwszy.t === 'warsz' ? 'warsztaty' : 'spotkanie');

    if (jestWarsztatAI) {
      const kiedy = grupa.length > 1
        ? `${dzien} do ${dzienO} ${MIES_DOP[miesO - 1]} ${rok}`
        : `${dzien} ${MIES_DOP[mies - 1]} ${rok}`;
      wynik.push({
        id: 'warsztaty',
        typ: 'warsztaty',
        start: `${pierwszy.d}T${godzina(pierwszy.od, '09:00')}${offStart}`,
        koniec: `${ostatni.d}T${godzina(ostatni.do, '15:00')}${offEnd}`,
        dzien: String(dzien),
        mies: MIES_SKROT[mies - 1],
        kiedy,
        tyt: 'Warsztaty AI: asystent agenta',
        opis: '2 h online (20.01) + 2 dni stacjonarne (21 i 22.01). Porządki w mailach, montaż rolek, ogłoszenia i automatyzacje. 899 zł netto + VAT.',
        img: 'img/warsztaty-ai-1200x628.jpg',
        link: '#warsztaty',
        dalej: 'Zobacz program',
        miejsce: 'Online i stacjonarnie',
        zapisForm: true,
        cena: '899 zł netto + VAT',
        podtytulZapis: `${String(dzien).padStart(2, '0')}.${String(mies).padStart(2, '0')} online (2 h) + ${String(dzien + 1).padStart(2, '0')}–${String(dzienO).padStart(2, '0')}.${String(miesO).padStart(2, '0')} stacjonarnie (2 × 6 h)`,
        dni: grupa.map((g, idx) => ({
          start: `${g.d}T09:00:00${offsetPL(g.d)}`,
          koniec: `${g.d}T${idx === 0 ? '11:00:00' : '15:00:00'}${offsetPL(g.d)}`,
          tytul: idx === 0
            ? 'Warsztaty AI: start online (fundamenty)'
            : idx === 1
              ? 'Warsztaty AI: dzień 1 stacjonarny (Twój AI Team)'
              : 'Warsztaty AI: dzień 2 stacjonarny (automatyzacje)',
          miejsce: g.m || (idx === 0 ? 'Online' : 'Stacjonarnie')
        }))
      });
      continue;
    }

    const startH = godzina(pierwszy.od, typ === 'webinar' ? '10:00' : '10:00');
    const koniecH = godzina(ostatni.do, pierwszy.od ? `${Math.min(23, Number(pierwszy.od.split(':')[0]) + 2)}:00` : '20:00');
    const miejsceKrotkie = miastoZ(pierwszy.m);
    const czesciKiedy = [`${dzien} ${MIES_DOP[mies - 1]}${rok > 2026 ? ' ' + rok : ''}`];
    if (pierwszy.od) czesciKiedy.push(pierwszy.od);
    if (miejsceKrotkie) czesciKiedy.push(miejsceKrotkie);

    wynik.push({
      id: slugZ(pierwszy.u, pierwszy.d, pierwszy.t),
      typ,
      start: `${pierwszy.d}T${startH}${offStart}`,
      koniec: `${ostatni.d}T${koniecH}${offEnd}`,
      dzien: String(dzien),
      mies: MIES_SKROT[mies - 1],
      kiedy: czesciKiedy.join(', '),
      tyt: pierwszy.n,
      opis: pierwszy.o || '',
      img: pierwszy.img || '',
      poz: pierwszy.poz || '',
      link: pierwszy.u || 'https://nieruchomoscispodlady.pl/kalendarz-wydarzen/',
      dalej: typ === 'webinar' ? 'Zapisz się na webinar' : 'Zobacz szczegóły',
      miejsce: pierwszy.m || ''
    });
  }

  return wynik;
}

export function filtrujWydarzenia(wydarzenia, terazMs = Date.now()) {
  const zFlagami = wydarzenia.map(w => ({
    ...w,
    przod: new Date(w.koniec || w.start).getTime() > terazMs
  }));
  const nadchodzace = zFlagami
    .filter(w => w.przod)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const zaNami = zFlagami
    .filter(w => !w.przod)
    .sort((a, b) => new Date(b.start) - new Date(a.start));
  const opcjeZapisu = nadchodzace
    .filter(w => w.zapisForm || w.typ === 'warsztaty')
    .map(w => ({
      value: w.id === 'warsztaty' ? 'warsztaty' : w.id,
      tytul: w.cena ? `${w.tyt.replace(/:.*/, '')} · ${w.cena}` : w.tyt,
      podtytul: w.podtytulZapis || w.kiedy
    }));
  if (!opcjeZapisu.length) {
    opcjeZapisu.push({
      value: 'warsztaty',
      tytul: 'Lista oczekujących na kolejną edycję',
      podtytul: 'Odezwiemy się, gdy otworzymy nowy termin warsztatów AI'
    });
  }
  return { nadchodzace, zaNami, opcjeZapisu, najblizsze: nadchodzace[0] || null };
}

export default async function handler(req, res) {
  try {
    const r = await fetch(ZRODLO_URL, {
      headers: { 'User-Agent': 'AkademiaAI-KalendarzSync/1.0' },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const html = await r.text();
    const wydarzenia = parsujKalendarzHtml(html);
    if (!wydarzenia.length) throw new Error('Pusta lista wydarzeń ze źródła');

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).json({
      zrodlo: ZRODLO_URL,
      zaktualizowano: new Date().toISOString(),
      wydarzenia
    });
  } catch (err) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(err.message || err) });
  }
}
