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
