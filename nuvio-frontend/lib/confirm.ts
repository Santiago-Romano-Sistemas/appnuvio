// lib/confirm.ts
// Avisos de confirmación de toda la app (editar, eliminar, cancelar…). Un solo
// estilo: respeta el tema claro/oscuro del panel y entra/sale con animación.
import Swal from "sweetalert2";

export type ConfirmOptions = {
  title: string;
  text?: string;
  /** HTML confiable (armado por nosotros, nunca texto del usuario sin escapar). */
  html?: string;
  confirmText?: string;
  cancelText?: string;
  /** danger = acción destructiva (botón rojo). */
  tone?: "danger" | "primary";
  icon?: "warning" | "question" | "info" | "success";
};

function currentTheme(): "light" | "dark" {
  try {
    return localStorage.getItem("nuvio_theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Escapa texto para meterlo dentro de `html`. */
export function escapeHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Devuelve true solo si la persona confirmó. Cancelar, Esc o tocar afuera = false. */
export async function confirmAction(opts: ConfirmOptions): Promise<boolean> {
  const tone = opts.tone ?? (opts.icon === "question" ? "primary" : "danger");
  const theme = currentTheme();

  const res = await Swal.fire({
    // Swal pinta el título como HTML: se escapa porque suele llevar nombres cargados por el usuario.
    title: escapeHtml(opts.title),
    text: opts.html ? undefined : opts.text,
    html: opts.html,
    icon: opts.icon ?? (tone === "danger" ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText: opts.confirmText ?? (tone === "danger" ? "Sí, eliminar" : "Confirmar"),
    cancelButtonText: opts.cancelText ?? "Cancelar",
    reverseButtons: true,
    focusCancel: tone === "danger",
    buttonsStyling: false,
    heightAuto: false,
    customClass: {
      container: `nv-swal nv-swal--${theme}`,
      popup: "nv-swal-popup",
      title: "nv-swal-title",
      htmlContainer: "nv-swal-text",
      actions: "nv-swal-actions",
      confirmButton: `nv-swal-btn nv-swal-btn--${tone}`,
      cancelButton: "nv-swal-btn nv-swal-btn--ghost",
      icon: "nv-swal-icon",
    },
    showClass: { popup: "nv-swal-in", backdrop: "nv-swal-backdrop-in" },
    hideClass: { popup: "nv-swal-out", backdrop: "nv-swal-backdrop-out" },
  });
  return res.isConfirmed;
}
