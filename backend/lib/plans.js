// lib/plans.js — orden de los planes y qué incluye cada uno.
//
// Cada plan incluye todo lo del anterior, así que una función se pide por su
// piso mínimo (planIncluye(plan, "PREMIUM")) y no enumerando planes: si mañana
// aparece un plan intermedio, no hay que salir a buscar cada `=== "PREMIUM"`.

export const ORDEN_PLANES = ["BASICO", "PROFESIONAL", "PREMIUM"];

export const ETIQUETA_PLAN = {
  BASICO: "Básico",
  PROFESIONAL: "Profesional",
  PREMIUM: "Premium",
};

// Piso de plan de cada función paga. Es la única tabla a tocar para mover una
// función de plan; el backend y las respuestas públicas leen de acá.
export const PLAN_MINIMO = {
  asistenteIa: "PREMIUM",
  mozoVirtual: "PREMIUM",
  estadisticas: "PREMIUM",
};

/** ¿El plan `actual` llega al `minimo`? Un plan desconocido no llega a nada. */
export function planIncluye(actual, minimo) {
  const a = ORDEN_PLANES.indexOf(actual);
  const m = ORDEN_PLANES.indexOf(minimo);
  return a !== -1 && m !== -1 && a >= m;
}

/** ¿El plan habilita esta función? (clave de PLAN_MINIMO) */
export function tieneFuncion(plan, funcion) {
  return planIncluye(plan, PLAN_MINIMO[funcion]);
}
