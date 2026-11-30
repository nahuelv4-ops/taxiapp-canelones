import assert from 'node:assert/strict';
import {bookingKind,bookingTime,canStartScheduled,overlapsConfirmed,scheduleSlots} from './schedule.mjs';

assert.equal(bookingKind('Ahora'),'now');
assert.equal(bookingKind('Próximo turno'),'next');
assert.equal(bookingKind('Reservar'),'scheduled');
const when=Date.parse('2026-12-01T18:00:00-03:00');
const slots=scheduleSlots(when);
assert.equal(slots.length,4);
assert.equal(new Set(slots).size,4);
assert.equal(bookingTime({scheduledAt:{toMillis:()=>when}}),when);
assert.equal(bookingTime({summary:'Reserva para 2026-12-01 18:00 (Uruguay)\nPasajero: Prueba'}),when);
assert.equal(canStartScheduled({scheduledAt:when},when-15*60*1000),true);
assert.equal(canStartScheduled({scheduledAt:when},when-16*60*1000),false);
const docs=[{id:'a',data:()=>({state:'Confirmado',scheduleSlots:slots})}];
assert.equal(overlapsConfirmed(docs,[slots[1]],''),true);
assert.equal(overlapsConfirmed(docs,[slots[1]],'a'),false);
console.log('Agenda: bloques, compatibilidad y horario de inicio correctos.');
