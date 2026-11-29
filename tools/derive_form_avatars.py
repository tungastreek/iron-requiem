#!/usr/bin/env python3
"""Derive placeholder SD map-avatar sheets for alternate forms from existing art.

These stand in until generated sheets arrive (docs/ASSET_REQUESTS_V4.md M-01, prompts in
assets/prompts/v4.md). Every output keeps the 8-cell 256 px strip format of
assets/map-units/<id>.png plus its JSON, so a generated sheet can replace it 1:1.

  alteonz     Alteon sheet, wings re-lit as cyan light-feathers, lavender-gold body, gold halo
  alteonz_s   Alteon S (Gigas) sheet, red armour shifted to violet/gold, light-feather wings, halo
  sylph_robot Sylph robot battle poses, keyed, super-deformed and outlined in the SD style

Usage: python3 tools/derive_form_avatars.py   (writes into assets/map-units/)
"""
import colorsys
import json
import math
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNITS = os.path.join(ROOT, 'assets', 'map-units')
CELL = 256
OUTLINE = (14, 18, 30, 255)


def load_sheet(name):
    return Image.open(os.path.join(UNITS, name + '.png')).convert('RGBA')


def cells(sheet):
    return [sheet.crop((i * CELL, 0, (i + 1) * CELL, CELL)) for i in range(8)]


def save(name, frames, meta_from):
    sheet = Image.new('RGBA', (CELL * 8, CELL), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * CELL, 0))
    sheet.save(os.path.join(UNITS, name + '.png'), optimize=True)
    with open(os.path.join(UNITS, meta_from + '.json')) as fh:
        meta = json.load(fh)
    meta['derived'] = True
    with open(os.path.join(UNITS, name + '.json'), 'w') as fh:
        json.dump(meta, fh, indent=2)
        fh.write('\n')


def hsv_map(img, fn):
    """Apply fn(h,s,v,a) -> (r,g,b,a) | None per pixel (None keeps the pixel)."""
    px = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            out = fn(h * 360, s, v, a)
            if out:
                px[x, y] = out
    return img


def rgb(h, s, v, a):
    r, g, b = colorsys.hsv_to_rgb((h % 360) / 360, max(0, min(1, s)), max(0, min(1, v)))
    return (round(r * 255), round(g * 255), round(b * 255), a)


def glow(mask, color, radius, strength):
    layer = Image.new('RGBA', mask.size, color)
    alpha = mask.filter(ImageFilter.GaussianBlur(radius)).point(lambda v: min(255, int(v * strength)))
    layer.putalpha(alpha)
    return layer


def body_box(frame):
    bbox = frame.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    return bbox or (0, 0, CELL, CELL)


def halo(frame, cx, cy, rx, ry, phase=0.0):
    ring = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ring)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), outline=(255, 214, 110, 255), width=4)
    d.ellipse((cx - rx + 4, cy - ry + 3, cx + rx - 4, cy + ry - 3), outline=(120, 70, 20, 200), width=1)
    for i in range(6):
        ang = phase + i * math.pi / 3
        x, y = cx + math.cos(ang) * (rx + 5), cy + math.sin(ang) * (ry + 4)
        d.line((x, y, cx + math.cos(ang) * (rx + 12), cy + math.sin(ang) * (ry + 9)), fill=(255, 226, 150, 230), width=2)
    return ring


def motes(size, seed, count, colors):
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(count):
        k = (seed * 7919 + i * 104729) % 9973 / 9973
        x = 30 + (i * 53 + seed * 31) % (size - 60)
        y = 40 + int((1 - k) * (size - 110))
        r = 2 + (i % 3)
        d.ellipse((x - r, y - r, x + r, y + r), fill=colors[i % len(colors)])
    return layer.filter(ImageFilter.GaussianBlur(.8))


def alteon_zero():
    frames = []
    for i, f in enumerate(cells(load_sheet('alteon'))):
        f = f.copy()
        wing = Image.new('L', f.size, 0)
        wp = wing.load()
        px = f.load()
        for y in range(CELL):
            for x in range(CELL):
                r, g, b, a = px[x, y]
                if a < 8:
                    continue
                h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                h *= 360
                if 140 <= h <= 205 and s > .28:
                    wp[x, y] = a
                    px[x, y] = rgb(188, min(1, s * .6 + .45), min(1, v * .55 + .45), a)
                elif s < .22 and v > .55:
                    px[x, y] = rgb(262, .12 + s * .4, v * .97, a)
                elif 205 < h <= 260 and s > .3:
                    px[x, y] = rgb(190, .7, min(1, v * 1.1 + .15), a)
        bx0, by0, bx1, by1 = body_box(f)
        out = Image.new('RGBA', f.size, (0, 0, 0, 0))
        behind = glow(wing, (80, 230, 255, 255), 5, .95)
        behind.putalpha(ImageChops.subtract(behind.getchannel('A'), f.getchannel('A')))
        out.alpha_composite(behind)
        head_x = bx0 + (bx1 - bx0) * .52
        out.alpha_composite(halo(f, int(head_x), int(by0 + 16), 20, 9, phase=i * .35))
        out.alpha_composite(f)
        out.alpha_composite(motes(CELL, i, 7, [(140, 250, 255, 220), (255, 222, 140, 220)]))
        frames.append(out)
    save('alteonz', frames, 'alteon')


def feather_wing(size, anchor, flip, flap, scale=1.0):
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    ax, ay = anchor
    blades = 7
    for j in range(blades):
        ang = math.radians(198 - j * 17 + flap) if not flip else math.radians(-18 + j * 17 - flap)
        length = (54 + 26 * math.sin(j / (blades - 1) * math.pi)) * scale
        width = 9 * scale
        tip = (ax + math.cos(ang) * length, ay - math.sin(ang) * length)
        nx, ny = -math.sin(ang) * width, -math.cos(ang) * width
        base1 = (ax + nx * .5, ay + ny * .5)
        base2 = (ax - nx * .5, ay - ny * .5)
        mid = (ax + math.cos(ang) * length * .6, ay - math.sin(ang) * length * .6)
        poly = [base1, (mid[0] + nx, mid[1] + ny), tip, (mid[0] - nx * .4, mid[1] - ny * .4), base2]
        d.polygon(poly, fill=(88, 228, 255, 235), outline=OUTLINE)
        d.line([(ax, ay), tip], fill=(210, 255, 255, 220), width=2)
    return layer


def alteon_zero_s():
    frames = []
    for i, f in enumerate(cells(load_sheet('alteon_s'))):
        f = f.copy()

        def shift(h, s, v, a):
            if (h <= 18 or h >= 340) and s > .38:
                return rgb(250, .52, v * .82 + .06, a)
            if 25 <= h <= 55 and s > .4:
                return rgb(44, .8, min(1, v * 1.08), a)
            if s < .2 and v > .6:
                return rgb(258, .1, v * .96, a)
            return None
        hsv_map(f, shift)
        bx0, by0, bx1, by1 = body_box(f)
        cx = bx0 + (bx1 - bx0) * .5
        anchor = (cx - (bx1 - bx0) * .08, by0 + (by1 - by0) * .3)
        flap = math.sin(i * math.pi / 2) * 4 if i < 4 else 8
        wings = Image.new('RGBA', f.size, (0, 0, 0, 0))
        back = feather_wing(CELL, (anchor[0] + 30, anchor[1] - 6), True, flap, 1.15)
        front = feather_wing(CELL, anchor, False, flap, 1.45)
        wing_mask = ImageChops.lighter(back.getchannel('A'), front.getchannel('A'))
        wings.alpha_composite(glow(wing_mask, (95, 240, 255, 255), 6, 1.1))
        wings.alpha_composite(back)
        wings.alpha_composite(front)
        out = Image.new('RGBA', f.size, (0, 0, 0, 0))
        out.alpha_composite(wings)
        out.alpha_composite(halo(f, int(cx), int(by0 + 10), 24, 10, phase=i * .35))
        out.alpha_composite(f)
        out.alpha_composite(motes(CELL, i + 3, 6, [(140, 250, 255, 220), (255, 222, 140, 220)]))
        frames.append(out)
    save('alteonz_s', frames, 'alteon_s')


def key_background(img, tol=26):
    img = img.convert('RGBA')
    px = img.load()
    bg = px[2, 2][:3]
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            dist = abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2])
            if dist < tol:
                px[x, y] = (r, g, b, 0)
            elif dist < tol * 2:
                px[x, y] = (r, g, b, int(255 * (dist - tol) / tol))
    return img


def super_deform(pose, out_h=212):
    """Crop a battle pose and remap it to SD proportions: big head/torso, short legs."""
    box = pose.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
    fig = pose.crop(box)
    w, h = fig.size
    # Three bands: head and shoulders get bigger, the torso stays, legs shrink (SD 2.5 heads).
    bands = [(0, .3, .42, 1.42), (.3, .55, .3, 1.16), (.55, 1, .28, 1.0)]
    base = out_h / h
    parts = []
    for y0, y1, share, widen in bands:
        piece = fig.crop((0, int(h * y0), w, int(h * y1)))
        parts.append(piece.resize((max(1, int(w * base * widen * 1.12)), max(1, int(out_h * share))), Image.LANCZOS))
    width = max(p.width for p in parts)
    sd = Image.new('RGBA', (width, sum(p.height for p in parts)), (0, 0, 0, 0))
    y = 0
    for p in parts:
        sd.alpha_composite(p, ((width - p.width) // 2, max(0, y - 2)))
        y += p.height
    # Thicken thin limbs: a dilated copy underneath fills gaps between narrow parts.
    fat = sd.filter(ImageFilter.MaxFilter(5))
    fat.alpha_composite(sd)
    sd = fat
    # Flat cel look: posterise value into three bands, lift saturation, thick dark outline.
    def cel(h, s, v, a):
        band = .42 if v < .38 else .7 if v < .68 else .95
        return rgb(h, min(1, s * 1.35 + .05), band, a)
    hsv_map(sd, cel)
    alpha = sd.getchannel('A').point(lambda v: 255 if v > 90 else 0)
    ring = alpha.filter(ImageFilter.MaxFilter(7))
    outlined = Image.new('RGBA', sd.size, (0, 0, 0, 0))
    edge = Image.new('RGBA', sd.size, OUTLINE)
    edge.putalpha(ring)
    outlined.alpha_composite(edge)
    sd.putalpha(alpha)
    outlined.alpha_composite(sd)
    return outlined


SYLPH = dict(green=(186, 221, 143), green_dk=(122, 170, 96), green_lt=(222, 244, 190),
             white=(236, 230, 224), white_dk=(178, 174, 176), white_lt=(255, 252, 246),
             teal=(52, 201, 205), teal_lt=(170, 255, 250), pink=(238, 134, 178), metal=(84, 96, 108),
             ink=(3, 17, 18))


def part(size, draw_fn, base, shade, light):
    """One cel-shaded part: base fill, lower-right shadow crescent, upper-left rim light."""
    mask = Image.new('L', size, 0)
    draw_fn(ImageDraw.Draw(mask))
    layer = Image.new('RGBA', size, base + (255,))
    layer.putalpha(mask)
    def offset(m, dx, dy):
        return ImageChops.offset(m, dx, dy)
    shadow = ImageChops.subtract(mask, offset(mask, -6, -7))
    rim = ImageChops.subtract(mask, offset(mask, 3, 3))
    for tone, m in ((shade, shadow), (light, rim)):
        t = Image.new('RGBA', size, tone + (255,))
        t.putalpha(m)
        layer.alpha_composite(t)
    edge = mask.filter(ImageFilter.MaxFilter(9))
    out = Image.new('RGBA', size, SYLPH['ink'] + (255,))
    out.putalpha(edge)
    out.alpha_composite(layer)
    return out


def sylph_robot_frame(i):
    """Vector SD drawing of Sylph's robot mode: manta wings fold into shoulder shields,
    tail fins become a dorsal crest, wingtip guns become a hand rifle."""
    S = 512  # draw at 2x and downsample for clean edges
    c = SYLPH
    pose = ['idle'] * 4 + ['move'] * 2 + ['attack', 'hurt']
    kind = pose[i]
    bob = [0, -3, -5, -2, -4, -2, 0, 6][i] * 2
    step = {4: 10, 5: -10}.get(i, 0)
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    def put(layer):
        img.alpha_composite(layer)
    def poly(pts):
        return lambda d: d.polygon([(x, y + bob) for x, y in pts], fill=255)
    def ell(box):
        x0, y0, x1, y1 = box
        return lambda d: d.ellipse((x0, y0 + bob, x1, y1 + bob), fill=255)
    def rrect(box, r):
        x0, y0, x1, y1 = box
        return lambda d: d.rounded_rectangle((x0, y0 + bob, x1, y1 + bob), r, fill=255)
    sway = [0, 4, 8, 4, 6, 2, -4, 14][i]
    G, W_ = (c['green'], c['green_dk'], c['green_lt']), (c['white'], c['white_dk'], c['white_lt'])
    # dorsal crest (former tail fins), behind everything
    put(part((S, S), poly([(214, 240), (150 - sway, 168), (78 - sway, 104), (136 - sway, 118), (246, 212)]), *G))
    put(part((S, S), poly([(236, 230), (196 - sway, 140), (150 - sway, 58), (204 - sway, 96), (266, 204)]), *G))
    # engine nacelles from the jet form, glowing teal intakes
    put(part((S, S), rrect((150, 232, 214, 270), 18), c['metal'], (52, 60, 70), (140, 152, 162)))
    nac = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(nac).ellipse((140, 236 + bob, 166, 266 + bob), fill=c['teal'])
    put(nac)
    # back leg and back shoulder shield
    put(part((S, S), rrect((206 - step, 368, 254 - step, 452), 14), *W_))
    put(part((S, S), poly([(186 - step, 446), (262 - step, 446), (266 - step, 476), (182 - step, 476)]), *G))
    put(part((S, S), rrect((176, 252, 226, 320), 18), *G))
    # torso
    put(part((S, S), poly([(200, 252), (320, 252), (308, 318), (284, 340), (300, 372), (220, 372), (236, 340), (212, 318)]), *W_))
    panel = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(panel)
    d.line((212, 318 + bob, 308, 318 + bob), fill=c['white_dk'], width=4)
    d.line((236, 340 + bob, 284, 340 + bob), fill=c['white_dk'], width=4)
    d.polygon([(226, 262 + bob), (294, 262 + bob), (286, 284 + bob), (234, 284 + bob)], fill=c['green'])
    put(panel)
    core = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(core)
    d.ellipse((244, 290 + bob, 276, 322 + bob), fill=c['ink'])
    d.ellipse((248, 294 + bob, 272, 318 + bob), fill=c['teal'] if kind != 'hurt' else (40, 120, 124))
    d.ellipse((252, 297 + bob, 260, 305 + bob), fill=c['teal_lt'])
    d.polygon([(214, 344 + bob), (306, 344 + bob), (302, 356 + bob), (218, 356 + bob)], fill=c['pink'])
    put(core)
    # front leg (stride on move frames)
    put(part((S, S), rrect((262 + step, 362, 312 + step, 450), 14), *W_))
    put(part((S, S), poly([(250 + step, 444), (334 + step, 444), (340 + step, 476), (246 + step, 476)]), *G))
    # head: big helmet with a teal visor band and swept fins
    put(part((S, S), poly([(210, 160), (120, 112), (150, 104), (232, 140)]), *G))
    put(part((S, S), poly([(220, 118), (300, 104), (330, 150), (328, 214), (300, 248), (226, 248), (196, 214), (194, 150)]), *W_))
    put(part((S, S), poly([(196, 196), (226, 196), (234, 250), (204, 238)]), *G))
    put(part((S, S), poly([(234, 106), (282, 96), (300, 112), (246, 124)]), *G))
    visor = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(visor)
    glow_on = kind != 'hurt' and i % 2 == 0
    d.rounded_rectangle((226, 160 + bob, 322, 200 + bob), 16, fill=c['ink'])
    d.rounded_rectangle((232, 166 + bob, 316, 194 + bob), 12, fill=c['teal'] if kind != 'hurt' else (34, 98, 102))
    d.rounded_rectangle((246, 171 + bob, 306, 179 + bob), 4, fill=c['teal_lt'] if glow_on else (120, 236, 232))
    d.polygon([(268, 214 + bob), (300, 214 + bob), (290, 232 + bob)], fill=c['pink'])
    put(visor)
    # front arm and rifle
    reach = 34 if kind == 'attack' else 0
    put(part((S, S), rrect((282 + reach // 2, 296, 330 + reach // 2, 352), 14), *W_))
    put(part((S, S), rrect((300 + reach, 316, 408 + reach, 340), 6), c['metal'], (52, 60, 70), (140, 152, 162)))
    tip = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(tip)
    d.rectangle((396 + reach, 320 + bob, 414 + reach, 336 + bob), fill=c['teal'])
    put(tip)
    # front shoulder shield (former manta wing)
    put(part((S, S), poly([(270, 236), (358, 226), (372, 272), (300, 300), (262, 282)]), *G))
    if kind == 'attack':
        flash = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(flash)
        cx, cy = 430 + reach, 328 + bob
        for k in range(8):
            ang = k * math.pi / 4
            d.line((cx, cy, cx + math.cos(ang) * 30, cy + math.sin(ang) * 18), fill=(190, 255, 252, 255), width=6)
        d.ellipse((cx - 12, cy - 12, cx + 12, cy + 12), fill=(240, 255, 255, 255))
        put(flash)
    if kind == 'hurt':
        sparks = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        d = ImageDraw.Draw(sparks)
        for k, (x, y) in enumerate([(330, 150), (350, 176), (196, 210)]):
            d.line((x - 10, y + bob, x + 10, y + bob), fill=(255, 220, 120, 255), width=5)
            d.line((x, y - 10 + bob, x, y + 10 + bob), fill=(255, 220, 120, 255), width=5)
        put(sparks)
    tilt = {4: -4, 5: -2, 6: -3, 7: 8}.get(i, 0)
    if tilt:
        img = img.rotate(tilt, resample=Image.BICUBIC, center=(256, 470))
    return img.resize((CELL, CELL), Image.LANCZOS)


def sylph_robot():
    save('sylph_robot', [sylph_robot_frame(i) for i in range(8)], 'sylph')


if __name__ == '__main__':
    which = set(sys.argv[1:]) or {'alteonz', 'alteonz_s', 'sylph_robot'}
    if 'alteonz' in which:
        alteon_zero()
    if 'alteonz_s' in which:
        alteon_zero_s()
    if 'sylph_robot' in which:
        sylph_robot()
    print('wrote', ', '.join(sorted(which)))
