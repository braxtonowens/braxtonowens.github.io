"""Generate the inline SVG charts and card thumbnails for the SIGBOVIK and projects pages.

Run from the repo root:  python3 _scripts_src/make_viz.py
Reads result JSON from ~/cube-mnist and ~/catpeg if present; otherwise uses the numbers baked in below.
Writes _includes/viz/*.svg (included by the pages) and assets/img/sigbovik/*_thumb.png.
"""
import json
import math
import os
from html import escape

from PIL import Image, ImageDraw

OUT = "_includes/viz"
os.makedirs(OUT, exist_ok=True)
HOME = os.path.expanduser("~")


def save(name, svg):
    open(f"{OUT}/{name}.svg", "w").write(svg)


def tip(text):
    return f"<title>{escape(text)}</title>"


# ---------------------------------------------------------------- cube: accuracy bars
cube_rows = [  # label, test accuracy, kind
    ("Cube, 4 stickers", 0.7371, "cube"),
    ("Cube, 3 stickers", 0.6683, "cube"),
    ("Cube, 2 stickers (two edges)", 0.6096, "cube"),
    ("Cube, 2 stickers (corner + edge)", 0.5967, "cube"),
    ("Random moves, 4 stickers", 0.1781, "base"),
    ("Decision tree, 1,296 leaves", 0.8834, "base"),
    ("Logistic regression on 7×7", 0.8832, "base"),
    ("Always guess the commonest digit", 0.1135, "base"),
]
p = f"{HOME}/cube-mnist/results_crop/summary.json"
if os.path.exists(p):
    s = json.load(open(p))
    b, bl = s["best"], s["baselines"]
    cube_rows = [
        ("Cube, 4 stickers", b["k4_front"]["test_acc"], "cube"),
        ("Cube, 3 stickers", b["k3_front"]["test_acc"], "cube"),
        ("Cube, 2 stickers (two edges)", b["k2_edges"]["test_acc"], "cube"),
        ("Cube, 2 stickers (corner + edge)", b["k2_front"]["test_acc"], "cube"),
        ("Random moves, 4 stickers", bl["random_sequences_k4_front"]["mean"], "base"),
        ("Decision tree, 1,296 leaves", bl["decision_tree_1296_leaves"], "base"),
        ("Logistic regression on 7×7", bl["logreg_7x7_binary"], "base"),
        ("Always guess the commonest digit", bl["majority_class"], "base"),
    ]


def hbars(rows, name, aria):
    W, L, R, rowh, top = 680, 250, 60, 30, 26
    H = top + rowh * len(rows) + 30
    pw = W - L - R
    g = [f'<svg class="viz" viewBox="0 0 {W} {H}" role="img" aria-label="{escape(aria)}">']
    for t in (0, 0.25, 0.5, 0.75, 1.0):
        x = L + t * pw
        g.append(f'<line class="grid" x1="{x:.1f}" y1="{top - 8}" x2="{x:.1f}" y2="{H - 26}"/>')
        g.append(f'<text class="tick" x="{x:.1f}" y="{H - 8}" text-anchor="middle">{int(t * 100)}%</text>')
    for i, (lab, v, kind) in enumerate(rows):
        y = top + i * rowh
        w = max(v * pw, 4)
        cls = "s1" if kind == "cube" else "s0"
        g.append(f'<g class="hit">{tip(f"{lab}: {v * 100:.1f}%")}'
                 f'<rect x="0" y="{y}" width="{W}" height="{rowh}" fill="transparent"/>'
                 f'<text class="lab" x="{L - 10}" y="{y + 19}" text-anchor="end">{escape(lab)}</text>'
                 f'<path class="{cls}" d="M{L},{y + 6} h{w - 4:.1f} a4,4 0 0 1 4,4 v10 a4,4 0 0 1 -4,4 h-{w - 4:.1f} z"/>'
                 f'<text class="val" x="{L + w + 6:.1f}" y="{y + 19}">{v * 100:.1f}%</text></g>')
    g.append("</svg>")
    save(name, "".join(g))


hbars(cube_rows, "cube_acc", "Test accuracy of the Rubik's cube classifiers against baselines")

# ---------------------------------------------------------------- catpeg data
cat = None
p = f"{HOME}/catpeg/results/summary.json"
if os.path.exists(p):
    cat = json.load(open(p))
    gan = json.load(open(f"{HOME}/catpeg/results/summary_gan.json"))
    json.dump({"summary": cat, "gan": gan}, open("_scripts_src/catpeg_numbers.json", "w"))
else:
    d = json.load(open("_scripts_src/catpeg_numbers.json"))
    cat, gan = d["summary"], d["gan"]
CLASSES = ["airplane", "automobile", "bird", "cat", "deer", "dog", "frog", "horse", "ship", "truck"]


def mean(xs):
    xs = list(xs)
    return sum(xs) / len(xs)


# rate-distortion: cats and non-cats through the cat-only codec, JPEG on cats
def codec_curve(train, classes):
    pts = []
    for k, c in cat["codecs"].items():
        if c["train_set"] != train:
            continue
        pc = c["per_class"]
        pts.append((mean(pc[x]["bpp"] for x in classes), mean(pc[x]["psnr"] for x in classes)))
    return sorted(pts)


noncat = [c for c in CLASSES if c != "cat"]
series = [
    ("CatPEG on cats", codec_curve("cat", ["cat"]), "s1"),
    ("CatPEG on everything else", codec_curve("cat", noncat), "s2"),
    ("JPEG on cats", sorted((v["cat"]["bpp"], v["cat"]["psnr"]) for v in cat["jpeg"].values()), "s0"),
]


def rd_chart():
    W, H, L, R, T, B = 680, 360, 56, 170, 16, 46
    x0, x1, y0, y1 = math.log10(0.02), math.log10(4), 10, 36
    X = lambda v: L + (math.log10(v) - x0) / (x1 - x0) * (W - L - R)
    Y = lambda v: T + (y1 - v) / (y1 - y0) * (H - T - B)
    g = [f'<svg class="viz" viewBox="0 0 {W} {H}" role="img" aria-label="Rate-distortion curves: PSNR against bits per pixel">']
    for v in (0.03, 0.1, 0.3, 1, 3):
        g.append(f'<line class="grid" x1="{X(v):.1f}" y1="{T}" x2="{X(v):.1f}" y2="{H - B}"/>'
                 f'<text class="tick" x="{X(v):.1f}" y="{H - B + 18}" text-anchor="middle">{v:g}</text>')
    for v in range(10, 37, 5):
        g.append(f'<line class="grid" x1="{L}" y1="{Y(v):.1f}" x2="{W - R}" y2="{Y(v):.1f}"/>'
                 f'<text class="tick" x="{L - 8}" y="{Y(v) + 4:.1f}" text-anchor="end">{v}</text>')
    g.append(f'<text class="tick" x="{(L + W - R) / 2}" y="{H - 6}" text-anchor="middle">bits per pixel (log scale)</text>')
    g.append(f'<text class="tick" transform="translate(14,{(T + H - B) / 2}) rotate(-90)" text-anchor="middle">PSNR (dB), higher is better</text>')
    for name, pts, cls in series:
        pts = [q for q in pts if 0.02 <= q[0] <= 4]
        d = " ".join(f"{'M' if i == 0 else 'L'}{X(a):.1f},{Y(b):.1f}" for i, (a, b) in enumerate(pts))
        g.append(f'<path class="line {cls}" d="{d}"/>')
        for a, b in pts:
            g.append(f'<g class="hit">{tip(f"{name}: {a:.3f} bpp, {b:.1f} dB")}'
                     f'<circle cx="{X(a):.1f}" cy="{Y(b):.1f}" r="11" fill="transparent"/>'
                     f'<circle class="dot {cls}" cx="{X(a):.1f}" cy="{Y(b):.1f}" r="4.5"/></g>')
        a, b = pts[-1]
    # direct labels at the right edge, nudged apart
    ends = [(Y(pts[-1][1] if True else 0), name, cls) for name, pts, cls in
            [(n, [q for q in p_ if 0.02 <= q[0] <= 4], c) for n, p_, c in series]]
    ends.sort()
    last = -99
    for y, name, cls in ends:
        y = max(y, last + 18)
        last = y
        g.append(f'<rect class="{cls}" x="{W - R + 12}" y="{y - 6:.1f}" width="12" height="4" rx="2"/>'
                 f'<text class="lab" x="{W - R + 30}" y="{y:.1f}">{escape(name)}</text>')
    g.append("</svg>")
    save("catpeg_rd", "".join(g))


rd_chart()


# catness dumbbell: fraction labelled "cat" at 0.03 bpp, GAN decoders, plus originals
def catness():
    a = gan["gan_cat_lam5e-05_g0.15"]["per_class"]
    b = gan["gan_all_lam5e-05_g0.15"]["per_class"]
    o = cat["originals"]
    order = sorted(CLASSES, key=lambda c: -a[c]["frac_cat"])
    W, L, R, rowh, top = 680, 110, 30, 28, 34
    H = top + rowh * len(order) + 34
    pw = W - L - R
    X = lambda v: L + v * pw
    g = [f'<svg class="viz" viewBox="0 0 {W} {H}" role="img" aria-label="Share of images a cat classifier calls cat, after compression">']
    for t in (0, 0.25, 0.5, 0.75, 1):
        g.append(f'<line class="grid" x1="{X(t):.1f}" y1="{top - 10}" x2="{X(t):.1f}" y2="{H - 30}"/>'
                 f'<text class="tick" x="{X(t):.1f}" y="{H - 12}" text-anchor="middle">{int(t * 100)}%</text>')
    # legend
    lg = [("original image", "s0 tickmark"), ("all-classes codec", "s2"), ("CatPEG (cats only)", "s1")]
    lx = L
    for name, cls in lg:
        if "tickmark" in cls:
            g.append(f'<rect class="s0" x="{lx}" y="6" width="3" height="14" rx="1"/>')
        else:
            g.append(f'<circle class="dot {cls}" cx="{lx + 6}" cy="13" r="6"/>')
        g.append(f'<text class="lab" x="{lx + 18}" y="18">{name}</text>')
        lx += 30 + 8.2 * len(name)
    for i, c in enumerate(order):
        y = top + i * rowh + rowh / 2
        va, vb, vo = a[c]["frac_cat"], b[c]["frac_cat"], o[c]["frac_cat"]
        bold = ' style="font-weight:700"' if c == "cat" else ""
        g.append(f'<g class="hit">{tip(f"{c}: original {vo * 100:.0f}%, all-classes codec {vb * 100:.0f}%, CatPEG {va * 100:.0f}%")}'
                 f'<rect x="0" y="{y - rowh / 2}" width="{W}" height="{rowh}" fill="transparent"/>'
                 f'<text class="lab" x="{L - 12}" y="{y + 5}" text-anchor="end"{bold}>{c}</text>'
                 f'<line class="conn" x1="{X(vb):.1f}" y1="{y}" x2="{X(va):.1f}" y2="{y}"/>'
                 f'<rect class="s0" x="{X(vo) - 1.5:.1f}" y="{y - 8}" width="3" height="16" rx="1"/>'
                 f'<circle class="dot s2" cx="{X(vb):.1f}" cy="{y}" r="6"/>'
                 f'<circle class="dot s1" cx="{X(va):.1f}" cy="{y}" r="6"/></g>')
    g.append("</svg>")
    save("catpeg_catness", "".join(g))


catness()

# ---------------------------------------------------------------- wedgefill: split bar of 300 held-out tests
def wedge_split():
    wins, losses, total = 56, 13, 300
    ties = total - wins - losses
    W, H, L, R = 680, 92, 4, 4
    pw = W - L - R
    parts = [("wedgefill closer by > 0.5 nm", wins, "s1"), ("within 0.5 nm (a quarter voxel)", ties, "s0"),
             ("ellipsoid closer by > 0.5 nm", losses, "s2")]
    g = [f'<svg class="viz" viewBox="0 0 {W} {H}" role="img" aria-label="300 held-out membrane tests: 56 wedgefill wins, 231 ties, 13 ellipsoid wins">']
    x = L
    for i, (name, n, cls) in enumerate(parts):
        w = n / total * pw - (2 if i < 2 else 0)
        g.append(f'<g class="hit">{tip(f"{name}: {n} of {total}")}<rect class="{cls}" x="{x:.1f}" y="8" width="{w:.1f}" height="30" rx="4"/></g>')
        anchor, tx = ("start", x) if i == 0 else (("end", x + w) if i == 2 else ("middle", x + w / 2))
        g.append(f'<text class="val" x="{tx:.1f}" y="60" text-anchor="{anchor}">{n}</text>'
                 f'<text class="tick" x="{tx:.1f}" y="80" text-anchor="{anchor}">{escape(name)}</text>')
        x += w + 2
    g.append("</svg>")
    save("wedge_split", "".join(g))


wedge_split()

# ---------------------------------------------------------------- thumbnails
COL = {"w": (244, 244, 240), "r": (196, 30, 58), "g": (0, 158, 96), "y": (255, 213, 0), "o": (255, 106, 0), "b": (0, 81, 186)}


def cube_thumb():
    img = Image.new("RGB", (800, 500), (24, 24, 27))
    d = ImageDraw.Draw(img)
    digit = [0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0,
             0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0]  # a "2"
    s, ox, oy = 44, 60, 96
    for i, v in enumerate(digit):
        r, c = divmod(i, 7)
        d.rounded_rectangle([ox + c * s, oy + r * s, ox + c * s + s - 6, oy + r * s + s - 6], 6,
                            fill=(244, 244, 240) if v else (52, 52, 58))
    # arrow
    d.polygon([(400, 230), (440, 250), (400, 270)], fill=(169, 169, 178))
    d.rectangle([370, 245, 402, 255], fill=(169, 169, 178))
    face = "rgybwogrb"
    s, ox, oy = 92, 480, 112
    for i, k in enumerate(face):
        r, c = divmod(i, 3)
        d.rounded_rectangle([ox + c * s, oy + r * s, ox + c * s + s - 10, oy + r * s + s - 10], 12, fill=COL[k])
    img.save("assets/img/sigbovik/cube_thumb.png")


def catpeg_thumb():
    src = Image.open("assets/img/sigbovik/catpeg_samples.png").convert("RGB")
    w, h = src.size
    rowh = h / 16
    crop = src.crop((0, int(rowh * 2), w, int(rowh * 6)))  # two dogs and two trucks
    crop.save("assets/img/sigbovik/catpeg_thumb.png")


cube_thumb()
catpeg_thumb()
print("ok")
