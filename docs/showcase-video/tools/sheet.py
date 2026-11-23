# 스냅숏 PNG 여러 장을 한 장으로 모은다. 사용: python3 tools/sheet.py <출력.png> <이름...>
import sys
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
out, names = sys.argv[1], sys.argv[2:]
tw, th = 720, 450
cols = 3
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (tw + 12) + 12, rows * (th + 40) + 12), (24, 24, 24))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    im = Image.open(f"capture/snaps/{n}.png").convert("RGB")
    w, h = im.size
    crop = im.crop((0, 0, w, min(h, int(w * th / tw))))
    crop = crop.resize((tw, int(tw * crop.size[1] / crop.size[0])))
    x, y = 12 + (i % cols) * (tw + 12), 12 + (i // cols) * (th + 40)
    sheet.paste(crop, (x, y + 28))
    d.text((x, y + 8), f"{n}  {w}x{h}", fill=(230, 230, 230))
sheet.save(out)
