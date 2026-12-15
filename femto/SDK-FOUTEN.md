# Foutmeldingen van de Femto-SDK bij het opstarten

Onderzocht op 13 december 2026 met de Femto Bolt CL8346400MS op de schoollaptop.
Opstelling: k4a.dll 1.4.0-private (OrbbecSDK-K4A-Wrapper v2), OrbbecSDK.dll 2.5.5, k4abt 1.1.2, firmware 1.1.3
(Orbbec raadt voor de wrapper v2 minimaal 1.1.2 aan en 1.1.3 als aanbevolen versie: dat is in orde).

## 1. `ob_device_set_structured_data, exception: 7` (twee keer)

```
[error] Orbbec SDK error: Request failed, device response with unknown error!
function: ob_device_set_structured_data, exception: 7
```

**Wat het betekent**

- `exception: 7` is `OB_EXCEPTION_TYPE_IO` (OrbbecSDK v2, `ObTypes.h`): de camera antwoordde met een fout op een
  instelcommando over USB. Het is geen fout in onze code en geen verkeerde instelling die wij doorgeven.
- `ob_device_set_structured_data` gebruikt de wrapper zelf in `k4a_device_start_cameras`. Het debuglog van de SDK
  (zie hieronder) laat zien dat de wrapper bij **elke** camerastart precies **twee keer**
  `OB_STRUCT_MULTI_DEVICE_SYNC_CONFIG` (property 1038) schrijft: de synchronisatie-instelling voor meerdere
  camera's met een sync-kabel. Wij zetten `wired_sync_mode = 0` (standalone), wat ook de standaard van de camera is.
  Twee keer per start en precies deze functie: dat past bij de twee meldingen.
  (De klokinstelling, property 1037, gaat via een interne weg van de SDK en zou niet onder
  `ob_device_set_structured_data` gemeld worden.)

**Gevolg**

- De camera blijft dan op zijn standaard staan: één camera zonder sync-kabel. Dat is precies wat wij willen.
- Er wordt niets anders teruggezet of overgeslagen: in alle testruns vandaag liep de diepte op 30 beelden per
  seconde en werkte de body tracking. De meldingen veranderen dus niets aan snelheid, stabiliteit of tracking.
- Er valt aan onze kant niets te repareren. Ze staan nog in de log van de Femto-brug in de launcher, maar sinds
  14 december 2026 niet meer in de lijst "Fouten" (`launcher/meldingen.js`).

**Wanneer ze verschijnen**

Vandaag kwamen ze in geen enkele start terug (6 starts zonder kleurcamera, plus het opnieuw starten bij de
kalibratie). In het debuglog van die starts lukte het schrijven van 1038 telkens ("set structure data
successfully"). Het is dus een fout die soms optreedt, niet altijd. Een vermoeden (niet bewezen): de camera is net
bezig met het opzetten van een stroom (bv. de kleurcamera, die eerder altijd meestartte) op het moment dat de
wrapper de sync-instelling schrijft.

**Hoe je het zeker weet als ze terugkomen**

De brug zet het OrbbecSDK-log tijdens het opstarten op debug, in `femto/sdk-log/` (niet in git). Komen de meldingen
terug, zoek dan in `OrbbecSDK.log.txt` rond hetzelfde tijdstip naar `Property 1038`: daar staat dan "set structure
data failed" bij het juiste property-nummer. `diagnose_sdk.py` doet hetzelfde stap voor stap
(`.venv\Scripts\python.exe diagnose_sdk.py kleur`, niet tegelijk met de brug).

## 2. `Hardware MFT failed to start streaming due to lack of hardware resources` (exception: 3)

Dit is een **andere** en wel echte fout: Windows (Media Foundation) krijgt de **kleurcamera** niet gestart.
`exception: 3` is `OB_EXCEPTION_TYPE_PLATFORM`. Vandaag kwam hij bij elke poging met kleur, ook met de oude code en
ook zonder dat een andere app de camera gebruikte (Windows' cameragebruik toonde niets). De dieptecamera werkt wel.

- Gevolg voor het spel: geen. De brug draait sinds `eb402d5` zonder kleur.
- Gevolg voor de kalibratie in de launcher: geen camerabeeld. Sinds `83d39bd` crasht de brug daar niet meer op,
  maar meldt hij in de launcher dat de kleurcamera niet start, en blijft de tracking werken.
- Oplossing: USB-kabel van de Femto uittrekken en terugsteken (liefst rechtstreeks in een USB 3-poort van de laptop,
  geen hub), daarna de brug opnieuw starten. Helpt dat niet: laptop herstarten.
