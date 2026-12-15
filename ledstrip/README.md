# Ledstrips

> Overgenomen uit Senne's demo (github.com/senne-debacker/BAP-DEMO, map `ledstrip`). In Krabbels:
> - Starten: knop **Ledstrip** in de Krabbels Console, of `node ledstrip/server.mjs`. Op Windows vindt hij de ESP32 zelf (COM3); anders `LED_PORT=COM5`.
> - Het spel (`game/licht.js`, via `game/server.js`) stuurt een lichtje als Puntje naar de iPad gaat (Start), als de tekening naar het spel gaat, en als het spel uit is. Richting en duur staan bovenaan `game/licht.js`.
> - Testen zonder te spelen: `node game/tools/licht.mjs start 1` (of `tekening 2 #3c6fd8`, `wereld 1`), of open http://localhost:8090.

Een lopend lichtje over de ledstrips, aangestuurd vanaf de laptop via de usb-kabel, zonder wifi. Met deze demo bestuur je het vanaf je gsm.

## Wat je nodig hebt

- **ESP32-S3** (N16R8) met **WLED 16.0.1**, geïnstalleerd via install.wled.me.
- **WS2813-ledstrips**, 5 V, 60 leds per meter. Per strip 3 meter aan elkaar gesoldeerd: 178 leds.
- 2 weerstanden van **330 Ω**.

## Aansluiten

| Draad van de strip | Op de ESP32 |
|---|---|
| Geel (data, DI) | via 330 Ω naar **GPIO 47** (strip 1) of **GPIO 48** (strip 2) |
| Zwart | **GND** |
| Rood | **5V IN**. Werkt pas als de pads **IN-OUT** op de ESP32 dichtgesoldeerd zijn |
| Wit (backup, BI) | los laten: in de Grove-kabel niet aangesloten |

Steek de usb-kabel in de poort waarlangs WLED luistert. Op de Mac verschijnt die als `/dev/cu.usbmodem…` met enkel cijfers. De andere poort geeft wel stroom, maar geen data.

Strips aan elkaar: einde vorige strip → begin volgende strip. **+5V→+5V, DO→DI, GND→GND**, BO→BI mag. Knip aan een knippunt (de ovale pads met een streepje): de uiteinden zitten vol siliconen.

## WLED-instellingen

- Uitgang 1: GPIO 47, 180 leds. Uitgang 2: GPIO 48, start 180, 180 leds. Type: WS281x.
- `WLED` in `led.mjs` volgt deze lengtes; `STRIPS` telt de echte leds (178).
- Stroomgrens: 1000 mA in totaal, 500 mA per uitgang. Hoger trekt meer dan de usb-poort van een laptop graag geeft.
- Helderheid 255. Opstartpreset 1, "Krabbels donker": alles uit.
- Geen wifinetwerk ingesteld: zoekt WLED een netwerk dat er niet is, dan staat hij telkens even stil en geeft het lichtje kleine glitches. Instellingen aanpassen kan via het eigen netwerk **WLED-AP** (wachtwoord `wled1234`), op 4.3.2.1.

## Starten

```bash
node 5-demos/ledstrip/server.mjs
```

Open op je gsm het adres dat de server toont, bijvoorbeeld `http://172.20.10.5:8090`. De gsm moet op hetzelfde netwerk zitten als de laptop, bijvoorbeeld de hotspot van de gsm zelf.

Op de pagina:
- **In** en **Uit** per strip of voor allebei samen;
- een kleur kiezen;
- de duur instellen.

## Hoe het werkt

- `led.mjs` neemt de opdrachten aan. Per strip loopt er één lichtje tegelijk: een tweede opdracht terwijl er nog een loopt (dubbel drukken) wordt genegeerd.
- `beeld.mjs` rekent uit hoe het lichtje eruitziet, enkel op basis van de verstreken tijd: een zachte kop die tussen de leds door glijdt, een korte staart, zacht aan en uit. Tests: `node --test test/beeld.test.mjs`.
- `zender.mjs` draait in een aparte worker-thread, houdt de usb-poort open en stuurt de beelden naar WLED in het Adalight-protocol, op een vaste klok van 30 beelden per seconde.

De timing is die van Senne: de usb-ingang van de ESP32 vangt maar ongeveer 256 bytes tegelijk op, dus elk beeld gaat in stukjes van 64 bytes met 2 ms pauze ertussen, 30 beelden per seconde. Het verschil: de pauze wacht hier op de klok en niet met een timer. Een timer van 2 ms duurt op Windows ±15 ms, waardoor er maar 4 beelden per seconde door raakten (het lichtje sprong toen ±30 leds per beeld). Instelbaar met `LED_PAUZE_MS` en `LED_FPS`. Na elk lichtje toont de server hoeveel beelden per seconde het haalde.

**Na een update van deze map: herstart de knop Ledstrip.** Een draaiende ledserver houdt de oude code.
