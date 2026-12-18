"""Build a lightweight recent-campaign view by recruitment start date."""
from pathlib import Path
import json,hashlib,re,datetime,calendar,argparse,collections,os,unicodedata
def normalized(value):return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',str(value or '')).lower())
def cutoff(day):
 m=day.year*12+day.month-1-2;y,m=divmod(m,12);m+=1;return datetime.date(y,m,min(day.day,calendar.monthrange(y,m)[1]))
def build(source,output=None,as_of=None):
 source=Path(source);output=Path(output or source);today=datetime.date.fromisoformat(as_of) if as_of else datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date();start=cutoff(today).isoformat();end=today.isoformat();read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'));blob=(source/'campaign_all.json').read_bytes();payload=json.loads(blob);rows=list(payload if isinstance(payload,list) else payload['records']);events=source/'r1_data/ordinary_campaign_events.json'
 if events.exists():rows+=read(events)['records']
 grouped={};excluded=collections.Counter();decisions=[]
 for i,r in enumerate(rows):
  if r.get('scenario_only') is True:
   excluded['conditional_rate_scenario_not_new_campaign']+=1;continue
  if r.get('history_only') is True or str(r.get('record_classification','')).startswith('HISTORICAL'):
   excluded['historical_price_version']+=1;continue
  started=str(r.get('campaign_start_date') or '')
  try:
   if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',started):raise ValueError('start date unknown')
   datetime.date.fromisoformat(started)
  except ValueError:excluded['campaign_start_date_unconfirmed']+=1;continue
  if not start<=started<=end:excluded['outside_two_calendar_months']+=1;continue
  if not r.get('campaign_name'):excluded['missing_campaign_name']+=1;continue
  group=(r['institution_name'],normalized(r['campaign_name']),r.get('campaign_start_date') or '',r.get('campaign_end_date') or '')
  ident=hashlib.sha256(json.dumps(group,ensure_ascii=False).encode()).hexdigest()[:20]
  if ident not in grouped:
   grouped[ident]=dict(id=ident,institution_name=r['institution_name'],institution_type=r['institution_type'],region=r['region'],prefecture=r['prefecture'],campaign_name=r['campaign_name'],product_type=r['product_type'],campaign_start_date=r.get('campaign_start_date'),campaign_end_date=r.get('campaign_end_date'),source_status=r.get('status'),closed=bool(r.get('campaign_end_confirmed_closed') or r.get('status')=='終了済み'),product_url=r.get('product_url') or r.get('source_url') or '',variants=[])
  g=grouped[ident]
  value=None
  for field in ['applied_rate','ranking_rate']:
   try:
    if r.get(field) not in ['',None]:value=float(r[field]);break
   except (ValueError,TypeError):pass
  if value is None:
   m=re.fullmatch(r'(?:年)?\s*(\d+(?:\.\d+)?)\s*[％%]',str(r.get('interest_rate') or ''))
   if m:value=float(m[1])
  variant=dict(term=r.get('term',''),term_months=r.get('term_months'),interest_rate=r.get('interest_rate',''),rate=value,rate_condition=r.get('rate_condition',''),eligibility=r.get('eligibility_conditions',''),amount=r.get('deposit_amount',''),review_notes=r.get('review_notes',''),comparison_eligible=r.get('ranking_eligible') is not False,record_id=r.get('campaign_record_id') or 'row:'+str(i))
  # All conditions remain available; two equal rates with different conditions
  # are separate variants, not duplicates.
  financial={k:v for k,v in variant.items() if k!='record_id'}
  if not any({k:v for k,v in z.items() if k!='record_id'}==financial for z in g['variants']):g['variants'].append(variant)
  decisions.append(dict(record_index=i,institution=r['institution_name'],campaign=r['campaign_name'],campaign_start_date=started,date_basis='CAMPAIGN_START_DATE'))
 items=sorted(grouped.values(),key=lambda x:(-datetime.date.fromisoformat(x['campaign_start_date']).toordinal(),x['institution_name'],x['campaign_name']))
 result=dict(metadata=dict(schema_version='1.1',generated_on=end,campaign_start_window_start=start,campaign_start_window_end=end,source_campaign_sha256=hashlib.sha256(blob).hexdigest(),source_record_count=len(rows),item_count=len(items),variant_count=sum(len(x['variants']) for x in items),institution_count=len({x['institution_name'] for x in items}),excluded=dict(excluded),date_policy='CAMPAIGN_START_DATE'),items=items)
 target=output/'r1_data/campaign_news.json';target.parent.mkdir(parents=True,exist_ok=True);temporary=target.with_name(target.name+'.tmp');temporary.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8');os.replace(temporary,target)
 return result,decisions
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--output',type=Path);p.add_argument('--as-of');a=p.parse_args();data,_=build(a.source,a.output,a.as_of);print(json.dumps(data['metadata'],ensure_ascii=False))
