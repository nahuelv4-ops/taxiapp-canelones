// GPS del conductor: independiente del mapa de edición y de los cobros.
export const haversine=(a,b)=>{
 if(!a||!b)return Infinity;
 const k=Math.PI/180,lat=(b[0]-a[0])*k,lon=(b[1]-a[1])*k;
 const h=Math.sin(lat/2)**2+Math.cos(a[0]*k)*Math.cos(b[0]*k)*Math.sin(lon/2)**2;
 return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
};
export const point=p=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)?[p.latitude,p.longitude]:null;
export const bearing=(a,b)=>{
 if(!a||!b)return null;const k=Math.PI/180,p1=a[0]*k,p2=b[0]*k,d=(b[1]-a[1])*k;
 const y=Math.sin(d)*Math.cos(p2),x=Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(d);
 return (Math.atan2(y,x)/k+360)%360;
};
export function projection(p,coords){
 let best={distance:Infinity,along:0},total=0;
 const scale=Math.cos(p[0]*Math.PI/180)*111195;
 for(let i=1;i<coords.length;i++){
  const a=coords[i-1],b=coords[i],ax=(a[1]-p[1])*scale,ay=(a[0]-p[0])*111195,bx=(b[1]-p[1])*scale,by=(b[0]-p[0])*111195;
  const dx=bx-ax,dy=by-ay,len=haversine(a,b),t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
  const d=Math.hypot(ax+t*dx,ay+t*dy);
  if(d<best.distance)best={distance:d,along:total+t*len};
  total+=len;
 }
 return {...best,total};
}
export function nextBookings(docs,anchor,now,scheduledAt){
 return docs.map(doc=>({doc,ride:doc.data()})).filter(x=>['Pendiente','Confirmado'].includes(x.ride.state))
 .map(x=>({...x,when:scheduledAt(x.ride),meters:haversine(anchor,point(x.ride.trip?.start||x.ride.pickup))}))
 .filter(x=>Number.isFinite(x.when)&&x.when>now&&Number.isFinite(x.meters))
 .sort((a,b)=>Number(b.when<=now+2400000)-Number(a.when<=now+2400000)||a.meters-b.meters||a.when-b.when);
}
export function instruction(step){
 const m=step.maneuver||{},road=step.name?' hacia '+step.name:'';
 const dir={'left':'a la izquierda','right':'a la derecha','slight left':'ligeramente a la izquierda','slight right':'ligeramente a la derecha','sharp left':'pronunciadamente a la izquierda','sharp right':'pronunciadamente a la derecha','straight':'recto','uturn':'en U'}[m.modifier]||'';
 if(m.type==='arrive')return 'Llegarás al objetivo';
 if(m.type==='roundabout'||m.type==='rotary')return 'En la rotonda, tomá '+(m.exit?'la salida '+m.exit:'la salida indicada')+road;
 if(m.type==='exit roundabout'||m.type==='exit rotary')return 'Salí de la rotonda'+road;
 if(m.type==='merge')return 'Incorporate '+dir+road;
 if(m.type==='fork'||m.type==='on ramp'||m.type==='off ramp')return 'Tomá el ramal '+dir+road;
 if(m.modifier==='straight'||m.type==='continue'||m.type==='new name')return 'Continuá '+(dir||'recto')+road;
 return 'Girá '+(dir||'según el mapa')+road;
}
export const actionLabel=state=>({Aceptado:'En camino','En camino':'Estoy en la puerta','En puerta':'Pasajero a bordo','En curso':'Finalizar y cobrar'})[state]||'Pasajero a bordo';
export const routingOptions=heading=>'overview=full&geometries=geojson&steps=true'+(Number.isFinite(heading)?'&bearings='+Math.round((heading%360+360)%360)+',45;&continue_straight=true':'');
export const RECALC_MS=12000;
export const validFix=c=>Number.isFinite(c?.latitude)&&Number.isFinite(c?.longitude)&&Number.isFinite(c?.accuracy)&&c.accuracy<=50;
export function nightMap(date=new Date()){const m=date.getHours()*60+date.getMinutes();return m>=1170||m<390;}
export function initialVoice(){try{if(!window.speechSynthesis)return false;const u=new SpeechSynthesisUtterance('TaxiApp. Iniciando navegación.');u.lang='es-UY';window.speechSynthesis.speak(u);return true;}catch{return false;}}
export function createNavigator({ride,onPosition,onBoard,onAction,onStop,onStage,onContact,restoredStage=1,voiceEnabled=false}){
 const pickup=point(ride.trip?.start||ride.pickup),destination=point(ride.trip?.end);
 if(!pickup||!destination||!window.L||!navigator.geolocation)throw Error('Faltan coordenadas, mapa o permiso de GPS.');
 const panel=document.createElement('section');panel.className='driver-nav';
 panel.innerHTML='<div class="nav-toolbar"><strong>GPS TaxiApp</strong><button type="button" data-size aria-expanded="true">Minimizar</button><button type="button" data-voice>Activar voz</button><button type="button" data-stop>Detener GPS</button></div><p data-stage></p><div data-map></div><div data-metrics aria-live="polite"></div><p data-instruction role="status"></p><button type="button" data-board>Pasajero a bordo</button><button type="button" data-contact>WhatsApp pasajero</button>';
 document.body.append(panel);
 const q=s=>panel.querySelector(s),map=L.map(q('[data-map]')).setView(pickup,15);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Ruta <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a> · <a href="https://www.openstreetmap.org/fixthemap">Corregir mapa</a>',maxZoom:19}).addTo(map);
 L.marker(pickup).bindTooltip('Recogida').addTo(map);L.marker(destination).bindTooltip('Destino').addTo(map);
 L.circle(pickup,{radius:35,color:'#2563EB',fillOpacity:.08}).addTo(map);
 const marker=L.circleMarker(pickup,{radius:9,color:'#222',fillColor:'#ffd34c',fillOpacity:1}).addTo(map);
 let stage=ride.state==='En curso'||restoredStage===2?2:1,closed=false,voice=voiceEnabled,watch=null,latest=null,accuracy=Infinity,blue=null,green=null,r1=null,r2=null,initial1=null,initial2=null,controller=null,revision=0,busy=false,lastFetch=0,off=0,announced=new Set(),progress=0,lastWrite=0,writing=false,boarding=false,confirmed=ride.state==='En curso',framed=false;
 let lock=null,lockPending=false,lastFixAt=0,nightTimer=null,heading=null,headingDirty=false;
 async function keepAwake(){if(closed||lockPending||lock||document.visibilityState!=='visible'||!navigator.wakeLock)return;lockPending=true;try{const acquired=await navigator.wakeLock.request('screen');if(closed){await acquired.release();return;}lock=acquired;lock.addEventListener('release',()=>{if(lock===acquired)lock=null;});}catch{}finally{lockPending=false;}}
 const visibility=()=>{if(document.visibilityState==='visible')void keepAwake();};
 document.addEventListener('visibilitychange',visibility);void keepAwake();
 const updateTheme=()=>panel.classList.toggle('night-map',nightMap());updateTheme();nightTimer=setInterval(updateTheme,60000);
 q('[data-voice]').textContent=voice?'Silenciar voz':'Activar voz';
 const speak=text=>{if(!voice||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang='es-UY';const voices=speechSynthesis.getVoices();const v=voices.find(v=>v.lang==='es-UY')||voices.find(v=>v.lang.startsWith('es'));if(v){u.voice=v;u.lang=v.lang;}speechSynthesis.cancel();speechSynthesis.speak(u);};
 const summary=r=>r?(r.distance/1000).toFixed(1)+' km · '+Math.ceil(r.duration/60)+' min':'Calculando…';
 function render(){
  q('[data-stage]').textContent=stage===1?'Etapa 1 · hacia el pasajero':confirmed?'Etapa 2 · hacia el destino':'En zona de recogida · confirmá pasajero a bordo';
  q('[data-board]').hidden=false;q('[data-board]').textContent=actionLabel(ride.state);q('[data-board]').disabled=boarding;
  q('[data-contact]').textContent=stage===2&&!confirmed?'WhatsApp · estoy en puerta':'WhatsApp pasajero';
  const a=stage===2?initial1:r1,b=stage===2?(initial2||r2):r2;
  q('[data-metrics]').textContent='Azul · recogida: '+(stage===2?'Finalizada · ':'')+(a?summary(a):stage===2?'Sin estimación previa':'Calculando…')+' | Verde · destino: '+summary(b)+' | Total de ambas etapas: '+(a&&b?summary({distance:a.distance+b.distance,duration:a.duration+b.duration}):'No disponible')+(stage===2?' | Ruta restante al destino: '+summary(r2):'');
 }
 async function route(a,b,signal,direction=null){
  if(!window.TaxiRouting?.fetch)throw Error('Falta configurar el proveedor de rutas.');
  const res=await window.TaxiRouting.fetch([a,b],routingOptions(direction),{signal});if(!res.ok)throw Error('Ruta no disponible');
  const data=await res.json(),r=data.routes?.[0];if(!r?.geometry?.coordinates?.length||!Number.isFinite(r.distance)||!Number.isFinite(r.duration))throw Error('Ruta inválida');
  r.coords=r.geometry.coordinates.map(p=>[p[1],p[0]]);
  let offset=0;r.turns=[];
  for(const leg of r.legs||[])for(const step of leg.steps||[]){if(step.maneuver?.type!=='depart')r.turns.push({at:offset,text:instruction(step)});offset+=step.distance||0;}
  return r;
 }
 function line(old,r,color){if(old)map.removeLayer(old);return r?L.polyline(r.coords,{color,weight:6,opacity:.9}).addTo(map):null;}
 async function refresh(recalc=false,force=false){
  if(closed||!latest||busy||(recalc&&!force&&Date.now()-lastFetch<RECALC_MS))return;
  busy=true;lastFetch=Date.now();const version=++revision,currentStage=stage,from=latest.slice(),direction=heading;if(Number.isFinite(direction))headingDirty=false;
  controller=new AbortController();const request=controller,timer=setTimeout(()=>request.abort(),12000);
  if(recalc)speak('Recalculando ruta');
  try{
   const [a,b]=currentStage===1?await Promise.all([route(from,pickup,request.signal,direction),r2?Promise.resolve(r2):route(pickup,destination,request.signal)]):[null,await route(from,destination,request.signal,direction)];
   if(closed||version!==revision||currentStage!==stage)return;
   r1=a;r2=b;if(currentStage===1){initial1=a;initial2=b;}blue=line(blue,a,'#2563EB');green=line(green,b,'#16A34A');announced.clear();progress=0;off=0;
   if(!framed){const points=[...(a?.coords||[]),...b.coords];map.fitBounds(L.latLngBounds(points),{padding:[20,20],maxZoom:16});framed=true;}
   q('[data-instruction]').textContent='Ruta actualizada.';render();
  }catch{if(!closed&&version===revision)q('[data-instruction]').textContent='No se pudo actualizar la ruta. Usá la señalización y reintentá con conexión.';}
  finally{clearTimeout(timer);busy=false;if(!closed&&currentStage!==stage)void refresh();else if(!closed&&headingDirty)void refresh(true,true);}
 }
 function advance(){
  if(stage===2)return;stage=2;onStage?.(2);revision++;controller?.abort();if(blue)map.removeLayer(blue);blue=null;r1=null;announced.clear();progress=0;off=0;render();speak('Llegaste al punto de recogida. Confirmá pasajero a bordo.');if(!busy)void refresh();
 }
 function position(pos){
  if(closed||!validFix(pos.coords))return;const previous=latest,previousHeading=heading;latest=[pos.coords.latitude,pos.coords.longitude];lastFixAt=Date.now();accuracy=pos.coords.accuracy;marker.setLatLng(latest);
  if(accuracy<=35&&Number.isFinite(pos.coords.heading)&&Number.isFinite(pos.coords.speed)&&pos.coords.speed>=1.5)heading=pos.coords.heading;
  else if(accuracy<=35&&previous){const moved=haversine(previous,latest);if(moved>=5&&moved<=100)heading=bearing(previous,latest);}
  if(!Number.isFinite(previousHeading)&&Number.isFinite(heading)){headingDirty=true;if(!busy)void refresh(true,true);}
  if(stage===1&&accuracy<=25&&haversine(latest,pickup)<=35)advance();
  const r=stage===1?r1:r2;
  if(!r){if(Date.now()-lastFetch>=RECALC_MS)void refresh();}
  else if(accuracy<=35){
   const p=projection(latest,r.coords);off=p.distance>50?off+1:0;
   if(off>=2&&Date.now()-lastFetch>=RECALC_MS&&!busy)void refresh(true);
   else if(p.distance<=50){progress=Math.max(progress,p.along);
    const next=r.turns.findIndex(t=>t.at>=progress-15);
    if(next>=0){const t=r.turns[next],remain=Math.max(0,t.at-progress);q('[data-instruction]').textContent='En '+Math.round(remain)+' m: '+t.text;if(remain<=100&&!announced.has(t.at)){announced.add(t.at);speak('En '+Math.round(remain)+' metros, '+t.text);}}
   }
  }
  if(!writing&&Date.now()-lastWrite>=30000){writing=true;lastWrite=Date.now();const eta=stage===1&&r1?Math.ceil(r1.duration*Math.max(0,1-progress/Math.max(1,projection(latest,r1.coords).total))/60):stage===2?0:null;Promise.resolve(onPosition(latest,confirmed?null:eta)).catch(()=>{if(!closed)q('[data-instruction]').textContent='No se pudo compartir ubicación; el GPS local continúa.';}).finally(()=>writing=false);}
 }
 q('[data-size]').onclick=()=>{const small=panel.classList.toggle('compact');q('[data-size]').textContent=small?'Maximizar':'Minimizar';q('[data-size]').setAttribute('aria-expanded',String(!small));requestAnimationFrame(()=>map.invalidateSize());};
 q('[data-voice]').onclick=()=>{if(!window.speechSynthesis){q('[data-instruction]').textContent='Voz no disponible en este navegador.';return;}voice=!voice;q('[data-voice]').textContent=voice?'Silenciar voz':'Activar voz';if(voice)speak('Guía por voz activada');else speechSynthesis.cancel();};
 q('[data-board]').onclick=async()=>{if(boarding||closed)return;boarding=true;render();try{if(onAction){await onAction(ride.state);return;}await onBoard();if(closed)return;confirmed=true;advance();render();speak('Continuá hacia el destino');}catch{if(!closed)q('[data-instruction]').textContent='No se pudo confirmar pasajero a bordo. Reintentá con conexión.';}finally{boarding=false;if(!closed)render();}};
 q('[data-contact]').onclick=()=>onContact?.(stage===2&&!confirmed?'arrived':'way',stage===1&&r1?Math.ceil(r1.duration*Math.max(0,1-progress/Math.max(1,projection(latest||pickup,r1.coords).total))/60):null);
 q('[data-stop]').onclick=()=>{close();onStop?.();};
 function close(){if(closed)return;closed=true;revision++;controller?.abort();if(watch!==null)navigator.geolocation.clearWatch(watch);if(voice)window.speechSynthesis?.cancel();clearInterval(nightTimer);document.removeEventListener('visibilitychange',visibility);if(lock)void lock.release().catch(()=>{});map.remove();panel.remove();}
 render();watch=navigator.geolocation.watchPosition(position,()=>{if(!closed)q('[data-instruction]').textContent='GPS no disponible. Revisá permisos y ubicación.';},{enableHighAccuracy:true,maximumAge:2000,timeout:15000});
 return {close,enableVoice(){if(window.speechSynthesis){voice=true;q('[data-voice]').textContent='Silenciar voz';}},update(current){ride=current;render();if(current.state==='En curso'){confirmed=true;advance();render();}},location:()=>latest,fix:()=>latest?{point:latest,at:lastFixAt,accuracy}:null,stage:()=>stage};
}
