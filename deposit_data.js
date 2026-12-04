/* Shared, lazy data access. Canonical history remains the source of truth. */
(function(global){
  'use strict';
  const jobs=new Map();
  function once(key,work){
    if(!jobs.has(key))jobs.set(key,Promise.resolve().then(work).catch(e=>{jobs.delete(key);throw e;}));
    return jobs.get(key);
  }
  async function json(url){
    return once('json:'+url,async()=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(`データを取得できません（${r.status}）`);return r.json();});
  }
  async function sha(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');}
  async function index(){
    return once('browser-index',async()=>{
      const r=await fetch('r1_data/base_rate_history.json',{cache:'no-cache'});
      if(!r.ok)throw Error(`通常金利履歴を取得できません（${r.status}）`);
      const bytes=await r.arrayBuffer();
      try {
        const x=await json('r1_data/browser_data_index.json');
        const manifestBytes=new TextEncoder().encode(JSON.stringify(JSON.parse(new TextDecoder().decode(bytes))));
        if(x.schema_version===1&&x.source_manifest_sha256===await sha(manifestBytes))return x;
      }catch(e){console.warn('表示用データを使わず、正式な通常金利履歴を読み込みます。',e.message);}
      return null;
    });
  }
  async function part(descriptor){
    if(!/^browser_data\/[a-z-]+-[a-f0-9]{20}\.json$/.test(descriptor.path))throw Error('表示データの取得先が不正です');
    return once(descriptor.path,async()=>{
      const r=await fetch('r1_data/'+descriptor.path,{cache:'force-cache'});
      if(!r.ok)throw Error(`金利データの取得に失敗しました（${r.status}）`);
      const bytes=await r.arrayBuffer();
      if(bytes.byteLength!==descriptor.bytes||await sha(bytes)!==descriptor.sha256)throw Error('金利データの整合性が一致しません');
      let value=JSON.parse(new TextDecoder().decode(bytes));
      if(value?.encoding==='dictionary-rows-v1'){
        const rows=[];
        for(let n=0;n<value.records.length;n++){
          const cells=value.records[n],row={};
          for(let i=0;i<cells.length;i+=2)row[value.keys[cells[i]]]=value.values[cells[i+1]];
          rows.push(row);
          if(n%1500===1499)await new Promise(resolve=>setTimeout(resolve,0));
        }
        value=rows;
      }
      if(!Array.isArray(value)||value.length!==descriptor.record_count)throw Error('金利データの件数が一致しません');
      return value;
    });
  }
  const originalHistory=()=>once('original-history',async()=>global.DepositHistory.read(await fetch('r1_data/base_rate_history.json',{cache:'no-cache'})));
  const historyView=()=>once('history-view',async()=>{const x=await index();return x?part(x.history_view):originalHistory();});
  const institutionHistory=name=>once('bank:'+name,async()=>{
    const x=await index();
    if(x){const rows=x.institutions[name]?await part(x.institutions[name]):[],removed=new Set(x.superseded_ids);return rows.filter(r=>!removed.has(String(r.base_rate_record_id)));}
    const rows=await originalHistory(),removed=new Set(rows.flatMap(r=>[r.supersedes_record_id,...(r.supersedes_record_ids||[])]).filter(Boolean).map(String));
    return rows.filter(r=>r.institution_name===name&&!removed.has(String(r.base_rate_record_id)));
  });
  const current=()=>json('r1_data/current_default_ranking.json');
  global.DepositData=Object.freeze({json,historyView,institutionHistory,current,index});
})(window);
