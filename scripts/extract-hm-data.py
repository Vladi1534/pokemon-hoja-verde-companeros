#!/usr/bin/env python3
"""Rebuild numerical field data using locally supplied ES LeafGreen/HG. No ROM bytes are shipped.
Use --help for inputs. The committed JSON is sufficient for the normal build.
"""
from __future__ import annotations
import argparse, gzip, hashlib, importlib.util, json, re, struct, subprocess, zipfile
from pathlib import Path
REV = 'ce6406d8c2eaf46d543c8a2606de0c3cb1951982'
BPGS_SHA = 'f8908e0bd32cf27077a26b557e1eea0ff06ce8059bee5dc7d799aab44a070d48'
HG_SHA = '9e0f7a1a4a18d9015936678722ce081d08b6a5d882fd648e89b624307f8f9e19'
MACHINES = [
 ('cut',15,2,'Corte','Cascada','SSAnne_CaptainsOffice','Captain',5,4,'npc','El capitán del S. S. Anne'),
 ('fly',19,3,'Vuelo','Trueno','Route16_House','Woman',4,2,'npc','La casa aislada de la Ruta 16'),
 ('surf_lesson',57,5,'Surf','Alma','SafariZone_SecretHouse','Attendant',6,5,'npc','La Casa Secreta del Safari'),
 ('strength',70,4,'Fuerza','Arcoíris','FuchsiaCity_WardensHouse','Warden',3,5,'npc','El guarda de Fucsia, tras devolver sus Dientes de Oro'),
 ('flash',148,1,'Destello','Roca','Route2_EastBuilding','Aide',4,6,'npc','El ayudante de Oak en la Ruta 2, con diez especies capturadas'),
 ('rock_smash',249,6,'Golpe Roca','Pantano','OneIsland_KindleRoad_EmberSpa','RockSmashMan',10,5,'npc','El anciano del Balneario Ascuas, en Isla Prima'),
 ('waterfall',127,7,'Cascada','Volcán','FourIsland_IcefallCave_1F','ItemHM07',12,16,'pickup','Poké Ball en la primera planta de la Cueva Glaciada, en Isla Quarta'),
]
LABELS={'ONE_ISLAND':'Isla Prima','TWO_ISLAND':'Isla Secunda','THREE_ISLAND':'Isla Tera','FOUR_ISLAND':'Isla Quarta','FIVE_ISLAND':'Isla Inta','SIX_ISLAND':'Isla Exta','SEVEN_ISLAND':'Isla Sétima','ROUTE4':'Centro de la Ruta 4','ROUTE10':'Centro de la Ruta 10'}
REGIONS={'kanto':'kanto','sevii123':'sevii_123','sevii45':'sevii_45','sevii67':'sevii_67'}

def require(predicate,msg):
    if not predicate: raise ValueError(msg)

def readrom(p,suffix,digest):
    if zipfile.is_zipfile(p):
        with zipfile.ZipFile(p) as z:
            entries=[e for e in z.infolist() if e.filename.lower().endswith(suffix)]
            require(len(entries)==1 and entries[0].file_size in (2**24,2**27), 'Unexpected contents/size of ROM archive')
            b=z.read(entries[0])
    else:b=p.read_bytes()
    require(hashlib.sha256(b).hexdigest()==digest,'Unsupported revision or language (SHA-256 mismatch): '+str(p)); return b

def unique(rom,b,label):
    i=rom.find(b);require(i>=0 and rom.find(b,i+1)<0,'Missing or ambiguous native table: '+label);return i

def run(a):
    def ref(name):return subprocess.check_output(['git','-C',str(a.decomp),'show',REV+':'+name]).decode()
    lg=readrom(a.leafgreen,'.gba',BPGS_SHA); hg=readrom(a.heartgold,'.nds',HG_SHA)
    require(lg[0xac:0xb0]==b'BPGS' and hg[12:16]==b'IPKS','Unexpected language/game codes')
    ids={s:int(i) for s,i in re.findall(r'^#define SPECIES_(\w+) (\d+)\s*$',ref('include/constants/species.h'),re.M)}
    national=re.findall(r'\bNATIONAL_DEX_(\w+)\s*,',ref('include/constants/pokedex.h').split('NATIONAL_DEX_OLD_UNOWN_B')[0]); require(len(national)==387 and national[386]=='DEOXYS','Unexpected national enumeration')
    masks=[0]*412; seen=set()
    for s,expr in re.findall(r'^\s*\[SPECIES_(\w+)\]\s*=\s*TMHM_LEARNSET\((.*?)\),\s*$',ref('src/data/pokemon/tmhm_learnsets.h'),re.M|re.S):
        species_id=ids[s]; require(species_id not in seen,'Duplicate species '+s);seen.add(species_id)
        for kind,no in re.findall(r'TMHM\((TM|HM)(\d\d)_[A-Z0-9_]+\)',expr):masks[species_id]|=1<<(int(no)-1+(50 if kind=='HM' else 0))
    require(len(seen)==412, 'Incomplete FRLG learnsets: '+str(len(seen)))
    table=b''.join(struct.pack('<Q',v) for v in masks);off=unique(lg,table,'TM compatibility')
    learn={i:[m[1] for n,m in enumerate(MACHINES) if struct.unpack_from('<Q',lg,off+ids[s]*8)[0] & (1<<(50+n))] for i,s in enumerate(national) if i}
    # Pokémon first appearing on the DS have no FRLG record. Use only HG compatibility for these species (Flash = HG TM70).
    hb=a.game/'scripts/hg-reference/extract_hg_rules.py';spec=importlib.util.spec_from_file_location('field_hg',hb);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    hgp=json.loads((a.game/'assets/heartgold-rules/hg-rules.json').read_text());mts=hgp['tmhm']; bits=[mts.index(m[1]) for m in MACHINES]; require(bits==[92,93,94,95,69,97,98],'Wrong HG mapping')
    personal=mod.narc(mod.filesystem(hg)['a/0/0/2']);require(len(personal)>493,'Missing HG species table')
    for i in range(387,494):
        b=personal[i];require(len(b)==44,'Unexpected HG personal data stride'); mask=int.from_bytes(b[28:44],'little');learn[i]=[m[1] for n,m in enumerate(MACHINES) if mask&(1<<bits[n])]
    idx=json.loads((a.game/'assets/leafgreen-world/index.json').read_text())['maps'];idxByName={m['name']:m for m in idx};idxBySym={m['symbol']:m for m in idx}
    w=json.loads((a.game/'online-server/server/world.json').read_text())['maps']; native={m['native']['id']:m for m in w.values() if m.get('native') and not m.get('aliasOf') and not m.get('extension')}; raw=json.loads(gzip.decompress((a.game/'assets/leafgreen-world/runtime-world.json.gz').read_bytes()))['maps'];
    machines={}
    for i,(key,move,badge,name,badgeName,source,event,x,y,kind,hint) in enumerate(MACHINES,1):
        ix=idxByName[source];m=native[ix['id']];obj=next((ob for ob in raw[ix['id']]['events']['objects'] if ob.get('symbols',{}).get('script')==source+'_EventScript_'+event),None)
        require(obj is not None and (x,y)==(obj['x'],obj['y']),f'Original event not at its registered cell ({source}): {obj}')
        machines[key]={'number':i,'move':move,'badge':badge,'name':name,'badgeName':badgeName,'map':m['id'],'nativeMap':source,'nativeIndex':obj['index'],'x':x,'y':y,'source':kind,'hint':hint}
        if kind=='npc':machines[key]['npc']=next(n['id'] for n in m['npcs'] if n.get('nativeIndex')==obj['index'] and (n['x'],n['y'])==(x,y))
    heal=json.loads(ref('src/data/heal_locations.json'))['heal_locations'];maprefs={};rawtable=b''
    for h in heal:
        m=idxBySym[h['map']];rawtable+=struct.pack('<bbhh2x',m['bank'],m['number'],h['x'],h['y'])
    healOff=unique(lg,rawtable,'healing and Fly destinations'); symbols={}
    for region,region_const in REGIONS.items():
        l=ref('src/data/region_map/region_map_layout_'+region_const+'.h').split('[LAYER_MAP]')[1].split('[LAYER_DUNGEON]')[0]
        rows=[re.findall(r'MAPSEC_([A-Z0-9_]+)',row) for row in l.splitlines() if 'MAPSEC_' in row]
        require(all(len(row)==len(rows[0]) for row in rows),'Invalid regional map')
        for y,row in enumerate(rows):
            for x,s in enumerate(row):
                if s!='NONE' and s not in symbols:symbols[s]=(region,x,y)
    # Identify exact region where the original permits take-off (Fly map never has its switch chart button).
    regc=ref('src/region_map.c'); regi=regc.split('static const u8 sSeviiMapsecs')[1].split('ALIGNED')[0];sections={}
    for group,name_list in re.findall(r'\[REGIONMAP_(SEVII\d+) - 1\]\s*=\s*\{([^}]*)',regi):
        for name in re.findall(r'MAPSEC_([A-Z0-9_]+)',name_list):
            if name!='NONE':sections['MAPSEC_'+name]=group.lower()
    require(set(sections.values())=={'sevii123','sevii45','sevii67'}, 'Missing Sevii group')
    origins={}
    for ix in idx:
        if ix['mapTypeSymbol'] not in ['MAP_TYPE_ROUTE','MAP_TYPE_TOWN','MAP_TYPE_CITY','MAP_TYPE_OCEAN_ROUTE']:continue
        if ix['name'].startswith('SafariZone_'):continue # Expensive paid game has its own exit/return rules.
        origins[ix['id']]=sections.get(ix['regionMapSymbol'],'kanto')
    destinations=[]
    for i,h in enumerate(heal):
        rawGroup,rawNumber,x,y=struct.unpack_from('<bbhh2x',lg,healOff+8*i);ix=idxBySym[h['map']]; m=native[ix['id']];healM=native[idxBySym[h['respawn_map']]['id']];
        require((rawGroup,rawNumber)==(ix['bank'],ix['number']) and m['grid'][y][x] not in [2,3,7,8,10], 'Fly landing not on ground: '+h['map'])
        require(not any(o['x']==x and o['y']==y for k in ('doors','portals','blockers','npcs','signs','items') for o in m[k]),'Occupied landing in '+m['id'])
        require(any(o['x']==x and o['y']==y-1 and o['to']==healM['id'] for o in m['doors']+m['portals']),'Landing lost its connection to original center/home: '+m['id'])
        short=h['id'].removeprefix('HEAL_LOCATION_');sec={'ROUTE4':'ROUTE_4_POKECENTER','ROUTE10':'ROUTE_10_POKECENTER'}.get(short,short);group,mapX,mapY=symbols[sec];require(group==origins[ix['id']],'Wrong Fly group');destinations.append({'map':m['id'],'name':LABELS.get(short,m['name']),'x':x,'y':y,'mapX':mapX,'mapY':mapY,'section':group,'region':group,'native':ix['id'],'nativeName':ix['name'],'visitIndoor':healM['id'] if short in ('ROUTE4','ROUTE10') else None})
    out={'schema':1,'machines':machines,'learnsets':learn,'destinations':destinations,'origins':origins}
    audit={'leafGreen':{'sha256':BPGS_SHA,'verifiedTMHMEntries':len(masks),'tmhmOffset':hex(off),'healTableOffset':hex(healOff),'physicalMoveCounts':{m[0]:sum(m[1] in learn[i] for i in range(1,387)) for m in MACHINES}},'heartGold':{'sha256':HG_SHA,'firstDsSpecies':387,'lastDsSpecies':493,'archive':'a/0/0/2'},'sources':[f'https://github.com/pret/pokefirered/blob/{REV}/'+s for s in ['src/data/pokemon/tmhm_learnsets.h','src/data/heal_locations.json','src/region_map.c','src/party_menu.c','src/overworld.c']]}
    return out,audit

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--leafgreen',required=True,type=Path);p.add_argument('--heartgold',required=True,type=Path);p.add_argument('--decomp',required=True,type=Path);p.add_argument('--game',type=Path,default=Path('.'));p.add_argument('--output',required=True,type=Path);p.add_argument('--audit',type=Path);p.add_argument('--check',action='store_true');a=p.parse_args()
    out,audit=run(a)
    for obj,target in [(out,a.output),(audit,a.audit)]:
        if target is None:continue
        txt=json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n'
        if a.check:require(target.read_text()==txt,'Data differs from committed catalogue: '+str(target))
        else:target.write_text(txt)
    print(json.dumps(audit,ensure_ascii=False))
if __name__=='__main__':main()
