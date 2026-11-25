"use client";

// Avisos de pedido nuevo: notificación push en este dispositivo y mail.
import { useEffect, useState } from "react";
import {
  getOrderNotifications, updateOrderNotifications, subscribeOrderPush,
  unsubscribeOrderPush, testOrderNotifications, type OrderNotifySettings,
} from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";
import { notify } from "@/lib/notify";

type PushState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function getRegistration() {
  // El registro global solo corre en producción; acá se asegura también en dev.
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing) await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

function detectPushSupport(): PushState | null {
  if (typeof window === "undefined") return "loading";
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return isIOS && !standalone ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return null;
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : "";
}

function Toggle({ on, onClick, disabled, isLight }: { on: boolean; onClick: () => void; disabled?: boolean; isLight: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      disabled={disabled}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-indigo-600" : isLight ? "bg-gray-300" : "bg-slate-600"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-5.5" : "left-0.5"}`} />
    </button>
  );
}

export function OrderNotificationsCard({ isLight }: { isLight: boolean }) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<OrderNotifySettings | null>(null);
  const [push, setPush] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [open, setOpen] = useState(false);

  const card    = isLight ? "bg-white border-gray-200 shadow-sm" : "bg-slate-800/60 border-slate-700/50";
  const textSub = isLight ? "text-gray-500" : "text-slate-400";
  const input   = isLight ? "bg-white border-gray-300 text-gray-900" : "bg-slate-900 border-slate-600 text-slate-100";
  const btnBase = isLight ? "border-gray-200 bg-white hover:bg-gray-50 text-gray-700" : "border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200";

  useEffect(() => {
    (async () => {
      try {
        const s = await getOrderNotifications();
        setSettings(s);
        setEmailTo(s.email.to ?? "");
        const blocked = detectPushSupport();
        if (blocked) return setPush(s.push.publicKey ? blocked : "unsupported");
        if (!s.push.publicKey) return setPush("unsupported");
        const reg = await getRegistration();
        const sub = await reg.pushManager.getSubscription();
        setPush(sub && Notification.permission === "granted" ? "on" : "off");
      } catch {
        setPush("unsupported");
      }
    })();
  }, []);

  async function enablePush() {
    if (!settings?.push.publicKey) return;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPush(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await getRegistration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(settings.push.publicKey),
        });
      }
      const res = await subscribeOrderPush(sub.toJSON());
      setSettings({ ...settings, push: { ...settings.push, devices: res.devices } });
      setPush("on");
      notify.success(t("orders.notify_push_on_toast"));
    } catch (e) {
      notify.error(errMsg(e) || t("orders.notify_error"));
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    if (!settings) return;
    setBusy(true);
    try {
      const reg = await getRegistration();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const res = await unsubscribeOrderPush(sub.endpoint);
        await sub.unsubscribe().catch(() => {});
        setSettings({ ...settings, push: { ...settings.push, devices: res.devices } });
      }
      setPush("off");
    } catch (e) {
      notify.error(errMsg(e) || t("orders.notify_error"));
    } finally {
      setBusy(false);
    }
  }

  async function saveEmail(patch: { emailEnabled?: boolean; emailTo?: string | null }) {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await updateOrderNotifications(patch);
      setSettings({ ...settings, email: res.email });
      setEmailTo(res.email.to ?? "");
      if (patch.emailTo !== undefined) notify.success(t("orders.notify_saved_toast"));
    } catch (e) {
      notify.error(errMsg(e) || t("orders.notify_error"));
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const res = await testOrderNotifications();
      if (!res.push.sent && !res.email) notify.info(t("orders.notify_test_none"));
      else notify.success(t("orders.notify_test_sent"));
    } catch (e) {
      notify.error(errMsg(e) || t("orders.notify_error"));
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return null;

  const pushOn = push === "on";
  const emailOn = settings.email.enabled;
  const anyOn = pushOn || emailOn;
  const pushHint: Partial<Record<PushState, string>> = {
    unsupported: t("orders.notify_push_unsupported"),
    "ios-install": t("orders.notify_push_ios"),
    denied: t("orders.notify_push_denied"),
  };

  return (
    <div className={`rounded-2xl border ${card}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="text-lg">🔔</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">{t("orders.notify_title")}</p>
          <p className={`text-xs ${textSub}`}>
            {anyOn
              ? [pushOn && t("orders.notify_push_label"), emailOn && t("orders.notify_email_label")].filter(Boolean).join(" · ")
              : t("orders.notify_off")}
          </p>
        </div>
        <span className={`text-xs ${textSub} transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
      </button>

      {open && (
        <div className={`space-y-4 border-t px-4 py-4 ${isLight ? "border-gray-100" : "border-slate-700/50"}`}>
          {/* Push */}
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{t("orders.notify_push_label")}</p>
              <p className={`text-xs ${textSub}`}>
                {pushHint[push] ?? t("orders.notify_push_desc", { n: settings.push.devices })}
              </p>
            </div>
            <Toggle isLight={isLight}
              on={pushOn}
              disabled={busy || push === "loading" || !!pushHint[push]}
              onClick={pushOn ? disablePush : enablePush}
            />
          </div>

          {/* Mail */}
          <div className="space-y-2">
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{t("orders.notify_email_label")}</p>
                <p className={`text-xs ${textSub} break-all`}>
                  {t("orders.notify_email_desc", { email: settings.email.to || settings.email.ownerEmail })}
                </p>
              </div>
              <Toggle isLight={isLight} on={emailOn} disabled={busy} onClick={() => saveEmail({ emailEnabled: !emailOn })} />
            </div>
            {emailOn && (
              <form
                className="flex gap-2"
                onSubmit={(e) => { e.preventDefault(); saveEmail({ emailTo: emailTo.trim() || null }); }}
              >
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder={settings.email.ownerEmail}
                  className={`h-9 min-w-0 flex-1 rounded-xl border px-3 text-sm ${input}`}
                />
                <button
                  type="submit"
                  disabled={busy || emailTo.trim() === (settings.email.to ?? "")}
                  className={`h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold disabled:opacity-50 ${btnBase}`}
                >
                  {t("orders.notify_save")}
                </button>
              </form>
            )}
          </div>

          {/* WhatsApp: más adelante */}
          <div className="flex items-start gap-3 opacity-60">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">WhatsApp</p>
              <p className={`text-xs ${textSub}`}>{t("orders.notify_whatsapp_soon")}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={sendTest}
            disabled={busy || !anyOn}
            className={`h-9 w-full rounded-xl border text-xs font-semibold disabled:opacity-50 ${btnBase}`}
          >
            {t("orders.notify_test")}
          </button>
        </div>
      )}
    </div>
  );
}
