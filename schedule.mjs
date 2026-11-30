// Agenda del conductor. Un bloque confirmado reserva una hora en cuatro tramos de 15 minutos.
export const SLOT_MS=15*60*1000;
export const SLOT_COUNT=4;

export function bookingKind(value){
 return value==='Reservar'?'scheduled':value==='Próximo turno'?'next':'now';
}

export function scheduleSlots(when){
 const millis=when instanceof Date?when.getTime():Number(when);
 if(!Number.isFinite(millis))return [];
 const first=Math.floor((millis-SLOT_MS)/SLOT_MS);
 return Array.from({length:SLOT_COUNT},(_,index)=>String(first+index));
}

export function bookingTime(ride){
 const value=ride?.scheduledAt;
 if(value?.toMillis)return value.toMillis();
 if(Number.isFinite(value))return value;
 const match=ride?.summary?.match(/^Reserva para (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) \(Uruguay\)/);
 return match?Date.parse(match[1]+'T'+match[2]+'-03:00'):null;
}

export function canStartScheduled(ride,now=Date.now()){
 const when=bookingTime(ride);
 return Number.isFinite(when)&&when<=now+15*60*1000;
}

export function overlapsConfirmed(docs,slots,exceptId=''){
 const wanted=new Set(slots);
 return docs.some(doc=>doc.id!==exceptId&&doc.data().state==='Confirmado'&&(doc.data().scheduleSlots||[]).some(slot=>wanted.has(slot)));
}
