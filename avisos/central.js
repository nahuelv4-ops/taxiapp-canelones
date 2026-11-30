// Ejecutar solo en la PC privada de la central con credenciales de aplicación.
import {initializeApp, applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
initializeApp({credential:applicationDefault()});
const db = getFirestore(), messaging = getMessaging();
const operator = (await db.doc('private/operator').get()).get('uid');
if (!operator) throw Error('Falta configurar private/operator.');
// Al reiniciar, recuperar cambios desde la última entrega por reserva.
async function deliver(ref) {
 const snapshot = await ref.get();
 if (!snapshot.exists) return;
 const ride = snapshot.data(), marker = db.doc('deliveries/'+ref.id);
 if ((await marker.get()).get('state') === ride.state) return;
 const booking = ride.state === 'Pendiente';
 const device = await db.doc('devices/'+(booking ? operator : ride.owner)).get();
 if (device.exists) {
  try {
   await messaging.send({token:device.get('token'),data:{kind:booking ? 'booking' : 'status'},webpush:{headers:{TTL:'900',Urgency:'high'}}});
  } catch (error) {
   if (!['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(error.code)) throw error;
  }
 }
 await marker.set({state:ride.state});
}
const queue = new Set();
let running = false;
async function flush() {
 if (running) return;
 running = true;
 try {
  for (const path of [...queue]) {
   queue.delete(path);
   try {await deliver(db.doc(path));}
   catch {queue.add(path);console.error('Aviso pendiente de reintento.');}
  }
 } finally {running = false;}
}
db.collection('rides').onSnapshot(snapshot => {
 for (const change of snapshot.docChanges()) {
  if (change.type !== 'removed') queue.add(change.doc.ref.path);
 }
 void flush();
}, () => {console.error('Se perdió la conexión con la central.');process.exit(1);});
setInterval(flush,30000);
