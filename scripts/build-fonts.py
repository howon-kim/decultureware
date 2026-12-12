#!/usr/bin/env python3
"""Make the web font in public/assets/fonts. Needs fonttools and brotli; not part of the deploy.

Usage: python3 scripts/build-fonts.py SUITE-Variable.woff2
Source: https://github.com/sun-typeface/SUITE version 2 (SIL OFL 1.1).
"""
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

from site_common import CONTENT_DIR, PUBLIC_DIR

OUTPUT = PUBLIC_DIR / 'assets/fonts/DCW-Suite-v1.woff2'


def characters():
    """Latin, common symbols, the 2,350 KS X 1001 syllables and anything the site already uses."""
    chars = {chr(c) for c in range(0x20, 0x17f)} | set('–—‘’“”•…·←↑→↓↗×€₩™ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ')
    for high in range(0xb0, 0xc9):
        chars |= set(bytes(b for low in range(0xa1, 0xff) for b in (high, low)).decode('euc-kr'))
    for path in [*CONTENT_DIR.rglob('*.json'), *PUBLIC_DIR.rglob('*.html')]:
        chars |= set(path.read_text(encoding='utf-8'))
    return ''.join(c for c in chars if c >= ' ')


def main():
    font = TTFont(sys.argv[1])
    worker = subset.Subsetter(subset.Options(flavor='woff2', layout_features=['*']))
    worker.populate(text=characters())
    worker.subset(font)
    # A modified copy carries its own name, as the licence asks.
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16, 25):
            record.string = 'DCWSuite' if record.nameID in (3, 6, 25) else 'DCW Suite'
    font.flavor = 'woff2'
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(OUTPUT)
    print(OUTPUT.name, OUTPUT.stat().st_size)


if __name__ == '__main__':
    main()
