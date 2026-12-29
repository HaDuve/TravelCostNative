# python3 listing.py <pulled store.config.json> <assets dir, relative to the config> <out.json>
# Writes a small upload file for version 1.3.007 with English and German only. What is not in the file is not sent:
# review login, release type, categories, age rating, French, Russian and the iPhone pictures.
# Three things have to be in it, or eas-cli 27.11.0 changes them: copyright (gets cleared), What's New (becomes
# "Bug fixes and improved stability") and the iPhone video (gets deleted; same name and size means it is skipped).
import json, sys, os, glob
src, assets, out = sys.argv[1:4]; here = os.path.dirname(os.path.abspath(__file__)); load = lambda f: json.load(open(f, encoding="utf8"))
T, N = load(os.path.join(here, "texts.json")), load(os.path.join(here, "whatsnew.json")); p = load(src); a = p["apple"]; root = os.path.dirname(os.path.abspath(src))
assert a["version"] == "1.3.007", a["version"]
assert a["copyright"], "copyright missing"
c = {"configVersion": p.get("configVersion", 0), "apple": {"version": a["version"], "copyright": a["copyright"], "info": {}}}
for loc, l in (("en-US", "en"), ("de-DE", "de")):
    old = a["info"][loc]; i = {k: old[k] for k in ("title", "subtitle", "privacyPolicyUrl", "marketingUrl", "supportUrl")}
    pics = [os.path.relpath(x, root) for x in sorted(glob.glob(os.path.join(root, assets, "mac-ipad-" + l, "*.png")))]; assert len(pics) == 7, pics
    assert set(old["previews"]) == {"IPHONE_61", "IPAD_PRO_3GEN_129"}, old["previews"]
    phone = os.path.join(assets, "videos", loc, "preview-iphone-6.9.mp4"); ipad = os.path.join(assets, "videos", f"mac-ipad-{l}.mp4")
    assert os.path.basename(old["previews"]["IPHONE_61"]["path"]) == os.path.basename(phone), old["previews"]
    for f in (phone, ipad): assert os.path.getsize(os.path.join(root, f)) > 1_000_000, f
    i |= {"description": T["desc_" + l], "keywords": T["key_" + l].split(","), "promoText": T["promo_" + l], "releaseNotes": N[loc], "screenshots": {"APP_IPAD_PRO_3GEN_129": pics},
          "previews": {"IPHONE_61": {**old["previews"]["IPHONE_61"], "path": phone}, "IPAD_PRO_3GEN_129": {"path": ipad, "previewFrameTimeCode": "00:00:01:00"}}}
    c["apple"]["info"][loc] = i
    print(loc, "| changes:", ", ".join(k for k in i if i[k] != old.get(k)), "| What's New on the page:", "same" if old.get("releaseNotes", "").strip() == N[loc].strip() else "DIFFERENT, gets replaced")
json.dump(c, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=2)
print("sent:", sorted(c["apple"]), sorted(c["apple"]["info"]))
