#!/usr/bin/env python3
"""Build the offline battle presentation from selected, identified resources only.
Usage: python scripts/import-battle-theatre.py --firered /path/to/pret/pokefirered --heartgold owner-supplied.nds-or-zip
"""
from pathlib import Path
import argparse,base64,io,json,runpy,struct,zipfile
from functools import lru_cache
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
NITRO=runpy.run_path(str(ROOT/'assets/heartgold-ui/extract_from_rom.py'))
# Correspond to 16x16 OBJ templates in src/pokeball.c:gBallSpriteTemplates.
BALLS={'ball':'poke','superball':'great','ultraball':'ultra','masterball':'master','safariball':'safari','netball':'net','diveball':'dive','nestball':'nest','repeatball':'repeat','timerball':'timer','luxuryball':'luxury','premierball':'premier','cloneball':'master'}
# width,height are OAM frame sizes, not whole file dimensions; animation timing is in battle-theatre.js.
FX={
 'impact':('impact',32,32),'punch':('red_fist',32,32),'foot':('humanoid_foot',32,32),
 'cut':('cut',32,32),'claws':('claw_slash',32,32),'fang':('fang_attack',32,32),
 'vine':('vine_2',32,32),'leaf':('leaf',16,16),'seed':('seed',16,16),
 'ember':('small_ember',32,32),'fire':('fire',32,32),'plume':('fire_plume',32,32),
 'bubble':('bubble',16,16),'pop':('bubble_burst',16,16),'water':('water_droplet',32,32),
 'splash':('water_impact',32,32),'bolt':('lightning',32,32),'shock':('electricity',32,32),
 'rock':('rocks',32,32),'grit':('flat_rock',16,16),'dust':('speed_dust',16,16),
 'poisonDust':('poison_powder',8,8),'sleepDust':('poison_powder',8,8,'sleep_powder'),
 'stunDust':('poison_powder',8,8,'stun_spore'),'ghost':('ghostly_spirit',32,32),
 'shadow':('shadow_ball',32,32),'ring':('ring',16,16),'psiRing':('ring',16,16,'purple_ring'),
 'ice':('ice_crystals_0',16,16),'shards':('blue_shards',16,16),'wind':('gust',32,32),
 'note':('music_notes',16,16),'heal':('green_sparkle',16,16),'star':('sparkle_1',16,16),
 'poison':('poison_bubble',16,16),'needle':('needle',16,16),'eye':('opening_eye',32,32),
 'steel':('metal_ball',16,16),'bone':('bone',32,32),'protect':('protect',64,64),
 'slashWind':('air_wave',32,16),'coil':('spiral',32,32),'kick':('hands_and_feet',32,32),
 'anger':('anger',16,16),'glare':('leer',32,16),'blueFire':('blue_flames',32,32),
}
# NCGR tables ov12_0226E0D0/E0A0 and palette columns ov12_0226E168; always retain both near/far.
PLATFORMS={'plain':(135,136,7),'sand':(145,146,22),'grass':(127,130,1),'mountain':(139,140,13),
 'cave':(149,150,28),'water':(133,134,4),'floor':(143,144,19),'ice':(137,138,10),
 'will':(153,154,34),'koga':(155,156,37),'bruno':(157,158,40),'karen':(159,160,43),'lance':(161,162,46),
 'tower':(165,166,52)}
# Background IDs from include/constants/battle.h: BattleBg, using graphics 3+id and palette 176+3*id.
SCENES={'meadow':(0,'grass'),'forest':(3,'grass'),'water':(1,'water'),'cave':(9,'cave'),
 'mountain':(4,'mountain'),'hall':(6,'floor'),'town':(2,'plain'),'shore':(1,'sand'),
 'gym':(7,'floor'),'ice':(5,'ice'),'leaguePsychic':(12,'will'),'leaguePoison':(13,'koga'),
 'leagueRock':(14,'bruno'),'leagueGhost':(15,'karen'),'leagueDragon':(16,'lance'),'champion':(18,'tower')}
def unpack(blob):
 if blob[:1]!=b'\x10': return blob
 size=int.from_bytes(blob[1:4],'little'); out=bytearray(); i=4
 while len(out)<size:
  mask=blob[i];i+=1
  for bit in range(7,-1,-1):
   if len(out)>=size: break
   if mask & 1<<bit:
    a,b=blob[i:i+2];i+=2; d=((a&15)<<8|b)+1
    if d>len(out):raise ValueError('Bad LZ10 displacement')
    for _ in range(min(3+(a>>4),size-len(out))):out.append(out[-d])
   else:out.append(blob[i]);i+=1
 return bytes(out)
def make_obj(path,pal=None):
 im=Image.open(path).copy()
 if im.mode!='P':raise ValueError('Expected indexed sprite: '+str(path))
 if pal is not None:im.putpalette(pal)
 im.info['transparency']=0
 return im.convert('RGBA')
def jasc(path):
 lines=path.read_text().splitlines();return [int(c) for line in lines[3:3+int(lines[2])] for c in line.split()]
def dataurl(im):
 # Lossless indexed PNGs; preserve original palette when possible, no interpolation.
 buf=io.BytesIO(); count=im.getcolors(256)
 if count:
  palette=Image.new('P',im.size);colors=sorted(v for n,v in count)
  palette.putpalette([c for rgba in colors for c in rgba[:3]])
  ix={c:i for i,c in enumerate(colors)};palette.putdata([ix[c] for c in (im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata())])
  palette.info['transparency']=bytes(c[3] for c in colors)
  palette.save(buf,format='PNG',optimize=True)
 else: im.save(buf,format='PNG',optimize=True)
 return 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
def make(pret,hg,out):
 out.mkdir(parents=True,exist_ok=True);fx=pret/'graphics/battle_anims/sprites'; ball=pret/'graphics/interface/ball'
 sheets={}
 for key,n in BALLS.items():
  path=ball/(n+'.png');pal=Image.open(path).getpalette()
  if key=='cloneball':
   # Bespoke Isla Nueva variant: graphite shell, blue lens and silver clasp; the shape follows OBJ boundaries.
   inks={1:(26,33,61),2:(53,58,84),3:(83,84,110),4:(111,119,134),9:(32,170,174),10:(76,226,211),11:(191,254,233)}
   for i,rgb in inks.items():pal[3*i:3*i+3]=list(rgb)
  im=make_obj(path,pal)
  opened=im.crop((0,32,16,48)) if n in ('dive','luxury','premier') else make_obj(ball.parent/'ball_open.png',pal)
  sheets[key]=[im.crop((0,y,16,y+16)) for y in (0,16)]+[opened]
 for key,(name,w,h,*pal) in FX.items():
  im=make_obj(fx/(name+'.png'),jasc(fx/(pal[0]+'.pal')) if pal else None)
  if im.width%w or im.height%h:raise ValueError(f'{name}: {im.size} not divisible by {w}x{h}')
  sheets[key]=[im.crop((x,y,x+w,y+h)) for y in range(0,im.height,h) for x in range(0,im.width,w)]
 # Pack strips onto a power-of-two-width atlas, permitting row wrapping for long objects.
 atlas=Image.new('RGBA',(512,1024));x=y=row=0;frames={}
 for k,arr in sheets.items():
  loc=[]
  for im in arr:
   w,h=im.size
   if x+w>atlas.width:y+=row;x=row=0
   if y+h>atlas.height:raise ValueError('Atlas overflow')
   atlas.alpha_composite(im,(x,y));loc.extend((x,y));x+=w;row=max(h,row)
  frames[k]={'w':w,'h':h,'xy':loc}
 atlas=atlas.crop((0,0,512,y+row))
 if zipfile.is_zipfile(hg):
  with zipfile.ZipFile(hg) as z:
   nds=[n for n in z.namelist() if n.lower().endswith('.nds')]
   if len(nds)!=1:raise ValueError('Expected exactly one NDS member')
   rom=z.read(nds[0])
 else:rom=hg.read_bytes()
 if rom[12:15] not in (b'IPK',b'IPG'):raise ValueError('Expected HeartGold/SoulSilver')
 loc=NITRO['nitro_files'](rom)
 def getarc(path):
  s,e=loc[path];return NITRO['narc'](rom[s:e])
 bg,obj=getarc('a/0/0/7'),getarc('a/0/0/8')
 @lru_cache(None)
 def record(source,i):return unpack((bg if source=='bg' else obj)[i])
 def B(i):return record('bg',i)
 def O(i):return record('obj',i)
 gallery={};bases={}
 for kind,(near,far,pal) in PLATFORMS.items():
  sides={}
  for side,tex,idx in [('near',near,128),('far',far,131)]:
   # NCER uses 1D 64-byte mapping here; character indices in our UI decoder are 32-byte units.
   original=O(idx);sec=NITRO['section'](original,b'KBEC');off=original.index(sec);patched=bytearray(original)
   count,cell_kind=struct.unpack_from('<HH',sec,8);table=8+NITRO['U32'](sec,12);ent=16 if cell_kind else 8
   pos=table+ent*count+NITRO['U32'](sec,table+4); shift=NITRO['U32'](sec,16)&3
   for j in range(NITRO['U16'](sec,table)):
    k=pos+6*j+4;v=NITRO['U16'](sec,k);struct.pack_into('<H',patched,off+k,(v&~1023)|((v&1023)<<shift))
   im=NITRO['cell'](O(tex),O(pal),bytes(patched),0)
   if not im.getbbox():raise ValueError('Empty platform '+kind+side)
   im=im.crop(im.getbbox());sides[side]=dataurl(im)
  bases[kind]=sides
 for key,(which,pad) in SCENES.items():
  pal=B(176+3*which)
  # The 512x256 screen is two side-by-side hardware 32x32 screenblocks, not 64-column linear rows.
  # The game paints 20 rows: the final 32 pixels of a DS screen are occupied by the text box.
  smap=bytearray(B(2)); ofs=smap.index(b'NRCS');struct.pack_into('<HH',smap,ofs+8,256,160)
  raw=NITRO['screen'](B(3+which),pal,bytes(smap))
  scene=Image.new('RGBA',raw.size,NITRO['palette'](pal)[0]);scene.alpha_composite(raw)
  gallery[key]={'bg':dataurl(scene),'base':pad}
 obj={'atlas':dataurl(atlas),'regions':frames,'fields':gallery,'bases':bases}
 (out/'art.js').write_text('/* Generated by scripts/import-battle-theatre.py. Offline-friendly indexed artwork. */\nvar BATTLE_THEATRE_ART='+json.dumps(obj,separators=(',',':'))+';\n')
 return obj
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--firered',type=Path,required=True);p.add_argument('--heartgold',type=Path,required=True);p.add_argument('--output',type=Path,default=ROOT/'assets/battle-theatre');a=p.parse_args();d=make(a.firered,a.heartgold,a.output);print(f"{len(d['regions'])} objects, {sum(len(v['xy'])//2 for v in d['regions'].values())} frames, {len(d['fields'])} locations.")
