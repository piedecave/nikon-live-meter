export const defaults = Object.freeze({ iso: 100, shutter: 1 / 250, aperture: 5.6, focus: 52 });

export const stops = {
  iso: [100, 200, 400, 800, 1600, 3200, 6400],
  shutter: [1 / 4000, 1 / 2000, 1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2],
  aperture: [1.8, 2.8, 4, 5.6, 8, 11, 16],
};

const decimal = new Intl.NumberFormat('it', { maximumFractionDigits: 2 });

export function formatShutter(seconds) {
  if (seconds >= 1) return decimal.format(seconds) + ' s';
  const denominator = 1 / seconds;
  return denominator >= 1 && denominator <= 10000
    ? '1/' + Math.round(denominator) + ' s'
    : decimal.format(seconds) + ' s';
}

export function formatted(key, value) {
  if (key === 'shutter') return formatShutter(value);
  if (key === 'aperture') return 'f/' + decimal.format(value);
  if (key === 'focus') return Math.round(value) + '%';
  return String(Math.round(value));
}

export function exposureDelta({ iso, shutter, aperture }) {
  // Compare against the same scene at ISO 100, 1/250 s and f/5.6.
  return Math.log2((iso / defaults.iso) * (shutter / defaults.shutter)
    * (defaults.aperture / aperture) ** 2);
}

export function formatEV(delta) {
  const clean = Math.abs(delta) < 0.05 ? 0 : delta;
  return new Intl.NumberFormat('it', {
    maximumFractionDigits: 1, signDisplay: 'exceptZero',
  }).format(clean) + ' EV';
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export const exercises = [
  {
    id: 'action', title: 'Congela il movimento', category: 'Sport',
    task: 'Il ciclista attraversa rapidamente l’inquadratura. Cattura una prova con un tempo di almeno 1/500 s e mantieni la luminosità vicina a quella di partenza.',
    hint: 'Accorcia il tempo e alza gli ISO o apri il diaframma per bilanciare la luce.',
    pass: (s, ev) => s.shutter <= 1 / 500 && Math.abs(ev) < 0.8,
    success: 'Il tempo breve riduce il mosso e l’esposizione resta bilanciata.',
  },
  {
    id: 'motion', title: 'Mostra il movimento', category: 'Street',
    task: 'Fai percepire il movimento del ciclista. Usa 1/30 s o un tempo più lungo e tieni l’esposizione entro 1 EV.',
    hint: 'Allunga il tempo e chiudi il diaframma. In una scena molto luminosa può servire un filtro ND.',
    pass: (s, ev) => s.shutter >= 1 / 30 && Math.abs(ev) <= 1,
    success: 'Il tempo più lungo disegna una scia, mentre l’ambiente rimane leggibile.',
  },
  {
    id: 'depth', title: 'Estendi la profondità di campo', category: 'Paesaggio',
    task: 'Chiudi il diaframma fino a f/8 o oltre, poi compensa la perdita di luce mantenendo l’esposizione entro 0,8 EV.',
    hint: 'Con un soggetto fermo puoi allungare il tempo. Se vuoi un tempo breve, alza gli ISO.',
    pass: (s, ev) => s.aperture >= 8 && Math.abs(ev) < 0.8,
    success: 'Il diaframma più chiuso amplia la zona nitida e hai compensato l’esposizione.',
  },
  {
    id: 'portrait', title: 'Isola il soggetto', category: 'Ritratto',
    task: 'Apri a f/2,8 o oltre e sposta il fuoco sul piano del soggetto, attorno al 52%. Mantieni la luminosità entro 0,8 EV.',
    hint: 'Aprire il diaframma fa entrare più luce. Con ISO bassi, accorcia il tempo.',
    pass: (s, ev) => s.aperture <= 2.8 && Math.abs(s.focus - 52) <= 8 && Math.abs(ev) < 0.8,
    success: 'Il piano del soggetto è a fuoco e lo sfondo è più morbido.',
  },
  {
    id: 'noise', title: 'Usa gli ISO con intenzione', category: 'Poca luce',
    task: 'Prova ISO 1600 o più e confronta la grana con una foto a ISO 100. Per una prova riuscita mantieni la luce entro 1 EV.',
    hint: 'Quattro raddoppi da ISO 100 a 1600 equivalgono a quattro stop. Recuperali con tempo e diaframma.',
    pass: (s, ev) => s.iso >= 1600 && Math.abs(ev) <= 1,
    success: 'Hai isolato l’effetto dell’ISO mantenendo la luminosità simile.',
  },
  {
    id: 'light', title: 'Proteggi le alte luci', category: 'Esposizione',
    task: 'Riduci l’esposizione di circa uno stop per preservare le zone più luminose della scena.',
    hint: 'Dimezza il tempo, dimezza gli ISO se possibile oppure chiudi di uno stop.',
    pass: (_, ev) => ev >= -1.4 && ev <= -0.6,
    success: 'Hai ridotto l’esposizione di circa uno stop rispetto alla scena iniziale.',
  },
];
