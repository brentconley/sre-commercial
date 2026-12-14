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
d.rectangle([80, 70, 140, 130], fill="#2E7A6F"); d.rectangle([100, 90, 120, 110], fill="#C6D157")
# Team name and brokerage at the same size, per Arizona advertising guidance
f52 = font(52)
d.text((170, 70), cfg["siteName"], font=f52, fill="#23272B")
d.text((170, 132), "at " + cfg["brokerage"], font=f52, fill="#23272B")
d.text((80, 270), "Commercial real estate across", font=font(56), fill="#23272B")
d.text((80, 340), "Phoenix and the East Valley", font=font(56), fill="#23272B")
d.text((80, 470), " · ".join(c["name"] for c in cities if c["slug"] != "phoenix"), font=font(24, False), fill="#33445A")
d.text((80, 520), cfg["agent"]["phone"], font=font(34), fill="#1F5A51")
os.makedirs(os.path.join(root, "src", "assets"), exist_ok=True)
im.save(os.path.join(root, "src", "assets", "og.png"))
print("Saved src/assets/og.png")
