import test from 'node:test';
import assert from 'node:assert/strict';
import { parsujKalendarzHtml, filtrujWydarzenia } from '../api/wydarzenia.mjs';

const PRZYKLAD_HTML = `
<script>
var UP="https://nieruchomoscispodlady.pl/wp-content/uploads/2026/11/";
var W=[
  {d:"2026-12-02",od:"10:00",do:"11:30",t:"web",n:"Miniony webinar",o:"Już się odbył",m:"Online",u:"https://nieruchomoscispodlady.pl/miniony/",img:UP+"miniony.jpg",poz:"50% 50%"},
  {d:"2027-01-07",od:"9:00",do:"10:30",t:"web",n:"Nowy webinar z kalendarza",o:"Bezpłatny webinar",m:"Online",u:"https://nieruchomoscispodlady.pl/nowy-webinar/",img:"https://nieruchomoscispodlady.pl/wp-content/uploads/2026/12/nowy.jpg",poz:"80% 30%"},
  {d:"2027-01-20",od:"",do:"",t:"warsz",n:"Warsztaty AI dla agentów nieruchomości, start",o:"Dzień 1",m:"Online",u:"https://nieruchomoscispodlady.pl/produkt/warsztaty-ai-dla-agentow-nieruchomosci-20-do-22-stycznia-2027/",img:"https://nieruchomoscispodlady.pl/wp-content/uploads/2026/12/b.jpg"},
  {d:"2027-01-21",od:"",do:"",t:"warsz",n:"Warsztaty AI, dzień 2",o:"Dzień 2",m:"Stacjonarnie",u:"https://nieruchomoscispodlady.pl/produkt/warsztaty-ai-dla-agentow-nieruchomosci-20-do-22-stycznia-2027/",img:"https://nieruchomoscispodlady.pl/wp-content/uploads/2026/12/b.jpg"},
  {d:"2027-01-22",od:"",do:"",t:"warsz",n:"Warsztaty AI, dzień 3",o:"Dzień 3",m:"Stacjonarnie",u:"https://nieruchomoscispodlady.pl/produkt/warsztaty-ai-dla-agentow-nieruchomosci-20-do-22-stycznia-2027/",img:"https://nieruchomoscispodlady.pl/wp-content/uploads/2026/12/b.jpg"}
];
</script>
`;

test('parsuje kalendarz NSL i scala 3 dni Warsztatów AI w 1 wpis z 3 blokami .ics', () => {
  const lista = parsujKalendarzHtml(PRZYKLAD_HTML);
  assert.equal(lista.length, 3);
  const warsz = lista.find(w => w.id === 'warsztaty');
  assert.ok(warsz);
  assert.equal(warsz.kiedy, '20 do 22 stycznia 2027');
  assert.equal(warsz.dni.length, 3);
  assert.equal(warsz.link, '#warsztaty');
  assert.equal(warsz.img, 'img/warsztaty-ai-1200x628.jpg');
});

test('automatycznie ukrywa minione wydarzenia i pokazuje tylko przyszłe (w tym nowo dodane)', () => {
  const lista = parsujKalendarzHtml(PRZYKLAD_HTML);
  const teraz = new Date('2026-12-21T16:00:00+01:00').getTime();
  const stan = filtrujWydarzenia(lista, teraz);

  assert.equal(stan.nadchodzace.length, 2);
  assert.equal(stan.nadchodzace[0].tyt, 'Nowy webinar z kalendarza');
  assert.equal(stan.nadchodzace[1].id, 'warsztaty');
  assert.equal(stan.zaNami.length, 1);
  assert.equal(stan.zaNami[0].tyt, 'Miniony webinar');
  assert.equal(stan.opcjeZapisu.length, 1);
  assert.equal(stan.opcjeZapisu[0].value, 'warsztaty');
});

test('po zakończeniu warsztatów formularz przełącza się na listę oczekujących zamiast nieaktualnej daty', () => {
  const lista = parsujKalendarzHtml(PRZYKLAD_HTML);
  const poWarsztatach = new Date('2027-02-01T10:00:00+01:00').getTime();
  const stan = filtrujWydarzenia(lista, poWarsztatach);

  assert.equal(stan.nadchodzace.length, 0);
  assert.equal(stan.opcjeZapisu.length, 1);
  assert.match(stan.opcjeZapisu[0].tytul, /Lista oczekujących/i);
});
