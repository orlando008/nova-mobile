"""Pack normal and legendary aerial animations into one shared atlas."""
from PIL import Image
from pathlib import Path
import sys
sheet=Image.new('RGBA',(1536,3072))
for row in range(16):
    strip=Image.open(Path(sys.argv[1])/f'{row}.png')
    for col in range(8):
        box=strip.crop((192*col,0,192*(col+1),192)).getchannel('A').getbbox()
        assert min(*box[:2],192-box[2],192-box[3])>0,(row,col,box)
    sheet.paste(strip,(0,row*192))
sheet.save(Path(__file__).resolve().parents[2]/'carts/bit-overdrive/assets/tricks.webp',quality=92,method=5)
