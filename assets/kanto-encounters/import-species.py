#!/usr/bin/env python3
"""Extract Gen IV wild encounter species and their families from an owner-supplied HeartGold.

Normal builds consume species-data.json, without the ROM, network or this script. Graphics are
handled separately; this importer does not activate special encounters or alter campaign saves.
"""
import argparse,csv,hashlib,json,struct,sys,zipfile
from pathlib import Path
BASE=Path(__file__).resolve().parent
ROOT=BASE.parent.parent
sys.path.insert(0,str(ROOT/'scripts/hg-reference'))
from nitro import nitro_files,narc,U16
HG_SHA='9e0f7a1a4a18d9015936678722ce081d08b6a5d882fd648e89b624307f8f9e19'
GROUP=['NONE','MONSTER','WATER_1','BUG','FLYING','FIELD','FAIRY','GRASS','HUMAN_LIKE','WATER_3','MINERAL','AMORPHOUS','WATER_2','DITTO','DRAGON','UNDISCOVERED']
TYPE=['normal','fighting','flying','poison','ground','rock','bug','ghost','steel','???','fire','water','grass','electric','psychic','ice','dragon','dark']
STATS=['hp','atk','def','spe','spa','spd']; LONG=['hp','attack','defense','speed','specialAttack','specialDefense']
ARCH={'personal':'a/0/0/2','level':'a/0/3/3','evolution':'a/0/3/4','egg':'a/2/2/9'}
WRITE=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n'
BASELINE=set(range(1,152))|{172,173,174,236,237,238,239,240}

def evolutions(b):return [list(struct.unpack_from('<HHH',b,i*6)) for i in range(7) if U16(b,i*6)]
def rules(method,param,to):
    key,data={1:('friendship',{}),4:('level',{'level':param}),7:('stone',{'sourceItemId':param}),19:('held-item-night',{'sourceItemId':param}),20:('level-move',{'moveId':param}),21:('level-party',{'partySpecies':param})}[method]
    return {'to':to,'method':key,**data}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('heartgold',type=Path);p.add_argument('--check',action='store_true');p.add_argument('--labels-from',nargs=2,metavar=('POKEAPI_CSV','POKEAPI_ABILITIES_CSV'),type=Path,help='Recreate the small checked-in name/weight dictionary from PokeAPI CSV directories');a=p.parse_args()
    if zipfile.is_zipfile(a.heartgold):
        with zipfile.ZipFile(a.heartgold) as z:raw=z.read(next(i for i in z.namelist() if i.lower().endswith('.nds')))
    else:raw=a.heartgold.read_bytes()
    if raw[12:16]!=b'IPKS' or hashlib.sha256(raw).hexdigest()!=HG_SHA:raise SystemExit('Unsupported HeartGold revision')
    fs=nitro_files(raw);archive={k:narc(raw[s:e]) for k,path in ARCH.items() for s,e in [fs[path]]}
    wild=json.loads((BASE/'manifest.json').read_text())['leafgreen'];normal=set(wild['nonKantoBaseSpecies'])-BASELINE;variants=set(wild['nonKantoIncludingEvents'])-normal-BASELINE;ids=normal|variants
    edges={i:evolutions(archive['evolution'][i]) for i in range(1,494)}
    while True:
        more=ids|{dst for src in ids for _,_,dst in edges[src]}|{src for src,records in edges.items() if any(dst in ids for _,_,dst in records)}
        if more==ids:break
        ids=more
    assert not ids&BASELINE and len(ids)==53
    egg={};sid=None
    for (v,) in struct.iter_unpack('<H',archive['egg'][0]):
        if v>=20000:sid=v-20000;egg[sid]=[]
        elif sid:egg[sid].append(v)
    hg=json.loads((ROOT/'assets/heartgold-rules/hg-rules.json').read_text());tms=hg['tmhm'];assert len(tms)==100
    labels=BASE/'species-labels.json'
    if a.labels_from:
        dir1,dir2=a.labels_from
        def rows(f):
            with f.open() as f:return list(csv.DictReader(f))
        rowsBy={int(r['id']):r for r in rows(dir1/'pokemon.csv')}
        names={int(r['pokemon_species_id']):r['name'] for r in rows(dir1/'pokemon_species_names.csv') if r['local_language_id']=='7'}
        abilityIds=sorted({aid for s in ids for aid in archive['personal'][s][22:24] if aid}); ar={int(r['id']):r['identifier'] for r in rows(dir2/'abilities.csv')}; es={int(r['ability_id']):r['name'] for r in rows(dir2/'ability_names.csv') if r['local_language_id']=='7'}
        obj={'source':'PokeAPI CSV: pokemon, pokemon_species_names, abilities and ability_names. Only labels and weight, never modern battle rules.','species':{str(s):[rowsBy[s]['identifier'],names[s],int(rowsBy[s]['weight'])/10] for s in sorted(ids)},'abilities':{str(s):[ar[s],es[s]] for s in abilityIds}}
        if a.check:assert labels.read_text()==WRITE(obj)
        else:labels.write_text(WRITE(obj))
    label=json.loads(labels.read_text()); result={}; abilities={}
    for sid in sorted(ids):
        b=archive['personal'][sid];assert len(b)==44
        slug,name,kg=label['species'][str(sid)];hgAbilities=list(dict.fromkeys(v for v in b[22:24] if v));l=[]
        for (v,) in struct.iter_unpack('<H',archive['level'][sid]):
            if v==65535:break
            l.append([v>>9,v&511])
        tmBits=int.from_bytes(b[28:44],'little');ev=U16(b,10);er=edges[sid];erules=[rules(*row) for row in er]
        parent=sid
        while True:
            prev=[s for s,links in edges.items() if any(dst==parent for _,_,dst in links)]
            if not prev:break
            assert len(prev)==1;parent=prev[0]
        # Without the relevant incense a parent produces Marill, Wobbuffet or Mantine, not their baby.
        inc={298:(183,254),360:(202,255),458:(226,317)}; grow={0:2,1:5,2:6,3:4,4:3,5:1}[b[19]]
        rec={'id':sid,'name':name,'slug':slug,'types':list(dict.fromkeys(TYPE[t] for t in b[6:8])),'stats':dict(zip(LONG,b[:6])), 'genderRate':{0:0,31:1,63:2,127:4,191:6,254:8,255:-1}[b[16]],'genderRatio':b[16],'captureRate':b[8],'baseExperience':b[9],'baseExpYield':b[9],'weightKg':kg,'growthRate':grow,'growthRateId':grow,'baseFriendship':b[18],'hgAbilities':hgAbilities,'abilitySlots':{str(i):v for i,v in enumerate(hgAbilities)},'abilities':[{'id':v,'slot':i+1,'hidden':False} for i,v in enumerate(hgAbilities)],'evYield':{k:ev>>(2*i)&3 for i,k in enumerate(STATS)},'eggGroups':list(dict.fromkeys(GROUP[g] for g in b[20:22])),'eggCycles':b[17],'baseSpecies':inc.get(parent,(parent,))[0],'eggMoves':egg.get(sid,[]),'levelUp':l,'machines':[mid for i,mid in enumerate(tms) if tmBits&(1<<i)],'evolutions':erules,'evolutionRecordsHG':er,'evoTo':erules[0]['to'] if erules else None,'evoMethod':erules[0]['method'] if erules else None,'evoLevel':erules[0].get('level') if erules else None}
        if parent in inc:rec['incenseBaby']={'species':parent,'sourceItemId':inc[parent][1]}
        result[str(sid)]=rec
        for v in hgAbilities:
            sl,an=label['abilities'][str(v)];abilities[str(v)]={'id':v,'name':an,'slug':sl}
        assert set(mid for _,mid in l)|set(rec['eggMoves'])|set(rec['machines']) <= set(map(int,hg['moves']))
    pack={'schema':'kanto-wild-species/v1','source':{'gameCode':'IPKS','sha256':HG_SHA,'archives':ARCH},'groups':{'baseWild':sorted(normal),'alteringCaveEventsOnly':sorted(variants),'familyOnly':sorted(ids-normal-variants)},'species':result,'abilities':abilities}
    out=BASE/'species-data.json'
    if a.check:
        if out.read_text()!=WRITE(pack): raise SystemExit('Stale species-data.json')
    else:out.write_text(WRITE(pack))
    print(f'{len(result)} HeartGold species, {len(abilities)} verified abilities; {len(normal)} base, {len(variants)} variants, {len(ids-normal-variants)} family only.')

if __name__=='__main__':main()
