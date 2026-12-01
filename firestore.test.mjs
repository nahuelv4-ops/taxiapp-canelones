import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,GeoPoint,runTransaction,serverTimestamp,setDoc,Timestamp} from 'firebase/firestore';

const projectId='demo-taxiapp-canelones';
const env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile('firestore.rules','utf8')}});
const future=Timestamp.fromMillis(Date.now()+2*60*60*1000);
const slotIds=['slot-a','slot-b','slot-c','slot-d'];
const ride={owner:'passenger',created:serverTimestamp(),state:'Pendiente',summary:'Reserva para prueba',pickup:new GeoPoint(-34.52,-56.28),driverGPS:null,eta:null,trip:{start:new GeoPoint(-34.52,-56.28),end:new GeoPoint(-34.51,-56.27),meters:1800,rate:'day',cents:17447},requestKind:'scheduled',scheduledAt:future,scheduleSlots:[],delayMinutes:0};

try{
 await env.withSecurityRulesDisabled(async context=>{
  const db=context.firestore();
  await setDoc(doc(db,'private/operator'),{uid:'driver'});
  await setDoc(doc(db,'service/taxi'),{mode:'Libre',trip:null});
 });
 const passenger=env.authenticatedContext('passenger').firestore();
 const stranger=env.authenticatedContext('stranger').firestore();
 const driver=env.authenticatedContext('driver',{email_verified:true}).firestore();
 const expense={amount:20000,concept:'Prueba',createdAt:serverTimestamp()};
await assertSucceeds(setDoc(doc(driver,'driverExpenses/test'),expense));
await assertFails(getDoc(doc(passenger,'driverExpenses/test')));
await assertFails(setDoc(doc(passenger,'driverExpenses/test2'),expense));
const ref=doc(passenger,'rides/reserva-agenda');
 await assertSucceeds(setDoc(ref,ride));
 await assertFails(getDoc(doc(stranger,'rides/reserva-agenda')));
 const {requestKind,scheduledAt,scheduleSlots,delayMinutes,...legacyRide}=ride;
 await assertSucceeds(setDoc(doc(passenger,'rides/cliente-version-anterior'),legacyRide));

 await assertSucceeds(runTransaction(driver,async tx=>{
  const current=(await tx.get(doc(driver,'rides/reserva-agenda'))).data();
  for(const id of slotIds)assert.equal((await tx.get(doc(driver,'scheduleSlots',id))).exists(),false);
  tx.update(doc(driver,'rides/reserva-agenda'),{state:'Confirmado',scheduleSlots:slotIds});
  for(const id of slotIds)tx.set(doc(driver,'scheduleSlots',id),{ride:'reserva-agenda',scheduledAt:current.scheduledAt});
 }));
 await assertFails(runTransaction(driver,async tx=>{
  await tx.get(doc(driver,'rides/reserva-agenda'));
  tx.set(doc(driver,'service/taxi'),{mode:'Ocupado',trip:'reserva-agenda'});
  tx.update(doc(driver,'rides/reserva-agenda'),{state:'Aceptado'});
 }));
 await assertSucceeds(setDoc(doc(driver,'rides/reserva-agenda'),{delayMinutes:10},{merge:true}));
 await assertSucceeds(runTransaction(passenger,async tx=>{
  await tx.get(doc(passenger,'rides/reserva-agenda'));
  tx.update(doc(passenger,'rides/reserva-agenda'),{state:'Cancelado'});
  for(const id of slotIds)tx.delete(doc(passenger,'scheduleSlots',id));
 }));
 console.log('Reglas: privacidad, agenda atómica, demora, inicio anticipado y cancelación correctos.');
}finally{
 await env.cleanup();
}
