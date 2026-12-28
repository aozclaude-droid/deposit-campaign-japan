"""Rebuild reproducible, disposable browser data. Canonical JSON is never edited."""
from pathlib import Path
import json,hashlib,re,subprocess,os

SOURCE_FILES=['analysis_rate_gap.js','analysis_rate_gap.css','campaign_all.json','r1_data/ordinary_campaign_events.json',
 'r1_data/base_rate_history.json','r1_data/current_default_ranking.json',
 'r1_data/deposit_analysis.json','r1_data/release_status.json',
 'app.js','base_rate_comparison.js','official_rate_authorization.js',
 'heatmap_history.js','analysis_model.js','tools/build_fast_views.py',
 'tools/build_browser_data.py','tools/select_comparison_candidates.cjs',
 'tools/compile_browser_report.cjs','deposit_data.js','web_heatmap_unified_patch.js',
 'index.html','analysis.html','analysis_fiscal.html','analysis_editorial.js','analysis_extended.js','analysis_research.js','tools/refresh_analysis_supplements.py','tools/html_indexing.py',
 'tools/maintain_browser_views.py','campaign_news.html','QUALITY_COVERAGE_DASHBOARD.html']

def fingerprint_sources(source):
    result={}
    for name in SOURCE_FILES:
        p=source/name
        if name.endswith('.json'):
            raw=json.dumps(json.loads(p.read_text('utf-8-sig')),ensure_ascii=False,separators=(',',':')).encode('utf-8')
        else:
            raw=p.read_text('utf-8-sig').replace('\r\n','\n').encode('utf-8')
        result[name]=hashlib.sha256(raw).hexdigest()
    return result

def build(source,output,history,view,omitted,pack_rows,save,index):
    dump=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode('utf-8')
    # Every field read by normalizeRecord is retained exactly, including all
    # condition text, rate components, early-end history and temporal revisions.
    js=(source/'app.js').read_text('utf-8-sig')
    body=js[js.index('function normalizeRecord('):js.index('function latestUpdateIdentity(')]
    fields=set(re.findall(r'''["']([a-z][a-z0-9_]*)["']''',body))|set(re.findall(r'record\.([a-z][a-z0-9_]*)',body))
    fields|={'campaign_end_date','campaign_end_date_basis','campaign_actual_end_date','campaign_closed_by_date','campaign_end_confirmed_closed'}
    campaigns=json.loads((source/'campaign_all.json').read_text('utf-8-sig'))
    events=json.loads((source/'r1_data/ordinary_campaign_events.json').read_text('utf-8-sig'))
    campaign_rows=campaigns['records']+events.get('records',[])
    visible=[{k:v for k,v in r.items()if k in fields}for r in campaign_rows]
    index['campaign_view']=save(pack_rows(visible),'campaign-search',len(visible))
    index['campaign_metadata']={**campaigns.get('metadata',{}),'record_count':len(visible)}
    index['canonical_campaign_count']=len(campaigns['records'])
    index['canonical_events_count']=len(events.get('records',[]))
    current=json.loads((source/'r1_data/current_default_ranking.json').read_text('utf-8-sig'))
    current_view=[{k:v for k,v in row.items()if k not in omitted or k=='source_sha256'and row.get('high_rate_source_authorization')}for row in current]
    index['current_view']=save(pack_rows(current_view),'current-rates',len(current_view))
    release=json.loads((source/'r1_data/release_status.json').read_text('utf-8-sig'))
    index['source_release_sha256']=hashlib.sha256(dump(release)).hexdigest()
    from datetime import date
    index['built_as_of']=str(release.get('published_on')or release.get('as_of_date')or release.get('updated_at')or date.today().isoformat())[:10]
    # A small file is the stable cache key; payloads are immutable hashed files.
    index_path=output/'r1_data/browser_data_index.json'
    index_path.write_bytes(dump(index))
    selection_file=output/'comparison_candidate_receipt.json'
    node=os.environ.get('NODE_BINARY','node')
    subprocess.run([node,str(Path(__file__).with_name('select_comparison_candidates.cjs')),str(source),str(index_path),str(source/'r1_data/current_default_ranking.json'),str(selection_file),index['built_as_of']],check=True)
    selection=json.loads(selection_file.read_text('utf-8'))
    ids=set(selection['record_ids']);comparison=[r for r in view if str(r.get('base_rate_record_id'))in ids]
    index['comparison_view']=save(pack_rows(comparison),'comparison-current',len(comparison))
    index['comparison_valid_from']=selection['as_of']
    index['comparison_query_terms']=selection['query_terms']
    historical_fields=set('''base_rate_record_id institution_name institution_type institution_type_normalized institution_type_raw region prefecture ranking_scope prefecture_aggregation_eligible product_label product_type product_family base_rate_role rate_percent currency tax_basis term_label term_kind term_months term_min_months term_max_months term_max_exclusive amount_band amount_band_label rate_condition eligibility_conditions record_eligible comparison_eligible reference_only comparison_category current_ranking_eligible rate_measure_type source_review_status source_url observation_date observed_at retrieved_at source_as_of_date effective_from effective_to published_valid_from published_valid_to historical_comparison_valid_to record_date_kind history_date_basis history_date_eligible supersedes_record_id supersedes_record_ids superseded_by_record_id comparison_variant_key condition_product_key comparison_verified_on comparison_tax_note historical_source_scope review_notes date_display rate_revision_date high_rate_source_authorization source_sha256 source_document_id product_url campaign_name applied_rate margin_rate rate_formula deposit_amount'''.split())
    historical=[{k:v for k,v in r.items()if k in historical_fields}for r in view]
    index['historical_comparison_view']=save(pack_rows(historical),'history-comparison',len(historical))
    # The report is structurally identical after decoding; no reaggregation.
    analysis=json.loads((source/'r1_data/deposit_analysis.json').read_text('utf-8-sig'))
    variants=[];offers=[]
    for offer in analysis['offers']:
        start=len(variants);variants.extend(offer['variants'])
        offers.append({**offer,'variants':list(range(start,len(variants)))})
    analysis_encoded={**analysis,'encoding':'dictionary-report-v2','offers':pack_rows(offers),'variants':pack_rows(variants),'normals':pack_rows(analysis['normals'])}
    index['analysis_view']=save(analysis_encoded,'analysis-report',len(analysis['offers'])+len(analysis['normals']))
    index['analysis_metadata']=analysis['metadata']
    from refresh_analysis_supplements import refresh,FILES as SUPPLEMENTS
    supplement_receipt=refresh(source,output,history)
    index['analysis_supplement_fingerprints']={n:hashlib.sha256(dump(json.loads((output/n).read_text('utf-8-sig')))).hexdigest()for n in SUPPLEMENTS}
    index['browser_view_version']=2
    index['source_fingerprints']=fingerprint_sources(source)
    # Keep a receipt outside publication assets for reproducibility and review.
    return {'analysis_supplements':supplement_receipt,'campaign_search_records':len(visible),'campaign_search_bytes':index['campaign_view']['bytes'],
        'comparison_records':len(comparison),'comparison_bytes':index['comparison_view']['bytes'],
        'current_rows':len(current),'current_bytes':index['current_view']['bytes'],
        'report_bytes':index['analysis_view']['bytes'],'historical_comparison_bytes':index['historical_comparison_view']['bytes'],'selection_verification':selection,
        'campaign_projection_fields':sorted(fields),'canonical_campaign_sha256':hashlib.sha256((source/'campaign_all.json').read_bytes()).hexdigest()}
