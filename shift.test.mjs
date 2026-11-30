import assert from 'node:assert/strict';
import {RECALC_MS,validFix,nightMap} from './navigation.mjs';
import {suggestedFare,cents,csv,whatsappLink,locationMessage,calcularTarifaCanelones,meterNight,shiftSummary} from './shift.mjs';
assert.equal(RECALC_MS,12000);
assert.equal(validFix({latitude:-34,longitude:-56,accuracy:50}),true);
assert.equal(validFix({latitude:-34,longitude:-56,accuracy:51}),false);
assert.equal(validFix({latitude:-34,longitude:-56,accuracy:NaN}),false);
for(const [h,m,expected] of [[19,29,false],[19,30,true],[6,29,true],[6,30,false]])assert.equal(nightMap(new Date(2026,10,30,h,m)),expected);
assert.equal(suggestedFare(.7,new Date(2026,10,30,12)),8111);
assert.equal(suggestedFare(.84,new Date(2026,10,30,12)),9278);
assert.equal(suggestedFare(.7,new Date(2026,10,30,23)),9733);
assert.equal(cents(-1),null);
assert.equal(cents(81.11),8111);
assert.equal(whatsappLink('+59899123456','Ya llegué'),'https://wa.me/59899123456?text=Ya%20llegu%C3%A9');
assert.equal(whatsappLink('bad','test'),null);
assert.equal(locationMessage({point:[-34,-56],at:0,accuracy:20},61000),null);
assert.match(locationMessage({point:[-34,-56],at:10000,accuracy:20},20000),/ubicación puntual/);
const row={closedAt:Date.now(),origin:'=1+1',destination:'Calle "A"; 2',meters:1250,base:10000,extras:{espera:1000,peaje:0,valijas:0,convenio:0},total:11000,collected:0,method:'Fiado / Convenio',convention:'COMECA',id:'test'};
const result=csv([row]);assert.ok(result.startsWith('\uFEFF'));assert.ok(result.includes('"\'=1+1"'));assert.ok(result.includes('"Calle ""A""; 2"'));assert.ok(result.includes('"1,250"'));assert.ok(result.includes('"110,00";"0,00";"110,00";"Fiado / Convenio"'));
assert.deepEqual(shiftSummary([row]),{trips:1,meters:1250,total:11000,collected:0,credit:11000,byMethod:{'Fiado / Convenio':0}});
console.log('Estabilidad, liquidación, CSV y WhatsApp: pruebas unitarias correctas.');

// Calibración experimental: importes en pesos, sin efecto sobre suggestedFare.
for(const [km,day,night] of [[0,81,97],[.7,81,97],[.701,93,112],[.785,93,112],[.786,104,127],[.8,104,127],[.9,116,142],[1,128,157],[2,268,337],[3,408,517],[5,676,862]]){assert.equal(calcularTarifaCanelones(km,false),day);assert.equal(calcularTarifaCanelones(km,true),night);}
assert.equal(calcularTarifaCanelones(-1,false),null);
for(const [timestamp,expected] of [['2026-11-30T19:29:00-03:00',false],['2026-11-30T19:30:00-03:00',true],['2026-12-01T06:29:00-03:00',true],['2026-12-01T06:30:00-03:00',false]])assert.equal(meterNight(new Date(timestamp)),expected);
assert.equal(suggestedFare(5,new Date(2026,10,30,12),false),44288);
console.log('Perfil experimental de 85 m y franjas de Uruguay: pruebas correctas.');
