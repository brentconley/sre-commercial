# Draws the social share image (assets/og.png). Run by the GitHub Action: pip install pillow && python scripts/make-og.py
import json, os
from PIL import Image, ImageDraw, ImageFont
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(root, "site.config.json")))
cities = json.load(open(os.path.join(root, "data", "cities.json")))
def font(size, bold=True):
    for p in (["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] if bold else ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    try: return ImageFont.load_default(size=size)
    except TypeError: return ImageFont.load_default()
W, H = 1200, 630
im = Image.new("RGB", (W, H), "#E8EBEA"); d = ImageDraw.Draw(im)
for x in range(0, W, 40): d.line([(x, 0), (x, H)], fill="#D3D9D7")
for y in range(0, H, 40): d.line([(0, y), (W, y)], fill="#D3D9D7")
d.rectangle([0, 0, W, 14], fill="#2E7A6F")
d.rectangle([80, 90, 140, 150], fill="#2E7A6F"); d.rectangle([100, 110, 120, 130], fill="#C6D157")
f56 = font(56); d.text((170, 92), cfg["siteName"], font=f56, fill="#23272B")
w = d.textlength(cfg["siteName"], font=f56); d.line([(190 + w, 100), (190 + w, 150)], fill="#4A5157", width=2)
d.text((210 + w, 92), cfg["brokerage"], font=f56, fill="#23272B")
d.text((80, 260), "Commercial real estate across", font=font(60), fill="#23272B")
d.text((80, 335), "Phoenix and the East Valley", font=font(60), fill="#23272B")
d.text((80, 470), " · ".join(c["name"] for c in cities if c["slug"] != "phoenix"), font=font(24, False), fill="#33445A")
d.text((80, 520), cfg["agent"]["phone"], font=font(34), fill="#1F5A51")
os.makedirs(os.path.join(root, "src", "assets"), exist_ok=True)
im.save(os.path.join(root, "src", "assets", "og.png"))
print("Saved src/assets/og.png")
