"use client";

import { useState } from "react";
import { useTranslation } from "@/context/LanguageContext";

type Theme = "dark" | "light";

const NAV = [
  { href: "intro",      icon: "🚀", labelKey: "manual.nav_intro" },
  { href: "rubros",     icon: "🏪", labelKey: "manual.nav_rubros" },
  { href: "login",      icon: "🔐", labelKey: "manual.nav_login" },
  { href: "dashboard",  icon: "🏠", labelKey: "manual.nav_dashboard" },
  { href: "productos",  icon: "📦", labelKey: "manual.nav_productos" },
  { href: "variantes",  icon: "🔀", labelKey: "manual.nav_variantes" },
  { href: "categorias", icon: "🏷️", labelKey: "manual.nav_categorias" },
  { href: "editor",     icon: "📝", labelKey: "manual.nav_editor" },
  { href: "sabores",    icon: "🍦", labelKey: "manual.nav_sabores" },
  { href: "ia",         icon: "🤖", labelKey: "manual.nav_ia" },
  { href: "configurar", icon: "🎨", labelKey: "manual.nav_configurar" },
  { href: "promociones",icon: "🎁", labelKey: "manual.nav_promociones" },
  { href: "pedidos",    icon: "📋", labelKey: "manual.nav_pedidos" },
  { href: "qr",         icon: "📱", labelKey: "manual.nav_qr" },
  { href: "cuenta",     icon: "⚙️", labelKey: "manual.nav_cuenta" },
  { href: "analitica",  icon: "📊", labelKey: "manual.nav_analitica" },
  { href: "publico",    icon: "🍽️", labelKey: "manual.nav_publico" },
  { href: "carrito",    icon: "🛒", labelKey: "manual.nav_carrito" },
  { href: "faq",        icon: "❓", labelKey: "manual.nav_faq" },
];

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function ManualPage() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>("dark");

  const dark = theme === "dark";

  const bg       = dark ? "bg-[#0B0E14]"   : "bg-slate-50";
  const sidebar  = dark ? "bg-[#080A0F] border-slate-800" : "bg-white border-slate-200";
  const card     = dark ? "bg-[#151A27] border-slate-800" : "bg-white border-slate-200";
  const cardAlt  = dark ? "bg-[#1A2132]"   : "bg-slate-100";
  const text     = dark ? "text-slate-100"  : "text-slate-900";
  const muted    = dark ? "text-slate-400"  : "text-slate-500";
  const divider  = dark ? "border-slate-800" : "border-slate-200";
  const navLink  = dark
    ? "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
  const stepBorder = dark ? "border-slate-700" : "border-slate-300";
  const codeBg  = dark ? "bg-slate-900 text-slate-300 border-slate-700" : "bg-slate-100 text-slate-700 border-slate-300";
  const waBg    = dark ? "bg-emerald-950/40 border-emerald-800/40 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-800";
  const tipBg   = dark ? "bg-indigo-950/40 border-indigo-800/40" : "bg-indigo-50 border-indigo-200";
  const warnBg  = dark ? "bg-amber-950/30 border-amber-800/40" : "bg-amber-50 border-amber-200";

  const SectionTitle = ({ n, icon, title, sub }: { n: number; icon: string; title: string; sub: string }) => (
    <div className="flex items-center gap-4 mb-6">
      <div className={`w-10 h-10 rounded-xl border ${card} flex items-center justify-center text-indigo-400 font-bold text-sm shrink-0`}>
        {n}
      </div>
      <div>
        <h2 className={`text-xl font-bold ${text}`}>{icon} {title}</h2>
        <p className={`text-xs mt-0.5 ${muted}`}>{sub}</p>
      </div>
    </div>
  );

  const Tip = ({ children }: { children: React.ReactNode }) => (
    <div className={`p-4 rounded-xl border ${tipBg} flex items-start gap-3 mt-4`}>
      <span className="text-lg shrink-0">💡</span>
      <p className={`text-sm ${muted}`}>{children}</p>
    </div>
  );

  const Warn = ({ children }: { children: React.ReactNode }) => (
    <div className={`p-4 rounded-xl border ${warnBg} flex items-start gap-3 mt-4`}>
      <span className="text-amber-400 text-lg shrink-0">⚠️</span>
      <p className={`text-sm ${muted}`}>{children}</p>
    </div>
  );

  const Steps = ({ items }: { items: React.ReactNode[] }) => (
    <ol className={`border-l-2 ${stepBorder} ml-3 space-y-3`}>
      {items.map((item, i) => (
        <li key={i} className="relative pl-7">
          <span className="absolute -left-3.25 top-0 w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
            {i + 1}
          </span>
          <div className={`text-sm pt-0.5 ${muted}`}>{item}</div>
        </li>
      ))}
    </ol>
  );

  const Row = ({ label, desc }: { label: string; desc: string }) => (
    <tr className={`border-b ${divider} last:border-0`}>
      <td className={`px-4 py-3 text-sm font-medium ${text} whitespace-nowrap`}>{label}</td>
      <td className={`px-4 py-3 text-sm ${muted}`}>{desc}</td>
    </tr>
  );

  return (
    <div className={`min-h-screen flex ${bg} transition-colors duration-200`}>

      {/* ── Sidebar ── */}
      <aside className={`hidden lg:flex flex-col fixed inset-y-0 left-0 w-60 border-r ${sidebar} z-10`}>
        {/* Brand */}
        <div className={`px-5 py-5 border-b ${divider}`}>
          <img
            src="/nuvio-logo-full.png"
            alt="Nuvio"
            className={`h-9 w-auto object-contain ${dark ? "invert" : ""}`}
          />
          <p className={`text-xs mt-2 font-semibold uppercase tracking-widest ${muted}`}>{t("manual.sidebar_title")}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.map(({ href, icon, labelKey }) => (
            <button
              key={href}
              onClick={() => scrollTo(href)}
              className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${navLink}`}
            >
              <span>{icon}</span>
              <span>{t(labelKey)}</span>
            </button>
          ))}
        </nav>

        {/* Actions */}
        <div className={`px-3 py-4 border-t ${divider} space-y-2`}>
          <button
            onClick={() => setTheme(dark ? "light" : "dark")}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border ${dark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-300 text-slate-600 hover:bg-slate-100"} text-sm font-medium transition-all`}
          >
            <span>{dark ? "☀️" : "🌙"}</span>
            {dark ? t("manual.light_mode") : t("manual.dark_mode")}
          </button>
          <button
            onClick={() => window.print()}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all"
          >
            <span>🖨️</span>
            {t("manual.save_pdf")}
          </button>
        </div>
      </aside>

      {/* ── Content ── */}
      <main className="flex-1 lg:ml-60 px-6 md:px-12 py-10 max-w-4xl">

        {/* Mobile header */}
        <div className={`lg:hidden flex items-center justify-between mb-8 pb-4 border-b ${divider}`}>
          <img src="/nuvio-logo-full.png" alt="Nuvio" className={`h-8 w-auto object-contain ${dark ? "invert" : ""}`} />
          <div className="flex gap-2">
            <button onClick={() => setTheme(dark ? "light" : "dark")} className={`px-3 py-2 rounded-lg border text-sm ${dark ? "border-slate-700 text-slate-300" : "border-slate-300 text-slate-600"}`}>
              {dark ? "☀️" : "🌙"}
            </button>
            <button onClick={() => window.print()} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm">🖨️</button>
          </div>
        </div>

        {/* Cover */}
        <header className={`rounded-2xl p-10 mb-14 border ${dark ? "bg-linear-to-br from-indigo-950/60 to-slate-900 border-indigo-900/40" : "bg-linear-to-br from-indigo-50 to-white border-indigo-100"}`}>
          <span className={`inline-block text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full mb-5 ${dark ? "bg-indigo-900/60 text-indigo-300" : "bg-indigo-100 text-indigo-600"}`}>
            {t("manual.version_badge")}
          </span>
          <h1 className={`text-4xl font-extrabold mb-3 tracking-tight ${text}`}>{t("manual.header_title")}</h1>
          <p className={`text-base ${muted} max-w-lg`}>{t("manual.header_subtitle")}</p>
          <div className={`mt-6 flex items-center gap-2 text-sm ${muted}`}>
            <span>💡</span>
            <span>{t("manual.header_tip_1")} <strong className={text}>Ctrl+P</strong> {t("manual.header_tip_2")}</span>
          </div>
        </header>

        <div className="space-y-16">

          {/* ── 1. INTRO ── */}
          <section id="intro">
            <SectionTitle n={1} icon="🚀" title={t("manual.s1_title")} sub={t("manual.s1_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              <strong className={text}>Nuvio</strong> {t("manual.s1_body_1")} <strong className={text}>{t("manual.s1_body_bold")}</strong>. {t("manual.s1_body_2")}
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ["📱", "manual.s1_card1_title", "manual.s1_card1_desc"],
                ["💬", "manual.s1_card2_title", "manual.s1_card2_desc"],
                ["⚡", "manual.s1_card3_title", "manual.s1_card3_desc"],
                ["📊", "manual.s1_card4_title", "manual.s1_card4_desc"],
              ].map(([icon, titleKey, descKey]) => (
                <div key={titleKey} className={`rounded-xl border ${card} p-5`}>
                  <div className="text-2xl mb-2">{icon}</div>
                  <h4 className={`font-semibold mb-1 ${text}`}>{t(titleKey)}</h4>
                  <p className={`text-sm ${muted}`}>{t(descKey)}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── 2. RUBROS ── */}
          <section id="rubros">
            <SectionTitle n={2} icon="🏪" title={t("manual.s2_title")} sub={t("manual.s2_sub")} />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s2_body_1")} <strong className={text}>{t("manual.s2_body_bold1")}</strong>, {t("manual.s2_body_2")} <strong className={text}>{t("manual.s2_body_bold2")}</strong> {t("manual.s2_body_3")}
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden mb-5`}>
              <table className="w-full text-sm">
                <thead className={`border-b ${divider} ${cardAlt}`}>
                  <tr>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s2_th_type")}</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s2_th_menu")}</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s2_th_assistant")}</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s2_th_labels")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["manual.s2_row1_type", "manual.s2_row1_menu", "manual.s2_row1_assistant", "manual.s2_row1_labels"],
                    ["manual.s2_row2_type", "manual.s2_row2_menu", "manual.s2_row2_assistant", "manual.s2_row2_labels"],
                    ["manual.s2_row3_type", "manual.s2_row3_menu", "manual.s2_row3_assistant", "manual.s2_row3_labels"],
                    ["manual.s2_row4_type", "manual.s2_row4_menu", "manual.s2_row4_assistant", "manual.s2_row4_labels"],
                    ["manual.s2_row5_type", "manual.s2_row5_menu", "manual.s2_row5_assistant", "manual.s2_row5_labels"],
                    ["manual.s2_row6_type", "manual.s2_row6_menu", "manual.s2_row6_assistant", "manual.s2_row6_labels"],
                  ].map(([rubro, catalog, assistant, labels]) => (
                    <tr key={rubro} className={`border-b ${divider} last:border-0`}>
                      <td className={`px-4 py-3 text-sm font-medium ${text} whitespace-nowrap`}>{t(rubro)}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{t(catalog)}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{t(assistant)}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{t(labels)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>{t("manual.s2_box1_title")}</h4>
                <ul className={`text-sm space-y-1.5 ${muted}`}>
                  <li>• <strong className={text}>{t("manual.s2_box1_item1_bold")}</strong>: {t("manual.s2_box1_item1_body")}</li>
                  <li>• <strong className={text}>{t("manual.s2_box1_item2_bold")}</strong>: {t("manual.s2_box1_item2_body")}</li>
                  <li>• <strong className={text}>{t("manual.s2_box1_item3_bold")}</strong>: {t("manual.s2_box1_item3_body")}</li>
                  <li>• <strong className={text}>{t("manual.s2_box1_item4_bold")}</strong>: {t("manual.s2_box1_item4_body")}</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>{t("manual.s2_box2_title")}</h4>
                <ul className={`text-sm space-y-1.5 ${muted}`}>
                  <li>• <strong className={text}>{t("manual.s2_box2_item1_bold")}</strong>: {t("manual.s2_box2_item1_body")}</li>
                  <li>• <strong className={text}>{t("manual.s2_box2_item2_bold")}</strong>: {t("manual.s2_box2_item2_body")}</li>
                  <li>• <strong className={text}>{t("manual.s2_box2_item3_bold")}</strong>: {t("manual.s2_box2_item3_body")}</li>
                </ul>
              </div>
            </div>
            <Tip>{t("manual.s2_tip_1")} <strong className={text}>{t("manual.s2_tip_bold")}</strong>. {t("manual.s2_tip_2")}</Tip>
          </section>

          {/* ── 3. LOGIN ── */}
          <section id="login">
            <SectionTitle n={3} icon="🔐" title={t("manual.s3_title")} sub={t("manual.s3_sub")} />
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s3_a_title")}</h3>
                <Steps items={[
                  <>{t("manual.s3_a_step1")}</>,
                  <>{t("manual.s3_a_step2_1")} <strong className={text}>{t("manual.s3_a_step2_email")}</strong> {t("manual.s3_a_step2_2")} <strong className={text}>{t("manual.s3_a_step2_password")}</strong>.</>,
                  <>{t("manual.s3_a_step3_1")} <strong className={text}>{t("manual.s3_a_step3_btn")}</strong>.</>,
                  <>{t("manual.s3_a_step4")}</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s3_b_title")}</h3>
                <Steps items={[
                  <>{t("manual.s3_b_step1_1")} <strong className={text}>{t("manual.s3_b_step1_btn")}</strong>.</>,
                  <>{t("manual.s3_b_step2")}</>,
                  <>{t("manual.s3_b_step3")}</>,
                ]} />
              </div>
            </div>
            <Tip>{t("manual.s3_tip_1")} <strong className={text}>{t("manual.s3_tip_bold")}</strong>: {t("manual.s3_tip_2")}</Tip>
          </section>

          {/* ── 3. DASHBOARD ── */}
          <section id="dashboard">
            <SectionTitle n={4} icon="🏠" title={t("manual.s4_title")} sub={t("manual.s4_sub")} />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s4_body_1")} <strong className={text}>{t("manual.s4_body_bold")}</strong> {t("manual.s4_body_2")}
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden`}>
              <table className="w-full text-sm">
                <thead className={`border-b ${divider} ${cardAlt}`}>
                  <tr>
                    <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s4_th_section")}</th>
                    <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s4_th_purpose")}</th>
                  </tr>
                </thead>
                <tbody>
                  <Row label={`🏠 ${t("manual.nav_dashboard")}`} desc={t("manual.s4_row1_desc")} />
                  <Row label={`📦 ${t("manual.nav_productos")}`} desc={t("manual.s4_row2_desc")} />
                  <Row label={`🏷️ ${t("manual.nav_categorias")}`} desc={t("manual.s4_row3_desc")} />
                  <Row label={`📝 ${t("manual.nav_editor")}`} desc={t("manual.s4_row4_desc")} />
                  <Row label={`🤖 ${t("manual.nav_ia")}`} desc={t("manual.s4_row5_desc")} />
                  <Row label={`📊 ${t("manual.nav_analitica")}`} desc={t("manual.s4_row6_desc")} />
                  <Row label={`📱 ${t("manual.nav_qr")}`} desc={t("manual.s4_row7_desc")} />
                  <Row label={`🎨 ${t("manual.nav_configurar")}`} desc={t("manual.s4_row8_desc")} />
                  <Row label={`⚙️ ${t("manual.nav_cuenta")}`} desc={t("manual.s4_row9_desc")} />
                </tbody>
              </table>
            </div>
            <Tip>{t("manual.s4_tip_1")} <strong className={text}>{t("manual.s4_tip_bold")}</strong> {t("manual.s4_tip_2")}</Tip>
          </section>

          {/* ── 4. PRODUCTOS ── */}
          <section id="productos">
            <SectionTitle n={5} icon="📦" title={t("manual.s5_title")} sub={t("manual.s5_sub")} />
            <div className="space-y-8">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s5_a_title")}</h3>
                <Steps items={[
                  <>{t("manual.s5_a_step1_1")} <strong className={text}>{t("manual.s5_a_step1_btn")}</strong> {t("manual.s5_a_step1_2")}</>,
                  <>{t("manual.s5_a_step2_1")} <strong className={text}>{t("manual.s5_a_step2_name")}</strong>, <strong className={text}>{t("manual.s5_a_step2_price")}</strong> {t("manual.s5_a_step2_and")} <strong className={text}>{t("manual.s5_a_step2_cost")}</strong>. {t("manual.s5_a_step2_2")}</>,
                  <>{t("manual.s5_a_step3_1")} <strong className={text}>{t("manual.s5_a_step3_category")}</strong> {t("manual.s5_a_step3_required")} {t("manual.s5_a_step3_and")} <strong className={text}>{t("manual.s5_a_step3_subcategory")}</strong> {t("manual.s5_a_step3_optional")}. {t("manual.s5_a_step3_2")}</>,
                  <>{t("manual.s5_a_step4_1")} <strong className={text}>{t("manual.s5_a_step4_bold")}</strong> {t("manual.s5_a_step4_2")}</>,
                  <>{t("manual.s5_a_step5_1")} <strong className={text}>{t("manual.s5_a_step5_available")}</strong>, <strong className={text}>{t("manual.s5_a_step5_featured")}</strong>, {t("manual.s5_a_step5_or")} <strong className={text}>{t("manual.s5_a_step5_sale")}</strong> {t("manual.s5_a_step5_2")}</>,
                  <>{t("manual.s5_a_step6_1")} <strong className={text}>{t("manual.s5_a_step6_bold")}</strong>: {t("manual.s5_a_step6_2")}</>,
                  <>{t("manual.s5_a_step7_1")} <strong className={text}>{t("manual.s5_a_step7_bold")}</strong> {t("manual.s5_a_step7_2")}</>,
                  <>{t("manual.s5_a_step8_1")} <strong className={text}>{t("manual.s5_a_step8_btn")}</strong>.</>,
                ]} />
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>🏷️ {t("manual.s5_tags_title")}</h3>
                <p className={`text-sm mb-4 ${muted}`}>{t("manual.s5_tags_intro")}</p>
                <div className="space-y-4">
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>{t("manual.s5_tags_characteristics_title")}</p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["🥦", "manual.tag_vegetarian"],
                        ["🌱", "manual.tag_vegan"],
                        ["🌾", "manual.tag_gluten_free"],
                        ["🥛", "manual.tag_dairy_free"],
                        ["🌶️", "manual.tag_spicy"],
                        ["✨", "manual.tag_new"],
                      ].map(([icon, labelKey]) => (
                        <span key={labelKey} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${codeBg}`}>{icon} {t(labelKey)}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>{t("manual.s5_tags_custom_title")}</p>
                    <p className={`text-sm ${muted}`}>{t("manual.s5_tags_custom_body_1")} <kbd className={`px-1.5 py-0.5 rounded border text-xs font-mono ${codeBg}`}>Enter</kbd>. {t("manual.s5_tags_custom_body_2")}</p>
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>📦 {t("manual.s5_stock_title")} <span className="ml-1 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full align-middle">{t("manual.new_badge")}</span></h3>
                <p className={`text-sm leading-relaxed ${muted}`}>
                  {t("manual.s5_stock_body_1")} <strong className={text}>{t("manual.s5_stock_bold1")}</strong>. {t("manual.s5_stock_body_2")} <strong className={text}>{t("manual.s5_stock_bold2")}</strong> {t("manual.s5_stock_body_3")}
                </p>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>⚖️ {t("manual.s5_unit_title")}</h3>
                <p className={`text-sm mb-4 ${muted}`}>
                  {t("manual.s5_unit_body")}
                </p>
                <div className={`rounded-xl overflow-hidden border ${divider}`}>
                  <table className="w-full text-sm">
                    <thead className={`border-b ${divider} ${cardAlt}`}>
                      <tr>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s5_unit_th_option")}</th>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s5_unit_th_price")}</th>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("manual.s5_unit_th_typical")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <Row label={t("manual.s5_unit_row1_label")} desc={t("manual.s5_unit_row1_desc")} />
                      <Row label={t("manual.s5_unit_row2_label")} desc={t("manual.s5_unit_row2_desc")} />
                      <Row label={t("manual.s5_unit_row3_label")} desc={t("manual.s5_unit_row3_desc")} />
                      <Row label={t("manual.s5_unit_row4_label")} desc={t("manual.s5_unit_row4_desc")} />
                    </tbody>
                  </table>
                </div>
                <Tip>{t("manual.s5_unit_tip_1")} <strong className={text}>{t("manual.s5_unit_tip_bold")}</strong> {t("manual.s5_unit_tip_2")}</Tip>
              </div>

              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s5_b_title")}</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <div className="px-5 py-4">
                  <p className={`text-sm mb-4 ${muted}`}>{t("manual.s5_b_intro")}</p>
                  <Steps items={[
                    <>{t("manual.s5_b_step1_1")} <strong className={text}>{t("manual.s5_b_step1_btn")}</strong>.</>,
                    <>{t("manual.s5_b_step2_1")} <strong className={text}>{t("manual.s5_b_step2_bold")}</strong> {t("manual.s5_b_step2_2")}</>,
                    <>{t("manual.s5_b_step3_1")} <strong className={text}>.xlsx</strong>. {t("manual.s5_b_step3_2")}</>,
                    <>{t("manual.s5_b_step4_1")} <strong className={text}>{t("manual.s5_b_step4_bold")}</strong>: {t("manual.s5_b_step4_2")}</>,
                    <>{t("manual.s5_b_step5_1")} <strong className={text}>{t("manual.s5_b_step5_btn")}</strong>.</>,
                  ]} />
                </div>
              </div>

              <Warn>{t("manual.s5_warn_1")} <strong className={text}>{t("manual.s5_warn_bold")}</strong>. {t("manual.s5_warn_2")} <strong className={text}>{t("manual.s5_a_step5_available")}</strong>.</Warn>
            </div>
          </section>

          {/* ── 5. CATEGORÍAS ── */}
          <section id="categorias">
            <SectionTitle n={6} icon="🏷️" title={t("manual.s6_title")} sub={t("manual.s6_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s6_body_1")} <strong className={text}>{t("manual.s6_body_bold1")}</strong> {t("manual.s6_body_2")} <strong className={text}>{t("manual.s6_body_bold2")}</strong> {t("manual.s6_body_3")} <strong className={text}>{t("manual.s6_body_bold3")}</strong> {t("manual.s6_body_4")}
            </p>
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s6_top_title")}</h3>
                <Steps items={[
                  <>{t("manual.s6_top_step1_1")} <strong className={text}>{t("manual.nav_categorias")}</strong> {t("manual.s6_top_step1_2")}</>,
                  <>{t("manual.s6_top_step2_1")} <strong className={text}>{t("manual.s6_top_step2_bold")}</strong>, {t("manual.s6_top_step2_2")} <strong className={text}>{t("manual.s6_top_step2_btn")}</strong>.</>,
                  <>{t("manual.s6_top_step3")}</>,
                  <>{t("manual.s6_top_step4_1")} <em>{t("manual.s6_top_step4_field")}</em>.</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s6_cat_title")}</h3>
                <Steps items={[
                  <>{t("manual.s6_cat_step1_1")} <strong className={text}>{t("manual.s6_cat_step1_btn")}</strong>.</>,
                  <>{t("manual.s6_cat_step2")}</>,
                  <>{t("manual.s6_cat_step3")}</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s6_sub_title")}</h3>
                <Steps items={[
                  <>{t("manual.s6_sub_step1_1")} <strong className={text}>{t("manual.s6_sub_step1_btn")}</strong>.</>,
                  <>{t("manual.s6_sub_step2")}</>,
                ]} />
              </div>
            </div>
            <Tip>{t("manual.s6_tip_1")} <strong className={text}>{t("manual.s6_tip_bold1")}</strong> {t("manual.s6_tip_2")} <strong className={text}>{t("manual.s6_tip_bold2")}</strong>: {t("manual.s6_tip_3")}</Tip>
          </section>

          {/* ── VARIANTES ── */}
          <section id="variantes">
            <SectionTitle n={7} icon="🔀" title={t("manual.s7_title")} sub={t("manual.s7_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s7_body_1")} <strong className={text}>{t("manual.s7_body_bold1")}</strong> {t("manual.s7_body_2")} <em>{t("manual.s7_body_em1")}</em>, {t("manual.s7_body_3")} <strong className={text}>{t("manual.s7_body_bold2")}</strong> {t("manual.s7_body_4")} <em>{t("manual.s7_body_em2")}</em>. {t("manual.s7_body_5")}
            </p>
            <div className="space-y-6">
              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s7_create_title")}</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>{t("manual.s7_step1_1")} <strong className={text}>{t("manual.nav_productos")}</strong>, {t("manual.s7_step1_2")} <strong className={text}>{t("manual.s7_step1_tab")}</strong> {t("manual.s7_step1_3")}</>,
                    <>{t("manual.s7_step2_1")} <strong className={text}>{t("manual.s7_step2_btn")}</strong> {t("manual.s7_step2_2")}
                      <ul className="list-disc pl-5 mt-2 space-y-1">
                        <li><strong className={text}>{t("manual.s7_step2_item1_bold")}</strong>: {t("manual.s7_step2_item1_body")}</li>
                        <li><strong className={text}>{t("manual.s7_step2_item2_bold")}</strong>: {t("manual.s7_step2_item2_body")}</li>
                        <li><strong className={text}>{t("manual.s7_step2_item3_bold")}</strong>: {t("manual.s7_step2_item3_body")}</li>
                      </ul>
                    </>,
                    <>{t("manual.s7_step3_1")} <strong className={text}>{t("manual.s7_step3_bold")}</strong> {t("manual.s7_step3_2")}</>,
                    <>{t("manual.s7_step4_1")} <strong className={text}>×</strong> {t("manual.s7_step4_2")} <strong className={text}>{t("manual.s7_step4_toggle")}</strong>.</>,
                  ]} />
                </div>
              </div>

              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s7_assign_title")}</h3>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>{t("manual.s7_assign_step1")}</>,
                    <>{t("manual.s7_assign_step2_1")} <strong className={text}>{t("manual.s7_assign_step2_bold")}</strong>.</>,
                    <>{t("manual.s7_assign_step3")}</>,
                    <>{t("manual.s7_assign_step4")}</>,
                  ]} />
                </div>
              </div>
            </div>
            <Tip>{t("manual.s7_tip")}</Tip>
          </section>

          {/* ── 6. EDITOR MASIVO ── */}
          <section id="editor">
            <SectionTitle n={8} icon="📝" title={t("manual.s8_title")} sub={t("manual.s8_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s8_body")}
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border-t-2 border-t-indigo-500 border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>💰 {t("manual.s8_card1_title")}</h4>
                <p className={`text-sm ${muted}`}>{t("manual.s8_card1_body_1")} <strong className={text}>{t("manual.s8_card1_bold")}</strong> {t("manual.s8_card1_body_2")}</p>
              </div>
              <div className={`rounded-xl border-t-2 border-t-indigo-500 border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>⚡ {t("manual.s8_card2_title")}</h4>
                <p className={`text-sm ${muted}`}>{t("manual.s8_card2_body")}</p>
              </div>
              <div className={`rounded-xl border-t-2 border-t-indigo-500 border ${card} p-5 sm:col-span-2`}>
                <h4 className={`font-semibold mb-2 ${text}`}>📷 {t("manual.s8_card3_title")}</h4>
                <p className={`text-sm ${muted}`}>{t("manual.s8_card3_body")}</p>
              </div>
            </div>
            <Tip>{t("manual.s8_tip_1")} <strong className={text}>{t("manual.s8_tip_bold")}</strong>: {t("manual.s8_tip_2")}</Tip>
          </section>

          {/* ── 7. SABORES ── */}
          <section id="sabores">
            <SectionTitle n={9} icon="🍦" title={t("manual.s9_title")} sub={t("manual.s9_sub")} />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s9_body")}
            </p>
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s9_a_title")}</h3>
                <Steps items={[
                  <>{t("manual.s9_a_step1_1")} <strong className={text}>{t("manual.s9_a_step1_bold")}</strong> {t("manual.s9_a_step1_2")}</>,
                  <>{t("manual.s9_a_step2")}</>,
                  <>{t("manual.s9_a_step3")}</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>{t("manual.s9_b_title")}</h3>
                <Steps items={[
                  <>{t("manual.s9_b_step1")}</>,
                  <>{t("manual.s9_b_step2_1")} <strong className={text}>{t("manual.s9_b_step2_bold")}</strong>.</>,
                  <>{t("manual.s9_b_step3_1")} <strong className={text}>{t("manual.s9_b_step3_bold")}</strong> {t("manual.s9_b_step3_2")}</>,
                  <>{t("manual.s9_b_step4")}</>,
                  <>{t("manual.s9_b_step5")}</>,
                ]} />
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>{t("manual.s9_customer_title")}</h3>
                <p className={`text-sm ${muted}`}>
                  {t("manual.s9_customer_body_1")} <strong className={text}>+</strong> {t("manual.s9_customer_body_2")} <strong className={text}>✓</strong>. {t("manual.s9_customer_body_3")}
                </p>
              </div>
            </div>
            <Tip>{t("manual.s9_tip_1")} <strong className={text}>{t("manual.s9_tip_bold1")}</strong> {t("manual.s9_tip_2")} <strong className={text}>{t("manual.s9_tip_bold2")}</strong>: {t("manual.s9_tip_3")}</Tip>
          </section>

          {/* ── 8. ASISTENTE IA ── */}
          <section id="ia">
            <SectionTitle n={10} icon="🤖" title={t("manual.s10_title")} sub={t("manual.s10_sub")} />
            <div className="mb-5"><Warn>{t("manual.premium_only")}</Warn></div>
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s10_body_1")} <strong className={text}>{t("manual.s10_body_bold")}</strong> {t("manual.s10_body_2")}
            </p>
            <div className="grid sm:grid-cols-2 gap-4 mb-5">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>✨ {t("manual.s10_can_title")}</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• {t("manual.s10_can_item1")}</li>
                  <li>• {t("manual.s10_can_item2")}</li>
                  <li>• {t("manual.s10_can_item3")}</li>
                  <li>• {t("manual.s10_can_item4")}</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>💬 {t("manual.s10_examples_title")}</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• "{t("manual.s10_example1")}"</li>
                  <li>• "{t("manual.s10_example2")}"</li>
                  <li>• "{t("manual.s10_example3")}"</li>
                  <li>• "{t("manual.s10_example4")}"</li>
                </ul>
              </div>
            </div>
            <Tip>{t("manual.s10_tip_1")} <strong className={text}>{t("manual.s10_tip_bold")}</strong> {t("manual.s10_tip_2")}</Tip>
          </section>

          {/* ── 8. CONFIGURAR MENÚ ── */}
          <section id="configurar">
            <SectionTitle n={11} icon="🎨" title={t("manual.s11_title")} sub={t("manual.s11_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s11_body_1")} <strong className={text}>{t("manual.s11_body_bold")}</strong> {t("manual.s11_body_2")}
            </p>
            <div className="space-y-3">
              {[
                ["1", "manual.s11_tab1_title", "manual.s11_tab1_desc"],
                ["2", "manual.s11_tab2_title", "manual.s11_tab2_desc"],
                ["3", "manual.s11_tab3_title", "manual.s11_tab3_desc"],
                ["4", "manual.s11_tab4_title", "manual.s11_tab4_desc"],
                ["5", "manual.s11_tab5_title", "manual.s11_tab5_desc"],
                ["6", "manual.s11_tab6_title", "manual.s11_tab6_desc"],
                ["7", "manual.s11_tab7_title", "manual.s11_tab7_desc"],
                ["8", "manual.s11_tab8_title", "manual.s11_tab8_desc"],
                ["9", "manual.s11_tab9_title", "manual.s11_tab9_desc"],
              ].map(([n, titleKey, descKey]) => (
                <div key={n} className={`flex items-start gap-4 p-4 rounded-xl border ${card}`}>
                  <div className={`w-8 h-8 rounded-lg border ${divider} ${cardAlt} flex items-center justify-center text-indigo-400 font-bold text-sm shrink-0`}>{n}</div>
                  <div>
                    <h4 className={`font-semibold text-sm ${text}`}>{t(titleKey)}</h4>
                    <p className={`text-sm mt-0.5 ${muted}`}>{t(descKey)}</p>
                  </div>
                </div>
              ))}
            </div>
            <Warn>{t("manual.s11_warn_1")} <strong className={text}>WhatsApp</strong> {t("manual.s11_warn_2")} {t("manual.s11_warn_format")} <code className={`text-xs px-1.5 py-0.5 rounded border ${codeBg}`}>+5491155555555</code></Warn>

            {/* Cinta de anuncios */}
            <div className={`mt-6 rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>📣 {t("manual.s11_ann_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <div className="px-5 py-4">
                <p className={`text-sm mb-4 ${muted}`}>{t("manual.s11_ann_body")}</p>
                <ul className={`text-sm space-y-2 ${muted}`}>
                  {["manual.s11_ann_item1", "manual.s11_ann_item2", "manual.s11_ann_item3", "manual.s11_ann_item4", "manual.s11_ann_item5"].map((k) => (
                    <li key={k} className="flex gap-2"><span className="text-indigo-400 shrink-0">→</span>{t(k)}</li>
                  ))}
                </ul>
                <Tip>{t("manual.s11_ann_tip")}</Tip>
              </div>
            </div>

            {/* Música y Spotify */}
            <div className={`mt-4 rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>🎵 {t("manual.s11_music_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <div className="px-5 py-4">
                <p className={`text-sm mb-4 ${muted}`}>{t("manual.s11_music_body")}</p>
                <ul className={`text-sm space-y-2 ${muted}`}>
                  {["manual.s11_music_item1", "manual.s11_music_item2", "manual.s11_music_item3"].map((k) => (
                    <li key={k} className="flex gap-2"><span className="text-indigo-400 shrink-0">→</span>{t(k)}</li>
                  ))}
                </ul>
                <Warn>{t("manual.s11_music_warn")}</Warn>
              </div>
            </div>
          </section>

          {/* ── PROMOCIONES ── */}
          <section id="promociones">
            <SectionTitle n={12} icon="🎁" title={t("manual.s12_title")} sub={t("manual.s12_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s12_body_1")} <strong className={text}>{t("manual.s12_body_bold")}</strong> {t("manual.s12_body_2")}
            </p>
            <div className="space-y-6">
              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s12_create_title")}</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>{t("manual.s12_step1_1")} <strong className={text}>{t("manual.nav_promociones")}</strong> {t("manual.s12_step1_2")}</>,
                    <>{t("manual.s12_step2_1")} <strong className={text}>{t("manual.s12_step2_btn")}</strong> {t("manual.s12_step2_2")}
                      <ul className="list-disc pl-5 mt-2 space-y-1">
                        <li><strong className={text}>{t("manual.s12_step2_item1_bold")}</strong>: {t("manual.s12_step2_item1_body")}</li>
                        <li><strong className={text}>{t("manual.s12_step2_item2_bold")}</strong>: {t("manual.s12_step2_item2_body")}</li>
                        <li><strong className={text}>{t("manual.s12_step2_item3_bold")}</strong> {t("manual.s12_step2_item3_body")}</li>
                      </ul>
                    </>,
                    <>{t("manual.s12_step3")}</>,
                  ]} />
                </div>
              </div>
            </div>
            <Tip>{t("manual.s12_tip_1")} <strong className={text}>{t("manual.s12_tip_bold1")}</strong> {t("manual.s12_tip_2")} <strong className={text}>{t("manual.s12_tip_bold2")}</strong> {t("manual.s12_tip_3")}</Tip>
          </section>

          {/* ── PEDIDOS ── */}
          <section id="pedidos">
            <SectionTitle n={13} icon="📋" title={t("manual.s13_title")} sub={t("manual.s13_sub")} />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              {t("manual.s13_body")}
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s13_states_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <div className="px-5 py-4 space-y-3">
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>🆕 {t("manual.s13_state1_title")}</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>{t("manual.s13_state1_desc")}</p>
                </div>
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>✓ {t("manual.s13_state2_title")}</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>{t("manual.s13_state2_desc")}</p>
                </div>
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>✕ {t("manual.s13_state3_title")}</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>{t("manual.s13_state3_desc_1")} <strong className={text}>{t("manual.s13_state3_desc_bold")}</strong> {t("manual.s13_state3_desc_2")}</p>
                </div>
              </div>
            </div>
            <div className={`mt-6 rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>{t("manual.s13_detail_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <ul className={`px-5 py-4 space-y-2.5 text-sm ${muted}`}>
                <li>🔢 <strong className={text}>{t("manual.s13_detail_item1_bold")}</strong> {t("manual.s13_detail_item1")}</li>
                <li>🖼️ <strong className={text}>{t("manual.s13_detail_item2_bold")}</strong> {t("manual.s13_detail_item2")}</li>
                <li>🏷️ <strong className={text}>{t("manual.s13_detail_item3_bold")}</strong> {t("manual.s13_detail_item3")}</li>
                <li>🖨️ <strong className={text}>{t("manual.s13_detail_item4_bold")}</strong> {t("manual.s13_detail_item4")}</li>
                <li>🗑️ <strong className={text}>{t("manual.s13_detail_item5_bold")}</strong> {t("manual.s13_detail_item5")}</li>
              </ul>
            </div>
            <div className={`mt-6 rounded-xl border ${card} p-5`}>
              <h3 className={`text-sm font-semibold mb-3 ${text}`}>📝 {t("manual.s13_form_title")} <span className="ml-1 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full align-middle">{t("manual.new_badge")}</span></h3>
              <p className={`text-sm leading-relaxed ${muted}`}>
                {t("manual.s13_form_body_1")} <em>{t("manual.nav_configurar")} → {t("manual.s13_form_where")}</em> {t("manual.s13_form_body_2")} <strong className={text}>{t("manual.s13_form_bold")}</strong>, {t("manual.s13_form_body_3")}
              </p>
            </div>
            <Tip>{t("manual.s13_tip")}</Tip>
          </section>

          {/* ── 9. QR ── */}
          <section id="qr">
            <SectionTitle n={14} icon="📱" title={t("manual.s14_title")} sub={t("manual.s14_sub")} />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>{t("manual.s14_body")}</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>🎨 {t("manual.s14_card1_title")}</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• {t("manual.s14_card1_item1")}</li>
                  <li>• {t("manual.s14_card1_item2")}</li>
                  <li>• {t("manual.s14_card1_item3")}</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>📤 {t("manual.s14_card2_title")}</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• <strong className={text}>PNG</strong>: {t("manual.s14_card2_item1")}</li>
                  <li>• <strong className={text}>SVG</strong>: {t("manual.s14_card2_item2")}</li>
                </ul>
              </div>
            </div>
            <Tip>{t("manual.s14_tip_1")} <strong className={text}>SVG</strong>: {t("manual.s14_tip_2")}</Tip>
          </section>

          {/* ── 10. MI CUENTA ── */}
          <section id="cuenta">
            <SectionTitle n={15} icon="⚙️" title={t("manual.s15_title")} sub={t("manual.s15_sub")} />
            <ul className={`text-sm space-y-3 ${muted}`}>
              {[
                ["manual.s15_item1_label", "manual.s15_item1_desc"],
                ["manual.s15_item2_label", "manual.s15_item2_desc"],
                ["manual.s15_item3_label", "manual.s15_item3_desc"],
                ["manual.s15_item4_label", "manual.s15_item4_desc"],
                ["manual.s15_item5_label", "manual.s15_item5_desc"],
                ["manual.s15_item6_label", "manual.s15_item6_desc"],
              ].map(([labelKey, descKey]) => (
                <li key={labelKey} className="flex items-start gap-2">
                  <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                  <span><strong className={text}>{t(labelKey)}:</strong> {t(descKey)}</span>
                </li>
              ))}
            </ul>

            {/* Reseñas de Google */}
            <div className={`mt-6 rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>⭐ {t("manual.s15_google_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <div className="px-5 py-4">
                <p className={`text-sm mb-4 ${muted}`}>{t("manual.s15_google_body")}</p>
                <Steps items={[
                  t("manual.s15_google_step1"),
                  t("manual.s15_google_step2"),
                  t("manual.s15_google_step3"),
                ]} />
                <Tip>{t("manual.s15_google_tip")}</Tip>
              </div>
            </div>

            {/* Cambiar el email */}
            <div className={`mt-4 rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>✉️ {t("manual.s15_email_title")}</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
              </div>
              <div className="px-5 py-4">
                <Steps items={[
                  t("manual.s15_email_step1"),
                  t("manual.s15_email_step2"),
                  t("manual.s15_email_step3"),
                ]} />
                <Tip>{t("manual.s15_email_tip")}</Tip>
              </div>
            </div>
          </section>

          {/* ── 11. ANALÍTICA ── */}
          <section id="analitica">
            <SectionTitle n={16} icon="📊" title={t("manual.s16_title")} sub={t("manual.s16_sub")} />
            <div className="mb-5"><Warn>{t("manual.premium_only_analytics")}</Warn></div>
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s16_filter_label")} <span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>{t("manual.s16_period_today")}</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>{t("manual.s16_period_7d")}</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>{t("manual.s16_period_30d")}</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>{t("manual.s16_period_all")}</span>
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ["👁️", "manual.s16_card1_title", "manual.s16_card1_desc"],
                ["💬", "manual.s16_card2_title", "manual.s16_card2_desc"],
                ["🎯", "manual.s16_card3_title", "manual.s16_card3_desc"],
                ["🏆", "manual.s16_card4_title", "manual.s16_card4_desc"],
              ].map(([icon, titleKey, descKey]) => (
                <div key={titleKey} className={`rounded-xl border ${card} p-4`}>
                  <div className="text-xl mb-1.5">{icon}</div>
                  <h4 className={`font-semibold text-sm mb-1 ${text}`}>{t(titleKey)}</h4>
                  <p className={`text-xs ${muted}`}>{t(descKey)}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── 12. MENÚ PÚBLICO ── */}
          <section id="publico">
            <SectionTitle n={17} icon="🍽️" title={t("manual.s17_title")} sub={t("manual.s17_sub")} />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              {t("manual.s17_body_1")} <code className={`text-xs px-1.5 py-0.5 rounded border ${codeBg}`}>nuvio.app/m/tu-slug</code>. {t("manual.s17_body_2")}
            </p>
            <div className={`rounded-xl border ${card} p-5`}>
              <h3 className={`text-sm font-semibold mb-3 ${text}`}>{t("manual.s17_list_title")}</h3>
              <ul className={`text-sm space-y-2 ${muted}`}>
                {[
                  "manual.s17_item1",
                  "manual.s17_item2",
                  "manual.s17_item3",
                  "manual.s17_item4",
                  "manual.s17_item5",
                  "manual.s17_item6",
                  "manual.s17_item7",
                  "manual.s17_item8",
                  "manual.s17_item9",
                  "manual.s17_item10",
                  "manual.s17_item11",
                  "manual.s17_item12",
                  "manual.s17_item13",
                  "manual.s17_item14",
                ].map((itemKey, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-indigo-400 shrink-0">→</span>
                    {t(itemKey)}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── 13. CARRITO ── */}
          <section id="carrito">
            <SectionTitle n={18} icon="🛒" title={t("manual.s18_title")} sub={t("manual.s18_sub")} />
            <div className="space-y-5">
              <Steps items={[
                <>{t("manual.s18_step1_1")} <strong className={text}>"+"</strong> {t("manual.s18_step1_2")}</>,
                <>{t("manual.s18_step2_1")} <strong className={text}>{t("manual.s18_step2_btn")}</strong> {t("manual.s18_step2_2")}</>,
                <>{t("manual.s18_step3_1")} <strong className={text}>{t("manual.s18_step3_bold")}</strong>.</>,
                <>{t("manual.s18_step4_1")} <strong className={text}>{t("manual.s18_step4_btn")}</strong>.</>,
                <><strong className={text}>{t("manual.s18_step5_bold")}</strong> {t("manual.s18_step5_body")}</>,
              ]} />
              <div>
                <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>{t("manual.s18_example_title")}</p>
                <div className={`rounded-xl border p-5 font-mono text-xs leading-relaxed ${waBg}`}>
                  {t("manual.s18_example_greeting")}<br /><br />
                  • 2x {t("manual.s18_example_item1")}<br />
                  • 1x {t("manual.s18_example_item2")}<br />
                  • 1x {t("manual.s18_example_item3")}<br /><br />
                  {t("manual.s18_example_subtotal")}<br />
                  {t("manual.s18_example_discount")}<br />
                  <strong>{t("manual.s18_example_total")}</strong><br /><br />
                  {t("manual.s18_example_menu_label")}: nuvio.app/m/tu-slug
                </div>
              </div>
              <Warn>{t("manual.s18_warn_1")} <strong className={text}>{t("manual.s18_warn_bold")}</strong> {t("manual.s18_warn_2")} <em>{t("manual.nav_configurar")} → {t("manual.s11_tab2_title")}</em>.</Warn>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>💾 {t("manual.s18_persist_title")}</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <p className={`text-sm ${muted}`}>{t("manual.s18_persist_body_1")} <strong className={text}>{t("manual.s18_persist_hours")}</strong>, {t("manual.s18_persist_body_2")}</p>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>📚 {t("manual.s18_readonly_title")}</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <p className={`text-sm ${muted}`}>{t("manual.s18_readonly_body_1")} <strong className={text}>{t("manual.s18_readonly_toggle")}</strong> {t("manual.s18_readonly_body_2")} <em>{t("manual.nav_configurar")} → {t("manual.s18_readonly_tab")}</em>. {t("manual.s18_readonly_body_3")}</p>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>🔍 {t("manual.s18_filters_title")}</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">{t("manual.new_badge")}</span>
                </div>
                <p className={`text-sm ${muted}`}>{t("manual.s18_filters_body_1")} <strong className={text}>{t("manual.s18_filters_bold1")}</strong>, <strong className={text}>{t("manual.s18_filters_bold2")}</strong> {t("manual.s18_filters_body_2")} <strong className={text}>{t("manual.s18_filters_bold3")}</strong> {t("manual.s18_filters_body_3")}</p>
              </div>
            </div>
          </section>

          {/* ── 14. FAQ ── */}
          <section id="faq">
            <SectionTitle n={19} icon="❓" title={t("manual.s19_title")} sub={t("manual.s19_sub")} />
            <div className="space-y-3">
              {[
                ["manual.faq1_q", "manual.faq1_a"],
                ["manual.faq2_q", "manual.faq2_a"],
                ["manual.faq3_q", "manual.faq3_a"],
                ["manual.faq4_q", "manual.faq4_a"],
                ["manual.faq5_q", "manual.faq5_a"],
                ["manual.faq6_q", "manual.faq6_a"],
                ["manual.faq7_q", "manual.faq7_a"],
                ["manual.faq8_q", "manual.faq8_a"],
                ["manual.faq9_q", "manual.faq9_a"],
                ["manual.faq10_q", "manual.faq10_a"],
                ["manual.faq11_q", "manual.faq11_a"],
                ["manual.faq12_q", "manual.faq12_a"],
                ["manual.faq13_q", "manual.faq13_a"],
                ["manual.faq14_q", "manual.faq14_a"],
                ["manual.faq15_q", "manual.faq15_a"],
                ["manual.faq16_q", "manual.faq16_a"],
                ["manual.faq17_q", "manual.faq17_a"],
                ["manual.faq18_q", "manual.faq18_a"],
                ["manual.faq19_q", "manual.faq19_a"],
                ["manual.faq20_q", "manual.faq20_a"],
                ["manual.faq21_q", "manual.faq21_a"],
                ["manual.faq22_q", "manual.faq22_a"],
                ["manual.faq23_q", "manual.faq23_a"],
                ["manual.faq24_q", "manual.faq24_a"],
                ["manual.faq25_q", "manual.faq25_a"],
                ["manual.faq26_q", "manual.faq26_a"],
              ].map(([qKey, aKey]) => (
                <div key={qKey} className={`rounded-xl border ${card} p-5`}>
                  <h4 className={`font-semibold text-sm mb-1.5 ${text}`}>{t(qKey)}</h4>
                  <p className={`text-sm ${muted}`}>{t(aKey)}</p>
                </div>
              ))}
            </div>
          </section>

        </div>

        {/* Footer */}
        <footer className={`mt-16 pt-8 border-t ${divider} text-center`}>
          <img src="/nuvio-logo-full.png" alt="Nuvio" className={`h-7 w-auto object-contain mx-auto mb-3 opacity-50 ${dark ? "invert" : ""}`} />
          <p className={`text-sm ${muted}`}>{t("manual.footer_version")}</p>
          <p className={`text-xs mt-1 ${muted}`}>{t("manual.footer_support")}</p>
        </footer>

      </main>
    </div>
  );
}
