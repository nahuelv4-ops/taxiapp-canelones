'use strict';
// Producción: configurar un servidor OSRM/Valhalla autorizado. El servidor comunitario
// se usa solamente en localhost y canales de vista previa de Firebase.
(()=>{
 const configured=String(window.TAXI_ROUTING_URL||'').trim();
 const preview=location.hostname==='localhost'||location.hostname==='127.0.0.1'||location.hostname.includes('--');
 const base=configured||(preview?'https://router.project-osrm.org/route/v1/driving/':'');
 window.TaxiRouting={configured:Boolean(configured),preview:!configured&&preview,url(points,query='overview=full&geometries=geojson'){
  if(!base)throw Error('Falta configurar el proveedor de rutas comercial.');
  return (base.endsWith('/')?base:base+'/')+points.map(point=>point[1]+','+point[0]).join(';')+'?'+query;
 }};
})();
