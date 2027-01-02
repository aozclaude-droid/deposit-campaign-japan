(function(root){
  'use strict';
  const text=x=>String(x??'').trim(),norm=x=>text(x).normalize('NFKC').replace(/\s+/g,''),iso=x=>{const s=text(x).slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return '';const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?s:'';},unique=a=>[...new Set(a)],number=x=>x!==''&&x!=null&&Number.isFinite(Number(x))?Number(x):null;
  const TYPES=['都市銀行','地方銀行','ネット銀行','その他銀行','信用金庫','信用組合','JA等','労働金庫'];
  const REGIONS=['北海道・東北','関東','東京','甲信越・北陸','東海','近畿','大阪','中国','四国','九州・沖縄','全国向け'];
  // Kept in parity with canonicalDepositInstitutionType in the existing app.
  function institutionType(value,institutionName=''){
    let type=text(value).replace(/\s+/g,''),name=text(institutionName).replace(/\s+/g,'');
    if(['JA','JA等','JAバンク','JAマリンバンク','JFマリンバンク','農業協同組合','農協'].includes(type))type='JA等';
    else if(['地銀','地方銀行','第二地銀','第二地方銀行'].includes(type))type='地方銀行';
    else if(['ネット銀行','ネット銀行等','新たな形態の銀行','インターネット銀行'].includes(type))type='ネット銀行';
    else if(['信託銀行','その他銀行','その他の銀行','銀行','政府系金融機関','外国銀行','外国銀行（在日拠点）'].includes(type))type='その他銀行';
    else if(type==='ゆうちょ銀行')type='都市銀行';
    if(/^(三菱UFJ銀行|三井住友銀行|みずほ銀行|りそな銀行|埼玉りそな銀行|ゆうちょ銀行)/.test(name))type='都市銀行';
    if(/^(SMBC信託銀行|みずほ信託銀行|三井住友信託銀行|三菱UFJ信託銀行|野村信託銀行|オリックス銀行)/.test(name))type='その他銀行';
    if(/^(PayPay銀行|UI銀行|auじぶん銀行|みんなの銀行|イオン銀行|セブン銀行|ソニー銀行|ローソン銀行|楽天銀行|住信SBIネット銀行|GMOあおぞらネット銀行|大和ネクスト銀行|０１銀行|01銀行|ドコモSMTBネット銀行)/.test(name))type='ネット銀行';
    if(/^(愛媛銀行|群馬銀行|四国銀行|千葉興業銀行)/.test(name))type='地方銀行';
    if(name.includes('商工中金')||name.includes('商工組合中央金庫'))type='その他銀行';
    if(!type&&(/^JA/.test(name)||/農業協同組合|農協/.test(name)))type='JA等';return type||'業態未設定';
  }
  function region(row,type,national){
    if(national||type==='ネット銀行'||['全国','全国向け'].includes(text(row.region))||['全国','全国向け'].includes(text(row.prefecture)))return '全国向け';
    const p=text(row.prefecture);if(p==='東京都')return '東京';if(p==='大阪府')return '大阪';
    if(/^(北海道|青森県|岩手県|宮城県|秋田県|山形県|福島県)$/.test(p))return '北海道・東北';
    if(/^(茨城県|栃木県|群馬県|埼玉県|千葉県|神奈川県)$/.test(p))return '関東';
    if(/^(新潟県|富山県|石川県|福井県|山梨県|長野県)$/.test(p))return '甲信越・北陸';
    if(/^(岐阜県|静岡県|愛知県|三重県)$/.test(p))return '東海';
    if(/^(滋賀県|京都府|兵庫県|奈良県|和歌山県)$/.test(p))return '近畿';
    if(/^(鳥取県|島根県|岡山県|広島県|山口県)$/.test(p))return '中国';
    if(/^(徳島県|香川県|愛媛県|高知県)$/.test(p))return '四国';
    if(/^(福岡県|佐賀県|長崎県|熊本県|大分県|宮崎県|鹿児島県|沖縄県)$/.test(p))return '九州・沖縄';
    return REGIONS.includes(row.region)?row.region:'地域未設定';
  }
  function termMonths(row){if(number(row.term_months)>0)return Number(row.term_months);if(row.term_kind==='RANGE')return null;let s=norm(row.term_label||row.term),m=s.match(/^(\d+)(?:か月|カ月|ヶ月|ケ月|ヵ月)$/);if(m)return Number(m[1]);m=s.match(/^(\d+)年$/);return m?Number(m[1])*12:null;}
  function campaignRate(r){
    if(number(r.applied_rate)!==null)return Number(r.applied_rate);
    const raw=norm(r.interest_rate);if(/[+＋←]|上乗せ|税引後/.test(raw))return null;
    const matches=[...raw.matchAll(/(\d+(?:\.\d+)?)\s*[%％]/g)];return matches.length===1?Number(matches[0][1]):null;
  }
  function userConfirmedHighRate(r,rate){
    if(root.OfficialDepositRateAuthorization?.accepts(r,rate))return true;
    const p=r.high_rate_user_confirmation;
    return p&&p.basis==='EXPLICIT_USER_INSTRUCTION_AND_OFFICIAL_SCREENSHOTS'&&r.correction_basis===p.basis&&r.currency==='JPY'&&['PRE_TAX','BEFORE_TAX'].includes(r.tax_basis)&&Number(p.rate_percent)===rate&&['institution_name','campaign_name','term_months','minimum_deposit_yen','maximum_deposit_yen'].every(k=>r[k]!=null&&r[k]===p[k])&&p.source_url===r.product_url&&p.source_sha256===r.source_sha256&&Array.isArray(p.evidence_sha256)&&p.evidence_sha256.every(h=>/^[0-9a-f]{64}$/.test(h))&&new Set(p.evidence_sha256).size>=2&&p.evidence_sha256.includes(r.source_sha256);
  }
  const bankCount=rs=>new Set(rs.map(r=>r.bank)).size;
  function buildData(campaign,history,release={},builtOn=''){
    const asOf=iso(release.updated_at)||iso(campaign.metadata?.updated_at)||builtOn,year=Number(asOf.slice(0,4)),minYear=year-2,comparisonMinYear=minYear-1,maxYear=year+1;
    const nation=new Set(history.filter(r=>r.ranking_scope==='NATIONWIDE_ONLY'||r.prefecture_aggregation_eligible==='0').map(r=>r.institution_name));
    const offers=new Map(),missing={campaignStart:0,excludedCampaign:0,unusableNormal:0};
    for(const r of campaign.records||[]){
      if(r.requires_foreign_currency_deposit===true||(r.history_only&&!r.preserve_historical_analytics)||r.currency&&!/^(JPY|YEN|円)$/i.test(r.currency)||!r.currency&&/外貨|米ドル|豪ドル|NZドル|人民元|ユーロ/.test(text(r.campaign_name))||r.tax_basis==='AFTER_TAX'||r.ranking_eligible===false&&r.record_classification==='NORMAL_CONDITIONAL_LEGACY_HISTORY'){missing.excludedCampaign++;continue;}
      const start=iso(r.campaign_start_date);if(!start){missing.campaignStart++;continue;}if(Number(start.slice(0,4))<comparisonMinYear||Number(start.slice(0,4))>maxYear)continue;
      const type=institutionType(r.institution_type,r.institution_name),end=r.campaign_end_date_basis==='PLANNED_SCHEDULE_END'?iso(r.campaign_end_date):iso(r.campaign_actual_end_date)||iso(r.campaign_closed_by_date)||iso(r.campaign_end_date),key=[norm(r.institution_name),norm(r.campaign_name),start,end].join('|');
      if(!offers.has(key))offers.set(key,{id:offers.size,bank:r.institution_name,type,region:region(r,type,nation.has(r.institution_name)),name:r.campaign_name,start,end,variants:[]});
      let rate=campaignRate(r);if(rate!==null&&(rate<0||rate>10&&!userConfirmedHighRate(r,rate)||r.tax_basis==='AFTER_TAX'))rate=null;
      const stage=number(r.renewal_stage)||1,comparable=stage<=1&&r.deposit_stage!=='AUTOMATIC_RENEWAL'&&(!['0',0,false].includes(r.ranking_eligible)||r.preserve_historical_analytics===true);
      const v={term:termMonths(r),rate,raw:text(r.interest_rate),from:iso(r.rate_effective_from)||iso(r.rate_confirmed_from)||start,to:iso(r.rate_valid_to)||end,revision:iso(r.rate_effective_from),conditions:unique([r.rate_condition,r.eligibility_conditions,r.deposit_amount].map(text).filter(Boolean)).join('／'),eligibility:text(r.eligibility_conditions),rateCondition:text(r.rate_condition),depositAmount:text(r.deposit_amount),stage,comparable,url:text(r.product_url)};
      const o=offers.get(key),sig=JSON.stringify(v);if(!o.variants.some(x=>JSON.stringify(x)===sig))o.variants.push(v);
    }
    const normalMap=new Map(),conditionIds=new Map();
    for(const r of history){
      const rate=number(r.rate_percent),family=r.product_family==='ORDINARY_DEPOSIT'?'ordinary':/^(STANDARD_TERM|SUPER_TERM|LARGE_TERM|COMPOUND_TERM|TIME_DEPOSIT)$/.test(r.product_family)?'term':null;
      const bad=r.reference_only||['0',0,false].includes(r.record_eligible)||['0',0,false].includes(r.current_ranking_eligible)&&!['HISTORICAL_REPLACED','HISTORICAL','HISTORICAL_SUPERSEDED'].includes(r.comparison_category)||r.currency&&!/^(JPY|YEN|円)$/i.test(r.currency)||/\/rates\/gaika\/|\/rate_foreign_currency_deposit\.pdf/i.test(text(r.source_url))||r.tax_basis==='AFTER_TAX'||/YIELD|EQUIVALENT|RATE_COMPONENT/.test(text(r.rate_measure_type))||/PRE_REVISION|CLOSED_PRODUCT|CORPORATE|COMPONENT/.test(text(r.base_rate_role))||r.comparison_category&&!['CURRENT_STANDARD','CURRENT_CONDITIONAL','HISTORICAL_REPLACED','HISTORICAL','HISTORICAL_SUPERSEDED'].includes(r.comparison_category);
      if(!family||bad||rate===null||rate<0||(rate>10&&!root.OfficialDepositRateAuthorization?.accepts(r,rate))){missing.unusableNormal++;continue;}
      const revision=/^(EFFECTIVE_DATE|EFFECTIVE_FROM|EFFECTIVE_PERIOD|REVISION_DATE)$/.test(text(r.record_date_kind))?iso(r.effective_from||r.rate_revision_date):'';
      const observed=iso(r.observation_date||r.manifest_observation_date||r.source_reviewed_on||r.reviewed_on||r.observed_at||r.retrieved_at)||iso(r.source_as_of_date);
      if(!revision&&!observed){missing.unusableNormal++;continue;}
      const term=family==='ordinary'?null:termMonths(r);if(family==='term'&&!term){missing.unusableNormal++;continue;}
      const type=institutionType(r.institution_type_normalized||r.institution_type_raw,r.institution_name),role=r.base_rate_role==='STANDARD_BASE_RATE'||r.comparison_category==='CURRENT_STANDARD'?'standard':'conditional';
      const conditions=unique([r.amount_band_label||r.amount_band,r.eligibility_conditions,r.rate_condition].map(text).filter(Boolean)).join('／');
      const condition=[norm(r.institution_name),family,term,norm(r.product_label),norm(r.amount_band_label||r.amount_band),norm(r.rate_condition),norm(r.eligibility_conditions),role].join('|');
      if(!conditionIds.has(condition))conditionIds.set(condition,conditionIds.size);const key=conditionIds.get(condition);
      const v={bank:r.institution_name,type,region:region(r,type,nation.has(r.institution_name)),family,term,rate,role,name:text(r.product_label),conditions,amount:text(r.amount_band_label||r.amount_band),revision,observed,key,url:text(r.source_url),correction:r.correction_basis==='EXPLICIT_USER_INSTRUCTION',validTo:iso(r.published_valid_to||r.effective_to)};
      const sig=[key,rate,revision,observed].join('|');if(!normalMap.has(sig))normalMap.set(sig,v);
    }
    const normals=[...normalMap.values()],byKey=new Map();
    for(const n of normals){if(!byKey.has(n.key))byKey.set(n.key,[]);byKey.get(n.key).push(n);}
    for(const n of normals)if(n.revision){const prior=byKey.get(n.key).filter(p=>p!==n&&(p.revision||p.observed)<n.revision).sort((a,b)=>(b.revision||b.observed).localeCompare(a.revision||a.observed));if(prior.length){n.priorRate=prior[0].rate;n.priorDate=prior[0].revision||prior[0].observed;}}
    return {metadata:{schemaVersion:3,builtOn,asOf,releaseVersion:release.release_version||'',analysisUpdatedAt:release.analysis_updated_at||'',finalizedThrough:release.analysis_finalized_through||'',latestAnalysisMonth:asOf.slice(0,7),campaignRawCount:campaign.records.length,normalRawCount:history.length,offerCount:offers.size,normalEvidenceCount:normals.length,minYear,comparisonMinYear,maxYear,missing,scope:'収録済み公式資料に基づく記述統計。販売額・実際の預入件数ではない。'},offers:[...offers.values()],normals,types:TYPES,regions:REGIONS};
  }
  function monthBounds(month,asOf){const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);return {from:month+'-01',to:month===asOf.slice(0,7)?asOf:last,future:month>asOf.slice(0,7),partial:month===asOf.slice(0,7)&&asOf!==last};}
  function amountScore(r){const s=norm(r.amount);return /100万円以下|100万円まで/.test(s)?0:/300万円未満|SMALL_LT_3M/.test(s)?1:/未満|以下/.test(s)?2:/GENERAL_OR_UNSPECIFIED|一般|指定なし/.test(s)||!s?3:4;}
  function selectRows(rows,basis,dateField){
    const byBank=new Map();for(const r of rows){if(!byBank.has(r.bank))byBank.set(r.bank,[]);byBank.get(r.bank).push(r);}
    const result=[];for(const rs of byBank.values()){
      const variants=new Map();for(const r of rs){const p=variants.get(r.key);if(!p||(r[dateField]||'')>(p[dateField]||''))variants.set(r.key,r);}
      let candidates=[...variants.values()];if(basis==='standard'){
        candidates=candidates.filter(r=>r.role==='standard');const latest=candidates.reduce((d,r)=>r[dateField]>d?r[dateField]:d,'');candidates=candidates.filter(r=>r[dateField]===latest).sort((a,b)=>amountScore(a)-amountScore(b)||b.rate-a.rate);
      }else candidates.sort((a,b)=>b.rate-a.rate||(b[dateField]||'').localeCompare(a[dateField]||''));
      if(candidates[0])result.push(candidates[0]);
    }return result;
  }
  function summarize(data,opts){
    const bounds=monthBounds(opts.month,data.metadata.asOf),term=Number(opts.term||12),basis=opts.basis||'standard',scope=r=>(!opts.type||r.type===opts.type)&&(!opts.region||r.region===opts.region);
    if(opts.day){const last=Number(bounds.to.slice(8));bounds.to=opts.month+'-'+String(Math.min(Number(opts.day),last)).padStart(2,'0');}
    const inMonth=d=>d&&d>=bounds.from&&d<=bounds.to;
    const offers=data.offers.filter(scope),launches=offers.filter(o=>inMonth(o.start));
    const revisions=offers.flatMap(o=>o.variants.filter(v=>inMonth(v.revision)&&v.revision!==o.start).map(v=>({offer:o,date:v.revision})));const revisionsUnique=new Map(revisions.map(r=>[r.offer.id+'|'+r.date,r]));
    const bankRates=new Map();for(const o of launches)for(const v of o.variants){if(v.comparable===false||v.term!==term||v.rate===null||v.from>bounds.to||v.to&&v.to<bounds.from)continue;const p=bankRates.get(o.bank);if(!p||v.rate>p.rate)bankRates.set(o.bank,{bank:o.bank,rate:v.rate,offer:o,variant:v});}
    const normal=data.normals.filter(r=>scope(r)&&(r.family==='ordinary'||r.term===term));
    function normalStats(family){const all=normal.filter(r=>r.family===family&&(basis==='maximum'||r.role==='standard')),revised=all.filter(r=>inMonth(r.revision)),observed=all.filter(r=>inMonth(r.observed)&&(!r.revision||r.revision<=bounds.to)&&(!r.validTo||r.validTo>=bounds.from)),rr=selectRows(revised,basis,'revision'),or=selectRows(observed,basis,'observed');const comparable=rr.filter(r=>r.priorRate!==undefined);return{revised,observed,revisedSelected:rr,observedSelected:or,revisionBanks:bankCount(rr),observationBanks:bankCount(or),up:comparable.filter(r=>r.rate>r.priorRate+1e-9).length,down:comparable.filter(r=>r.rate<r.priorRate-1e-9).length,flat:comparable.filter(r=>Math.abs(r.rate-r.priorRate)<1e-9).length,comparableBanks:comparable.length,unknownPrior:rr.filter(r=>r.priorRate===undefined).length,average:or.length?or.reduce((s,r)=>s+r.rate,0)/or.length:null};}
    return{bounds,launches,launchBanks:bankCount(launches),launchProducts:launches.length,campaignRateRows:[...bankRates.values()],campaignAverage:bankRates.size?[...bankRates.values()].reduce((s,r)=>s+r.rate,0)/bankRates.size:null,campaignRevisions:[...revisionsUnique.values()],ordinary:normalStats('ordinary'),term:normalStats('term')};
  }
  root.DepositAnalysis=Object.freeze({buildData,summarize,institutionType,region,termMonths,campaignRate,monthBounds,TYPES,REGIONS,bankCount});
})(typeof window!=='undefined'?window:globalThis);
