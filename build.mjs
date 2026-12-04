import {copyFile, mkdir, readdir} from 'node:fs/promises';

const fixed=[
 'index.html','pasajeros.html','conductor.html','sw.js','live.js','navigation.mjs',
 'schedule.mjs','shift.mjs','passenger-history.mjs','routing.js','trip.js','rides.css','taxi-canelones-theme.css'
];
const files=await readdir('.');
const assets=files.filter(name=>name.endsWith('.webmanifest')||/^icon.*\.(?:png|svg)$/.test(name));
await mkdir('public',{recursive:true});
await Promise.all([...fixed,...assets].map(name=>copyFile(name,'public/'+name)));
console.log(`Build preparado: ${fixed.length+assets.length} archivos en public/.`);
