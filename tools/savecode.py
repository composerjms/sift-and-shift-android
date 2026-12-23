"""Sift & Shift save codes and slot files -> the flat state the game uses.
Reads RSWEEP1 (plain) and RSWEEP2 (gzip) codes, milestone .txt files (either a bare code or the Windows player's {"code": ...}),
browser slots ("Z2:" + gzip) and Windows slot .json files, and undoes the Dec 23 sectioned layout. Usage: from savecode import load; st = load(path)"""
import json, base64, gzip
def unpack(st):
    if not isinstance(st, dict) or st.get("layout") != 2: return st
    out = {}
    for sec, v in st.items():
        if sec == "layout": continue
        if sec == "career": out["office"] = v
        else: out.update(v)
    return out
def decode(text):
    t = text.strip()
    if t.startswith("{"):
        j = json.loads(t)
        if isinstance(j, dict) and isinstance(j.get("code"), str): t = j["code"].strip()
        elif "state" in j: return {**j, "state": unpack(j["state"]), **({"trial": unpack(j["trial"])} if j.get("trial") else {})}
    t = "".join(t.split())
    if t.startswith("RSWEEP2:"): obj = json.loads(gzip.decompress(base64.b64decode(t[8:])))
    elif t.startswith("RSWEEP1:"): obj = json.loads(base64.b64decode(t[8:]))
    elif t.startswith("Z2:"): obj = json.loads(gzip.decompress(base64.b64decode(t[3:])))
    else: raise ValueError("not a save code")
    obj["state"] = unpack(obj.get("state"))
    if obj.get("trial"): obj["trial"] = unpack(obj["trial"])
    return obj
def load(path): return decode(open(path, encoding="utf-8").read())["state"]
