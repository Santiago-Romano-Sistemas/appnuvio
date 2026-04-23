// Contrato que cualquier implementación de AfipInvoiceProvider debe cumplir.
// Hoy hay un mock; cuando lleguen los certificados, se suma `soapProvider.js`
// que respeta la misma firma y se habilita con AFIP_PROVIDER=real.

/**
 * @typedef {'CF'|'MONOTRIBUTO'|'RI'|'EXENTO'} FiscalCondition
 * @typedef {'DNI'|'CUIT'|'CUIL'|'CF'} FiscalDocType
 */

/**
 * @typedef {Object} EmitFacturaCInput
 * @property {number} amount            Importe total ARS (monotributo: sin discriminación de IVA)
 * @property {FiscalCondition} fiscalCondition
 * @property {FiscalDocType} docType
 * @property {string} docNumber         Número sin puntos ni guiones
 * @property {string} receiverName
 * @property {Date=} issueDate          Default: ahora
 * @property {string=} concept          Descripción (ej: "Suscripción Nuvio — Plan Profesional")
 */

/**
 * @typedef {Object} EmitFacturaCResult
 * @property {string} cae                 Código de Autorización Electrónica
 * @property {Date} caeVtoDate            Fecha de vencimiento del CAE
 * @property {number} puntoVenta
 * @property {number} numeroComprobante
 * @property {number} tipoComprobante     11 = Factura C
 */

/**
 * @typedef {Object} CancelInvoiceInput
 * @property {number} tipoComprobante
 * @property {number} puntoVenta
 * @property {number} numeroComprobante
 * @property {number} amount
 * @property {FiscalDocType} docType
 * @property {string} docNumber
 * @property {string} receiverName
 */

/**
 * @typedef {Object} CancelInvoiceResult
 * @property {string} cae
 * @property {Date} caeVtoDate
 * @property {number} puntoVenta
 * @property {number} numeroComprobante
 * @property {number} tipoComprobante     13 = Nota de Crédito C
 */

/**
 * @typedef {Object} AfipInvoiceProvider
 * @property {(input: EmitFacturaCInput) => Promise<EmitFacturaCResult>} emitFacturaC
 * @property {(input: CancelInvoiceInput) => Promise<CancelInvoiceResult>} cancelInvoice
 * @property {() => Promise<boolean>} healthCheck
 */

export {};
