// Alles wat je aan de voordoe-animaties in de ballon kan bijregelen. Bekijken en aanpassen: ballonnen.html.
// Tijden in seconden, hoeken in graden (0 = arm horizontaal, + = omhoog), de rest in procent of zoals vermeld.
export const BALLON = {
  // de ballon zelf
  ballon: 100,
  figuur: 100,
  beelden: 20, // beelden per seconde
  adem: 100,
  rustArmen: 65, // zo ver hangen de armen omlaag voor het begint

  // armen wijd en armen omhoog: "blijft" = één keer voordoen en aanhouden, "herhaalt" = telkens opnieuw
  houding: "herhaalt",
  houdTijd: 3,
  houdRust: 0.8,

  wijdDuur: 2.8,
  wijdHoek: 0,
  wijdElleboog: 0,
  wijdBenen: 12,

  opDuur: 2.8,
  opHoek: 56,
  opElleboog: 20,

  springDuur: 2.8,
  springRust: 1.2,
  springHoogte: 150,
  springDiep: 100,
  springArmen: 62,

  bukDuur: 3.4,
  bukHoud: 1.2,
  bukRust: 1,
  bukDiep: 100,
  bukArmen: 20,
  balk: "ja",
  balkHoogte: 610,

  duoFiguur: 100,
  duoAfstand: 236,
};
