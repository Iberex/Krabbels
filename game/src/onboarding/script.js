// Het script van de onboarding (bron: Claude Doc "Krabbels · script onboarding").
// Elke zin heeft een id: dat is ook de naam van het geluid in public/stem/<id>.m4a.
// houding = wat de pratende Puntje doet terwijl hij de zin zegt (zie rig.js).
// krabbel = wat de Krabbel daarna terugbrabbelt (gebrabbel, zie krabbelstem.js); de tekst hoor je niet
// letterlijk, maar bepaalt de lengte en klank. stemming: blij, vraag, oei, wow of gewoon.

export const ZINNEN = {
  // deel 1 · voor het spel (startscherm)
  w1: { tekst: "Hé, hallo daar!", houding: "zwaaien" },
  w2: { tekst: "Wie ben jij?", samen: "Wie zijn jullie?", houding: "rust" },
  w3: {
    tekst:
      "Ik zal mezelf even voorstellen: mijn naam is Puntje Potlood, aangenaam!",
    houding: "armen-wijd",
  },
  w4: {
    tekst: "Heb je zin om een spelletje te spelen?",
    samen: "Hebben jullie zin om een spelletje te spelen?",
    houding: "rust",
  },
  w5: { tekst: "Tik op de iPad, dan kom ik naar daar!", houding: "wijzen" },

  // deel 1 · op de iPad
  i1: { tekst: "Hier ben ik weer!", houding: "rust" },
  i2: { tekst: "Zullen we iets leuks doen?", houding: "rust" },
  i3: { tekst: "Teken jij een figuurtje voor mij?", houding: "rust" },
  i4: { tekst: "Kies eerst zijn benen.", houding: "rust" },
  i5: {
    tekst: "Teken nu zijn lijf. Zo groot als je wil!",
    houding: "rust",
  },
  i6: { tekst: "En een gezichtje. Hoe kijkt hij?", houding: "rust" },
  i7: { tekst: "Klaar? Tik op de pijl!", houding: "rust" },
  i8: { tekst: "Ooh!", houding: "rust" },
  i9: { tekst: "Mooi zeg!", houding: "rust" },
  i10: { tekst: "Nog wat kleur?", houding: "rust" },
  n1: { tekst: "Ben je er nog?", houding: "zwaaien", pauze: 500 },
  n2: { tekst: "Tik op het scherm!", houding: "wijzen", pauze: 900 },
  l1: { tekst: "Eén...", houding: "wijzen", pauze: 450 },
  l2: { tekst: "twee...", houding: "wijzen", pauze: 450 },
  l3: { tekst: "drie...", houding: "wijzen", pauze: 450 },
  l4: { tekst: "Hop!", houding: "juichen" },
  l5: {
    tekst: "Dit is een Krabbel, die heb jij gemaakt!",
    houding: "armen-wijd",
    krabbel: { tekst: "Hallo hallo!", stemming: "blij" },
  },
  l6: {
    tekst: "Kom, we brengen hem naar het grote scherm!",
    houding: "wijzen",
    krabbel: { tekst: "Jaaa, joepie!", stemming: "wow" },
  },

  // deel 2 · het verhaal
  a1: {
    tekst: "Dag lieve Krabbel!",
    samen: "Dag lieve Krabbels!",
    houding: "zwaaien",
    krabbel: { tekst: "Dag Puntje!", stemming: "blij" },
  },
  a2: {
    tekst: "Heb je al eens gehoord van Krabbelland?",
    samen: "Hebben jullie al eens gehoord van Krabbelland?",
    houding: "rust",
    krabbel: { tekst: "Krabbelland? Wat is dat?", stemming: "vraag" },
  },
  a3: {
    tekst: "Daar wonen allemaal Krabbels, net zoals jij!",
    samen: "Daar wonen allemaal Krabbels, net zoals jullie!",
    houding: "wijzen",
    krabbel: { tekst: "Ooh, echt waar?", stemming: "wow" },
  },
  a4: {
    tekst: "Laten we erheen gaan!",
    houding: "juichen",
    krabbel: { tekst: "Joepie, kom we gaan!", stemming: "blij" },
  },

  // deel 2A+ · Puntje tekent het silhouet van het kind
  // van wie is welke Krabbel (handvraag.js)
  k1: { tekst: "Van wie is deze Krabbel? Steek je hand op!", houding: "hand-op" },
  k2: { tekst: "En van wie is deze Krabbel? Steek je hand op!", houding: "hand-op" },
  k3: { tekst: "Aha, jij bent het!", houding: "juichen" },
  k4: { tekst: "Ik zie nog geen hand. Steek ze eens heel hoog!", houding: "hand-op" },
  s1: {
    tekst: "Wacht, eerst teken ik jou erbij!",
    samen: "Wacht, eerst teken ik jullie erbij!",
    houding: "wijzen",
  },
  s2: {
    tekst: "Kijk, dat ben jij!",
    samen: "Kijk, dat zijn jullie!",
    houding: "armen-wijd",
    krabbel: { tekst: "Hoi hoi!", stemming: "blij" },
  },
  s3: {
    tekst: "Zwaai eens naar je Krabbel!",
    samen: "Zwaai eens naar jullie Krabbels!",
    houding: "zwaaien",
    krabbel: { tekst: "Hallo daar!", stemming: "blij" },
  },
  o1: {
    tekst: "Oei, een obstakel, hoe raken we hier over?",
    houding: "rust",
    krabbel: { tekst: "Oei oei...", stemming: "oei" },
  },
  o2: {
    tekst: "Ik heb een idee, jij moet helpen!",
    samen: "Ik heb een idee, jullie moeten helpen!",
    houding: "wijzen",
  },
  o3: {
    tekst: "Als jij de juiste houding kan vasthouden, kan ik een brug tekenen!",
    samen:
      "Als jullie de juiste houding kunnen vasthouden, kan ik een brug tekenen!",
    houding: "rust",
  },
  o4: {
    tekst: "Kom, we gaan!",
    houding: "juichen",
    krabbel: { tekst: "Ja, we gaan!", stemming: "blij" },
  },

  // deel 3 · leren bewegen
  c_gat: { tekst: "Armen wijd!", houding: "armen-wijd" },
  c_samenbrug: { tekst: "Nu samen! Allebei jullie armen wijd!", houding: "armen-wijd" },
  c_muur: { tekst: "Springen!", houding: "springen" },
  c_plafond: { tekst: "Bukken!", houding: "bukken" },
  c_ladder: { tekst: "Armen omhoog!", houding: "armen-omhoog" },
  r_gat: {
    tekst: "Yes! Het werkt!",
    houding: "juichen",
    krabbel: { tekst: "Hoera!", stemming: "wow" },
  },
  r_samenbrug: {
    tekst: "Wauw, dat hebben jullie samen gedaan!",
    houding: "juichen",
    krabbel: { tekst: "Hoera!", stemming: "wow" },
  },
  r_muur: {
    tekst: "Hop, erover!",
    houding: "juichen",
    krabbel: { tekst: "Hopla!", stemming: "blij" },
  },
  r_plafond: {
    tekst: "Goed gebukt, je kan erdoor!",
    samen: "Goed gebukt, jullie kunnen erdoor!",
    houding: "juichen",
    krabbel: { tekst: "Pfoe, gelukt!", stemming: "blij" },
  },
  r_ladder: {
    tekst: "Klimmen maar!",
    houding: "armen-omhoog",
    krabbel: { tekst: "Hup hup!", stemming: "blij" },
  },
  t1: { tekst: "Goed zo!", houding: "juichen" },
  t2: {
    tekst: "Jij bent snel!",
    samen: "Jullie zijn snel!",
    houding: "juichen",
  },
  t3: { tekst: "Nog even volhouden...", houding: "rust" },
  t4: { tekst: "We zijn er bijna!", houding: "wijzen" },
  t_fout: {
    tekst: "Oeps! Nog eens?",
    houding: "rust",
    krabbel: { tekst: "Oeps...", stemming: "oei" },
  },
  e1: {
    tekst: "We komen dichterbij, zie je het?",
    samen: "We komen dichterbij, zien jullie het?",
    houding: "wijzen",
  },
  e2: {
    tekst: "Ik denk dat je het nu wel kan.",
    samen: "Ik denk dat jullie het nu wel kunnen.",
    houding: "rust",
  },
  e3: {
    tekst: "Weet je wat? Jij doet verder, en we kijken hoe snel je het kan!",
    samen:
      "Weten jullie wat? Jullie doen verder, en we kijken hoe snel jullie het kunnen!",
    houding: "juichen",
  },
  e4: { tekst: "3, 2, 1... start!", houding: "armen-omhoog" },

  // deel 4 · het einde
  d1: {
    tekst: "Daar is de deur naar Krabbelland!",
    houding: "wijzen",
    krabbel: { tekst: "Ooh, de deur!", stemming: "wow" },
  },
  d2: {
    tekst: "Komop, je bent er bijna!",
    samen: "Komop, jullie zijn er bijna!",
    houding: "juichen",
  },
  f1: {
    tekst: "Wauuuw!",
    houding: "juichen",
    krabbel: { tekst: "Wauw wauw!", stemming: "wow" },
  },
  f2: {
    tekst: "Goed gedaan, het is je gelukt!",
    samen: "Goed gedaan, het is jullie gelukt!",
    houding: "zwaaien",
  },
  f3: {
    tekst: "Kijk! Daar is je Krabbel!",
    samen: "Kijk! Daar zijn jullie Krabbels!",
    houding: "wijzen",
  },
};

export const GROEPEN = {
  hallo: ["w1", "w2", "w3", "w4", "w5"],
  aankomst: ["a1", "a2", "a3"],
  silhouetVoor: ["s1"],
  silhouetNa: ["s2", "s3", "a4"],
  zonderSilhouet: ["a4"],
  eersteGat: ["o1", "o2", "o3", "o4", "c_gat"],
  samenbrug: ["c_samenbrug"],
  muur: ["c_muur"],
  plafond: ["c_plafond"],
  ladder: ["c_ladder"],
  overgang: ["e1", "e2", "e3"],
  aftellen: ["e4"],
  deur: ["d1", "d2"],
  einde: ["f1", "f2"],
  kijk: ["f3"],
  tussendoor: ["t1", "t2", "t3"],
  // iPad
  ipadStart: ["i1", "i2", "i3", "i4"],
  ipadLijf: ["i5"],
  ipadGezicht: ["i6"],
  ipadKlaar: ["i7"],
  ipadMooi: ["i8", "i9"],
  ipadKleur: ["i10"],
  ipadLeeft: ["l5", "l6"],
  ipadNogDaar: ["w1", "n1", "n2"],
};
