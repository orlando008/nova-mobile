"""Verify cell margins before encoding the transparent track atlas."""
from pathlib import Path
import sys
from PIL import Image

atlas = Image.open(sys.argv[1])
assert atlas.size == (1536, 1536)
for i in range(16):
    x, y = 384 * (i % 4), 384 * (i // 4)
    left, top, right, bottom = atlas.getchannel('A').crop((x, y, x+384, y+384)).getbbox()
    assert min(left, top, 384-right, 384-bottom) >= 2, i

assets = Path(__file__).resolve().parents[2] / 'carts/bit-overdrive/assets'
atlas.save(assets / 'props.webp', quality=92, method=6)
