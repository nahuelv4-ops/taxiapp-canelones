const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

function requiredText(value, label, maxLength = 1200) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new Error(`Falta ${label}.`);
  if (text.length > maxLength) throw new Error(`${label} es demasiado largo.`);
  return text;
}

export async function generateGemini({
  prompt,
  systemInstruction,
  responseJsonSchema,
  apiKey = process.env.GEMINI_API_KEY,
  model = DEFAULT_MODEL,
  temperature = 0.1,
  maxOutputTokens = 512,
  timeoutMs = 20000,
  fetchImpl = globalThis.fetch
}) {
  if (!apiKey) throw new Error('Falta configurar GEMINI_API_KEY.');
  if (!/^[a-z0-9._-]+$/i.test(model)) throw new Error('El modelo de Gemini no es válido.');
  if (typeof fetchImpl !== 'function') throw new Error('Este entorno no admite solicitudes HTTP.');

  const body = {
    contents: [{parts: [{text: requiredText(prompt, 'la consulta')}]}],
    generationConfig: {temperature, maxOutputTokens}
  };
  if (systemInstruction) {
    body.systemInstruction = {parts: [{text: requiredText(systemInstruction, 'la instrucción del sistema', 2000)}]};
  }
  if (responseJsonSchema) {
    body.generationConfig.responseMimeType = 'application/json';
    body.generationConfig.responseJsonSchema = responseJsonSchema;
  }

  const response = await fetchImpl(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'x-goog-api-key': apiKey},
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Gemini respondió con estado ${response.status}.`);
  const text = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('').trim();
  if (!text) throw new Error('Gemini no devolvió una respuesta utilizable.');
  return text;
}
