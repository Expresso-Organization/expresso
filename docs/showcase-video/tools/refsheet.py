# 사례 영상마다 일정 간격으로 프레임을 뽑아 시각을 적은 시트를 만든다.
# 사용: python3 tools/refsheet.py [간격초=1.5] [영상 id...]  — 결과: reference/sheets/<id>.jpg
import glob, os, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw

os.chdir(os.path.join(os.path.dirname(__file__), ".."))
step = float(sys.argv[1]) if len(sys.argv) > 1 else 1.5
only = set(sys.argv[2:])
os.makedirs("reference/sheets", exist_ok=True)
for f in sorted(glob.glob("reference/videos/*.mp4")):
    vid = re.search(r"\[([^\]]+)\]\.mp4$", f).group(1)
    if only and vid not in only:
        continue
    out = f"reference/sheets/{vid}.jpg"
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", f, "-vf", f"fps=1/{step},scale=400:-2", f"{d}/%04d.jpg"], check=True)
        frames = sorted(glob.glob(f"{d}/*.jpg"))
        ims = [Image.open(p).convert("RGB") for p in frames]
        w, h = ims[0].size
        cols = 6
        rows = (len(ims) + cols - 1) // cols
        pad = 6
        sheet = Image.new("RGB", (cols * (w + pad) + pad, rows * (h + pad) + pad), (24, 24, 24))
        dr = ImageDraw.Draw(sheet)
        for i, im in enumerate(ims):
            x, y = pad + (i % cols) * (w + pad), pad + (i // cols) * (h + pad)
            sheet.paste(im, (x, y))
            t = i * step
            label = f"{int(t // 60)}:{t % 60:04.1f}"
            dr.rectangle((x, y, x + 52, y + 16), fill=(0, 0, 0))
            dr.text((x + 4, y + 2), label, fill=(255, 255, 255))
        sheet.save(out, quality=85)
        print(vid, len(ims), "frames →", out)
