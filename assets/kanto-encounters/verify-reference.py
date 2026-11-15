#!/usr/bin/env python3
"""Independent schema-level comparison against pinned pret FRLG files (all slots, not a sample).

Supply --wild-json PATH --species-h PATH --species-info PATH and optional --firered ROM/ZIP.
The baseline coverage uses assets/leafgreen-world/encounters.json, generated prior to 3.3.
"""
import argparse,collections,hashlib,json,re
from pathlib import Path
from extract import HERE,MI,PRET_REVISION,load_rom,parse
BLOBS={'wild':'176027bbc114fcaa42464b0f49c90de26538f555','sp':'7446cc1380995ab62deff8359bad813aa2b936e9','info':'3e36c08ced6dec3d427673d8b2f787221a178aa2'}

def source(path,key):
    b=path.read_bytes();compute=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\x00'+b).hexdigest()
    if compute!=BLOBS[key]:raise ValueError(f'{path}: different Git blob than pret {PRET_REVISION}')
    return b.decode()

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--wild-json',required=True,type=Path);ap.add_argument('--species-h',required=True,type=Path);ap.add_argument('--species-info',required=True,type=Path);ap.add_argument('--firered',type=Path);ap.add_argument('--output',type=Path);ap.add_argument('--check',type=Path);a=ap.parse_args()
    wild=json.loads(source(a.wild_json,'wild'))['wild_encounter_groups'][0];ids={s:int(v) for s,v in re.findall(r'^#define (SPECIES_\w+)\s+(\d+)\b',source(a.species_h,'sp'),re.M)};info=source(a.species_info,'info')
    cat=json.loads((HERE/'catalog.json').read_text());legacy=json.loads((HERE.parent/'leafgreen-world/encounters.json').read_text());idx={m['symbol']:m['id'] for m in json.loads((HERE.parent/'leafgreen-world/index.json').read_text())['maps']};mapIds=set(idx.values())
    report={'referenceCommit':PRET_REVISION,'gitBlobs':BLOBS}; editions={'LeafGreen':(cat['maps'],cat['eventVariants'])}
    if a.firered:
        rom,_=load_rom(a.firered,'firered');maps,variants,_=parse(rom,'firered');editions['FireRed']=(maps,variants)
    for ed,(maps,alts) in editions.items():
        seq=collections.defaultdict(list);n=0;h=0
        for e in wild['encounters']:
            if not e['base_label'].endswith('_'+ed):continue
            h+=1;native=idx[e['map']];out={'rates':{}}
            for src in wild['fields']:
                k=src['type']
                if k not in e:continue
                subseq=e[k];out['rates'][k]=subseq['encounter_rate'];rows=[]
                for row,w in zip(subseq['mons'],src['encounter_rates'],strict=True):
                    rows.append({'id':ids[row['species']],'min':row['min_level'],'max':row['max_level'],'weight':w});n+=1
                if k=='fishing_mons':
                    for rod,indices in src['groups'].items():out[rod]=[rows[i] for i in indices]
                else:out[k]=rows
            seq[native].append(out)
        assert set(maps)==set(seq)<=mapIds
        for key,sets in seq.items():
            if sets!=[maps[key],*alts.get(key,[])]:raise ValueError(f'{ed}: disagreement in {key}')
        report[ed]={'verifiedUniqueMaps':len(seq),'verifiedHeaders':h,'verifiedSlotsIncludingEvents':n,'slotSpeciesMinMaxWeightAndRatesMatch':True}
    blocks=dict(re.findall(r'^    \[(SPECIES_\w+)\]\s*=\s*\{\n(.*?)^    \},',info,re.S|re.M));safari=cat['safari']['safariFleeRate'];n=0
    for sym,sp in ids.items():
        if str(sp) not in safari:continue
        value=int(re.search(r'\.safariZoneFleeRate\s*=\s*(\d+)',blocks[sym])[1]);assert safari[str(sp)]==value,(sym,sp,value);n+=1
    assert n==len(safari)==22;report['verifiedSafariFleeRates']=n
    baseline={};legacyKeys={idx[k]:v for k,v in legacy.items()}
    for k in MI:
        expected={m for m,d in cat['maps'].items() if k in d};actual={m for m,d in legacyKeys.items() if k in d};eq=sorted(m for m in actual&expected if legacyKeys[m][k]==cat['maps'][m][k]);diff=sorted((actual&expected)-set(eq));missing=sorted(expected-actual);baseline[k]={'expectedMaps':len(expected),'availableMaps':len(actual),'matches':len(eq),'differingMaps':diff,'missingMaps':missing}
    report['baseline32']={'mapsWithAnyData':len(legacy),'byMethod':baseline}
    data=json.dumps(report,indent=2,ensure_ascii=False)+'\n'
    if a.output:a.output.write_text(data)
    if a.check and a.check.read_text()!=data:raise ValueError(f'Stale report {a.check}')
    print(', '.join(f'{ed}: {report[ed]["verifiedSlotsIncludingEvents"]} slot records match' for ed in editions)+f'; {n} Safari rates match.')
if __name__=='__main__':main()
