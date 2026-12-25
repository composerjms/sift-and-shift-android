"""Sift & Shift log reader. Reads v1 (flat) and v2 (grouped) map lines and gives every map line back
in the v1 flat shape, with missing numbers as 0. Usage as a module: from logv2 import read_log; for ev in read_log(path): ..."""
import json, gzip, re
# v1 flat key -> v2 path (crew-type fields T_f go to crew.T.f, T_inst to crew.T.n)
FLAT = {"dust_mult":"k.dust","slots_per_base":"crew.per","max_star":"crew.star","fused":"crew.fused","thin":"b.thin","board":"b.size",
 "lucky":"b.lucky","dirt":"b.dirt","doors":"b.doors","game_s":"t.game","clear_s":"t.clear","recall_s":"t.recall","real_s":"t.real",
 "spd":"sp.set","spd0":"sp.base","rate":"sp.rate","autoplay":"sp.ap","money_end":"money","train":"up.train","mentor":"up.mentor",
 "xp_mult":"up.xp","sale":"up.sale","canCap":"up.canCap","cans":"up.cans","sSpeed":"up.sSpeed","mSpeed":"up.mSpeed","travel":"up.travel",
 "synS":"up.synS","synR":"up.synR","spilled":"spill.out","gleaned":"spill.in","max_spill_pct":"spill.max","idleWhy":"why",
 "bases":"crew.bases","shed":"crew.shed","slots_used":"crew.slots","crew":"crew.n","avg_lv":"crew.lv","multi_sizes":"crew.M.sizes",
 "buys":"buys","spend":"spend","dug":"dug","view":"view","bank":"sp.bank","d3":"sp.d3","fms":"pf.frame","gms":"pf.game","dms":"pf.draw","frames":"pf.n"}
CREW = re.compile(r"^(S|R|M|SS|SR|X|XI|CH|G)_(\w+)$")
def path_of(k):
    if k in FLAT: return FLAT[k]
    m = CREW.match(k)
    if m: return f"crew.{m.group(1)}.{'n' if m.group(2)=='inst' else m.group(2)}"
    return None
def empty(v): return v in (0, "", None) or v == {} or v == []
def prune(v):
    if isinstance(v, dict):
        o = {k: (x if k == "spend" else prune(x)) for k, x in v.items()}
        return {k: x for k, x in o.items() if not empty(x)}
    return v
def encode(ev):   # v1 flat map line -> v2 (the game does the same in JavaScript)
    out = {k: ev[k] for k in ("at","e","r","c","m","g","tr","old") if k in ev}
    for k, v in ev.items():
        if k in ("at","e","r","c","m","g","tr","old"): continue
        if k == "contract" and v == ev.get("c"): continue
        if k == "map" and v == ev.get("m"): continue
        p = path_of(k)
        if not p: out[k] = v; continue
        d = out; parts = p.split(".")
        for q in parts[:-1]: d = d.setdefault(q, {})
        d[parts[-1]] = v
    return {**{k: out[k] for k in ("at","e","r","c","m","g") if k in out}, **prune({k: v for k, v in out.items() if k not in ("at","e","r","c","m","g")})}
REV = {v: k for k, v in FLAT.items()}
def flatten(ev):  # v2 map line -> v1 flat
    o = {}
    def walk(d, pre):
        for k, v in d.items():
            p = pre + k
            if p in REV: o[REV[p]] = v; continue
            if pre.startswith("crew.") and pre.count(".") == 2:   # crew.T.f
                t = pre.split(".")[1]; o[f"{t}_{'inst' if k=='n' else k}"] = v; continue
            if isinstance(v, dict) and p in ("t","sp","b","k","crew","up","spill","pf") or (p.startswith("crew.") and isinstance(v, dict)): walk(v, p + "."); continue
            o[k if not pre else p] = v
    walk(ev, "")
    o.setdefault("contract", ev.get("c")); o.setdefault("map", ev.get("m"))
    return o
def read_log(path):
    op = gzip.open if str(path).endswith(".gz") else open
    lv = 1
    with op(path, "rt", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line: continue
            ev = json.loads(line)
            if ev.get("e") == "day": lv = ev.get("lv", 1)
            if ev.get("e") == "map" and lv >= 2: ev = flatten(ev)
            yield ev
