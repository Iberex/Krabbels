// De muziek buiten de levels: het thema op het beginscherm, een rustig nummer tijdens het tekenen en een feestelijk
// nummer op het einde. In de levels speelt GameScene zelf het thema.
// krabbel-theme is ruim 10 dB stiller opgenomen dan de andere twee, vandaar de verschillende volumes.
export const MUZIEK = {
  begin: { sleutel: "muziek", volume: 0.4, loop: true },
  teken: { sleutel: "muziek-teken", volume: 0.12, loop: true },
  einde: { sleutel: "muziek-einde", volume: 0.2, loop: false },
};
const OVERGANG = 700;
const ONDER_PUNTJE = 0.3;

const bezig = new Map();
let nu = null;
let gedempt = false;

function naar(stuk, doel, duur, klaar) {
  clearInterval(stuk.klok);
  const van = stuk.geluid.volume;
  const start = performance.now();
  stuk.klok = setInterval(() => {
    const deel = Math.min(1, (performance.now() - start) / duur);
    stuk.geluid.setVolume(van + (doel - van) * deel);
    if (deel < 1) return;
    clearInterval(stuk.klok);
    klaar?.();
  }, 30);
}

const luid = (naam) => MUZIEK[naam].volume * (gedempt ? ONDER_PUNTJE : 1);

// Elk beeld oproepen mag: er gebeurt pas iets als het nummer geladen is en nog niet speelt. null = stil.
export function speelMuziek(scene, naam) {
  if (naam === nu) return;
  if (naam && (!scene.cache.audio.exists(MUZIEK[naam].sleutel) || scene.sound.locked)) return;
  const oud = bezig.get(nu);
  if (oud) {
    bezig.delete(nu);
    naar(oud, 0, OVERGANG, () => oud.geluid.destroy());
  }
  nu = naam;
  if (!naam) return;
  const { sleutel, loop } = MUZIEK[naam];
  const stuk = { geluid: scene.sound.add(sleutel, { loop, volume: 0 }) };
  stuk.geluid.play();
  bezig.set(naam, stuk);
  naar(stuk, luid(naam), OVERGANG);
}

// Voor zetMuziek() van de verteller: die zet het volume lager (0.12) als Puntje praat en daarna terug (0.4).
export const demper = {
  manager: true,
  pendingRemove: false,
  setVolume(waarde) {
    gedempt = waarde < 0.4;
    const stuk = bezig.get(nu);
    if (stuk) naar(stuk, luid(nu), 300);
  },
};
