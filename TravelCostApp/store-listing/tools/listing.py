# python3 listing.py <pulled store.config.json> <assets dir, relative to the config> <out.json>
# Takes the 1.3.007 listing as pulled from App Store Connect and changes, for English and German only:
# promotional text, description, keywords, the 13" iPad pictures and the 13" iPad video. Everything else stays as pulled.
import json, sys, os, glob
src, assets, out = sys.argv[1:4]; here = os.path.dirname(os.path.abspath(__file__))
T = json.load(open(os.path.join(here, "texts.json"), encoding="utf8"))
c = json.load(open(src, encoding="utf8")); root = os.path.dirname(os.path.abspath(src)); info = c["apple"]["info"]; before = json.loads(json.dumps(c))
assert c["apple"]["version"] == "1.3.007", c["apple"]["version"]
for loc, l in (("en-US", "en"), ("de-DE", "de")):
    i = info[loc]
    i["description"] = T["desc_" + l]; i["promoText"] = T["promo_" + l]; i["keywords"] = T["key_" + l].split(",")
    p = [os.path.relpath(x, root) for x in sorted(glob.glob(os.path.join(root, assets, "mac-ipad-" + l, "*.png")))]; assert len(p) == 7, p
    # a picture size that is not listed is left alone, so the iPhone pictures are taken out of the file
    i["screenshots"] = {"APP_IPAD_PRO_3GEN_129": p}
    # a video size that is not listed gets deleted, so the iPhone video stays in, as the real file with its name and size
    assert set(i["previews"]) == {"IPHONE_61", "IPAD_PRO_3GEN_129"}, i["previews"]
    phone = os.path.join(assets, "videos", loc, "preview-iphone-6.9.mp4"); ipad = os.path.join(assets, "videos", f"mac-ipad-{l}.mp4")
    assert os.path.basename(i["previews"]["IPHONE_61"]["path"]) == os.path.basename(phone), i["previews"]
    for f in (phone, ipad): assert os.path.getsize(os.path.join(root, f)) > 1_000_000, f
    i["previews"]["IPHONE_61"]["path"] = phone
    i["previews"]["IPAD_PRO_3GEN_129"] = {"path": ipad, "previewFrameTimeCode": "00:00:01:00"}
json.dump(c, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=2)
def diff(a, b, p=""):
    for k in sorted(set(a) | set(b)):
        x, y = a.get(k), b.get(k)
        if isinstance(x, dict) and isinstance(y, dict): diff(x, y, f"{p}.{k}")
        elif x != y: print("new" if x is None else "left out" if y is None else "changed", f"{p}.{k}")
diff(before, c)
print("release:", c["apple"]["release"], "| locales:", sorted(info))
