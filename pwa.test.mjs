import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const [html,passengers,live,sw,hosting]=await Promise.all([
 readFile('conductor.html','utf8'),readFile('pasajeros.html','utf8'),readFile('live.js','utf8'),readFile('sw.js','utf8'),readFile('firebase.json','utf8')
]);
assert.match(html,/id="voiceAssistant"[^>]*>🎤 Asistente de voz</);
assert.match(html,/class="voice-assistant"/);
assert.ok(html.indexOf('id="voiceAssistant"')<html.indexOf('id="login"'),'El micrófono debe existir antes del formulario y fuera del panel autenticado.');
assert.match(live,/el\('voiceAssistant'\)\.onclick=runVoiceAssistant/);
assert.match(live,/updateViaCache:'none'/);
assert.doesNotMatch(passengers,/serviceWorker\.register/);
assert.match(sw,/taxiapp-shell-v20/);
assert.match(sw,/self\.skipWaiting\(\)/);
assert.match(sw,/clients\.claim\(\)/);
assert.match(sw,/cache:'no-store'/);
assert.match(hosting,/microphone=\(self\)/);
assert.match(hosting,/no-cache, no-store, must-revalidate/);
assert.match(hosting,/"source": "\/"/);
assert.match(passengers,/id="saveHome"/);
assert.match(passengers,/id="workDest"/);
assert.match(passengers,/taxiapp_favorites_v1/);
assert.match(live,/APP_VERSION='20'/);
assert.match(live,/Buscar actualización/);
assert.match(live,/searchParams\.set\('appv',APP_VERSION\)/);
assert.match(passengers,/taxi-map-marker/);
assert.match(passengers,/marker-origin/);
assert.match(passengers,/marker-dest/);
assert.match(live,/Seguí la reserva activa arriba/);
assert.match(live,/orderSection\.parentElement\.insertBefore\(ridesSection,orderSection\)/);
console.log('PWA: asistente visible, micrófono propio y actualización automática verificados.');
