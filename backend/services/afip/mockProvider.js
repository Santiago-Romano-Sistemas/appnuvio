// Mock de AfipInvoiceProvider. Devuelve un CAE inventado y un correlativo que
// crece por punto de venta. Sirve para desarrollar el flujo end-to-end sin
// certificados AFIP. Se activa con AFIP_PROVIDER=mock (o ausente en dev).
//
// IMPORTANTE: nunca usar en producción real. Los CAE no son válidos.

const PUNTO_VENTA_MOCK = 1;
const TIPO_FACTURA_C = 11;
const TIPO_NOTA_CREDITO_C = 13;

// Contador en memoria. Si se reinicia el server el correlativo vuelve a 1 —
// es aceptable en mock porque no hay que respetar continuidad fiscal.
const counters = new Map(); // key = `${tipo}-${pv}` → último número usado

function nextNumero(tipoComprobante, puntoVenta) {
  const key = `${tipoComprobante}-${puntoVenta}`;
  const last = counters.get(key) || 0;
  const next = last + 1;
  counters.set(key, next);
  return next;
}

function fakeCae() {
  // Los CAE reales tienen 14 dígitos; generamos uno del mismo largo para
  // detectar bugs de longitud antes de integrar SOAP real.
  return String(Math.floor(Math.random() * 1e14)).padStart(14, "0");
}

function caeVto(daysAhead = 10) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d;
}

/**
 * @returns {import('./types.js').AfipInvoiceProvider}
 */
export function createMockProvider() {
  return {
    async emitFacturaC(input) {
      if (!input || typeof input.amount !== "number" || input.amount <= 0) {
        throw new Error("[afip-mock] amount inválido");
      }
      if (!input.docNumber || !input.docType) {
        throw new Error("[afip-mock] falta docNumber/docType");
      }
      const numero = nextNumero(TIPO_FACTURA_C, PUNTO_VENTA_MOCK);
      return {
        cae: fakeCae(),
        caeVtoDate: caeVto(10),
        puntoVenta: PUNTO_VENTA_MOCK,
        numeroComprobante: numero,
        tipoComprobante: TIPO_FACTURA_C,
      };
    },

    async cancelInvoice(input) {
      if (!input?.numeroComprobante || !input?.puntoVenta) {
        throw new Error("[afip-mock] falta numeroComprobante/puntoVenta a anular");
      }
      // En AFIP, anular una Factura C se hace emitiendo una Nota de Crédito C
      // por el mismo importe. Replicamos esa semántica.
      const numero = nextNumero(TIPO_NOTA_CREDITO_C, input.puntoVenta);
      return {
        cae: fakeCae(),
        caeVtoDate: caeVto(10),
        puntoVenta: input.puntoVenta,
        numeroComprobante: numero,
        tipoComprobante: TIPO_NOTA_CREDITO_C,
      };
    },

    async healthCheck() {
      return true;
    },
  };
}
