# Design Culture Software website

A static app showroom in English, Korean and Japanese, hosted on Cloudflare Pages.

| Directory | Contents |
| --- | --- |
| `public/` | Website HTML, stylesheets, browser scripts, fonts, per-app images and `_headers` |
| `content/` | The app catalog in `apps.json`, saved App Store image URLs in `app-store-screenshots.js`, and translations in `locales/` |
| `scripts/` | Python scripts for page generation, localization, screenshot refreshes and the deployment build |
| `dist/` | Generated Cloudflare Pages deployment output |

## Edit and preview

Edit app descriptions, platforms and store links in `content/apps.json`. Run these commands from the repository root and open [the local preview](http://127.0.0.1:18766/).

```sh
python3 scripts/build-showroom.py
python3 -m http.server 18766 --bind 127.0.0.1 --directory public
```

The generator writes the English homepage to `public/index.html`, its translations to `public/ko/` and `public/ja/`, and product pages to each language's `apps/` directory. The public URLs remain `/`, `/ko/` and `/ja/`. Commit changes to the content and regenerated public pages together.

## Home page and app colors

Each app in `content/apps.json` has a panel color (`color`), a text color on it (`ink`), their dark mode counterparts (`dark_color`, `dark_ink`), the words around its icon in the opening sentence (`phrase`), `icon_zoom` when the icon image has a transparent margin, and `tool` for a web page that goes with the app, such as BananaCal's theme maker. App pages and support pages use the same colors.

`public/home.js` runs the dock. `public/glass.js` draws the refracting glass of the dock and of the gallery arrows on app pages with WebGL 2, so it works in Safari, where `backdrop-filter` cannot take an SVG lens. Both fall back to a plain blur without WebGL 2.

## Dozoo accuracy dashboard

Dozoo's app page shows how far its bus predictions were from the real arrivals. `public/dozoo/accuracy.js` draws it from `https://dozoo-api.award-code-02.workers.dev/v1/accuracy`, which recalculates the numbers on the first visit of each day in Korean time, so the site needs no rebuild. The response holds totals only, without routes, stops or times, because those could reveal where someone rides. Dozoo's icon is a placeholder, and an app with empty `support_links` gets no support links.

## Languages and support

Korean showroom copy lives in `content/locales/ko.json`. HabitPlate's Korean privacy policy lives in `content/locales/ko-policies.json`. Japanese showroom, support and policy translations live in `content/locales/ja.json`, `content/locales/ja-contact.json` and `content/locales/ja-policies.json`. BananaCal's theme maker is edited in English at `public/bananacal/theme-maker.html`; its Korean and Japanese pages come from `content/locales/ko-theme-maker.json` and `content/locales/ja-theme-maker.json`, and the text its script shows is in `public/bananacal/theme-maker/text.js`. Rebuild the showroom after editing translations to update the pages and language links.

English support and policy pages live under `public/<app>/`. The localizer uses the English sources to generate the Japanese pages under `public/ja/<app>/`. `scripts/build-feedback.py` generates BananaCal's English and Korean contact pages. Contact links open the visitor's email app with `feedback@decultureware.com` and the product name in the subject.

## Refresh App Store screenshots

```sh
python3 scripts/update-app-store-screenshots.py
```

The refresh saves public App Store screenshot URLs in `content/app-store-screenshots.js`, updates changed icons in `content/apps.json`, and rebuilds the showroom. The default storefront is the US. Pass `--country kr` for South Korea. Unavailable apps keep their saved URLs. BananaCal's Mac screenshots come from its App Store page, because Apple's lookup API leaves them out. bananaShell and LingoBrowser use images in `public/`, so the refresh doesn't touch them. LingoBrowser's English images are in `public/lingobrowser/images/en/`; a file with the same name in `ko/` or `ja/` replaces it on that language's pages.

`.github/workflows/refresh-app-store.yml` runs the refresh every Monday at 9:17 a.m. Korean time and pushes any change to `main`, which deploys it. Start it by hand from the Actions tab or with `gh workflow run refresh-app-store.yml`. GitHub turns the schedule off after 60 days without activity in a public repository and emails first; re-enable it in the Actions tab.

## Cloudflare Pages deployment

| Setting | Value |
| --- | --- |
| Repository | `howon-kim/decultureware` |
| Production branch | `main` |
| Framework preset | None |
| Build command | `python3 scripts/build-cloudflare.py` |
| Build output directory | `dist` |
| Root directory | Repository root |

Pushing to `main` triggers a production deployment. The build regenerates the localized pages and packages the public site in `dist/`. To preview the deployment output locally, run the following commands.

```sh
python3 scripts/build-cloudflare.py
python3 -m http.server 18766 --bind 127.0.0.1 --directory dist
```

`public/404.html` handles missing URLs. `public/_redirects` sends retired page URLs to their current pages. `public/_headers` sets the Content Security Policy, HTTPS and browser permission policies, cache rules, and search indexing restrictions for Cloudflare deployment URLs. The site serves scripts and fonts locally and loads App Store images from Apple's CDN.

Stylesheet and script URLs include content hashes so returning visitors receive updated assets. Fonts have versioned filenames and a one-year cache lifetime.

Korean and Latin text uses SUITE. `scripts/build-fonts.py` makes the smaller web copy in `public/assets/fonts/`. It covers the 2,350 common Korean syllables and every character on the site, so run the script again after adding copy with rare characters, and raise the version in the filename. Keep the SIL Open Font License file next to the font. Japanese text uses the visitor's system font.

`scripts/build-icons.py` draws `public/favicon.ico` and `public/apple-touch-icon.png` from the same font. Browsers find both at the site root without a link in each page.

`dist/` is regenerated on each build and ignored by Git.
