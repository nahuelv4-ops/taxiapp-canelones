# TaxiApp Canelones

El pasajero revisa el recorrido, el importe estimado en $U y confirma el pedido. La central recibe reservas en conductor.html. El conductor inicia sesión, se declara libre y acepta o rechaza la solicitud. Durante un viaje aceptado puede compartir el GPS y calcular el tiempo de llegada por calles. El pasajero ve los cambios en su historial y puede abrir el mapa. WhatsApp sigue disponible desde la revisión del pedido.

## Preparar el entorno de prueba

Usar un proyecto Firebase Spark con Authentication anónima para pasajeros y correo/contraseña para el conductor. Crear la base Cloud Firestore predeterminada en modo producción. En la consola, crear el usuario del conductor y un documento privado en private/operator con el campo uid igual a su identificador en Authentication. La central trabaja con un solo taxi.

Ejecutar sh build.sh para preparar los archivos públicos. Desplegar las reglas con firebase deploy --only firestore:rules --project ID y crear una vista previa con firebase hosting:channel:deploy prueba --expires 7d --project ID. Agregar el dominio de prueba a los dominios autorizados de Authentication si corresponde. La aplicación lee la configuración web de Firebase Hosting en /__/firebase/init.json. Revisar que este recurso devuelva el proyecto correcto. En otros alojamientos se conserva el flujo de WhatsApp.

## Avisos

Los cambios se muestran en tiempo real con la app abierta. Para avisos push en Android, crear una clave Web Push en Firebase Cloud Messaging y guardar su clave pública como vapidKey en settings/push. Cada usuario toca Activar avisos en el dispositivo que desea registrar. Se conserva un dispositivo receptor por cuenta. El historial anónimo del pasajero corresponde al navegador donde creó la reserva.

La carpeta avisos contiene el emisor privado de FCM. Debe ejecutarse una sola instancia en una PC de confianza con Node 20 o posterior, conexión a Internet y acceso mediante Application Default Credentials al proyecto de prueba (Firestore y envío FCM). Dentro de avisos, ejecutar npm ci y npm start. Mantener las credenciales fuera del repositorio y de la carpeta public. Si la PC está apagada, la app sigue sincronizando reservas abiertas y el emisor revisa el estado más reciente al reiniciar. Los avisos de pantalla bloqueada omiten nombres, direcciones y coordenadas.

## Prueba previa a la publicación

Instalar la vista previa del pasajero en un Android y conductor.html en el otro desde el menú de Chrome. Usar datos ficticios. Comprobar una reserva con dos puntos, el importe, la llegada de un aviso con la pantalla bloqueada, el rechazo y una segunda solicitud aceptada. Compartir GPS desde el conductor, verificar la ubicación y el ETA desde el pasajero, finalizar y confirmar el retorno a libre. Probar pérdida de conexión y respaldo por WhatsApp. Confirmar ambas instalaciones y la privacidad desde una tercera sesión antes de publicar la versión definitiva.
