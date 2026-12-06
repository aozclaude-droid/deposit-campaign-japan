"""Reject detached current-rate projections before building a public release.

Equal interest rates do not justify dropping a newly dated source snapshot.
The exact source row (or an explicit equivalent-record alias) must exist in
canonical history, with the same institution, product family and rate.
"""
from pathlib import Path
from decimal import Decimal, InvalidOperation
import json, hashlib, argparse

def verify(data, history=None):
    data=Path(data)
    read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
    records=lambda x:x if isinstance(x,list)else x.get('records',[])
    if history is None:
        manifest=read(data/'base_rate_history.json')
        if isinstance(manifest,dict) and manifest.get('storage')=='partitioned-base-rate-history':
            history=[]
            for part in manifest['parts']:
                p=(data/part['path']).resolve()
                if not p.is_relative_to(data.resolve()):raise ValueError('History path leaves the data directory')
                raw=p.read_bytes()
                if hashlib.sha256(raw).hexdigest()!=part['sha256']:raise ValueError('History hash mismatch')
                rows=json.loads(raw)
                if len(rows)!=part['record_count']:raise ValueError('History part count mismatch')
                history.extend(rows)
            if len(history)!=manifest['record_count']:raise ValueError('History total count mismatch')
        else:history=records(manifest)
    index={}
    for r in history:
        for id in [r.get('base_rate_record_id'),*r.get('equivalent_record_ids',[])]:
            if id:index.setdefault(str(id),[]).append(r)
    issues=[];counts={}
    for name in ['current_default_ranking.json','current_comparison_ranking.json']:
        if not (data/name).exists():raise ValueError('Current-rate projection is missing: '+name)
        rows=records(read(data/name));counts[name]=len(rows)
        for r in rows:
            id=str(r.get('base_rate_record_id')or r.get('source_record_id')or '')
            source=index.get(id,[])
            if not source:
                issues.append({'dataset':name,'institution':r.get('institution_name'),'id':id,'reason':'CURRENT_ROW_MISSING_FROM_CANONICAL_HISTORY'})
                continue
            def matches(s):
                if s.get('institution_name')!=r.get('institution_name')or s.get('product_family')!=r.get('product_family'):return False
                try:return Decimal(str(s.get('rate_percent')))==Decimal(str(r.get('rate_percent')))
                except InvalidOperation:return False
            if not any(matches(s)for s in source):issues.append({'dataset':name,'institution':r.get('institution_name'),'id':id,'reason':'CURRENT_ROW_DISAGREES_WITH_CANONICAL_HISTORY'})
    if issues:raise ValueError(json.dumps({'status':'FAIL','issues':len(issues),'examples':issues[:8]},ensure_ascii=False))
    return {'status':'PASS','canonical_records':len(history),'current_projection_rows':counts,'detached_current_rows':0}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('data',type=Path);args=parser.parse_args()
    print(json.dumps(verify(args.data),ensure_ascii=False))
