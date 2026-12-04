import assert from 'node:assert/strict';
import {consultarGemini} from './asistente-ia.js';
import {interpretar, validarComando} from './comandos-ia.js';

const response = text => async (url, request) => {
  assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
  assert.equal(request.headers['x-goog-api-key'], 'prueba');
  return {ok: true, status: 200, json: async () => ({candidates: [{content: {parts: [{text}]}}]})};
};

assert.equal(await consultarGemini('¿Qué podés hacer?', {apiKey: 'prueba', fetchImpl: response('Puedo ayudarte.')}), 'Puedo ayudarte.');
assert.deepEqual(
  await interpretar('Gasté 250 pesos en combustible', {apiKey: 'prueba', fetchImpl: response('{"accion":"registrar_gasto","monto":250,"concepto":"combustible"}')}),
  {accion: 'registrar_gasto', monto: 250, concepto: 'combustible', requiereConfirmacion: true}
);
assert.deepEqual(validarComando({accion: 'borrar_viaje', monto: -1, concepto: ''}), {accion: 'desconocido', monto: null, concepto: null, requiereConfirmacion: true});
await assert.rejects(() => consultarGemini('hola', {apiKey: ''}), /GEMINI_API_KEY/);
await assert.rejects(() => interpretar('', {apiKey: 'prueba', fetchImpl: response('{}')}), /consulta/);
console.log('IA privada: cliente, esquema y validación verificados.');
