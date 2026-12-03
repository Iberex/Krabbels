# Maakt wereld.json (1 speler) en wereld2p.json (2 spelers) uit 3-design/export-wereld/geometrie.json.
# Basis (breedte, levels, rand, ladder van de tutorial, springblok) uit wereld-oud.json (de demo van 29/11).
# Gebruik: python3 maak_wereld_v2.py
import json, copy
from pathlib import Path
HIER = Path(__file__).parent
G = json.load(open(HIER / "../../../3-design/export-wereld/geometrie.json"))
OUD = json.load(open(HIER / "wereld-oud.json"))
O = 7680  # level 1 begint hier

def maak(tut, lev, lagen, tutlagen):
    w = copy.deepcopy(OUD)
    vl = [dict(v) for v in tut["loopvlakken"]] + [{"x0": 5160, "x1": 5340, "y": 765}]  # springblok: je kan erop staan
    for v in vl:
        if v["x0"] == 6840: v["achterTot"] = 7140
    lv = [dict(x0=v["x0"] + O, x1=v["x1"] + O, y=v["y"]) for v in lev["loopvlakken"]]
    for h in lv:  # hoger vlak achter een lager vlak links ervan: geen muur tot het einde van dat lagere vlak
        for l in lv:
            if l["y"] > h["y"] + 50 and l["x0"] < h["x0"] < l["x1"]: h["achterTot"] = l["x1"]
    w["vlakken"] = vl + lv
    brug = lambda t, dx, dy: dict(x=t["van"][0] + dx, y=t["van"][1] + dy, w=t["tot"][0] - t["van"][0], h=t.get("boog", 60))
    w["bruggen"] = [brug(t, 0, 0) for t in tut["tekenlijnen"] if t["soort"] == "brug"] + [brug(t, O, -5) for t in lev["tekenlijnen"] if t["soort"] == "brug"]
    w["hellingen"] = [[t["van"][0] + O, t["van"][1] - 5, t["tot"][0] + O, t["tot"][1] - 5] for t in lev["tekenlijnen"] if t["soort"] == "helling"]
    def lad(t):
        x = (t["x"][0] + t["x"][1]) / 2 + O
        ys = sorted({v["y"] for v in lv if v["x0"] - 60 <= x <= v["x1"] + 60})
        return dict(x=x, boven=ys[0], onder=ys[-1])
    w["ladders"] = [l for l in OUD["ladders"] if l["x"] < O] + [lad(t) for t in lev["tekenlijnen"] if t["soort"] == "ladder"]
    w["ankers"] = [list(a) for a in tut["ankers"]] + [[x + O, y - 5] for x, y in lev["ankers"]]
    d = lev["deur"]; w["deur"] = dict(x0=d["x0"] + O, x1=d["x1"] + O)
    w["obstakels"] = [dict(soort=o["soort"].split()[0], x0=o["x0"] + O, x1=o["x1"] + O) for o in lev["obstakels"] if o["soort"].split()[0] in ("springen", "bukken")]
    w["lagenV2"], w["tutorialV2"] = lagen, tutlagen
    return w

for naam, tut, lev, lagen, tl in (("wereld.json", "tutorial", "levels", "assets/v2/levels", "assets/v2/tutorial"),
                                   ("wereld2p.json", "tutorial2p", "levels2p", "assets/v2/levels2p", "assets/v2/tutorial2p")):
    w = maak(G[tut], G[lev], lagen, tl)
    json.dump(w, open(HIER / naam, "w"), separators=(",", ":"))
    print(naam, len(w["vlakken"]), "vlakken,", w["bruggen"])
