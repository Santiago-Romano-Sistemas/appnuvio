"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
///asdasd
import {
  adminListUsers,
  adminCreateUser,
  adminCreateDemoUser,
  adminSetUserStatus,
  adminSetUserPlan,
  adminSetUserLinksPlan,
  adminSetUserBusinessType,
  adminSetUserPassword,
  adminSetPaymentAlert,
  adminSetBusinessActive,
  adminUpdateUserEmail,
  adminDeleteUser,
  adminMarkSetupFeePaid,
  PLAN_LIMITS,
  type AdminUser,
  type PlanType,
} from "@/lib/api";
import {
  ALL_BUSINESS_TYPES,
  BUSINESS_TYPE_LABELS,
  BUSINESS_TYPE_EMOJI,
  type BusinessType,
} from "@/lib/businessType";

type LinksPlanType = "FREE" | "PRO" | "BUSINESS";

const LINKS_PLAN_COLORS: Record<LinksPlanType, { badge: string; dot: string; label: string }> = {
  FREE:     { badge: "border-slate-600 bg-slate-800/60 text-slate-300",           dot: "bg-slate-400",  label: "Free" },
  PRO:      { badge: "border-violet-700/60 bg-violet-950/40 text-violet-300",     dot: "bg-violet-400", label: "Pro" },
  BUSINESS: { badge: "border-purple-700/60 bg-purple-950/40 text-purple-300",     dot: "bg-purple-400", label: "Business" },
};

import { notify } from "@/lib/notify";
import { useTheme } from "@/context/ThemeContext";

type StoredUser = {
  id: number;
  name: string;
  email: string;
  role: "SUPERADMIN" | "CLIENT_OWNER";
  status?: string;
};

const PLAN_COLORS: Record<PlanType, { badge: string; dot: string; label: string }> = {
  BASICO:      { badge: "border-slate-600 bg-slate-800/60 text-slate-300",        dot: "bg-slate-400",   label: "Básico" },
  PROFESIONAL: { badge: "border-indigo-700/60 bg-indigo-950/40 text-indigo-300",  dot: "bg-indigo-400",  label: "Profesional" },
  PREMIUM:     { badge: "border-amber-700/50 bg-amber-950/30 text-amber-300",     dot: "bg-amber-400",   label: "Premium" },
};

const PLAN_COLORS_LIGHT: Record<PlanType, { badge: string; dot: string }> = {
  BASICO:      { badge: "border-slate-300 bg-slate-100 text-slate-600",           dot: "bg-slate-400" },
  PROFESIONAL: { badge: "border-indigo-300 bg-indigo-50 text-indigo-700",         dot: "bg-indigo-500" },
  PREMIUM:     { badge: "border-amber-300 bg-amber-50 text-amber-700",            dot: "bg-amber-500" },
};

export default function AdminPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const [me, setMe] = useState<StoredUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Crear usuario
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [role, setRole] = useState<"CLIENT_OWNER" | "SUPERADMIN">("CLIENT_OWNER");
  const [creating, setCreating] = useState(false);

  // Modal plan (Nuvio Menús)
  const [planModal, setPlanModal] = useState<AdminUser | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>("BASICO");
  const [selectedExpiry, setSelectedExpiry] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  // Modal plan Links
  const [linksPlanModal, setLinksPlanModal] = useState<AdminUser | null>(null);
  const [selectedLinksPlan, setSelectedLinksPlan] = useState<LinksPlanType>("FREE");
  const [selectedLinksExpiry, setSelectedLinksExpiry] = useState("");
  const [savingLinksPlan, setSavingLinksPlan] = useState(false);

  // Modal rubro
  const [rubroModal, setRubroModal] = useState<AdminUser | null>(null);
  const [selectedRubro, setSelectedRubro] = useState<BusinessType>("GASTRO");
  const [savingRubro, setSavingRubro] = useState(false);

  // Modal contraseña
  const [pwModal, setPwModal] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  // Modal email
  const [emailModal, setEmailModal] = useState<AdminUser | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  // Modal eliminar usuario
  const [deleteModal, setDeleteModal] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Modal alerta de pago
  const [alertModal, setAlertModal] = useState<AdminUser | null>(null);
  const [alertEnabled, setAlertEnabled] = useState(false);
  const [alertDays, setAlertDays] = useState("7");
  const [savingAlert, setSavingAlert] = useState(false);

  const emailOk = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), [email]);
  const passwordOk = useMemo(() => password.trim().length >= 6, [password]);
  const canCreate = !!name.trim() && !!email.trim() && !!password.trim() && emailOk && passwordOk;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw) as StoredUser;
      setMe(u);
      if (u.role !== "SUPERADMIN") router.replace("/dashboard");
    } catch { router.replace("/login"); }
  }, [router]);

  async function refresh() {
    try {
      setLoading(true);
      const list = await adminListUsers();
      setUsers(Array.isArray(list) ? list : []);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (me?.role === "SUPERADMIN") refresh();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name","nuvio_business_logo"].forEach(k => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  const handleCreate = async () => {
    if (!canCreate) return;
    try {
      setCreating(true);
      if (isDemo) {
        await adminCreateDemoUser({ name: name.trim(), email: email.trim(), password: password.trim() });
        notify.success("Cuenta demo creada (PREMIUM · 10 días)");
      } else {
        await adminCreateUser({ name: name.trim(), email: email.trim(), password: password.trim(), role });
        notify.success("Usuario creado");
      }
      setName(""); setEmail(""); setPassword(""); setRole("CLIENT_OWNER"); setIsDemo(false); setShowCreatePassword(false);
      setShowCreate(false);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error creando usuario.");
    } finally {
      setCreating(false);
    }
  };

  const toggleBusinessActive = async (u: AdminUser) => {
    const business = u.businesses?.[0];
    if (!business) return notify.error("Este usuario no tiene negocio.");
    try {
      await adminSetBusinessActive(u.id, !business.isActive);
      notify.success(business.isActive ? "Menú desactivado" : "Menú activado");
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error cambiando estado del menú.");
    }
  };

  const toggleStatus = async (u: AdminUser) => {
    const next = u.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await adminSetUserStatus(u.id, next);
      notify.success(next === "ACTIVE" ? "Usuario activado" : "Usuario desactivado");
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error cambiando estado.");
    }
  };

  const openPlanModal = (u: AdminUser) => {
    const biz = u.businesses?.[0];
    setSelectedPlan((biz?.plan as PlanType) ?? "BASICO");
    setSelectedExpiry(biz?.planExpiresAt ? biz.planExpiresAt.slice(0, 10) : "");
    setPlanModal(u);
  };

  const handleSavePlan = async () => {
    if (!planModal) return;
    try {
      setSavingPlan(true);
      await adminSetUserPlan(planModal.id, selectedPlan, selectedExpiry || null);
      notify.success("Plan actualizado");
      setPlanModal(null);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando plan.");
    } finally {
      setSavingPlan(false);
    }
  };

  const openRubroModal = (u: AdminUser) => {
    const biz = u.businesses?.[0];
    setSelectedRubro((biz?.businessType as BusinessType) ?? "GASTRO");
    setRubroModal(u);
  };

  const handleSaveRubro = async () => {
    if (!rubroModal) return;
    try {
      setSavingRubro(true);
      await adminSetUserBusinessType(rubroModal.id, selectedRubro);
      notify.success("Rubro actualizado");
      setRubroModal(null);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando rubro.");
    } finally {
      setSavingRubro(false);
    }
  };

  const openLinksPlanModal = (u: AdminUser) => {
    const lp = u.linkPages?.[0];
    setSelectedLinksPlan((lp?.plan as LinksPlanType) ?? "FREE");
    setSelectedLinksExpiry(lp?.planExpiresAt ? lp.planExpiresAt.slice(0, 10) : "");
    setLinksPlanModal(u);
  };

  const handleSaveLinksPlan = async () => {
    if (!linksPlanModal) return;
    try {
      setSavingLinksPlan(true);
      await adminSetUserLinksPlan(linksPlanModal.id, selectedLinksPlan, selectedLinksExpiry || null);
      notify.success("Plan de Links actualizado");
      setLinksPlanModal(null);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando plan de Links.");
    } finally {
      setSavingLinksPlan(false);
    }
  };

  const openAlertModal = (u: AdminUser) => {
    const biz = u.businesses?.[0];
    setAlertEnabled(biz?.paymentAlertEnabled ?? false);
    // Calcula días restantes si ya hay fecha seteada
    if (biz?.paymentDueDate) {
      const days = Math.ceil((new Date(biz.paymentDueDate).getTime() - Date.now()) / 86400000);
      setAlertDays(String(Math.max(1, days)));
    } else {
      setAlertDays("7");
    }
    setAlertModal(u);
  };

  const handleSaveAlert = async () => {
    if (!alertModal) return;
    const days = parseInt(alertDays, 10);
    if (isNaN(days) || days < 1) return notify.error("Ingresá una cantidad de días válida.");
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + days);
    try {
      setSavingAlert(true);
      await adminSetPaymentAlert(alertModal.id, alertEnabled, alertEnabled ? dueDate.toISOString() : null);
      notify.success(alertEnabled ? "Alerta activada" : "Alerta desactivada");
      setAlertModal(null);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando alerta.");
    } finally {
      setSavingAlert(false);
    }
  };

  const handleSaveEmail = async () => {
    if (!emailModal) return;
    if (!newEmail.includes("@")) return notify.error("Email inválido.");
    try {
      setSavingEmail(true);
      await adminUpdateUserEmail(emailModal.id, newEmail.trim());
      notify.success("Email actualizado");
      setEmailModal(null);
      setNewEmail("");
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando email.");
    } finally {
      setSavingEmail(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteModal) return;
    try {
      setDeleting(true);
      await adminDeleteUser(deleteModal.id);
      notify.success("Usuario eliminado");
      setDeleteModal(null);
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error eliminando usuario.");
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkSetupPaid = async (u: AdminUser) => {
    try {
      await adminMarkSetupFeePaid(u.id);
      notify.success("Setup fee marcado como cobrado");
      await refresh();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando setup fee.");
    }
  };

  const handleSavePassword = async () => {
    if (!pwModal) return;
    if (newPassword.length < 6) return notify.error("Mínimo 6 caracteres.");
    try {
      setSavingPw(true);
      await adminSetUserPassword(pwModal.id, newPassword);
      notify.success("Contraseña actualizada");
      setPwModal(null);
      setNewPassword("");
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error actualizando contraseña.");
    } finally {
      setSavingPw(false);
    }
  };

  if (!me) return null;
  if (me.role !== "SUPERADMIN") return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
      <p>No tenés permisos para ver Admin. <Link className="text-indigo-400 underline" href="/dashboard">Volver</Link></p>
    </div>
  );

  // --- Design tokens ---
  const cardCls = isLight
    ? "rounded-2xl border border-slate-200 bg-white shadow-sm"
    : "rounded-2xl border border-slate-800/80 bg-slate-950/50";

  const inputCls = isLight
    ? "w-full rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-400"
    : "w-full rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-500";

  const labelCls = isLight ? "block text-xs font-medium text-slate-500 mb-1" : "block text-xs font-medium text-slate-400 mb-1";

  const thCls = isLight
    ? "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
    : "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-400";

  const tdCls = isLight ? "px-4 py-3.5" : "px-4 py-3.5";

  const rowCls = isLight
    ? "border-b border-slate-100 hover:bg-slate-50/70 transition-colors"
    : "border-b border-slate-800/60 hover:bg-slate-900/40 transition-colors";

  const planBadge = (plan: PlanType) => {
    const c = isLight ? PLAN_COLORS_LIGHT[plan] : PLAN_COLORS[plan];
    return `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${c.badge}`;
  };

  const modalCls = isLight
    ? "relative rounded-2xl p-6 w-full max-w-md mx-4 border bg-white border-slate-200 shadow-xl"
    : "relative rounded-2xl p-6 w-full max-w-md mx-4 border bg-slate-950 border-slate-800";

  const planCardCls = (p: PlanType) => {
    const selected = selectedPlan === p;
    if (isLight) {
      return selected
        ? "cursor-pointer rounded-xl border-2 border-indigo-500 bg-indigo-50 p-3 transition-all"
        : "cursor-pointer rounded-xl border-2 border-slate-200 bg-slate-50 p-3 transition-all hover:border-slate-300";
    }
    return selected
      ? "cursor-pointer rounded-xl border-2 border-indigo-500 bg-indigo-950/30 p-3 transition-all"
      : "cursor-pointer rounded-xl border-2 border-slate-800 bg-slate-900/50 p-3 transition-all hover:border-slate-700";
  };

  const clientUsers = users.filter(u => u.role === "CLIENT_OWNER");
  const superadmins = users.filter(u => u.role === "SUPERADMIN");

  return (
    <PageShell>
      <PageHeader
        title="Admin"
        subtitle={`${clientUsers.length} clientes · ${superadmins.length} admins`}
        user={{ name: me.name, email: me.email }}
        onLogout={handleLogout}
      />

      <main className="space-y-6">

        {/* Barra superior */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Link
            href="/dashboard"
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
              isLight
                ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-sm"
                : "border-slate-700/60 bg-slate-900/60 text-slate-300 hover:bg-slate-800/60"
            }`}
          >
            ← Dashboard
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                isLight
                  ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-sm"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              Recargar
            </button>
            <button
              onClick={() => setShowCreate(v => !v)}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition-colors"
            >
              {showCreate ? "Cancelar" : "+ Nuevo usuario"}
            </button>
          </div>
        </div>

        {/* Formulario crear usuario */}
        {showCreate && (
          <div className={cardCls + " p-5"}>
            <h2 className={`text-sm font-semibold mb-4 ${isLight ? "text-slate-800" : "text-slate-100"}`}>
              Crear nuevo usuario
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Nombre</label>
                <input className={inputCls} placeholder="Nombre completo" value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Email</label>
                <input className={inputCls} placeholder="email@ejemplo.com" value={email} onChange={e => setEmail(e.target.value)} />
                {!emailOk && email.trim() && <p className="text-xs text-red-400 mt-1">Email inválido</p>}
              </div>
              <div>
                <label className={labelCls}>Contraseña</label>
                <div className="relative">
                  <input
                    type={showCreatePassword ? "text" : "password"}
                    className={inputCls + " pr-10"}
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300 text-xs"
                    tabIndex={-1}
                  >
                    {showCreatePassword ? "Ocultar" : "Ver"}
                  </button>
                </div>
                {!passwordOk && password.trim() && <p className="text-xs text-red-400 mt-1">Mínimo 6 caracteres</p>}
              </div>
              <div>
                <label className={labelCls}>Rol</label>
                <select
                  className={inputCls}
                  value={role}
                  onChange={e => setRole(e.target.value as "CLIENT_OWNER" | "SUPERADMIN")}
                  disabled={isDemo}
                >
                  <option value="CLIENT_OWNER">Cliente</option>
                  <option value="SUPERADMIN">Superadmin</option>
                </select>
              </div>
            </div>

            {/* Toggle demo */}
            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsDemo(v => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${isDemo ? "bg-amber-500" : isLight ? "bg-slate-300" : "bg-slate-700"}`}
              >
                <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${isDemo ? "translate-x-4" : "translate-x-0"}`} />
              </button>
              <span className={`text-sm ${isLight ? "text-slate-700" : "text-slate-300"}`}>
                Es cuenta demo
              </span>
              {isDemo && (
                <span className="rounded-full border border-amber-700/50 bg-amber-950/30 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  PREMIUM · 10 días · auto-elimina
                </span>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={handleCreate}
                disabled={creating || !canCreate}
                className={`rounded-xl disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white transition-colors ${isDemo ? "bg-amber-600 hover:bg-amber-500" : "bg-indigo-600 hover:bg-indigo-500"}`}
              >
                {creating ? "Creando..." : isDemo ? "Crear demo" : "Crear usuario"}
              </button>
            </div>
          </div>
        )}

        {/* Stats rápidas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(["BASICO","PROFESIONAL","PREMIUM"] as PlanType[]).map(p => {
            const count = clientUsers.filter(u => (u.businesses?.[0]?.plan ?? "BASICO") === p).length;
            const c = isLight ? PLAN_COLORS_LIGHT[p] : PLAN_COLORS[p];
            return (
              <div key={p} className={`${cardCls} p-4`}>
                <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-slate-100"}`}>{count}</div>
                <div className={`text-xs font-medium mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>{PLAN_COLORS[p].label}</div>
                <div className={`mt-2 h-1 rounded-full ${c.dot} opacity-70`} />
              </div>
            );
          })}
          <div className={`${cardCls} p-4`}>
            <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-slate-100"}`}>{clientUsers.length}</div>
            <div className={`text-xs font-medium mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>Total clientes</div>
            <div className={`mt-2 h-1 rounded-full ${isLight ? "bg-emerald-400" : "bg-emerald-500"} opacity-70`} />
          </div>
        </div>

        {/* Tabla de usuarios */}
        <div className={cardCls + " overflow-hidden"}>
          <div className={`border-b px-4 py-3.5 ${isLight ? "border-slate-200" : "border-slate-800"}`}>
            <h2 className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>Clientes</h2>
          </div>

          {loading ? (
            <div className="px-4 py-8 text-center">
              <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>Cargando...</p>
            </div>
          ) : clientUsers.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className={`text-sm ${isLight ? "text-slate-500" : "text-slate-400"}`}>No hay clientes aún.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className={isLight ? "bg-slate-50/80" : "bg-slate-900/60"}>
                  <tr>
                    <th className={thCls}>Usuario</th>
                    <th className={thCls}>Plan</th>
                    <th className={thCls}>Suscripción</th>
                    <th className={thCls}>Vencimiento</th>
                    <th className={thCls}>Estado</th>
                    <th className={thCls + " text-right"}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {clientUsers.map(u => {
                    const biz = u.businesses?.[0];
                    const plan = (biz?.plan as PlanType) ?? "BASICO";
                    const expiry = biz?.planExpiresAt;
                    const isExpired = expiry ? new Date(expiry) < new Date() : false;

                    return (
                      <tr key={u.id} className={rowCls}>
                        <td className={tdCls}>
                          <div className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>{u.name}</div>
                          <div className={`text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>{u.email}</div>
                          {biz && (
                            <div className={`text-xs mt-0.5 ${isLight ? "text-slate-400" : "text-slate-500"}`}>{biz.name}</div>
                          )}
                        </td>
                        <td className={tdCls}>
                          <span className={planBadge(plan)}>
                            <span className={`h-1.5 w-1.5 rounded-full ${isLight ? PLAN_COLORS_LIGHT[plan].dot : PLAN_COLORS[plan].dot}`} />
                            {PLAN_COLORS[plan].label}
                          </span>
                        </td>
                        {/* Suscripción */}
                        <td className={tdCls}>
                          <div className="flex flex-col gap-1">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold w-fit ${
                              biz?.isActive
                                ? isLight ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-emerald-800 bg-emerald-950/40 text-emerald-200"
                                : isLight ? "border-red-300 bg-red-50 text-red-600" : "border-red-800/60 bg-red-950/30 text-red-300"
                            }`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${biz?.isActive ? "bg-emerald-400" : "bg-red-400"}`} />
                              {biz?.isActive ? "Activa" : "Inactiva"}
                            </span>
                            {biz?.setupFeePaid === false && (
                              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs w-fit ${
                                isLight ? "border-amber-300 bg-amber-50 text-amber-700" : "border-amber-700/50 bg-amber-950/30 text-amber-300"
                              }`}>
                                ⚒ Setup pendiente
                              </span>
                            )}
                          </div>
                        </td>
                        <td className={tdCls}>
                          {expiry ? (
                            <span className={`text-xs ${isExpired ? "text-red-400" : isLight ? "text-slate-600" : "text-slate-300"}`}>
                              {isExpired ? "Vencido · " : ""}{new Date(expiry).toLocaleDateString("es-AR")}
                            </span>
                          ) : (
                            <span className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>Sin vencimiento</span>
                          )}
                        </td>
                        <td className={tdCls}>
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            u.status === "ACTIVE"
                              ? isLight
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                : "border-emerald-800 bg-emerald-950/40 text-emerald-200"
                              : isLight
                                ? "border-slate-300 bg-slate-100 text-slate-500"
                                : "border-slate-700 bg-slate-900/60 text-slate-400"
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${u.status === "ACTIVE" ? "bg-emerald-400" : "bg-slate-500"}`} />
                            {u.status === "ACTIVE" ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td className={tdCls}>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openPlanModal(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLight
                                  ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                  : "border-indigo-700/50 bg-indigo-950/30 text-indigo-300 hover:bg-indigo-950/60"
                              }`}
                              title={`Plan Menú: ${u.businesses?.[0]?.plan ?? "—"}`}
                            >
                              Plan Menú
                            </button>
                            {u.businesses?.[0] && (
                              <button
                                onClick={() => openRubroModal(u)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isLight
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    : "border-emerald-700/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"
                                }`}
                                title={`Rubro: ${BUSINESS_TYPE_LABELS[(u.businesses[0].businessType as BusinessType) ?? "GASTRO"]}`}
                              >
                                {BUSINESS_TYPE_EMOJI[(u.businesses[0].businessType as BusinessType) ?? "GASTRO"]} Rubro
                              </button>
                            )}
                            <button
                              onClick={() => openLinksPlanModal(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                u.linkPages?.[0]
                                  ? isLight
                                    ? "border-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100"
                                    : "border-violet-700/50 bg-violet-950/30 text-violet-300 hover:bg-violet-950/60"
                                  : isLight
                                    ? "border-slate-300 bg-slate-50 text-slate-400 hover:bg-slate-100"
                                    : "border-slate-700/50 bg-slate-900/40 text-slate-500 hover:bg-slate-800/60"
                              }`}
                              title={u.linkPages?.[0] ? `Plan Links: ${u.linkPages[0].plan}` : "Sin LinkPage"}
                              disabled={!u.linkPages?.[0]}
                            >
                              Plan Links{u.linkPages?.[0] ? ` (${LINKS_PLAN_COLORS[u.linkPages[0].plan].label})` : ""}
                            </button>
                            <button
                              onClick={() => openAlertModal(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                u.businesses?.[0]?.paymentAlertEnabled
                                  ? isLight
                                    ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                    : "border-amber-700/50 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                                  : isLight
                                    ? "border-slate-300 bg-slate-50 text-slate-500 hover:bg-slate-100"
                                    : "border-slate-700/50 bg-slate-900/40 text-slate-400 hover:bg-slate-800/60"
                              }`}
                              title={u.businesses?.[0]?.paymentAlertEnabled ? "Alerta activa" : "Sin alerta"}
                            >
                              {u.businesses?.[0]?.paymentAlertEnabled ? "⚠ Alerta" : "Alerta"}
                            </button>
                            <button
                              onClick={() => { setPwModal(u); setNewPassword(""); }}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLight
                                  ? "border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                  : "border-slate-700/50 bg-slate-900/40 text-slate-300 hover:bg-slate-800/60"
                              }`}
                            >
                              Contraseña
                            </button>
                            <button
                              onClick={() => { setEmailModal(u); setNewEmail(u.email); }}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLight
                                  ? "border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"
                                  : "border-slate-700/50 bg-slate-900/40 text-slate-300 hover:bg-slate-800/60"
                              }`}
                            >
                              Email
                            </button>
                            {u.businesses?.[0] && (
                            <button
                              onClick={() => toggleBusinessActive(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                u.businesses[0].isActive
                                  ? isLight
                                    ? "border-orange-300 bg-orange-50 text-orange-600 hover:bg-orange-100"
                                    : "border-orange-700/50 bg-orange-950/30 text-orange-300 hover:bg-orange-950/60"
                                  : isLight
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    : "border-emerald-800 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-950/60"
                              }`}
                            >
                              {u.businesses[0].isActive ? "Desactivar" : "Activar sus."}
                            </button>
                            )}
                            {u.businesses?.[0]?.setupFeePaid === false && (
                            <button
                              onClick={() => handleMarkSetupPaid(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLight
                                  ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                  : "border-amber-700/50 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                              }`}
                              title="Marcar setup fee como cobrado"
                            >
                              ⚒ Cobrado
                            </button>
                            )}
                            <button
                              onClick={() => toggleStatus(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                u.status === "ACTIVE"
                                  ? isLight
                                    ? "border-red-300 bg-red-50 text-red-600 hover:bg-red-100"
                                    : "border-red-800/60 bg-red-950/30 text-red-300 hover:bg-red-950/60"
                                  : isLight
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    : "border-emerald-800 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-950/60"
                              }`}
                            >
                              {u.status === "ACTIVE" ? "Desactivar" : "Activar"}
                            </button>
                            <button
                              onClick={() => setDeleteModal(u)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLight
                                  ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                                  : "border-red-900/60 bg-red-950/20 text-red-400 hover:bg-red-950/50"
                              }`}
                              title="Eliminar usuario permanentemente"
                            >
                              🗑
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Superadmins (compacto) */}
        {superadmins.length > 0 && (
          <div className={cardCls + " p-4"}>
            <h2 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Superadmins
            </h2>
            <div className="space-y-2">
              {superadmins.map(u => (
                <div key={u.id} className="flex items-center justify-between gap-2">
                  <div>
                    <span className={`text-sm font-medium ${isLight ? "text-slate-700" : "text-slate-200"}`}>{u.name}</span>
                    <span className={`text-xs ml-2 ${isLight ? "text-slate-400" : "text-slate-500"}`}>{u.email}</span>
                  </div>
                  <span className={`text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>{u.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Modal eliminar usuario */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
          <div className={modalCls + " border-red-800/60"}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-xl shrink-0">
                🗑
              </div>
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Eliminar usuario
                </h3>
                <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  Esta acción es permanente e irreversible
                </p>
              </div>
            </div>

            <div className={`rounded-xl border px-4 py-3 mb-5 ${isLight ? "border-red-200 bg-red-50" : "border-red-900/50 bg-red-950/30"}`}>
              <p className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                {deleteModal.name}
              </p>
              <p className={`text-xs mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                {deleteModal.email}
              </p>
              {deleteModal.businesses?.[0] && (
                <p className={`text-xs mt-1 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  Negocio: {deleteModal.businesses[0].name}
                </p>
              )}
            </div>

            <p className={`text-xs mb-5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Se eliminarán permanentemente: el usuario, su negocio, todos sus productos, categorías, órdenes y datos asociados.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setDeleteModal(null)}
                className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                  isLight ? "border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700" : "border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteUser}
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition"
              >
                {deleting ? "Eliminando..." : "Eliminar definitivamente"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal cambio de plan */}
      {planModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            {/* Header */}
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Cambiar plan
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {planModal.name}
                </p>
              </div>
              <button
                onClick={() => setPlanModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            {/* Selección de plan */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              {(["BASICO","PROFESIONAL","PREMIUM"] as PlanType[]).map(p => (
                <div
                  key={p}
                  className={planCardCls(p)}
                  onClick={() => setSelectedPlan(p)}
                >
                  <div className={`text-xs font-bold mb-1.5 ${
                    selectedPlan === p
                      ? isLight ? "text-indigo-700" : "text-indigo-300"
                      : isLight ? "text-slate-600" : "text-slate-300"
                  }`}>
                    {PLAN_COLORS[p].label}
                  </div>
                  <div className={`space-y-0.5`}>
                    {[
                      { label: `${PLAN_LIMITS[p].maxProducts ?? "∞"} productos`, ok: true },
                      { label: "Imágenes", ok: PLAN_LIMITS[p].hasImages },
                      { label: "Destacados", ok: PLAN_LIMITS[p].hasFeatured },
                      { label: "Editor masivo", ok: PLAN_LIMITS[p].hasBulkEditor },
                    ].map(f => (
                      <div key={f.label} className="flex items-center gap-1">
                        <span className={`text-xs ${f.ok ? "text-emerald-500" : isLight ? "text-slate-300" : "text-slate-600"}`}>
                          {f.ok ? "✓" : "✗"}
                        </span>
                        <span className={`text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>{f.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Fecha de vencimiento */}
            <div className="mb-5">
              <label className={labelCls}>Vencimiento (opcional)</label>
              <input
                type="date"
                className={inputCls}
                value={selectedExpiry}
                onChange={e => setSelectedExpiry(e.target.value)}
              />
              <p className={`text-xs mt-1 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                Dejá vacío si no tiene fecha de vencimiento.
              </p>
            </div>

            {/* Acciones */}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPlanModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight
                    ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSavePlan}
                disabled={savingPlan}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingPlan ? "Guardando..." : "Guardar plan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal cambio de plan Nuvio Links */}
      {linksPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Cambiar plan Links
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {linksPlanModal.name}
                  {linksPlanModal.linkPages?.[0]?.slug && (
                    <span className={`ml-2 font-mono text-xs ${isLight ? "text-slate-400" : "text-slate-500"}`}>/l/{linksPlanModal.linkPages[0].slug}</span>
                  )}
                </p>
              </div>
              <button
                onClick={() => setLinksPlanModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-5">
              {(["FREE","PRO","BUSINESS"] as LinksPlanType[]).map(p => (
                <div
                  key={p}
                  onClick={() => setSelectedLinksPlan(p)}
                  className={`cursor-pointer rounded-xl border p-3 transition-all ${
                    selectedLinksPlan === p
                      ? isLight
                        ? "border-violet-500 bg-violet-50 ring-2 ring-violet-500/20"
                        : "border-violet-500 bg-violet-950/40 ring-2 ring-violet-500/20"
                      : isLight
                        ? "border-slate-200 bg-white hover:border-slate-300"
                        : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                  }`}
                >
                  <div className={`text-xs font-bold mb-1.5 ${
                    selectedLinksPlan === p
                      ? isLight ? "text-violet-700" : "text-violet-300"
                      : isLight ? "text-slate-600" : "text-slate-300"
                  }`}>
                    {LINKS_PLAN_COLORS[p].label}
                  </div>
                  <p className={`text-xs leading-snug ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                    {p === "FREE" && "Gratis · hasta 5 bloques · marca Nuvio"}
                    {p === "PRO" && "Bloques ilimitados · temas · embeds · analytics"}
                    {p === "BUSINESS" && "Todo PRO · sin marca · soporte prioritario"}
                  </p>
                </div>
              ))}
            </div>

            <div className="mb-5">
              <label className={labelCls}>Vencimiento (opcional)</label>
              <input
                type="date"
                className={inputCls}
                value={selectedLinksExpiry}
                onChange={e => setSelectedLinksExpiry(e.target.value)}
              />
              <p className={`text-xs mt-1 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                Dejá vacío si no tiene fecha de vencimiento. Si elegís FREE, la página queda activa sin cobro MP.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setLinksPlanModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight
                    ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveLinksPlan}
                disabled={savingLinksPlan}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingLinksPlan ? "Guardando..." : "Guardar plan Links"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal cambio de rubro */}
      {rubroModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Rubro del negocio
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {rubroModal.name}
                </p>
              </div>
              <button
                onClick={() => setRubroModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-5">
              {ALL_BUSINESS_TYPES.map((t) => {
                const active = selectedRubro === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedRubro(t)}
                    className={`rounded-xl border px-3 py-3 text-left transition-all ${
                      active
                        ? isLight
                          ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20"
                          : "border-emerald-500 bg-emerald-950/40 ring-2 ring-emerald-500/20"
                        : isLight
                          ? "border-slate-200 bg-white hover:border-slate-300"
                          : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{BUSINESS_TYPE_EMOJI[t]}</span>
                      <span className={`text-xs font-semibold ${
                        active
                          ? isLight ? "text-emerald-700" : "text-emerald-300"
                          : isLight ? "text-slate-700" : "text-slate-200"
                      }`}>
                        {BUSINESS_TYPE_LABELS[t]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <p className={`text-xs mb-5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Cambia etiquetas sugeridas en productos y cómo responde el asistente virtual. No borra productos ni categorías.
            </p>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRubroModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight
                    ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveRubro}
                disabled={savingRubro}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingRubro ? "Guardando..." : "Guardar rubro"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal alerta de pago */}
      {alertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Alerta de pago
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {alertModal.name}
                </p>
              </div>
              <button
                onClick={() => setAlertModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            {/* Toggle activar/desactivar */}
            <div className={`flex items-center justify-between rounded-xl border p-4 mb-4 ${
              isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"
            }`}>
              <div>
                <div className={`text-sm font-semibold ${isLight ? "text-slate-700" : "text-slate-200"}`}>
                  Mostrar alerta al usuario
                </div>
                <div className={`text-xs mt-0.5 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  Aparece como popup al entrar al dashboard
                </div>
              </div>
              <button
                onClick={() => setAlertEnabled(v => !v)}
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  alertEnabled ? "bg-amber-500" : isLight ? "bg-slate-300" : "bg-slate-700"
                }`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  alertEnabled ? "left-5" : "left-0.5"
                }`} />
              </button>
            </div>

            {/* Días hasta vencimiento */}
            {alertEnabled && (
              <div className="mb-5">
                <label className={labelCls}>Días hasta vencimiento del acceso</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="365"
                    className={inputCls}
                    value={alertDays}
                    onChange={e => setAlertDays(e.target.value)}
                  />
                  <span className={`text-sm shrink-0 ${isLight ? "text-slate-500" : "text-slate-400"}`}>días</span>
                </div>
                <p className={`text-xs mt-1.5 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                  El popup le mostrará al usuario que tiene <strong>{alertDays || "?"}</strong> día{alertDays === "1" ? "" : "s"} para regularizar su pago antes de que se deshabilite su cuenta.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAlertModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight ? "border-slate-200 text-slate-600 hover:bg-slate-50" : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveAlert}
                disabled={savingAlert}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingAlert ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal cambio de email */}
      {emailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Cambiar email
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {emailModal.name} · {emailModal.email}
                </p>
              </div>
              <button
                onClick={() => setEmailModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            <div className="mb-5">
              <label className={labelCls}>Nuevo email</label>
              <input
                type="email"
                className={inputCls}
                placeholder="nuevo@email.com"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEmailModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight
                    ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveEmail}
                disabled={savingEmail || !newEmail.includes("@")}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingEmail ? "Guardando..." : "Guardar email"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal cambio de contraseña */}
      {pwModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
                  Cambiar contraseña
                </h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {pwModal.name} · {pwModal.email}
                </p>
              </div>
              <button
                onClick={() => setPwModal(null)}
                className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}
              >
                ✕
              </button>
            </div>

            <div className="mb-5">
              <label className={labelCls}>Nueva contraseña</label>
              <input
                type="password"
                className={inputCls}
                placeholder="Mínimo 6 caracteres"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                autoFocus
              />
              {newPassword.length > 0 && newPassword.length < 6 && (
                <p className="text-xs text-red-400 mt-1">Mínimo 6 caracteres.</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPwModal(null)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                  isLight
                    ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Cancelar
              </button>
              <button
                onClick={handleSavePassword}
                disabled={savingPw || newPassword.length < 6}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {savingPw ? "Guardando..." : "Guardar contraseña"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
