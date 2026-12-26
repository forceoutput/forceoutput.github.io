"""Draws every image of the 2026 page into static/2026, except the photo (chairs*.jpg).

Nothing is traced, downloaded or set in a font file: the letters come from GLYPHS below, the
rest is computed. Run it from the repository root:

    uv run --no-project --with pillow --with numpy --with scipy python tools/art-2026/draw.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw
from scipy import ndimage

OUT = Path("static/2026")
RNG = np.random.default_rng(108)

NIGHT = (13, 24, 35)
STEEL = (38, 58, 75)
ICE = (127, 216, 255)
DEEP_ICE = (38, 84, 112)
ORANGE = (255, 102, 0)
NUB = (255, 150, 60)
RINGS = [(200, 84, 8), (142, 66, 16), (86, 48, 26)]
PANEL = (221, 227, 232)  # keep in step with the page's style sheet
WHITE = (255, 255, 255)
# Keep in step with RAINBOW in src/lib/server/page2026/page.ts
RAINBOW = ("#ff3200", "#ff9600", "#ffe100", "#6cd500", "#00c1ff", "#4d8dff", "#b478ff")

# 5x7 dot letters, one string of five dots per row
GLYPHS = {
    "A": "01110 10001 10001 11111 10001 10001 10001",
    "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01111 10000 10000 10000 10000 10000 01111",
    "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111",
    "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01111 10000 10000 10011 10001 10001 01111",
    "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "11111 00100 00100 00100 00100 00100 11111",
    "J": "00111 00001 00001 00001 00001 10001 01110",
    "K": "10001 10010 10100 11000 10100 10010 10001",
    "L": "10000 10000 10000 10000 10000 10000 11111",
    "M": "10001 11011 10101 10101 10001 10001 10001",
    "N": "10001 11001 11001 10101 10011 10011 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110",
    "P": "11110 10001 10001 11110 10000 10000 10000",
    "Q": "01110 10001 10001 10001 10101 10010 01101",
    "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110",
    "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110",
    "V": "10001 10001 10001 10001 10001 01010 00100",
    "W": "10001 10001 10001 10101 10101 11011 10001",
    "X": "10001 10001 01010 00100 01010 10001 10001",
    "Y": "10001 10001 01010 00100 00100 00100 00100",
    "Z": "11111 00001 00010 00100 01000 10000 11111",
    "0": "01110 10001 10011 10101 11001 10001 01110",
    "1": "00100 01100 00100 00100 00100 00100 01110",
    "2": "11110 00001 00001 01110 10000 10000 11111",
    "3": "11110 00001 00001 01110 00001 00001 11110",
    "4": "10001 10001 10001 11111 00001 00001 00001",
    "5": "11111 10000 10000 11110 00001 00001 11110",
    "6": "01110 10000 10000 11110 10001 10001 01110",
    "7": "11111 00001 00010 00010 00100 00100 00100",
    "8": "01110 10001 10001 01110 10001 10001 01110",
    "9": "01110 10001 10001 01111 00001 00001 01110",
    ".": "00000 00000 00000 00000 00000 00000 00100",
    ",": "00000 00000 00000 00000 00000 00100 01000",
    "-": "00000 00000 00000 01110 00000 00000 00000",
    "/": "00001 00001 00010 00100 01000 10000 10000",
    ":": "00000 00100 00000 00000 00000 00100 00000",
    "!": "00100 00100 00100 00100 00100 00000 00100",
    "+": "00000 00100 00100 11111 00100 00100 00000",
    " ": "00000 00000 00000 00000 00000 00000 00000",
}


def text(draw, xy, words, color, scale=1, gap=0):
    """`gap` leaves a dark line between dots, like a dot matrix"""
    x, y = xy
    for char in words:
        for row, dots in enumerate(GLYPHS[char].split()):
            for col, dot in enumerate(dots):
                if dot == "1":
                    left, top = x + col * scale, y + row * scale
                    size = scale - 1 - gap
                    draw.rectangle((left, top, left + size, top + size), fill=color)
        x += 6 * scale


def text_width(words, scale=1):
    return len(words) * 6 * scale - scale


def noise(height, width, sizes, wrap=True):
    """Smooth random blotches from 0 to 1. Tiles when `wrap` is set."""
    total = np.zeros((height, width))
    for size, weight in sizes:
        layer = ndimage.gaussian_filter(
            RNG.standard_normal((height, width)), size, mode="wrap" if wrap else "reflect"
        )
        total += weight * layer / layer.std()
    low, high = np.percentile(total, [0.5, 99.5])
    return np.clip((total - low) / (high - low), 0, 1)


def scratches(height, width, count, length, wrap=False):
    mask = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(mask)
    for _ in range(count):
        x, y = RNG.uniform(0, width), RNG.uniform(0, height)
        angle = RNG.normal(-0.5, 0.35)
        reach = RNG.uniform(0.2, 1) * length
        dx, dy = np.cos(angle) * reach, np.sin(angle) * reach
        shifts = [(i * width, j * height) for i in (-1, 0, 1) for j in (-1, 0, 1)] if wrap else [(0, 0)]
        for sx, sy in shifts:
            draw.line((x + sx, y + sy, x + dx + sx, y + dy + sy), fill=int(RNG.uniform(90, 255)))
    return np.asarray(mask) / 255


def mix(base, color, amount):
    amount = np.asarray(amount)[..., None] if np.ndim(amount) else amount
    return base * (1 - amount) + np.array(color, float) * amount


def image(array):
    return Image.fromarray(np.clip(array, 0, 255).astype(np.uint8))


def save(picture, name, colors=64, dither=True):
    mode = Image.Dither.FLOYDSTEINBERG if dither else Image.Dither.NONE
    limited = picture.convert("RGB").quantize(colors, method=Image.Quantize.MEDIANCUT, dither=mode)
    # Image.quantize only dithers against a given palette
    if dither:
        limited = picture.convert("RGB").quantize(palette=limited, dither=mode)
    limited.save(OUT / name, optimize=True)


def save_animation(frames, name, duration, colors=16, keep=()):
    """`keep` lists small accents that would be lost when the colours are reduced"""
    sheet = Image.new("RGB", (frames[0].width, frames[0].height * len(frames)))
    for index, frame in enumerate(frames):
        sheet.paste(frame, (0, index * frame.height))
    common = sheet.quantize(colors, method=Image.Quantize.MEDIANCUT).getpalette()[: colors * 3]
    palette = Image.new("P", (1, 1))
    palette.putpalette(common + [channel for color in keep for channel in color])
    limited = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
    limited[0].save(
        OUT / name, save_all=True, append_images=limited[1:], duration=duration, loop=0, optimize=True
    )


def background():
    """Weathered concrete that tiles"""
    size = 256
    base = np.full((size, size, 3), (150, 160, 167), float)
    blotches = noise(size, size, [(30, 1), (9, 0.6), (3, 0.35)])
    base += (blotches[..., None] - 0.5) * 34
    base = mix(base, (120, 104, 90), np.clip(noise(size, size, [(22, 1), (2, 0.4)]) - 0.68, 0, 1) * 1.3)
    base = mix(base, (196, 204, 209), scratches(size, size, 26, 90, wrap=True) * 0.55)
    base = mix(base, (96, 105, 112), scratches(size, size, 14, 60, wrap=True) * 0.5)
    specks = RNG.random((size, size))
    base = mix(base, (88, 96, 102), (specks > 0.988) * 0.8)
    base = mix(base, (205, 212, 216), (specks < 0.008) * 0.8)
    save(image(base), "bg.gif", 16)


def chrome_digits(width, height, scale=4):
    """The mask and the metal of a big 108, drawn large and then reduced"""
    w, h = width * scale, height * scale
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    s = h / 100
    stroke = 25 * s

    def block(x, y, wide, high, radius, fill):
        box = (x * s, y * s, (x + wide) * s, (y + high) * s)
        draw.rounded_rectangle(box, radius * s, fill=fill)

    # 1: a stem with a cut flag
    draw.polygon([(18 * s, 0), (43 * s, 0), (43 * s, h), (18 * s, h), (18 * s, 27 * s), (0, 27 * s), (0, 18 * s)], fill=255)
    # 0
    block(52, 0, 78, 100, 24, 255)
    block(52 + 25, 22, 28, 56, 9, 0)
    # 8
    block(139, 0, 78, 100, 24, 255)
    block(139 + 25, 18, 28, 22, 7, 0)
    block(139 + 25, 58, 28, 24, 7, 0)
    # the slits that every futuristic logo had
    draw.rectangle((139 * s, 48 * s, (139 + 17) * s, 51 * s), fill=0)
    draw.rectangle(((52 + 61) * s, 48 * s, (52 + 78) * s, 51 * s), fill=0)

    shape = np.asarray(mask) > 127
    depth = ndimage.distance_transform_edt(shape)
    bevel = np.clip(depth / (stroke * 0.26), 0, 1)
    slope_y, slope_x = np.gradient(ndimage.gaussian_filter(bevel, 2 * s / 2))
    light = -(slope_x * 0.6 + slope_y)
    light /= np.abs(light).max()

    y = np.linspace(0, 1, h)[:, None] + 0.02 * np.sin(np.linspace(0, 9, w))[None, :]
    stops = [0, 0.18, 0.44, 0.5, 0.53, 0.72, 1]
    sky = [(250, 253, 255), (176, 200, 216), (236, 246, 252), (255, 255, 255), (38, 56, 72), (112, 142, 163), (226, 238, 246)]
    metal = np.stack([np.interp(y, stops, [c[i] for c in sky]) for i in range(3)], axis=-1)
    metal += light[..., None] * 150 * (bevel < 1)[..., None]
    rim = (depth > 0) & (depth < 1.1 * s)
    metal[rim] = (20, 32, 43)

    alpha = Image.fromarray((shape * 255).astype(np.uint8)).resize((width, height), Image.LANCZOS)
    small = image(metal).resize((width, height), Image.LANCZOS)
    return np.asarray(alpha) / 255, np.asarray(small, float)


def plate(width, height):
    """Dirty dark metal with a 1px grid"""
    shade = np.linspace(0, 1, height)[:, None] * np.ones((1, width))
    base = mix(np.full((height, width, 3), STEEL, float), NIGHT, shade * 0.9)
    base += (noise(height, width, [(26, 1), (7, 0.6), (2, 0.4)], False)[..., None] - 0.5) * 26
    grid = np.zeros((height, width))
    grid[::12, :] = grid[:, ::12] = 0.16
    grid[::60, :] = grid[:, ::60] = 0.42
    return mix(base, DEEP_ICE, grid)


def worn(height, width, amount):
    """0 where the paint has come off, 1 where it is still there"""
    field = noise(height, width, [(11, 0.8), (3, 0.8), (0.9, 0.9)], False)
    cut = np.quantile(field, amount)
    paint = np.clip((field - cut) * 14, 0, 1)
    return paint * (1 - (scratches(height, width, int(width / 9), 120) > 0.4) * 0.9)


def header():
    width, height = 560, 180
    base = plate(width, height)

    # An orange sticker, scraped at the edges
    sticker = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(sticker)
    draw.polygon([(168, 22), (560, 22), (560, 98), (142, 98)], fill=255)
    paint = np.asarray(sticker) / 255 * worn(height, width, 0.13)
    base = mix(base, ORANGE, paint)

    # Hazard tape
    tape = np.zeros((height, width))
    rows, cols = np.mgrid[0:height, 0:width]
    band = (rows >= 158) & (rows < 172)
    tape[band] = 1
    tape *= worn(height, width, 0.2)
    stripes = ((cols + rows) // 10) % 2 == 0
    base = mix(base, (246, 190, 0), tape * stripes)
    base = mix(base, (14, 18, 22), tape * ~stripes)

    words = Image.new("L", (width, height), 0)
    draw = ImageDraw.Draw(words)
    text(draw, (264, 42), "FORCE OUTPUT", 255, 4)
    base = mix(base, WHITE, np.asarray(words) / 255 * worn(height, width, 0.06))
    words = Image.new("L", (width, height), 0)

    alpha, metal = chrome_digits(238, 110)
    left, top = 14, 28
    shadow = np.zeros((height, width))
    shadow[top + 5 : top + 5 + 110, left + 5 : left + 5 + 238] = alpha
    base = mix(base, (4, 9, 14), ndimage.gaussian_filter(shadow, 2.2) * 0.85)
    chips = worn(height, width, 0.05)[top : top + 110, left : left + 238]
    window = base[top : top + 110, left : left + 238]
    blend = (alpha * (0.35 + 0.65 * chips))[..., None]
    base[top : top + 110, left : left + 238] = window * (1 - blend) + metal * blend

    picture = image(base)
    draw = ImageDraw.Draw(picture)
    text(draw, (266, 110), "BONNO DESTRUCTION SYSTEM", ICE, 1)
    text(draw, (266, 122), "SAPPORO / IKEBUKURO / ASAHIKAWA / WORLD", (143, 168, 186), 1)
    text(draw, (266, 137), "2026.12.27 - 31", WHITE, 1)
    text(draw, (14, 9), "FO-108 / UNIT 2026", (143, 168, 186), 1)
    text(draw, (446, 9), "THIRD EDITION", (143, 168, 186), 1)
    draw.rectangle((262, 79, 262 + text_width("WRITE 108 POSTS OR YOU CANNOT GO HOME") + 5, 90), fill=NIGHT)
    text(draw, (265, 81), "WRITE 108 POSTS OR YOU CANNOT GO HOME", WHITE)
    # A barcode and registration marks
    x = 512
    while x < 546:
        bar = int(RNG.integers(1, 4))
        draw.rectangle((x, 108, x + bar - 1, 140), fill=(205, 219, 229))
        x += bar + int(RNG.integers(1, 4))
    for cx, cy in ((252, 12), (252, 150), (548, 150)):
        draw.line((cx - 4, cy, cx + 4, cy), fill=ICE)
        draw.line((cx, cy - 4, cx, cy + 4), fill=ICE)
    draw.line((0, 0, width, 0), fill=(150, 176, 194))
    save(picture, "header.gif", 128)
    return picture


def bell():
    """A temple bell in wireframe. It has 108 nubs, like the real ones are said to."""
    width, height, frames = 200, 180, 12
    meridians, nubs, nub_rows = 12, 36, 3
    # radius and height of the profile, from the crown to the rim
    profile = [(0.0, 1.0), (0.3, 0.98), (0.47, 0.9), (0.55, 0.76), (0.58, 0.5), (0.6, 0.1), (0.63, -0.3), (0.66, -0.62), (0.74, -0.78), (0.74, -0.9)]
    tilt = 0.3

    def project(x, y, z):
        y2 = y * np.cos(tilt) - z * np.sin(tilt)
        z2 = y * np.sin(tilt) + z * np.cos(tilt)
        zoom = 68 / (1 + 0.16 * z2)
        return 100 + x * zoom, 93 - y2 * zoom, z2

    def radius_at(y):
        ys = [p[1] for p in profile][::-1]
        return np.interp(y, ys, [p[0] for p in profile][::-1])

    noise_plate = plate(width, height)
    pictures = []
    for frame in range(frames):
        turn = frame / frames * 2 * np.pi / meridians
        picture = image(noise_plate).convert("RGB")
        draw = ImageDraw.Draw(picture)
        # Sound rings on the floor
        for ring in range(4):
            reach = 0.8 + (ring + frame / frames) * 0.24
            angles = np.linspace(0, 2 * np.pi, 61)
            color = RINGS[min(int((reach - 0.8) / 0.96 * len(RINGS)), len(RINGS) - 1)]
            points = [project(np.cos(a) * reach, -0.98, np.sin(a) * reach)[:2] for a in angles]
            draw.line(points, fill=color)

        lines, dots = [], []
        for m in range(meridians):
            angle = turn + m * 2 * np.pi / meridians
            for (r1, y1), (r2, y2) in zip(profile, profile[1:]):
                a = project(r1 * np.cos(angle), y1, r1 * np.sin(angle))
                b = project(r2 * np.cos(angle), y2, r2 * np.sin(angle))
                lines.append((a, b))
        for radius, y in profile[1:]:
            for step in range(36):
                a, b = (2 * np.pi * (step + i) / 36 for i in (0, 1))
                lines.append((project(radius * np.cos(a), y, radius * np.sin(a)), project(radius * np.cos(b), y, radius * np.sin(b))))
        for row in range(nub_rows):
            y = 0.68 - row * 0.13
            for n in range(nubs):
                angle = turn + 2 * np.pi * (n + 0.5) / nubs
                r = radius_at(y) + 0.02
                dots.append(project(r * np.cos(angle), y, r * np.sin(angle)))
        # The loop it hangs from
        loop = [project(0.17 * np.cos(a), 1.0 + 0.2 * np.sin(a), 0) for a in np.linspace(0, np.pi, 13)]
        lines += list(zip(loop, loop[1:]))

        for a, b in sorted(lines, key=lambda line: -(line[0][2] + line[1][2])):
            front = (a[2] + b[2]) / 2 < 0.02
            draw.line((a[0], a[1], b[0], b[1]), fill=ICE if front else DEEP_ICE)
        for x, y, z in dots:
            if z < 0:
                draw.rectangle((round(x), round(y), round(x) + 1, round(y) + 1), fill=NUB)
        draw.line((0, 0, width, 0), fill=(150, 176, 194))
        text(draw, (8, 9), "BELL.3D", (143, 168, 186))
        text(draw, (152, 9), f"R{frame * 30:03d}", (143, 168, 186))
        text(draw, (8, 167), "NUBS 108", ORANGE)
        if frame < frames / 2:
            draw.rectangle((185, 167, 191, 173), fill=ORANGE)
        pictures.append(picture)
    save_animation(pictures, "bell.gif", 90, 28, keep=[ORANGE, NUB, *RINGS])
    return pictures[0]


def jelly(width, height, color, pressed=False, radius=None, scale=4, backdrop=PANEL):
    """A drop of coloured jelly on the panel colour"""
    w, h = width * scale, height * scale
    radius = (height / 2 - 1 if radius is None else radius) * scale
    pad = scale
    shape = Image.new("L", (w, h), 0)
    ImageDraw.Draw(shape).rounded_rectangle((pad, pad, w - pad - 1, h - 3 * pad), radius, fill=255)
    inside = np.asarray(shape) / 255
    shade = ndimage.shift(ndimage.gaussian_filter(inside, 1.4 * scale), (1.6 * scale, 0))
    base = mix(np.full((h, w, 3), backdrop, float), (60, 78, 92), np.clip(shade, 0, 1) * 0.6)

    color = np.array(color, float) * (0.82 if pressed else 1)
    y = np.linspace(0, 1, h)[:, None] * np.ones((1, w))
    body = mix(np.tile(color * 0.62, (h, w, 1)), color, np.clip(y * 1.25, 0, 1))
    # Light gathers at the bottom of a drop
    body = mix(body, color * 0.35 + 255 * 0.65, np.clip((y - 0.55) * 1.7, 0, 0.8))
    depth = ndimage.distance_transform_edt(inside > 0.5) / scale
    body = mix(body, color * 0.42, np.clip(1.6 - depth, 0, 1) * 0.75)

    shine = Image.new("L", (w, h), 0)
    inset = min(radius * 0.45, 7 * scale)
    ImageDraw.Draw(shine).rounded_rectangle(
        (pad + inset, 2 * pad, w - pad - inset, h * 0.46), min(radius * 0.8, h * 0.2), fill=255
    )
    fade = np.interp(y, [0.05, 0.46], [0.92, 0.22])
    body = mix(body, WHITE, ndimage.gaussian_filter(np.asarray(shine) / 255, 0.4 * scale) * fade)
    drop = base * (1 - inside[..., None]) + body * inside[..., None]
    return image(drop).resize((width, height), Image.LANCZOS)


def buttons():
    for name, width, color in (("blue", 104, (30, 143, 224)), ("orange", 104, ORANGE)):
        sheet = Image.new("RGB", (width, 60), PANEL)
        sheet.paste(jelly(width, 30, color), (0, 0))
        sheet.paste(jelly(width, 30, color, pressed=True), (0, 30))
        save(sheet, f"button-{name}.gif", 64)
    save(jelly(18, 18, (24, 146, 232)), "bead-on.gif", 48, dither=False)
    off = jelly(18, 18, (196, 206, 214))
    save(off, "bead-off.gif", 32, dither=False)
    for index, color in enumerate(RAINBOW):
        bead = jelly(18, 18, ImageColor.getrgb(color))
        save(bead, f"bead-rainbow-{index}.gif", 48, dither=False)


def title_bar():
    """Brushed metal under the section titles; repeats sideways"""
    width, height = 128, 24
    y = np.linspace(0, 1, height)[:, None]
    shade = np.interp(y, [0, 0.08, 0.5, 0.52, 1], [255, 246, 214, 190, 224]) * np.ones((1, width))
    streaks = ndimage.gaussian_filter1d(RNG.standard_normal((height, width)), 14, axis=1, mode="wrap")
    shade += streaks / streaks.std() * 3
    base = np.stack([shade * 0.94, shade * 0.98, shade], axis=-1)
    base[-1] = (112, 128, 141)
    save(image(base), "bar.gif", 24)


def small_parts():
    frames = []
    for color in (ORANGE, (255, 196, 0)):
        frame = Image.new("RGB", (27, 11), color)
        text(ImageDraw.Draw(frame), (5, 2), "NEW", WHITE if color == ORANGE else (120, 40, 0))
        frames.append(frame)
    save_animation(frames, "new.gif", 450, 8)

    arrow = Image.new("RGB", (9, 9), PANEL)
    draw = ImageDraw.Draw(arrow)
    for step in range(4):
        draw.line((2 + step, 1 + step, 2 + step, 7 - step), fill=ORANGE)
    save(arrow, "arrow.gif", 4, dither=False)

    # Under construction, for the empty list: a sign and a blinking lamp
    frames = []
    for lit in (True, False):
        frame = Image.new("RGB", (240, 44), (246, 190, 0))
        draw = ImageDraw.Draw(frame)
        for x in range(-44, 260, 20):
            draw.polygon([(x, 43), (x + 10, 43), (x + 53, 0), (x + 43, 0)], fill=(20, 24, 28))
        draw.rectangle((22, 8, 217, 35), fill=(20, 24, 28))
        text(draw, (50, 15), "NO POSTS YET", (246, 190, 0), 2)
        for x in (28, 202):
            draw.ellipse((x, 17, x + 9, 26), fill=(255, 70, 30) if lit else (92, 30, 20))
        frames.append(frame)
    save_animation(frames, "empty.gif", 500, 8)

    icon = Image.new("RGB", (16, 16), NIGHT)
    draw = ImageDraw.Draw(icon)
    draw.rectangle((0, 0, 15, 15), outline=ICE)
    draw.line((7, 2, 8, 2), fill=ICE)
    draw.polygon([(5, 4), (10, 4), (11, 10), (12, 12), (3, 12), (4, 10)], fill=ORANGE)
    draw.line((5, 6, 10, 6), fill=WHITE)
    icon.save(OUT / "favicon.ico", sizes=[(16, 16)])


def banners():
    def frame_of(color, edge):
        banner = Image.new("RGB", (88, 31), color)
        ImageDraw.Draw(banner).rectangle((0, 0, 87, 30), outline=edge)
        return banner

    # The one to take home, animated
    frames = []
    small = plate(88, 31)
    for step in range(6):
        banner = image(small)
        draw = ImageDraw.Draw(banner)
        draw.rectangle((0, 0, 87, 30), outline=ICE)
        draw.rectangle((2, 2, 40, 28), fill=ORANGE)
        text(draw, (4, 8), "108", WHITE, 2)
        text(draw, (46, 6), "FORCE", ICE if step < 3 else WHITE)
        text(draw, (46, 17), "OUTPUT", WHITE if step < 3 else ICE)
        x = 2 + step * 7
        draw.line((x, 2, x, 28), fill=(255, 214, 180))
        frames.append(banner)
    save_animation(frames, "banner.gif", 160, 24)

    banner = frame_of((238, 243, 247), (70, 88, 102))
    draw = ImageDraw.Draw(banner)
    draw.rectangle((1, 1, 28, 29), fill=(30, 143, 224))
    text(draw, (3, 12), "HTML", WHITE)
    text(draw, (35, 5), "4.01 +", NIGHT)
    text(draw, (35, 18), "CSS 2.1", (200, 72, 0))
    save(banner, "banner-html.gif", 16, dither=False)

    banner = frame_of(NIGHT, (143, 168, 186))
    draw = ImageDraw.Draw(banner)
    draw.rectangle((6, 6, 27, 21), outline=ICE)
    draw.rectangle((8, 8, 25, 19), fill=(30, 143, 224))
    draw.line((12, 24, 21, 24), fill=ICE)
    text(draw, (38, 6), "800X600", WHITE)
    text(draw, (38, 18), "BEST", ORANGE)
    save(banner, "banner-800x600.gif", 16, dither=False)


def share_card(title, wire):
    """The picture that chat and social sites show: the header on the wall"""
    wall = Image.open(OUT / "bg.gif").convert("RGB")
    card = Image.new("RGB", (840, 440))
    for x in range(0, 840, 256):
        for y in range(0, 440, 256):
            card.paste(wall, (x, y))
    card.paste(title, (40, 130))
    card.paste(wire, (600, 130))
    ImageDraw.Draw(card).rectangle((38, 128, 801, 311), outline=WHITE)
    card.quantize(64).save(OUT / "card.png", optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    background()
    share_card(header(), bell())
    buttons()
    title_bar()
    small_parts()
    banners()
