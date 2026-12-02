# TaxiApp Canelones

El pasajero revisa el recorrido, el importe estimado en $U y confirma el pedido. La central recibe reservas en conductor.html. El conductor inicia sesión, se declara libre y acepta o rechaza la solicitud. Durante un viaje aceptado puede compartir el GPS y calcular el tiempo de llegada por calles. El pasajero ve los cambios en su historial y puede abrir el mapa. WhatsApp sigue disponible desde la revisión del pedido.

## Preparar el entorno de prueba

Usar un proyecto Firebase Spark con Authentication anónima para pasajeros y correo/contraseña para el conductor. Crear la base Cloud Firestore predeterminada en modo producción. En la consola, crear el usuario del conductor y un documento privado en private/operator con el campo uid igual a su identificador en Authentication. La central trabaja con un solo taxi.

Ejecutar sh build.sh para preparar los archivos públicos. Desplegar las reglas con firebase deploy --only firestore:rules --project ID y crear una vista previa con firebase hosting:channel:deploy prueba --expires 7d --project ID. Agregar el dominio de prueba a los dominios autorizados de Authentication si corresponde. La aplicación lee la configuración web de Firebase Hosting en /__/firebase/init.json. Revisar que este recurso devuelva el proyecto correcto. En otros alojamientos se conserva el flujo de WhatsApp.

Ejecutar `npm ci && npm test` antes de desplegar. Las reservas programadas confirmadas ocupan cuatro bloques de 15 minutos en `scheduleSlots`; la operación y su cancelación son atómicas y están protegidas por reglas.

## Mapas y rutas

El mapa usa teselas interactivas de OpenStreetMap con atribución. `routing.js` permite el servidor comunitario de OSRM únicamente en localhost y canales de vista previa de Firebase. Antes de publicar el sitio definitivo, definir `window.TAXI_ROUTING_URL` con un endpoint OSRM/Valhalla autorizado para uso comercial. Si no se configura, la app no envía coordenadas a un servidor de demostración: conserva el mapa, el ingreso manual de km y el respaldo por WhatsApp, pero las rutas por calles y la navegación quedan sin servicio.

## Avisos

Los cambios se muestran en tiempo real con la app abierta. Para avisos push en Android, crear una clave Web Push en Firebase Cloud Messaging y guardar su clave pública como vapidKey en settings/push. Cada usuario toca Activar avisos en el dispositivo que desea registrar. Se conserva un dispositivo receptor por cuenta. El historial anónimo del pasajero corresponde al navegador donde creó la reserva.

### IA privada y opcional

Los ayudantes de Gemini viven únicamente en `avisos`, fuera de los archivos publicados por Firebase Hosting. Configurar `GEMINI_API_KEY` como variable de entorno en la PC privada y ejecutar `npm run asistente -- "consulta"` o `npm run comando -- "orden"` dentro de esa carpeta. Puede elegirse otro modelo con `GEMINI_MODEL`.

El intérprete solo devuelve una propuesta validada; nunca escribe en Firestore ni ejecuta viajes, gastos, reservas o cobros. Las órdenes que cambian datos indican `requiereConfirmacion: true`. No enviar nombres, teléfonos, direcciones ni otros datos de pasajeros a Gemini.

## Historial personal y QR

El historial cerrado del pasajero aparece una sola vez al final de `pasajeros.html`. Guardar u ocultar un viaje modifica únicamente el almacenamiento local de esa cuenta y dispositivo; no borra documentos de Firestore ni registros del conductor o de cobros.

El QR definitivo está en `materiales/TaxiApp_Canelones_QR.png` y `materiales/TaxiApp_Canelones_QR.svg`. Ambos apuntan a `https://taxiapp-canelones.web.app/pasajeros.html`; puede regenerarse con `python tools/generate_qr.py` después de instalar `qrcode` y `Pillow`.

La carpeta avisos contiene el emisor privado de FCM. Debe ejecutarse una sola instancia en una PC de confianza con Node 20 o posterior, conexión a Internet y acceso mediante Application Default Credentials al proyecto de prueba (Firestore y envío FCM). Dentro de avisos, ejecutar npm ci y npm start. Mantener las credenciales fuera del repositorio y de la carpeta public. Si la PC está apagada, la app sigue sincronizando reservas abiertas y el emisor revisa el estado más reciente al reiniciar. Los avisos de pantalla bloqueada omiten nombres, direcciones y coordenadas.

## Prueba previa a la publicación

Instalar la vista previa del pasajero en un Android y conductor.html en el otro desde el menú de Chrome. Usar datos ficticios. Comprobar una reserva con dos puntos, el importe, la llegada de un aviso con la pantalla bloqueada, el rechazo y una segunda solicitud aceptada. Compartir GPS desde el conductor, verificar la ubicación y el ETA desde el pasajero, finalizar y confirmar el retorno a libre. Probar pérdida de conexión y respaldo por WhatsApp. Confirmar ambas instalaciones y la privacidad desde una tercera sesión antes de publicar la versión definitiva.

## Mercado Pago Uruguay

El proceso privado de cobros se ejecuta con Node 20 o posterior en la PC del comercio. Desde avisos, instalar con npm ci y ejecutar npm run pagos con credenciales de aplicación Firebase, MP_ACCESS_TOKEN y MP_COLLECTOR_ID del comercio. Guardar las credenciales exclusivamente en el entorno privado. La opción de reserva se habilita cuando el proceso comprueba la cuenta MLU y comunica disponibilidad.

El importe es la estimación que acepta el pasajero al reservar. La página de Mercado Pago procesa el pago en pesos uruguayos. La central confirma la acreditación consultando el pago aprobado, su referencia, el receptor, el importe y la moneda. Los pagos de viajes cancelados o con cambios de importe requieren revisión del conductor; los reintegros se gestionan en Mercado Pago.
