// Proceso privado. La clave del comercio se suministra en la PC, fuera del sitio web.
import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
const token=process.env.MP_ACCESS_TOKEN;
if (!token) throw Error('Configurá MP_ACCESS_TOKEN en el entorno privado del comercio.');
initializeApp({credential:applicationDefault(),projectId:'taxiapp-canelones'});
const db=getFirestore();
async function mercado(path,options={}) {
 const response=await fetch('https://api.mercadopago.com'+path,{
  ...options,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},signal:AbortSignal.timeout(15000)
 });
 if(!response.ok) throw Error('Mercado Pago HTTP '+response.status);
 return response.json();
}
const account=await mercado('/users/me');
if(account.site_id!=='MLU' || String(account.id)!==process.env.MP_COLLECTOR_ID) throw Error('Comprobá el identificador del comercio uruguayo autorizado.');
const settings=db.doc('settings/payments');
const pending=new Map();
let running=false;
async function processRide(ref){
 const ride=(await ref.get()).data();
 if(!ride?.payOnline||ride.paymentResult?.status==='approved')return;
 const external='taxiapp-canelones-'+ref.id;
 if(ride.checkout){
  const found=await mercado('/v1/payments/search?external_reference='+encodeURIComponent(external)+'&status=approved');
  const payment=found.results?.find(p=>p.status==='approved' && p.external_reference===external && p.currency_id==='UYU' && String(p.collector_id)===String(account.id) && Math.round(p.transaction_amount*100)===ride.checkout.cents);
  if(payment){
   const full=await mercado('/v1/payments/'+encodeURIComponent(payment.id));
   if(full.status!=='approved'||String(full.collector_id)!==String(account.id)||full.external_reference!==external||full.currency_id!=='UYU'||Math.round(full.transaction_amount*100)!==ride.checkout.cents)return;
   const net=full.transaction_details?.net_received_amount, batch=db.batch();
   batch.set(db.doc('settlements/'+ref.id),{gross:ride.checkout.cents,net:Number.isFinite(net)?Math.round(net*100):null});
   batch.update(ref,{paymentResult:{status:'approved',cents:ride.checkout.cents,id:String(payment.id)}});
   await batch.commit();
  }
  return;
 }
 if(!['Confirmado','Aceptado','En camino','En puerta','En curso'].includes(ride.state))return;
 const trip=ride.trip;
 if(!trip||!Number.isFinite(trip.meters)||trip.meters<=0||!['day','night'].includes(trip.rate))return;
 const cents=Math.round((8111+1167*Math.ceil(Math.max(0,trip.meters-700)/140))*(trip.rate==='night'?1.2:1));
 if(trip.cents!==cents || !Number.isSafeInteger(cents))return;
 const now=Date.now(),expires=now+15*60*1000;
 const result=await mercado('/checkout/preferences',{method:'POST',body:JSON.stringify({
  items:[{id:ref.id,title:'Reserva de taxi en Canelones',quantity:1,unit_price:cents/100,currency_id:'UYU'}],
  external_reference:external,expires:true,expiration_date_from:new Date(now).toISOString(),expiration_date_to:new Date(expires).toISOString()
 })});
 const url=new URL(result.init_point);
 if(url.origin!=='https://www.mercadopago.com.uy'||!url.pathname.startsWith('/checkout/'))throw Error('Destino de cobro inesperado.');
 await db.runTransaction(async tx=>{
  const current=(await tx.get(ref)).data();
  if(current && !current.checkout && current.trip?.cents===cents && ['Confirmado','Aceptado','En camino','En puerta','En curso'].includes(current.state))
   tx.update(ref,{checkout:{url:url.href,cents,expires}});
 });
}
async function poll(){
 if(running)return;
 running=true;
 try{
  for(const [id,ref] of pending){
   try{await processRide(ref);}catch{console.error('Cobro pendiente de revisión para la reserva '+id);}
  }
  await settings.set({enabled:true,heartbeat:Date.now()});
 }finally{running=false;}
}
db.collection('rides').where('payOnline','==',true).onSnapshot(snap=>{
 for(const change of snap.docChanges()){
  const ride=change.doc.data();
  if(change.type==='removed'||ride.paymentResult?.status==='approved'||(!ride.checkout&&['Cancelado','Rechazado','Finalizado'].includes(ride.state))||(ride.checkout && Date.now()>ride.checkout.expires+86400000))pending.delete(change.doc.id);
  else pending.set(change.doc.id,change.doc.ref);
 }
 void poll().catch(()=>console.error('Reintento de conexión pendiente.'));
},()=>process.exit(1));
setInterval(()=>poll().catch(()=>console.error('Conexión pendiente.')),60000);
