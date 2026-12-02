'use strict';
// FOSSGIS autoriza integraciones comerciales livianas con atribución, enlace para
// corregir el mapa, máximo una solicitud por segundo y sin scraping ni uso intensivo.
(()=>{
 const configured=String(window.TAXI_ROUTING_URL||'').trim();
 const host=String(location.hostname||'').toLowerCase();
 const preview=host==='localhost'||host==='127.0.0.1'||host==='::1'||host.includes('--');
 const base=configured||(preview?'https://routing.openstreetmap.de/routed-car/route/v1/driving/':'');
 let queue=Promise.resolve(),nextRequestAt=0;
 const url=(points,query='overview=full&geometries=geojson')=>{
  if(!base)throw Error('Falta configurar un proveedor de rutas autorizado.');
  if(!Array.isArray(points)||points.length<2||points.some(point=>!Array.isArray(point)||point.length<2||!point.every(Number.isFinite)))throw Error('Coordenadas de ruta inválidas.');
  return (base.endsWith('/')?base:base+'/')+points.map(point=>point[1]+','+point[0]).join(';')+'?'+query;
 };
 const delay=(ms,signal)=>new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Aborted','AbortError'));return;}
  const timer=setTimeout(resolve,ms);
  signal?.addEventListener('abort',()=>{clearTimeout(timer);reject(new DOMException('Aborted','AbortError'));},{once:true});
 });
 const request=(points,query,options={})=>{
  const task=async()=>{
   const wait=Math.max(0,nextRequestAt-Date.now());
   if(wait)await delay(wait,options.signal);
   nextRequestAt=Date.now()+1100;
   return fetch(url(points,query),options);
  };
  const pending=queue.then(task,task);
  queue=pending.catch(()=>{});
  return pending;
 };
 window.TaxiRouting={configured:Boolean(base),provider:configured?'personalizado':preview?'FOSSGIS':'sin configurar',url,fetch:request};
})();
