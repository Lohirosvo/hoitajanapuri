/* Hoitajanapuri – service worker
   Tallentaa puhelimeen vain sovelluksen omat tiedostot, jotta sovellus aukeaa
   ilman verkkoa. Ei käsittele eikä tallenna käyttäjän tietoja. Muiden sivustojen
   (esim. OpenStreetMap) pyyntöihin ei kosketa.
   Kun päivität index.html:n, nosta VERSIO-numeroa yhdellä. */
const VERSIO = 'hoitajanapuri-v4';
const TIEDOSTOT = [
  './',
  'index.html',
  'manifest.webmanifest',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIO).then((c) => c.addAll(TIEDOSTOT)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // Poistetaan vain Hoitajanapurin omat vanhat versiot. Kaikki lohirosvo.github.io-sovellukset
      // (esim. Perheenapuri) jakavat saman välimuistin, joten muiden välimuisteihin ei kosketa.
      .then((avaimet) => Promise.all(avaimet.filter((k) => k.startsWith('hoitajanapuri-') && k !== VERSIO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function tallenna(pyynto, vastaus) {
  if (vastaus && vastaus.ok) {
    const kopio = vastaus.clone();
    caches.open(VERSIO).then((c) => c.put(pyynto, kopio));
  }
  return vastaus;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Sivu: ensin verkko (saa päivitykset), 4 s jälkeen tai ilman verkkoa tallennettu versio.
    const verkosta = fetch(req).then((res) => tallenna(req, res));
    const varalla = () => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'));
    // Jos tallennettua versiota ei vielä ole (ensimmäinen avaus), odotetaan verkkoa.
    const aikaraja = new Promise((ok) => setTimeout(ok, 4000)).then(varalla).then((r) => r || verkosta);
    e.respondWith(Promise.race([verkosta, aikaraja]).catch(varalla));
    return;
  }

  // Kuvakkeet ja manifest: ensin tallennettu, muuten verkosta.
  e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => tallenna(req, res))));
});
