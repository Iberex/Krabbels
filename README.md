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
in een gebied, dan is die persoon de speler van die kleur. Wie al speelt, mag een klein stukje (30 px) buiten de rand
komen.

De brug bewaart de vormen in `femto/kalibratie.json` en maakt er een masker van (`femto/kalibratie-masker.png`, om
te bekijken). Beide staan niet in git: elke opstelling is anders. Zonder getekende gebieden geldt de oude speelzone
(1 tot 3 m ver, links of rechts van de camera).

- `femto/kalibratie.py`: de vormen en het masker.
- `femto/gedeeld.py`: de stip op de vloer en welke speler waar staat.
- `launcher/kalibratie.js` en `launcher/teken.js`: het tekenen.
- Tests: `python -m unittest` in `femto/`, `npm test` in `launcher/`.

## Twee spelers

Met twee tekeningen spelen twee kinderen samen. Elk kind heeft een eigen kleur, overal in het spel:

| | Kleur | Waar |
| --- | --- | --- |
| Speler 1 | blauw `#5398ff` | silhouet links, nummer **1** |
| Speler 2 | oranje `#ff7a45` | silhouet rechts, nummer **2** |
| Samen | geel `#ffd447` | **1+2** |

- **Wie is aan de beurt.** In elk level is obstakel 1 van speler 1 en obstakel 2 van speler 2 (enzovoort). Op elk
  obstakel staat een rondje met het nummer en de kleur van de speler. Vlak voor het obstakel verschijnt een bordje:
  `SPELER 1 – JOUW BEURT`, een figuurtje dat de beweging voordoet en een kort woord (`SPRING!`, `BUK!`,
  `ARMEN RECHT!`, `ARMEN SCHUIN!`, `ARMEN OMHOOG!`). Een stippellijn wijst naar het obstakel. Het silhouet van wie
  aan de beurt is, licht op; het andere wordt doorschijnend. Is de speler niet in beeld, dan staat er `KOM IN BEELD!`.
- **Level 4: de samenwerkbrug.** Eén lange brug over het water, het eiland en het ravijn. Het stippelspoor toont van
  in het begin de hele brug: blauw is van speler 1, oranje van speler 2, geel is de plank in het midden.
  1. Speler 1 houdt de armen **recht** opzij (0°): het blauwe stuk over het water tekent zich.
  2. Speler 2 houdt de armen **schuin** (links hoog, rechts laag, -30°): het oranje stuk naar het ravijn tekent zich.
  3. **Samen**: beide houden tegelijk hun houding vast. De plank op het eiland groeit van links (blauw) en van rechts
     (oranje) naar het midden. Laat iemand los, dan zakt ze terug. Als ze elkaar raken, wordt de brug goud en
     lopen de Krabbels erover.

  De silhouetten staan dan boven hun eigen stuk, en het stuk van wie goed vasthoudt, gloeit in zijn kleur.
  Een gebouwd stuk blijft staan, ook als een kind even uit beeld gaat. Met één speler doet die alles alleen.
- **Herkenning** (`game/src/beweging/gebaren.js`, `game/src/levels/obstakels.js`). De hoek is die van de lijn van pols
  naar pols. Recht = 0° ± 20°, schuin = -30° ± 20°. Een hapering van de camera tot 300 ms breekt het vasthouden niet.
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
  armhoek en of het spel `recht` of `schuin` herkent.
