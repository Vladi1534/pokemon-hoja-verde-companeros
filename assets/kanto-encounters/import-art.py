#!/usr/bin/env python3
"""Build transport data for the extended roster from the same art sources as 3.2.

Usage: import-art.py --sprites /path/to/PokeAPI/sprites --expansion /path/to/rh-hideout/pokeemerald-expansion.
Use --paths sprites/expansion to list the needed paths before checking out sparse repositories.
Pillow is needed only to check dimensions, choose the original transparent palette index for
follower sheets and derive bounds; the original front, back and icon PNG bytes stay untouched.
"""
from __future__ import annotations
import argparse,base64,hashlib,io,json,subprocess
from pathlib import Path
from PIL import Image
BASE=Path(__file__).resolve().parent
SRC={'sprites':('PokeAPI/sprites','c0542f7c51215d9672439012838c99f520596cbd'),'expansion':('rh-hideout/pokeemerald-expansion','f4dc700a130330fd2f9325a17bbb1e2d91dbf091')}
FORMS={str(chr(i)).upper():chr(i) for i in range(ord('b'),ord('z')+1)}|{'!':'exclamation','?':'question'}

def resources(species):
    for sid,s in species.items():
        forms={'':None} if sid!='201' else {'':None,**FORMS}
        for letter,slug in forms.items():
            key=f'{sid}-{letter}' if letter else sid
            suff=f'-{slug}' if slug else '';name=sid+suff+'.png';ow=f'{slug}/' if slug else ''
            for method,p,repo in [('front','sprites/pokemon/versions/generation-v/black-white/'+name,'sprites'),('back','sprites/pokemon/versions/generation-v/black-white/back/'+name,'sprites'),('icon','sprites/pokemon/versions/generation-vii/icons/'+name,'sprites'),('follow',f"graphics/pokemon/{s['slug']}/{ow}overworld.png",'expansion')]:
                yield key,method,p,repo

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--sprites',type=Path);p.add_argument('--expansion',type=Path);p.add_argument('--paths',choices=SRC);p.add_argument('--check',action='store_true');a=p.parse_args()
    sp=json.loads((BASE/'species-data.json').read_text())['species'];rr=list(resources(sp))
    if a.paths:
        print('\n'.join(path for _,_,path,r in rr if r==a.paths));return
    for repo,(_,rev) in SRC.items():
        folder=getattr(a,repo)
        if not folder:raise SystemExit(f'Provide --{repo}.')
        if (folder/'.git').exists() and subprocess.check_output(['git','-C',str(folder),'rev-parse','HEAD'],text=True).strip()!=rev:raise SystemExit(f'Wrong revision for {repo}; expected {rev}')
    out={m:{} for m in ['front','back','icon','follow']}|{'bounds':{'front':{},'back':{}}};hashes={};sheetSizes={}
    for key,method,path,repo in rr:
        raw=(getattr(a,repo)/path).read_bytes();im=Image.open(io.BytesIO(raw));im.load();sha=hashlib.sha256(raw).hexdigest();hashes[path]=sha
        if method=='follow':
            if im.mode!='P':raise ValueError(f'Expected indexed sheet: {path}')
            side=im.height
            if im.width//side not in (6,8) or im.width%side:raise ValueError(f'Unexpected sheet shape: {path} {im.size}')
            sheetSizes[str(im.size)]=sheetSizes.get(str(im.size),0)+1
            # 3.2 always samples a 32x32 frame. For larger non-square content, keep
            # proportions and alignment by shrinking the entire sheet in one pass.
            im.info['transparency']=im.getpixel((0,0));im=im.convert('RGBA')
            if side!=32:im=im.resize((im.width//side*32,32),Image.Resampling.NEAREST)
            if any(not im.crop((i*32,0,(i+1)*32,32)).getchannel('A').getbbox() for i in range(im.width//32)):raise ValueError(f'Empty direction in follower {key}')
            buf=io.BytesIO();im.save(buf,'PNG',optimize=True);raw=buf.getvalue()
        elif method in ('front','back'):
            if im.size!=(96,96):raise ValueError(f'Wrong battle canvas {path}: {im.size}')
            alpha=im.convert('RGBA').getchannel('A');out['bounds'][method][key]=bbox=alpha.getbbox()
            if not bbox or 'transparency' not in im.info and im.mode!='RGBA':raise ValueError(f'Missing transparency on {path}')
        else:
            if not im.convert('RGBA').getchannel('A').getbbox():raise ValueError(f'Empty icon: {key}')
        out[method][key]='data:image/png;base64,'+base64.b64encode(raw).decode()
    encoded=(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n').encode(); audit={'schema':'kanto-encounter-art/v1','sources':{k:{'url':'https://github.com/'+name,'commit':rev}for k,(name,rev) in SRC.items()},'species':len(sp),'additionalUnownForms':len(FORMS),'keysPerChannel':len(out['front']),'sourceFollowerDimensions':sheetSizes,'speciesArtSHA256':hashlib.sha256(encoded).hexdigest(),'rawSourceSHA256':hashes}
    for fn,b in [('species-art.json',encoded),('species-art-manifest.json',(json.dumps(audit,indent=2,ensure_ascii=False)+'\n').encode())]:
        target=BASE/fn
        if a.check:
            if target.read_bytes()!=b:raise SystemExit(f'Stale {fn}')
        else:target.write_bytes(b)
    print(f"{len(out['front'])} complete front/back/icon/follower sets for {len(sp)} species and {len(FORMS)} extra Unown forms, {len(encoded):,} bytes")
if __name__=='__main__':main()
