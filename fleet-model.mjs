// Módulo puro de preparación multiconductor. NO escribe en Firebase ni concede permisos.
// La autorización real deberá implementarse en firestore.rules y validarse en emulador.
export const DRIVER_STATUSES = Object.freeze(['pending', 'approved', 'suspended']);
export const VEHICLE_CATEGORIES = Object.freeze(['standard', 'comfort_xl', 'pet_friendly']);
export const DRIVER_MODES = Object.freeze(['Libre', 'Ocupado', 'Fuera de servicio']);

function requiredString(value, field, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new TypeError(field + ' inválido');
  }
  return value.trim();
}

export function prepareDriverApplication({ uid, displayName, vehicleId = null }) {
  const driverUid = requiredString(uid, 'uid', 128);
  const name = requiredString(displayName, 'displayName', 80);
  const vehicle = vehicleId == null ? null : requiredString(vehicleId, 'vehicleId', 128);
  return {
    uid: driverUid,
    displayName: name,
    status: 'pending',
    vehicleId: vehicle,
    approvedAt: null,
    approvedBy: null
  };
}

export function prepareVehicle({ vehicleId, driverUid, plate, category = 'standard' }) {
  if (!VEHICLE_CATEGORIES.includes(category)) throw new TypeError('category inválida');
  return {
    vehicleId: requiredString(vehicleId, 'vehicleId', 128),
    driverUid: requiredString(driverUid, 'driverUid', 128),
    plate: requiredString(plate, 'plate', 24).toUpperCase(),
    category,
    verified: false
  };
}

// Validación de interfaz exclusivamente; nunca sustituye una transacción ni reglas.
export function canProposeAssignment({ driver, presence, ride, vehicle }) {
  if (!driver || !presence || !ride || !vehicle) return false;
  if (driver.status !== 'approved') return false;
  if (driver.vehicleId !== vehicle.vehicleId || vehicle.driverUid !== driver.uid || vehicle.verified !== true) return false;
  if (presence.mode !== 'Libre' || presence.activeRideId != null) return false;
  if (ride.state !== 'Pendiente' || ride.assignedDriverUid != null) return false;
  return true;
}

export function canManageAssignedRide({ driver, ride }) {
  return Boolean(driver && ride && driver.status === 'approved' && ride.assignedDriverUid === driver.uid);
}
