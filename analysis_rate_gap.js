(function(root){
'use strict';
const TERMS=[12,36,60],BLUE='#0f5499',GRAY='#777777',GRID='#e5e5e5',e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),n=v=>v==null?'—':Number(v.toFixed(3)).toLocaleString('ja-JP'),avg=rs=>rs.length?rs.reduce((s,r)=>s+r.rate,0)/rs.length:null,pt=v=>v==null?'比較不可':(v>0?'+':'')+n(v)+'ポイント';
let mode='all',timer;
function rows(data,opts,months,paired=false){return Object.fromEntries(TERMS.map(term=>[term,months.map(month=>{
 const z=root.DepositInsights.compare(data,{...opts,term,month}).now,future=z.summary.bounds.future;
 let campaign=z.summary.campaignRateRows,normal=future?[]:z.normal.term;
 const normalBanks=new Set(normal.map(r=>r.bank)),common=new Set(campaign.map(r=>r.bank).filter(b=>normalBanks.has(b)));
 if(paired){campaign=campaign.filter(r=>common.has(r.bank));normal=normal.filter(r=>common.has(r.bank));}
 const ca=avg(campaign),no=avg(normal);
 return {month,through:z.summary.bounds.to,partial:z.summary.bounds.partial,future,campaign:ca,normal:no,gap:ca==null||no==null?null:ca-no,campaignCount:campaign.length,normalCount:normal.length,commonCount:common.size};
})]));}
function limits(values){if(!values.length)return [-.1,.1];const lo=Math.min(0,...values),hi=Math.max(0,...values),pad=Math.max(.04,(hi-lo)*.13);return [lo<0?lo-pad:0,hi>0?hi+pad:.1];}
function lineChart(ps,kind,domain,width){
 const w=Math.max(280,width),h=kind==='gap'?220:235,left=50,right=16,top=25,bottom=45,pw=w-left-right,ph=h-top-bottom,[min,max]=domain,x=i=>left+i*pw/Math.max(1,ps.length-1),y=v=>top+(max-v)/(max-min)*ph;
 const text=(xx,yy,s,extra='')=>`<text x="${xx}" y="${yy}" font-size="12" fill="#666" ${extra}>${e(s)}</text>`;
 const lines=kind==='gap'?[{key:'gap',color:BLUE,name:'平均金利差'}]:[{key:'campaign',color:BLUE,name:'キャンペーン'},{key:'normal',color:GRAY,name:'通常定期',dash:true}];
 let body='';for(let i=0;i<4;i++){const v=min+(max-min)*i/3;body+=`<line x1="${left}" x2="${w-right}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}"/>`+text(left-7,y(v)+4,n(v),'text-anchor="end"');}
 if(kind==='gap')body+=`<line x1="${left}" x2="${w-right}" y1="${y(0)}" y2="${y(0)}" stroke="#888" stroke-dasharray="3 3"/>`;
 for(const l of lines){let d='',connected=false;ps.forEach((p,i)=>{if(p[l.key]==null){connected=false;return;}d+=(connected?'L':'M')+x(i)+' '+y(p[l.key])+' ';connected=true;});if(d)body+=`<path data-gap-series="${l.key}" d="${d}" fill="none" stroke="${l.color}" stroke-width="${l.key==='normal'?2:2.5}"${l.dash?' stroke-dasharray="5 4"':''}/>`;
  ps.forEach((p,i)=>{if(p[l.key]==null)return;const tip=`${p.month}${p.partial?'（'+p.through+'まで・速報）':''}\nキャンペーン平均：${n(p.campaign)}％ / ${p.campaignCount}先\n通常定期平均：${n(p.normal)}％ / ${p.normalCount}先\n平均金利差：${pt(p.gap)}\n両方の金利がある先：${p.commonCount}先`;
   body+=`<g tabindex="0" data-tip="${e(tip)}" aria-label="${e(tip)}"><title>${e(tip)}</title><circle cx="${x(i)}" cy="${y(p[l.key])}" r="3" fill="${l.color}"/><circle cx="${x(i)}" cy="${y(p[l.key])}" r="11" fill="transparent"/></g>`;});
 }
 ps.forEach((p,i)=>{if(i===0||i===ps.length-1||i%3===0)body+=text(x(i),h-18,Number(p.month.slice(5))+'月'+(p.partial?'*':''),'text-anchor="middle"');});
 return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${kind==='gap'?'平均金利差（キャンペーン平均－通常定期平均）・ポイント':'通常定期とキャンペーンの平均金利・年率％'}"><title>${kind==='gap'?'平均金利差の月別推移':'2種類の平均金利の月別推移'}。欠損は補完しません。</title>${body}</svg>`;
}
function render(){
 const monthly=root.depositAnalysisEditorial,fiscal=root.fiscalReport,isFiscal=!!document.querySelector('#fiscalMain');if(isFiscal?!fiscal:!monthly)return;
 const data=isFiscal?root.fiscalReportData:monthly.data,opts=isFiscal?fiscal.options:monthly.options,months=isFiscal?fiscal.data.months:Array.from({length:12},(_,i)=>root.DepositInsights.monthShift(opts.month,i-11));
 const target=isFiscal?document.querySelector('#fyRates'):document.querySelector('#monthlyHistory');if(!target)return;
 let section=document.querySelector('#depositRateGap');if(!section){section=document.createElement('section');section.id='depositRateGap';section.className='chapter rate-gap-section';target.after(section);}
 const series=rows(data,opts,months,mode==='paired'),all=Object.values(series).flat(),rateDomain=limits(all.flatMap(p=>[p.campaign,p.normal]).filter(v=>v!=null)),gapDomain=limits(all.map(p=>p.gap).filter(v=>v!=null));
 const last=Object.entries(series).map(([term,ps])=>({term,point:ps.at(-1)})),valid=last.filter(r=>r.point.gap!=null),lead=valid.length===3?`最新月の平均金利差は、1年${pt(last[0].point.gap)}・3年${pt(last[1].point.gap)}・5年${pt(last[2].point.gap)}。`:'通常定期とキャンペーンの平均金利差を、1・3・5年で追う。';
 section.innerHTML=`<div class="chapter-title"><div><p class="kicker">CAMPAIGN PREMIUM / 1・3・5年</p><h2>キャンペーンは、通常定期より何ポイント高いか。</h2><p>${e(months[0]+'〜'+months.at(-1))} / 上段：平均金利（年率％） / 下段：平均金利差（ポイント）</p></div></div><div class="segmented" role="group" aria-label="平均金利差の対象先"><button type="button" data-gap-mode="all" aria-pressed="${mode==='all'}">全収録先の平均</button><button type="button" data-gap-mode="paired" aria-pressed="${mode==='paired'}">両方の金利がある先のみ</button></div><p class="rate-gap-reading">${e(lead)}</p><p class="source-note">${e(opts.type||'全業態')} / ${e(opts.region||'全地域')} / 通常定期：${opts.basis==='maximum'?'達成可能な最高金利':'標準金利'}。キャンペーンは当月に募集開始した同一年限の商品から各先最高金利を1つ採用。通常定期は月末（途中月はデータ基準日）の掲載水準です。</p><div class="rate-gap-grid"></div><p class="source-note">差＝キャンペーン平均－通常定期平均。正ならキャンペーンが高く、負なら通常定期が高い。${mode==='all'?'2種類の平均は対象先が異なるため、商品構成・金融機関の入替の影響を含みます。':'各月・各年限で両方の金利がある同じ金融機関に限定します。月をまたいで同じ先に固定した比較ではありません。'}対象者・金額帯などの商品条件まで同一とは限りません。欠損月・将来月の通常金利は補完せず、線をつなぎません。*は途中月。全3年限で、上段同士・下段同士の目盛りを統一しています。</p><details class="calculation"><summary>数値と計算方法・出典</summary><p>各金融機関を1票とする均等平均（表示は小数第3位、差は丸める前の値から計算）。通常金利は確認日・適用日以前へ遡って補完しません。条件付きキャンペーンを含みます。両方の金利がある先のみの場合は、同じ先の金利差の均等平均と一致します。出典：収録済み公式キャンペーン資料と通常金利履歴。</p><div class="table-scroll"><table><thead><tr><th>年限</th><th>月</th><th>キャンペーン平均・％</th><th>対象先</th><th>通常定期平均・％</th><th>対象先</th><th>差・ポイント</th><th>両方あり・先</th><th>集計末日</th></tr></thead><tbody>${Object.entries(series).flatMap(([t,ps])=>ps.map(p=>`<tr><td>${t/12}年</td><td>${p.month}${p.partial?'*':''}</td><td>${n(p.campaign)}</td><td>${p.campaignCount}</td><td>${n(p.normal)}</td><td>${p.normalCount}</td><td>${n(p.gap)}</td><td>${p.commonCount}</td><td>${p.through}</td></tr>`)).join('')}</tbody></table></div></details>`;
 const grid=section.querySelector('.rate-gap-grid');for(const t of TERMS){const ps=series[t],p=ps.at(-1),article=document.createElement('article');article.className='rate-gap-panel';article.dataset.gapTerm=t;grid.append(article);article.innerHTML=`<h3>${t/12}年定期</h3><p class="rate-gap-value">${pt(p.gap)}<small>${p.month} / ${p.campaignCount}先 − ${p.normalCount}先</small></p><p class="rate-gap-direct"><span>キャンペーン ${n(p.campaign)}％</span><span>通常定期 ${n(p.normal)}％</span></p><p class="rate-gap-unit">平均金利（年率％）</p><div class="rate-gap-level"></div><p class="rate-gap-unit">平均金利差（ポイント）</p><div class="rate-gap-difference"></div>`;const width=Math.max(280,Math.round(article.getBoundingClientRect().width));article.querySelector('.rate-gap-level').innerHTML=lineChart(ps,'level',rateDomain,width);article.querySelector('.rate-gap-difference').innerHTML=lineChart(ps,'gap',gapDomain,width);}
 root.depositRateGapReport={mode,options:{...opts},months:months.slice(),series,rateDomain,gapDomain,method:'Campaign launch-month bank maxima minus month-end normal bank representative means; equal bank weights.'};section.dataset.ready='true';
}
document.addEventListener('click',ev=>{const button=ev.target.closest('[data-gap-mode]');if(button){mode=button.dataset.gapMode;render();document.querySelector(`[data-gap-mode="${mode}"]`)?.focus({preventScroll:true});}});
root.addEventListener('deposit-multi-render',render);root.addEventListener('deposit-fiscal-render',render);root.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(render,180);});
root.DepositRateGap=Object.freeze({rows,limits});render();
})(window);
