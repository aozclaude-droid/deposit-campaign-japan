/* Historical heatmap selection. Canonical records are never mutated. */
(function(root){'use strict';
 const text=v=>String(v??'').trim(),iso=v=>/^\d{4}-\d{2}-\d{2}/.test(text(v))?text(v).slice(0,10):'',flag=v=>v===true||v==='true'||v==='1',no=v=>v===false||v==='false'||v==='0',today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date());
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 const numeric=v=>text(v)!==''&&Number.isFinite(Number(v))?Number(v):null;
 const allowedHistory=/^(?:CURRENT_STANDARD|CURRENT_CONDITIONAL|FUTURE_PUBLISHED_RATE|HISTORICAL(?:_REPLACED|_VERIFIED_ORIGINAL|_SOURCE_RECONCILED|_VERIFIED_OLDER_AMOUNT_TIER|_SOURCE_RECHECKED|_EXPLICIT_VALIDITY_EXPIRED|_SOURCE_RECONFIRMED_BY_USER_PRINT|_DATED_REVISION_NOTICE|_SUPERSEDED|_CONDITION_MATRIX_REPLACED)?)$/;
 function dateInfo(r){
  const observed=iso(r.observation_date||r.observed_at||r.retrieved_at),kind=text(r.record_date_kind),basis=text(r.history_date_basis),effective=iso(r.published_valid_from||r.effective_from);
  if(effective&&!/OBSERVATION|CAPTURE/.test(kind+' '+basis))return{date:effective,kind:kind||'EFFECTIVE_DATE'};
  if(observed)return{date:effective&&effective>observed?effective:observed,kind:'OBSERVATION'};
  const published=iso(r.source_as_of_date);return{date:effective||published,kind:effective?'EFFECTIVE_DATE':'PUBLISHED_REFERENCE_DATE'};
 }
 function eligible(r){
  if(!r||text(r.record_eligible)==='0'||text(r.comparison_eligible)==='0')return false;
  if(r.comparison_category&&!allowedHistory.test(r.comparison_category))return false;
  if(flag(r.reference_only)&&!/^HISTORICAL/.test(r.comparison_category||''))return false;
  if(text(r.history_date_eligible)==='0'&&r.record_date_kind!=='OBSERVATION')return false;
  if(r.currency&&!/^(JPY|YEN|円)$/i.test(r.currency))return false;
  if(r.tax_basis==='AFTER_TAX'||/YIELD|EQUIVALENT|COMPONENT/.test(r.rate_measure_type||''))return false;
  if(/CORPORATE|EXCLUDED|REVIEW_REQUIRED|CLOSED_PRODUCT|RENEWAL/.test(r.base_rate_role||''))return false;
  if(r.base_rate_role==='PRE_REVISION_REFERENCE'&&!iso(r.effective_from)&&!iso(r.effective_to))return false;
  if(/MIGRATED_FROM_CAMPAIGN/.test(r.source_review_status||'')&&!r.comparison_category)return false;
  if(/\/rates\/gaika\/|rate_foreign_currency_deposit/i.test(r.source_url||''))return false;
  const n=numeric(r.rate_percent);return n!==null&&n>=0&&n<=10&&/^(ORDINARY_DEPOSIT|STANDARD_TERM|SUPER_TERM|LARGE_TERM|COMPOUND_TERM|TIME_DEPOSIT)$/.test(r.product_family||'');
 }
 const indexes=new WeakMap();
 function index(rows){if(indexes.has(rows))return indexes.get(rows);const byId=new Map(rows.map(r=>[text(r.base_rate_record_id),r])),successors=new Map();for(const r of rows)for(const id of [r.supersedes_record_id,...(Array.isArray(r.supersedes_record_ids)?r.supersedes_record_ids:[])].filter(Boolean)){if(!successors.has(text(id)))successors.set(text(id),[]);successors.get(text(id)).push(r);}const value={byId,successors};indexes.set(rows,value);return value;}
 function cleanAt(rows,asOf){
  const ix=index(rows),candidates=[],stats={date:asOf,undated:0,after_date:0,excluded:0,expired:0,superseded:0};
  for(const r of rows){if(!eligible(r)){stats.excluded++;continue;}const info=dateInfo(r);if(!valid(info.date)){stats.undated++;continue;}if(info.date>asOf){stats.after_date++;continue;}const to=iso(r.historical_comparison_valid_to||r.published_valid_to||r.effective_to);if(to&&to<asOf){stats.expired++;continue;}
   // A newer observation ends the old comparison only from its own evidence date.
   const currentReplacement=ix.byId.get(text(r.superseded_by_record_id));
   if(currentReplacement&&eligible(currentReplacement)&&valid(dateInfo(currentReplacement).date)&&dateInfo(currentReplacement).date<=asOf){stats.superseded++;continue;}
   const replacements=ix.successors.get(text(r.base_rate_record_id))||[];const superseded=replacements.some(next=>{
    const nextDate=dateInfo(next).date,explicit=iso(next.published_valid_from||next.effective_from),sameProduct=next.institution_name===r.institution_name&&next.product_family===r.product_family&&String(next.term_months||'')===String(r.term_months||'');
    const correction=/RECLASS|CORRECT|FIX|訂正|誤抽出|誤登録/.test([next.base_rate_record_id,next.source_review_status,next.comparison_reason,next.review_notes].join(' '));
    return !(eligible(next)&&explicit&&explicit===nextDate&&explicit>asOf&&explicit>info.date&&sameProduct&&!correction);
   });if(superseded){stats.superseded++;continue;}
   const standard=/STANDARD_BASE_RATE|PRE_REVISION_REFERENCE/.test(r.base_rate_role||'')&&!/CONDITIONAL/.test(r.base_rate_role||'');
   candidates.push({...r,effective_from:info.date,source_as_of_date:info.date,record_date_kind:info.kind,reference_only:false,comparison_category:standard?'CURRENT_STANDARD':'CURRENT_CONDITIONAL',base_rate_role:standard?'STANDARD_BASE_RATE':r.base_rate_role,comparison_eligible:'1',_historical_source_category:r.comparison_category||'',_historical_source_date:info.date,_historical_as_of:asOf});
  }
  // A newly captured version of the same source replaces its older table,
  // including renamed condition labels. Do not keep an old high-rate column.
  const sourceKey=r=>[r.institution_name,r.product_family,text(r.source_url).split('#')[0]].join('|'),latest=new Map();
  // A verified product-only re-extraction cannot erase other rows of the same full table.
  // Its quote is retained until a later complete table observation supersedes it.
  const partial=r=>r.historical_source_scope==='PARTIAL_PRODUCT_REEXTRACTION';
  for(const r of candidates){if(partial(r))continue;const k=sourceKey(r);if(!latest.has(k)||r._historical_source_date>latest.get(k))latest.set(k,r._historical_source_date);}
  return{candidates:candidates.filter(r=>!r.source_url||(partial(r)?r._historical_source_date>=(latest.get(sourceKey(r))||''):r._historical_source_date===latest.get(sourceKey(r)))),stats};
 }
 function select(rows,options){const prepared=cleanAt(rows,options.asOf),selected=root.DepositRateComparison.select(prepared.candidates,{family:options.family,basis:options.basis,termMonths:options.termMonths,today:options.asOf});return{rows:selected,stats:{...prepared.stats,selected_institutions:selected.length}};}
 function campaignAt(r,asOf,parseRate){
  const t=r._temporal||r,start=iso(r.original_campaign_start_date||t.campaign_start_date||r.campaign_start_date),rateFrom=iso(r.rate_effective_from||r.rate_confirmed_from||t.rate_revision_date),rateTo=iso(r.rate_valid_to),replaced=iso(t.period_version_replaced_on);
  if(!start)return{status:'要確認',reason:'開始日不明'};
  if(r.customer_type==='CORPORATE'||r.individual_comparison_eligible===false||r.individual_comparison_eligible==='false')return{status:'対象外',reason:'法人等の個人比較対象外'};
  if(r.term_kind==='CUSTOM')return{status:'対象外',reason:'満期日指定を固定年限として比較しない'};
  if(r.currency&&!/^(JPY|YEN|円|円貨)$/i.test(r.currency)||r.tax_basis==='AFTER_TAX'||Number(r.renewal_stage||1)>1)return{status:'対象外',reason:'円貨の初回適用金利ではない'};
  if(/NORMAL_|RENEWAL|HISTORICAL_NORMAL/.test(r.record_classification||''))return{status:'要確認',reason:'通常金利・継続専用'};
  if(r.history_only&&!flag(r.preserve_historical_analytics))return{status:'要確認',reason:'過去条件の比較未承認'};
  if(r.history_only&&/誤登録|誤抽出|混同|訂正|包括明細|条件訂正|重複/.test(t.history_disposition_reason||''))return{status:'要確認',reason:'旧条件の訂正履歴'};
  if(rateFrom&&rateFrom>asOf||rateTo&&rateTo<asOf||replaced&&replaced<=asOf)return{status:'対象外',reason:'金利版の適用期間外'};
  if(!rateFrom&&/OBSERV|UNKNOWN/.test(r.rate_date_basis||'')){const confirmed=iso(r.source_reviewed_on);if(!confirmed||confirmed>asOf)return{status:'要確認',reason:'金利改定日不明・取得日前'};}
  const revisions=Array.isArray(t.source_revision_history)?t.source_revision_history:[];
  if(!rateFrom&&revisions.some(x=>/RATE|金利/.test(x.kind||'')&&iso(x.reviewed_on)>asOf&&x.before?.interest_rate&&x.after?.interest_rate&&x.before.interest_rate!==x.after.interest_rate))return{status:'要確認',reason:'金利改定日不明'};
  if(start>asOf){const announced=iso(t.announcement_date||t.publication_date);return{status:announced&&announced<=asOf?'開催予定':'対象外',reason:'開始日前'};}
  const actual=iso(r.campaign_actual_end_date),closed=flag(r.campaign_end_confirmed_closed),closedBy=iso(r.campaign_closed_by_date||r.campaign_end_verified_on),end=actual||iso(r.campaign_end_date);
  if(actual&&actual<asOf||!actual&&closedBy&&closed&&closedBy<=asOf||end&&end<asOf)return{status:'終了済み'};
  if(closed&&!actual)return{status:'要確認',reason:'実終了日未公表'};
  if(!end&&/終了済み/.test(r._sourceStatus||t.status||''))return{status:'要確認',reason:'終了日不明'};
  if(no(r.ranking_eligible)&&!flag(r.preserve_historical_analytics))return{status:'要確認',reason:'比較対象外'};
  const parsed=parseRate(r.interest_rate),n=typeof parsed==='number'?parsed:parsed?.value;
  if(!Number.isFinite(n))return{status:'要確認',reason:'当該金利を数値化できない'};
  return{status:'開催中',row:{...r,status:'開催中',ranking_eligible:true,_comparableRate:n,_standardComparableRate:n,_maximumComparableRate:n,_historical_as_of:asOf}};
 }
 const api={today,valid,dateInfo,cleanAt,select,campaignAt};root.HeatmapHistory=api;if(typeof document==='undefined')return;
 api.asOf=()=>document.querySelector('#heatmapAsOf')?.value||today();api.isPast=()=>api.asOf()<today();
 api.updateNote=data=>{const n=document.querySelector('#heatmapAsOfNote');if(!n)return;const count=data.selectedTypeRankingInstitutions?.length||0,policy=data.mode==='campaign'?'キャンペーンは募集期間・金利版・実終了日で判定し、実施状況が不明な明細は除外します。':'通常金利は保存済み履歴の直近値で比較し、改定日不明の金利は取得日より前へ遡りません。';n.textContent=data.isHistorical?`${data.asOf}時点 ／ 比較可能 ${count}金融機関。未収録先を現在値で補完しません。${policy}市区町村への配分は現在収録の本支店所在地を使用します。`:'現在の収録金利を表示。日付を選ぶと、その日以前の履歴と当日のキャンペーン実施状況で比較します。';};
 function mount(){const input=document.querySelector('#heatmapAsOf');if(!input)return;input.max=today();const requested=new URLSearchParams(location.search).get('heatmap_asof');input.value=valid(requested||'')&&requested<=today()?requested:today();let last=input.value;
  function mark(){document.querySelectorAll('#heatmapAsOfShortcuts button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.asof===input.value)));}
  api.syncControls=mark;
  function changed(){const value=input.value||today();if(!valid(value)||value>today()){input.setCustomValidity('今日以前の有効な日付を選択してください。');input.reportValidity();input.value=last;return;}input.setCustomValidity('');input.value=value;last=value;mark();const params=new URLSearchParams(location.search);value===today()?params.delete('heatmap_asof'):params.set('heatmap_asof',value);history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);document.dispatchEvent(new Event('heatmap:asof-change'));}
  input.addEventListener('change',changed);const host=document.querySelector('#heatmapAsOfShortcuts'),dates=[];const now=new Date(today()+'T00:00:00Z');for(let y=now.getUTCFullYear();y>=now.getUTCFullYear()-1;y--)for(const md of ['12-31','09-30','06-30','03-31']){const d=y+'-'+md;if(d<today()&&dates.length<4)dates.push(d);}for(const [date,label]of[[today(),'現在'],...dates.map(d=>[d,d.slice(0,4)+'年'+Number(d.slice(5,7))+'月末'])]){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;b.dataset.asof=date;b.addEventListener('click',()=>{input.value=label==='現在'?today():date;changed();});host?.appendChild(b);}mark();
  document.addEventListener('heatmap:asof-reset',()=>{input.value=today();changed();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(typeof window==='undefined'?globalThis:window);
