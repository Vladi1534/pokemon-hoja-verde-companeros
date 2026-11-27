"""Build the four town maps from exported FRLG region-map resources (pret/pokefirered)."""
import base64, io, json, struct, sys
from pathlib import Path
from PIL import Image
src=Path(sys.argv[1]); root=Path(__file__).resolve().parents[1]
tile=Image.open(src/'region_map.png')
pal=[tuple(map(int,s.split())) for s in (src/'region_map.pal').read_text().splitlines()[3:] if s.strip()]
out={}
for key,file in [('kanto','kanto'),('sevii123','sevii_123'),('sevii45','sevii_45'),('sevii67','sevii_67')]:
 img=Image.new('RGB',(240,160))
 for i,v in enumerate(struct.unpack('<600H',(src/(file+'.bin')).read_bytes())):
  n=v&1023; x=8*(n%(tile.width//8));y=8*(n//(tile.width//8))
  for py in range(8):
   for px in range(8):
    c=tile.getpixel((x+(7-px if v&1024 else px),y+(7-py if v&2048 else py)))%16
    img.putpixel((8*(i%30)+px,8*(i//30)+py),pal[(v>>12)*16+c] if c else (113,188,214))
 img=img.crop((24,24,224,152)).convert('P',palette=Image.Palette.ADAPTIVE,colors=128)
 b=io.BytesIO();img.save(b,format='PNG',optimize=True)
 out[key]='data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
(root/'flight-art.js').write_text('const FLIGHT_ART='+json.dumps(out,separators=(',',':'))+';\n')
