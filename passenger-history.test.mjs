import assert from 'node:assert/strict';
import {hidePersonalTrip,removeSavedTrip,savePersonalTrip} from './passenger-history.mjs';

const first={id:'ride-1',date:100,origin:'Canelones',destination:'Santa Lucía',amount:'$U 500',state:'Finalizado'};
assert.deepEqual(savePersonalTrip([],first),[first]);
assert.deepEqual(savePersonalTrip([first],{...first,amount:'$U 520'}),[{...first,amount:'$U 520'}]);
assert.deepEqual(removeSavedTrip([first],'ride-1'),[]);
assert.deepEqual(hidePersonalTrip(['ride-2'],[first],'ride-1'),{hidden:['ride-2','ride-1'],saved:[]});
assert.deepEqual(hidePersonalTrip(['ride-1'],[first],'ride-1').hidden,['ride-1']);
assert.equal(savePersonalTrip([], {...first,id:''}).length,0);
console.log('Historial personal: guardado, reemplazo y borrado local verificados.');
