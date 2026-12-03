# Krabbels demo

Een kind tekent een Krabbel op de iPad en speelt ermee in de wereld.

| Map | Wat |
| --- | --- |
| `ipad/` | De tekenpagina: tekenen, benen en stickers kiezen, versturen. |
| `wereld/` | Het spel (2D en 3D). De Krabbel loopt vanzelf. Bij een brug, helling of ladder doe je de beweging en tekent Puntje het in. Bij een blok spring je, onder een balk buk je. |
| `lib/` | Gedeelde code: bewegingsherkenning (`femto/`, uit het Femto-spel) en het vervormde silhouet (`silhouet-lab/`, `silhouet-lab-2/`). |

## Starten

Het moet via een webserver draaien (geen `file://`), bijvoorbeeld:

```
python3 -m http.server 8000
```

Open daarna http://localhost:8000. Op GitHub Pages werkt het ook.

### Tekenen op een echte iPad

```
python3 server.py
```

De server toont twee adressen: de wereld voor op de computer en de tekenpagina voor op de iPad (zelfde wifi). De tekening gaat via `server.py` van de iPad naar de wereld; er gaat niets naar de cloud. Rechtsonder op de iPad staat een knop voor volledig scherm. Het startscherm heeft geen tekst: een hand tikt op de knop.

### Wachtscherm en verhaal (laptop)

De wereld start op een wachtscherm: het logo, de blokken van de iPad, Puntje die rondzweeft en Krabbels die
voorbijlopen. Onderaan staat een symbool zonder tekst: een hand die op de iPad tikt, of een potlood dat tekent zodra
iemand op de iPad op START tikt. Zodra iemand op de iPad begint, vliegt Puntje van het wachtscherm weg naar de iPad en kijkt daar linksonder
mee (`ipad/puntje-ipad.js`). Na het versturen wekt hij de Krabbel tot leven (aantikken met zijn punt, ogen open,
wiebelen) en vliegen ze samen weg. Ongeveer 3,6 seconden later komen ze samen aan op de laptop en begint het
verhaal: de Krabbel en Puntje springen binnen,
Puntje toont de eindwereld (grote ballon, het logo maakt plaats), de Krabbel wil erheen, Puntje krijgt een idee,
tekent de omtrek van de speler en kleurt het silhouet in, wijst naar de speler en wenkt de Krabbel. Daarna loopt de
Krabbel de tutorial door. Aan het begin van level 1 wordt afgeteld van 3 tot 0; dan start de timer. Op het eindscherm loopt de eindwereld vol met de Krabbels die er al wonen (eerdere tekeningen
en de placeholder), de Krabbel van het kind zwaait nog een keer, en dan keert de wereld terug naar het wachtscherm.
Zolang er gespeeld wordt, toont de iPad een zandloper op de startknop en weigert de server nieuwe tekeningen
(een spel waar 150 s niets meer gebeurt, stopt vanzelf). Springen en bukken gebeurt bij de potloden die al in de
voorgrond staan (Figma `potloden` en `bukpotlood`). In de tutorial hangt het blok om onder te bukken uit Figma `tutorial_level`
(`wereld/assets/F/buk_tutorial.png`). Overgangen tussen schermen: alle lagen schuiven samen; de grote levelbeelden
worden bij het laden vooraf uitgepakt en de webcamherkenning pauzeert tijdens het schuiven.

Toetsen: `spatie` = het huidige obstakel overslaan, `Enter` = verhaal starten zonder iPad (met de laatste tekening), `S` = verhaal overslaan,
`Esc` = terug naar het wachtscherm, `H` = UI verbergen, `F` = volledig scherm (ook als knoppen rechtsonder). `?direct` of `?level=N` = meteen spelen zonder wachtscherm,
`?geenverhaal` = wel wachtscherm, geen verhaal.

Puntje gebruikt de animaties van het animatie-lab (`9-website/ux-demo/js/puntje.js`), getekend zoals het ontwerp in
Figma (`wereld/puntje.js`). De lopende Krabbels zijn de laatst getekende, aangevuld met de placeholder.

## Testen met twee tabbladen

De tekenpagina stuurt de tekening via een `BroadcastChannel` naar de wereld. Dat werkt tussen tabbladen van
dezelfde browser, op hetzelfde adres. De laatste tekening wordt ook bewaard, zodat een wereld die je later
opent ze meteen heeft. Met `?placeholder` speel je met de oude Krabbel.

## Bewegingen

- **Webcam** (standaard): MediaPipe Pose, van een CDN (internet nodig).
- **Femto Bolt**: `wereld/?bron=femto` (de brug moet draaien op `ws://localhost:8765`).
- **Toetsen**: `B` armen wijd, `L` armen omhoog, `K` bukken (ingedrukt houden), `J` springen.
- `?geencamera` start zonder webcam, `?handmatig` zonder automatische piloot (`M` wisselt).
- `?level=3` start bij level 3 (ook met `&3d`).

3D laadt Three.js van een CDN.
