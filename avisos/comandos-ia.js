import {pathToFileURL} from 'node:url';
import {generateGemini} from './gemini.js';

export const ACCIONES = ['registrar_viaje','registrar_gasto','nueva_reserva','resumen_turno','proximo_pasajero','desconocido'];
const schema = {
  type: 'object',
  properties: {
    accion: {type: 'string', enum: ACCIONES},
    monto: {type: ['number','null'], description: 'Importe en pesos uruguayos o null.'},
    concepto: {type: ['string','null'], description: 'Concepto breve sin datos personales o null.'}
  },
  required: ['accion','monto','concepto'],
  additionalProperties: false
};

export function validarComando(value) {
  const accion = ACCIONES.includes(value?.accion) ? value.accion : 'desconocido';
  const monto = Number.isFinite(value?.monto) && value.monto > 0 && value.monto <= 1000000 ? Math.round(value.monto * 100) / 100 : null;
  const concepto = typeof value?.concepto === 'string' ? value.concepto.trim().slice(0, 120) || null : null;
  return {accion, monto, concepto, requiereConfirmacion: accion !== 'resumen_turno' && accion !== 'proximo_pasajero'};
}

export async function interpretar(texto, options = {}) {
  const orden = typeof texto === 'string' ? texto.trim() : '';
  if (!orden) throw new Error('Falta la consulta.');
  if (orden.length > 500) throw new Error('La consulta es demasiado larga.');
  const output = await generateGemini({
    prompt: `Interpretá esta orden de un taxista uruguayo. No incluyas nombres, teléfonos ni direcciones. No ejecutes ninguna acción. Orden: ${orden}`,
    systemInstruction: 'Clasificá únicamente la intención. Si falta información o la orden no coincide con una acción permitida, usá desconocido. Nunca inventes importes ni conceptos.',
    responseJsonSchema: schema,
    temperature: 0,
    maxOutputTokens: 256,
    ...options
  });
  let parsed;
  try {parsed = JSON.parse(output);} catch {throw new Error('Gemini devolvió JSON inválido.');}
  return validarComando(parsed);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const orden = process.argv.slice(2).join(' ').trim();
  interpretar(orden).then(value => console.log(JSON.stringify(value, null, 2))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
