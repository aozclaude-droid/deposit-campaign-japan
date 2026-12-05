"""Build a lightweight, publication-dated campaign view. Never edit canonical data."""
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode,unquote
import json,hashlib,re,datetime,calendar,argparse,collections,os,unicodedata,difflib
def normalized(value):return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',str(value or '')).lower())
def product_match(r,e):
 if e['date_basis']!='OFFICIAL_DATED_NEWS_LINK':return True
 name=normalized(r['campaign_name']);bank=normalized(r['institution_name']);quote=normalized(e.get('evidence_quote',''))
 if bank:name=name.replace(bank,'')
 # A common landing page can serve many products. A date attached to another
 # product, a normal-rate update or a festival is not the campaign publication.
 boiler=r'202[0-9]|定期預金|定期貯金|定期積金|キャンペーン|特別金利|特別|定期|預金|貯金|積金|年金|金利|上乗せ|コース|プラン|窓口|ネットバンク|インターネット|atm|ib|組合員限定|限定|法人向け|個人向け|取扱開始|発売|お知らせ|ご案内|実施|について'
 core=re.sub(boiler,'',name)
 if len(core)>=4:
  common=difflib.SequenceMatcher(None,core,quote,autojunk=False).find_longest_match().size
  if common<min(5,len(core)):return False
 elif re.search('金利一覧|手数料|金利表|通常金利',quote):return False
 # A heading containing only a recruitment date range is not a news dateline.
 if re.search(r'対象期間|募集期間|取扱期間|開催期間|キャンペーン期間|預入可能期間',e.get('evidence_quote','')):return False
 return True
def key(url):
 s=urlsplit(str(url or '').strip());qs=[(k,v) for k,v in parse_qsl(s.query,keep_blank_values=True) if not re.match(r'^(?:utm_|intcid|lid$|tmid$|_ga$|fbclid$)',k,re.I)];return urlunsplit(('',s.netloc.lower().removeprefix('www.'),unquote(s.path).rstrip('/') or '/',urlencode(sorted(qs)),''))
def cutoff(day):
 m=day.year*12+day.month-1-2;y,m=divmod(m,12);m+=1;return datetime.date(y,m,min(day.day,calendar.monthrange(y,m)[1]))
def build(source,output=None,as_of=None):
 source=Path(source);output=Path(output or source);today=datetime.date.fromisoformat(as_of) if as_of else datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date();start=cutoff(today).isoformat();end=today.isoformat();read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'));blob=(source/'campaign_all.json').read_bytes();payload=json.loads(blob);rows=list(payload if isinstance(payload,list) else payload['records']);events=source/'r1_data/ordinary_campaign_events.json'
 if events.exists():rows+=read(events)['records']
 datepath=source/'r1_data/campaign_publication_dates.json';dates=read(datepath) if datepath.exists() else {'entries':[]};by=collections.defaultdict(list)
 for e in dates['entries']:by[(e['institution_name'],key(e['target_url']))].append(e)
 grouped={};excluded=collections.Counter();decisions=[]
 labels={'EXPLICIT_RECORD_PUBLICATION_DATE':'収録済みの明示公表日','OFFICIAL_DATED_NEWS_LINK':'公式お知らせ一覧の公表日','OFFICIAL_PUBLISHED_METADATA':'公式記事の公表日','OFFICIAL_RELEASE_HEADER':'公式発表資料の発表日'}
 for i,r in enumerate(rows):
  if r.get('history_only') is True or str(r.get('record_classification','')).startswith('HISTORICAL'):
   excluded['historical_price_version']+=1;continue
  pub=None;ev=None
  # Closure announcement, retrieval, CMS-created and rate-effective dates are
  # intentionally not publication dates for a new campaign.
  explicit=[str(r.get(k) or '')[:10] for k in ['announced_on','announcement_date','campaign_announcement_date'] if re.fullmatch(r'\d{4}-\d{2}-\d{2}',str(r.get(k) or '')[:10])]
  if explicit:
   pub=min(explicit);ev=dict(date_basis='EXPLICIT_RECORD_PUBLICATION_DATE',evidence_url=r.get('announcement_source_url') or r.get('product_url',''),evidence_quote='収録明細に明示された商品公表日。募集開始日や終了告知日とは別。')
  else:
   es=by.get((r['institution_name'],key(r.get('product_url') or r.get('source_url'))),[])
   # Avoid announcing an already-ended old season from a reused URL.
   es=[e for e in es if (not r.get('campaign_end_date') or e['publication_date']<=r['campaign_end_date']) and product_match(r,e)]
   if es:
    # Earliest official announcement, not the most recent repost or notice.
    ev=min(es,key=lambda e:(e['publication_date'],e['date_basis']));pub=ev['publication_date']
  if not pub:excluded['publication_date_unconfirmed']+=1;continue
  if not start<=pub<=end:excluded['outside_two_calendar_months']+=1;continue
  # The date of a general product/news index cannot date all its product rows.
  if not r.get('campaign_name'):excluded['missing_campaign_name']+=1;continue
  group=(r['institution_name'],normalized(r['campaign_name']),r.get('campaign_start_date') or '',r.get('campaign_end_date') or '')
  ident=hashlib.sha256(json.dumps(group,ensure_ascii=False).encode()).hexdigest()[:20]
  if ident not in grouped:
   grouped[ident]=dict(id=ident,institution_name=r['institution_name'],institution_type=r['institution_type'],region=r['region'],prefecture=r['prefecture'],campaign_name=r['campaign_name'],product_type=r['product_type'],campaign_start_date=r.get('campaign_start_date'),campaign_end_date=r.get('campaign_end_date'),source_status=r.get('status'),closed=bool(r.get('campaign_end_confirmed_closed')),published_on=pub,publication_evidence={k:ev.get(k) for k in ['evidence_url','evidence_quote','date_basis','source_sha256']},product_url=r.get('product_url') or r.get('source_url') or '',variants=[])
   grouped[ident]['publication_evidence']['date_basis_label']=labels.get(ev['date_basis'],'公式公表日')
  g=grouped[ident]
  if pub<g['published_on']:
   g['published_on']=pub;g['publication_evidence']={k:ev.get(k) for k in ['evidence_url','evidence_quote','date_basis','source_sha256']};g['publication_evidence']['date_basis_label']=labels.get(ev['date_basis'],'公式公表日')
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
  decisions.append(dict(record_index=i,institution=r['institution_name'],campaign=r['campaign_name'],published_on=pub,evidence=ev))
 items=sorted(grouped.values(),key=lambda x:(-datetime.date.fromisoformat(x['published_on']).toordinal(),x['institution_name'],x['campaign_name']))
 result=dict(metadata=dict(schema_version='1.0',generated_on=end,publication_window_start=start,publication_window_end=end,source_campaign_sha256=hashlib.sha256(blob).hexdigest(),source_record_count=len(rows),item_count=len(items),variant_count=sum(len(x['variants']) for x in items),institution_count=len({x['institution_name'] for x in items}),excluded=dict(excluded),date_policy='EXPLICIT_OFFICIAL_PUBLICATION_ONLY'),items=items)
 target=output/'r1_data/campaign_news.json';target.parent.mkdir(parents=True,exist_ok=True);temporary=target.with_name(target.name+'.tmp');temporary.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8');os.replace(temporary,target)
 return result,decisions
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--output',type=Path);p.add_argument('--as-of');a=p.parse_args();data,_=build(a.source,a.output,a.as_of);print(json.dumps(data['metadata'],ensure_ascii=False))
