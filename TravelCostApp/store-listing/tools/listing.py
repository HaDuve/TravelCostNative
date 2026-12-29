# python3 listing.py <pulled store.config.json> <assets dir, relative to the config> <out.json>
# Takes the listing as pulled from App Store Connect and changes only texts, pictures and videos for English and German.
import json, sys, os, glob
src, assets, out = sys.argv[1:4]
T = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "texts.json"), encoding="utf8"))
c = json.load(open(src, encoding="utf8")); root = os.path.dirname(os.path.abspath(src)); info = c["apple"]["info"]; before = json.loads(json.dumps(c))
for loc, l in (("en-US", "en"), ("de-DE", "de")):
    i = info[loc]
    i["description"] = T["desc_" + l]; i["promoText"] = T["promo_" + l]; i["keywords"] = T["key_" + l].split(",")
    pics = lambda d: [os.path.relpath(p, root) for p in sorted(glob.glob(os.path.join(root, assets, d, "*.png")))]
    s = i.setdefault("screenshots", {}); s["APP_IPHONE_67"] = pics("iphone-" + l); s["APP_IPAD_PRO_3GEN_129"] = pics("mac-ipad-" + l)
    assert len(s["APP_IPHONE_67"]) == 8 and len(s["APP_IPAD_PRO_3GEN_129"]) == 7, (loc, s)
    v = i.setdefault("previews", {})
    for t, f in (("IPHONE_67", "iphone"), ("IPAD_PRO_3GEN_129", "mac-ipad")):
        p = os.path.join(assets, "videos", f"{f}-{l}.mp4"); assert os.path.exists(os.path.join(root, p)), p
        v[t] = {"path": p, "previewFrameTimeCode": "00:00:01:00"}
json.dump(c, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=2)
def diff(a, b, p=""):
    for k in sorted(set(a) | set(b)):
        x, y = a.get(k), b.get(k)
        if isinstance(x, dict) and isinstance(y, dict): diff(x, y, f"{p}.{k}")
        elif x != y: print("changed" if x is not None else "new", f"{p}.{k}")
diff(before, c)
print("other display types that stay:", {loc: sorted(set(info[loc]["screenshots"]) - {"APP_IPHONE_67", "APP_IPAD_PRO_3GEN_129"}) for loc in ("en-US", "de-DE")})
