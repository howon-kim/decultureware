#!/usr/bin/env python3
"""Refresh Apple-hosted screenshot and icon URLs before deploying this static site.
Run: python3 scripts/update-app-store-screenshots.py
No image files are downloaded. Unavailable apps retain their current galleries.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

from site_common import CONTENT_DIR, ROOT, load_apps, load_screenshots, save_screenshots


def catalog():
    """App Store IDs and platform already belong to apps.json."""
    return {app["slug"]: (app["id"], app["name"],
            "macSoftware" if app["platform"] == "mac" else "software")
            for app in load_apps() if app.get("id")}

def valid_urls(values):
    return [url for url in values if isinstance(url, str)
            and urlparse(url).scheme == "https"
            and (urlparse(url).hostname or "").endswith(".mzstatic.com")]

def mac_screenshots(app_id, country):
    """The lookup API omits a universal app's Mac screenshots, so read them from its store page."""
    request = Request(f"https://apps.apple.com/{country}/app/id{app_id}?platform=mac",
                      headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"})
    try:
        with urlopen(request, timeout=30) as response:
            page = response.read().decode("utf-8")
        data = json.loads(re.search(r'id="serialized-server-data"[^>]*>(.*?)</script>', page, re.S)[1])
        items = data["data"][0]["data"]["shelfMapping"]["product_media_mac_"]["items"]
        return valid_urls([item["screenshot"]["template"].replace("{w}x{h}{c}.{f}", "800x500bb.jpg") for item in items])
    except (OSError, ValueError, KeyError, IndexError, TypeError) as error:
        print(f"Could not read the store page of {app_id}: {error!r}")
        return []


def refresh_icons(found):
    """Only the image changes; the saved size and everything else in apps.json stay."""
    catalog = load_apps()
    changed = False
    for app in catalog:
        fresh = valid_urls([found.get(app.get("id"), {}).get("artworkUrl512")])
        if not fresh or not valid_urls([app["icon"]]):
            continue
        # Keep the saved ending: PNG preserves the transparent margin some icons have.
        icon = fresh[0].rsplit("/", 1)[0] + "/" + app["icon"].rsplit("/", 1)[1]
        if icon != app["icon"]:
            app["icon"] = icon
            changed = True
            print(f"{app['name']}: new icon")
    if changed:
        (CONTENT_DIR / "apps.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--country", default="us")
    parser.add_argument("--response", type=Path, action="append",
                        help="Use saved Apple lookup responses instead of network requests")
    args = parser.parse_args()
    app_catalog = catalog()
    apps = {}
    if args.response:
        payloads = [json.loads(path.read_text()) for path in args.response]
    else:
        payloads = []
        for entity in ("software", "macSoftware"):
            ids = ",".join(str(value[0]) for value in app_catalog.values() if value[2] == entity)
            url = "https://itunes.apple.com/lookup?" + urlencode(
                {"id": ids, "entity": entity, "country": args.country})
            with urlopen(url, timeout=30) as response:
                payloads.append(json.load(response))
    for payload in payloads:
        for app in payload["results"]:
            if "trackId" in app:
                apps[app["trackId"]] = app

    data = load_screenshots()
    for slug, (app_id, name, entity) in app_catalog.items():
        app = apps.get(app_id, {})
        urls = valid_urls(app.get("screenshotUrls", []))
        if not urls:
            print(f"{name}: unavailable; keeping existing screenshots")
            continue
        saved = data.setdefault(slug, {})
        if app.get("kind") == "mac-software":
            saved["mac"] = urls
            print(f"{name}: {len(urls)} Apple-hosted Mac screenshots")
            continue
        saved["iphone"] = urls
        ipad = valid_urls(app.get("ipadScreenshotUrls", []))
        if ipad:
            saved["ipad"] = ipad
        note = ""
        if entity == "macSoftware":
            mac = [] if args.response else mac_screenshots(app_id, args.country)
            if mac:
                saved["mac"] = mac
            note = f", {len(mac)} Mac screenshots" if mac else "; keeping saved Mac screenshots"
        print(f"{name}: {len(urls)} Apple-hosted iPhone screenshots{note}")
    save_screenshots(data)
    refresh_icons(apps)

    import runpy
    runpy.run_path(str(ROOT / "scripts/build-showroom.py"), run_name="__main__")

if __name__ == "__main__":
    main()
