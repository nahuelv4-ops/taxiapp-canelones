import {createNavigator,nextBookings,point,initialVoice,validFix} from './navigation.mjs';
import {bookingKind,bookingTime,canStartScheduled,scheduleSlots} from './schedule.mjs';
import {closeForm,csv,shiftSummary,whatsappLink,locationMessage} from './shift.mjs';
import {hidePersonalTrip,removeSavedTrip,savePersonalTrip} from './passenger-history.mjs';
const el = id => document.getElementById(id);
const isDriver = Boolean(el('login'));
const APP_VERSION='22';
const APP_CHANNEL=location.hostname.includes('--')?'PRUEBA':location.hostname==='taxiapp-canelones.web.app'?'LIVE':'LOCAL';
const stateClass = state => ({Pendiente:'pending',Confirmado:'confirmed',Aceptado:'accepted','En camino':'moving','En puerta':'arrived','En curso':'running',Finalizado:'closed',Cancelado:'cancelled',Rechazado:'cancelled',Libre:'accepted',Ocupado:'cancelled','Fuera de servicio':'offline'}[state] || 'neutral');
const paintState = (node,state) => { if(node) node.dataset.taxiState=stateClass(state); };
const say = (message,state) => { el('feedback').textContent = message; paintState(el('feedback'),state); };
if(isDriver)el('voiceAssistant').onclick=()=>say('El micrófono está listo. Ingresá a la central para consultar la recaudación del turno.');

// Instalación y enlace compartible; el navegador confirma la instalación.
let installPrompt;
const installButton=document.createElement('button');installButton.type='button';installButton.className='install-action';installButton.textContent='Instalar TaxiApp';
const shareButton=document.createElement('button');shareButton.type='button';shareButton.textContent='Compartir TaxiApp';
const updateButton=document.createElement('button');updateButton.type='button';updateButton.textContent='Buscar actualización';
const versionLabel=document.createElement('strong');versionLabel.className='app-version';versionLabel.textContent=APP_CHANNEL+' · versión '+APP_VERSION;
const toolsBar=document.createElement('div');toolsBar.className='app-tools';toolsBar.append(versionLabel,installButton,shareButton,updateButton);document.body.prepend(toolsBar);
if(!isDriver){const orderSection=el('order')?.closest('section'),ridesSection=el('rides')?.closest('section');if(orderSection&&ridesSection)orderSection.parentElement.insertBefore(ridesSection,orderSection);}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
window.addEventListener('appinstalled',()=>{installPrompt=null;installButton.hidden=true;});
if(matchMedia('(display-mode: standalone)').matches)installButton.hidden=true;
installButton.onclick=async()=>{if(installPrompt){const prompt=installPrompt;installPrompt=null;try{await prompt.prompt();return;}catch{}}alert('Para instalar TaxiApp, abrí este enlace en Google Chrome, tocá los tres puntos y elegí Instalar aplicación o Agregar a pantalla de inicio.');};
shareButton.onclick=async()=>{const url=new URL('./',location.href).href;try{if(navigator.share)await navigator.share({title:'TaxiApp Canelones',url});else{await navigator.clipboard.writeText(url);say('Enlace de pasajeros copiado.');}}catch(error){if(error.name!=='AbortError')say('Compartí este enlace: '+url);}};

const steps = {Aceptado:'En camino','En camino':'En puerta','En puerta':'En curso','En curso':'Finalizado'};
let watch = null, sharing = null;

function stopGPS() {
 if (watch !== null) navigator.geolocation.clearWatch(watch);
 watch = null;
 sharing = null;
}
window.addEventListener('pagehide', stopGPS);
const registration = navigator.serviceWorker ? (async()=>{
 const hadController=Boolean(navigator.serviceWorker.controller);
 const worker=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
 const activate=()=>worker.waiting?.postMessage({type:'SKIP_WAITING'});
 if(hadController){
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
   if(reloading||sessionStorage.getItem('taxiapp:sw-reload')==='1')return;
   reloading=true;sessionStorage.setItem('taxiapp:sw-reload','1');location.reload();
  });
 }
 worker.addEventListener('updatefound',()=>worker.installing?.addEventListener('statechange',()=>{if(worker.installing?.state==='installed')activate();}));
 activate();await worker.update();
 sessionStorage.removeItem('taxiapp:sw-reload');
 return worker;
})().catch(() => null) : null;
updateButton.onclick=async()=>{
 if(!navigator.onLine)return say('Sin conexión. Conectate a internet para actualizar.');
 updateButton.disabled=true;updateButton.textContent='Actualizando…';
 try{
  const worker=await registration;await worker?.update();worker?.waiting?.postMessage({type:'SKIP_WAITING'});
  const url=new URL(location.href);url.searchParams.set('appv',APP_VERSION);location.replace(url);
 }catch{say('No se pudo actualizar. Cerrá la app, abrila con internet y reintentá.');updateButton.disabled=false;updateButton.textContent='Buscar actualización';}
};
el('alerts').onclick = async () => {
 if (!registration || !window.Notification) return say('Este navegador admite avisos dentro de la app.');
 const permission = await Notification.requestPermission();
 say(permission === 'granted' ? 'Avisos activados mientras la app esté en ejecución.' : 'Los cambios se mostrarán en la app.');
};
async function alertChange(message,state) {
 say(message,state);
 if (window.Notification?.permission === 'granted') {
  const worker = await registration;
  await worker?.showNotification('TaxiApp Canelones', {body:message,icon:'./icon192.png'}).catch(() => {});
 }
}
function button(parent, label, action) {
 const b = document.createElement('button');
 b.textContent = label;
 b.onclick = async () => {
  b.disabled = true;
  try { await action(); } catch { say('No se pudo confirmar el cambio. Revisá la conexión y el estado de la reserva.'); }
  finally { b.disabled = false; }
 };
 parent.append(b);
 return b;
}
function referencePhone(raw) {
 let digits=raw.trim().replace(/[ ()-]/g,'');
 if (/^0[2-9][0-9]{7}$/.test(digits)) digits='+598'+digits.slice(1);
 else if (/^[2-9][0-9]{7}$/.test(digits)) digits='+598'+digits;
 else if (/^598[2-9][0-9]{7}$/.test(digits)) digits='+'+digits;
 return /^[+][1-9][0-9]{7,14}$/.test(digits)?digits:null;
}
function checkoutLink(raw) {
 try { const u=new URL(raw);return u.origin==='https://www.mercadopago.com.uy' && u.pathname.startsWith('/checkout/') ? u.href:null; } catch {return null;}
}
function transferNotice(ride,id,online,driver){
 if(ride.paymentMethod!=='OCA Blue'||!ride.transfer)return null;
 const notice=document.createElement('aside'),heading=document.createElement('strong'),detail=document.createElement('p');
 const active=ride.state==='Confirmado'||Object.hasOwn(steps,ride.state);
 const cents=ride.trip?.cents;
 const ready=active && online && Number.isSafeInteger(cents) && cents>0;
 if(ready){
  heading.textContent=driver?'Transferencia solicitada al pasajero':'Reserva confirmada · Transferencia OCA Blue';
  detail.textContent='Importe estimado: '+fareText(cents)+' · Titular: '+ride.transfer.holder+' · Cuenta en pesos: '+ride.transfer.account+' · Referencia: '+id;
 }else if(ride.state==='Pendiente'){
  heading.textContent='Transferencia al confirmar el conductor';
  detail.textContent='Esperá la aceptación del viaje antes de transferir.';
 }else if(active){
  heading.textContent='Reserva aceptada';
  detail.textContent=online?'Esperá a que el conductor confirme el importe antes de transferir.':'Reconectá la app para verificar el estado antes de transferir.';
 }else return null;
 notice.append(heading,detail);
 if(ready && !driver){
  button(notice,'Copiar número de cuenta',()=>navigator.clipboard.writeText(ride.transfer.account));
  const help=document.createElement('small');
  help.textContent='Hacé la transferencia desde tu banco. Si ya transferiste por esta reserva, conservá el comprobante.';
  notice.append(help);
 }
 return notice;
}
async function start() {
 const response = await fetch('./__/firebase/init.json',{cache:'no-store'});
 if (!response.ok) throw Error();
 const config = await response.json();
 const sdk = 'https://www.gstatic.com/firebasejs/10.14.1/';
 const [appSDK, authSDK, dbSDK] = await Promise.all(['app','auth','firestore'].map(name => import(sdk+'firebase-'+name+'.js')));
 const app = appSDK.initializeApp(config, isDriver ? 'conductor' : 'pasajero');
 const auth = authSDK.getAuth(app), db = dbSDK.getFirestore(app);
 const {doc, collection, query, where, onSnapshot, setDoc, getDocFromServer, updateDoc, runTransaction, GeoPoint, serverTimestamp} = dbSDK;
 const service = doc(db,'service','taxi');
 let listeners = [], generation = 0;
 let taxiMode='Fuera de servicio', lastRides=null, queueOrder='time', queueOrigin=null, openTripMap=null;
 let navigation=null,navId=null,finishedAt=null,serviceTrip=null,serverService=false,pausedNav=null;
 const key=name=>'taxiapp:'+auth.currentUser?.uid+':'+name;
 const load=name=>{try{return JSON.parse(localStorage.getItem(key(name)));}catch{return null;}};
 const store=(name,v)=>{try{if(v===null)localStorage.removeItem(key(name));else localStorage.setItem(key(name),JSON.stringify(v));}catch{}};
 const contact=(ride,kind,eta)=>{const phone=ride.phone&&referencePhone(ride.phone);if(!phone)return say('No hay número de WhatsApp registrado para este pasajero.');const msg=kind==='arrived'?'Ya estoy en la puerta aguardando.':'Hola, ya estoy en camino en el taxi.'+(Number.isFinite(eta)?' Llego en aproximadamente '+eta+' minutos.':' Te aviso al acercarme.');const url=whatsappLink(phone,msg);if(url)window.open(url,'_blank','noopener,noreferrer');};
 const closeNavigation=()=>{navigation?.close();navigation=null;navId=null;};
 window.addEventListener('pagehide',closeNavigation);
 const scheduledAt=bookingTime;
 const createdAt=ride=>ride.created?.toMillis?.()||0;
 const distance=(a,b)=>{if(!a||!b)return Infinity;const rad=Math.PI/180,dLat=(b.latitude-a.latitude)*rad,dLon=(b.longitude-a.longitude)*rad;const h=Math.sin(dLat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dLon/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));};
 function disconnect() {
  generation++;
  listeners.forEach(off => off());
  listeners = [];
  stopGPS();closeNavigation();finishedAt=null;serviceTrip=null;serverService=false;pausedNav=null;
  openTripMap?.close();lastRides=null;queueOrigin=null;taxiMode='Fuera de servicio';
  el('rides').replaceChildren();
  if (isDriver){el('panel').hidden = true;if(el('emergencyLink'))el('emergencyLink').hidden=true;}
  else {el('reserve').disabled = true;el('rideHistory')?.replaceChildren();el('savedTrips')?.replaceChildren();if(el('tripHistory'))el('tripHistory').open=false;}
 }
 async function transition(ref, next, closure=null, voiceEnabled=false) {
  const result=await runTransaction(db, async tx => {
   const ride = (await tx.get(ref)).data();
   let slots=[];
   if(next==='Confirmado'){
    if(ride.state!=='Pendiente'||ride.requestKind!=='scheduled'||!Number.isFinite(scheduledAt(ride)))throw Error('Reserva futura inválida');
    slots=scheduleSlots(scheduledAt(ride));
    const slotRefs=slots.map(id=>doc(db,'scheduleSlots',id));
    const occupied=await Promise.all(slotRefs.map(slot=>tx.get(slot)));
    if(occupied.some(item=>item.exists()&&item.data().ride!==ref.id))throw Error('Horario superpuesto');
    tx.update(ref,{state:'Confirmado',scheduleSlots:slots});
    slotRefs.forEach(slot=>tx.set(slot,{ride:ref.id,scheduledAt:ride.scheduledAt}));
    return {...ride,state:'Confirmado',scheduleSlots:slots};
   }
   const taxi = (await tx.get(service)).data();
   if (next === 'Aceptado') {
    if (taxi?.mode !== 'Libre' || !['Pendiente','Confirmado'].includes(ride.state)) throw Error();
    if(ride.state==='Confirmado'&&!canStartScheduled(ride))throw Error('Aún no corresponde iniciar esta reserva');
    tx.set(service,{mode:'Ocupado',trip:ref.id});
   } else if (['Finalizado','Cancelado'].includes(next)) {
    if(ride.state==='Confirmado'&&next==='Cancelado'){
     for(const id of ride.scheduleSlots||[])tx.delete(doc(db,'scheduleSlots',id));
    }else{
     if (taxi?.trip !== ref.id) throw Error();
     tx.set(service,{mode:'Libre',trip:null});
    }
   }
   if(next==='Finalizado'){if(!closure||ride.state!=='En curso')throw Error('Falta liquidación');tx.set(doc(db,'driverClosures',ref.id),{...closure,closedAt:serverTimestamp(),origin:ride.summary.split('\n').find(l=>l.startsWith('Recogida:'))?.slice(9).trim()||'',destination:ride.summary.split('\n').find(l=>l.startsWith('Destino:'))?.slice(8).trim()||''});}
   tx.update(ref, {state:next, ...(!steps[next] ? {driverGPS:null,eta:null} : {})});
   return {...ride,state:next};
  });
  if(next==='Aceptado'&&isDriver){finishedAt=null;pausedNav=null;if(navId!==ref.id)store('active',{id:ref.id,state:result.state,stage:1});startNavigation(ref,result,voiceEnabled);}
  if(next==='Finalizado'&&isDriver){pausedNav=ref.id;finishedAt=navigation?.location()||point(result.driverGPS)||point(result.trip?.end);store('active',null);closeNavigation();stopGPS();if(lastRides)showRides(lastRides);}
  if(next==='Cancelado'){pausedNav=ref.id;store('active',null);if(navId===ref.id){closeNavigation();stopGPS();}}
  return result;
 }
 function acceptRide(ref,ride){const voice=initialVoice();return transition(ref,'Aceptado',null,voice);}
 function confirmBooking(ref,ride){return transition(ref,'Confirmado').catch(error=>{say(error.message==='Horario superpuesto'?'Ese horario se superpone con otra reserva confirmada. Elegí cuál conservar.':'No se pudo confirmar la reserva futura.');});}
 async function cancelOwn(ref,ride){
  if(!window.confirm('¿Cancelar esta solicitud?'))return;
  await runTransaction(db,async tx=>{const current=(await tx.get(ref)).data();if(!['Pendiente','Confirmado'].includes(current.state))throw Error();tx.update(ref,{state:'Cancelado'});for(const id of current.scheduleSlots||[])tx.delete(doc(db,'scheduleSlots',id));});
  say('Solicitud cancelada.','Cancelado');
 }
 function startNavigation(ref,ride,voiceEnabled=false){
  if(navId===ref.id&&navigation){if(voiceEnabled)navigation.enableVoice();return;}
  closeNavigation();stopGPS();
  try{
   const saved=load('active');pausedNav=null;
   navigation=createNavigator({ride,voiceEnabled,restoredStage:saved?.id===ref.id?saved.stage:1,onStage:stage=>store('active',{id:ref.id,state:ride.state,stage}),onContact:(kind,eta)=>contact(ride,kind,eta),onPosition:async(p,eta)=>{if(navId===ref.id)await updateDoc(ref,{driverGPS:new GeoPoint(...p),eta});},
    onAction:async(expected)=>{const current=(await getDocFromServer(ref)).data();if(current?.state!==expected)throw Error('El estado del viaje cambio');if(expected==='En curso'){closeForm(current,data=>transition(ref,'Finalizado',data));return;}if(steps[expected])return transition(ref,steps[expected]);throw Error('Estado inesperado');},
onBoard:async()=>{
     // Preservar las transiciones permitidas por las reglas actuales.
     for(const [from,to] of [['Aceptado','En camino'],['En camino','En puerta'],['En puerta','En curso']]){
      const current=(await getDocFromServer(ref)).data();
      if(current?.state==='En curso')return;
      if(current?.state===from)await transition(ref,to);
     }
     if((await getDocFromServer(ref)).data()?.state!=='En curso')throw Error('Estado inesperado');
    },
    onStop:()=>{pausedNav=ref.id;closeNavigation();void updateDoc(ref,{driverGPS:null,eta:null}).catch(()=>say('No se pudo actualizar el estado del GPS.'));}});
   navId=ref.id;store('active',{id:ref.id,state:ride.state,stage:navigation.stage()});
  }catch(error){pausedNav=ref.id;say('No se pudo abrir GPS: '+error.message);}
 }
 function shareGPS(ref, pickup) {
  stopGPS();
  if (!navigator.geolocation) return say('GPS no disponible.');
  sharing = ref.id;
  let last = 0, busy = false;
  watch = navigator.geolocation.watchPosition(async pos => {
   if (sharing !== ref.id || !validFix(pos.coords) || busy || Date.now()-last < 30000) return;
   busy = true; last = Date.now();
   const gps = new GeoPoint(pos.coords.latitude,pos.coords.longitude);
   try {
    await updateDoc(ref,{driverGPS:gps,eta:null});
    if (pickup) {
     const res = await window.TaxiRouting.fetch([[gps.latitude,gps.longitude],[pickup.latitude,pickup.longitude]],'overview=false',{signal:AbortSignal.timeout(8000)});
     const seconds = (await res.json()).routes?.[0]?.duration;
     if (sharing === ref.id && Number.isFinite(seconds)) await updateDoc(ref,{eta:Math.ceil(seconds/60)});
    }
   } catch {say('Ubicación o estimación de llegada sin actualizar.');}
   finally {busy = false;}
  }, () => {stopGPS();say('El teléfono no pudo compartir la ubicación.');}, {enableHighAccuracy:true,timeout:15000});
  say('Compartiendo ubicación con el pasajero de este viaje.');
 }
 function tripMap(ref,ride){
  const value=ride.trip||{};
  const lines=ride.summary.split('\n');
  function endpoint(label,saved){
   const i=lines.findIndex(line=>line.startsWith(label));
   const name=i>=0?lines[i].slice(label.length).trim():'';
   const old=i>=0&&/^https:\/\/www\.google\.com\/maps\/search\//.test(lines[i+1]||'') ? new URL(lines[i+1]).searchParams.get('query') : null;
   const pair=old?.split(',').map(Number);
   return {name,point:saved?[saved.latitude,saved.longitude]:pair?.length===2&&pair.every(Number.isFinite)?pair:null};
  }
  const start=endpoint('Recogida:',value.start||ride.pickup),end=endpoint('Destino:',value.end);
  if(openTripMap){say('Cerrá el mapa actual antes de abrir otro recorrido.');return;}
  const dialog=document.createElement('dialog');dialog.className='taxi-map-panel';
  dialog.style.cssText='width:min(92vw,580px);max-height:88vh;overflow:auto;background:#202629;color:white;border:1px solid #526166;border-radius:12px;padding:16px;';
  dialog.innerHTML='<button type="button" data-close>Volver a la reserva</button><button type="button" data-size aria-expanded="true">Minimizar mapa</button><h2>Recorrido del viaje</h2><p data-label></p><div data-map style="height:36vh;min-height:200px"></div><p data-status role="status"></p><div data-edit><p>Para corregir las ubicaciones, elegí un punto y tocá su posición en el mapa.</p><select aria-label="Punto para marcar"><option value="">Elegir punto</option><option value="start">Recogida</option><option value="end">Destino</option></select><label>Distancia por calles (km)<input data-km inputmode="decimal"></label><label>Tarifa del viaje<select data-rate><option value="">Elegir franja</option><option value="day">Diurna</option><option value="night">Nocturna o con recargo</option></select></label><p data-price></p><button data-save>Guardar recorrido y estimación</button></div>';
  const get=s=>dialog.querySelector(s),km=get('[data-km]'),rate=get('[data-rate]'),save=get('[data-save]');
  get('[data-edit]').hidden=!isDriver;
  rate.value=value.rate||'';
  km.value=value.meters?(value.meters/1000).toString():'';
  get('[data-label]').textContent=start.name+' → '+end.name;
  document.body.append(dialog);dialog.show();
  let view=null,layer=null,controller=null,revision=0;
  const price=()=>airportPickup(start.name,start.point)?null:tripFare(Number(km.value.replace(',','.'))*1000,rate.value);
  function preview(){
   const cents=price();
   get('[data-price]').textContent=cents==null?'Confirmá la distancia y la franja del viaje.':'Precio estimado: '+fareText(cents);
   save.disabled=cents==null;
  }
  km.oninput=rate.onchange=preview;
  preview();
  get('[data-close]').onclick=()=>dialog.close();
  get('[data-size]').onclick=()=>{const small=dialog.classList.toggle('compact');get('[data-size]').textContent=small?'Maximizar mapa':'Minimizar mapa';get('[data-size]').setAttribute('aria-expanded',String(!small));requestAnimationFrame(()=>view?.invalidateSize());};
  const marker=Date.now();
  history.pushState({...history.state,taxiTripMap:marker},'');
  const back=()=>{if(dialog.open)dialog.close();};
  window.addEventListener('popstate',back);
  dialog.onclose=()=>{
   window.removeEventListener('popstate',back);
   if(history.state?.taxiTripMap===marker)history.back();
   revision++;controller?.abort();view?.remove();dialog.remove();if(openTripMap?.id===ref.id)openTripMap=null;
  };
  if(window.L){
   view=L.map(get('[data-map]')).setView([-34.5252,-56.2806],14);
   L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Ruta <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a> · <a href="https://www.openstreetmap.org/fixthemap">Corregir mapa</a>',maxZoom:19}).addTo(view);
   layer=L.layerGroup().addTo(view);
   view.on('click',event=>{
    const selector=get('select'),key=selector.value;
    if(!isDriver||!key)return;
    (key==='start'?start:end).point=[event.latlng.lat,event.latlng.lng];
    selector.value=key==='start'&&!end.point?'end':'';
    km.value='';preview();draw();
   });
  }
  async function draw(){
   const version=++revision;controller?.abort();layer?.clearLayers();
   const pts=[start.point,end.point].filter(Boolean);
   if(view){
    if(start.point)L.marker(start.point).bindTooltip('Recogida').addTo(layer);
    if(end.point)L.marker(end.point).bindTooltip('Destino').addTo(layer);

    if(pts.length)view.fitBounds(L.latLngBounds(pts).pad(0.15),{maxZoom:16});
   }
   const status=get('[data-status]');
   if(pts.length!==2){status.textContent='Falta ubicar '+(!start.point&&!end.point?'la recogida y el destino':!start.point?'la recogida':'el destino')+' para dibujar el recorrido.';return;}
   status.textContent='Calculando recorrido por calles…';
   controller=new AbortController();const request=controller,timer=setTimeout(()=>request.abort(),10000);
   try{
    const res=await window.TaxiRouting.fetch(pts,undefined,{signal:request.signal});
    if(!res.ok)throw Error();
    const r=(await res.json()).routes?.[0];
    if(version!==revision)return;
    if(!r?.geometry||!Number.isFinite(r.distance)||r.distance<=0)throw Error();
    if(view){const line=L.geoJSON(r.geometry,{style:{color:'#1766a8',weight:6}}).addTo(layer);view.fitBounds(line.getBounds(),{padding:[15,15]});}
    const kmText=(r.distance/1000).toLocaleString('es-UY',{maximumFractionDigits:2});
    status.textContent=kmText+' km por calles.'+(view?'':' El mapa no cargó. Revisá la conexión y volvé a abrirlo.');
    if(!km.value){km.value=(r.distance/1000).toString();preview();}
   }catch{if(version===revision)status.textContent='Ruta por calles no disponible. Se conservan los puntos marcados.';}
   finally{clearTimeout(timer);}
  }
  save.onclick=async()=>{
   const cents=price();if(!isDriver||cents==null)return;
   save.disabled=true;
   const trip={start:start.point?new GeoPoint(...start.point):null,end:end.point?new GeoPoint(...end.point):null,meters:Number(km.value.replace(',','.'))*1000,rate:rate.value,cents};
   try{await updateDoc(ref,{trip});dialog.close();say('Recorrido y precio actualizados para ambos.');}
   catch{get('[data-status]').textContent='No se pudo guardar el recorrido.';preview();}
  };
  let liveTaxi=null;
  openTripMap={id:ref.id,close:()=>{if(dialog.open)dialog.close();},update:current=>{ride=current;if(!view)return;if(liveTaxi)view.removeLayer(liveTaxi);liveTaxi=null;if(ride.driverGPS&&steps[ride.state])liveTaxi=L.circleMarker([ride.driverGPS.latitude,ride.driverGPS.longitude],{radius:9,color:'#674100',fillColor:'#ffd34c',fillOpacity:1}).bindTooltip('Ubicación actualizada del taxi').addTo(view);}};
  draw();openTripMap.update(ride);
 }
 const personalHistoryRoot=!isDriver?el('rideHistory'):null;
 const savedTripsRoot=!isDriver?el('savedTrips'):null;
 const historyStatus=!isDriver?el('personalHistoryStatus'):null;
 const hiddenHistory=new Set();
 let savedTrips=[],historyUser=null;
 const loadPersonalHistory=user=>{
  historyUser=!isDriver?user.uid:null;hiddenHistory.clear();savedTrips=[];
  if(!historyUser)return;
  for(const id of load('hiddenHistory:'+historyUser)||[])hiddenHistory.add(id);
  const stored=load('savedTrips:'+historyUser);if(Array.isArray(stored))savedTrips=stored;
 };
 const persistHistory=()=>{if(!isDriver&&historyUser){store('hiddenHistory:'+historyUser,[...hiddenHistory]);store('savedTrips:'+historyUser,savedTrips);}};
 const historyText=record=>{
  const date=Number.isFinite(record.date)?new Date(record.date).toLocaleString('es-UY',{timeZone:'America/Montevideo'}):'Fecha no disponible';
  return date+'\nOrigen: '+(record.origin||'No disponible')+'\nDestino: '+(record.destination||'No disponible')+'\nImporte: '+(record.amount||'Precio pendiente')+'\nEstado: '+(record.state||'Guardado');
 };
 const renderSavedTrips=()=>{
  if(!savedTripsRoot)return;
  savedTripsRoot.replaceChildren();
  if(!savedTrips.length){savedTripsRoot.textContent='Todavía no guardaste viajes favoritos.';return;}
  for(const record of savedTrips.slice().sort((a,b)=>(b.date||0)-(a.date||0))){
   const card=document.createElement('article'),body=document.createElement('pre');card.className='saved-trip';body.textContent=historyText(record);card.append(body);
   const remove=button(card,'Borrar',()=>{if(!confirm('¿Borrar este viaje guardado de este dispositivo? No se eliminará de la central, del conductor ni de los cobros.'))return;savedTrips=removeSavedTrip(savedTrips,record.id);persistHistory();renderSavedTrips();historyStatus.textContent='Viaje guardado borrado únicamente de este dispositivo.';});
   remove.className='danger-action';savedTripsRoot.append(card);
  }
 };
 function showRides(snapshot) {
  const list = el('rides');
  const opened=new Set([...list.querySelectorAll('details[open]'),...(personalHistoryRoot?[...personalHistoryRoot.querySelectorAll('details[open]')]:[])].map(d=>d.dataset.id));
  list.replaceChildren();
  if(personalHistoryRoot)personalHistoryRoot.replaceChildren();
  renderSavedTrips();
  const archive=isDriver?document.createElement('details'):null, archiveTitle=isDriver?document.createElement('summary'):null;
  if(archive){archive.dataset.id='archive';archive.open=opened.has('archive');archive.append(archiveTitle);}
  let archived=0;
  lastRides=snapshot;
  const activeRide=snapshot.docs.find(d=>steps[d.data().state])?.data(),anchor=activeRide?.trip?.end||queueOrigin;
  const pending=snapshot.docs.filter(d=>d.data().state==='Pendiente');
  if(isDriver&&pending.length){
   const controls=document.createElement('div'),select=document.createElement('select'),label=document.createElement('label');
   label.textContent=pending.length+' solicitudes pendientes · ordenar por ';select.setAttribute('aria-label','Orden de solicitudes');
   for(const [v,t] of [['time','Horario y orden de llegada'],['near','Más cercano (distancia en línea recta)']]){const o=document.createElement('option');o.value=v;o.textContent=t;select.append(o);}
   select.value=queueOrder;select.onchange=()=>{queueOrder=select.value;showRides(snapshot);};label.append(select);controls.append(label);
   if(!activeRide?.trip?.end)button(controls,'Usar mi ubicación para ordenar',()=>new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>{queueOrigin={latitude:pos.coords.latitude,longitude:pos.coords.longitude};queueOrder='near';if(lastRides)showRides(lastRides);resolve();},reject,{timeout:10000})));
   list.append(controls);
  }
  const rank=r=>r.state==='Pendiente'?0:r.state==='Confirmado'?1:steps[r.state]?2:3;
  const sorted=snapshot.docs.slice().sort((a,b)=>{
   const x=a.data(),y=b.data();if(!isDriver)return rank(x)-rank(y)||createdAt(y)-createdAt(x);
   if(rank(x)!==rank(y))return rank(x)-rank(y);if(x.state!=='Pendiente')return createdAt(y)-createdAt(x);
   const xt=scheduledAt(x),yt=scheduledAt(y),now=Date.now(),due=t=>t!==null&&t<=now+15*60000;
   if(due(xt)!==due(yt))return due(xt)?-1:1;
   if(xt!==null&&yt!==null&&xt!==yt)return xt-yt;if((xt===null)!==(yt===null))return xt===null?-1:1;
   if(queueOrder==='near'&&anchor){const xd=distance(anchor,x.trip?.start||x.pickup),yd=distance(anchor,y.trip?.start||y.pickup);if(xd!==yd)return xd<yd?-1:1;}
   return createdAt(x)-createdAt(y);
  });
  if(openTripMap){const current=snapshot.docs.find(d=>d.id===openTripMap.id);if(current)openTripMap.update(current.data());}
  if(navigation){const current=snapshot.docs.find(d=>d.id===navId)?.data();if(!current||!steps[current.state])closeNavigation();else {navigation.update(current);store('active',{id:navId,state:current.state,stage:navigation.stage()});}}
  if(isDriver&&serverService&&!snapshot.metadata.fromCache&&!snapshot.metadata.hasPendingWrites){const active=snapshot.docs.find(d=>d.id===serviceTrip&&steps[d.data().state]);if(active&&!navigation&&!sharing&&pausedNav!==active.id)startNavigation(active.ref,active.data());else if(!serviceTrip)store('active',null);}
  if(isDriver&&finishedAt&&taxiMode==='Libre'){
   const candidate=nextBookings(snapshot.docs,finishedAt,Date.now(),scheduledAt)[0];
   if(candidate){const card=document.createElement('aside');card.className='next-booking';const title=document.createElement('strong'),detail=document.createElement('p');
    title.textContent='Próximo pasajero recomendado';
    const pickup=candidate.ride.summary.split('\n').find(l=>l.startsWith('Recogida:'))||'Recogida por confirmar';
    detail.textContent=pickup+' · '+new Date(candidate.when).toLocaleString('es-UY',{timeZone:'America/Montevideo'})+' · '+(candidate.meters/1000).toFixed(1)+' km en línea recta. Horario solicitado, no confirmado.';
    card.append(title,detail);
    button(card,'Aceptar e iniciar GPS',()=>acceptRide(candidate.doc.ref,candidate.ride));
    list.append(card);
   }
  }
  if (!sorted.length) list.textContent = 'Todavía no hay reservas.';
  for (const item of sorted) {
   const ride = item.data(),terminal=['Finalizado','Rechazado','Cancelado'].includes(ride.state);
   if(!isDriver&&terminal&&hiddenHistory.has(item.id))continue;
   const card = document.createElement('article');
   const title = document.createElement('h3'), body = document.createElement('pre');
   title.textContent = ride.state + (ride.created ? ' · '+ride.created.toDate().toLocaleString('es-UY',{timeZone:'America/Montevideo'}) : '');
   const legacy=ride.summary.split('\n').find(line=>/\$U\s*[\d.,]+\s+estimados/.test(line))?.match(/\$U\s*[\d.,]+/);
   const amount=ride.trip?.cents!=null?fareText(ride.trip.cents):legacy?.[0];
   body.textContent = amount?ride.summary.split('\n').filter(line=>!line.startsWith('Precio estimado:')&&!line.startsWith('Importe a confirmar')&&!line.includes('$U')).join('\n'):ride.summary;
   const row=document.createElement('details'), heading=document.createElement('summary'), badge=document.createElement('span'), routeLabel=document.createElement('small');
   row.dataset.id=item.id;row.open=opened.has(item.id);
   badge.className='state '+stateClass(ride.state);
   badge.textContent=ride.state;
   const addresses=['Recogida:','Destino:'].map(prefix=>ride.summary.split('\n').find(l=>l.startsWith(prefix))?.slice(prefix.length).trim());
   routeLabel.textContent=addresses.filter(Boolean).join(' → ');
   const dateLabel=document.createElement('small');dateLabel.textContent=ride.created?.toDate?ride.created.toDate().toLocaleString('es-UY',{timeZone:'America/Montevideo'}):'Fecha no disponible';
   heading.append(badge,document.createTextNode(amount||'Precio pendiente'),routeLabel,dateLabel);
   if(isDriver&&['Pendiente','Confirmado'].includes(ride.state)){const detail=document.createElement('small'),when=scheduledAt(ride),km=distance(anchor,ride.trip?.start||ride.pickup);detail.textContent=(when?'Reserva: '+new Date(when).toLocaleString('es-UY',{timeZone:'America/Montevideo'}):'Próximo turno / ahora')+(Number.isFinite(km)?' · '+km.toFixed(1)+' km en línea recta':'');heading.append(detail);}
   row.append(heading,card);card.append(title,body);
   if(!isDriver&&terminal){
    const record={id:item.id,date:createdAt(ride),origin:addresses[0]||null,destination:addresses[1]||null,amount:amount||'Precio pendiente',state:ride.state};
    const saveButton=button(card,savedTrips.some(saved=>saved.id===item.id)?'Guardado':'Guardar',()=>{savedTrips=savePersonalTrip(savedTrips,record);persistHistory();renderSavedTrips();historyStatus.textContent='Viaje guardado en este dispositivo.';saveButton.textContent='Guardado';});
    saveButton.className='save-action';
    const deleteButton=button(card,'Borrar',()=>{if(!confirm('¿Borrar este viaje de tu historial personal? No se eliminará de la central, del conductor ni de los cobros.'))return;const next=hidePersonalTrip([...hiddenHistory],savedTrips,item.id);hiddenHistory.clear();for(const id of next.hidden)hiddenHistory.add(id);savedTrips=next.saved;persistHistory();renderSavedTrips();historyStatus.textContent='Viaje ocultado únicamente en este dispositivo.';showRides(snapshot);});
    deleteButton.className='danger-action';
   }
   if(isDriver && ride.phone && referencePhone(ride.phone)){
    const call=document.createElement('a');call.href='tel:'+ride.phone;call.textContent='Llamar al pasajero · '+ride.phone;card.append(call);
   }
   const notice=transferNotice(ride,item.id,!snapshot.metadata.fromCache&&!item.metadata.hasPendingWrites,isDriver);
   if(notice){
    if(!isDriver && (ride.state==='Confirmado'||Object.hasOwn(steps,ride.state)))list.append(notice);
    else card.append(notice);
   }
   if(ride.paymentMethod==='Handy Tap'){
    const info=document.createElement('p');info.textContent='Handy Tap · pago presencial en el taxi.';card.append(info);
   }
   if(ride.payOnline){
    const note=document.createElement('p'),pay=ride.checkout;
    const ready=checkoutLink(pay?.url);
    if(ride.paymentResult?.status==='approved')note.textContent='Pago acreditado: '+fareText(ride.paymentResult.cents);
    else if(!terminal && ready && pay.cents===ride.trip?.cents && pay.expires>Date.now()){
     if(!isDriver){
      const a=document.createElement('a');a.href=ready;a.target='_blank';a.rel='noopener noreferrer';
      a.textContent='Abrir Mercado Pago · '+fareText(pay.cents);card.append(a);
     }
     note.textContent='Mercado Pago · comprobá el cobro en la cuenta del comercio.';
    }else if(!terminal && pay && pay.expires<=Date.now())note.textContent='El enlace de pago venció. Consultá con el conductor antes de volver a pagar.';
    else note.textContent=terminal?'Forma de pago solicitada: Mercado Pago.':'Pago solicitado. Estamos preparando el enlace de Mercado Pago.';
    card.append(note);
    if(isDriver && ride.paymentResult?.status==='approved'){
     button(card,'Ver neto del cobro',async()=>{
      const data=(await getDocFromServer(doc(db,'settlements',item.id))).data();
      note.textContent=data?.net!=null?'Cobro '+fareText(data.gross)+' · Descuentos totales '+fareText(data.gross-data.net)+' · Neto '+fareText(data.net):'Neto pendiente de confirmar en Mercado Pago.';
     });
    }
   }
   button(card,'Ver recorrido en el mapa',()=>tripMap(item.ref,ride));
   if (steps[ride.state]) {
    const eta = document.createElement('p');
    eta.textContent = ride.eta == null ? 'Llegada por confirmar' : 'Llegada estimada: '+ride.eta+' min desde la última actualización.';
    card.append(eta);
   }
   if(ride.delayMinutes>0){const delay=document.createElement('p');delay.textContent='Demora informada: aproximadamente '+ride.delayMinutes+' minutos.';card.append(delay);}
   if (isDriver && ride.state === 'Pendiente') {
    if(ride.requestKind==='scheduled'&&Number.isFinite(scheduledAt(ride)))button(card,'Confirmar reserva futura',()=>confirmBooking(item.ref,ride));
    else if(taxiMode==='Libre')button(card,'Aceptar viaje',()=>acceptRide(item.ref,ride));else{const wait=document.createElement('p');wait.textContent='En espera. Podrás aceptar cuando el taxi esté libre.';card.append(wait);}
    button(card,'Rechazar',()=>transition(item.ref,'Rechazado'));
   }
   if(isDriver&&ride.state==='Confirmado'){
    const when=scheduledAt(ride),note=document.createElement('p');note.textContent='Reserva confirmada para '+new Date(when).toLocaleString('es-UY',{timeZone:'America/Montevideo'})+'. Se reservó un bloque de una hora para evitar superposiciones.';card.append(note);
    if(taxiMode==='Libre'&&canStartScheduled(ride))button(card,'Iniciar viaje reservado',()=>acceptRide(item.ref,ride));
    else if(!canStartScheduled(ride)){const wait=document.createElement('small');wait.textContent='El inicio se habilita 15 minutos antes.';card.append(wait);}
    button(card,'Cancelar reserva confirmada',()=>transition(item.ref,'Cancelado'));
   }
   if(!isDriver&&['Pendiente','Confirmado'].includes(ride.state))button(card,'Cancelar mi solicitud',()=>cancelOwn(item.ref,ride));
   if (isDriver && steps[ride.state]) {
    if(ride.state==='En curso')button(card,'Finalizar y liquidar',()=>closeForm(ride,data=>transition(item.ref,'Finalizado',data)));else button(card,steps[ride.state],() => transition(item.ref,steps[ride.state]));
    if(ride.phone)button(card,'WhatsApp pasajero',()=>contact(ride,ride.state==='En puerta'?'arrived':'way',ride.eta));
    button(card,'Cancelar viaje',() => transition(item.ref,'Cancelado'));
    button(card,'Abrir GPS integrado',()=>startNavigation(item.ref,ride));
    button(card,'Compartir GPS básico',()=>{pausedNav=item.id;closeNavigation();shareGPS(item.ref,ride.trip?.start||ride.pickup);});
    button(card,'Detener GPS',async () => {pausedNav=item.id;closeNavigation();stopGPS();await updateDoc(item.ref,{driverGPS:null,eta:null});});
   }
   if(isDriver&&(ride.state==='Confirmado'||steps[ride.state])){
    button(card,'Informar demora +5 min',()=>updateDoc(item.ref,{delayMinutes:Math.min(120,(ride.delayMinutes||0)+5)}));
    if(ride.delayMinutes)button(card,'Quitar demora',()=>updateDoc(item.ref,{delayMinutes:0}));
   }
   if(terminal){archived++;if(isDriver)archive.append(row);else personalHistoryRoot.append(row);}else list.append(row);
  }
  if(isDriver&&archived){archiveTitle.textContent='Viajes cerrados ('+archived+')';list.append(archive);}
  if(!isDriver&&!list.children.length)list.textContent='No tenés reservas pendientes ni viajes activos.';
  if(personalHistoryRoot&&!personalHistoryRoot.children.length)personalHistoryRoot.textContent='No hay viajes anteriores visibles en este dispositivo.';
  if (sharing && !sorted.some(item => item.id === sharing && steps[item.data().state])) stopGPS();
 }
 function setupShiftTools(){
  const root=el('shiftTools');if(!root)return;root.replaceChildren();
  const heading=document.createElement('strong');heading.textContent='Turno y seguridad';root.append(heading);
  const contactLabel=document.createElement('label'),input=document.createElement('input');input.type='tel';input.placeholder='099 123 456';input.value=load('trusted')||'';contactLabel.textContent='Contacto de confianza (WhatsApp)';contactLabel.append(input);root.append(contactLabel);
  button(root,'Guardar contacto',()=>{const phone=referencePhone(input.value);if(!phone)return say('Ingresá un número válido.');store('trusted',phone);say('Contacto guardado en este dispositivo.');});
  const alertLink=el('emergencyLink');alertLink.hidden=false;
  alertLink.onclick=()=>{const phone=load('trusted');if(!phone)return say('Configurá primero un contacto de confianza en Turno y seguridad.');const send=fix=>{const message=locationMessage(fix);if(!message)return say('No hay ubicación reciente y precisa.');const a=document.createElement('a');a.href=whatsappLink(phone,message);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Abrir WhatsApp con alerta y ubicación puntual';root.prepend(a);if(root.closest('details'))root.closest('details').open=true;a.focus();};const fix=navigation?.fix();if(locationMessage(fix)){window.open(whatsappLink(phone,locationMessage(fix)),'_blank','noopener,noreferrer');}else navigator.geolocation?.getCurrentPosition(pos=>send({point:[pos.coords.latitude,pos.coords.longitude],at:pos.timestamp,accuracy:pos.coords.accuracy}),()=>say('No se pudo obtener ubicación. Usá el teléfono para pedir ayuda.'),{enableHighAccuracy:true,timeout:10000,maximumAge:0});};
  const startLabel=document.createElement('p'),summaryNode=document.createElement('p');root.append(startLabel,summaryNode);
  const render=()=>{const t=load('shiftStart');startLabel.textContent=t?'Turno desde '+new Date(t).toLocaleString('es-UY'):'Sin turno iniciado.';};render();
  button(root,'Iniciar turno',()=>{if(load('shiftStart')&&!window.confirm('¿Reemplazar la hora de inicio del turno actual?'))return;store('shiftStart',Date.now());render();});
  button(root,'Registrar gasto',async()=>{try{if(!load('shiftStart'))return say('Inicia un turno primero.');const concept=prompt('Concepto del gasto:');if(!concept||!concept.trim()||concept.length>200)return;const raw=prompt('Importe en pesos uruguayos:');if(raw===null)return;const amount=Math.round(Number(raw.replace(',','.'))*100);if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000)return say('Importe invalido.');if(!confirm('Confirmar registro del gasto?'))return;await setDoc(doc(collection(db,'driverExpenses')),{concept:concept.trim(),amount,createdAt:serverTimestamp()});say('Gasto registrado correctamente.');}catch(error){say(error.message);}});
const shiftRows=async()=>{const since=load('shiftStart');if(!Number.isFinite(since))throw Error('Iniciá un turno antes de consultar.');const now=Date.now(),snap=await dbSDK.getDocsFromServer(query(collection(db,'driverClosures'),where('closedAt','>=',dbSDK.Timestamp.fromMillis(since)),where('closedAt','<=',dbSDK.Timestamp.fromMillis(now))));return {since,rows:snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.closedAt.toMillis()-b.closedAt.toMillis())};};
  const showSummary=async()=>{try{const {rows}=await shiftRows(),s=shiftSummary(rows);summaryNode.textContent=s.trips+' viajes · '+(s.meters/1000).toFixed(1)+' km · recaudación $U '+(s.total/100).toFixed(2)+' · cobrado $U '+(s.collected/100).toFixed(2)+' · fiados/convenios a descontar solo de la entrega $U '+(s.credit/100).toFixed(2)+'.';const expenses=await dbSDK.getDocsFromServer(query(collection(db,'driverExpenses'),where('createdAt','>=',dbSDK.Timestamp.fromMillis(load('shiftStart'))),where('createdAt','<=',dbSDK.Timestamp.fromMillis(Date.now()))));s.expenses=expenses.docs.reduce((a,d)=>a+d.data().amount,0);summaryNode.textContent+=' | Gastos a descontar solo de la entrega: $U '+(s.expenses/100).toFixed(2);return {rows,s};}catch(error){say(error.message);return null;}};
  const runVoiceAssistant=()=>{
   const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
   if(!Recognition)return say('El asistente está visible, pero este navegador no ofrece reconocimiento de voz. Probá con Chrome actualizado.');
   const recognition=new Recognition();recognition.lang='es-UY';recognition.continuous=false;recognition.interimResults=false;recognition.maxAlternatives=1;
   recognition.onstart=()=>say('Asistente escuchando… Podés preguntar por la recaudación o el turno.');
   recognition.onresult=async event=>{
    const transcript=event.results?.[0]?.[0]?.transcript||'';
    if(/reserva|pendiente|pasajero|pr[oó]ximo viaje/i.test(transcript)){const rows=lastRides?.docs?.map(d=>d.data());let t;if(!rows||lastRides.metadata.fromCache){t='No tengo reservas actualizadas.';}else{const p=rows.filter(r=>r.state==='Pendiente'),c=rows.filter(r=>r.state==='Confirmado').sort((a,b)=>(scheduledAt(a)||0)-(scheduledAt(b)||0)||createdAt(a)-createdAt(b));const n=c[0];t='Tienes '+p.length+' reservas pendientes y '+c.length+' confirmadas.';if(n){const h=scheduledAt(n),d=(n.summary||'').split(String.fromCharCode(10)).find(l=>l.startsWith('Recogida:'));t+=' Proxima reserva confirmada: '+(h?new Date(h).toLocaleString('es-UY',{timeZone:'America/Montevideo'}):'proximo turno')+'. '+(d||'Direccion no disponible');}}say(t);if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(t);u.lang='es-UY';speechSynthesis.speak(u);}return;}
if(/gps|giro|distancia|llegar|falta|ruta|destino|cuanto tiempo/i.test(transcript)){const m=document.querySelector('[data-metrics]')?.textContent;const i=document.querySelector('[data-instruction]')?.textContent;const t=[m,i].filter(Boolean).join('. ')||'No hay navegacion activa';say(t);if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(t);u.lang='es-UY';speechSynthesis.speak(u);}return;}
if(/recaud|turno|cobrad/i.test(transcript)){
     const data=await showSummary();
     if(data&&window.speechSynthesis){const utterance=new SpeechSynthesisUtterance('Llevas recaudados '+(data.s.total/100).toFixed(2)+' pesos uruguayos');utterance.lang='es-UY';speechSynthesis.cancel();speechSynthesis.speak(utterance);}
    }else say('Por ahora podés consultar la recaudación del turno.');
   };
   recognition.onerror=event=>say(event.error==='not-allowed'?'Permití el micrófono para usar el asistente de voz.':'No se pudo reconocer la voz. Probá de nuevo.');
   try{recognition.start();}catch{say('El asistente ya está escuchando o el micrófono no está disponible.');}
  };
  el('voiceAssistant').onclick=runVoiceAssistant;
  const exportShift=async()=>{const data=await showSummary();if(!data)return;const since=load('shiftStart'),blob=new Blob([csv(data.rows,data.s.expenses)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='TaxiApp_turno_'+new Date(since).toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);say('CSV generado con '+data.rows.length+' viajes cerrados.');return true;};
  button(root,'Ver resumen del turno',showSummary);
  button(root,'Exportar CSV del turno',exportShift);
  button(root,'Cerrar turno y exportar',async()=>{if(serviceTrip||taxiMode==='Ocupado')return say('Terminá el viaje activo antes de cerrar el turno.');if(!window.confirm('¿Cerrar turno y quedar fuera de servicio?'))return;if(!await exportShift())return;await runTransaction(db,async tx=>{const current=(await tx.get(service)).data();if(current?.trip||current?.mode==='Ocupado')throw Error();tx.set(service,{mode:'Fuera de servicio',trip:null});});store('shiftStart',null);render();});
 }
 function connect(user) {
  if(!isDriver)loadPersonalHistory(user);
  const tokenRef = doc(db,'devices',user.uid);
  const registerAlerts = async (ask=false) => {
   try {
    if (!window.Notification || !registration) return say('Este navegador solo admite avisos dentro de la app.');
    const permission=ask?await Notification.requestPermission():Notification.permission;if(permission!=='granted')return;
    const settings = (await getDocFromServer(doc(db,'settings','push'))).data();
    if (!settings?.vapidKey) return say('Avisos activados con la app abierta. Falta configurar el envío en segundo plano.');
    const messaging = await import(sdk+'firebase-messaging.js');
    const token = await messaging.getToken(messaging.getMessaging(app),{vapidKey:settings.vapidKey,serviceWorkerRegistration:await navigator.serviceWorker.ready});
    await setDoc(tokenRef,{token});
    el('alerts').textContent='Avisos activados · comprobar';say('Este dispositivo quedó registrado para recibir avisos.');
   } catch {say('No se pudo registrar el dispositivo para avisos en segundo plano.');}
  };
  el('alerts').onclick=()=>registerAlerts(true);
  if(window.Notification?.permission==='granted')void registerAlerts();
  let collectionSettings={};
  const configRef=doc(db,'settings','collection');
  listeners.push(onSnapshot(configRef,snap=>{
   collectionSettings=snap.data()||{};
   if(isDriver){
    el('ocaHolder').value=collectionSettings.holder||'';el('ocaNumber').value=collectionSettings.account||'';
    el('ocaEnabled').checked=collectionSettings.oca===true;el('handyEnabled').checked=collectionSettings.handy===true;
   }else{
    const genericTransfer=Array.from(el('payment').options).find(option=>option.value==='Transferencia');
    if(genericTransfer)genericTransfer.hidden=true;
    el('ocaOption').hidden=!collectionSettings.oca;el('handyOption').hidden=!collectionSettings.handy;
    if(el('payment').selectedOptions[0]?.hidden){el('payment').value='Efectivo';hideReview();}
   }
  },()=>say('Configuración de cobros no disponible.')));
  if(isDriver)el('collectionSettings').onsubmit=async event=>{
   event.preventDefault();
   const oca=el('ocaEnabled').checked,handy=el('handyEnabled').checked;
   const holder=oca?el('ocaHolder').value.trim():'',account=oca?el('ocaNumber').value.replace(/[ -]/g,''):'';
   if(oca && (!holder || !/^[0-9]{4,30}$/.test(account)))return say('Revisá el titular y el número de cuenta en pesos.');
   try{await setDoc(configRef,{holder,account,oca,handy});say('Medios de cobro guardados.');}catch{say('No se pudieron guardar los datos de cobro.');}
  };
  else el('payment').onchange=()=>{
   const method=el('payment').value;
   el('payNote').textContent=method==='OCA Blue'?'Cuando el conductor acepte el viaje, verás el importe y la cuenta OCA Blue en Mis reservas.':method==='Handy Tap'?'Pagás en el taxi acercando tu tarjeta o celular al dispositivo del conductor.':method==='Mercado Pago'?'Después de que el conductor acepte la reserva podrás abrir el cobro seguro en pesos.':'';
  };
  let hasHistory=false, historyReady=false,passengerActiveState=null;
  const renderPassengerStatus=()=>{if(isDriver)return;const node=el('liveStatus');if(passengerActiveState){const label=({Aceptado:'aceptado por el conductor','En camino':'el conductor está en camino','En puerta':'el conductor está en la puerta','En curso':'pasajero a bordo'})[passengerActiveState]||passengerActiveState;node.textContent='Tu viaje: '+label+'. Seguí la reserva activa arriba.';paintState(node,passengerActiveState);}else{node.textContent='Taxi: '+taxiMode+(taxiMode==='Ocupado'?' · Podés solicitar el próximo turno o reservar para más tarde. La hora se confirma con el conductor.':'');paintState(node,taxiMode);}};
  if(!isDriver)listeners.push(onSnapshot(doc(db,'settings','payments'),snap=>{
   const config=snap.data();
   const available=config?.enabled===true && Date.now()-config.heartbeat<180000;
   el('mpOption').hidden=!available;
   if(!available && el('payment').value==='Mercado Pago'){el('payment').value='Efectivo';hideReview();}
  },()=>{el('mpOption').hidden=true;}));
  const rides = collection(db,'rides');
  let previous = null;
  const failure = () => {disconnect();say('Central desconectada. Revisá el acceso o usá WhatsApp.');};
  listeners.push(onSnapshot(service,{includeMetadataChanges:true}, snap => {
   const value = snap.data();taxiMode=value?.mode||'Fuera de servicio';serviceTrip=value?.trip||null;serverService=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;
   paintState(el(isDriver?'availability':'liveStatus'),value?.mode || 'Fuera de servicio');
   if (isDriver) {
    el('availability').value = value?.mode || 'Fuera de servicio';
    el('availability').disabled = Boolean(value?.trip);
   } else renderPassengerStatus();
   if(isDriver&&lastRides)showRides(lastRides);
  },failure));
  listeners.push(onSnapshot(isDriver ? rides : query(rides,where('owner','==',user.uid)),{includeMetadataChanges:true},snap => {
   if (previous && !snap.metadata.hasPendingWrites) {
    for (const item of snap.docChanges()) {
     const state = item.doc.data().state, old = previous.get(item.doc.id);
     if (isDriver && item.type === 'added') alertChange('Nueva reserva en la central.','Pendiente');
     if (!isDriver && old && old !== state) alertChange(state==='Aceptado' && item.doc.data().paymentMethod==='OCA Blue'?'Reserva confirmada. Revisá la transferencia OCA Blue en Mis reservas.':'Tu reserva: '+state+'.',state);
    }
   }
   hasHistory=!snap.empty;historyReady=true;if(!isDriver){passengerActiveState=snap.docs.map(item=>item.data().state).find(state=>Object.hasOwn(steps,state))||null;renderPassengerStatus();}
   if(!isDriver && auth.currentUser?.isAnonymous && hasHistory) say('Ya usaste tu viaje de invitado. Creá tu cuenta para reservar otro.');
   previous = new Map(snap.docs.map(item => [item.id,item.data().state]));
   showRides(snap);
  },failure));
  if (isDriver) {
   el('panel').hidden = false;
   setupShiftTools();
   el('availability').onchange = async event => {
    const mode = event.target.value;
    try {await runTransaction(db,async tx => {
     if ((await tx.get(service)).data()?.trip) throw Error();
     tx.set(service,{mode,trip:null});
    });} catch {say('No se pudo actualizar la disponibilidad.');}
   };
  } else {
   let pending = false, submitted = null;
   el('reserve').disabled = false;
   el('reserve').onclick = async () => {
    const summary = el('message').textContent;
    if (pending || el('review').hidden || !summary) return;
    const guest=auth.currentUser?.isAnonymous;
    if(!historyReady)return say('Esperá a que carguen tus reservas.');
    if(guest && hasHistory){say('Ya usaste tu viaje de invitado. Creá tu cuenta para reservar otro.');el('passMail').focus();return;}
    const rawPhone=el('guestPhone').value.trim(),phone=rawPhone?referencePhone(rawPhone):null;
    if(rawPhone&&!phone)return say('Revisá el número de contacto.');
    if(guest && !phone){el('guestPhone').setCustomValidity('Ingresá un teléfono uruguayo o un número con código de país.');el('guestPhone').reportValidity();return;}
    if (submitted === summary) return say('Esta solicitud ya se envió. Revisá Mis reservas.');
    pending = true; el('reserve').disabled = true;
    say('Enviando la reserva…');
    try {
     const pickup = points.origin ? new GeoPoint(...points.origin) : null;
     const meters=estimatedMeters(),rate=tariff();
     const cents=airportPickup(el('origin').value,points.origin)?null:tripFare(meters,rate);
     const trip={start:pickup,end:points.dest?new GeoPoint(...points.dest):null,meters:meters||0,rate:rate||'day',cents};
     const kind=bookingKind(el('when').value),scheduled=kind==='scheduled'?dbSDK.Timestamp.fromDate(new Date(el('date').value+'-03:00')):null;
     const record={trip,owner:user.uid,created:serverTimestamp(),state:'Pendiente',summary,pickup,driverGPS:null,eta:null,requestKind:kind,scheduledAt:scheduled,scheduleSlots:[],delayMinutes:0};
     if(phone)record.phone=phone;
     if(el('payment').value==='Mercado Pago')record.payOnline=true;
     if(el('payment').value==='OCA Blue'){
      if(!collectionSettings.oca || !collectionSettings.account || !collectionSettings.holder)throw Error('Transferencia no disponible');
      record.paymentMethod='OCA Blue';record.transfer={holder:collectionSettings.holder,account:collectionSettings.account};
     }
     if(el('payment').value==='Handy Tap' && collectionSettings.handy)record.paymentMethod='Handy Tap';
     if(guest){
      const ref=doc(rides,'guest_'+user.uid),batch=dbSDK.writeBatch(db);
      batch.set(ref,{...record,phone});batch.set(doc(db,'guestPhones',phone),{ride:ref.id});
      await batch.commit();
     }else{
      await setDoc(doc(rides),record);
      if(auth.currentUser?.uid===user.uid){
       store('passengerProfile:'+user.uid,{name:el('passenger').value.trim(),phone});
      }
     }
     submitted = summary; el('review').hidden = true;
     say(record.payOnline?'Reserva recibida. Abrí el detalle en Mis reservas para continuar con Mercado Pago.':'Reserva recibida. Esperando respuesta del conductor.');
     el('feedback').scrollIntoView({block:'center'});
    } catch(error){say(guest && error.code==='permission-denied'?'No se pudo reservar como invitado. Si ya usaste este teléfono, ingresá o creá una cuenta.':'Falló el envío a la central. Revisá la conexión.');}
    finally {pending = false;el('reserve').disabled = false;}
   };
   el('order').addEventListener('input',() => {submitted = null;});
  }
 }
 if (isDriver) {
  await authSDK.setPersistence(auth,authSDK.browserLocalPersistence);
  el('login').onsubmit = async event => {
   event.preventDefault();
   try {await authSDK.signInWithEmailAndPassword(auth,el('email').value.trim(),el('password').value);}
   catch {say('No se pudo iniciar sesión. Revisá tus datos.');}
   el('password').value = '';
  };
  el('resetKey').onclick = async () => {
   if (!el('email').reportValidity()) return;
   try {
    await authSDK.sendPasswordResetEmail(auth,el('email').value.trim());
    say('Revisá tu correo para recuperar la contraseña de TaxiApp.');
   } catch {say('No se pudo solicitar el correo. Probá de nuevo en unos minutos.');}
  };
  el('verifyEmail').onclick = async () => {
   try {
    await authSDK.sendEmailVerification(auth.currentUser);
    say('Abrí el enlace de Firebase en tu correo y después tocá «Ya verifiqué mi correo».');
   } catch {say('No se pudo enviar. Revisá si ya recibiste un correo de Firebase.');}
  };
  el('recheck').onclick = async () => {
   try {
    await auth.currentUser.reload();
    if (!auth.currentUser.emailVerified) return say('Todavía falta confirmar el enlace del correo.');
    await auth.currentUser.getIdToken(true);
    location.reload();
   } catch {say('No se pudo actualizar la sesión. Volvé a ingresar.');}
  };
  el('logout').onclick = async () => {
   try {await dbSDK.deleteDoc(doc(db,'devices',auth.currentUser.uid));}
   finally {await authSDK.signOut(auth);}
  };
 } else {
  function renderAccount(user) {
   el('account').hidden = !user;
   el('guestContact').hidden=!user;
   el('guestPhone').required=Boolean(user?.isAnonymous);
   const phoneInput=el('guestPhone'),nameInput=el('passenger');
   const uid=user?.uid||'';
   if(phoneInput.dataset.profileUid!==uid){
    const profile=user&&!user.isAnonymous?load('passengerProfile:'+uid)||{}:{};
    phoneInput.value=profile.phone||'';
    nameInput.value=profile.name||'';
    phoneInput.dataset.profileUid=uid;
    nameInput.dataset.profileUid=uid;
    nameInput.dispatchEvent(new Event('input',{bubbles:true}));
   }
   const saveProfile=()=>{
    if(!user||user.isAnonymous||auth.currentUser?.uid!==uid)return;
    const raw=phoneInput.value.trim(),phone=raw?referencePhone(raw):null;
    store('passengerProfile:'+uid,{name:nameInput.value.trim(),phone});
   };
   phoneInput.oninput=()=>{phoneInput.setCustomValidity('');saveProfile();};
   nameInput.onchange=saveProfile;
   if(!user?.isAnonymous)el('guestPhone').setCustomValidity('');
   if (!user) return;
   el('passAuth').hidden = !user.isAnonymous;
   el('passExit').hidden = user.isAnonymous;
   el('identity').textContent = user.isAnonymous ? 'Estás como invitado. Podés reservar ahora o guardar tu historial con una cuenta.' : user.email;
  }
  authSDK.onIdTokenChanged(auth, renderAccount);
  el('passAuth').onsubmit = async event => {
   event.preventDefault();
   const buttons = [...el('passAuth').querySelectorAll('button')];
   buttons.forEach(b => b.disabled = true);
   const registering = event.submitter?.value !== 'login';
   const email = el('passMail').value.trim(), password = el('passKey').value;
   try {
    if (registering) {
     const credential = authSDK.EmailAuthProvider.credential(email,password);
     await authSDK.linkWithCredential(auth.currentUser,credential);
    } else {
     await authSDK.signInWithEmailAndPassword(auth,email,password);
    }
    el('passAuth').reset();
    renderAccount(auth.currentUser);
    el('accountNote').textContent = registering ? 'Cuenta creada. Tus reservas están guardadas.' : 'Sesión iniciada.';
   } catch (error) {
    el('accountNote').textContent = error.code === 'auth/email-already-in-use' ? 'Este correo ya tiene una cuenta. Usá Ingresar a mi cuenta.' : 'No se pudo completar la operación. Revisá los datos y la conexión.';
   } finally {buttons.forEach(b => b.disabled = false);}
  };
  el('passExit').onclick = async () => {
   try {
    await authSDK.signOut(auth);
    el('accountNote').textContent = '';
    await authSDK.signInAnonymously(auth);
   } catch {say('Reabrí la aplicación para continuar como invitado.');}
  };
  await auth.authStateReady();
  if (!auth.currentUser) await authSDK.signInAnonymously(auth);
 }
 authSDK.onAuthStateChanged(auth,async user => {
  disconnect();const version = generation;
  if (isDriver) {
   el('login').hidden = false;
   el('verifyBox').hidden = !user || user.emailVerified;
   if (user && !user.emailVerified) return say('Para abrir la central, verificá el correo de esta cuenta.');
  }
  if (!user) return say('Ingresá con la cuenta autorizada.');
  try {
   if (isDriver) await getDocFromServer(doc(db,'private','operator'));
   if (version !== generation) return;
   if (isDriver) el('login').hidden = true;
   connect(user);say(isDriver ? 'Central conectada.' : 'Reservas privadas de este navegador.');
  } catch {say('Esta cuenta no tiene acceso a la central.');}
 });
}
start().catch(() => {
 say('Central sin conexión. Podés solicitar el taxi por WhatsApp.');
 if (isDriver) el('login').onsubmit = event => {event.preventDefault();say('La central no está disponible.');};
});
