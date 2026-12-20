"""Draw the Pearls logo: the word "pearls" in Fraunces (Black, soft) and the Glint mark, both cut out of a gold block.

Writes www/logo.svg, the wordmark in the app header. The icons are drawn by android/make_icons.py with the same mark.
The letters are outlines, so the logo needs no font at run time. Fraunces is SIL OFL 1.1 (The Fraunces Project Authors),
taken from the Fontsource package on npm. Needs npm, fontTools and uharfbuzz (pip install fonttools brotli uharfbuzz).
The gold is one colour in every skin and in light and dark (Curió, 20 Dec 2026); the cut-outs show the page behind."""
import os, subprocess, tarfile, tempfile, glob, io
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WWW = os.path.join(HERE, "www")
GOLD = "#A87C33"
AXES = {"wght": 900, "SOFT": 100, "opsz": 144, "WONK": 1}
TRACK = 0.03          # extra space between letters, in em (as in the chosen mockup)

def fraunces():
    with tempfile.TemporaryDirectory() as tmp:
        tgz = subprocess.run(["npm", "pack", "@fontsource-variable/fraunces", "--silent"], cwd=tmp, capture_output=True,
                             text=True, check=True).stdout.strip().splitlines()[-1]
        tarfile.open(os.path.join(tmp, tgz)).extractall(tmp, filter="data")
        f = glob.glob(os.path.join(tmp, "package", "files", "fraunces-latin-full-normal.woff2"))[0]
        font = TTFont(f); font.flavor = None
        inst = instancer.instantiateVariableFont(font, AXES)
        buf = io.BytesIO(); inst.save(buf); return inst, buf.getvalue()

def word_paths(font, data, text, size, x0, base):
    upem = font["head"].unitsPerEm; s = size / upem
    face = hb.Face(data); hf = hb.Font(face); buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hf, buf, {"kern": True, "liga": False})
    gs = font.getGlyphSet(); order = font.getGlyphOrder(); x = 0; out = []
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        pen = SVGPathPen(gs)
        gs[order[info.codepoint]].draw(TransformPen(pen, (s, 0, 0, -s, x0 + (x + pos.x_offset) * s, base)))
        out.append(pen.getCommands()); x += pos.x_advance + TRACK * upem
    return " ".join(out), (x - TRACK * upem) * s

def main():
    font, data = fraunces()
    H = 100.0                       # block height
    size = 78.0                     # letter size
    pad_l, gap, pad_r = 20.0, 12.0, 32.0
    m = 58.0                        # mark diameter
    mx, my = pad_l + m / 2, H / 2
    letters, w = word_paths(font, data, "pearls", size, pad_l + m + gap, 67.0)
    W = round(pad_l + m + gap + w + pad_r, 1)
    r = m / 2; k = r * 0.56          # the glint: a quarter arc inside the mark, upper left
    glint = f"M{mx - k:.2f},{my:.2f} A{k:.2f},{k:.2f} 0 0,1 {mx:.2f},{my - k:.2f}"
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H:g}" role="img" aria-label="Pearls">'
           f'<defs><mask id="pl-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H:g}">'
           f'<rect width="{W}" height="{H:g}" rx="{H/2:g}" fill="#fff"/>'
           f'<circle cx="{mx:g}" cy="{my:g}" r="{r:g}" fill="#000"/>'
           f'<path d="{glint}" fill="none" stroke="#fff" stroke-width="{m*0.08:.2f}" stroke-linecap="round"/>'
           f'<path d="{letters}" fill="#000"/></mask></defs>'
           f'<rect width="{W}" height="{H:g}" rx="{H/2:g}" fill="{GOLD}" mask="url(#pl-cut)"/></svg>\n')
    open(os.path.join(WWW, "logo.svg"), "w").write(svg)
    print(f"logo.svg {W}x{H:g}, {len(svg)//1024} KB")

if __name__ == "__main__":
    main()
