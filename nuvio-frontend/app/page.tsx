import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-950">

      {/* Blobs de fondo */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-48 -right-48 w-125 h-125 rounded-full blur-3xl bg-indigo-600/20" />
        <div className="absolute -bottom-48 -left-48 w-125 h-125 rounded-full blur-3xl bg-violet-600/15" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl bg-indigo-500/8" />
      </div>

      {/* Card */}
      <div className="relative w-full max-w-105 mx-4 rounded-2xl border border-slate-700/60 bg-slate-900/80 backdrop-blur-xl shadow-2xl shadow-black/50 p-10 text-center">

        {/* Logo */}
        <div className="flex justify-center mb-5">
          <div className="h-16 w-16 rounded-2xl overflow-hidden bg-white shadow-lg shadow-indigo-500/35">
            <img src="/nuvio-icon.png" alt="Nuvio" className="h-full w-full object-contain" />
          </div>
        </div>

        {/* Brand label */}
        <p className="text-xs font-semibold tracking-widest uppercase text-indigo-400 mb-3">
          Nuvio Studio
        </p>

        {/* Headline */}
        <h1 className="text-3xl font-bold tracking-tight text-white leading-tight mb-3">
          Tu menú digital,<br />sin complicaciones.
        </h1>

        <p className="text-slate-400 text-sm leading-relaxed mb-8">
          Gestioná tu comercio, categorías y productos desde un panel simple y moderno.
        </p>

        {/* Feature pills */}
        <div className="flex justify-center gap-2 flex-wrap mb-8">
          {[
            { icon: "📱", label: "Menú digital" },
            { icon: "🏷️", label: "Categorías" },
            { icon: "📊", label: "Estadísticas" },
            { icon: "🔗", label: "Link & NFC" },
          ].map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-1.5 rounded-full bg-slate-800/70 border border-slate-700/50 px-3 py-1.5"
            >
              <span className="text-sm">{f.icon}</span>
              <span className="text-xs text-slate-300 font-medium">{f.label}</span>
            </div>
          ))}
        </div>

        {/* CTA */}
        <Link
          href="/login"
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-all duration-200 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25"
        >
          Iniciar sesión
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </Link>

        <div className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          <Link href="/terminos" className="hover:text-slate-400 transition">Términos</Link>
          <Link href="/privacidad" className="hover:text-slate-400 transition">Privacidad</Link>
          <Link href="/arrepentimiento" className="hover:text-slate-400 transition">Arrepentimiento</Link>
        </div>
        <p className="mt-3 text-xs text-slate-700">
          © 2025 Nuvio Studio
        </p>

      </div>
    </div>
  );
}
