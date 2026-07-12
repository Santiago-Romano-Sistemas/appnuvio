const translations = {
  es: {
    "auth.invalid_credentials": "Credenciales inválidas.",
    "auth.user_inactive": "Tu usuario está inactivo.",
    "auth.email_required": "El email es requerido.",
    "auth.reset_invalid": "Token inválido o expirado.",
    "auth.reset_success": "Contraseña restablecida correctamente.",
    "auth.forgot_sent": "Si el correo está registrado, recibirás un enlace.",
    "auth.google_no_email": "No se pudo obtener el email de Google.",
    "auth.google_error": "Error en autenticación con Google.",
    "auth.rate_limit": "Demasiados intentos. Intentá en {minutes} minutos.",
    "product.not_found": "Producto no encontrado.",
    "product.unauthorized": "No autorizado.",
    "product.image_only": "Solo se permiten imágenes.",
    "product.image_size": "La imagen supera el límite de 1MB.",
    "product.create_error": "Error al crear el producto.",
    "product.update_error": "Error al actualizar el producto.",
    "product.delete_error": "Error al eliminar el producto.",
    "product.order_error": "Error al guardar el orden.",
    "general.server_error": "Error interno del servidor.",
    "general.not_found": "No encontrado.",
  },
  en: {
    "auth.invalid_credentials": "Invalid credentials.",
    "auth.user_inactive": "Your account is inactive.",
    "auth.email_required": "Email is required.",
    "auth.reset_invalid": "Invalid or expired token.",
    "auth.reset_success": "Password reset successfully.",
    "auth.forgot_sent": "If the email is registered, you will receive a link.",
    "auth.google_no_email": "Could not retrieve email from Google.",
    "auth.google_error": "Google authentication error.",
    "auth.rate_limit": "Too many attempts. Try again in {minutes} minutes.",
    "product.not_found": "Product not found.",
    "product.unauthorized": "Unauthorized.",
    "product.image_only": "Only images are allowed.",
    "product.image_size": "Image exceeds the 1MB limit.",
    "product.create_error": "Error creating product.",
    "product.update_error": "Error updating product.",
    "product.delete_error": "Error deleting product.",
    "product.order_error": "Error saving order.",
    "general.server_error": "Internal server error.",
    "general.not_found": "Not found.",
  },
};

/**
 * Get translated string.
 * @param {string} key
 * @param {Record<string, string|number>} [params]
 * @param {string|import("express").Request} [localeOrReq] - locale string ("es"|"en") or Express req object
 */
export function t(key, params, localeOrReq) {
  let locale = "es";
  if (typeof localeOrReq === "string") {
    locale = localeOrReq;
  } else if (localeOrReq && localeOrReq.headers) {
    const acceptLang = localeOrReq.headers["accept-language"] || "";
    if (acceptLang.startsWith("en")) locale = "en";
  }

  const dict = translations[locale] || translations.es;
  let str = dict[key] || translations.es[key] || key;

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }

  return str;
}
