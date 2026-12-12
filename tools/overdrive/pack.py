"""Pack Cycles rows into the 8 by 8 sheets used by motion.mjs."""
from pathlib import Path
import sys
from PIL import Image

assets = Path(__file__).resolve().parents[2] / "carts/bit-overdrive/assets"
prefix = "legend" if "--legendary" in sys.argv else "pose"
for runner in range(4):
    sheet = Image.new("RGBA", (2048, 2048))
    for row in range(8):
        strip = Image.open(Path(sys.argv[1]) / f"{8 * runner + row}.png")
        for col in range(8):
            frame = strip.crop((256 * col, 0, 256 * (col + 1), 256))
            x, y, right, bottom = frame.getchannel("A").getbbox()
            assert min(x, y, 256 - right, 256 - bottom) > 0, (runner, row, col)
        sheet.paste(strip, (0, row * 256))
    sheet.save(assets / f"{prefix}{runner}.webp", quality=90, method=5)
