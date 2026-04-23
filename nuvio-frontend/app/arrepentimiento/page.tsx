"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LegalShell } from "@/components/layout/LegalShell";
import { cancelSubscription, getSubscription, type SubscriptionInfo } from "@/lib/api";
import { notify } from "@/lib/notify";

export default function ArrepentimientoPage() {
  const [hydrated, setHydrated] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [sub, setSub] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("nuvio_token") : null;
    setLoggedIn(!!token);
    if (!token) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const s = await getSubscription();
        setSub(s);
      } catch {
        // silencioso: si falla seguimos mostrando la página
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrated]);

  async function handleCancel() {
    if (!accepted) {
      notify.error("Confirmá la declaración para continuar.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await cancelSubscription();
      notify.success(res.message);
      setSub((prev) => (prev ? { ...prev, status: "CANCELLED" } : prev));
    } catch (e: any) {
      notify.error(e?.message || "Error procesando la solicitud");
    } finally {
      setSubmitting(false);
    }
  }

  const canCancel = sub?.status === "ACTIVE" || sub?.status === "PENDING";

  return (
    <LegalShell
      title="Botón de Arrepentimiento"
      subtitle="Resolución SCI 424/2020 — Artículo 34 de la Ley 24.240"
    >
      <div className="not-prose mb-6 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 px-5 py-4">
        <p className="text-sm text-slate-200 leading-relaxed">
          Como consumidor, tenés derecho a <strong className="text-white">arrepentirte</strong>{" "}
          de la contratación dentro de los <strong className="text-white">10 (diez) días hábiles</strong>{" "}
          contados desde la fecha en que se celebró el contrato o se entregó el servicio, sin
          necesidad de expresar causa y <strong className="text-white">sin costo alguno</strong>.
        </p>
      </div>

      <h2>¿Cómo ejerzo este derecho?</h2>
      <p>
        Podés ejercerlo de dos formas:
      </p>
      <ul>
        <li>
          <strong>Desde esta misma página</strong>, si estás logueado: confirmá la declaración y
          cancelaremos tu suscripción inmediatamente. Si pasaron menos de 10 días hábiles desde
          el cobro inicial, procederemos al reintegro íntegro por el mismo medio de pago.
        </li>
        <li>
          <strong>Por email</strong>, escribiendo a{" "}
          <a href="mailto:leandrogromano@gmail.com">leandrogromano@gmail.com</a> con el asunto{" "}
          <em>&ldquo;Arrepentimiento - [tu email de registro]&rdquo;</em>. Respondemos dentro
          de las 48 horas hábiles.
        </li>
      </ul>

      {/* ─── Acción ─── */}
      <div className="not-prose mt-8 rounded-2xl border border-slate-700/60 bg-slate-900/60 p-5 sm:p-6">
        {!hydrated || loading ? (
          <p className="text-sm text-slate-400">Cargando…</p>
        ) : !loggedIn ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Para cancelar desde la web necesitás iniciar sesión con la cuenta contratada.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/login"
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                Iniciar sesión
              </Link>
              <a
                href="mailto:leandrogromano@gmail.com?subject=Arrepentimiento"
                className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 transition"
              >
                Enviar por email
              </a>
            </div>
          </div>
        ) : !sub || sub.status === "CANCELLED" ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              Tu suscripción <strong className="text-white">ya está cancelada</strong>. Si
              corresponde un reintegro por estar dentro de los 10 días hábiles y aún no lo
              recibiste, escribinos a{" "}
              <a href="mailto:leandrogromano@gmail.com" className="text-indigo-400 hover:underline">
                leandrogromano@gmail.com
              </a>.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
              />
              <span className="text-sm text-slate-300 leading-relaxed group-hover:text-slate-200 transition">
                Declaro mi voluntad de dejar sin efecto el contrato de servicio de Nuvio Studio,
                en ejercicio del derecho de arrepentimiento previsto en el art. 34 de la Ley
                24.240 y la Res. SCI 424/2020.
              </span>
            </label>

            <button
              onClick={handleCancel}
              disabled={!accepted || submitting || !canCancel}
              className="w-full sm:w-auto rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed px-6 py-3 text-sm font-semibold text-white transition"
            >
              {submitting ? "Procesando…" : "Confirmar arrepentimiento y cancelar"}
            </button>

            <p className="text-xs text-slate-500 leading-relaxed">
              El acceso a la plataforma se mantiene hasta el fin del período ya abonado si el
              arrepentimiento se ejerce fuera de los 10 días hábiles. Dentro de ese plazo, el
              reintegro es íntegro.
            </p>
          </div>
        )}
      </div>

      <h2 className="mt-10">Preguntas frecuentes</h2>
      <h3>¿Cómo se cuentan los 10 días hábiles?</h3>
      <p>
        Se cuentan desde la fecha en que firmaste la suscripción (aceptación del débito
        automático en Mercado Pago). Los sábados, domingos y feriados nacionales no cuentan.
      </p>

      <h3>¿En cuánto tiempo recibo el reintegro?</h3>
      <p>
        Los reintegros procesados dentro del plazo se acreditan por el mismo medio de pago
        utilizado (Mercado Pago). Los tiempos de acreditación dependen del banco emisor: entre
        24 horas y 5 días hábiles aproximadamente.
      </p>

      <h3>¿Tiene algún costo?</h3>
      <p>
        No. Ejercer el derecho de arrepentimiento dentro del plazo legal es completamente
        gratuito.
      </p>
    </LegalShell>
  );
}
