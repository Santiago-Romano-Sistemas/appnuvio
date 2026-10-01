"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { sendAIChat, PLAN_LIMITS, type AIChatMessage, type AIAction, type PlanType } from "@/lib/api";
import Link from "next/link";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";

type StoredUser = { name: string; email: string };

// ─── Renderizado simple de markdown ──────────────────────────────────────────
function RenderMessage({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-2" />;

        // Bullet point
        if (line.startsWith("- ") || line.startsWith("• ")) {
          return (
            <div key={i} className="flex gap-2">
              <span className="mt-0.5 shrink-0">•</span>
              <span>{renderInline(line.replace(/^[-•]\s+/, ""))}</span>
            </div>
          );
        }

        // Título con ##
        if (line.startsWith("## ")) {
          return <p key={i} className="font-semibold mt-2">{renderInline(line.slice(3))}</p>;
        }
        if (line.startsWith("### ")) {
          return <p key={i} className="font-medium">{renderInline(line.slice(4))}</p>;
        }

        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>
  );
}

// ─── Etiquetas de acción ejecutada ───────────────────────────────────────────
function ActionBadge({ action }: { action: AIAction }) {
  const { t } = useTranslation();
  const labels: Record<string, string> = {
    crear_producto:      t("ai.action_product_created"),
    crear_categoria:     t("ai.action_category_created"),
    actualizar_producto: t("ai.action_product_updated"),
    actualizar_categoria:t("ai.action_category_updated"),
    eliminar_producto:   t("ai.action_product_deleted"),
    eliminar_categoria:  t("ai.action_category_deleted"),
    listar_productos:    t("ai.action_products_listed"),
    listar_categorias:   t("ai.action_categories_listed"),
  };

  const label = labels[action.tool] ?? action.tool;
  const isError = action.result?.success === false;

  if (isError) {
    return (
      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
        ❌ {action.result?.error ?? t("common.error")}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-600 text-white">
      {label}
    </span>
  );
}

const STORAGE_KEY = "nuvio_ai_chat";

// ─── Componente principal ─────────────────────────────────────────────────────
export default function AIDashboardPage() {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);
  // El asistente es exclusivo de Premium. Esto es la puerta visible; la real
  // está en el backend (requirePlan("PREMIUM") sobre /api/ai/chat), asi que
  // entrar por URL directa tampoco sirve de nada.
  const [plan, setPlan] = useState<PlanType | null>(null);

  const QUICK_ACTIONS = [
    { label: t("ai.quick_audit_menu"), prompt: t("ai.quick_audit_menu_prompt") },
    { label: t("ai.quick_suggest_combos"), prompt: t("ai.quick_suggest_combos_prompt") },
    { label: t("ai.quick_how_to_use"), prompt: t("ai.quick_how_to_use_prompt") },
    { label: t("ai.quick_generate_descriptions"), prompt: t("ai.quick_generate_descriptions_prompt") },
  ];

  const WELCOME_MSG: AIChatMessage & { actions?: AIAction[] } = {
    role: "assistant",
    content: t("ai.welcome_message"),
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw);
      if (u?.role === "SUPERADMIN") { router.replace("/admin"); return; }
      setUser({ name: u.name, email: u.email });
      setPlan((u.plan as PlanType) ?? "BASICO");
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    localStorage.removeItem("nuvio_business_logo");
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  const [messages, setMessages] = useState<Array<AIChatMessage & { actions?: AIAction[] }>>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Cargar historial guardado
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) setMessages(parsed);
      }
    } catch {}
  }, []);

  // Guardar historial cuando cambia
  useEffect(() => {
    if (messages.length > 1) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages)); } catch {}
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function handleNewChat() {
    setMessages([WELCOME_MSG]);
    localStorage.removeItem(STORAGE_KEY);
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: AIChatMessage = { role: "user", content: trimmed };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    // Historial: sin bienvenida, sin el mensaje actual, últimos 10
    const history: AIChatMessage[] = newMessages
      .slice(1)      // sacar bienvenida
      .slice(0, -1)  // sacar el que acabamos de agregar
      .slice(-10)    // máximo 10 mensajes de contexto
      .map(m => ({ role: m.role, content: m.content }));

    try {
      const data = await sendAIChat(trimmed, history);
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: data.message, actions: data.actions ?? [] },
      ]);
    } catch (e: any) {
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: t("ai.error_message"), actions: [] },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  const bg      = isLight ? "bg-white border border-slate-200"        : "bg-slate-900 border border-slate-700";
  const inputBg = isLight ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400"
                          : "bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-500";
  const userBubble = isLight
    ? "bg-indigo-600 text-white"
    : "bg-indigo-500 text-white";
  const aiBubble = isLight
    ? "bg-slate-200 text-slate-900"
    : "bg-slate-800 text-slate-100";

  // Pantalla de upsell en lugar del chat cuando el plan no llega a Premium.
  // Mientras `plan` es null todavía no se leyó el usuario: no mostramos ni el
  // chat ni el bloqueo para no hacer parpadear la pantalla.
  if (plan && !PLAN_LIMITS[plan].hasAiAssistant) {
    return (
      <PageShell>
        <div className="flex flex-col gap-3">
          <PageHeader title={t("nav.ai_assistant")} subtitle={t("ai.header_subtitle")} user={user ?? undefined} onLogout={handleLogout} />

          <div className={`max-w-xl w-full mx-auto mt-6 rounded-2xl border p-8 text-center ${
            isLight ? "border-slate-200 bg-white shadow-sm" : "border-slate-700/50 bg-slate-900"
          }`}>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-3xl">
              ✨
            </div>
            <h2 className={`text-lg font-semibold ${isLight ? "text-slate-900" : "text-slate-100"}`}>
              {t("ai.premium_title")}
            </h2>
            <p className={`mt-2 text-sm leading-relaxed ${isLight ? "text-slate-600" : "text-slate-400"}`}>
              {t("ai.premium_body")}
            </p>
            <p className={`mt-4 text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>
              {t("ai.premium_current_plan")}: <strong>{PLAN_LIMITS[plan].label}</strong>
            </p>
            <Link
              href="/dashboard/subscription"
              className="mt-6 inline-block rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition-colors"
            >
              {t("ai.premium_cta")}
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      {/* Contenedor principal: ocupa todo el espacio disponible del viewport */}
      {/* Mobile: descuenta topbar(56) + padding(40) = 96px */}
      {/* sm+: descuenta solo padding(56) = 56px */}
      <div className="flex flex-col gap-3 h-[calc(100dvh-96px)] sm:h-[calc(100dvh-56px)]">

        <PageHeader title={t("nav.ai_assistant")} subtitle={t("ai.header_subtitle")} user={user ?? undefined} onLogout={handleLogout} />

        {/* Sección del chat: ocupa todo el espacio restante */}
        <div className="flex flex-col flex-1 min-h-0 max-w-3xl w-full mx-auto gap-2">

          {/* Fila: acciones rápidas + botón Nuevo chat */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex gap-2 overflow-x-auto flex-1 min-w-0 pb-0.5" style={{ scrollbarWidth: "none" }}>
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.label}
                  onClick={() => sendMessage(qa.prompt)}
                  disabled={loading}
                  className={`shrink-0 text-xs px-3 py-1.5 rounded-full border transition-all disabled:opacity-40 ${
                    isLight
                      ? "border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                      : "border-indigo-700 text-indigo-300 hover:bg-indigo-900/30"
                  }`}
                >
                  {qa.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleNewChat}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                isLight
                  ? "bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                  : "bg-indigo-600/20 border border-indigo-500/50 text-indigo-300 hover:bg-indigo-600/30"
              }`}
            >
              <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t("ai.new_chat")}
            </button>
          </div>

          {/* Área de mensajes: flex-1 toma todo el espacio restante */}
          <div className={`flex-1 min-h-0 overflow-y-auto rounded-xl p-4 space-y-4 ${bg}`}>
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0 mr-2 mt-0.5">
                  N
                </div>
              )}

              <div className={`max-w-[80%] space-y-1.5`}>
                <div className={`px-4 py-2.5 rounded-2xl ${msg.role === "user" ? userBubble : aiBubble} ${msg.role === "user" ? "rounded-tr-sm" : "rounded-tl-sm"}`}>
                  <RenderMessage text={msg.content} />
                </div>

                {/* Acciones ejecutadas */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1 px-1">
                    {msg.actions
                      .filter(a => !["listar_productos", "listar_categorias"].includes(a.tool))
                      .map((action, j) => (
                        <ActionBadge key={j} action={action} />
                      ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Indicador de escritura */}
          {loading && (
            <div className="flex justify-start">
              <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0 mr-2 mt-0.5">
                N
              </div>
              <div className={`px-4 py-3 rounded-2xl rounded-tl-sm ${aiBubble}`}>
                <div className="flex gap-1 items-center h-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className={`shrink-0 flex gap-2 items-end p-3 rounded-xl border ${isLight ? "bg-white border-slate-200" : "bg-slate-900 border-slate-700"}`}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("ai.input_placeholder")}
            rows={1}
            className={`flex-1 resize-none text-sm rounded-lg px-3 py-2 border outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${inputBg}`}
            style={{ minHeight: 40, maxHeight: 120 }}
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
            className="shrink-0 w-10 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>

        {/* El asistente ejecuta cambios reales sobre el menú (precios, altas,
            bajas): conviene que quede a la vista que puede equivocarse. */}
        <p className={`shrink-0 text-center text-[11px] leading-snug mt-1.5 ${isLight ? "text-slate-500" : "text-slate-500"}`}>
          {t("ai.disclaimer")}
        </p>
        </div> {/* fin sección chat */}
      </div> {/* fin contenedor principal */}
    </PageShell>
  );
}
