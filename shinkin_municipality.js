(function(root){'use strict';
const COLORS=['#2166ac','#4393c3','#6ca6d0','#9aafd4','#b6a5ce','#cd91b6','#df7e91','#d6604d','#b2182b'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rounded=n=>Number.isFinite(n)?Number(n.toFixed(6)):null;
const formatRate=n=>Number.isFinite(n)?Number(n.toFixed(3)).toLocaleString('ja-JP',{maximumFractionDigits:3})+'%':'—';
function rateExtent(groups){const values=groups.map(g=>g.averageRate).filter(Number.isFinite);return {min:values.length?Math.min(...values):null,max:values.length?Math.max(...values):null};}
function colorFor(value,min,max){if(!Number.isFinite(value))return '#e5e9ef';value=rounded(value);min=rounded(min);max=rounded(max);if(min===null||max===null||max<=min)return COLORS[3];return COLORS[Math.min(8,Math.max(0,Math.floor((value-min)/(max-min)*9)))];}

const MUNICIPAL_TYPES=['地方銀行','信用金庫','信用組合'];
const institutionType=x=>x.institution_type||x.records?.[0]?.institution_type||'';
const selectedMunicipalTypes=data=>(data?.institutionTypes||[]).length?data.institutionTypes.filter(x=>MUNICIPAL_TYPES.includes(x)):MUNICIPAL_TYPES;
const typeLabel=data=>selectedMunicipalTypes(data).length===3?'地方銀行・信用金庫・信用組合':selectedMunicipalTypes(data).join('・');
const allMunicipalRates=data=>(data?.municipalityAllInstitutions||data?.selectedTypeRankingInstitutions||data?.regionalInstitutions||[]).filter(x=>MUNICIPAL_TYPES.includes(institutionType(x))&&Number.isFinite(x.averageRate));
function industryOptions(data){const t=selectedMunicipalTypes(data),value=t.length===3?'all':t.length===1?t[0]:'multiple';return (value==='multiple'?'<option value="multiple">選択した複数業態</option>':'')+[['all','3業態を合計'],...MUNICIPAL_TYPES.map(x=>[x,x])].map(([v,l])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+l+'</option>').join('');}
function switchIndustry(value){if(value==='multiple')return;const select=document.querySelector('#heatmapInstitutionTypeFilter');if(!select)return;const t=value==='all'?MUNICIPAL_TYPES:[value];for(const o of select.options)o.selected=t.includes(o.value)||t.includes(o.textContent.trim());select.dispatchEvent(new Event('change',{bubbles:true}));}
function coverageHtml(banks,data){const t=selectedMunicipalTypes(data),b=banks.filter(x=>t.includes(x.institution_type)),rows=MUNICIPAL_TYPES.filter(x=>t.includes(x)).map(type=>{const a=b.filter(x=>x.institution_type===type),verified=a.filter(x=>x.branch_address_count>0).length,one=a.filter(x=>x.coverage_status==='OFFICIAL_SINGLE_OFFICE').length;return '<tr><th>'+type+'</th><td>'+a.length+'先</td><td>'+verified+'先</td><td>'+one+'先</td><td>'+(a.length-verified)+'先</td><td>'+a.reduce((n,x)=>n+(x.location_count||0),0).toLocaleString('ja-JP')+'件</td></tr>';}).join('');return '<details class="municipal-coverage"><summary>所在地の収録状況（未収録を店舗なしとは扱いません）</summary><p>公式店舗検索・店舗一覧・金融庁の資料を照合しています。公表店舗数1の先は、金融庁2026年一覧の店舗数と登録本店を照合した区分です。公表一覧の基準と確認済み住所を示すもので、全支店の網羅性を一律に保証するものではありません。ATM単独・ネット専用店・営業区域だけの情報は除外。取得・照査日：2026年12月6日。</p><div class="table-scroll"><table class="heatmap-detail-table"><thead><tr><th>業態</th><th>母集団</th><th>公式資料で住所確認</th><th>うち公表店舗数1</th><th>登録本店のみ</th><th>収録所在地</th></tr></thead><tbody>'+rows+'</tbody></table></div><details><summary>金融機関別の確認状況</summary><div class="table-scroll"><table class="heatmap-detail-table"><thead><tr><th>金融機関</th><th>業態</th><th>所在地数</th><th>取得状態</th></tr></thead><tbody>'+b.map(x=>'<tr><th><a href="index.html?institution='+encodeURIComponent(x.name)+'">'+esc(x.name)+'</a></th><td>'+x.institution_type+'</td><td>'+(x.location_count||0)+'</td><td>'+(x.coverage_status==='OFFICIAL_SINGLE_OFFICE'?'金融庁2026年一覧：公表店舗数1・登録本店と照合':x.branch_address_count?'公式店舗住所を取得（全店網羅性は未確認）':'金融庁登録本店のみ・支店一覧未確認')+'</td></tr>').join('')+'</tbody></table></div></details></details>';}

function creditInstitutions(data){return allMunicipalRates(data).filter(x=>selectedMunicipalTypes(data).includes(institutionType(x)));}
function buildMunicipalities({data,branchData,geoJson,mode='branches'}){
 const rates=new Map(creditInstitutions(data).map(x=>[x.institution,x])),names=new Map(geoJson.features.map(f=>[f.properties.code,f.properties.name.replace(branchData.metadata.prefecture,'')])),groups=new Map();
 for(const source of branchData.institutions){if(!selectedMunicipalTypes(data).includes(source.institution_type))continue;const coverage=mode==='headquarters'?(source.headquarters?.code?.startsWith(branchData.metadata.prefecture_code)?{[source.headquarters.code]:1}:{}):source.coverage;
  for(const [code,count] of Object.entries(coverage||{})){if(!names.has(code))continue;if(!groups.has(code))groups.set(code,{code,municipality:names.get(code),members:[]});const rate=rates.get(source.institution);groups.get(code).members.push({...(rate||{}),institution:source.institution,rate:rate?.averageRate??null,source,branchCount:mode==='branches'?count:1,stores:mode==='headquarters'?[{name:source.headquarters.evidence_method==='FSA_REGISTERED_HEADQUARTERS'?'本店（金融庁登録所在地）':'本店',address:source.headquarters.address||'',source_url:source.headquarters.source_url||source.source_url,municipality_code:code}]:source.stores.filter(s=>s.municipality_code===code)});}
 }
 return [...groups.values()].map(g=>{const valid=g.members.filter(x=>Number.isFinite(x.rate));return {...g,institutions:valid,averageRate:valid.length?valid.reduce((s,x)=>s+x.rate,0)/valid.length:null,maximumRate:valid.length?Math.max(...valid.map(x=>x.maximumRate??x.rate)):null,institutionCount:valid.length,locatedInstitutionCount:g.members.length,confirmedBranchCount:g.members.reduce((s,x)=>s+x.branchCount,0)};}).sort((a,b)=>(b.averageRate??-Infinity)-(a.averageRate??-Infinity)||a.municipality.localeCompare(b.municipality,'ja'));
}
function ranks(groups){let last=null,rank=0;return groups.map((g,i)=>{const n=rounded(g.averageRate);if(i===0||n!==last)rank=i+1;last=n;return {...g,rank};});}
root.ShinkinMunicipalityModel={buildMunicipalities,rateExtent,colorFor,creditInstitutions,ranks,rounded,selectedMunicipalTypes,typeLabel,allMunicipalRates,industryOptions,switchIndustry,coverageHtml};
if(typeof document==='undefined')return;
const MANIFEST='r1_assets/municipal_locations/manifest.json?v=20261206-9',cache=new Map();let coverageBanks=[],manifestPromise,mode='branches',selected='',scaleMode='filtered';const scaleCache=new WeakMap(),viewportCache=new Map();try{if(localStorage.getItem('municipality-color-scale')==='national')scaleMode='national';}catch{}
const profile=name=>'<a href="index.html?institution='+encodeURIComponent(name)+'">'+esc(name)+'</a>';
function json(url){return fetch(url).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();});}
function manifest(){if(!manifestPromise)manifestPromise=json(MANIFEST).then(m=>{coverageBanks=m.metadata.banks;return m;}).catch(e=>{manifestPromise=null;throw e;});return manifestPromise;}
function load(entry){if(cache.has(entry.code)){const p=cache.get(entry.code);cache.delete(entry.code);cache.set(entry.code,p);return p;}const p=Promise.all([json(entry.geometry_url+'?v=20261206-9'),json(entry.stores_url+'?v=20261206-9')]).catch(e=>{cache.delete(entry.code);throw e;});cache.set(entry.code,p);while(cache.size>3)cache.delete(cache.keys().next().value);return p;}
  function walkCoordinates(value, callback) {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
      callback(value);
      return;
    }
    value.forEach((child) => walkCoordinates(child, callback));
  }

  function projection(geoJson, width, height, padding) {
    let minLon = Infinity;
    let minLat = Infinity;
    let maxLon = -Infinity;
    let maxLat = -Infinity;
    geoJson.features.forEach((feature) => walkCoordinates(feature.geometry.coordinates, ([lon, lat]) => {
      minLon = Math.min(minLon, lon);
      minLat = Math.min(minLat, lat);
      maxLon = Math.max(maxLon, lon);
      maxLat = Math.max(maxLat, lat);
    }));
    const cosLat=Math.cos((minLat+maxLat)/2*Math.PI/180);const lonRange = (maxLon - minLon)*cosLat || 1;
    const latRange = maxLat - minLat || 1;
    const scale = Math.min((width - padding * 2) / lonRange, (height - padding * 2) / latRange);
    const offsetX = (width - lonRange * scale) / 2;
    const offsetY = (height - latRange * scale) / 2;
    return ([lon, lat]) => [offsetX + (lon - minLon) * cosLat * scale, offsetY + (maxLat - lat) * scale];
  }

  function geometryPath(geometry, project) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    return polygons.map((polygon) => polygon.map((ring) => ring.map((point, index) => {
      const [x, y] = project(point);
      return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
    }).join("") + "Z").join("")).join("");
  }

  function ringArea(ring) {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    }
    return Math.abs(area / 2);
  }

  function labelPoint(geometry, project) {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    const outer = polygons.map((polygon) => polygon[0]).sort((a, b) => ringArea(b) - ringArea(a))[0] || [];
    if (!outer.length) return [0, 0];
    const bounds = outer.reduce((box, point) => ({
      minX: Math.min(box.minX, point[0]), maxX: Math.max(box.maxX, point[0]),
      minY: Math.min(box.minY, point[1]), maxY: Math.max(box.maxY, point[1])
    }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
    return project([(bounds.minX + bounds.maxX) / 2, (bounds.minY + bounds.maxY) / 2]);
  }

  function labelColor(backgroundColor) {
    const hex = String(backgroundColor || "").replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return "#26384f";
    const channel = (offset) => {
      const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
    return luminance < 0.34 ? "#ffffff" : "#26384f";
  }


function selectedTable(group,data){
 if(!group)return '<div class="heatmap-empty">地図またはランキングから市区町村を選択してください。</div>';
 const members=group.members||[],sorted=ranks(members.slice().sort((a,b)=>(b.rate??-Infinity)-(a.rate??-Infinity)||a.institution.localeCompare(b.institution,'ja')).map(x=>({...x,averageRate:x.rate}))),rows=sorted.map(x=>'<tr><td>'+(Number.isFinite(x.rate)?x.rank:'—')+'</td><th scope="row">'+profile(x.institution)+(x.source?.coverage_status==='OFFICIAL_SINGLE_OFFICE'?'<small class="municipality-condition">金融庁2026年一覧：公表店舗数1</small>':'')+(x.source?.coverage_status==='REGISTERED_HEADQUARTERS_ONLY'?'<small class="municipality-condition">登録本店のみ・支店取得未完了</small>':'')+(x.condition_label?'<small class="municipality-condition">'+esc(x.condition_label)+'</small>':'')+'</th><td>'+x.branchCount+(mode==='branches'?'件':'本店')+'</td><td class="rate">'+formatRate(x.rate)+'</td><td>'+formatRate(x.maximumRate??x.rate)+'</td><td>'+esc(x.source_date||'')+'</td></tr>').join('');
 const stores=members.flatMap(x=>x.stores.map(s=>({...s,institution:x.institution}))),locations=stores.map(s=>'<tr><th scope="row">'+profile(s.institution)+'</th><td><a href="'+esc(s.source_url)+'" target="_blank" rel="noopener">'+esc(s.name)+'</a></td><td>'+esc(s.address)+'</td></tr>').join('');
 return '<div class="municipality-selected-head"><div><h5>'+esc(group.municipality)+'・金融機関別内訳</h5><span>'+group.institutionCount+'先の金利を比較 / 所在確認 '+members.length+'先</span></div><strong>'+formatRate(group.averageRate)+'</strong></div>'+(rows?'<div class="table-scroll"><table class="heatmap-detail-table"><thead><tr><th>順位</th><th>金融機関・金利条件</th><th>'+ (mode==='branches'?'収録所在地数':'所在地')+'</th><th>'+esc(data.rateLabel||'機関内平均')+'</th><th>最高金利</th><th>金利の基準日</th></tr></thead><tbody>'+rows+'</tbody></table></div><details class="municipality-store-details"><summary>店舗名・所在地・公式検索を確認（'+stores.length+'件）</summary><div class="table-scroll"><table class="heatmap-detail-table"><thead><tr><th>金融機関</th><th>店舗名</th><th>所在地</th></tr></thead><tbody>'+locations+'</tbody></table></div></details>':'<div class="heatmap-empty">この市区町村の店舗情報は収録されていません。店舗が存在しないと断定するものではありません。</div>');
}
function draw(section,geoJson,branchData,entry,data,allEntries){
 if(!section.isConnected)return;
 const previousView=section.querySelector('svg.municipality-map')?.getAttribute('viewBox').split(/\s+/).map(Number)||viewportCache.get(entry.code);const renderId=section.colorScaleRender=(section.colorScaleRender||0)+1,locationMode=mode;const groups=buildMunicipalities({data,branchData,geoJson,mode}),byCode=new Map(groups.map(g=>[g.code,g])),comparable=ranks(groups.filter(g=>Number.isFinite(g.averageRate))),reference=scaleCache.get(data)?.get(mode),scalePending=scaleMode==='national'&&!reference,{min,max}=scaleMode==='national'?(reference||{min:null,max:null}):rateExtent(comparable);
 if(!geoJson.features.some(f=>f.properties.code===selected))selected=comparable[0]?.code||groups[0]?.code||'';
 const width=900,height=640,project=projection(geoJson,width,height,24),paths=geoJson.features.map(f=>{const g=byCode.get(f.properties.code),name=f.properties.name.replace(entry.name,''),label=name+'：'+(Number.isFinite(g?.averageRate)?formatRate(g.averageRate)+' / '+g.institutionCount+'金融機関':g?'店舗情報あり・選択条件の比較可能金利なし':'店舗情報の収録なし'),fill=g&&!Number.isFinite(g.averageRate)?'url(#municipalityMissingRate)':colorFor(g?.averageRate,min,max);return '<path class="municipality-shape has-data'+(f.properties.code===selected?' is-selected':'')+'" data-code="'+f.properties.code+'" d="'+geometryPath(f.geometry,project)+'" style="fill:'+fill+'" fill-rule="evenodd" role="button" tabindex="0" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></path>';}).join('');
 const labels=geoJson.features.filter(f=>byCode.has(f.properties.code)).map(f=>{const [x,y]=labelPoint(f.geometry,project),g=byCode.get(f.properties.code),textColor=labelColor(colorFor(g.averageRate,min,max));return '<text class="municipality-label" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" style="fill:'+textColor+';stroke:'+(textColor==='#ffffff'?'#3a3a3a':'#ffffff')+'">'+esc(g.municipality.replace(/^(.+市)(.+区)$/,'$2'))+'</text>';}).join('');
 const ranking=comparable.map(g=>'<button type="button" class="municipality-ranking-row'+(g.code===selected?' is-selected':'')+'" data-code="'+g.code+'"><span class="rank">'+g.rank+'</span><span><span class="name">'+esc(g.municipality)+'</span><span class="meta">'+g.institutionCount+' / 所在 '+g.locatedInstitutionCount+'先'+(mode==='branches'?' / '+g.confirmedBranchCount+'件':'')+'</span></span><span class="rate">'+formatRate(g.averageRate)+'</span></button>').join('');
 const missing=groups.filter(g=>!Number.isFinite(g.averageRate)).length,summary=entry.municipality_count+'市区町村 / 所在情報 '+groups.length+' / 金利比較 '+comparable.length+(missing?'（金利なし '+missing+'）':''),term=data.mode==='base_ordinary'?'普通預金':data.term?.label||'',metric=data.mode==='campaign'?'キャンペーン金利（機関内平均）':data.rateLabel||'通常金利';
 section.innerHTML='<div class="municipality-prototype-head"><div><p class="section-kicker">MUNICIPALITY RATE MAP / 47 PREFECTURES</p><h4>'+esc(entry.name)+'・'+esc(typeLabel(data))+' 市区町村金利ヒートマップ</h4><p class="muted">'+esc(data.asOfLabel||'')+' / '+esc(data.label||'預金')+' / '+esc(term)+' / '+esc(metric)+'。'+(mode==='branches'?'本支店の所在地を収録した金融機関を1先ずつ数えた均等平均。':'本店の所在地を基準とした均等平均。')+' 地方銀行・信用組合は確認済み住所と登録本店を収録し、全支店の網羅性は未確認です。</p></div><span class="municipality-prototype-badge">地方銀行・信用金庫・信用組合 / 47都道府県</span></div>'+
 '<div class="municipality-mode-row"><label>業態<select class="municipality-industry">'+industryOptions(data)+'</select></label><label class="municipality-prefecture-label">都道府県<select class="municipality-prefecture" aria-label="市区町村地図の都道府県">'+allEntries.map(e=>'<option value="'+esc(e.name)+'"'+(e.code===entry.code?' selected':'')+'>'+esc(e.name)+'</option>').join('')+'</select></label><div><span class="municipality-control-label">所在地の基準</span><div class="municipality-mode-switch" role="group" aria-label="所在地の基準"><button type="button" class="municipality-mode-button'+(mode==='branches'?' is-active':'')+'" data-mode="branches" aria-pressed="'+(mode==='branches')+'">本支店所在地</button><button type="button" class="municipality-mode-button'+(mode==='headquarters'?' is-active':'')+'" data-mode="headquarters" aria-pressed="'+(mode==='headquarters')+'">本店所在地</button></div></div><label><span class="municipality-control-label">色の比較範囲</span><select class="municipality-color-scale" aria-label="県別地図の色の比較範囲"><option value="filtered"'+(scaleMode==='filtered'?' selected':'')+'>県内基準（選択年限・業態内）</option><option value="national"'+(scaleMode==='national'?' selected':'')+'>全国基準（選択年限・業態内）</option></select></label></div><p class="municipality-color-status" role="status">'+(scalePending?'全国基準の色尺度を読み込み中…':scaleMode==='national'?'全国'+reference.municipality_count+'市区町村・現在の選択条件で比較':'県内'+comparable.length+'市区町村・現在の選択条件で比較')+'</p>'+
 '<div class="municipality-map-status"><span>'+branchData.institutions.filter(x=>selectedMunicipalTypes(data).includes(x.institution_type)).length+'金融機関の所在地を収録 / 2026年12月6日取得</span><span class="municipality-legend-empty"><i></i>店舗情報なし <i class="missing"></i>店舗あり・金利なし</span></div><div class="municipality-prototype-layout"><div class="municipality-map-card"><div class="municipality-map-toolbar"><span>'+summary+'</span><span class="municipality-map-legend"><span class="heatmap-scale-scope">'+esc(data.colorScaleScope?.label||data.label)+'内の最低〜最高</span><span>低 '+formatRate(min)+'</span><span class="municipality-map-gradient"'+(!Number.isFinite(min)||rounded(min)===rounded(max)?' style="background:'+(!Number.isFinite(min)?'#e5e9ef':COLORS[3])+'"':'')+'></span><span>高 '+formatRate(max)+'</span>'+(rounded(min)!==null&&rounded(min)===rounded(max)?'<strong>同率・同色</strong>':'')+'</span></div>'+
 '<div class="municipality-zoom" role="group" aria-label="地図の拡大縮小"><button type="button" data-zoom="in" aria-label="地図を拡大">＋</button><button type="button" data-zoom="out" aria-label="地図を縮小">−</button><button type="button" data-zoom="all">全域</button><button type="button" data-zoom="locations">店舗分布</button><button type="button" data-zoom="selected">選択市区町村を拡大</button><label><input type="checkbox" class="municipality-show-labels" checked>市区町村名</label></div>'+
 '<svg class="municipality-map" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="'+esc(entry.name)+'金融機関の市区町村別金利地図"><defs><pattern id="municipalityMissingRate" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#edf1f5"/><path d="M-1,1L1,-1M0,7L7,0M6,8L8,6" stroke="#7e8998" stroke-width="1"/></pattern></defs>'+paths+labels+'</svg><p class="municipality-map-help">市区町村やランキングを選ぶと内訳を表示。ホイールで拡大・縮小、ドラッグで移動。「全域」で元に戻ります。</p></div><div class="municipality-ranking-card"><div class="municipality-ranking-title"><strong>市区町村ランキング</strong><span>金融機関均等平均・同率は同順位</span></div><div class="municipality-ranking-list">'+(ranking||'<div class="heatmap-empty">この条件の比較可能な金利はありません。</div>')+'</div></div></div><div class="municipality-selected-card">'+selectedTable(byCode.get(selected)||{code:selected,municipality:geoJson.features.find(f=>f.properties.code===selected)?.properties.name.replace(entry.name,''),members:[],institutionCount:0,averageRate:null},data)+'</div>'+
 '<p class="municipality-source-note">色の基準：現在の商品・年限・業態・金利基準・集計期間で絞り込んだ、'+(scaleMode==='national'?'全国':'県内')+'の市区町村平均の最低値から最高値。低い地域は濃い青、高い地域は濃い赤。同率の場合は同じ色。 店舗数で加重しません。金融機関単位の収録金利を所在地に対応させた比較で、店舗ごとの適用金利を示すものではありません。店舗限定・ネット専用・対象者等の条件は金融機関の詳細をご確認ください。<br>所在地：各金融機関の公式店舗検索・金融庁登録情報（2026年12月6日取得）。信用金庫は全国信用金庫協会公式店舗検索。境界：Geolonia japanese-admins（国土数値情報2026-01-01の加工、CC BY4.0互換規約／MIT）。</p>'+coverageHtml(coverageBanks,data);
 section.querySelector('.municipality-industry').addEventListener('change',e=>switchIndustry(e.target.value));
 section.querySelector('.municipality-color-scale').addEventListener('change',e=>{scaleMode=e.target.value;try{localStorage.setItem('municipality-color-scale',scaleMode);}catch{}draw(section,geoJson,branchData,entry,data,allEntries);});const svg=section.querySelector('svg.municipality-map');svg.dataset.rateTerm=data.term.key;svg.dataset.scaleMin=min??'';svg.dataset.scaleMax=max??'';if(scalePending)svg.style.visibility='hidden';let view=[0,0,width,height];
 function setView(v){if(v.every(Number.isFinite)&&v[2]>0&&v[3]>0){const cx=v[0]+v[2]/2,cy=v[1]+v[3]/2,w=Math.max(v[2],v[3]*width/height),h=w*height/width;view=[cx-w/2,cy-h/2,w,h];viewportCache.set(entry.code,[...view]);svg.setAttribute('viewBox',view.join(' '));svg.style.touchAction=w<width?'none':'pan-y';section.querySelectorAll('.municipality-label').forEach(t=>{t.style.fontSize=(7.5*w/width)+'px';t.style.strokeWidth=(1.5*w/width)+'px';});}}
 function fitLocations(){const boxes=[...svg.querySelectorAll('[data-code]')].filter(p=>byCode.has(p.dataset.code)).map(p=>p.getBBox());if(!boxes.length)return;const minX=Math.min(...boxes.map(b=>b.x)),minY=Math.min(...boxes.map(b=>b.y)),maxX=Math.max(...boxes.map(b=>b.x+b.width)),maxY=Math.max(...boxes.map(b=>b.y+b.height)),w=Math.max(15,maxX-minX)*1.08,h=Math.max(15,maxY-minY)*1.08;setView([minX-(w-(maxX-minX))/2,minY-(h-(maxY-minY))/2,w,h]);}if(entry.code==='13')fitLocations();if(previousView)setView(previousView);
 function select(code){selected=code;section.querySelectorAll('[data-code]').forEach(e=>e.classList.toggle('is-selected',e.dataset.code===code));const group=byCode.get(code)||{code,municipality:geoJson.features.find(f=>f.properties.code===code)?.properties.name.replace(entry.name,''),members:[],institutionCount:0};section.querySelector('.municipality-selected-card').innerHTML=selectedTable(group,data);}
 section.querySelectorAll('.municipality-shape,.municipality-ranking-row').forEach(e=>{e.addEventListener('click',()=>{select(e.dataset.code);});if(e.matches('.municipality-shape'))e.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(e.dataset.code);}});});
 section.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;selected='';draw(section,geoJson,branchData,entry,data,allEntries);}));
 section.querySelector('.municipality-prefecture').addEventListener('change',e=>section.onPrefectureChange?.(e.target.value));section.querySelector('.municipality-show-labels').checked=root.MunicipalityLabelPreference.get();section.querySelectorAll('.municipality-label').forEach(l=>l.style.display=root.MunicipalityLabelPreference.get()?'':'none');section.querySelector('.municipality-show-labels').addEventListener('change',e=>root.MunicipalityLabelPreference.set(e.target.checked));
 section.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.zoom==='all')setView([0,0,width,height]);else if(b.dataset.zoom==='locations')fitLocations();else if(b.dataset.zoom==='selected'){const p=svg.querySelector('[data-code="'+selected+'"]');if(p){const box=p.getBBox(),w=Math.max(box.width,12)*1.2,h=Math.max(box.height,12)*1.2;setView([box.x-(w-box.width)/2,box.y-(h-box.height)/2,w,h]);}}else{const f=b.dataset.zoom==='in'?.65:1/.65,w=Math.min(width*2,Math.max(4,view[2]*f)),h=w*height/width;setView([view[0]+(view[2]-w)/2,view[1]+(view[3]-h)/2,w,h]);}}));
 root.MapNavigation.bind(svg,{getView:()=>view,setView,defaultView:[0,0,width,height],minWidth:4,maxWidth:width*2});
 root.shinkinMunicipalityState={prefecture:entry.name,entry,groups,mode,productMode:data.mode,asOf:data.asOf,isHistorical:data.isHistorical,rateBasis:data.rateLabel,term:data.term,scaleMode,min,max,colorScalePending:scalePending,referenceMunicipalities:scaleMode==='national'?reference?.municipality_count:comparable.length,branchData};
 if(scalePending){root.NationalMunicipalityModel.scaleFor(data,locationMode).then(extent=>{if(!scaleCache.has(data))scaleCache.set(data,new Map());scaleCache.get(data).set(locationMode,extent);if(section.isConnected&&section.colorScaleRender===renderId&&scaleMode==='national')draw(section,geoJson,branchData,entry,data,allEntries);}).catch(()=>{if(!section.isConnected||section.colorScaleRender!==renderId)return;const status=section.querySelector('.municipality-color-status');status.textContent='全国基準を取得できませんでした。再試行するか、県内基準へ切り替えてください。';const button=document.createElement('button');button.type='button';button.textContent='再試行';button.addEventListener('click',()=>draw(section,geoJson,branchData,entry,data,allEntries));status.appendChild(button);root.shinkinMunicipalityState.colorScaleError=true;});}
}
root.selectShinkinMunicipalityCode=(code,locationMode)=>{selected=String(code||'');if(['branches','headquarters'].includes(locationMode))mode=locationMode;};
root.renderNationwideShinkinMunicipality=({data,item,termLabel,detail,onPrefectureChange})=>{
 detail.querySelector('#shinkinMunicipalityHeatmap')?.remove();const types=data?.institutionTypes||[];if(!item?.prefecture||(types.length&&!types.some(t=>MUNICIPAL_TYPES.includes(t))))return;
 const section=document.createElement('section');section.id='shinkinMunicipalityHeatmap';section.className='municipality-prototype';section.onPrefectureChange=onPrefectureChange;section.setAttribute('aria-label','金融機関の市区町村別金利');section.innerHTML='<div class="heatmap-empty">'+esc(item.prefecture)+'の店舗所在地と'+esc(termLabel)+'の市区町村地図を読み込んでいます…</div>';detail.appendChild(section);
 function render(){manifest().then(m=>{const entry=m.prefectures.find(p=>p.name===item.prefecture);if(!entry)throw Error('都道府県の境界情報なし');return load(entry).then(([geo,stores])=>{if(section.isConnected)draw(section,geo,stores,entry,data,m.prefectures);});}).catch(e=>{if(!section.isConnected)return;section.innerHTML='<div class="heatmap-empty">店舗・地図データを取得できませんでした。取得失敗をデータなしとは扱いません。<p>'+esc(e.message)+'</p><button type="button" class="municipality-retry">再読み込み</button></div>';section.querySelector('button').addEventListener('click',render);});}render();
};
})(typeof window==='undefined'?globalThis:window);
