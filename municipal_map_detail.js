/* Match national close-ups to existing prefecture geometry; do not change rate aggregation. */
(function(root){'use strict';
 let names=true;try{names=localStorage.getItem('municipal-map-labels')!=='off';}catch{}
 root.MunicipalityLabelPreference={get:()=>names,set:value=>{names=!!value;try{localStorage.setItem('municipal-map-labels',names?'on':'off');}catch{}document.querySelectorAll('#nmShowLabels,.municipality-show-labels').forEach(e=>e.checked=names);document.querySelectorAll('.municipality-label').forEach(e=>e.style.display=names?'':'none');schedule();}};
 let config,loadingConfig,configRetry=0,frame=0,busy=0,active=new Set();const cache=new Map(),requests=new Map(),retry=new Map(),ns='http://www.w3.org/2000/svg';
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});}
 root.refreshNationalMunicipalDetail=schedule;
 function json(url){return fetch(url).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();});}
 function configuration(){if(config||loadingConfig||Date.now()<configRetry)return;loadingConfig=json('r1_assets/municipal_geometry_projection.json?v=20261206-11').then(d=>{if(d.metadata.municipality_count!==1898)throw Error('境界の対応件数不一致');config=d;}).catch(()=>{configRetry=Date.now()+60000;}).finally(()=>{loadingConfig=null;schedule();});}
 function pathFor(f,c){const [sx,sy,tx,ty]=config.regions[c.region].affine,polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;return polys.map(p=>p.map(r=>r.map(([lon,lat],i)=>(i?'L':'M')+(sx*lon+tx).toFixed(4)+','+(sy*lat+ty).toFixed(4)).join('')+'Z').join('')).join('');}
 function detail(code,asset){
  if(cache.has(code)||requests.has(code)||busy>=4||Date.now()<(retry.get(code)||0))return;
  const e=config.prefectures.find(e=>e.code===code);if(!e)return;busy++;
  const byCode=new Map(asset.cities.map(c=>[c.code,c]));const p=json(e.geometry_url+'?v=20261206-9').then(d=>{const paths=new Map();for(const f of d.features){const c=byCode.get(f.properties.code);if(c)paths.set(c.code,pathFor(f,c));}if(!paths.size)throw Error('詳細境界なし');cache.set(code,paths);while(cache.size>8){const oldest=[...cache.keys()].find(k=>!active.has(k));if(!oldest)break;cache.delete(oldest);}retry.delete(code);}).catch(()=>retry.set(code,Date.now()+60000)).finally(()=>{requests.delete(code);busy--;schedule();});requests.set(code,p);
 }
 function render(){
  const state=root.nationalMunicipalState,svg=document.querySelector('#nmSvg');if(!state?.asset||!svg||document.querySelector('#nationalMunicipalMap')?.hidden)return;
  const asset=state.asset,view=svg.viewBox.baseVal,close=view.width<300,control=document.querySelector('#nmShowLabels');if(control){control.checked=names;if(!control.dataset.bound){control.dataset.bound='true';control.addEventListener('change',e=>root.MunicipalityLabelPreference.set(e.target.checked));}}
  let status=document.querySelector('#nmGeometryStatus');if(!status){status=document.createElement('p');status.id='nmGeometryStatus';status.className='nm-map-hint';svg.parentElement.after(status);}
  const intersects=c=>c.bounds[0]<view.x+view.width&&c.bounds[2]>view.x&&c.bounds[1]<view.y+view.height&&c.bounds[3]>view.y;
  const visible=asset.cities.filter(intersects),cx=view.x+view.width/2,cy=view.y+view.height/2,scores=new Map();
  for(const c of visible){const b=c.bounds,d=((b[0]+b[2])/2-cx)**2+((b[1]+b[3])/2-cy)**2;scores.set(c.prefecture_code,Math.min(scores.get(c.prefecture_code)??Infinity,d));}
  active=new Set(close?[...scores].sort((a,b)=>a[1]-b[1]).slice(0,8).map(x=>x[0]):[]);
  if(close){configuration();if(config)for(const code of active)detail(code,asset);}
  if(!svg.mapBoundaryPaths)svg.mapBoundaryPaths=new Map([...svg.querySelectorAll('[data-city]')].map(p=>[p.dataset.city,p]));
  for(const c of asset.cities){const p=svg.mapBoundaryPaths.get(c.code);if(!p)continue;const d=close&&active.has(c.prefecture_code)?cache.get(c.prefecture_code)?.get(c.code):null,next=d||c.d;if(p.getAttribute('d')!==next)p.setAttribute('d',next);const kind=d?'detail':'overview';if(p.dataset.geometry!==kind)p.dataset.geometry=kind;}
  const pending=close&&(!config||[...active].some(c=>!cache.has(c)&&!retry.has(c))),failed=close&&((!config&&Date.now()<configRetry)||[...active].some(c=>retry.has(c)));
  status.textContent=close?(failed?'詳細地図を取得できない地域があります。表示中の輪郭を維持しています。':pending?'拡大した地域の詳細な境界を読み込んでいます…':'県別地図と同じ詳細な境界を表示しています。')+(names?' 市区町村名を表示（重なりは自動調整）。':' 市区町村名は非表示。'):'全国表示の輪郭。拡大すると詳細な境界'+(names?'と市区町村名':'')+'を表示します。';
  svg.dataset.detailStatus=failed?'error':pending?'loading':close?'ready':'overview';
  let layer=svg.querySelector('.nm-municipality-labels');if(!layer){layer=document.createElementNS(ns,'g');layer.classList.add('nm-municipality-labels');layer.setAttribute('aria-hidden','true');svg.appendChild(layer);}layer.replaceChildren();
  if(!names||!close||!config)return;
  const matrix=svg.getScreenCTM();if(!matrix)return;const scale=Math.hypot(matrix.a,matrix.b),font=12/scale,boxes=[],groups=new Map(state.summary.groups.map(g=>[g.code,g])),candidates=visible.filter(c=>groups.get(c.code)?.locatedCount).sort((a,b)=>(b.code===state.selected)-(a.code===state.selected)||((b.bounds[2]-b.bounds[0])*(b.bounds[3]-b.bounds[1]))-((a.bounds[2]-a.bounds[0])*(a.bounds[3]-a.bounds[1])));
  for(const c of candidates){const pos=config.labels[c.code];if(!pos)continue;const p=svg.createSVGPoint();p.x=pos[0];p.y=pos[1];const screen=p.matrixTransform(matrix),text=c.name.replace(/^(.+市)(.+区)$/,'$1・$2'),w=text.length*12+6,box=[screen.x-w/2,screen.y-8,screen.x+w/2,screen.y+8];if(c.code!==state.selected&&boxes.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))continue;boxes.push(box);const t=document.createElementNS(ns,'text');t.setAttribute('x',pos[0]);t.setAttribute('y',pos[1]);t.setAttribute('text-anchor','middle');t.setAttribute('dominant-baseline','central');t.style.fontSize=font+'px';t.style.strokeWidth=(2.4/scale)+'px';t.textContent=text;layer.appendChild(t);}
 }
})(typeof window==='undefined'?globalThis:window);
