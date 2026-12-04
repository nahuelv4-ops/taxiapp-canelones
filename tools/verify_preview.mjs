const port=process.argv[2]||'9223';
const conductor=process.argv.includes('--conductor');
const live=process.argv.includes('--live');
const pages=await fetch(`http://127.0.0.1:${port}/json/list`).then(response=>response.json());
const page=pages.find(item=>item.type==='page'&&item.url.includes('taxiapp-canelones')&&(conductor?item.url.includes('conductor.html'):item.url.includes('pasajeros.html')));
if(!page)throw new Error('No se encontró la pestaña de TaxiApp.');
await new Promise(resolve=>setTimeout(resolve,10000));

const socket=new WebSocket(page.webSocketDebuggerUrl);
const result=await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(new Error('Tiempo agotado al inspeccionar el navegador.')),10000);
 socket.addEventListener('open',()=>socket.send(JSON.stringify({
  id:1,
  method:'Runtime.evaluate',
  params:{
   returnByValue:true,
   expression:`(()=>{const reserve=document.querySelector('#reserve'),wasDisabled=reserve?.disabled;let reserveColor=null;if(reserve){reserve.disabled=false;reserveColor=getComputedStyle(reserve).backgroundColor;reserve.disabled=wasDisabled;}return JSON.stringify({
    innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    version:document.querySelector('.app-version')?.textContent,
    historyCount:document.querySelectorAll('#tripHistory').length,
    historyOpen:document.querySelector('#tripHistory')?.open,
    lastBlock:document.querySelector('main>div:last-child')?.lastElementChild?.id,
    reserveColor,
    activeHeading:document.querySelector('#rides')?.closest('section')?.querySelector('h2')?.textContent,
    feedback:document.querySelector('#feedback')?.textContent,
    isDriver:Boolean(document.querySelector('#login')),
    voiceAssistant:document.querySelectorAll('#voiceAssistant').length,
    loginHidden:document.querySelector('#login')?.hidden
   })})()`
  }
 })));
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id!==1)return;
  clearTimeout(timer);
  if(message.error)reject(new Error(message.error.message));
  else resolve(JSON.parse(message.result.result.value));
 });
 socket.addEventListener('error',()=>reject(new Error('No se pudo conectar al navegador.')));
});
socket.close();
console.log(JSON.stringify(result,null,2));
if(result.scrollWidth>result.innerWidth)throw new Error('La vista móvil tiene desplazamiento horizontal.');
const expectedVersion=`${live?'LIVE':'PRUEBA'} · versión 22`;
if(result.version!==expectedVersion)throw new Error(`La aplicación no muestra ${expectedVersion}.`);
if(conductor){
 if(!result.isDriver||result.voiceAssistant!==1||result.loginHidden!==false)throw new Error('La central privada no mostró el acceso y el asistente esperados.');
}else{
 if(result.historyCount!==1||result.historyOpen!==false||result.lastBlock!=='tripHistory')throw new Error('El historial no está único, plegado y al final.');
 if(result.reserveColor!=='rgb(21, 128, 61)')throw new Error('El botón de reserva habilitado no es verde.');
 if(result.feedback==='Central sin conexión. Podés solicitar el taxi por WhatsApp.')throw new Error('La aplicación cayó al modo de respaldo antes de conectar Firebase.');
}

if(process.argv.includes('--close-browser')){
 const browser=await fetch(`http://127.0.0.1:${port}/json/version`).then(response=>response.json());
 await new Promise((resolve,reject)=>{
  const control=new WebSocket(browser.webSocketDebuggerUrl);
  let sent=false;
  const timer=setTimeout(()=>reject(new Error('No se pudo cerrar el navegador de prueba.')),5000);
  control.addEventListener('open',()=>{sent=true;control.send(JSON.stringify({id:2,method:'Browser.close'}));});
  control.addEventListener('close',()=>{clearTimeout(timer);resolve();});
  control.addEventListener('error',()=>{clearTimeout(timer);if(sent)resolve();else reject(new Error('No se pudo cerrar el navegador de prueba.'));});
 });
}
