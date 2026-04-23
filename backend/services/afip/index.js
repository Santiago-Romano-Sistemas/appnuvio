// Selector de proveedor AFIP. Hoy solo mock; cuando exista soapProvider.js
// este módulo decide cuál instanciar según AFIP_PROVIDER.
//
//   AFIP_PROVIDER=mock   → mock (default en dev)
//   AFIP_PROVIDER=real   → implementación SOAP WSFEv1 (pendiente)

import { createMockProvider } from "./mockProvider.js";

let cached = null;

/**
 * @returns {import('./types.js').AfipInvoiceProvider}
 */
export function getAfipProvider() {
  if (cached) return cached;

  const kind = (process.env.AFIP_PROVIDER || "mock").toLowerCase();

  if (kind === "real") {
    // Todavía no implementado. Fallar ruidoso para no emitir facturas mock en prod.
    throw new Error(
      "[afip] AFIP_PROVIDER=real pero la implementación SOAP todavía no está disponible. " +
      "Subí los certificados y actualizá este módulo."
    );
  }

  if (kind !== "mock") {
    throw new Error(`[afip] AFIP_PROVIDER inválido: "${kind}" (esperado: mock | real)`);
  }

  cached = createMockProvider();
  return cached;
}
