#!/usr/bin/env python3
"""Decode original Spanish LeafGreen item sprites. No cartridge bytes are shipped.
Usage: python import-ground-art.py supplied-leafgreen.zip source-game output-root
"""
import base64,gzip,hashlib,io,json,struct,sys,zipfile
from pathlib import Path
from PIL import Image
rom,game,out=map(Path,sys.argv[1:]);z=zipfile.ZipFile(rom);r=z.read(next(n for n in z.namelist() if n.endswith('.gba')))
assert r[0xac:0xb0]==b'BPGS', 'Spanish LeafGreen required'
assert hashlib.sha256(r).hexdigest()=='f8908e0bd32cf27077a26b557e1eea0ff06ce8059bee5dc7d799aab44a070d48'
icons=3994312;table=0x3d4d8c
assert all(int.from_bytes(r[table+i*44+14:table+i*44+16],'little')==i for i in [0,1,2,3,4,13,14,68,351,353,355,373,374])
def lz(p):
 p-=0x8000000;assert r[p]==16;n=int.from_bytes(r[p+1:p+4],'little');p+=4;b=bytearray()
 while len(b)<n:
  f=r[p];p+=1
  for bit in range(7,-1,-1):
   if len(b)>=n:break
   if f&(1<<bit):
    a,c=r[p:p+2];p+=2;size=(a>>4)+3;off=((a&15)<<8|c)+1
    for _ in range(size):b.append(b[-off])
   else:b.append(r[p]);p+=1
 return b[:n]
chars={0:' ',1:'À',2:'Á',3:'Â',4:'Ç',5:'È',6:'É',7:'Ê',8:'Ë',9:'Ì',11:'Î',12:'Ï',13:'Ò',14:'Ó',15:'Ô',16:'Œ',17:'Ù',18:'Ú',19:'Û',20:'Ñ',21:'ß',22:'à',23:'á',25:'ç',26:'è',27:'é',28:'ê',29:'ë',30:'ì',32:'î',33:'ï',34:'ò',35:'ó',36:'ô',37:'œ',38:'ù',39:'ú',40:'û',41:'ñ',0x2d:'&',0x35:'=',0x36:';',0x51:'¿',0x52:'¡',0x5a:'Í',0x5b:'%',0x68:'â',0x6f:'í',0x7c:'↑',0x7d:'↓',0x7e:'←',0x7f:'→',0xab:'!',0xac:'?',0xad:'.',0xae:'-',0xaf:'·',0xb0:'…',0xb4:"'",0xb5:'♂',0xb6:'♀',0xb8:',',0xba:'/',0xf0:':',0xfe:' ',0xfa:' '}
chars.update({0xbb+i:c for i,c in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZ')});chars.update({0xd5+i:c for i,c in enumerate('abcdefghijklmnopqrstuvwxyz')});chars.update({0xa1+i:str(i) for i in range(10)})
def text(p):
 s=[]
 while p<len(r) and r[p]!=255:
  if r[p] in [0xfc,0xfd]:p+=2;continue
  s.append(chars.get(r[p],''));p+=1
 return ''.join(s).strip()
def image(i):
 a,b=struct.unpack_from('<II',r,icons+i*8);data,pal=lz(a),lz(b);assert len(data)==288 and len(pal)==32
 rgba=[]
 for j in range(16):
  v=int.from_bytes(pal[j*2:j*2+2],'little');rgba.append(((v&31)*255//31,((v>>5)&31)*255//31,((v>>10)&31)*255//31,0 if j==0 else 255))
 im=Image.new('RGBA',(24,24))
 for y in range(24):
  for x in range(24):
   n=((y//8)*3+x//8)*32+(y%8)*4+x%8//2;c=data[n]>>4 if x%2 else data[n]&15;im.putpixel((x,y),rgba[c])
 return im
pick=json.loads((game/'assets/leafgreen-world/native-map-items.json').read_text())['pickups'];kanto=json.loads((game/'online-server/server/data/kanto.json').read_text())
alias={'ITEM_PARALYZE_HEAL':'paralyzeheal','ITEM_X_DEFEND':'xdefend','ITEM_HM07':'waterfall','ITEM_UP_GRADE':'upgrade','ITEM_GOLD_TEETH':'teeth','ITEM_POKE_BALL':'ball','ITEM_GREAT_BALL':'superball','ITEM_ULTRA_BALL':'ultraball'}
held={'BLACK_GLASSES':'Black Glasses','QUICK_CLAW':'Quick Claw','CLEANSE_TAG':'Cleanse Tag','SOOTHE_BELL':'Soothe Bell','NEVER_MELT_ICE':'Never-Melt Ice','UP_GRADE':'Up-Grade','SILK_SCARF':'Silk Scarf','LAX_INCENSE':'Lax Incense','SEA_INCENSE':'Sea Incense','LEFTOVERS':'Leftovers','METAL_COAT':'Metal Coat','DRAGON_SCALE':'Dragon Scale','KINGS_ROCK':"King’s Rock",'MACHO_BRACE':'Macho Brace','LUCKY_PUNCH':'Lucky Punch'}
tms=[264,337,352,347,46,92,258,339,331,237,241,269,58,59,63,113,182,240,202,219,218,76,231,85,87,89,216,91,94,247,280,104,115,351,53,188,201,126,317,332,259,263,290,156,213,168,211,285,289,315]
catalog={};byId={};art={};proof={}
for p in pick:
 i=p['itemId'];sym=p['itemSymbol'];k=p.get('engineKeyHint') or alias.get(sym) or sym[5:].lower().replace('_','');byId[str(i)]=k
 if not i or k in catalog:continue
 base=table+i*44;desc=struct.unpack_from('<I',r,base+20)[0]-0x8000000
 rec={'name':text(base).capitalize(),'description':text(desc),'pocket':'items','price':0,'sourceItemIdFRLG':i,'passive':True}
 if sym.startswith('ITEM_TM'):
  num=int(sym[7:]);move=tms[num-1];rec.update(name='MT%02d · '%num+kanto['moves'][str(move)]['name'],teach=move,pocket='machines',passive=False,description='Enseña '+kanto['moves'][str(move)]['name']+'. Tú eliges qué movimiento olvidar.')
 if sym[5:] in held:rec.update(held=held[sym[5:]].replace('’',"'"),passive=False,description='Objeto equipado. '+rec['description'])
 if sym.endswith('_BERRY'):rec.update(held={'CHERI':'Cheri Berry','CHESTO':'Chesto Berry','PECHA':'Pecha Berry','RAWST':'Rawst Berry','ASPEAR':'Aspear Berry','LEPPA':'Leppa Berry','ORAN':'Oran Berry','PERSIM':'Persim Berry','LUM':'Lum Berry','SITRUS':'Sitrus Berry','RAZZ':'Razz Berry','BLUK':'Bluk Berry','NANAB':'Nanab Berry','WEPEAR':'Wepear Berry','PINAP':'Pinap Berry'}[sym[5:-6]],passive=False,description='Puedes equiparla a un Pokémon. '+rec['description'])
 if i==20:rec.update(heal=999,passive=False,pocket='medicine')
 if i==38:rec.update(status=['psn','tox','brn','par','slp','frz'],passive=False,pocket='medicine')
 if i==93:rec.update(sourceItemId=80,passive=False)
 if i in [13,14,15,16,17,18,19,20,21,22,23,24,25,34,35,36,37,38,45,63,64,65,66,67,68,69,70,71]:rec['pocket']='medicine'
 if i in [2,3,4,6,8]:rec['pocket']='balls'
 catalog[k]=rec
extra={4:'ball',1:'masterball',357:'helix',358:'dome',373:'ruby',374:'sapphire',359:'scope',349:'parcel',351:'secret_key',360:'bicycle',353:'teeth',355:'card_key',356:'lift_key',350:'flute',352:'bike_voucher',361:'map',369:'tea',260:'coin_case',262:'old_rod',263:'good_rod',264:'super_rod',265:'bill',368:'rainbow'}
allids={**{int(i):k for i,k in byId.items() if int(i)},**extra}
for key,i in [('cut',339),('fly',340),('surf_lesson',341),('strength',342),('flash',343),('rock_smash',344),('waterfall',345)]:allids[i]=key
# Correct native item labels at exact item IDs; named special aliases are checked by text.
for i,k in allids.items():
 im=image(i);b=io.BytesIO();im.save(b,format='PNG',optimize=True);art[k]='data:image/png;base64,'+base64.b64encode(b.getvalue()).decode();proof[k]={'itemId':i,'label':text(table+i*44)}
(out/'assets/field-items').mkdir(parents=True,exist_ok=True);(out/'online-server/server/data').mkdir(parents=True,exist_ok=True)
(out/'assets/field-items/art.js').write_text('const FIELD_ITEM_ART='+json.dumps(art,separators=(',',':'))+';\n')
(out/'assets/field-items/provenance.json').write_text(json.dumps({'romSHA256':hashlib.sha256(r).hexdigest(),'iconTable':hex(icons),'itemTable':hex(table),'items':proof},ensure_ascii=False,indent=2)+'\n')
(out/'online-server/server/data/field-items.json').write_text(json.dumps({'catalog':catalog,'byId':byId},ensure_ascii=False,separators=(',',':'))+'\n')
thumb=Image.new('RGBA',(400,100),(235,240,245,255));from PIL import ImageDraw
d=ImageDraw.Draw(thumb)
for j,k in enumerate(['ball','teeth','scope','card_key','ruby','sapphire','helix','dome','waterfall','flute']):
 a=image(proof[k]['itemId']).resize((48,48),Image.Resampling.NEAREST);thumb.alpha_composite(a,((j%10)*40,10));d.text(((j%10)*40,62),k[:6],fill='black')
thumb.save(out/'proof.png');print('Extracted',len(art),'icons and',len(catalog),'catalog types')
