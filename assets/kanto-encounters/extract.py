#!/usr/bin/env python3
"""Extract numerical FRLG encounters from user-supplied Spanish v1.0 games.

No ROM data blobs, sprites, executable or copyrighted text are emitted. The
checked-in JSON is sufficient for normal builds. --check verifies byte-for-byte
regeneration. Optional comparisons are descriptive and do not alter LeafGreen.
"""
from __future__ import annotations
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import struct
import zipfile

HERE = Path(__file__).resolve().parent
SOURCES = {
    'leafgreen': ('BPGS', 'f8908e0bd32cf27077a26b557e1eea0ff06ce8059bee5dc7d799aab44a070d48'),
    'firered': ('BPRS', 'ab696c065639e4d73c3c3ed9d4fbf9c7fed593761f3b6746256ff82465596554'),
    'radicalred': ('BPRE', '679d112cdfe699c2793d82c7e7999ac9dfca9e222ad5a85d4f8f1e457cd0283f'),
}
PRET_REVISION = 'ce6406d8c2eaf46d543c8a2606de0c3cb1951982'
# pret/pokefirered: src/data/wild_encounters.json -> field groups/slot weights.
GROUPS = (
    ('land_mons', [20,20,10,10,10,10,5,5,4,4,1,1]),
    ('water_mons', [60,30,5,4,1]), ('rock_smash_mons', [60,30,5,4,1]),
    ('fishing_mons', [70,30,60,20,20,40,40,15,4,1]),
)
MI = ('land_mons','water_mons','rock_smash_mons','old_rod','good_rod','super_rod')
ALTER = 'frlg_01_122'


def load_rom(path: Path, label: str) -> tuple[bytes,dict]:
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as z:
            files = [i for i in z.infolist() if i.filename.lower().endswith('.gba')]
            if len(files) != 1 or files[0].file_size not in [2**24, 2**25]:
                raise ValueError('Expected exactly one 16/32 MiB GBA image in the ZIP.')
            rom = z.read(files[0])
    else:
        rom = path.read_bytes()
    digest = sha256(rom).hexdigest()
    code = rom[0xac:0xb0].decode('ascii')
    if (code,digest) != SOURCES[label]:
        raise ValueError(f'Unexpected {label} revision: {code}, {digest}. Refusing to guess its layout.')
    return rom, {'gameCode':code,'revision':rom[0xbc],'bytes':len(rom),'sha256':digest}


def pointer(rom: bytes, ptr: int, size: int) -> int:
    offset = ptr - 0x08000000
    if offset < 0 or offset + size > len(rom) or offset % 4:
        raise ValueError(f'Invalid aligned table pointer {ptr:#x}')
    return offset


def header_offset(rom: bytes) -> int:
    """Identify 7 successive map headers of the Tanoby chambers, not a hard-coded ROM address."""
    match=[]; start=0
    while True:
        p=rom.find(bytes([2,27,0,0]), start)
        if p < 0: break
        start=p+1
        if p%4 or not all(rom[p+i*20:p+i*20+4] == bytes([2,27+i,0,0]) for i in range(1,7)):
            continue
        match.append(p)
    if len(match)!=1: raise ValueError('Ambiguous or missing wild encounter directory')
    return match[0]


def parse(rom: bytes, label: str) -> tuple[dict,dict,dict]:
    start = off = header_offset(rom)
    maps={}; alternates=defaultdict(list); headers=0
    while rom[off:off+2] != b'\xff\xff':
        g,n,pad,*ptrs = struct.unpack_from('<BBHIIII',rom,off)
        if pad or headers > 512: raise ValueError('Invalid encounter header')
        key=f'frlg_{g:02}_{n:02}'; entry={'rates':{}}
        for ptr,(method,weights) in zip(ptrs,GROUPS):
            if not ptr: continue
            info=pointer(rom,ptr,8)
            rate, slots=struct.unpack_from('<B3xI',rom,info)
            pos=pointer(rom,slots,4*len(weights)); rows=[]
            entry['rates'][method]=rate
            for idx, weight in enumerate(weights):
                lo,hi,sp=struct.unpack_from('<BBH',rom,pos+4*idx)
                # RR contains unused slots, custom levels and custom species IDs:
                # keep these solely for a structural comparison, never feed them into Gen IV.
                if label!='radicalred' and (not 1<=sp<=251 or not 1<=lo<=hi<=100):
                    raise ValueError(f'Impossible {label} slot: {key}/{method}, {idx}: {(lo,hi,sp)}')
                rows.append({'id':sp,'min':lo,'max':hi,'weight':weight})
            if method=='fishing_mons':
                for k,part in [('old_rod',rows[:2]),('good_rod',rows[2:5]),('super_rod',rows[5:])]:entry[k]=part
            else: entry[method]=rows
        if key in maps: alternates[key].append(entry)
        else: maps[key]=entry
        headers+=1;off+=20
    if label!='radicalred' and (headers!=132 or set(alternates)!={ALTER} or len(alternates[ALTER])!=8):
        raise ValueError('Unexpected FRLG map inventory; no variants should overwrite the base wild set.')
    return maps,dict(alternates),{'headerOffset':hex(start),'headers':headers,'uniqueMaps':len(maps),
        'baseMethods':{k:sum(k in m for m in maps.values()) for k in MI},
        'allHeadersMethods':{k:sum(k in m for m in [*maps.values(),*(m for a in alternates.values() for m in a)]) for k in MI}}


def unown_info(rom: bytes) -> dict:
    # The seven tables of 12 numerical letters follow the encounter header sentinel.
    # Identify and verify the full 84 bytes rather than guessing a language-dependent offset.
    signature=bytes([0]*11+[27,2,2,2,3,3,3,7,7,7,20,20,14]);off=rom.find(signature)
    if off==-1 or rom.find(signature,off+1)!=-1:raise ValueError('Missing Unown chamber slots')
    forms=rom[off:off+7*12]; alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ!?'
    if set(forms)!=set(range(28)):raise ValueError('Invalid Unown form table')
    return {'flag':'FLAG_SYS_UNLOCKED_TANOBY_RUINS','nativeTableOffset':hex(off),
        'formsBySlot':{f'frlg_02_{27+i}':[alphabet[v] for v in forms[i*12:i*12+12]] for i in range(7)}}


def safari_info(rom: bytes, maps: dict) -> dict:
    # gSpeciesInfo comprises 28-byte records. The six Bulbasaur base stats and
    # type/catch/EXP bytes identify species 1; confirm Ivysaur and Venusaur.
    signature=bytes([45,49,49,45,65,65,12,3,45,64]);first=rom.find(signature)
    if first<28 or rom.find(signature,first+1)>=0 or rom[first+28:first+34]!=bytes([60,62,63,60,80,80]) or rom[first+56:first+62]!=bytes([80,82,83,80,100,100]):
        raise ValueError('Unverified gSpeciesInfo layout')
    ids=[f'frlg_01_{i}' for i in range(63,67)]
    species=sorted({s['id'] for m in ids for k in MI for s in maps[m].get(k,[])})
    return {'maps':ids,'safariFleeRate':{str(s):rom[first+28*(s-1)+0x18] for s in species},'speciesInfoOffset':hex(first-28)}


def summarize(maps: dict,alts: dict) -> dict:
    base_species={s['id'] for m in maps.values() for k in MI for s in m.get(k,())}
    all_species=base_species|{s['id'] for sets in alts.values() for m in sets for k in MI for s in m.get(k,())}
    return {'baseDistinctSpecies':len(base_species),'allSetsDistinctSpecies':len(all_species),
            'nonKantoBaseSpecies':sorted(sp for sp in base_species if 151<sp<=251),
            'nonKantoIncludingEvents':sorted(sp for sp in all_species if 151<sp<=251)}


def changes(base:dict, comparison:dict) -> dict:
    common=base.keys()&comparison.keys()
    return {'comparedMaps':len(common),'mapsWithDifferentBaseSlots':sum(any(base[m].get(k)!=comparison[m].get(k) for k in MI) for m in common),
            'differencesByMethod':{k:sum(base[m].get(k)!=comparison[m].get(k) for m in common) for k in MI},
            'differentRateMaps':sum(base[m]['rates']!=comparison[m]['rates'] for m in common),
            'additionalMapKeys':sorted(comparison.keys()-base.keys()),'missingMapKeys':sorted(base.keys()-comparison.keys())}


def dumped(obj, compact=False):
    return json.dumps(obj,ensure_ascii=False,sort_keys=False,**({'separators':(',',':')} if compact else {'indent':2}))+'\n'


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('leafgreen',type=Path);ap.add_argument('--firered',type=Path);ap.add_argument('--radicalred',type=Path);ap.add_argument('--out',type=Path,default=HERE);ap.add_argument('--check',action='store_true');args=ap.parse_args()
    rom,meta=load_rom(args.leafgreen,'leafgreen');maps,alt,inventory=parse(rom,'leafgreen')
    index=json.loads((HERE.parent/'leafgreen-world'/'index.json').read_text())
    known={x['id']:x for x in index['maps']};assert not (maps.keys()-known.keys())
    tanoby=unown_info(rom)
    safari=safari_info(rom,maps)
    catalog={'schema':'kanto-leafgreen-encounters/v1','maps':dict(sorted(maps.items())),
             'eventVariants':{k:v for k,v in sorted(alt.items())},'tanoby':tanoby,'safari':safari}
    manifest={'schema':'kanto-encounter-audit/v1','leafgreen':{**meta,**inventory,**summarize(maps,alt)},
              'nativeMapKeys':'frlg_{decimal group:02}_{decimal number:02}, identical to map.native.id',
              'defaultSlotRows':sum(len(m.get(k,())) for m in maps.values() for k in MI),
              'safariFleeRateSpecies':len(safari['safariFleeRate']),
              'reference':{'repository':'https://github.com/pret/pokefirered','commit':PRET_REVISION,'paths':['src/data/wild_encounters.json','src/wild_encounter.c','include/pokemon.h','src/data/pokemon/species_info.h']},
              'catalogSHA256':sha256(dumped(catalog,True).encode()).hexdigest()}
    if args.firered:
        r,m=load_rom(args.firered,'firered');rr,altres,info=parse(r,'firered');assert unown_info(r)['formsBySlot']==tanoby['formsBySlot']
        manifest['firered']={**m,**info,**changes(maps,rr),'allSetsDistinctSpecies':summarize(rr,altres)['allSetsDistinctSpecies']}
    if args.radicalred:
        r,m=load_rom(args.radicalred,'radicalred');rr,altres,info=parse(r,'radicalred')
        counts=lambda table,method:len(set(s['id'] for s in table.get(method,()) if s['id']))
        manifest['radicalRedBaseDirectory']={**m,**info,**changes(maps,rr),
           'scope':'Only the identified base directory. Internal species numbers are not national Dex IDs; time/event/randomizer tables are not represented in this comparison.',
           'route1UniqueLandIds':counts(rr['frlg_03_19'],'land_mons'), 'route19UniqueSurfIds':counts(rr['frlg_03_37'],'water_mons')}
    args.out.mkdir(exist_ok=True,parents=True)
    for name,data in [('catalog.json',dumped(catalog,True)),('manifest.json',dumped(manifest))]:
        result=args.out/name
        if args.check:
            if result.read_bytes()!=data.encode(): raise SystemExit('Stale generated file: '+str(result))
        else: result.write_bytes(data.encode())
    print(f"132 LeafGreen headers / {len(maps)} map IDs; {manifest['defaultSlotRows']} base slots; {manifest['catalogSHA256']}")

if __name__=='__main__':main()
