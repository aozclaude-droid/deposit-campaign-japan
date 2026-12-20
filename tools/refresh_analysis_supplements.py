"""Refresh report classifications from stored, verified financial records only.

Prior editorial decisions and interest examples are retained; no official-source
verification date is advanced merely because this projection was regenerated.
"""
from pathlib import Path
import json,re,unicodedata,hashlib,collections,datetime,copy,argparse

FILES=['analysis_research.json','analysis_themes.json','analysis_fiscal_children.json','analysis_fiscal_children_audit.json']
def norm(x):return re.sub(r'\s+','',unicodedata.normalize('NFKC',str(x or'')))
def text(x):return ''if x is None else str(x)
def flag(x):return x is True or x in ['1','true',1]
def iso(x):
    s=text(x)[:10]
    try:return datetime.date.fromisoformat(s).isoformat()
    except ValueError:return ''
def end(r):return iso(r.get('campaign_end_date'))if r.get('campaign_end_date_basis')=='PLANNED_SCHEDULE_END'else iso(r.get('campaign_actual_end_date')or r.get('campaign_closed_by_date')or r.get('campaign_end_date'))
def key(bank,name,start,to):return (norm(bank),norm(name),start or'',to or'')
def offerkey(o):return '\x1f'.join([o['bank'],o['name'],o['start']or'',o['end']or''])
def digest(x):return hashlib.sha256(json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def visible(r):return not((r.get('history_only')and not r.get('preserve_historical_analytics'))or r.get('requires_foreign_currency_deposit')is True or r.get('tax_basis')=='AFTER_TAX'or r.get('currency')and r['currency']not in ['JPY','YEN','円'])
def money_rate(r):
    n=r.get('applied_rate',r.get('rate_percent'))
    try:
        if n not in [None,'']:return float(n)
    except (ValueError,TypeError):pass
    raw=unicodedata.normalize('NFKC',text(r.get('interest_rate')))
    if re.search(r'[+←]|上乗せ|税引後|店頭',raw):return None
    m=re.findall(r'(\d+(?:\.\d+)?)\s*%',raw)
    return float(m[0])if len(m)==1 else None

def audience(r,name,elig,cond,kind,donor_names):
    n=norm(name);e=norm(elig);s=n+e+norm(cond);donor=(norm(r.get('institution_name')),n)in donor_names or bool(re.search('寄付型|寄附型|(?:銀行|当行|当庫).{0,12}(?:負担|寄付|寄附)',norm(cond))and re.search('応援|寄付|寄附|病院',n))
    child_name=bool(re.search('子ども|こども|子供|キッズ|お年玉|学資',n))
    if re.search('年金.{0,8}ジュニア|ジュニア.{0,8}年金',s):cat='excluded'
    elif re.search('(?:親権者|保護者|親)(?:本人)?名義|祖父母|(?:子|子供|子ども|児童).{0,8}(?:養育|扶養|持つ)|(?:子|子供|子ども).{0,12}(?:がいる|いらっしゃる)',e):cat='parent'
    elif re.search('限定(?:ではない|はない)|子ども/保護者限定はない|本人限定口座ではない',e):cat='support'if donor else'excluded'
    elif donor:cat='support'
    elif kind=='normal'and r.get('base_rate_role')=='STANDARD_BASE_RATE'and not child_name:cat='excluded'
    elif re.search('未成年.{0,8}(?:除く|対象外|不可)|18歳以上|20歳以上',e)and not re.search('子を|子が|お子|養育|扶養',e):cat='excluded'
    elif re.search('児童手当|こどもNISA|教育費',s)and not child_name:cat='linked'
    elif (child_name or re.search('18歳未満(?:の個人)?(?:に限|限定)|^.{0,12}18歳未満の(?:個人|方)',e))and re.search('子ども本人|子供本人|こども本人|子ども名義|子供名義|子名義|未成年本人|17歳以下|18歳未満|18歳以下|0[～~〜-]17歳',e):cat='child'
    elif re.search('誤認しない|誤分類しない|限定ではない|限定はない|未成年.{0,12}手続|未成年.{0,12}親権者',s)and not child_name:cat='excluded'
    elif re.search('児童手当|こどもNISA|教育費',s):cat='linked'
    else:cat='unclear'
    return cat,'収録条件による再分類。保護者による手続きと預金名義を区別し、名義を確定できないものは未確定欄へ。'

def refresh(source,output,history=None):
    source=Path(source);output=Path(output);output.mkdir(parents=True,exist_ok=True)
    read=lambda n:json.loads((source/n).read_text('utf-8-sig'))
    raw=read('campaign_all.json')['records'];events=read('r1_data/ordinary_campaign_events.json')['records'];report=read('r1_data/deposit_analysis.json');asof=report['metadata']['asOf'];release=report['metadata']['releaseVersion']
    if history is None:
        manifest=read('r1_data/base_rate_history.json');history=[]
        for part in manifest['parts']:history.extend(read('r1_data/'+part['path']))
    feature=lambda n:json.loads(((output/n)if(output/n).exists()else(source/n)).read_text('utf-8-sig'))
    research=feature(FILES[0]);themes=feature(FILES[1]);children=feature(FILES[2]);audit=feature(FILES[3]);old_groups={g['group']:g for g in audit['groups']}
    meta={r['bank']:(r['type'],r['region'])for r in report['normals']+report['offers']}
    grouped=collections.defaultdict(list)
    for r in raw:
        if visible(r):grouped[key(r.get('institution_name'),r.get('campaign_name'),iso(r.get('campaign_start_date')),end(r))].append(r)
    products={}
    for o in report['offers']:
        rs=grouped.get(key(o['bank'],o['name'],o['start'],o['end']),[]);types=sorted({r.get('product_type','')for r in rs if r.get('product_type')})
        installment=any(re.search('積金',text(r.get('product_type')))or re.search('定期積金|積立定期|積立式定期|自動積立',text(r.get('campaign_name')))or re.search('INSTALLMENT|PERIODIC',text(r.get('cash_flow_type')))or'INSTALLMENT'in text(r.get('rate_measure_type'))for r in rs)
        products[offerkey(o)]={'types':types,'termDeposit':bool(set(types)&{'定期預金','定期貯金'})and not installment,'classificationBasis':'収録商品の商品区分・払込方式（積金・積立を分離）'}
        if not rs:products[offerkey(o)]['classificationBasis']='対応明細なし・推測で定期へ含めない'
    previous_missing=sum(offerkey(o)not in research.get('products',{})for o in report['offers']);research['products']=products;research['metadata']['productClassificationSourceRelease']=release;research['metadata']['campaignClosureIntegratedOn']=asof;research['metadata']['closureDatePrecisionNote']='早期終了事例は実終了日と当初予定日を確認できたもの。終了確認日のみ判明した商品と区別し、募集額到達・早期終了予定の条項だけでは事例へ追加しない。'
    # Only affirmative product/condition evidence; generic review instructions
    # containing the word "donation" are not product evidence.
    affirmative=[];excluded=[];donors={}
    known={(norm(d['bank']),norm(n),d['start'])for d in research['donations']for n in d.get('aliases',[d['name']])}
    for o in report['offers']:
        if o['start']>asof:continue
        sentences=[o['name']]+[s.strip()for v in o['variants']for s in re.split('[。\n;；]',text(v.get('eligibility'))+'。'+text(v.get('rateCondition')))if s.strip()]
        hits=[s for s in sentences if re.search('寄付|寄附|寄贈|義援|募金',s)]
        if not hits:continue
        evid=[]
        for s in hits:
            if re.search('捏造|混同しない|別活動|他商品の|原本未掲載|金利非掲載',s):continue
            if s==o['name']and re.search('寄付|寄附|寄贈|義援',s):evid.append(s);continue
            if re.search(r'(?:寄付|寄附|寄贈).{0,22}(?:負担|[0-9０-９]|％|%)|(?:負担|相当|[0-9０-９](?:％|%)).{0,30}(?:寄付|寄附|寄贈)|(?:銀行|当行|金庫|当庫|JA|ＪＡ|組合|信金中金|信金中央金庫).{0,18}(?:寄付|寄附|寄贈)',s):evid.append(s)
        if not evid and(norm(o['bank']),norm(o['name']),o['start'])in known:evid=hits
        urls=list(dict.fromkeys(v['url']for v in o['variants']if re.match('https?://',text(v.get('url')))))
        if not evid or not urls:excluded.append({'id':o['id'],'bank':o['bank'],'name':o['name'],'decision':'EXCLUDED','reason':'当該商品の具体的な寄付条件又は公式URLを確認できない'});continue
        # A single official advertisement/period can contain several named
        # courses. Keep every alias/rate but count the advertisement once.
        k=(o['bank'],o['start'],o['end'],urls[0]);d=donors.setdefault(k,{'id':'donation-'+digest(k)[:14],'sourceIds':[],'bank':o['bank'],'type':o['type'],'region':o['region'],'name':o['name'],'aliases':[],'start':o['start'],'end':o['end'],'theme':'','funding':'','conditional':False,'product':'','evidence':'','urls':[],'rates':[]})
        d['sourceIds'].append(o['id']);d['aliases'].append(o['name']);d['urls']+=urls;d['rates']+=[v['raw']for v in o['variants']if v.get('raw')];d['evidence']+='。'.join(evid)+'。'
    for d in donors.values():
        t=' '.join(d['aliases'])+' '+d['evidence'];d['aliases']=list(dict.fromkeys(d['aliases']));d['urls']=list(dict.fromkeys(d['urls']));d['rates']=list(dict.fromkeys(d['rates']));d['evidence']=d['evidence'][:1200]
        d['theme']='子ども・子育て'if re.search('こども|子ども|子供|子育て|小児',t)else'復興・災害'if re.search('復興|被災|義援|地震',t)else'スポーツ'if re.search('チーム|スポーツ|FC|トリニータ|ヴォルティス|サンフレッチェ|ガンバロウズ|マラソン|シャルム|Belle|ファジアーノ|ヴェルディ',t)else'環境'if re.search('環境|エコ|SDGs|ＳＤＧｓ|森林',t)else'地域・社会貢献'
        d['funding']='預金者の利息の一部'if re.search('(?:税引後)?利息の.{0,20}(?:寄付|寄附|助成)|(?:利息|金利).{0,8}から.{0,10}(?:寄付|寄附)',t)else'選択型・条件付き（原文参照）'if re.search('寄付.{0,12}選択|選択.{0,12}寄付',t)else'金融機関等が負担'if re.search('負担|当行|当庫|JAバンク|信金中央金庫|信金中金|銀行が|金庫が|JAが',t)else'負担主体は原本参照';d['conditional']='選択型'in d['funding'];d['product']='積金・積立'if re.search('積金|積立',' '.join(d['aliases']))else'定期預金・貯金'
    research['donations']=sorted(donors.values(),key=lambda d:(d['start'],d['bank'],d['name']))
    donor_names={(norm(d['bank']),norm(n))for d in research['donations']for n in d['aliases']}
    # Preserve reviewed examples and add only actual-end + original-plan pairs.
    cases=copy.deepcopy(research['closures']);existing={(b,c['start'],c['actualEnd'])for c in cases for b in c['banks']};closure_groups={}
    for r in raw:
        start=iso(r.get('campaign_start_date'));actual=iso(r.get('campaign_actual_end_date'));planned=iso(r.get('campaign_planned_end_date'));bank=r.get('institution_name','');url=r.get('campaign_end_source_url')
        if not visible(r)or not(start and actual and planned and start<=actual<planned and '2026-04-01'<=actual<=asof and url)or(bank,start,actual)in existing:continue
        k=(bank,start,actual,planned,url);closure_groups.setdefault(k,[]).append(r)
    for k,rs in closure_groups.items():
        bank,start,actual,planned,url=k;first=rs[0];reason=first.get('campaign_end_reason')or'実終了日と当初予定日を公式資料に基づき収録';typ,region=meta.get(bank,(first.get('institution_type',''),first.get('region','')))
        cases.append(dict(id='closure-'+digest(k)[:14],banks=[bank],type=typ,region=region,name=first['campaign_name'],start=start,plannedEnd=planned,actualEnd=actual,announced=first.get('campaign_end_announcement_date'),reason=reason,target=None,targetNote='募集枠は販売実績と区別。自動で金額を推定しない。',rates='／'.join(dict.fromkeys(text(r.get('term'))+' '+text(r.get('interest_rate'))for r in rs)),sourceStart=first.get('product_url',''),sourceEnd=url,note='保存済み公式資料の終了情報を集約。募集額到達時に終了するという予定条項だけでは採用しない。',offerKeys=[offerkey(dict(bank=bank,name=r['campaign_name'],start=start,end=actual))for r in rs]))
    for c in cases:
        day=lambda x:datetime.date.fromisoformat(x)
        c['actualDays']=(day(c['actualEnd'])-day(c['start'])).days+1;c['plannedDays']=(day(c['plannedEnd'])-day(c['start'])).days+1;c['daysEarly']=(day(c['plannedEnd'])-day(c['actualEnd'])).days
        c['reasonClass']='募集額到達見込み'if re.search('到達見込',c['reason'])else'募集額到達'if re.search('(?:募集|預入).{0,20}(?:到達|達した|達し)|完売',c['reason'])and not re.search('到達.{0,12}(?:推測しない|誤認しない|確認できない)',c['reason'])else'その他・理由の詳細は原文参照'
    research['closures']=cases;research['metadata'].update(asOf=asof,createdAt=asof,sourceRelease=release,donationScope='収録済みの2023年以降の募集開始商品。終了済みも含む。当該商品の寄付の具体的記載と公式URLがあるもの。共通広告・募集期間の条件違いは統合。市場の全商品を網羅する統計ではない。',closureScope=f'公式の実終了日と当初予定日を収録した{len(cases)}企画。募集額到達の予定条項だけでは採用しない。',donationExclusions=excluded,productClassificationCount=len(products))
    # Reconcile the complete children ledger, preserving prior reviewed
    # decisions by stable record ID (or verified campaign index + bank/name).
    old_ids={(r['source'],str(r['recordId'])):r for r in audit['records']if r.get('recordId')};old_keys={r['key']:r for r in audit['records']};records=[];next_group=max(g['group']for g in audit['groups'])+1;new_groups={};labels=audit['metadata']['labels']
    child_re=re.compile('子ども|こども|子供|キッズ|ジュニア|児童|子育て|育児|未成年|17歳以下|18歳未満|18歳以下|教育積|学資|お年玉')
    sources=[('campaign',raw),('event',events),('normal',history)]
    for source_kind,rs in sources:
        for i,r in enumerate(rs):
            bank=text(r.get('institution_name'));name=text(r.get('campaign_name')or r.get('product_label'));url=text(r.get('product_url')or r.get('source_url'));term=text(r.get('term')or r.get('term_label'));amount=text(r.get('deposit_amount')or r.get('amount_band_label')or r.get('amount_band'));elig=text(r.get('eligibility_conditions'));cond=text(r.get('rate_condition'));rate=text(r.get('interest_rate')if source_kind!='normal'else r.get('rate_percent'));rid=text(r.get('base_rate_record_id')if source_kind=='normal'else r.get('campaign_record_id'));sk='normal'if source_kind=='normal'else'campaign';old=old_ids.get((sk,rid))if rid else None
            if old is None:
                candidate=old_keys.get(source_kind+':'+str(i))
                if candidate and candidate['bank']==bank and norm(candidate['name'])==norm(name):old=candidate
            s=unicodedata.normalize('NFKC',name+' '+elig+' '+cond)
            if old is None and not child_re.search(s):continue
            if old:row=copy.deepcopy(old)
            else:
                gkey=(sk,bank,norm(name),url,iso(r.get('campaign_start_date')))
                if gkey not in new_groups:new_groups[gkey]=next_group;next_group+=1
                group=new_groups[gkey]
                row=dict(key=source_kind+':'+(rid or str(i)),group=group,programKey='P'+str(group),source=sk,classificationBasis='STORED_CONDITIONS_RULES',simulation={'result':None,'reason':'金額・年限・名義の対応を確認できた紹介例以外は、上限を推定して利息試算しない。'})
            if row.get('classificationBasis')=='STORED_CONDITIONS_RULES':
                cat,why=audience(r,name,elig,cond,source_kind,donor_names);row.update(category=cat,categoryLabel=labels[cat],classificationReason=why)
            numeric=money_rate(r)
            if old and any([norm(old.get('rate'))!=norm(rate),norm(old.get('amount'))!=norm(amount),norm(old.get('term'))!=norm(term)]):row['simulation']={'result':None,'reason':'金利・金額・年限の収録条件が更新されたため、旧試算を新条件へ転用しない。'}
            typ,reg=meta.get(bank,(r.get('institution_type_normalized')or r.get('institution_type')or'',r.get('region','')))
            start=iso(r.get('campaign_start_date'))if sk=='campaign'else'';to=end(r)if sk=='campaign'else'';observed=iso(r.get('observation_date')or r.get('source_as_of_date'))if sk=='normal'else'';historical=any(flag(r.get(k))for k in ['history_only','historical_only','reference_only'])
            latest=not historical and(flag(r.get('current_ranking_eligible'))or re.match('^CURRENT_',text(r.get('comparison_category'))))if sk=='normal'else not historical
            period=('normal'if latest else'history')if sk=='normal'else'history'if historical or to and to<'2026-04-01'else'unknown'if not start else'planned'if start>asof else'fiscal'if start>='2026-04-01'else'carry'
            row.update(bank=bank,name=name,url=url,type=typ,region=reg,prefecture=r.get('prefecture',''),start=start,end=to,observedOn=observed,dateKind=r.get('record_date_kind')or'CAMPAIGN_START',effectiveFrom=iso(r.get('effective_from')),term=term,termMonths=r.get('term_months')or(row.get('termMonths')if old and norm(old.get('term'))==norm(term)else None),product=r.get('product_type')or r.get('product_family',''),rate=rate,numericRate=numeric,rateKind=row.get('rateKind','applied')if numeric is not None else'formula',amount=amount,eligibility=elig,rateCondition=cond,formula=r.get('rate_formula',''),referenceOnly=flag(r.get('reference_only')),historicalOnly=historical,review=r.get('review_notes',''),recordId=rid,storedType=r.get('institution_type')or r.get('institution_type_raw',''),storedRegion=r.get('region',''),period=period,isLatest=bool(latest),sourceDataRefreshedOn=asof)
            records.append(row)
    # Keep individually reviewed source-document supplements as explicitly dated examples.
    audit['records']=records;by_group=collections.defaultdict(list)
    for r in records:by_group[r['group']].append(r)
    audit['groups']=[dict(group=g,source=rs[0]['source'],bank=rs[0]['bank'],name=rs[0]['name'],category=rs[0]['category'],reason=rs[0]['classificationReason'],rowKeys=[r['key']for r in rs],canonical=old_groups.get(g,{}).get('canonical',g))for g,rs in sorted(by_group.items())]
    summary=dict(scanned=len(raw)+len(events)+len(history),campaignScanned=len(raw)+len(events),normalScanned=len(history),campaignEventsScanned=len(events),candidates=len(records),candidateGroups=len(by_group),classified=len(records),unclassified=0,documentSupplements=len(audit.get('supplementalRecords',[])),byCategory=dict(collections.Counter(r['category']for r in records)),byPeriod=dict(collections.Counter(r['period']for r in records)),candidateInstitutions=len({r['bank']for r in records}))
    notes=audit['metadata']['methodNotes'];notes[0]=f'全{summary["scanned"]:,}明細を再検索。既存の個別判読結果は原明細の識別キーで引き継ぎ、新規候補は対象年齢・名義・条件から分類。名義未確定は別欄。公式サイトの全先再取得を意味しない。'
    audit['metadata'].update(dataAsOf=asof,releaseVersion=release,revision=asof.replace('-','')+'-refresh',summary=summary)
    # Refresh temporal scope while retaining the actual official review dates,
    # confirmed caps and documented tax/day assumptions of the curated examples.
    for feature in [themes,children]:feature['metadata'].update(dataAsOf=asof,sourceDataRefreshedOn=asof,sourceRelease=release,releaseVersion=release)
    for feature,name in [(research,FILES[0]),(themes,FILES[1]),(children,FILES[2]),(audit,FILES[3])]:
        (output/name).write_text(json.dumps(feature,ensure_ascii=False,indent=2)+'\n','utf-8')
    receipt={'asOf':asof,'offers':len(report['offers']),'productClassifications':len(products),'missingProductMappingsRepaired':previous_missing,'donationPrograms':len(donors),'earlyClosureExamples':len(cases),'childrenAudit':summary,'curatedOfficialReviewDatesPreserved':True}
    return receipt

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();print(json.dumps(refresh(a.source,a.output),ensure_ascii=False))
