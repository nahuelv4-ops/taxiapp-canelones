import {pathToFileURL} from 'node:url';
import {generateGemini} from './gemini.js';

const SYSTEM = 'Sos el asistente privado de TaxiApp Canelones. Respondé en español de Uruguay y de forma breve. Usá pesos uruguayos. No inventes viajes, gastos, reservas, importes ni estados. Pedí confirmación cuando falte un dato. No solicites nombres, teléfonos ni direcciones de pasajeros.';

export function consultarGemini(texto, options = {}) {
  return generateGemini({
    prompt: texto,
    systemInstruction: SYSTEM,
    temperature: 0.2,
    maxOutputTokens: 512,
    ...options
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const consulta = process.argv.slice(2).join(' ').trim() || 'Presentate brevemente como asistente de TaxiApp Canelones.';
  consultarGemini(consulta).then(console.log).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
