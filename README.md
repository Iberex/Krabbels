# Krabbels

Een interactieve schaduwspel-installatie. Een kind tekent een Krabbel op de iPad. Op de muur loopt die Krabbel door
een wereld vol obstakels, en de speler helpt hem met zijn lichaam: springen, bukken, armen wijd voor een brug,
armen omhoog voor een ladder. De Femto-camera ziet de speler. Aan het einde loopt de Krabbel een gedeelde wereld in.

## Mappen

| Map | Wat |
| --- | --- |
| `femto/` | Python op de Windows-pc met de Orbbec Femto. `brug.py` stuurt het skelet naar het spel (`ws://localhost:8765`). |
| `game/server.js` | De server: geeft de iPad-pagina en stuurt tekeningen door tussen iPad, spel en wereld (poort 3000). |
| `game/Ipad/` | De tekenpagina op de iPad: `ipad.js`, `benen.js`, `stickers.js`. |
| `game/src/scenes/` | Het spel: wachtscherm, spel en einde (Phaser). |
| `game/src/beweging/` | De invoer: het skelet van de Femto (`femto.js`) en wat het betekent (`gebaren.js`). |
| `game/src/levels/` | De levels: vormen, Figma-achtergrond, obstakelregels en de testknoppen. |
| `game/src/silhouet/` | Het silhouet van de speler in de achtergrond. |
| `game/src/wereld/` | De gedeelde wereld waar de Krabbels na het spel wonen. |
| `game/src/krabbel.js` | Een Krabbel tekenen, met benen. Gedeeld door het spel en de wereld. |
| `game/src/verbinding.js` | De verbinding van het spel met de server. |
| `game/test/` | Tests voor de gebaren en de obstakels (`npm test`). |
| `game/wereld-export/` | De lagen en vormen uit Figma. |

## Starten

In `game/`, in twee terminals:

```bash
npm run server
npm run dev
```

- Spel: `http://localhost:5173` (met testknoppen: `?test`)
- Wereld: `http://localhost:5173/wereld.html`
- iPad: het adres dat `npm run server` toont, met `?speler=1` of `?speler=2`
- Tests: `npm test`

## Kalibratie

Open in de launcher het tabblad **Kalibratie**. Je ziet het camerabeeld van de Femto.

1. Kies **Speler 1** of **Speler 2**.
2. Teken met de **pen** op de vloer waar die speler mag staan: sleep met de muis, of klik punten en klik op het
   eerste punt om de vorm te sluiten. De **gum** haalt een vorm weg, **Terug** maakt de laatste stap ongedaan.
3. Klik **Opslaan**.

Alles buiten de getekende gebieden is achtergrond: wie daar staat, wordt nooit speler. De brug zet onder elke persoon
een stip op de vloer (het punt onder het bekken, op vloerhoogte, dus springen of bukken verandert niets). Valt die stip
in een gebied (en tussen de voor- en achtergrens), dan wordt die persoon de speler van die kleur.

Het gebied is enkel de ingang. Wie eenmaal speler is, blijft het hele spel gevolgd en getekend, ook buiten zijn
gebied. Pas als de camera hem helemaal kwijt is (1 s niet gezien), komt zijn plek vrij en kan iemand anders in het
gebied hem overnemen. Neemt niemand de plek in, dan vraagt het spel na 5 s "Ben je er nog?" en gaat het na 15 s
terug naar het wachtscherm (bij twee Krabbels moeten er twee spelers zijn).

Bij "Van wie is deze Krabbel?" neemt wie zijn hand opsteekt de plek over, ook iemand buiten de gebieden. Steekt
niemand zijn hand op, dan blijft de speler die het gebied koos.

De brug bewaart de vormen in `femto/kalibratie.json` en maakt er een masker van (`femto/kalibratie-masker.png`, om
te bekijken). Beide staan niet in git: elke opstelling is anders. Zonder getekende gebieden geldt de oude speelzone
(1 tot 3 m ver, links of rechts van de camera).

- `femto/kalibratie.py`: de vormen en het masker.
- `femto/gedeeld.py`: de stip op de vloer en welke speler waar staat.
- `launcher/kalibratie.js` en `launcher/teken.js`: het tekenen.
- Tests: `python -m unittest` in `femto/`, `npm test` in `launcher/`.

## Twee spelers

Met twee tekeningen spelen twee kinderen samen. Elk kind heeft een eigen kleur, overal in het spel:

| | Kleur | Vorm |
| --- | --- | --- |
| Speler 1 | blauw `#5398ff` | rondje |
| Speler 2 | oranje `#ff7a45` | vierkantje |

- **Wie is aan de beurt.** In elk level is obstakel 1 van speler 1 en obstakel 2 van speler 2 (enzovoort). Op elk
  obstakel staat alleen de vorm van die speler, in zijn kleur: geen tekst, geen bordje. Moeten ze samen, dan staan
  beide vormen naast elkaar. Vlak voor het obstakel klopt de vorm van wie aan de beurt is; het silhouet van die
  speler licht op en het andere wordt doorschijnend. Is de speler uit beeld, dan wordt zijn vorm vaag. Een
  gehaald obstakel laat zijn vorm verdwijnen. Met één speler zijn alle vormen blauwe rondjes.
- **Level 4: de samenwerkbrug.** Eén startplatform, één lang ravijn, één eindplatform en één doorlopende brug. Het
  blauwe stippelspoor is de linkerhelft (speler 1), het oranje de rechterhelft (speler 2). Elk kind tekent zijn
  helft vanaf zijn eigen kant naar het midden:
  - speler 1 houdt de armen **recht** opzij (0°): de brug groeit vanaf het linkerplatform;
  - speler 2 doet precies hetzelfde, armen wijd: de brug groeit vanaf het rechterplatform.

  Een halve helft zakt terug als het kind loslaat, maar een volle helft blijft vol: ze hoeven dus niet tegelijk klaar
  te zijn. Zodra beide helften vol zijn, raken ze elkaar in het midden, wordt de brug goud en lopen de Krabbels erover. De silhouetten staan boven hun eigen
  helft, met hun vorm erbij, en de helft van wie goed vasthoudt, gloeit in zijn kleur. Met één speler blijft een
  volle helft staan en bouwt die speler beide helften na elkaar.
- **Herkenning** (`game/src/beweging/gebaren.js`, `game/src/levels/obstakels.js`). De hoek is die van de lijn van pols
  naar pols. Recht = 0° ± 20°; voor de brug met twee geldt 0° ± 35°. Een hapering van de camera tot 300 ms breekt het vasthouden niet.
  Zijn beide polsen geraden (Femto: vertrouwen lager dan *medium*), dan telt het niet. De armen van speler 1 komen
  alleen uit `spelers[0]` en die van speler 2 uit `spelers[1]`; de brug geeft één persoon nooit aan beide plekken.
- **Toetsen** (zonder Femto): `1` = speler 1 houdt vast, `2` = speler 2, `B` = beide.

### Testen

- `npm test` in `game/`: ook de samenwerkbrug, met nagemaakte skeletten die door dezelfde code gaan als de Femto.
- Spel meteen in een level met twee template-tekeningen: `http://localhost:5173/?test&start=4&spelers=2`
  (`spelers=1` voor één speler). In het wachtscherm met `?test` laadt de toets `T` twee templates.
- Nep-Femto zonder camera: `node test/nepfemto.js samenbrug` (vast verloop), of `node test/nepfemto.js` en dan
  met de hand: `q/w/e/r` = speler 1 rust/recht/schuin/weg, `a/s/d/f` = speler 2. Niet samen met `brug.py`
  (zelfde poort).
- Met de echte Femto: start `femto/brug.py` en dan `node test/armenmeter.js` in `game/`. Je ziet per speler de
  armhoek en of het spel `recht` of `brug` herkent.

## Stem van de Krabbel

Als Puntje iets tegen de Krabbel zegt, brabbelt de Krabbel terug en rekt hij zich uit op elke lettergreep (iPad, spel en
einde). Welke zinnen een antwoord krijgen, staat bij `krabbel:` in `game/src/onboarding/script.js`; het gebrabbel zelf
maakt `game/src/onboarding/krabbelstem.js`, uit de klankjes in `game/public/stem/animalese.wav`.
Korte beentjes piepen hoger dan lange.

## Stem van Puntje opnieuw maken

De zinnen staan in `game/src/onboarding/script.js` (zonder id's om te plakken: `script-puntje.txt`).

- **Eén lange opname knippen** (bv. gemaakt op de website van ElevenLabs, zinnen in dezelfde volgorde, elk op een
  eigen regel): in `game/` `npm run stem:knip -- pad/naar/opname.mp3`. ElevenLabs' forced alignment zoekt waar elke
  zin staat; de zinnen komen als `public/stem/<id>.m4a`. Met `--droog` zie je eerst waar er geknipt wordt.
- **Rechtstreeks via de API**: `npm run stem` (alle zinnen) of `npm run stem -- a1 a2`. De stem Jan uit de Voice
  Library vraagt daarvoor een betaald ElevenLabs-plan.

Beide gebruiken de sleutel in `game/.env` (`ELEVENLABS_API_KEY`, niet in git). Terugdraaien: `git checkout public/stem`.
