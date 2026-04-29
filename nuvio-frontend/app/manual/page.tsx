"use client";

import { useState } from "react";

type Theme = "dark" | "light";

const NAV = [
  { href: "intro",      icon: "🚀", label: "Introducción" },
  { href: "rubros",     icon: "🏪", label: "Tipos de negocio" },
  { href: "login",      icon: "🔐", label: "Iniciar sesión" },
  { href: "dashboard",  icon: "🏠", label: "Dashboard" },
  { href: "productos",  icon: "📦", label: "Productos" },
  { href: "variantes",  icon: "🔀", label: "Variantes" },
  { href: "categorias", icon: "🏷️", label: "Categorías" },
  { href: "editor",     icon: "📝", label: "Editor Masivo" },
  { href: "sabores",    icon: "🍦", label: "Sabores (Heladería)" },
  { href: "ia",         icon: "🤖", label: "Asistente IA" },
  { href: "configurar", icon: "🎨", label: "Configurar Menú" },
  { href: "promociones",icon: "🎁", label: "Promociones" },
  { href: "pedidos",    icon: "📋", label: "Pedidos" },
  { href: "qr",         icon: "📱", label: "Código QR" },
  { href: "cuenta",     icon: "⚙️", label: "Mi Cuenta" },
  { href: "analitica",  icon: "📊", label: "Analítica" },
  { href: "publico",    icon: "🍽️", label: "Menú Público" },
  { href: "carrito",    icon: "🛒", label: "Carrito & WA" },
  { href: "faq",        icon: "❓", label: "Preguntas frecuentes" },
];

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function ManualPage() {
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
          <p className={`text-sm pt-0.5 ${muted}`}>{item}</p>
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
          <p className={`text-xs mt-2 font-semibold uppercase tracking-widest ${muted}`}>Manual de Usuario</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.map(({ href, icon, label }) => (
            <button
              key={href}
              onClick={() => scrollTo(href)}
              className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${navLink}`}
            >
              <span>{icon}</span>
              <span>{label}</span>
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
            {dark ? "Modo claro" : "Modo oscuro"}
          </button>
          <button
            onClick={() => window.print()}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all"
          >
            <span>🖨️</span>
            Guardar como PDF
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
            Versión 1.3 · 2026
          </span>
          <h1 className={`text-4xl font-extrabold mb-3 tracking-tight ${text}`}>Manual de Usuario</h1>
          <p className={`text-base ${muted} max-w-lg`}>Todo lo que necesitás saber para gestionar tu menú digital y potenciar tu negocio con Nuvio.</p>
          <div className={`mt-6 flex items-center gap-2 text-sm ${muted}`}>
            <span>💡</span>
            <span>Usá el panel izquierdo para navegar entre secciones, o <strong className={text}>Ctrl+P</strong> para guardar como PDF.</span>
          </div>
        </header>

        <div className="space-y-16">

          {/* ── 1. INTRO ── */}
          <section id="intro">
            <SectionTitle n={1} icon="🚀" title="Introducción a Nuvio" sub="¿Qué es y qué podés hacer?" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              <strong className={text}>Nuvio</strong> es la plataforma para crear y gestionar tu <strong className={text}>menú digital</strong>. Tus clientes acceden desde cualquier dispositivo a través de un link o código QR, sin descargar nada. Los pedidos llegan directo a tu WhatsApp, sin comisiones de por medio.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ["📱", "Menú digital", "Tu carta siempre actualizada, accesible desde cualquier celular sin descargar nada."],
                ["💬", "Pedidos por WhatsApp", "Los clientes arman su carrito y te envían el pedido completo por mensaje, sin comisiones."],
                ["⚡", "Gestión eficiente", "Importación masiva por Excel, editor masivo avanzado y control de stock en segundos."],
                ["📊", "Analítica en tiempo real", "Visitas, conversiones y productos más populares para tomar mejores decisiones."],
              ].map(([icon, title, desc]) => (
                <div key={title} className={`rounded-xl border ${card} p-5`}>
                  <div className="text-2xl mb-2">{icon}</div>
                  <h4 className={`font-semibold mb-1 ${text}`}>{title}</h4>
                  <p className={`text-sm ${muted}`}>{desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── 2. RUBROS ── */}
          <section id="rubros">
            <SectionTitle n={2} icon="🏪" title="Tipos de negocio (Rubros)" sub="Nuvio se adapta automáticamente al tipo de negocio que configurás" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              Al registrarte o desde <strong className={text}>Configurar Menú → Información</strong>, elegís el <strong className={text}>rubro</strong> de tu negocio. Esto cambia automáticamente el vocabulario del menú público, las etiquetas sugeridas para productos, el comportamiento del Asistente IA y el Mozo Virtual.
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden mb-5`}>
              <table className="w-full text-sm">
                <thead className={`border-b ${divider} ${cardAlt}`}>
                  <tr>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Rubro</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Menú público</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Asistente del cliente</th>
                    <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Etiquetas sugeridas</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["🍽️ Bar / Restaurante / Pastelería", "Menú / Carta", "Mozo Virtual", "Vegetariano, Vegano, Sin TACC, Sin lactosa, Picante, Nuevo"],
                    ["🥖 Panadería", "Catálogo", "Asistente", "Sin TACC, Integral, Dulce, Salado, Del día, Con semillas, Artesanal"],
                    ["🥩 Carnicería", "Catálogo", "Asistente", "Premium, Para parrilla, Para guiso, Fresco, Congelado, Por kilo"],
                    ["🥬 Verdulería", "Catálogo", "Asistente", "Orgánico, De estación, Por kilo, Por atado, Oferta del día, Fresco"],
                    ["🧀 Fiambrería", "Catálogo", "Asistente", "Importado, Artesanal, Light, Sin TACC, Sin lactosa, Por 100g"],
                    ["🍦 Heladería", "Catálogo", "Asistente", "Sin TACC, Sin lactosa, Sin azúcar, Cremoso, Frutal, Al agua"],
                  ].map(([rubro, catalog, assistant, labels]) => (
                    <tr key={rubro} className={`border-b ${divider} last:border-0`}>
                      <td className={`px-4 py-3 text-sm font-medium ${text} whitespace-nowrap`}>{rubro}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{catalog}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{assistant}</td>
                      <td className={`px-4 py-3 text-sm ${muted}`}>{labels}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>¿Qué cambia según el rubro?</h4>
                <ul className={`text-sm space-y-1.5 ${muted}`}>
                  <li>• <strong className={text}>Vocabulario</strong>: "menú" vs "catálogo", "mozo virtual" vs "asistente"</li>
                  <li>• <strong className={text}>Etiquetas sugeridas</strong>: chips predefinidos relevantes para ese negocio</li>
                  <li>• <strong className={text}>IA del panel</strong>: entiende el contexto del rubro al gestionar productos</li>
                  <li>• <strong className={text}>Mozo Virtual</strong>: adapta sus respuestas al vocabulario del rubro</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>Rubros con características especiales</h4>
                <ul className={`text-sm space-y-1.5 ${muted}`}>
                  <li>• <strong className={text}>Heladería</strong>: habilitá selección de sabores por producto (ver sección Sabores)</li>
                  <li>• <strong className={text}>Carnicería / Verdulería / Fiambrería</strong>: usá "Por kg" o "Por 100g" como unidad de venta</li>
                  <li>• <strong className={text}>Panadería</strong>: usá "Por docena" para facturas, medialunas, etc.</li>
                </ul>
              </div>
            </div>
            <Tip>Podés cambiar el rubro en cualquier momento desde <strong className={text}>Configurar Menú → Información</strong>. El cambio se aplica inmediatamente al menú público y al Asistente IA.</Tip>
          </section>

          {/* ── 3. LOGIN ── */}
          <section id="login">
            <SectionTitle n={3} icon="🔐" title="Iniciar sesión" sub="Acceso al panel de administración" />
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>A. Con email y contraseña</h3>
                <Steps items={[
                  <>Ingresá a la dirección web de Nuvio en tu navegador.</>,
                  <>Ingresá tu <strong className={text}>email</strong> y <strong className={text}>contraseña</strong>.</>,
                  <>Hacé clic en <strong className={text}>"Iniciar sesión"</strong>.</>,
                  <>Serás redirigido automáticamente al Dashboard principal.</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>B. Con Google</h3>
                <Steps items={[
                  <>Hacé clic en el botón <strong className={text}>"Continuar con Google"</strong>.</>,
                  <>Elegí tu cuenta de Google en la ventana que aparece.</>,
                  <>La primera vez se crea tu cuenta automáticamente. Las siguientes, simplemente ingresás.</>,
                ]} />
              </div>
            </div>
            <Tip>Las cuentas creadas con Google <strong className={text}>no tienen contraseña</strong>: el acceso siempre es via Google. Si creaste tu cuenta con email y contraseña podés seguir usándola normalmente.</Tip>
          </section>

          {/* ── 3. DASHBOARD ── */}
          <section id="dashboard">
            <SectionTitle n={4} icon="🏠" title="El Dashboard Principal" sub="Tu panel de control central" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              El Dashboard es tu pantalla de inicio. Desde la <strong className={text}>barra superior</strong> accedés a Soporte, al tema Claro/Oscuro y a tu perfil. En el centro encontrás accesos rápidos a todas las secciones y el estado de tu negocio con tu URL pública.
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden`}>
              <table className="w-full text-sm">
                <thead className={`border-b ${divider} ${cardAlt}`}>
                  <tr>
                    <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Sección</th>
                    <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>¿Para qué sirve?</th>
                  </tr>
                </thead>
                <tbody>
                  <Row label="🏠 Dashboard"       desc="Resumen general y accesos rápidos." />
                  <Row label="📦 Productos"        desc="Crear, editar catálogo e importar desde Excel." />
                  <Row label="🏷️ Categorías"      desc="Organizar productos en categorías superiores, categorías y subcategorías." />
                  <Row label="📝 Editor Masivo"    desc="Editar múltiples precios o estados a la vez." />
                  <Row label="🤖 Asistente IA"     desc="Creá productos y categorías hablándole en lenguaje natural." />
                  <Row label="📊 Analítica"        desc="Ver estadísticas de visitas y conversiones." />
                  <Row label="📱 QR"               desc="Generar y descargar tu código QR personalizado." />
                  <Row label="🎨 Configurar Menú"  desc="Logo, redes, mapa, horarios y apariencia del menú." />
                  <Row label="⚙️ Mi Cuenta"        desc="Datos de perfil, moneda y módulo de reseñas." />
                </tbody>
              </table>
            </div>
            <Tip>Hacé click en el <strong className={text}>logo de Nuvio</strong> (arriba a la izquierda del panel) para volver al Dashboard desde cualquier sección.</Tip>
          </section>

          {/* ── 4. PRODUCTOS ── */}
          <section id="productos">
            <SectionTitle n={5} icon="📦" title="Gestionar Productos" sub="Crear, editar, importar y organizar tu catálogo" />
            <div className="space-y-8">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>A. Crear o editar un producto</h3>
                <Steps items={[
                  <>Hacé clic en <strong className={text}>"+ Nuevo Producto"</strong> en la sección Productos.</>,
                  <>Completá <strong className={text}>Nombre</strong>, <strong className={text}>Precio de venta</strong> y <strong className={text}>Costo</strong>. Nuvio calcula automáticamente tu porcentaje de ganancia.</>,
                  <>Asigná la <strong className={text}>Categoría</strong> (obligatorio) y la <strong className={text}>Subcategoría</strong> (opcional). Escribí una buena descripción.</>,
                  <>Subí una <strong className={text}>imagen atractiva</strong> del producto. Las imágenes se optimizan automáticamente antes de subir.</>,
                  <>Marcá los atributos: <strong className={text}>Disponible</strong>, <strong className={text}>Destacado</strong>, o <strong className={text}>En oferta</strong> (agrega un badge rojo en el menú).</>,
                  <>Definí la <strong className={text}>modalidad de entrega</strong>: Envío / Retiro en local / Consumir en local. Si no marcás ninguna, aplica para todas.</>,
                  <>Asigná <strong className={text}>etiquetas</strong> al producto para informar a tus clientes (ver detalle abajo).</>,
                  <>Hacé clic en <strong className={text}>"Guardar"</strong>.</>,
                ]} />
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>🏷️ Sistema de etiquetas</h3>
                <p className={`text-sm mb-4 ${muted}`}>Cada producto puede tener dos tipos de etiquetas que aparecen como badges de color en el menú público:</p>
                <div className="space-y-4">
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>Características del producto (checkboxes)</p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        ["🥦", "Vegetariano"],
                        ["🌱", "Vegano"],
                        ["🌾", "Sin TACC"],
                        ["🥛", "Sin lactosa"],
                        ["🌶️", "Picante"],
                        ["✨", "Nuevo"],
                      ].map(([icon, label]) => (
                        <span key={label} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium ${codeBg}`}>{icon} {label}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>Etiquetas personalizadas (texto libre)</p>
                    <p className={`text-sm ${muted}`}>Escribí cualquier etiqueta y presioná <kbd className={`px-1.5 py-0.5 rounded border text-xs font-mono ${codeBg}`}>Enter</kbd>. Podés usar las sugerencias rápidas (Chef, Más vendido, Para compartir, Infantil) o crear las tuyas: "Especial del día", "Sin gluten", "Vegano certificado", etc. Backspace elimina la última etiqueta.</p>
                  </div>
                </div>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>⚖️ Unidad de venta</h3>
                <p className={`text-sm mb-4 ${muted}`}>
                  Definí cómo se cobra cada producto. Esto afecta cómo se muestra el precio en el menú y cómo el cliente selecciona la cantidad al agregar al carrito.
                </p>
                <div className={`rounded-xl overflow-hidden border ${divider}`}>
                  <table className="w-full text-sm">
                    <thead className={`border-b ${divider} ${cardAlt}`}>
                      <tr>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Opción</th>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Precio mostrado</th>
                        <th className={`px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>Típico para</th>
                      </tr>
                    </thead>
                    <tbody>
                      <Row label="Por unidad (default)" desc="$1.500 → precio por 1 artículo. El cliente selecciona cantidad en pasos de 1." />
                      <Row label="Por kg" desc="$8.000/kg → el cliente selecciona gramos en pasos de 250g (0,25 kg)." />
                      <Row label="Por 100g" desc="$3.500/100g → ideal para productos de rotisería o fiambres." />
                      <Row label="Por docena" desc="$2.000/doc → para productos que se venden de a 12 (medialunas, facturas, etc.)." />
                    </tbody>
                  </table>
                </div>
                <Tip>El <strong className={text}>Mozo Virtual</strong> (chat IA del menú público) también conoce las unidades de venta y puede calcular precios: si el cliente pregunta "¿cuánto sale medio kilo?", el asistente responde con el cálculo correcto.</Tip>
              </div>

              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>B. Importación Masiva desde Excel</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <div className="px-5 py-4">
                  <p className={`text-sm mb-4 ${muted}`}>Ideal para la carga inicial o si manejás un catálogo muy grande.</p>
                  <Steps items={[
                    <>En Productos, hacé clic en el botón verde <strong className={text}>"Importar desde Excel"</strong>.</>,
                    <>Descargá el <strong className={text}>Modelo Excel</strong> provisto y completá las columnas en minúsculas: categoria, seccion, producto, precio, descripcion.</>,
                    <>Subí tu archivo <strong className={text}>.xlsx</strong>. Nuvio procesará los datos automáticamente.</>,
                    <>Verificá la <strong className={text}>vista previa</strong>: los productos existentes actualizarán su precio sin duplicarse.</>,
                    <>Hacé clic en <strong className={text}>"Confirmar importación"</strong>.</>,
                  ]} />
                </div>
              </div>

              <Warn>Eliminar un producto <strong className={text}>no se puede deshacer</strong>. Si solo querés ocultarlo temporalmente, usá el toggle de <strong className={text}>Disponible</strong>.</Warn>
            </div>
          </section>

          {/* ── 5. CATEGORÍAS ── */}
          <section id="categorias">
            <SectionTitle n={6} icon="🏷️" title="Categorías Superiores, Categorías y Subcategorías" sub="Organización visual del menú en tres niveles" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Nuvio soporta tres niveles de organización: las <strong className={text}>categorías superiores</strong> agrupan varias categorías (ej: "Comidas", "Bebidas", "Postres"), las <strong className={text}>categorías</strong> agrupan tus productos (ej: "Hamburguesas", "Pizzas") y las <strong className={text}>subcategorías</strong> permiten una organización más fina dentro de cada categoría (ej: "Clásicas" y "Especiales" dentro de "Pizzas"). Las categorías superiores son opcionales: si no las usás, tus categorías se muestran directamente.
            </p>
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>Crear una categoría superior</h3>
                <Steps items={[
                  <>Ir a <strong className={text}>Categorías</strong> en el panel lateral.</>,
                  <>En la sección <strong className={text}>"Categorías Superiores"</strong>, hacer clic en <strong className={text}>"+ Nueva"</strong>.</>,
                  <>Ingresar nombre y orden numérico.</>,
                  <>Desde cada categoría normal, elegí a qué categoría superior pertenece (campo <em>"Categoría superior"</em>).</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>Crear una categoría</h3>
                <Steps items={[
                  <>Hacer clic en <strong className={text}>"+ Nueva Categoría"</strong>.</>,
                  <>Ingresar nombre, orden numérico, imagen (opcional) y categoría superior (opcional).</>,
                  <>Guardar.</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>Gestionar subcategorías</h3>
                <Steps items={[
                  <>En la lista de categorías, hacer clic en el botón amarillo <strong className={text}>"🗂️ Subcategorías"</strong>.</>,
                  <>Desde el modal podés crear, editar y eliminar subcategorías.</>,
                ]} />
              </div>
            </div>
            <Tip>Podés <strong className={text}>reordenar</strong> cualquier nivel arrastrándolo. El orden se refleja exactamente en el menú público. En el menú público las categorías superiores aparecen como secciones <strong className={text}>colapsables</strong>: el cliente las abre o cierra con un toque.</Tip>
          </section>

          {/* ── VARIANTES ── */}
          <section id="variantes">
            <SectionTitle n={7} icon="🔀" title="Grupos de Variantes" sub="Opciones que el cliente elige antes de agregar al carrito (Tamaño, Cocción, Talle, etc.)" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Las variantes son opciones que aplican a uno o varios productos. Por ejemplo: un grupo <strong className={text}>"Tamaño"</strong> con opciones <em>Chico, Mediano, Grande</em>, o <strong className={text}>"Cocción"</strong> con <em>Jugoso, A punto, Bien cocido</em>. Cuando el cliente toca el producto, aparece un modal donde elige antes de agregarlo al carrito.
            </p>
            <div className="space-y-6">
              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>Crear un grupo de variantes</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>En <strong className={text}>Productos</strong>, hacé clic en la pestaña <strong className={text}>"🔀 Variantes"</strong> (entre "+ Nuevo producto" y "Ver lista").</>,
                    <>Tocá <strong className={text}>"+ Nuevo grupo"</strong> y completá:
                      <ul className="list-disc pl-5 mt-2 space-y-1">
                        <li><strong className={text}>Nombre</strong>: ej. "Tamaño", "Cocción".</li>
                        <li><strong className={text}>Obligatorio</strong>: el cliente debe elegir al menos una opción para agregar al carrito.</li>
                        <li><strong className={text}>Selección múltiple</strong>: el cliente puede marcar varias opciones a la vez (vs. elegir una sola).</li>
                      </ul>
                    </>,
                    <>Una vez creado, agregá las <strong className={text}>opciones</strong> escribiendo el nombre y tocando "+ Agregar" (o Enter).</>,
                    <>Las opciones se eliminan tocando la <strong className={text}>×</strong> al lado del nombre. Para desactivar el grupo entero sin borrarlo, usá el toggle <strong className={text}>Activo/Inactivo</strong>.</>,
                  ]} />
                </div>
              </div>

              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>Asignar variantes a un producto</h3>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>Editá el producto desde la lista.</>,
                    <>Bajá hasta la sección <strong className={text}>"Grupos de variantes"</strong>.</>,
                    <>Tocá los grupos que querés asociar (se pueden seleccionar varios).</>,
                    <>Guardá. Los cambios aparecen al instante en el menú público.</>,
                  ]} />
                </div>
              </div>
            </div>
            <Tip>Las variantes elegidas por el cliente se incluyen automáticamente en el mensaje de WhatsApp del pedido. Por ejemplo: "Hamburguesa Doble (Cocción: A punto)".</Tip>
          </section>

          {/* ── 6. EDITOR MASIVO ── */}
          <section id="editor">
            <SectionTitle n={8} icon="📝" title="Editor Masivo" sub="Cambios en bloque para toda tu carta" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Pensado para ajustes por inflación o cambios de temporada. Seleccioná varios productos y aplicá cambios en bloque desde el panel superior.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border-t-2 border-t-indigo-500 border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>💰 Ajustar Precios</h4>
                <p className={`text-sm ${muted}`}>Ingresá un porcentaje (positivo para aumentar, negativo para descontar). Activá el <strong className={text}>redondeo inteligente</strong> para fijar al $10, $50 o $100 más cercano automáticamente.</p>
              </div>
              <div className={`rounded-xl border-t-2 border-t-indigo-500 border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>⚡ Estados Rápidos</h4>
                <p className={`text-sm ${muted}`}>Mové productos a otra categoría, activalos, desactivalos, destacalos o eliminalos todos juntos con un solo clic.</p>
              </div>
            </div>
            <Tip>Ideal para una <strong className={text}>actualización de precios masiva</strong>: cambiás toda la carta en minutos sin entrar a cada producto.</Tip>
          </section>

          {/* ── 7. SABORES ── */}
          <section id="sabores">
            <SectionTitle n={9} icon="🍦" title="Sabores (Heladería y similares)" sub="Para negocios donde el cliente elige sabores o variantes" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              Si tu negocio vende productos donde el cliente elige sabores (helados, pasteles, empanadas, etc.), podés configurar una lista de sabores y habilitarla por producto. El cliente la verá al agregar el producto al carrito.
            </p>
            <div className="space-y-6">
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>A. Configurar la lista de sabores del negocio</h3>
                <Steps items={[
                  <>Ir a <strong className={text}>Configurar Menú → Sabores</strong> en el panel lateral.</>,
                  <>Crear cada sabor con su nombre y categoría (ej: "Dulce de leche" en "Cremosos", "Limón" en "Frutales").</>,
                  <>Los sabores activos estarán disponibles para asignar a productos.</>,
                ]} />
              </div>
              <div>
                <h3 className={`text-sm font-semibold mb-4 ${text}`}>B. Habilitar la selección de sabores en un producto</h3>
                <Steps items={[
                  <>Editá el producto que quieras configurar.</>,
                  <>Activá la opción <strong className={text}>"Permitir selección de sabores"</strong>.</>,
                  <>Definí <strong className={text}>cuántos sabores puede elegir el cliente</strong> (ej: 1 para 1 kg de un sabor, 2 para combinado).</>,
                  <>Opcionalmente, restringí a categorías de sabores específicas.</>,
                  <>Guardá el producto.</>,
                ]} />
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h3 className={`text-sm font-semibold mb-3 ${text}`}>¿Cómo lo ve el cliente?</h3>
                <p className={`text-sm ${muted}`}>
                  Al tocar el producto en el menú público se abre un modal con la lista de sabores disponibles. El cliente elige hasta el máximo permitido (los disponibles aparecen con un círculo <strong className={text}>+</strong> y los elegidos con un <strong className={text}>✓</strong>). El pedido incluye los sabores seleccionados en el mensaje de WhatsApp.
                </p>
              </div>
            </div>
            <Tip>Podés combinar <strong className={text}>unidad de venta por kg</strong> con <strong className={text}>selección de sabores</strong>: el cliente elige cuántos kilos y qué sabores en el mismo modal.</Tip>
          </section>

          {/* ── 8. ASISTENTE IA ── */}
          <section id="ia">
            <SectionTitle n={10} icon="🤖" title="Asistente IA" sub="Gestioná tu catálogo hablando en lenguaje natural" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              El <strong className={text}>Asistente IA</strong> entiende pedidos en español y ejecuta acciones sobre tu menú. Perfecto para cargas rápidas y dudas operativas.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 mb-5">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>✨ Qué puede hacer</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• Crear productos y categorías</li>
                  <li>• Actualizar precios y descripciones</li>
                  <li>• Destacar o pausar productos</li>
                  <li>• Responder dudas sobre Nuvio</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>💬 Ejemplos</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• "Agregá 3 hamburguesas a $12000"</li>
                  <li>• "Subí 10% todos los postres"</li>
                  <li>• "Destacá la pizza napolitana"</li>
                  <li>• "¿Cómo cambio mi URL?"</li>
                </ul>
              </div>
            </div>
            <Tip>Antes de aplicar cambios, el asistente muestra una <strong className={text}>vista previa</strong> para que confirmes. Tus acciones nunca se ejecutan sin tu OK.</Tip>
          </section>

          {/* ── 8. CONFIGURAR MENÚ ── */}
          <section id="configurar">
            <SectionTitle n={11} icon="🎨" title="Configurar el Menú" sub="Identidad visual e información pública" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Toda la <strong className={text}>apariencia e información</strong> que verán tus clientes. Está dividida en pestañas:
            </p>
            <div className="space-y-3">
              {[
                ["1", "Información", "Nombre del negocio, Slug (tu URL: /m/tu-negocio), Descripción, Dirección y Logo."],
                ["2", "Redes", "WhatsApp (el más importante — receptor de pedidos), Instagram, Facebook, Telegram, Twitter/X, Email y Sitio Web."],
                ["3", "Transferencia", "CBU y Alias para que los clientes sepan cómo pagarte."],
                ["4", "Ubicación", "Pegá el código <iframe> de Google Maps para mostrar un mapa interactivo al pie del menú."],
                ["5", "Horarios", 'Configurá días y horas de atención. Podés usar "+ Agregar turno cortado" si cerrás al mediodía.'],
                ["6", "Apariencia", "Elegí el tema por defecto (Oscuro 🌙, Claro ☀️, Cálido ☕ o Personalizado 🎨) y si usás Personalizado, definí el Color principal (fondo), Color de tarjetas y Color secundario. Nuvio elige automáticamente base clara u oscura según la luminosidad de tu color principal para que todo se lea bien."],
                ["7", "Modos de imagen", 'Controlá cómo se muestran las fotos en el menú público, independiente para categorías y productos: "Solo si hay foto subida" (sin placeholder), "Siempre mostrar espacio de foto" (muestra placeholder 🍽️ / 🏷️ si falta), o "Sin fotos (solo texto)" para un menú minimalista.'],
              ].map(([n, title, desc]) => (
                <div key={n} className={`flex items-start gap-4 p-4 rounded-xl border ${card}`}>
                  <div className={`w-8 h-8 rounded-lg border ${divider} ${cardAlt} flex items-center justify-center text-indigo-400 font-bold text-sm shrink-0`}>{n}</div>
                  <div>
                    <h4 className={`font-semibold text-sm ${text}`}>{title}</h4>
                    <p className={`text-sm mt-0.5 ${muted}`}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <Warn>El <strong className={text}>WhatsApp</strong> es el campo más importante. Sin él, el botón de pedidos no funciona. Formato: <code className={`text-xs px-1.5 py-0.5 rounded border ${codeBg}`}>+5491155555555</code></Warn>
          </section>

          {/* ── PROMOCIONES ── */}
          <section id="promociones">
            <SectionTitle n={12} icon="🎁" title="Promociones y Descuentos" sub="Aplicá descuentos automáticos a productos puntuales o a todo el menú" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Las promociones se ven en tiempo real en el menú público: el precio original aparece <strong className={text}>tachado</strong> y al lado el precio con descuento, junto a un badge rojo con el porcentaje o monto. Se calculan automáticamente al sumar al carrito y se reflejan en el total.
            </p>
            <div className="space-y-6">
              <div className={`rounded-xl border ${card} overflow-hidden`}>
                <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                  <h3 className={`text-sm font-semibold ${text}`}>Crear una promoción</h3>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <div className="px-5 py-4">
                  <Steps items={[
                    <>Ir a <strong className={text}>Promociones</strong> en el panel lateral.</>,
                    <>Tocá <strong className={text}>"+ Nueva promoción"</strong> y completá:
                      <ul className="list-disc pl-5 mt-2 space-y-1">
                        <li><strong className={text}>Tipo</strong>: porcentaje (ej. 20% OFF) o monto fijo (ej. -$500).</li>
                        <li><strong className={text}>Producto</strong>: dejalo en "Todos" para aplicar a todo el menú, o elegí uno específico.</li>
                        <li><strong className={text}>Fechas</strong> (opcionales): si las dejás vacías, la promo está activa hasta que la desactives.</li>
                      </ul>
                    </>,
                    <>Activá/desactivá con el toggle. Las promos vencidas se ignoran automáticamente sin tener que borrarlas.</>,
                  ]} />
                </div>
              </div>
            </div>
            <Tip>Si tenés una promo <strong className={text}>específica</strong> para un producto y otra <strong className={text}>global</strong> activa al mismo tiempo, gana la específica del producto.</Tip>
          </section>

          {/* ── PEDIDOS ── */}
          <section id="pedidos">
            <SectionTitle n={13} icon="📋" title="Historial de Pedidos" sub="Cada pedido enviado por WhatsApp queda registrado automáticamente" />
            <p className={`text-sm leading-relaxed mb-6 ${muted}`}>
              Cuando un cliente envía el pedido por WhatsApp, Nuvio guarda los items, la modalidad de entrega, la nota y el total. Vos los gestionás desde el panel para no perder ninguno y para que las estadísticas reflejen solo los pedidos reales.
            </p>
            <div className={`rounded-xl border ${card} overflow-hidden`}>
              <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
                <h3 className={`text-sm font-semibold ${text}`}>Estados disponibles</h3>
                <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
              </div>
              <div className="px-5 py-4 space-y-3">
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>🆕 Nuevo</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>Estado por defecto al recibirlo. Aparece en la lista hasta que lo procesás.</p>
                </div>
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>✓ Listo</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>El pedido fue entregado/cobrado. Cuenta para las estadísticas de venta.</p>
                </div>
                <div className={`p-3 rounded-lg border ${divider} ${cardAlt}`}>
                  <p className={`text-sm font-semibold ${text}`}>✕ Cancelado</p>
                  <p className={`text-xs mt-0.5 ${muted}`}>El cliente no concretó. <strong className={text}>No</strong> ensucia las estadísticas — quedan separados de los pedidos reales.</p>
                </div>
              </div>
            </div>
            <Tip>Filtrá la lista por estado con las pestañas superiores ("Todos", "Nuevo", "Listo", "Cancelado") para ver solo lo que necesites.</Tip>
          </section>

          {/* ── 9. QR ── */}
          <section id="qr">
            <SectionTitle n={14} icon="📱" title="Código QR del Menú" sub="Para mesas, mostrador y flyers" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>Nuvio incrusta tu logo en el centro del QR automáticamente. Podés personalizarlo antes de descargar.</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>🎨 Personalización</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• Color del QR y color de fondo</li>
                  <li>• Presets rápidos: Índigo, Verde, Ámbar, Marino</li>
                  <li>• Logo en el centro (automático)</li>
                </ul>
              </div>
              <div className={`rounded-xl border ${card} p-5`}>
                <h4 className={`font-semibold mb-2 ${text}`}>📤 Exportación</h4>
                <ul className={`text-sm space-y-1 ${muted}`}>
                  <li>• <strong className={text}>PNG</strong>: uso digital (256px – 1024px)</li>
                  <li>• <strong className={text}>SVG</strong>: imprenta profesional (sin pérdida de calidad)</li>
                </ul>
              </div>
            </div>
            <Tip>Para imprimir en carteles o banners, usá siempre el formato <strong className={text}>SVG</strong>: no pierde calidad a ningún tamaño.</Tip>
          </section>

          {/* ── 10. MI CUENTA ── */}
          <section id="cuenta">
            <SectionTitle n={15} icon="⚙️" title="Mi Cuenta" sub="Perfil, seguridad y preferencias" />
            <ul className={`text-sm space-y-3 ${muted}`}>
              {[
                ["Datos de perfil", "Cambiá tu nombre y email."],
                ["Contraseña", "Actualizá tu contraseña de acceso al panel. Las cuentas creadas con Google no tienen esta opción (el acceso es siempre vía Google)."],
                ["Moneda de referencia", "Elegí el símbolo que aparece en los precios (ej: $, USD, €)."],
                ["Módulo de Reseñas", "Activá o desactivá la sección de reseñas en el menú público para que los clientes dejen su opinión y calificación."],
              ].map(([label, desc]) => (
                <li key={label} className="flex items-start gap-2">
                  <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                  <span><strong className={text}>{label}:</strong> {desc}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* ── 11. ANALÍTICA ── */}
          <section id="analitica">
            <SectionTitle n={16} icon="📊" title="Analítica" sub="Estadísticas de visitas y engagement" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              Filtrá por período: <span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>Hoy</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>7 días</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>30 días</span><span className={`text-xs px-2 py-0.5 rounded-full border mx-1 ${codeBg}`}>Todo</span>
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ["👁️", "Visitas", "Cuántas veces alguien abrió tu menú. Ver gráfico por día en la pestaña 📊 Visitas."],
                ["💬", "Clicks WA", "Cuántas veces un cliente inició un pedido por WhatsApp."],
                ["🎯", "Conversión", "Porcentaje de visitantes que terminaron iniciando un pedido."],
                ["🏆", "Top Productos", "Ranking con 🥇🥈🥉 de los más clickeados. En la pestaña 🍽️ Productos."],
              ].map(([icon, title, desc]) => (
                <div key={title} className={`rounded-xl border ${card} p-4`}>
                  <div className="text-xl mb-1.5">{icon}</div>
                  <h4 className={`font-semibold text-sm mb-1 ${text}`}>{title}</h4>
                  <p className={`text-xs ${muted}`}>{desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ── 12. MENÚ PÚBLICO ── */}
          <section id="publico">
            <SectionTitle n={17} icon="🍽️" title="El Menú Público" sub="Lo que ven tus clientes" />
            <p className={`text-sm leading-relaxed mb-5 ${muted}`}>
              Accesible en <code className={`text-xs px-1.5 py-0.5 rounded border ${codeBg}`}>nuvio.app/m/tu-slug</code>. No requiere descargas, ni registros ni contraseñas de los clientes.
            </p>
            <div className={`rounded-xl border ${card} p-5`}>
              <h3 className={`text-sm font-semibold mb-3 ${text}`}>Qué ve el cliente</h3>
              <ul className={`text-sm space-y-2 ${muted}`}>
                {[
                  "Logo, nombre y descripción del negocio con botones a redes sociales.",
                  "Tabs de categorías en forma de píldoras para saltar entre secciones. En mobile scrollean con el dedo; en PC podés mantener apretado y arrastrar para navegar.",
                  "Categorías superiores colapsables: el cliente abre y cierra cada grupo con un toque. Tocar una categoría normal abre automáticamente su grupo padre.",
                  "Productos con imagen, nombre, descripción, precio y badges (Oferta 🔴, Envío, Retiro, Local).",
                  "Etiquetas de producto: badges de color con características (🥦 Vegetariano, 🌾 Sin TACC, etc.) y etiquetas personalizadas (⭐ Chef, 🔥 Más vendido, o cualquier texto custom).",
                  "Sección de productos destacados al inicio del menú.",
                  "Buscador de productos por nombre.",
                  "Botón para alternar entre tema Oscuro / Claro / Cálido / Personalizado.",
                  "Mozo Virtual 💬: botón flotante con pulso animado, abre un chat con IA que responde dudas sobre el menú, recomienda productos y ayuda a armar el pedido.",
                  "Mapa interactivo, horarios de atención y CBU/Alias al pie del menú.",
                  "Sección de reseñas de clientes (si está activada en Mi Cuenta).",
                ].map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-indigo-400 shrink-0">→</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── 13. CARRITO ── */}
          <section id="carrito">
            <SectionTitle n={18} icon="🛒" title="Carrito y Pedidos por WhatsApp" sub="El proceso de compra del cliente" />
            <div className="space-y-5">
              <Steps items={[
                <>El cliente navega y toca <strong className={text}>"+"</strong> para agregar productos al carrito.</>,
                <>Aparece el botón flotante <strong className={text}>"Ver pedido 🛒"</strong> en la esquina inferior.</>,
                <>Al abrirlo puede ajustar cantidades y ver el <strong className={text}>total estimado</strong>.</>,
                <>Hace clic en <strong className={text}>"Enviar pedido por WhatsApp"</strong>.</>,
                <><strong className={text}>¡Listo!</strong> Nuvio redacta el mensaje automáticamente y abre WhatsApp directo en tu chat.</>,
              ]} />
              <div>
                <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${muted}`}>Ejemplo de mensaje que recibís</p>
                <div className={`rounded-xl border p-5 font-mono text-xs leading-relaxed ${waBg}`}>
                  Hola! Quiero hacer el siguiente pedido en [Tu negocio]:<br /><br />
                  • 2x Hamburguesa Doble — $24.000<br />
                  • 1x Papas Medianas — $4.500<br />
                  • 1x Gaseosa 500ml — $2.000<br /><br />
                  <strong>Total: $30.500</strong><br /><br />
                  Menú: nuvio.app/m/tu-slug
                </div>
              </div>
              <Warn>Para que el carrito funcione, necesitás tener configurado tu <strong className={text}>número de WhatsApp</strong> en <em>Configurar Menú → Redes</em>.</Warn>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>💾 Carrito persistente</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <p className={`text-sm ${muted}`}>Si el cliente cierra el menú y vuelve dentro de las <strong className={text}>4 horas</strong>, encuentra su carrito intacto. Productos que ya no existen o están desactivados se descartan silenciosamente al restaurar.</p>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>📚 Modo solo lectura (catálogo)</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <p className={`text-sm ${muted}`}>Si querés que el menú funcione como vidriera (mostrar precios sin pedidos), desactivá el toggle <strong className={text}>"Habilitar carrito"</strong> en <em>Configurar Menú → Carrito</em>. Se ocultan los botones "+", el drawer y el botón flotante.</p>
              </div>

              <div className={`rounded-xl border ${card} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h4 className={`font-semibold text-sm ${text}`}>🔍 Filtros en el menú público</h4>
                  <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">NUEVO</span>
                </div>
                <p className={`text-sm ${muted}`}>Bajo el buscador aparecen chips para filtrar por <strong className={text}>"En oferta"</strong>, <strong className={text}>"Destacados"</strong> y por las <strong className={text}>etiquetas</strong> que pusiste a tus productos. El cliente puede combinar varios filtros al mismo tiempo.</p>
              </div>
            </div>
          </section>

          {/* ── 14. FAQ ── */}
          <section id="faq">
            <SectionTitle n={19} icon="❓" title="Preguntas Frecuentes" sub="Las dudas más comunes" />
            <div className="space-y-3">
              {[
                ["¿Cómo cambio la URL de mi menú?", "En Configurar Menú → Información, editá el campo \"Slug\". Después de guardar, tu menú estará disponible en la nueva dirección."],
                ["¿Los cambios se ven en tiempo real?", "Sí. Cuando guardás cambios en productos, precios o apariencia, se reflejan inmediatamente en el menú público."],
                ["¿Qué pasa si deshabilito un producto?", "Deja de aparecer en el menú pero queda guardado en el panel. Podés volver a activarlo cuando quieras."],
                ["¿Los clientes necesitan crear una cuenta?", "No. El menú público es completamente abierto, sin login ni registro para los clientes."],
                ["¿Nuvio cobra comisión por los pedidos?", "No. Los pedidos van directo a tu WhatsApp sin intermediarios y sin comisión."],
                ["¿Cómo activo las reseñas de clientes?", "En Mi Cuenta, activá el Módulo de Reseñas. Los clientes verán la sección en el pie del menú."],
                ["¿Puedo usar etiquetas personalizadas en mis productos?", "Sí. En la sección Etiquetas de cada producto hay dos partes: checkboxes de características (Vegetariano, Sin TACC, etc.) y un campo de texto libre donde podés escribir cualquier etiqueta y presionar Enter. Las etiquetas que ya usaste aparecen como sugerencias automáticas."],
                ["¿Para qué sirven las Categorías Superiores?", "Sirven para agrupar varias categorías bajo un título común (ej: \"Comidas\" agrupa \"Hamburguesas\", \"Pizzas\" y \"Empanadas\"). En el menú público aparecen como secciones colapsables. Son opcionales: si no las usás, tus categorías se muestran directamente."],
                ["¿Puedo mostrar mi menú sin fotos?", "Sí. En Configurar Menú → Apariencia, usá los Modos de imagen. Elegí \"Sin fotos (solo texto)\" para un look minimalista. Podés configurarlo independiente para categorías y productos."],
                ["¿Puedo cambiar el tipo de negocio (rubro)?", "Sí, en cualquier momento desde Configurar Menú → Información. El cambio actualiza automáticamente las etiquetas sugeridas en productos, el vocabulario del menú público (\"menú\" vs \"catálogo\", \"Mozo Virtual\" vs \"Asistente\") y el comportamiento del Asistente IA."],
                ["¿Para qué sirve la Unidad de Venta?", "Definí si tu producto se cobra por unidad, por kg, por 100g o por docena. El precio en el menú muestra el sufijo correspondiente ($8.000/kg, $3.500/100g, $2.000/doc) y el carrito ajusta la cantidad en consecuencia. El Mozo Virtual también entiende las unidades y puede calcular precios si el cliente pregunta, por ejemplo, cuánto sale medio kilo."],
                ["¿Cómo configuro los sabores para una heladería?", "Primero creá los sabores en Configurar Menú → Sabores. Luego, en cada producto, activá \"Permitir selección de sabores\" y definí cuántos puede elegir el cliente. Al agregar el producto al carrito, el cliente verá la lista de sabores disponibles."],
                ["¿Qué es el Mozo Virtual?", "Es un asistente con IA en el menú público que responde dudas de tus clientes, recomienda productos y los ayuda a armar el pedido. Entiende las unidades de venta y los sabores. Aparece como botón flotante con ícono 💬."],
                ["¿Cómo uso el Asistente IA del panel?", "Entrá a Asistente IA en el panel lateral y escribí lo que querés hacer en lenguaje natural (\"agregá 5 pizzas a $15000\", \"subí 10% las bebidas\"). El asistente te muestra una vista previa antes de aplicar los cambios."],
                ["¿Cómo inicio sesión si creé mi cuenta con Google?", "Usá siempre el botón \"Continuar con Google\". Las cuentas Google no tienen contraseña propia."],
                ["¿Necesito soporte?", "Hacé clic en el botón verde \"Soporte\" en la barra superior del panel para contactarnos por WhatsApp."],
              ].map(([q, a]) => (
                <div key={q} className={`rounded-xl border ${card} p-5`}>
                  <h4 className={`font-semibold text-sm mb-1.5 ${text}`}>{q}</h4>
                  <p className={`text-sm ${muted}`}>{a}</p>
                </div>
              ))}
            </div>
          </section>

        </div>

        {/* Footer */}
        <footer className={`mt-16 pt-8 border-t ${divider} text-center`}>
          <img src="/nuvio-logo-full.png" alt="Nuvio" className={`h-7 w-auto object-contain mx-auto mb-3 opacity-50 ${dark ? "invert" : ""}`} />
          <p className={`text-sm ${muted}`}>Manual de Usuario v1.4 · 2026</p>
          <p className={`text-xs mt-1 ${muted}`}>¿Dudas? Contactanos por WhatsApp desde el botón de Soporte en el panel.</p>
        </footer>

      </main>
    </div>
  );
}
