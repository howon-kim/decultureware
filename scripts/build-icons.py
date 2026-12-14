#!/usr/bin/env python3
"""Make public/favicon.ico and public/apple-touch-icon.png. Needs fonttools, brotli and Pillow; not part of the deploy."""
import io

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

from site_common import PUBLIC_DIR

YELLOW, INK = '#ffe100', '#111111'


def wordmark_font():
    font = instancer.instantiateVariableFont(TTFont(PUBLIC_DIR / 'assets/fonts/DCW-Suite-v1.woff2'), {'wght': 900})
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    return data.getvalue()


def draw(data, text, size, share, corner):
    """Centre the letters by their ink, at eight times the size, then scale down."""
    side = size * 8
    image = Image.new('RGBA', (side, side))
    pen = ImageDraw.Draw(image)
    pen.rounded_rectangle((0, 0, side - 1, side - 1), side * corner, fill=YELLOW)
    trial = ImageFont.truetype(io.BytesIO(data), 1000).getbbox(text)
    points = 1000 * side * share / max(trial[2] - trial[0], trial[3] - trial[1])
    font = ImageFont.truetype(io.BytesIO(data), round(points))
    left, top, right, bottom = font.getbbox(text)
    pen.text(((side - right - left) / 2, (side - bottom - top) / 2), text, font=font, fill=INK)
    return image.resize((size, size), Image.LANCZOS)


def main():
    data = wordmark_font()
    # Tabs are too small for the whole wordmark, so they get its first letter and the dot.
    small = [draw(data, 'd.', size, .72, .22) for size in (16, 32, 48)]
    small[-1].save(PUBLIC_DIR / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=small[:-1])
    # iPhones round the corners themselves.
    draw(data, 'dcw.', 180, .74, 0).convert('RGB').save(PUBLIC_DIR / 'apple-touch-icon.png')


if __name__ == '__main__':
    main()
