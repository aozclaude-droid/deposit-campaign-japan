"""Generate disposable browser views; canonical financial JSON is read-only.

Run after every normal-rate update: python tools/build_browser_data.py
Optionally: --source <canonical website directory> --output <website directory>
The browser verifies the source history manifest and falls back to canonical data
if these derived files have not yet been regenerated.
"""
from pathlib import Path
import argparse, hashlib, json

def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(',',':')).encode('utf-8')

def pack_rows(rows):
    keys=[];key_ids={};values=[];value_ids={};packed=[]
    for row in rows:
        cells=[]
        for key,value in row.items():
            if key not in key_ids:
                key_ids[key]=len(keys);keys.append(key)
            token=dump(value)
            if token not in value_ids:
                value_ids[token]=len(values);values.append(value)
            cells.extend((key_ids[key],value_ids[token]))
        packed.append(cells)
    return {'encoding':'dictionary-rows-v1','keys':keys,'values':values,'records':packed}

def build(source, output):
    data=source/'r1_data'
    manifest_bytes=(data/'base_rate_history.json').read_bytes()
    manifest=json.loads(manifest_bytes.decode('utf-8-sig'))
    rows=[]
    if isinstance(manifest,dict) and manifest.get('storage')=='partitioned-base-rate-history':
        for part in manifest['parts']:
            raw=(data/part['path']).read_bytes()
            assert hashlib.sha256(raw).hexdigest()==part['sha256']
            part_rows=json.loads(raw.decode('utf-8-sig'))
            assert len(part_rows)==part['record_count']
            rows.extend(part_rows)
        assert len(rows)==manifest['record_count']
    else:
        rows=manifest if isinstance(manifest,list) else manifest['records']
    # Stop before writing any browser files if current projections refer to
    # snapshots omitted from canonical history, including unchanged rates.
    import importlib.util as consistency_import
    spec=consistency_import.spec_from_file_location("rate_consistency", Path(__file__).with_name("verify_rate_consistency.py"))
    consistency=consistency_import.module_from_spec(spec);spec.loader.exec_module(consistency)
    consistency_receipt=consistency.verify(data, rows)
    # These are internal audit fields only. Conditions, dates, rates, currencies,
    # amount tiers, supersession links and all other fields remain byte-equivalent.
    omitted={'source_quote','saved_path','item_confidence','date_evidence','observation_evidence',
             'table_context','manifest','full_review_evidence','evidence_locator','source_sha256',
             'source_evidence_locator','prior_observation_evidence','evidence_file','supporting_documents',
             'reflection_repaired_on','reflection_repair_publication','reflection_source_dataset',
             'reflection_evidence_method','equivalent_record_ids','prior_review_exclusion','publication_window_evidence'}
    view=[{k:v for k,v in row.items() if k not in omitted or k == "source_sha256" and row.get("high_rate_source_authorization")} for row in rows]
    target=output/'r1_data/browser_data'
    target.mkdir(parents=True,exist_ok=True)
    def save(value, prefix, record_count=None):
        raw=dump(value);digest=hashlib.sha256(raw).hexdigest()
        name=f'{prefix}-{digest[:20]}.json'
        (target/name).write_bytes(raw)
        return {'path':'browser_data/'+name,'sha256':digest,'bytes':len(raw),'record_count':len(value) if record_count is None else record_count}
    # Repeated field names and values are stored once; decoding restores the
    # original JSON types. It is not a financial aggregation or rounding step.
    encoded=pack_rows(view)
    index={'schema_version':1,'source_manifest_sha256':hashlib.sha256(dump(manifest)).hexdigest(),
           'record_count':len(rows),'history_view':save(encoded,'history-view',len(rows)),
           'superseded_ids':sorted({str(v) for r in rows for v in [r.get('supersedes_record_id'),*r.get('supersedes_record_ids',[])] if v}),
           'institutions':{}}
    groups={}
    for row in rows:
        groups.setdefault(row.get('institution_name',''),[]).append(row)
    for name, bank_rows in sorted(groups.items()):
        index['institutions'][name]=save(pack_rows(bank_rows),'institution',len(bank_rows))
    (output/'r1_data/browser_data_index.json').write_bytes(dump(index))
    receipt={'history_records':len(rows),'institutions':len(groups),'history_view_bytes':index['history_view']['bytes'],
             'full_history_bytes':sum(p.get('bytes',0) for p in manifest.get('parts',[])) if isinstance(manifest,dict) else len(manifest_bytes),
             'omitted_from_view_only':sorted(omitted),'canonical_unchanged':True,'rate_consistency':consistency_receipt}
    fast_script=Path(__file__).with_name('build_fast_views.py')
    if fast_script.exists():
        import importlib.util
        spec=importlib.util.spec_from_file_location('fast_views',fast_script)
        fast=importlib.util.module_from_spec(spec);spec.loader.exec_module(fast)
        receipt['fast_views']=fast.build(source,output,rows,view,omitted,pack_rows,save,index)
        (output/'r1_data/browser_data_index.json').write_bytes(dump(index))
    news_script=Path(__file__).with_name('build_campaign_news.py')
    if news_script.exists():
        import importlib.util
        spec=importlib.util.spec_from_file_location('campaign_news_export',news_script)
        news_module=importlib.util.module_from_spec(spec);spec.loader.exec_module(news_module)
        news_data,_=news_module.build(source,output)
        receipt['campaign_news_items']=news_data['metadata']['item_count']
    return receipt

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--output',type=Path)
    a=p.parse_args();print(json.dumps(build(a.source,a.output or a.source),ensure_ascii=False))
