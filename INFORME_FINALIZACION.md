# Informe de finalización técnica

Fecha inicial: 30/11/2026. Última actualización: 02/12/2026. Rama: `desarrollo/firebase-spark`.

## Operativo y verificado automáticamente

- Reserva inmediata, próximo turno y reserva programada con campos estructurados.
- Agenda futura independiente del viaje activo: confirmación atómica, cuatro tramos de 15 minutos, bloqueo de superposición y habilitación de inicio desde 15 minutos antes.
- Cancelación por pasajero o conductor, demoras en intervalos de 5 minutos y avisos genéricos sin datos sensibles.
- Sesión persistente del conductor, disponibilidad, cola, orden por hora/cercanía, WhatsApp, llamada y recomendación del próximo pasajero.
- GPS integrado de dos etapas, geocerca, confirmación manual, voz, aviso de giro, recálculo, precisión, cooldown, Wake Lock, tema nocturno y recuperación del viaje.
- Cierre atómico, control de cobro duplicado, resumen de turno y CSV para LibreOffice. El fiado no cobrado queda identificado como descuento exclusivo de la entrega a la empresa.
- Reglas de privacidad, una sola carrera activa, agenda y cierres probadas con el emulador de Firestore.
- Caché PWA renovada (`taxiapp-shell-v20`), reserva activa prioritaria en pasajeros, rumbo inicial reforzado, versión/canal visibles, actualización manual, geocodificación automática, marcadores `R` azul/`D` verde y avisos según capacidades del sistema.
- FOSSGIS está habilitado en producción bajo su política de uso liviano, con atribución, enlace de corrección y límite local de una solicitud cada 1,1 segundos. `TAXI_ROUTING_URL` permite reemplazarlo por un proveedor propio.

## Verificado físicamente en dos celulares

- Confirmado por el usuario el 02/12/2026: aceptación del viaje, sincronización de estados entre pasajero y central, reserva activa prioritaria, GPS del conductor, sentido correcto de la primera calle, `En camino`, `Estoy en la puerta`, `Pasajero a bordo` y `Finalizar y cobrar`.
- No se realizó ni simuló una acreditación de pago.

Comandos superados: `npm test`, comprobación de sintaxis de todos los módulos y `sh build.sh`.

## Pendiente antes de publicar definitivamente

1. Probar avisos push con pantalla bloqueada y confirmar VAPID/emisor privado; con la PC apagada no se emiten avisos, aunque Firestore conserva los estados.
2. Probar reinstalación PWA limpia, pérdida de red, recuperación de sesión y actualización desde una versión antigua.
3. Vincular Mercado Pago Uruguay únicamente en sandbox y con credenciales privadas. No hay cobros reales habilitados.
4. Confirmar habilitación y tarifa comercial de POS, Handy Tap y OCA Blue. Permanecen desactivables desde la central.
5. Validar más tickets reales, normativa y franja nocturna antes de usar la calibración privada para cotizar o cobrar.
6. Evaluar a largo plazo un servidor OSRM/Valhalla propio si el volumen supera el uso liviano admitido por FOSSGIS.

## Costos y límites conocidos

- Firebase Spark: costo inicial y mensual fijo `$U 0`, sin tarjeta ni Blaze. Firestore incluye 1 GiB, 50.000 lecturas/día, 20.000 escrituras/día, 20.000 borrados/día y 10 GiB/mes de salida. Hosting incluye 10 GB almacenados y 10 GB/mes de transferencia. Al alcanzar límites, el servicio puede detenerse; esta app no activa sobrecostos automáticamente.
- Firebase Cloud Messaging: sin costo, pero el emisor privado depende de la PC y su conexión.
- OpenStreetMap estándar: sin tarifa, con atribución y uso interactivo moderado; es un servicio de mejor esfuerzo, sin SLA, y puede bloquear usos intensivos. No se permite precargar mapas para uso sin conexión.
- Mercado Pago Uruguay: la página oficial consultada informa 5,99 % + IVA para disponibilidad inmediata o 4,99 % + IVA a 21 días, sin costo fijo y solo al acreditarse el cobro. Debe confirmarse nuevamente dentro de la cuenta antes de habilitarlo.
- Comisiones de POS, Handy Tap y transferencias OCA Blue: **POR CONFIRMAR** con cada contrato. No se presuponen gratuitas.

Fuentes oficiales: Firebase Firestore (`https://firebase.google.com/docs/firestore/quotas`), Firebase Hosting (`https://firebase.google.com/docs/hosting/usage-quotas-pricing`), Firebase Spark (`https://firebase.google.com/docs/projects/billing/firebase-pricing-plans`), Mercado Pago Uruguay (`https://www.mercadopago.com.uy/herramientas-para-vender/link-de-pago`) y política de mapas OSM (`https://operations.osmfoundation.org/policies/tiles/`).

## Enlaces

- Vista previa actual (paso 48, vence 09/12/2026): `https://taxiapp-canelones--prueba-gps-48-6c9gm51t.web.app/`.
- Canal live publicado el 02/12/2026 y verificado en `https://taxiapp-canelones.web.app/`; la portada, los HTML y el service worker fuerzan revalidación para evitar versiones obsoletas.
- Vista previa anterior conocida: `https://taxiapp-canelones--prueba-lbmwxv0q.web.app/` (no contiene estos cambios hasta realizar el nuevo despliegue).
- Pasajeros después del despliegue: URL del canal, ruta `/` o `/pasajeros.html`.
- Conductor después del despliegue: URL del canal, ruta `/conductor.html`.
