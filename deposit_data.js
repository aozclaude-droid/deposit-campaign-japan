/* Shared lazy browser views. All canonical financial JSON remains unchanged. */
(function(global){
  'use strict';
  const jobs=new Map();
  function once(key,work){
    if(!jobs.has(key))jobs.set(key,Promise.resolve().then(work).catch(e=>{jobs.delete(key);throw e;}));
    return jobs.get(key);
  }
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
  async function json(url){
    return once('json:'+url,async()=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(`データを取得できません（${r.status}）`);return r.json();});
  }
  async function sha(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');}
  async function index(){
    return once('browser-index',async()=>{
      try{
        const [manifest,x,release]=await Promise.all([json('r1_data/base_rate_history.json'),json('r1_data/browser_data_index.json'),json('r1_data/release_status.json')]);
        const bytes=new TextEncoder().encode(JSON.stringify(manifest));
        if(x.schema_version!==1||x.source_manifest_sha256!==await sha(bytes))throw Error('通常金利の表示用データが未更新です');
        if(x.browser_view_version===2&&x.source_release_sha256!==await sha(new TextEncoder().encode(JSON.stringify(release))))throw Error('公開情報の表示用データが未更新です');
        return x;
      }catch(e){console.warn('正式な原データから読み込みます。',e.message);return null;}
    });
  }
  async function decodeRows(value){
    if(value?.encoding!=='dictionary-rows-v1')return value;
    const rows=[];
    for(let n=0;n<value.records.length;n++){
      const cells=value.records[n],row={};
      for(let i=0;i<cells.length;i+=2)row[value.keys[cells[i]]]=value.values[cells[i+1]];
      rows.push(row);
      if(n%1000===999)await pause();
    }
    return rows;
  }
  async function part(descriptor){
    if(!/^browser_data\/[a-z-]+-[a-f0-9]{20}\.json$/.test(descriptor.path))throw Error('表示データの取得先が不正です');
    return once(descriptor.path,async()=>{
      const r=await fetch('r1_data/'+descriptor.path,{cache:'force-cache'});
      if(!r.ok)throw Error(`表示データの取得に失敗しました（${r.status}）`);
      const bytes=await r.arrayBuffer();
      if(bytes.byteLength!==descriptor.bytes||await sha(bytes)!==descriptor.sha256)throw Error('表示データの整合性が一致しません');
      let value=JSON.parse(new TextDecoder().decode(bytes));
      if(/^dictionary-report-v[12]$/.test(value?.encoding||'')){
        const encoding=value.encoding;
        const offers=await decodeRows(value.offers),normals=await decodeRows(value.normals);
        if(encoding==='dictionary-report-v2'){
          const variants=await decodeRows(value.variants);
          for(const offer of offers)offer.variants=offer.variants.map(i=>variants[i]);
        }
        value={...value,offers,normals};delete value.encoding;
        delete value.variants;
        if(offers.length+normals.length!==descriptor.record_count)throw Error('レポートの件数が一致しません');
      }else{
        value=await decodeRows(value);
        if(!Array.isArray(value)||value.length!==descriptor.record_count)throw Error('表示データの件数が一致しません');
      }
      return value;
    });
  }
  const originalHistory=()=>once('original-history',async()=>global.DepositHistory.read(await fetch('r1_data/base_rate_history.json',{cache:'no-cache'})));
  const historyView=()=>once('history-view',async()=>{const x=await index();return x?part(x.historical_comparison_view||x.history_view):originalHistory();});
  const comparisonView=()=>once('comparison-view',async()=>{
    const x=await index(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date());
    return x?.comparison_view&&today>=x.comparison_valid_from?part(x.comparison_view):historyView();
  });
  const institutionHistory=name=>once('bank:'+name,async()=>{
    const x=await index();
    if(x){const rows=x.institutions[name]?await part(x.institutions[name]):[],removed=new Set(x.superseded_ids);return rows.filter(r=>!removed.has(String(r.base_rate_record_id)));}
    const rows=await originalHistory(),removed=new Set(rows.flatMap(r=>[r.supersedes_record_id,...(r.supersedes_record_ids||[])]).filter(Boolean).map(String));
    return rows.filter(r=>r.institution_name===name&&!removed.has(String(r.base_rate_record_id)));
  });
  const current=()=>once('current',async()=>{const x=await index();return x?.current_view?part(x.current_view):json('r1_data/current_default_ranking.json');});
  const campaigns=()=>once('campaign-search',async()=>{
    const x=await index();
    if(x?.campaign_view)return {metadata:x.campaign_metadata,records:await part(x.campaign_view)};
    const [c,e]=await Promise.all([json('campaign_all.json'),json('r1_data/ordinary_campaign_events.json')]);
    const records=[...c.records,...e.records];return {metadata:{...c.metadata,record_count:records.length},records};
  });
  const analysis=()=>once('analysis',async()=>{const x=await index();return x?.analysis_view?part(x.analysis_view):json('r1_data/deposit_analysis.json');});
  async function releaseCampaignSearch(){const x=await index();jobs.delete('campaign-search');if(x?.campaign_view)jobs.delete(x.campaign_view.path);}
  global.DepositData=Object.freeze({json,campaigns,historyView,comparisonView,institutionHistory,current,index,analysis,releaseCampaignSearch});
})(window);
