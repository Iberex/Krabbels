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
