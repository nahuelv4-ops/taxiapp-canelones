# TaxiApp Canelones — prepublicación
## Cambios preparados
Colores, sesión local, registro push automático con permiso existente, instalación/compartir, cobro tras aceptación, próximo turno, orden de pendientes por horario o cercanía (línea recta desde destino actual o ubicación), mapa compacto/ampliado con marcador actualizado.
## Pendiente de implementación
- Agenda con estado de reserva futura confirmada independiente del viaje activo; respetar compromisos, impedir solapamientos con transacciones y reglas Firestore. Solicitud de próximo turno aún es pendiente, no turno garantizado. No prometer ETA sin datos. Añadir estimación, aviso de disponibilidad, cancelación, retrasos, recordatorios. Mantener una sola carrera activa. No cobrar antes de confirmar.
- Navegación hacia recogida/destino según fase, ruta actualizada y voz si viable; no confundir el mapa actual con navegación giro a giro. Minimizar sin cerrar ni detener GPS; comprobar ambos roles, no prometer GPS en segundo plano en PWA.
- Avisos: verificar settings/push.vapidKey, devices/{uid}, reglas y emisor privado avisos/central.js, permisos y recepción con pantalla bloqueada. Comprobar arranque automático y conectividad del emisor; deduplicar avisos y avisar de fallo. No exponer tokens. Verificar alta/baja del dispositivo al entrar/salir.
- Mercado Pago: vincular cuenta uruguaya con intervención segura del titular, credenciales fuera del repo. Usar pruebas sin cobros reales. Comprobar heartbeat, acreditación, importe, moneda, receptor, cancelaciones y devolución; no habilitar falso positivo.
- Resumen diario, favoritos, control de ingresos y planilla, sonido y vibración, avisos de demora; priorizar funciones esenciales.
## Pruebas antes del despliegue definitivo
1. Revisar diff de rama, validar JS y reglas (emulador), build.sh. No sobrescribir main ni sitio definitivo. Crear/renovar canal de vista previa con autorización disponible; no contratar servicios pagos.
2. Dos celulares: iniciar sesión, cerrar y volver a abrir, activar avisos una vez, comprobar notificaciones en segundo plano y tras bloqueo, abrir desde aviso, mantener reserva al cambiar a aplicación de pago.
3. Simular viaje activo y tres pedidos (ahora, próximo turno, programado), ordenar, confirmar sin solapamiento, completar y elegir siguiente. Probar concurrencia y datos privados.
4. Minimizar/maximizar mapa, conservar GPS y ruta, comprobar actualización del marcador y retorno a central. Probar pérdida de conexión, fallback WhatsApp y actualización de caché.
5. Probar instalación desde enlace, compartir, tarjetas POS chip vs Handy NFC, transferencias OCA Blue y Mercado Pago en pruebas. Confirmar recepción de estados y colores.
6. Registrar resultados observados y bloqueos. Publicar definitivo únicamente después de pruebas satisfactorias y sin exponer secretos ni datos de pasajeros.

## Actualización GPS (30/11/2026)
Implementación en navigation.mjs, integrada en live.js, rides.css, build.sh y sw.js. Ejecutadas en Windows: node --check de live.js (copia .mjs), navigation.mjs y sw.js; node navigation.test.mjs, exit 0. Falta prueba de navegador y dispositivos, no desplegado.
- En una reserva ficticia con dos puntos válidos, aceptar, conceder GPS, verificar dos líneas azul/verde y métricas por etapa y total.
- Simular posición con precisión <=25 m dentro y fuera del radio de 35 m. Entrar cambia la ruta visual al destino, pero no confirma subida; pulsar Pasajero a bordo para actualizar el estado mediante las transiciones permitidas por Firestore.
- Activar voz con el botón, simular progreso por una maniobra y dos posiciones precisas desviadas >50 m tras el intervalo de 30 s; verificar recálculo, sin duplicados. Comprobar errores de red y reintentos, parada y cierre de sesión.
- Minimizar y maximizar sin desmontar el mapa, comprobar actualizaciones de ubicación y voz mientras se usa la central. No garantizar ejecución con PWA cerrada o suspendida.
- Finalizar un viaje con solicitudes pendientes futuras ficticias dentro y fuera de los 40 minutos; verificar prioridad y distancia Haversine, botón de aceptación, confirmación de horario futuro y una sola carrera activa. Son horarios solicitados, no compromisos confirmados; agenda independiente aún pendiente.
- Probar viaje de punta a punta con ambos celulares, notificaciones y cobros de prueba. No usar el servidor OSRM de demostración para actividad comercial: configurar proveedor autorizado (TAXI_ROUTING_URL) y revisar privacidad de coordenadas, mapas y cuotas antes de publicar. No contratar servicios sin autorización.

## Estabilidad, seguridad y cierre de turno (30/11/2026)
Añadidos shift.mjs y shift.test.mjs, Wake Lock, voz inicial, cooldown 12 s, filtro precisión >50 m, restauración de viaje por UID y validación de viaje activo con Firestore, tema nocturno 19:30–06:30. La geocerca cambia ruta, no certifica que haya subido una persona. Pruebas Node de sintaxis y ambas suites superadas en PC; falta emulador y navegador. No desplegado.
1. En Android aceptar una reserva ficticia con coordenadas y teléfono; verificar saludo, dos rutas, activar/silenciar voz, mantener pantalla encendida, recuperar Wake Lock al volver al primer plano. Confirmar liberación al detener GPS, cerrar viaje y salir. Navegador puede denegar o suspender Wake Lock.
2. Simular precisión 51 m (sin mover marcador ni publicar), desvío >50 m con dos lecturas fiables y cooldown de 12 s; comprobar maniobras y modo compacto. Recargar en etapa 1 y 2 con conexión: restaurar solo el viaje autorizado activo; comprobar que no resucite viaje finalizado/cancelado. Tema a las 19:29, 19:30, 06:29, 06:30.
3. WhatsApp: verificar teléfono opcional de usuario registrado y obligatorio invitado; tocar mensajes en camino y en puerta; sin ETA usar mensaje sin cifra inventada. Guardar contacto de confianza, probar alerta con ubicación reciente y sin GPS. Es ubicación puntual, no seguimiento en vivo; envío manual; no sustituye servicios de emergencia.
4. Iniciar turno; finalizar viaje con km de traslado del pasajero (editar si necesario), importe real de taxímetro, extras autorizados y método de pago. La sugerencia usa resolución 111/026 (81,11 por 700 m; 11,67 por ficha de 140 m; recargo 20% nocturno 22–06/domingos; feriado manual). No modificar reserva ni Mercado Pago; registrar cobrado por separado. Fiado/convenio comienza en cero; extras no alteran cálculo del jornal. Probar pago previamente acreditado y evitar duplicación. Probar fallo de red al cerrar: estado y driverClosures deben ser atómicos. Validar reglas en emulador (solo conductor puede leer/crear cierre, no editar ni borrar; pasajero no puede leer). Desplegar reglas con vista previa compatible y preservar datos.
5. Probar recomendación tras cierre y exportar CSV con UTF-8 BOM, punto y coma y decimal coma. Abrir en Calc, revisar fecha/hora, importes, fiados, extras, nombres y caracteres especiales; cerrar turno solo sin viaje activo y verificar fuera de servicio. Turno se inicia explícitamente y su fecha se conserva localmente. Exportación no modifica planilla de jornal automáticamente.
6. Verificar todos los puntos anteriores, probar avisos push y pagos de prueba. No usar rutas de demostración en producción sin autorización del proveedor, ni efectuar cobros reales. No publicar definitivo sin pruebas satisfactorias.

## Comparador privado del taxímetro (30/11/2026)
El conductor propone 700 m incluidos, ficha de 85 m, bandera $81/$97 y ficha $12/$15, franja nocturna 19:30–06:30. Implementado en shift.mjs como calcularTarifaCanelones(km, esNocturno) en pesos y meterNight(date) en America/Montevideo, selector Automática/Día/Noche en cierre del conductor. Solo referencia privada: no modificar tripFare, cotizaciones públicas, checkout ni importe prellenado oficial. El perfil difiere de la resolución 111/026 (700 m, 140 m/ficha, $81,11/$11,67 y nocturno 22–06). Validar con taxímetro habilitado, ticket y autoridad competente antes de habilitar cualquier cambio comercial. Ejemplos: 700 m $81/$97; 785 m $93/$112; 786 m $105/$127; 5 km $693/$862. Verificar inicio y fin de franja, modo manual, comparación con tickets sin espera, que no se alteren reservas o cobros, y que el CSV refleje solamente el cierre registrado. Caché v8. Pruebas de sintaxis de live.js, navigation.mjs, shift.mjs, trip.js y sw.js y ambas suites de Node superadas desde PC, exit 0, en commit 22e9cb1dd1931bcfa41c542f0c39ef8e1c4438c6. Pendientes pruebas funcionales y publicación.

### Ajuste con dos lecturas diurnas reales
Observaciones aportadas por el conductor: 800 m = $104, 900 m = $116. El comparador privado diurno usa ahora bandera 8111 centésimos y ficha 1167 centésimos, redondeo final al peso. Conserva 700 m y 85 m por ficha como hipótesis, no confirmada con viajes largos; conserva perfil nocturno experimental previo sin validar. No modifica la cotización pública ni los cobros. Pruebas shift.test.mjs y navigation.test.mjs y sintaxis shift.mjs/sw.js superadas en PC, commit 4332b06e575e9134518531fc1885f6b4d80582b4, caché v9. Validar distancia y reloj autorizado antes de cambiar tarifas comerciales.

## Agenda, cancelación y proveedor de rutas (30/11/2026)

- La reserva programada usa `requestKind`, `scheduledAt` y cuatro bloques de 15 minutos. Confirmarla no ocupa el taxi; la transacción falla si existe superposición. El inicio se permite desde 15 minutos antes. Pasajero y conductor pueden cancelar y liberan los bloques de forma atómica.
- Añadidos avisos de demora, vibración en push, resumen de turno y columna CSV de fiado/convenio no cobrado, identificada como descuento exclusivo de la entrega a la empresa.
- Reglas probadas con emulador: privacidad, agenda, demora, rechazo de inicio anticipado y cancelación. Suites `navigation`, `schedule`, `shift` y `firestore` correctas con `npm test`.
- Las reglas conservan compatibilidad de creación con la versión pública anterior durante la prueba, para que el despliegue de reglas no interrumpa solicitudes existentes.
- OSRM comunitario se limita a localhost y canales `--` de vista previa. Producción exige `TAXI_ROUTING_URL`; no publicar definitivamente sin proveedor autorizado o servidor propio accesible por HTTPS.
- Pendiente por bloqueo externo: Firebase CLI requiere iniciar sesión del titular. Después: canal de prueba, prueba real en dos celulares, VAPID/emisor privado y proveedor de rutas. No se activó Blaze ni se realizó ningún cobro.

## Reanudación desde paso 48 (02/12/2026)

- FOSSGIS quedó habilitado en live bajo su política de uso liviano, con atribución, enlace de corrección y cola máxima de una solicitud cada 1,1 segundos. Sigue siendo reemplazable mediante `TAXI_ROUTING_URL`.
- Las rutas iniciadas con el taxi en movimiento incluyen rumbo GPS o rumbo derivado de dos posiciones, tolerancia de 45° y `continue_straight`. El conductor debe respetar la señalización y reportar datos cartográficos incorrectos.
- Botón GPS verificado en dos celulares para `En camino`, `Estoy en la puerta`, `Pasajero a bordo` y `Finalizar y cobrar`.
- Añadidos favoritos Casa y Trabajo, guardados sólo en el dispositivo y aplicables como recogida o destino.
- El repositorio no contiene todavía un QR verificable; generarlo únicamente con la URL definitiva aprobada.
- Caché de aplicación actualizada a `taxiapp-shell-v20`.
- Prueba funcional de navegador local superada sin Firestore: el botón permaneció visible y operativo minimizado y ampliado durante `Aceptado` → `En camino` → `En puerta` → `En curso`; la acción final abrió el cierre simulado sin registrar cobro.
- Búsqueda automática observada con sugerencias Photon después de escribir; favoritos Casa/Trabajo guardados y reutilizados localmente en recogida y destino.
- Canal temporal y canal live desplegados sin modificar facturación: `https://taxiapp-canelones--prueba-gps-48-6c9gm51t.web.app` y `https://taxiapp-canelones.web.app`. Verificados HTTP 200, `taxiapp-shell-v20` y cabeceras de revalidación.
- Prueba real de dos celulares confirmada por el usuario el 02/12/2026: sincronización pasajero/central, aceptación, reserva activa arriba, GPS físico, sentido inicial corregido, `En camino`, `Estoy en la puerta`, `Pasajero a bordo` y `Finalizar y cobrar`, sin cobro real.
- Siguen pendientes como pruebas separadas: avisos con pantalla bloqueada, reinstalación PWA limpia, pérdida de conexión y validación en sandbox de los medios de pago.
- Al promover a live el 02/12/2026 se detectó que la ruta `/` conservaba el caché predeterminado de una hora. Se añadió una cabecera específica `no-cache, max-age=0, must-revalidate` para que la portada reciba las actualizaciones igual que los HTML internos.
- Tras observar instalaciones que todavía mostraban pantallas anteriores, se añadió el identificador visible `LIVE/PRUEBA/LOCAL · versión 17` y el botón `Buscar actualización`. Este botón fuerza la comprobación del service worker y recarga con `appv=17`, permitiendo detectar instalaciones hechas desde un canal temporal y renovar archivos antiguos.
- Las capturas del 02/12/2026 mostraron un solo marcador y precio sin calcular: las direcciones podían quedar como texto sin coordenadas y live no tenía proveedor. La versión 18 geocodifica automáticamente al revisar el pedido, exige ambos puntos y habilita FOSSGIS en live con atribución, enlace de corrección y cola máxima de una solicitud cada 1,1 segundos. Sin APIs pagas.
- La versión 19 reemplaza los dos pines azules predeterminados de Leaflet: `R` azul identifica la recogida y `D` verde identifica el destino, con leyenda visible y tooltips. Ambos siguen siendo arrastrables.
- La versión 20 mueve `Mis reservas` antes del formulario en pasajeros, abre automáticamente el viaje activo y reemplaza el aviso genérico `Taxi: Ocupado` por `Tu viaje: ...`. En el GPS del conductor deriva rumbo de dos posiciones si Android no lo entrega, y fuerza un recálculo inmediato con tolerancia 45° y `continue_straight` para evitar que la primera calle se ajuste al sentido opuesto.

## Historial personal y publicación estable v22 (02/12/2026)

- El único historial del pasajero queda al final de la pantalla, plegado por defecto. Las reservas pendientes y los viajes activos permanecen arriba y cada reserva conserva el detalle dentro de su desplegable.
- Cada viaje cerrado muestra fecha, origen, destino, importe y estado. `Guardar` conserva una copia local por cuenta; `Borrar` pide confirmación, oculta únicamente la copia personal y no ejecuta `deleteDoc` ni modifica Firestore, la central, el conductor o los cobros.
- El estado local se prueba en `passenger-history.test.mjs`; la PWA comprueba posición, plegado, colores, prevención de duplicados, mapa compacto estático y ausencia de borrado de Firestore.
- Se corrigió el ajuste móvil para impedir desplazamiento horizontal. Vista previa `prueba-gps-48`, versión Firebase `86dc58504971ad45`, verificada por HTTP y una carga limpia de navegador: versión 22, Firebase conectado, historial único/plegado/al final, ancho sin desborde y botón de reserva verde al habilitarse.
- Caché actualizada a `taxiapp-shell-v22`. Compilación portable agregada mediante `npm run build`; `build.sh` conserva compatibilidad delegando en Node.
- QR definitivo generado y decodificado correctamente hacia `https://taxiapp-canelones.web.app/pasajeros.html` en `materiales/TaxiApp_Canelones_QR.png` y `.svg`.
- Suites `navigation`, `routing`, `schedule`, `shift`, `passenger-history`, `pwa`, `ia` y reglas de Firestore aprobadas. Firebase permanece en Spark; no se activó facturación ni se efectuaron cobros.
- Respaldo previo creado en `backup/pre-v22-20261202`; código publicado en `desarrollo/firebase-spark`, commit `1a8338a457b1cc4c11f955fdb155641243775bd2`.
- Hosting estable publicado el 02/12/2026 como versión Firebase `a4b9007849fcb872`. Pasajero, conductor y service worker respondieron HTTP 200 con revalidación; la central conserva `noindex` y caché deshabilitada.
- Carga limpia estable en navegador móvil de 492 px: pasajero `LIVE · versión 22`, sin desborde, historial único/plegado/al final y reserva verde; conductor `LIVE · versión 22`, sin desborde, acceso privado y asistente de voz presentes.
- El canal temporal `prueba-gps-48` vence el 09/12/2026 a las 19:19:57 de Uruguay. La aplicación definitiva no depende de ese canal.

### Comprobaciones físicas posteriores a la publicación

- Actualizar o reinstalar la PWA de pasajero y conductor en ambos celulares y confirmar `LIVE · versión 22`.
- Guardar, cerrar/reabrir, consultar y borrar un viaje del historial personal en Android; confirmar que el viaje siga visible en la central y el conductor.
- Minimizar el mapa y recorrer la pantalla en los tamaños reales de ambos celulares, sin controles tapados.
- Escanear el QR impreso o mostrado desde otro teléfono y confirmar que abre la URL estable de pasajeros.
- Repetir una notificación con pantalla bloqueada si el dispositivo y sus permisos lo permiten. No se declara verificada físicamente por las pruebas de PC.
