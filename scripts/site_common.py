"""Shared build inputs and URL helpers; never required by the web server."""
import json
import os
import hashlib
import re
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DIR = ROOT / "public"
CONTENT_DIR = ROOT / "content"
SCREENSHOTS = CONTENT_DIR / "app-store-screenshots.js"
SCREENSHOT_PREFIX = "window.appStoreScreenshots = "


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def load_apps():
    return read_json(CONTENT_DIR / "apps.json")


def load_screenshots():
    if not SCREENSHOTS.exists():
        return {}
    return json.loads(SCREENSHOTS.read_text(encoding="utf-8")
                      .removeprefix(SCREENSHOT_PREFIX).strip().rstrip(";"))


def save_screenshots(data):
    SCREENSHOTS.write_text(SCREENSHOT_PREFIX + json.dumps(data, indent=2) + ";\n", encoding="utf-8")


def primary_device(app):
    return "mac" if app["platform"] == "mac" else "iphone"


def app_platforms(app):
    """Filter groups an app belongs to: "mac", "mobile" or both."""
    return app.get("platforms", [app["platform"]])


def screenshot_urls(app, data, device=None):
    """Saved screenshots are keyed by device: mac, iphone or ipad."""
    device = device or primary_device(app)
    urls = data.get(app["slug"], {}).get(device, [])
    primary = device == primary_device(app)
    if not urls:
        # Apps outside the App Store ship their own images with known sizes.
        urls = [shot["src"] for shot in app.get("screenshots", [])
                if shot.get("device", primary_device(app)) == device]
    if not urls and primary and app.get("preview"):
        urls = [app["preview"]]
    if not urls and primary and app["slug"] == "bananasnap":
        urls = ["bananasnap/images/" + name + "-2880x1800.png"
                for name in ["02-snapshot", "03-preview", "04-library"]]
    return urls


def relative(target, source):
    return Path(os.path.relpath(target, source.parent)).as_posix()


def theme_head(base):
    return ('<meta name="color-scheme" content="light dark">'
            '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">'
            '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111111">'
            f'<script src="{base}theme.js"></script><link rel="stylesheet" href="{base}theme.css">')


def app_colors(app):
    """Inline values for .app in theme.css, which picks the light or dark pair."""
    return (f'--bg-light:{app["color"]};--fg-light:{app["ink"]};'
            f'--bg-dark:{app["dark_color"]};--fg-dark:{app["dark_ink"]}')


def site_header(base):
    return (f'<header class="header wrap"><a class="brand-mark" href="{base}index.html" aria-label="Design Culture Software home">dcw.</a>'
            f'<nav aria-label="Main navigation"><a class="wide" href="{base}index.html#apps">Apps</a><a href="{base}index.html#support">Support</a>'
            '<a class="wide" href="mailto:feedback@decultureware.com">Say hello</a></nav></header>')


def version_public_assets():
    """Changing CSS/JS changes its URL, including for browsers with an old cache."""
    versions = {Path(name).name: hashlib.sha256((PUBLIC_DIR / name).read_bytes()).hexdigest()[:12]
                for name in ('showroom.css', 'home.css', 'subpage.css', 'showroom.js', 'home.js', 'glass.js',
                             'theme.css', 'theme.js', 'bananacal/theme-maker/theme-maker.css',
                             'bananacal/theme-maker/theme-maker.js', 'bananacal/theme-maker/text.js')}

    def replace(match):
        attr, value = match.groups()
        url = urlsplit(value)
        name = Path(url.path).name
        if url.scheme or url.netloc or name not in versions:
            return match.group()
        value = urlunsplit(('', '', url.path, 'v=' + versions[name], url.fragment))
        return f'{attr}="{value}"'

    pages = [PUBLIC_DIR / 'index.html', PUBLIC_DIR / '404.html']
    for directory in ['apps', 'ko', 'ja', *(app['slug'] for app in load_apps())]:
        pages.extend((PUBLIC_DIR / directory).rglob('*.html'))
    for page in pages:
        page.write_text(re.sub(r'(href|src)="([^"]+)"', replace, page.read_text()))
