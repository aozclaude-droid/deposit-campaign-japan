(function(root){
 'use strict';
 const I=root.DepositInsights,esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 const COLORS={now:'#205fba',previous:'#087f80',year:'#ac6b19'},KEYS=['now','previous','year'];let nextId=0;
 const value=n=>n==null?'資料不足':Number(n).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+'％',count=n=>Number(n).toLocaleString('ja-JP'),term=n=>Number(n)%12?n+'か月':n/12+'年';
 function chartData(data,opts){
  const c=I.compare(data,opts),periods=KEYS.map(k=>({key:k,label:c[k].label,month:c[k].month,range:c[k].summary.bounds.from+'〜'+c[k].summary.bounds.to,available:c[k].available,color:COLORS[k]}));
  const metric=(name,field)=>({name,values:KEYS.map(k=>({key:k,value:c[k].available&&c[k].metrics.rateCount?c[k].metrics[field]:null,n:c[k].metrics.rateCount,denominator:c[k].metrics.rateCount,unit:'先'}))});
  const campaign={title:term(opts.term)+'キャンペーンの金利水準',kind:'rate',rows:[metric('平均金利','average'),metric('中央値','median')]};
  const mix={title:'預入期間の取扱枠の構成比',kind:'share',rows:[['short','1年以内'],['medium','1年超3年以内'],['long','3年超']].map(([field,name])=>({name,values:KEYS.map(k=>({key:k,value:c[k].available?c[k].metrics[field].share:null,n:c[k].metrics[field].count,denominator:c[k].metrics.knownTerms,unit:'商品'}))}))};
  const labels={newFunds:'新規資金',newCustomer:'新規口座・初回取引',pension:'年金',online:'ネット・アプリ・ATM',age:'年齢',investment:'投資信託等とのセット',membership:'組合員・会員'};
  const conditions={title:'対象条件の記載比率',kind:'share',rows:Object.entries(labels).map(([field,name])=>({name,values:KEYS.map(k=>({key:k,value:c[k].available?c[k].metrics.conditions[field].share:null,n:c[k].metrics.conditions[field].count,denominator:c[k].metrics.conditionKnown,unit:'商品'}))}))};
  function normal(family){return {title:(family==='ordinary'?'普通預金':term(opts.term)+'通常定期')+'の同条件比較',pairs:['previous','year'].map(k=>{const pair=c[k].normalPaired[family],available=c[k].available&&pair.count>0;return{key:k,title:c[k].label+'との比較',n:available?pair.count:0,values:[{key:k,value:available?mean(pair.pairs.map(r=>r.before)):null,n:available?pair.count:0,denominator:available?pair.count:0,unit:'先'},{key:'now',value:available?mean(pair.pairs.map(r=>r.after)):null,n:available?pair.count:0,denominator:available?pair.count:0,unit:'先'}]};})};}
  return {periods,campaign,mix,conditions,ordinary:normal('ordinary'),term:normal('term'),opts:{...opts},partialDay:c.day,planned:c.planned};
 }
 function legend(periods){return '<ul class="analysis-chart-legend">'+periods.map(p=>`<li><span style="background:${p.color}"></span><b>${esc(p.label)}</b> ${esc(p.month)}<small>${esc(p.range)}</small></li>`).join('')+'</ul>';}
 function niceMax(values){const max=Math.max(0,...values.filter(n=>n!==null&&Number.isFinite(n)));if(!max)return 1;const rough=max/4,magnitude=10**Math.floor(Math.log10(rough)),scaled=rough/magnitude,step=(scaled<=1?1:scaled<=2?2:scaled<=2.5?2.5:scaled<=5?5:10)*magnitude;return Math.ceil(max/step)*step;}
 function labelFor(v,p,kind){return `${p.label} ${p.month}：${value(v.value)}／${kind==='share'?`${count(v.n)} / ${count(v.denominator)}商品`:`対象 ${count(v.n)}先`}`;}
 function table(spec,periods){return `<details class="analysis-chart-data"><summary>数値と集計母数を確認</summary><div class="table-scroll"><table><caption>${esc(spec.title)}</caption><thead><tr><th>項目</th>${periods.map(p=>`<th>${esc(p.label)} ${esc(p.month)}</th>`).join('')}</tr></thead><tbody>${spec.rows.map(r=>`<tr><th scope="row">${esc(r.name)}</th>${r.values.map(v=>`<td>${esc(value(v.value))}<br><small>${v.value==null?'比較資料なし':spec.kind==='share'?`${count(v.n)} / ${count(v.denominator)}商品`:`対象${count(v.n)}先`}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;}
 function svgStart(id,title,description,w,h,compact){return `<div class="analysis-chart-scroll${compact?' compact-chart-scroll':''}" tabindex="0" aria-label="グラフ。表示幅が足りない場合は横にスクロールできます"><svg class="analysis-comparison-svg${compact?' compact-comparison-svg':''}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="${id}-title ${id}-desc"><title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(description)}</desc>`;}
 function vertical(spec,periods,options={}){
  const compact=!!options.compact,w=compact?540:900,h=compact?320:350,left=compact?70:80,right=compact?25:35,top=45,bottom=compact?60:65,pw=w-left-right,ph=h-top-bottom,max=options.max||niceMax(spec.rows.flatMap(r=>r.values.map(v=>v.value))),id='analysis-comparison-'+(++nextId);let svg=svgStart(id,spec.title,'縦棒。縦軸は金利（年率％）、ゼロ始点。資料不足は棒を描かず表示。'+periods.map(p=>p.label+' '+p.range).join('、'),w,h,compact);
  const rough=max/4,magnitude=10**Math.floor(Math.log10(rough)),scaled=rough/magnitude,tickStep=(scaled<=1?1:scaled<=2?2:scaled<=2.5?2.5:scaled<=5?5:10)*magnitude;
  for(let n=0;n<=max+1e-9;n+=tickStep){const y=top+ph-ph*n/max;svg+=`<line x1="${left}" y1="${y}" x2="${w-right}" y2="${y}" class="analysis-chart-grid"/><text x="${left-12}" y="${y+5}" text-anchor="end" class="analysis-chart-axis">${esc(value(n))}</text>`;}
  const groupWidth=pw/spec.rows.length,bar=Math.min(compact?100:68,groupWidth/(periods.length+1.8)),gap=compact?22:14;
  spec.rows.forEach((row,i)=>{const total=periods.length*bar+(periods.length-1)*gap,origin=left+groupWidth*i+(groupWidth-total)/2;
   row.values.forEach((v,j)=>{const p=periods.find(p=>p.key===v.key)||periods[j],x=origin+j*(bar+gap);if(v.value==null){svg+=`<text x="${x+bar/2}" y="${top+ph-15}" text-anchor="middle" class="analysis-chart-missing">資料不足</text>`;return;}
    const height=v.value/max*ph,y=top+ph-height;svg+=`<rect class="analysis-chart-bar" x="${x}" y="${y}" width="${bar}" height="${Math.max(0,height)}" rx="4" fill="${p.color}" data-key="${v.key}" data-value="${v.value}" tabindex="0" aria-label="${esc(row.name+'／'+labelFor(v,p,'rate'))}"><title>${esc(row.name+'／'+labelFor(v,p,'rate'))}</title></rect><text x="${x+bar/2}" y="${Math.max(24,y-12)}" text-anchor="middle" class="analysis-chart-value">${esc(value(v.value))}</text>`;
   });svg+=`<text x="${left+groupWidth*(i+.5)}" y="${h-25}" text-anchor="middle" class="analysis-chart-category">${esc(row.name)}</text>`;
  });svg+='</svg></div>';return `<figure class="analysis-chart-figure" data-chart-kind="${options.chartKind||'campaign-rate'}"><figcaption>${esc(spec.title)}</figcaption>${svg}${table(spec,periods)}</figure>`;
 }
 function horizontal(spec,periods,chartKind){
  const w=940,left=220,right=150,top=38,bar=17,spacing=12,group=periods.length*(bar+spacing)+31,h=top+group*spec.rows.length+42,pw=w-left-right,id='analysis-comparison-'+(++nextId);let svg=svgStart(id,spec.title,'横棒。横軸は商品比率0〜100％。分類に重複があるため積み上げません。ゼロと資料不足は区別します。',w,h,false);
  for(let i=0;i<=4;i++){const x=left+pw*i/4;svg+=`<line x1="${x}" y1="${top-13}" x2="${x}" y2="${h-40}" class="analysis-chart-grid"/><text x="${x}" y="${h-12}" text-anchor="middle" class="analysis-chart-axis">${i*25}％</text>`;}
  spec.rows.forEach((row,i)=>{const gy=top+i*group;svg+=`<text x="${left-18}" y="${gy+32}" text-anchor="end" class="analysis-chart-category">${esc(row.name)}</text>`;row.values.forEach((v,j)=>{const p=periods.find(p=>p.key===v.key)||periods[j],y=gy+j*(bar+spacing);if(v.value==null){svg+=`<text x="${left+10}" y="${y+14}" class="analysis-chart-missing">資料不足</text>`;return;}
    svg+=`<rect class="analysis-chart-bar" x="${left}" y="${y}" width="${Math.max(0,pw*v.value/100)}" height="${bar}" rx="3" fill="${p.color}" data-key="${v.key}" data-value="${v.value}" tabindex="0" aria-label="${esc(row.name+'／'+labelFor(v,p,'share'))}"><title>${esc(row.name+'／'+labelFor(v,p,'share'))}</title></rect><text x="${left+pw+14}" y="${y+14}" class="analysis-chart-value">${v.value.toFixed(1)}％ <tspan class="analysis-chart-axis">(${count(v.n)}/${count(v.denominator)})</tspan></text>`;
   });});svg+='</svg></div>';return `<figure class="analysis-chart-figure" data-chart-kind="${chartKind}"><figcaption>${esc(spec.title)}</figcaption>${svg}${table(spec,periods)}</figure>`;
 }
 function paired(spec,periods,family){
  const max=niceMax(spec.pairs.flatMap(p=>p.values.map(v=>v.value)));return `<div class="analysis-normal-pairs">${spec.pairs.map(pair=>{const ps=pair.values.map(v=>periods.find(p=>p.key===v.key)),title=spec.title+'・'+pair.title;if(!pair.n)return `<figure class="analysis-chart-figure missing-comparison" data-chart-kind="${family}-${pair.key}"><figcaption>${esc(title)}</figcaption><p class="analysis-chart-empty">同条件の比較資料が不足しているため、グラフを表示しません。</p><p class="small-note">ゼロ変化を意味しません。</p></figure>`;return `<div>${legend(ps)}${vertical({title:title+'（同条件'+count(pair.n)+'先）',kind:'rate',rows:[{name:'同条件の掲載金利平均',values:pair.values}]},ps,{compact:true,max,chartKind:family+'-'+pair.key})}</div>`;}).join('')}</div><p class="small-note">比較ごとに同じ商品・年限・金額帯・条件の先をそろえています。前月比較と前年同月比較では対象先が異なり、当月の平均も異なる場合があります。</p>`;
 }
 function block(content,periods,note){return `<div class="analysis-chart-block">${legend(periods)}${content}<p class="small-note">${esc(note)} 棒にカーソルを合わせると数値・母数を確認できます。狭い画面ではグラフを横にスクロールできます。</p></div>`;}
 function sectionHTML(spec,kind){
  if(kind==='campaign')return block(vertical(spec.campaign,spec.periods),spec.periods,'選択年限の各金融機関の最高提示金利を1つずつ選んだ平均・中央値。期ごとに対象先の構成は異なります。');
  if(kind==='mix')return block(horizontal(spec.mix,spec.periods,'term-mix'),spec.periods,'年限を確認できる商品が母数。複数年限の商品は複数の区分に入るため、比率の合計は100％になりません。');
  if(kind==='conditions')return block(horizontal(spec.conditions,spec.periods,'condition-mix'),spec.periods,'対象者・金利条件の記載がある商品が母数。キーワードの記載比率であり、すべてが必須条件であることを示すものではありません。');
  return `<div class="analysis-chart-block">${paired(spec[kind],spec.periods,kind)}</div>`;
 }
 function renderPage(data,opts){
  const spec=chartData(data,opts),articles=document.querySelectorAll('#monthlyNarrative > .narrative-block'),kinds=['campaign','mix','conditions','ordinary','term'];
  kinds.forEach((kind,i)=>{if(articles[i])articles[i].insertAdjacentHTML('beforeend',sectionHTML(spec,kind));});
  for(const [selector,key] of [['#industryNarrative','type'],['#regionNarrative','region']])for(const article of document.querySelectorAll(selector+' .group-review')){
    const label=article.querySelector('h3')?.textContent;if(!label)continue;const details=document.createElement('details');details.className='analysis-segment-charts';details.dataset.chartScopeKey=key;details.dataset.chartScopeLabel=label;details.innerHTML='<summary>この'+(key==='type'?'業態':'地域')+'の金利・期間・条件の比較グラフを表示</summary><div class="analysis-segment-chart-body"></div>';details.addEventListener('toggle',()=>{if(!details.open||details.dataset.rendered)return;const scoped=chartData(data,{...opts,[key]:label});details.querySelector('.analysis-segment-chart-body').innerHTML=kinds.map(kind=>sectionHTML(scoped,kind)).join('');details.dataset.rendered='true';});article.appendChild(details);
  }
  const valueNode=document.getElementById('analysisChartScope');if(valueNode)valueNode.textContent=`グラフと文章は同じ集計値を使用しています。${spec.partialDay?'比較月も1〜'+spec.partialDay+'日で統一。':'各月全体で比較。'}${spec.planned?'選択月は予定情報です。':''}`;
  root.depositAnalysisChartsState=spec;
 }
 root.DepositAnalysisCharts=Object.freeze({chartData,niceMax,renderPage,sectionHTML});
})(typeof window!=='undefined'?window:globalThis);
