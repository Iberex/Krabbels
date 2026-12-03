# Krabbels · wereld (2D en 3D)

De hele wereld in een stuk: start met logo, tutorial, papierrand en dan level 1 tot 5 na elkaar (door de deur op het einde).

Starten (vanuit de projectmap): preview "wereld" (poort 5178), of
`python3 -m http.server 5178 --directory 5-demos/Wereld` en open http://localhost:5178
3D laadt Three.js van een CDN (internet nodig).

Besturing: pijltjes lopen, spatie of omhoog springen, omhoog/omlaag op de ladder, V = 2D/3D, W = hele wereld,
R = opnieuw, 0 = begin, 1-5 = bij dat level beginnen (ook `?level=3&3d`).

Bestanden
- `maak_wereld.py` -> `wereld.json`: platformen, bruggen, hellingen, ladders, ankers (de wereld = Figma `final_foreground`, 17280 px)
- `assets/achtergrond/`: `scherm_0..3.jpg` (start en tutorial) en per level `L1-5_lucht.jpg` + `_10/_9/_8.png`
  (`maak_schermlagen.py`). Camera: in de tutorial volgt ze, in de levels staat ze stil per scherm en schuift ze door
  met de lagen na elkaar (tijden en regels in `wereld.js`)
- tutorial: grijze blokken `assets/achtergrond/tut_bg1-3_*.png` (Figma `tutorial_level`); einde: door de deur naar
  `assets/achtergrond/eind.jpg` (Figma `end_screen`; loopvlakken `EIND` in wereld.js; in 3D opgebouwd uit de levelmodellen + `models/gidsen_leveleind.glb`,
  gemaakt met `bouw_gidsen.py` en `eind_gidsen.json`; `?eind` om te bekijken)
- `assets/F/` (start, tutorial, logo met 3 wiggle-versies, papierrand) en `assets/L1/` (voorgrond van de levels)
- `game.js` (spel + 2D), `game3d.js` (semi-3D), `wereld.js` (tekeningen en ankers)
- `models/`: Blender-modellen; maken met de scripts in `3-design/assets/glb/` (`bouw_gidsen.py` leest `wereld.json`)

Krabbel is een placeholder.

## Update 3/12/2026 (nieuwe levels + verhaal op de iPad)
- Levels: de SVG-lagen uit `3-design/export-wereld/levels` staan in `assets/v2/levels` en liggen als HTML achter het canvas (`lagen-v2.js`, met diepte). `wereld.json` heeft de nieuwe geometrie (voorgrond 150 px lager, obstakels in `obstakels`); de oude staat in `wereld-oud.json`. Tutorial en eindscherm zijn nog de oude. 3D gebruikt nog de oude beelden.
- Verhaal (Flow v2): de ballonnen spelen nu op de iPad (`ipad/puntje-ipad.js`, ±14 s na versturen); het scherm toont enkel binnenkomen, silhouet tekenen, wijzen en wenken. `?verhaalscherm` (wereld) + `?kort` (iPad) = het oude verhaal.
- iPad: knop volledig scherm linksboven (verdwijnt in volledig scherm of als web-app op het beginscherm).
- Backup van voor deze update: `5-demos/krabbels-demo-sunday-backup-2026-12-03`.

## Update 3/12 namiddag (1 of 2 spelers, nieuwe tutorial, bekijken)
- Knop **1 speler / 2 spelers** (of `?2p`): `wereld.json` of `wereld2p.json`, beide gemaakt met `maak_wereld_v2.py` uit `3-design/export-wereld/geometrie.json`.
- De tutorial is nu ook SVG-lagen (`assets/v2/tutorial`, `tutorial2p`), zonder hellingen; 2P met een lange brug. Bruggen hebben een breedte en hoogte (`w`, `h`).
- **Bekijken** (`../bekijken/`): de wereldviewer (levels, tutorial, 1P en 2P, einde), met dezelfde lagen als het spel.
