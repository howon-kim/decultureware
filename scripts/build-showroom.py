#!/usr/bin/env python3
"""Generate the static home and app pages from apps.json and Apple image URLs."""
from html import escape as e
import re
from site_common import PUBLIC_DIR, ROOT, app_colors, app_platforms, load_apps, load_screenshots, primary_device, screenshot_urls, site_header, version_public_assets, theme_head

DEVICE_NAMES = {'mac': 'Mac', 'iphone': 'iPhone', 'ipad': 'iPad'}


BANANA_ORDER = ('bananacal', 'bananacard', 'bananasnap', 'bananashell')


def sized(url, size):
    """Ask Apple's thumbnail service for a sharper copy; other images stay as they are."""
    if not url.startswith('https://is1-ssl.mzstatic.com/'):
        return url
    return re.sub(r'/\d+x\d+bb\.(png|jpg)$', rf'/{size}bb.\1', url)


SIZES = {'mac': '1600x1000', 'iphone': '640x1388', 'ipad': '960x1280'}


def accuracy_section():
    """Dozoo's bus prediction dashboard. public/dozoo/accuracy.js fills it from Dozoo's server."""
    return '''<section class="accuracy wrap" id="accuracy" aria-labelledby="accuracy-title"><h2 id="accuracy-title">How accurate are the arrival times?</h2><p class="lede">We compare each predicted arrival with the moment the bus really passed the stop.</p><p class="status" role="status">Loading records…</p><div class="board" hidden><dl class="figures"><div class="hero-figure"><dt>Within 2 minutes</dt><dd data-value="within"></dd></div><div><dt>Typical difference</dt><dd data-value="median"></dd></div><div><dt>Came over 3 minutes early</dt><dd data-value="early"></dd></div></dl><div class="charts"><figure><figcaption><h3>Early or late?</h3><p>Predictions by how many minutes off they were.</p><p class="key"><span class="near">Within 2 minutes</span><span>Further off</span></p></figcaption><div class="plot" data-chart="distribution"></div></figure><figure><figcaption><h3>Closer means more accurate?</h3><p>Average difference by how long before arrival we predicted.</p></figcaption><div class="plot" data-chart="leads"></div></figure></div><details><summary>View as tables</summary><div class="tables"></div></details><p class="note">Predictions come from Daegu’s public bus data. For each bus, we count the first prediction in each time range. Buses whose exact passing time we could not confirm are left out.</p></div><noscript><p>Turn on JavaScript to see the records.</p></noscript></section>'''


def build():
 apps=load_apps()
 data=load_screenshots()
 def shots(a,device=None):
  return screenshot_urls(a,data,device)
 def asset(url,base):return url if url.startswith('https://') else base+url
 def icon(a,base='',eager=False):
  # Some icons ship with a transparent margin; icon_zoom brings them to the same visual size.
  zoom=f' style="--zoom:{a["icon_zoom"]}"' if a.get('icon_zoom') else ''
  return f'<span class="ic"><img src="{e(asset(sized(a["icon"],"320x320"),base))}" alt=""{zoom} width="160" height="160" crossorigin="anonymous" loading="{"eager" if eager else "lazy"}" decoding="async"></span>'
 def dimensions(a,url='',device=None):
  # Self-hosted screenshots declare their sizes; App Store images use the sizes we request.
  for shot in a.get('screenshots',[]):
   if shot['src']==url:return f' width="{shot["width"]}" height="{shot["height"]}"'
  return {'mac':' width="1600" height="1000"','iphone':' width="640" height="1388"'}.get(device or primary_device(a),'')
 def platform(a):
  mobile='iPhone & iPad' if a['slug'] in ('baytransit','bananacal','lingobrowser') else 'iPhone'
  return ', '.join(p for p,on in (('Mac','mac' in app_platforms(a)),(mobile,'mobile' in app_platforms(a))) if on)
 def shell(title,description,body,base='',extra_head='',app=None,footer=''):
  color=f' class="app" style="{app_colors(app)}"' if app else ''
  footer=footer or f'''<footer class="wrap footer"><a class="brand-mark" href="{base}index.html">dcw.</a><span>© 2026 Design Culture Software</span>{elsewhere}</footer>'''
  return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="{e(description)}">{theme_head(base)}<title>{e(title)} · Design Culture Software</title><link rel="preload" href="{base}assets/fonts/DCW-Suite-v1.woff2" as="font" type="font/woff2" crossorigin><link rel="preconnect" href="https://is1-ssl.mzstatic.com"><link rel="stylesheet" href="{base}showroom.css">{extra_head}</head><body{color}><a class="skip" href="#main">Skip to content</a>{site_header(base)}{body}{footer}</body></html>'''
 elsewhere='<a href="https://findnshot.com/" target="_blank" rel="noopener noreferrer">FindnShot ↗</a><a href="https://totowakiki.com/" target="_blank" rel="noopener noreferrer">Toto &amp; Kiki ↗</a><a href="mailto:feedback@decultureware.com">feedback@decultureware.com</a>'
 def store(a):
  if a.get('url'):return f'<a class="st" href="{e(a["url"])}" target="_blank" rel="noopener noreferrer" aria-label="Get {a["name"]} on the App Store">App Store ↗</a>'
  if a.get('download'):return f'<a class="st" href="{e(a["download"])}" target="_blank" rel="noopener noreferrer" aria-label="Download {a["name"]} from GitHub">Download ↗</a>'
  return '<span class="st">Coming soon</span>'
 def tool(a,style,base=''):
  # A web page that goes with the app, such as BananaCal's theme maker.
  return f'<p class="m tool"><a class="{style}" href="{base}{e(a["tool"]["path"])}">{e(a["tool"]["label"])} →</a></p>' if a.get('tool') else ''
 def picture(a,url,eager):
  return f'<img src="{e(sized(url,SIZES[primary_device(a)]))}" alt=""{dimensions(a,url)} crossorigin="anonymous" loading="{"eager" if eager else "lazy"}" decoding="async">'
 def clause(a):
  before,after=a['phrase']
  return f'<a href="#{a["slug"]}" class="app" style="{app_colors(a)}"><span>{before}</span>{icon(a,eager=True)}<span>{after}</span></a>'
 def panel(a,eager):
  page=f'apps/{a["slug"]}.html'
  pictures=''.join(picture(a,url,eager) for url in shots(a)[:2])
  # The zero-height mark is the link target: a sticky panel itself has no fixed place to scroll to.
  return f'''<span class="mark" id="{a['slug']}"></span><section class="panel app {a['platform']}" style="{app_colors(a)}" aria-labelledby="{a['slug']}-name"><div class="tx">{icon(a,eager=eager)}<h2 id="{a['slug']}-name"><a href="{page}">{e(a['name'])}</a></h2><p class="t">{e(a['tagline'])}</p><p class="d">{e(a['description'])}</p><p class="m"><span>{platform(a)}</span>{store(a)}</p>{tool(a,'st')}</div><a class="pics" href="{page}" aria-hidden="true" tabindex="-1">{pictures}</a></section>'''
 def support_paths(a):
  links=a.get('support_links')
  if links is not None:return list(zip(('Support','Privacy policy'),links.values()))
  return [(label,f"{a['slug']}/{name}.html") for label,name in (('Support','contact'),('Privacy policy','privacy'),('Terms','terms'))]
 by_slug={a['slug']:a for a in apps}
 bananas=[by_slug[slug] for slug in BANANA_ORDER if slug in by_slug]
 bananas+=[a for a in apps if a['slug'].startswith('banana') and a not in bananas]
 ordered=bananas+[a for a in apps if a not in bananas]
 def shortcut(a):return f'<a href="#{a["slug"]}" aria-label="{e(a["name"])}">{icon(a,eager=True)}<span class="tip" aria-hidden="true">{e(a["name"])}</span></a>'
 dock=''.join(map(shortcut,bananas))+'<span class="sep" aria-hidden="true"></span>'+''.join(shortcut(a) for a in ordered if a not in bananas)
 docs=''.join(f'<div><b>{e(a["name"])}</b>'+''.join(f'<a href="{e(path)}" aria-label="{e(a["name"])}: {label}">{label}</a>' for label,path in support_paths(a))+'</div>' for a in ordered if support_paths(a))
 home_assets='<link rel="stylesheet" href="home.css"><script src="home.js" defer></script><script src="glass.js" defer></script>'
 body=f'''<main id="main"><div class="hero"><h1>{' '.join(map(clause,ordered))}</h1></div><div id="apps">{''.join(panel(a,i==0) for i,a in enumerate(ordered))}</div></main>'''
 footer=f'''<footer class="home-footer"><p class="closing">Small, focused tools, made with care.</p><div class="docs" id="support" tabindex="-1"><h2>Support and privacy by app</h2>{docs}</div><p class="legal"><span>© 2026 Design Culture Software</span>{elsewhere}</p></footer><nav class="dock" aria-label="App shortcuts"><div class="glass"></div>{dock}</nav>'''
 (PUBLIC_DIR/'apps').mkdir(parents=True,exist_ok=True)
 (PUBLIC_DIR/'index.html').write_text(shell('Thoughtful apps for everyday life','Discover independent apps for Mac, iPhone, and iPad from Design Culture Software.',body,extra_head=home_assets,footer=footer))
 def enlarge(a,url,d,n,eager=False):
  return f'<button class="screenshot" aria-label="Enlarge {a["name"]} screenshot {n}"><img src="{e(asset(sized(url,SIZES[d]),"../"))}" alt="{a["name"]} screenshot {n}"{dimensions(a,url,d)} crossorigin="anonymous" {"fetchpriority=high" if eager else "loading=lazy"} decoding="async"></button>'
 for a in ordered:
  first=primary_device(a)
  # The opening shows the first screenshots; the gallery carries on from there.
  lead=1 if first=='mac' else 2
  opening=''.join(enlarge(a,url,first,n,True) for n,url in enumerate(shots(a)[:lead],1))
  galleries={}
  for d in dict.fromkeys([first,*DEVICE_NAMES]):
   skip=lead if d==first else 0
   images=''.join(enlarge(a,url,d,n) for n,url in enumerate(shots(a,d)[skip:],skip+1))
   if images:galleries[d]=images
  def strip(d,images):
   heading=f'<h2 class="wrap">{DEVICE_NAMES[d]}</h2>' if len(galleries)>1 else ''
   arrows=''.join(f'<button class="arrow {side}" data-step="{step}" aria-label="{label}"><span class="glass"></span><span>{sign}</span></button>' for side,step,label,sign in (('back-arrow',-1,'Previous screenshot','←'),('on-arrow',1,'Next screenshot','→')))
   return f'<div class="device">{heading}<div class="strip"><div class="screenshots {"mac" if d=="mac" else "mobile"}" data-gallery="{d}">{images}</div>{arrows}</div></div>'
  gallery=f'''<section class="gallery" aria-label="A closer look.">{''.join(strip(d,images) for d,images in galleries.items())}</section>''' if galleries else ''
  features=''.join(f'<li>{e(f)}</li>' for f in a['features'])
  store_button=f'<a class="button" href="{e(a["url"])}" target="_blank" rel="noopener noreferrer">Download on {"Mac " if app_platforms(a)==["mac"] else ""}App Store ↗</a>' if a.get('url') else f'<a class="button" href="{e(a["download"])}" target="_blank" rel="noopener noreferrer">Download for Mac ↗</a>' if a.get('download') else '<span class="button unavailable">Coming soon</span>'
  extra=f'<p class="install">Or install with Homebrew<code>{e(a["install"])}</code></p>' if a.get('install') else ''
  if a.get('source'):extra+=f'<p><a class="text-link" href="{e(a["source"])}" target="_blank" rel="noopener noreferrer">Free and open source on GitHub ↗</a></p>'
  support_links=''.join(f'<a href="../{e(path)}">{label}</a>' for label,path in support_paths(a))
  support_nav=f'''<nav class="wrap support-links" aria-label="{a['name']} support">{support_links}</nav>''' if support_links else ''
  accuracy=accuracy_section() if a.get('accuracy') else ''
  body=f'''<main id="main" class="detail"><section class="opening wrap {a['platform']}"><a class="back" href="../index.html#{a['slug']}">← All apps</a><div class="intro">{icon(a,'../',eager=True)}<h1>{a['name']}</h1><p class="t">{a['tagline']}</p><p class="d">{a['description']}</p><p class="m">{store_button}</p>{tool(a,'button outline','../')}{extra}</div><div class="lead" data-lead="{first}">{opening}</div></section>{gallery}{accuracy}<ul class="wrap features">{features}</ul>{support_nav}</main><dialog class="lightbox" aria-label="Screenshot viewer"><button class="close" aria-label="Close screenshot">×</button><button class="previous" aria-label="Previous screenshot">←</button><img alt=""><button class="next" aria-label="Next screenshot">→</button><p class="image-count" aria-live="polite"></p></dialog>'''
  (PUBLIC_DIR/'apps'/f'{a["slug"]}.html').write_text(shell(a['name'],a['description'],body,'../','<script src="../showroom.js" defer></script><script src="../glass.js" defer></script>'+('<link rel="stylesheet" href="../dozoo/accuracy.css"><script src="../dozoo/accuracy.js" defer></script>' if accuracy else ''),a))
if __name__=='__main__':
 build()
 import runpy
 runpy.run_path(str(ROOT/'scripts/build-feedback.py'),run_name='__main__')
 runpy.run_path(str(ROOT/'scripts/localize-showroom.py'),run_name='__main__')
 version_public_assets()
