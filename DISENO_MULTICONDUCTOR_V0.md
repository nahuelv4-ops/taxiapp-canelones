# Contrato técnico multiconductor v0 — propuesta aislada

Estado: **no desplegado, no integrado a LIVE**. Base revisada: firestore.rules de la rama plan/multiconductor-sin-interferencias (03/12/2026).

## Bloqueo detectado en el código actual
La función `driver()` compara el UID autenticado contra `private/operator`; `service/taxi` contiene un único estado global y las reglas de `rides`, `scheduleSlots` y `driverClosures` asumen ese operador. Cambiar solo una colección o una pantalla rompería la autorización o permitiría colisiones. Se necesita migración conjunta y pruebas de emulador.

## Contrato de datos propuesto (NO escribir estos documentos en producción todavía)

`drivers/{uid}`:
- `status`: `pending|approved|suspended`
- `vehicleId`: ID asignado o null
- `displayName`: alias visible
- `createdAt`: timestamp
- `approvedAt`: timestamp o null
- `approvedBy`: UID de administrador o null

`vehicles/{vehicleId}`:
- `driverUid`: UID del conductor asignado
- `plate`: matrícula (dato privado)
- `category`: `standard|comfort_xl|pet_friendly`
- `verified`: booleano

`driverPresence/{uid}`:
- `mode`: `Libre|Ocupado|Fuera de servicio`
- `activeRideId`: ID o null
- `updatedAt`: timestamp

`rides/{rideId}` (campos nuevos opcionales durante transición):
- `assignedDriverUid`: UID o null
- `assignedVehicleId`: ID o null

**No agregar campos a los viajes existentes automáticamente**. Mantener compatibilidad con el flujo `private/operator` + `service/taxi` hasta terminar la migración.

## Seguridad requerida
1. Solo el administrador puede aprobar o suspender conductores.
2. Ningún usuario puede asignarse a sí mismo el rol de administrador.
3. Conductor pendiente/suspendido no puede aceptar ni cerrar viajes.
4. Solo el conductor asignado puede cambiar el estado del viaje y registrar su cierre.
5. Pasajeros solo pueden consultar sus reservas y la información pública necesaria del taxi asignado.
6. Matrículas, teléfonos y ubicación precisa no deben quedar públicos por consultas generales.
7. Reglas y consultas deben minimizar lecturas para conservar Spark.

## Concurrencia requerida
- La asignación debe ejecutarse mediante transacción de Firestore que lea el viaje pendiente y la disponibilidad del conductor.
- Debe validar que el viaje sigue libre y que el conductor no tiene otro viaje activo.
- Dos aceptaciones simultáneas: exactamente una puede completar la transacción.
- Al cancelar/finalizar, liberar solo el estado del conductor asignado y preservar los cierres e historial.
- Reservas programadas: revisar el esquema de `scheduleSlots` antes de ampliar la capacidad, porque hoy impide solapamiento global y no por conductor.

## Pruebas que deberán existir antes de fusionar
- Conductor A acepta viaje X; conductor B no puede aceptarlo.
- Conductor A no puede actualizar/cerrar viaje de B.
- Conductor suspendido no puede aceptar.
- Pasajero A no puede leer viaje de pasajero B.
- Dos aceptaciones concurrentes de X producen una sola asignación.
- Dos viajes distintos pueden asignarse a dos conductores distintos sin bloqueo global.
- Flujo actual de operador único y reservas programadas sigue pasando.
- Costo adicional $U 0, sin Blaze, sin cobros ni suscripciones.

## Interferencia evitada
No editar `firestore.rules`, `live.js`, `conductor.html`, `pasajeros.html`, `sw.js`, `firebase.json` ni los módulos de GPS durante la automatización de Codex del 3 al 9 de diciembre. Implementar reglas y UI en una fase posterior, con revisión del HEAD y autorización para integrar. No modificar ni desplegar LIVE.

## Estado de ejecución
Este documento constituye la especificación técnica inicial. **No hay registro multiconductor operativo todavía**.
