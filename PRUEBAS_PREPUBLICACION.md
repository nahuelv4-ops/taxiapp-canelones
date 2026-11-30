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
