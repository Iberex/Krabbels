// Het script van de onboarding (bron: Claude Doc "Krabbels · script onboarding").
// Elke zin heeft een id: dat is ook de naam van het geluid in public/stem/<id>.m4a.
// houding = wat de pratende Puntje doet terwijl hij de zin zegt (zie rig.js).

export const ZINNEN = {
  // deel 1 · voor het spel (startscherm)
  w1: { tekst: "Hé, hallo daar!", houding: "zwaaien" },
  w2: { tekst: "Wie ben jij?", houding: "rust" },
  w3: {
    tekst:
      "Ik zal mezelf even voorstellen: mijn naam is Puntje Potlood, aangenaam!",
    houding: "armen-wijd",
  },
  w4: { tekst: "Heb je zin om een spelletje te spelen?", houding: "rust" },
  w5: { tekst: "Tik op de iPad, dan kom ik naar daar!", houding: "wijzen" },

  // deel 1 · op de iPad
  i1: { tekst: "Hier ben ik weer!", houding: "zwaaien" },
  i2: { tekst: "Zullen we iets leuks doen?", houding: "rust" },
  i3: { tekst: "Teken jij een figuurtje voor mij?", houding: "wijzen" },
  i4: { tekst: "Kies eerst zijn benen.", houding: "wijzen" },
  i5: {
    tekst: "Teken nu zijn lijf. Zo groot als je wil!",
    houding: "armen-wijd",
  },
  i6: { tekst: "En een gezichtje. Hoe kijkt hij?", houding: "rust" },
  i7: { tekst: "Klaar? Tik op de pijl!", houding: "wijzen" },
  i8: { tekst: "Ooh!", houding: "juichen" },
  i9: { tekst: "Mooi zeg!", houding: "juichen" },
  i10: { tekst: "Nog wat kleur?", houding: "rust" },
  l1: { tekst: "Eén...", houding: "wijzen", pauze: 450 },
  l2: { tekst: "twee...", houding: "wijzen", pauze: 450 },
  l3: { tekst: "drie...", houding: "wijzen", pauze: 450 },
  l4: { tekst: "Hop!", houding: "juichen" },
  l5: {
    tekst: "Dit is een Krabbel, die heb jij gemaakt!",
    houding: "armen-wijd",
  },
  l6: {
    tekst: "Kom, we brengen hem naar het grote scherm!",
    houding: "wijzen",
  },

  // deel 2 · het verhaal
  a1: { tekst: "Dag lieve Krabbel!", houding: "zwaaien" },
  a2: { tekst: "Heb je al eens gehoord van Kladland?", houding: "rust" },
  a3: {
    tekst: "Daar wonen allemaal Krabbels, net zoals jij!",
    houding: "wijzen",
  },
  a4: { tekst: "Laten we erheen gaan!", houding: "juichen" },

  // deel 2A+ · Puntje tekent het silhouet van het kind
  s1: { tekst: "Wacht, eerst teken ik jou erbij!", houding: "wijzen" },
  s2: { tekst: "Kijk, dat ben jij!", houding: "armen-wijd" },
  s3: { tekst: "Zwaai eens naar je Krabbel!", houding: "zwaaien" },
  o1: { tekst: "Oei, een obstakel, hoe raken we hier over?", houding: "rust" },
  o2: { tekst: "Ik heb een idee, jij moet helpen!", houding: "wijzen" },
  o3: {
    tekst: "Als jij de juiste houding kan vasthouden, kan ik een brug tekenen!",
    houding: "rust",
  },
  o4: { tekst: "Kom, we gaan!", houding: "juichen" },

  // deel 3 · leren bewegen
  c_gat: { tekst: "Armen wijd!", houding: "armen-wijd" },
  c_muur: { tekst: "Springen!", houding: "springen" },
  c_plafond: { tekst: "Bukken!", houding: "bukken" },
  c_ladder: { tekst: "Armen omhoog!", houding: "armen-omhoog" },
  r_gat: { tekst: "Yes! Het werkt!", houding: "juichen" },
  r_muur: { tekst: "Hop, erover!", houding: "juichen" },
  r_plafond: { tekst: "Goed gebukt, je kan erdoor!", houding: "juichen" },
  r_ladder: { tekst: "Klimmen maar!", houding: "armen-omhoog" },
  t1: { tekst: "Goed zo!", houding: "juichen" },
  t2: { tekst: "Jij bent snel!", houding: "juichen" },
  t3: { tekst: "Nog even volhouden...", houding: "rust" },
  t4: { tekst: "We zijn er bijna!", houding: "wijzen" },
  t_fout: { tekst: "Oeps! Nog eens?", houding: "rust" },
  e1: { tekst: "We komen dichterbij, zie je het?", houding: "wijzen" },
  e2: { tekst: "Ik denk dat je het nu wel kan.", houding: "rust" },
  e3: {
    tekst: "Weet je wat? Jij doet verder, en we kijken hoe snel je het kan!",
    houding: "juichen",
  },
  e4: { tekst: "3, 2, 1... start!", houding: "armen-omhoog" },

  // deel 4 · het einde
  d1: { tekst: "Daar is de deur naar Kladland!", houding: "wijzen" },
  d2: { tekst: "Komop, je bent er bijna!", houding: "juichen" },
  f1: { tekst: "Wauuuw!", houding: "juichen" },
  f2: { tekst: "Goed gedaan, het is je gelukt!", houding: "zwaaien" },
};

export const GROEPEN = {
  hallo: ["w1", "w2", "w3", "w4", "w5"],
  aankomst: ["a1", "a2", "a3"],
  silhouetVoor: ["s1"],
  silhouetNa: ["s2", "s3", "a4"],
  zonderSilhouet: ["a4"],
  eersteGat: ["o1", "o2", "o3", "o4", "c_gat"],
  muur: ["c_muur"],
  plafond: ["c_plafond"],
  ladder: ["c_ladder"],
  overgang: ["e1", "e2", "e3"],
  aftellen: ["e4"],
  deur: ["d1", "d2"],
  einde: ["f1", "f2"],
  tussendoor: ["t1", "t2", "t3"],
  // iPad
  ipadStart: ["i1", "i2", "i3", "i4"],
  ipadLijf: ["i5"],
  ipadGezicht: ["i6"],
  ipadKlaar: ["i7"],
  ipadMooi: ["i8", "i9"],
  ipadKleur: ["i10"],
  ipadHop: ["l1", "l2", "l3", "l4"],
  ipadLeeft: ["l5", "l6"],
};
