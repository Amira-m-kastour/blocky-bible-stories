"""Make a contact sheet: python3 contact.py <folder> <out.jpg>"""
import sys, glob
from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + '/*.jpg'))[:8]
rows = (len(fs) + 1) // 2
c = Image.new('RGB', (1280 * 2, 720 * rows))
for i, f in enumerate(fs):
    c.paste(Image.open(f), ((i % 2) * 1280, (i // 2) * 720))
c.resize((1400, 394 * rows)).save(sys.argv[2], quality=85)
print(fs)
