"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { fetchInvoiceHtml } from "@/lib/api";
import { notify } from "@/lib/notify";

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);

  const [html, setHtml] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("nuvio_token") : null;
    if (!token) {
      router.replace(`/login?next=/dashboard/invoices/${id}`);
      return;
    }
    if (!id || isNaN(id)) {
      notify.error("ID de factura inválido");
      router.replace("/dashboard/invoices");
      return;
    }
    (async () => {
      try {
        const raw = await fetchInvoiceHtml(id);
        setHtml(raw);
      } catch (e: any) {
        notify.error(e?.message || "Error cargando la factura");
        router.replace("/dashboard/invoices");
      } finally {
        setLoading(false);
      }
    })();
  }, [id, router]);

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between mb-4 gap-3">
          <Link
            href="/dashboard/invoices"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition"
          >
            ← Volver al listado
          </Link>
          {html && (
            <button
              onClick={() => {
                const iframe = document.querySelector<HTMLIFrameElement>("#invoice-frame");
                iframe?.contentWindow?.print();
              }}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-sm font-semibold text-white transition"
            >
              Imprimir / Guardar PDF
            </button>
          )}
        </div>

        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-white shadow-2xl">
          {loading ? (
            <div className="py-20 text-center text-slate-500">Cargando factura…</div>
          ) : (
            <iframe
              id="invoice-frame"
              title="Factura"
              srcDoc={html}
              className="w-full"
              style={{ minHeight: "85vh", border: "none" }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
