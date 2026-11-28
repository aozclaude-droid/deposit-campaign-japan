(function(){
  'use strict';
  const $=s=>document.querySelector(s),M=window.DepositAnalysis,esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>Number(n).toLocaleString('ja-JP'),pct=n=>n==null?'比較できる数値なし':Number(n).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+'％',termName=n=>Number(n)%12?`${n}か月`:`${Number(n)/12}年`,banks=rs=>new Set(rs.map(r=>r.bank)).size;
  let data,current,opts,page=0;
  const safeURL=u=>{try{const x=new URL(u,location.href);return ['http:','https:'].includes(x.protocol)?x.href:'';}catch{return '';}};
  const bankLink=n=>'index.html?institution='+encodeURIComponent(n),sourceLink=u=>safeURL(u)?`<a href="${esc(safeURL(u))}" target="_blank" rel="noopener">公式資料 ↗</a>`:'';
  const options=()=>({month:$('#yearSelect').value+'-'+$('#monthSelect').value,term:Number($('#termSelect').value),basis:$('#basisSelect').value,type:$('#typeSelect').value,region:$('#regionSelect').value});
  function previousMonth(month){const [y,m]=month.split('-').map(Number);return `${m===1?y-1:y}-${String(m===1?12:m-1).padStart(2,'0')}`;}
  function range(s){return `${s.bounds.from}〜${s.bounds.to}`;}
  function ordinaryName(f){return f==='ordinary'?'普通預金・普通貯金':`${termName(opts.term)}の通常定期預金・定期貯金`;}
  function normalParagraph(s,f){
    const n=s[f],name=ordinaryName(f),basis=opts.basis==='standard'?'標準金利':'達成可能な最高金利';
    let p=n.revisionBanks?`${name}は、${fmt(n.revisionBanks)}先で当月の改定・適用日を確認できます。`:`${name}は、当月の改定・適用日を確定できる情報がありません。これは「金利変更がなかった」という意味ではありません。`;
    if(n.comparableBanks)p+=`同じ商品・条件の以前の金利と比較できた${fmt(n.comparableBanks)}先では、上昇${fmt(n.up)}先、低下${fmt(n.down)}先、同率${fmt(n.flat)}先でした。`;
    if(n.unknownPrior)p+=`残る${fmt(n.unknownPrior)}先は以前の同条件を確認できず、変化の方向を判定していません。`;
    let q=n.observationBanks?`当月に掲載金利を確認した${fmt(n.observationBanks)}先の${basis}は、金融機関均等の平均で${pct(n.average)}です。改定確認の先数とは集計の意味が異なり、未取得先を含む市場全体の平均ではありません。`:'当月の掲載確認も集計できないため、金利水準についての判断は保留します。';
    return `<article class="narrative-block"><h3>${esc(name)}</h3><p>${esc(p)}</p><p class="reading">${esc(q)}</p></article>`;
  }
  function campaignParagraph(s,previous){
    const p=s.launchProducts,term=termName(opts.term),coverage=s.campaignRateRows.length;
    let first=`${opts.month.replace('-','年')}月に募集を開始したキャンペーンは、${fmt(s.launchBanks)}先・${fmt(p)}商品です。`;
    if(!s.bounds.future&&!s.bounds.partial)first+=`前月の収録分は${fmt(previous.launchBanks)}先・${fmt(previous.launchProducts)}商品で、募集開始商品の件数は${p===previous.launchProducts?'同数':p>previous.launchProducts?`${fmt(p-previous.launchProducts)}商品多い状況`:`${fmt(previous.launchProducts-p)}商品少ない状況`}です。`;
    if(s.bounds.partial)first+=`当月は${data.metadata.asOf.slice(8)}日までの収録で、前月全体の${fmt(previous.launchProducts)}商品とは同じ長さの期間ではありません。`;
    if(s.bounds.future)first+='今後の募集開始として収録済みの情報であり、実績や将来の全件数を示すものではありません。';
    const winter=s.launches.filter(r=>/冬|ウインター|ウィンター/.test(r.name)).length,anniversary=s.launches.filter(r=>/周年|創立|創業/.test(r.name)).length;
    let second=p?`商品名に「冬・ウインター・ウィンター」を含むものが${fmt(winter)}商品、「周年・創立・創業」を含むものが${fmt(anniversary)}商品あります。商品名に基づく分類であり、互いに重なる場合があります。`: 'この条件で募集開始を確認できた商品はありません。継続募集中の商品や未収録の商品の有無とは別です。';
    if(coverage)second+=`選択年限${term}では、数値金利を比較できる${fmt(coverage)}先の各先最高金利の均等平均が${pct(s.campaignAverage)}です。条件付きの商品を含みます。`;
    else second+=`選択年限${term}の数値金利は比較できないため、平均金利を表示しません。`;
    const conditions=s.launches.map(o=>o.variants.map(v=>v.conditions).join('／')),newFunds=conditions.filter(t=>/新規資金|新たな資金|新規のお金/.test(t)).length,pension=conditions.filter(t=>/年金/.test(t)).length,investment=conditions.filter(t=>/投資信託|投信|保険商品/.test(t)).length;
    if(p)second+=`条件面では、新規資金に関する記載が${fmt(newFunds)}商品、年金に関する記載が${fmt(pension)}商品、投資信託等との組合せに関する記載が${fmt(investment)}商品で確認できます（条件文の記載に基づく重複ありの分類）。`;
    let third=s.campaignRevisions.length?`募集開始とは別に、当月の明示的な金利改定を${fmt(new Set(s.campaignRevisions.map(r=>r.offer.bank)).size)}先・${fmt(s.campaignRevisions.length)}商品日で確認しています。改定前後の金利版を新しい募集商品として二重に数えていません。`:'既存キャンペーンの当月金利改定は、改定日が明示された収録情報では確認できません。';
    return `<article class="narrative-block"><h3>キャンペーン預金</h3><p>${esc(first)}</p><p>${esc(second)}</p><p class="reading">${esc(third)}</p></article>`;
  }
  function groupReview(key){
    const fixed=key==='type'?opts.type:opts.region,all=key==='type'?data.types:data.regions,labels=fixed?[fixed]:all;
    const parts=labels.map(label=>({label,s:M.summarize(data,{...opts,[key]:label})})).sort((a,b)=>b.s.launchProducts-a.s.launchProducts||b.s.ordinary.revisionBanks+b.s.term.revisionBanks-a.s.ordinary.revisionBanks-a.s.term.revisionBanks);
    const leaders=parts.filter(x=>x.s.launchProducts>0).slice(0,3),total=parts.reduce((n,x)=>n+x.s.launchProducts,0);
    const overview=leaders.length?`<p class="notice">${esc(`収録範囲で募集開始が多い${key==='type'?'業態':'地域'}は、${leaders.map(x=>`${x.label} ${fmt(x.s.launchProducts)}商品`).join('、')}です。${parts.length>1?`合計${fmt(total)}商品のうち、最多の区分は${(leaders[0].s.launchProducts/total*100).toFixed(1)}％を占めます。`:''}販売額や預金残高のシェアを示すものではありません。`)}</p>`:'';
    return overview+parts.map(({label,s})=>{
      const camp=s.launchProducts?`募集開始は${fmt(s.launchBanks)}先・${fmt(s.launchProducts)}商品。${s.campaignRateRows.length?`${termName(opts.term)}の数値金利を比較できる${fmt(s.campaignRateRows.length)}先の各先最高金利の均等平均は${pct(s.campaignAverage)}です。`:'選択年限の数値金利は比較できません。'}`:'当月の募集開始は収録情報では確認できません。';
      let normal=`通常金利の改定・適用日は、普通預金${fmt(s.ordinary.revisionBanks)}先、${termName(opts.term)}定期${fmt(s.term.revisionBanks)}先で確認。掲載確認は、それぞれ${fmt(s.ordinary.observationBanks)}先・${fmt(s.term.observationBanks)}先です。`;
      const compared=s.ordinary.comparableBanks+s.term.comparableBanks;if(compared)normal+=`前回と同条件で比較できる情報では、上昇${fmt(s.ordinary.up+s.term.up)}先区分、低下${fmt(s.ordinary.down+s.term.down)}先区分、同率${fmt(s.ordinary.flat+s.term.flat)}先区分です（普通・定期の重複あり）。`;
      const names=[...new Set(s.launches.map(r=>r.bank))].slice(0,4);let extra=names.length?'募集開始が確認できる先：'+names.join('、')+(s.launchBanks>4?' ほか。':'。'):'';
      if(label==='全国向け')extra+='全国向けの商品をまとめた枠であり、特定地域への資金流入ではありません。';
      return `<article class="group-review"><div class="group-title"><h3>${esc(label)}</h3><span class="group-tag">募集開始 ${fmt(s.launchProducts)}商品</span></div><p>${esc(camp)}</p><p>${esc(normal)}</p>${extra?`<p class="small-note">${esc(extra)}</p>`:''}</article>`;
    }).join('');
  }
  function render(){
    opts=options();page=0;current=M.summarize(data,opts);const prev=M.summarize(data,{...opts,month:previousMonth(opts.month)}),s=current;
    $('#reportTitle').textContent=`${opts.month.slice(0,4)}年${Number(opts.month.slice(5))}月の預金動向`;
    $('#reportSubtitle').textContent=`${opts.type||'全業態'} ／ ${opts.region||'全地域'} ／ 定期は${termName(opts.term)}で比較 ／ 通常金利は${opts.basis==='standard'?'標準金利':'達成可能な最高金利'}`;
    $('#periodBadge').textContent=s.bounds.future?'募集・改定の予定月':s.bounds.partial?'月途中の集計':'対象月全体';
    $('#coverageNote').textContent=`集計期間：${range(s)}。データ基準日は${data.metadata.asOf}です。キャンペーンは募集開始、通常金利は改定確認と掲載確認を区別しています。${s.bounds.future?'将来の予定情報を含みます。':''}`;
    $('#analysisMetrics').innerHTML=`<article><span>募集開始キャンペーン</span><strong>${fmt(s.launchProducts)}商品</strong><small>${fmt(s.launchBanks)}金融機関・年限や金額帯を統合</small></article><article><span>普通預金の改定日確認</span><strong>${fmt(s.ordinary.revisionBanks)}先</strong><small>当月の掲載確認 ${fmt(s.ordinary.observationBanks)}先</small></article><article><span>${esc(termName(opts.term))}定期の改定日確認</span><strong>${fmt(s.term.revisionBanks)}先</strong><small>当月の掲載確認 ${fmt(s.term.observationBanks)}先</small></article>`;
    $('#monthlyNarrative').innerHTML=campaignParagraph(s,prev)+normalParagraph(s,'ordinary')+normalParagraph(s,'term');
    $('#monthlyTable').innerHTML=Array.from({length:12},(_,i)=>{const month=$('#yearSelect').value+'-'+String(i+1).padStart(2,'0'),v=M.summarize(data,{...opts,month});return `<tr class="${month===opts.month?'selected-month':''}"><td><button class="month-link" data-month="${month}" type="button">${i+1}月${v.bounds.future?'〈予定〉':v.bounds.partial?'〈途中〉':''}</button></td><td>${fmt(v.launchProducts)}商品</td><td>${fmt(v.launchBanks)}先</td><td>${fmt(v.ordinary.revisionBanks)}先</td><td>${fmt(v.term.revisionBanks)}先</td></tr>`;}).join('');
    $('#industryNarrative').innerHTML=groupReview('type');$('#regionNarrative').innerHTML=groupReview('region');
    $('#methodCounts').textContent=`集計元：キャンペーンJSON ${fmt(data.metadata.campaignRawCount)}明細、通常金利履歴 ${fmt(data.metadata.normalRawCount)}明細。開始日不明のキャンペーン ${fmt(data.metadata.missing.campaignStart)}明細は月別募集開始件数から除外。分析対象年は${data.metadata.minYear}〜${data.metadata.maxYear}年。文章は収録データの集計に基づき画面内で生成し、外部AI APIは使用しません。`;
    const q=new URLSearchParams({year:$('#yearSelect').value,month:$('#monthSelect').value,term:opts.term,basis:opts.basis});if(opts.type)q.set('type',opts.type);if(opts.region)q.set('region',opts.region);history.replaceState(null,'',location.pathname+'?'+q+location.hash);renderEvidence();
  }
  function evidenceRows(){
    const kind=$('#evidenceKind').value;if(kind==='campaign'){
      const items=current.launches.map(o=>({offer:o,date:o.start,change:'募集開始'}));for(const r of current.campaignRevisions)items.push({offer:r.offer,date:r.date,change:'金利改定'});
      return items.sort((a,b)=>b.date.localeCompare(a.date)||a.offer.bank.localeCompare(b.offer.bank,'ja')).map(({offer:o,date,change})=>{const rates=o.variants.filter(v=>v.term===opts.term&&v.from<=current.bounds.to&&(!v.to||v.to>=current.bounds.from)),labels=[...new Set(rates.map(v=>v.rate==null?v.raw:pct(v.rate)))];return {bank:o.bank,name:o.name,date,change,rate:labels.join('／')||'選択年限の金利なし',term:termName(opts.term),conditions:rates[0]?.conditions||o.variants[0]?.conditions||'',url:rates[0]?.url||o.variants[0]?.url};});
    }
    const n=current[kind],by=new Map();for(const r of n.revisedSelected)by.set(r.bank,{...r,date:r.revision,change:'改定・適用日確認'});for(const r of n.observedSelected)if(!by.has(r.bank))by.set(r.bank,{...r,date:r.observed,change:'掲載確認（改定とは別）'});return [...by.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.bank.localeCompare(b.bank,'ja')).map(r=>({...r,rate:pct(r.rate),term:kind==='ordinary'?'期間なし':termName(opts.term),change:r.change+(r.correction?'／ユーザー確認補正':'')}));
  }
  function renderEvidence(){const rows=evidenceRows(),size=20,max=Math.max(1,Math.ceil(rows.length/size));page=Math.max(0,Math.min(page,max-1));$('#evidenceCount').textContent=`${fmt(rows.length)}件（通常金利は各金融機関の代表条件）`;$('#evidencePage').textContent=`${page+1} / ${max}`;$('#evidencePrevious').disabled=page===0;$('#evidenceNext').disabled=page>=max-1;$('#evidenceTable').innerHTML=rows.slice(page*size,(page+1)*size).map(r=>`<tr><td><a href="${bankLink(r.bank)}">${esc(r.bank)}</a><br>${esc(r.name)}</td><td>${esc(r.change)}<br>${esc(r.date)}</td><td>${esc(r.term)}<br><strong>${esc(r.rate)}</strong></td><td>${esc(r.conditions)}<br>${sourceLink(r.url)}</td></tr>`).join('')||'<tr><td colspan="4">この条件で根拠として表示できる情報はありません。</td></tr>';}
  async function json(url){const response=await fetch(url,{cache:'no-cache'});if(!response.ok)throw new Error('データを読み込めませんでした（'+response.status+'）');return response.json();}
  async function start(){try{
    const [compiled,release]=await Promise.all([json('r1_data/deposit_analysis.json?v=20261129-1'),json('r1_data/release_status.json?analysis='+Date.now())]);data=compiled;
    if(release.release_version!==compiled.metadata.releaseVersion||release.base_rate_history_record_count!==compiled.metadata.normalRawCount||release.campaign_record_count!==compiled.metadata.campaignRawCount){$('#dataStatus').textContent='データの更新を検出しました。最新の収録データから分析を再集計しています…';const [campaign,history]=await Promise.all([json('campaign_all.json?analysis='+release.release_version),json('r1_data/base_rate_history.json?analysis='+release.release_version)]);data=M.buildData(campaign,history,release,new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date()));}
    $('#dataStatus').textContent=`データ基準日 ${data.metadata.asOf} ｜ 分析作成 ${data.metadata.builtOn} ｜ 収録データに基づく文章分析`;
    const query=new URLSearchParams(location.search);$('#yearSelect').innerHTML=Array.from({length:data.metadata.maxYear-data.metadata.minYear+1},(_,i)=>`<option value="${data.metadata.minYear+i}">${data.metadata.minYear+i}年</option>`).join('');$('#monthSelect').innerHTML=Array.from({length:12},(_,i)=>`<option value="${String(i+1).padStart(2,'0')}">${i+1}月</option>`).join('');$('#typeSelect').insertAdjacentHTML('beforeend',data.types.map(t=>`<option>${esc(t)}</option>`).join(''));$('#regionSelect').insertAdjacentHTML('beforeend',data.regions.map(t=>`<option>${esc(t)}</option>`).join(''));
    const set=(id,value,fallback)=>{$(id).value=value;if(!$(id).value)$(id).value=fallback;};set('#yearSelect',query.get('year')||data.metadata.asOf.slice(0,4),data.metadata.asOf.slice(0,4));set('#monthSelect',query.get('month')||data.metadata.asOf.slice(5,7),data.metadata.asOf.slice(5,7));set('#termSelect',query.get('term')||'12','12');set('#basisSelect',query.get('basis')||'standard','standard');set('#typeSelect',query.get('type')||'','');set('#regionSelect',query.get('region')||'','');
    for(const id of ['yearSelect','monthSelect','termSelect','basisSelect','typeSelect','regionSelect'])$('#'+id).addEventListener('change',render);
    $('#resetAnalysis').addEventListener('click',()=>{$('#yearSelect').value=data.metadata.asOf.slice(0,4);$('#monthSelect').value=data.metadata.asOf.slice(5,7);$('#termSelect').value='12';$('#basisSelect').value='standard';$('#typeSelect').value='';$('#regionSelect').value='';render();});
    $('#monthlyTable').addEventListener('click',event=>{const button=event.target.closest('button[data-month]');if(button){$('#yearSelect').value=button.dataset.month.slice(0,4);$('#monthSelect').value=button.dataset.month.slice(5,7);render();$('#monthlyReview').scrollIntoView({behavior:'smooth'});}});
    $('#evidenceKind').addEventListener('change',()=>{page=0;renderEvidence();});$('#evidencePrevious').addEventListener('click',()=>{page--;renderEvidence();});$('#evidenceNext').addEventListener('click',()=>{page++;renderEvidence();});render();$('#analysisMain').setAttribute('aria-busy','false');window.depositAnalysisPage=Object.freeze({get data(){return data;},get current(){return current;},get options(){return opts;}});
  }catch(error){$('#analysisError').hidden=false;$('#analysisError').textContent='動向分析を読み込めませんでした。時間をおいて再読み込みしてください。 '+error.message;$('#dataStatus').textContent='分析データの読み込みに失敗しました';$('#analysisMain').setAttribute('aria-busy','false');console.error(error);}}
  start();
})();
