/* Shared SVG map navigation. Geometry, rates and filters remain owned by each map. */
(function(root){
 'use strict';
 function zoomAt(view,point,delta,minWidth,maxWidth){
  const factor=Math.exp(Math.max(-240,Math.min(240,delta))*.0025),w=Math.max(minWidth,Math.min(maxWidth,view[2]*factor)),f=w/view[2];
  return [point.x-(point.x-view[0])*f,point.y-(point.y-view[1])*f,w,view[3]*f];
 }
 function bind(svg,options={}){
  if(svg.mapNavigation)return svg.mapNavigation;
  const initial=options.defaultView||[svg.viewBox.baseVal.x,svg.viewBox.baseVal.y,svg.viewBox.baseVal.width,svg.viewBox.baseVal.height],get=options.getView||(()=>{const v=svg.viewBox.baseVal;return[v.x,v.y,v.width,v.height];}),set=options.setView||(v=>svg.setAttribute('viewBox',v.join(' '))),min=options.minWidth||initial[2]/200,max=options.maxWidth||initial[2]*1.5;
  let drag=null,blockClick=false;
  svg.dataset.mapNavigation='true';
  const patterns=[...svg.querySelectorAll('pattern')].filter(p=>/missing|no-data/i.test(p.id)).map(p=>({node:p,transform:p.getAttribute('patternTransform')||''}));
  function patternScale(){const matrix=svg.getScreenCTM(),scale=matrix&&Math.hypot(matrix.a,matrix.b);if(!scale)return;for(const p of patterns){p.node.setAttribute('patternUnits','userSpaceOnUse');p.node.setAttribute('patternTransform','scale('+(1/scale)+') '+p.transform);}}
  new MutationObserver(patternScale).observe(svg,{attributes:true,attributeFilter:['viewBox']});new ResizeObserver(patternScale).observe(svg);patternScale();
  function point(event,matrix){const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(matrix);}
  function apply(v){set(v);svg.style.touchAction=get()[2]<initial[2]?'none':'pan-y';patternScale();}
  function zoom(event,delta){const matrix=svg.getScreenCTM();if(!matrix||!Number.isFinite(delta)||delta===0)return;apply(zoomAt(get(),point(event,matrix.inverse()),delta,min,max));}
  svg.addEventListener('wheel',event=>{if(!event.deltaY)return;event.preventDefault();if(drag)return;zoom(event,event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?svg.clientHeight:1));},{passive:false});
  svg.addEventListener('dblclick',event=>{if(event.button!==0)return;event.preventDefault();zoom(event,event.shiftKey?180:-180);});
  svg.addEventListener('pointerdown',event=>{
   blockClick=false;
   if(drag||event.button!==0||(event.pointerType!=='mouse'&&get()[2]>=initial[2]))return;
   const matrix=svg.getScreenCTM();if(!matrix)return;
   const inverse=matrix.inverse();drag={id:event.pointerId,clientX:event.clientX,clientY:event.clientY,point:point(event,inverse),inverse,view:[...get()],moved:false};
  });
  svg.addEventListener('pointermove',event=>{
   if(!drag||event.pointerId!==drag.id)return;
   if(!drag.moved&&Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<4)return;
   if(!drag.moved){drag.moved=true;svg.setPointerCapture(event.pointerId);svg.classList.add('map-is-panning');options.onPanStart?.();}
   event.preventDefault();const p=point(event,drag.inverse);apply([drag.view[0]-(p.x-drag.point.x),drag.view[1]-(p.y-drag.point.y),...drag.view.slice(2)]);
  });
  function finish(event){
   if(!drag||event.pointerId!==drag.id)return;
   const previous=drag;drag=null;svg.classList.remove('map-is-panning');
   if(svg.hasPointerCapture(previous.id))svg.releasePointerCapture(previous.id);
   if(previous.moved){blockClick=true;setTimeout(()=>blockClick=false,0);}
  }
  svg.addEventListener('pointerup',finish);svg.addEventListener('pointercancel',finish);svg.addEventListener('lostpointercapture',finish);
  svg.addEventListener('click',event=>{if(blockClick){blockClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
  const api={reset:()=>apply([...initial]),zoomBy:factor=>{const v=get();apply(zoomAt(v,{x:v[0]+v[2]/2,y:v[1]+v[3]/2},Math.log(factor)/.0025,min,max));}};
  svg.mapNavigation=api;return api;
 }
 function simple(svg){
  if(!svg||svg.mapNavigation)return;
  const api=bind(svg),bar=document.createElement('div');bar.className='map-navigation-toolbar';bar.setAttribute('role','group');bar.setAttribute('aria-label','地図の操作');
  bar.innerHTML='<button type="button" data-map-nav="in" aria-label="地図を拡大">＋</button><button type="button" data-map-nav="out" aria-label="地図を縮小">−</button><button type="button" data-map-nav="all">全域</button><span>ホイールで拡大・縮小、ドラッグで移動</span>';
  bar.addEventListener('click',event=>{const action=event.target.closest('[data-map-nav]')?.dataset.mapNav;if(action==='all')api.reset();else if(action)api.zoomBy(action==='in'?.7:1/.7);});svg.before(bar);
 }
 root.MapNavigation={bind,zoomAt};
 if(typeof document==='undefined')return;
 function start(){simple(document.querySelector('#japanHeatmap'));const host=document.querySelector('#jgbMap');if(host){simple(host.querySelector('svg'));new MutationObserver(()=>simple(host.querySelector('svg'))).observe(host,{childList:true});}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window==='undefined'?globalThis:window);
