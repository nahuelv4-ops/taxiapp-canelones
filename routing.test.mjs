import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile('routing.js','utf8');
function load(hostname,configured=''){
 const window={TAXI_ROUTING_URL:configured};
 vm.runInNewContext(source,{window,location:{hostname}});
 return window.TaxiRouting;
}
assert.throws(()=>load('taxiapp-canelones.web.app').url([[-34,-56],[-34.1,-56.1]]),/proveedor/);
assert.match(load('taxiapp-canelones--prueba.web.app').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/router\.project-osrm\.org/);
assert.match(load('taxiapp-canelones.web.app','https://rutas.example/route/v1/driving').url([[-34,-56],[-34.1,-56.1]]),/^https:\/\/rutas\.example/);
console.log('Rutas: demo limitada a vista previa y producción protegida.');
