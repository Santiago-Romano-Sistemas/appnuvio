// routes/redirect.routes.js
// ⚠️ Ruta pública SIN prefijo /api — es la que va impresa en el QR y grabada
// en el chip NFC de cada cartel, así que su forma es parte del producto físico.
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { cargarCartelParaRedirect, redirigirCartel } from "../controllers/cartel.controller.js";

const router = Router();

// El riesgo real no es el volumen de escaneos (un cartel exitoso hace decenas
// por día), es la ENUMERACIÓN: alguien recorriendo códigos al azar para
// encontrar un cartel impreso pero todavía no vendido y secuestrarlo.
//
// Por eso el límite corre solo sobre los "miss" (código malformado o que no
// existe en la base) y se decide con `skip`, ANTES de que el request cuente
// para nada: `cargarCartelParaRedirect` ya consultó la base y dejó
// `req.cartelExiste`, así que un código real jamás llega a incrementar el
// contador. Esto es deliberadamente distinto de `skipSuccessfulRequests`
// (que decide DESPUÉS de procesar el request): con esa opción, una vez que
// el contador de una IP se llena de misses, hasta un escaneo real de esa
// misma IP queda bloqueado, porque la librería corta el paso antes de saber
// si este request en particular iba a ser un acierto. `skip` evita eso por
// completo: un código que existe nunca entra siquiera a la cuenta.
const scanLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.cartelExiste === true,
  handler: (_req, res) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.redirect(302, `${process.env.FRONTEND_PUBLIC_URL ?? "http://localhost:3000"}/activar`);
  },
});

router.get("/r/:codigo", cargarCartelParaRedirect, scanLimiter, redirigirCartel);

export default router;
