import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile('routing.js','utf8');
function load(hostname,configured=''){
 const window={TAXI_ROUTING_URL:configured};
 vm.runInNewContext(source,{window,location:{hostname},Promise,setTimeout,clearTimeout,DOMException,fetch:()=>{throw Error('sin red en prueba')}});
 return window.TaxiRouting;
}
assert.equal(load('taxiapp-canelones.web.app').configured,true);
assert.match(load('taxiapp-canelones.web.app').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/routing\.openstreetmap\.de\/routed-car/);
assert.match(load('localhost').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/routing\.openstreetmap\.de\/routed-car/);
assert.match(load('taxiapp-canelones--prueba.web.app').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/routing\.openstreetmap\.de\/routed-car/);
assert.match(load('taxiapp-canelones.web.app','https://rutas.example/route/v1/driving').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/rutas\.example/);
assert.throws(()=>load('localhost').url([[-34,-56],[NaN,-56.1]]),/inválidas/);
console.log('Rutas: FOSSGIS comercial liviano, límite en cola y proveedor reemplazable.');
