# Plan de ampliación multiconductor — TaxiApp Canelones

Fecha: 03/12/2026. Base: commit fd14d2e5ad5826bec1d88556897e3a1f7ca1554d de desarrollo/firebase-spark.

## Propósito y restricciones
Documento de diseño solamente. No activar servicios, cobros, suscripciones ni Blaze. Mantener Firebase Spark y costo adicional inicial $U 0. Incorporación gratuita de conductores inicialmente; una cuota mensual se evaluará más adelante, sin precio ni integración de pagos ahora. No alterar la planilla original del taxi.

## Coordinación con Codex (3–9 de diciembre)
Según la captura de la programación aportada por el usuario, Codex realizará sesiones diarias a las 10:00 hora Uruguay, máximo 40 minutos por sesión, abordando un bloque pendiente:
1. Actualizar/reinstalar las PWA y confirmar LIVE v22.
2. Probar historial, cierre/reapertura, mapa compacto y QR.
3. Probar notificaciones bloqueadas y revisar la central.
4. Confirmar zonas, horarios, disponibilidad y preparar publicación.
5. Verificar enlace estable antes de que venza la vista previa el 09/12.
La captura no confirma ejecuciones completadas. No duplicar estas tareas ni modificar producción.

## Estado comprobado del repositorio
- README y firestore.rules usan un único conductor: private/operator y service/taxi.
- El PR #1 de desarrollo/firebase-spark está abierto.
- Ramas desarrollo/mejoras-pasajeros y desarrollo/perfil-pasajero divergen de desarrollo/firebase-spark; ambas afectan live.js. No fusionar sin revisión.
- Funciones actuales: reservas inmediatas/programadas, rutas, cierre de turno, historial local y QR, con pruebas automáticas y algunas físicas según INFORME_FINALIZACION.md.
- No presumir que un modelo multiconductor ya está implementado.

## Diseño propuesto, sin implementar todavía
### Entidades
- drivers/{uid}: estado de aprobación (pendiente/aprobado/suspendido), vehicleId, alias público, fecha de alta y rol mínimo. Datos sensibles privados.
- vehicles/{vehicleId}: matrícula y habilitación sujetas a validación, categoría y conductor asignado.
- rides/{id}: mantener campos existentes; agregar assignedDriverUid y vehicleId solo en una migración compatible.
- driverPresence/{uid}: disponibilidad y última actualización; no convertir presencia en fuente única de verdad para aceptar viajes.
- settings/fleet: parámetros administrativos futuros, con cobro mensual deshabilitado.

### Autorización
- Separar administrador y conductor, sin otorgar permisos de administrador por ser conductor.
- Permitir que el pasajero vea únicamente sus viajes y datos mínimos del taxi asignado.
- Solo conductor aprobado y asignado puede modificar estados de su viaje.
- Conservar el flujo del operador actual mediante migración gradual y pruebas de compatibilidad.
- Las reglas Firestore deben validarse en emulador; nunca depender exclusivamente de ocultar botones.

### Asignación y concurrencia
- Reserva pendiente sin conductor asignado.
- Asignación por central o propuesta a conductor disponible, confirmada mediante transacción atómica.
- Una única aceptación ganadora; evitar duplicación de viaje activo y de reservas programadas por conductor.
- Manejar cancelación, desconexión, rechazos y reasignación sin pérdida de historial.
- No prometer tiempo de llegada si faltan coordenadas/ruta confiable.

### Costos
- No activar Blaze ni pasarelas. No crear listeners globales por cada conductor.
- Medir lecturas/escrituras por conductor y por reserva en entorno de prueba; revisar límites y reglas antes de escalar.
- El emisor privado de FCM depende de PC y conexión; verificar capacidad antes de incorporar flota.
- Proveedor de rutas FOSSGIS: uso liviano, no asumir aptitud para flota grande.

## Plan de implementación después de la revisión de Codex
1. Comparar cambios posteriores al commit base y actualizar este documento.
2. Escribir tests de autorización, asignación simultánea y aislamiento de datos.
3. Diseñar migración compatible de private/operator y service/taxi, sin borrarlos abruptamente.
4. Implementar primero modelo y reglas en rama de desarrollo separada; luego UI de administrador y conductor.
5. Probar con cuentas ficticias y emulador, después con dos o tres conductores autorizados.
6. Integrar mediante revisión de diferencias y autorización explícita antes de tocar LIVE.

## Archivos que este plan NO modifica
live.js, conductor.html, pasajeros.html, firestore.rules, navigation.mjs, routing.js, sw.js, firebase.json, archivos de publicación y planilla original.

## Criterios de aceptación futuros
- Pasajero no puede consultar datos privados de otros usuarios.
- Dos conductores no pueden aceptar la misma reserva.
- Conductor suspendido no puede aceptar viajes.
- Un conductor no puede cerrar viaje de otro.
- Reservas y cierres existentes siguen funcionando.
- Ningún cobro, plan de facturación ni servicio pago activado.
- Todas las pruebas automáticas y pruebas físicas esenciales documentadas antes de producción.
