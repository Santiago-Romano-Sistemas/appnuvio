"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const SLIDE_COUNT = 15;

type Theme = "dark" | "light";

export default function PropuestaPage() {
  const [idx, setIdx] = useState(0);
  const [theme, setTheme] = useState<Theme>("dark");
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const goNext = useCallback(() => setIdx((i) => Math.min(i + 1, SLIDE_COUNT - 1)), []);
  const goPrev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), []);
  const goTo = useCallback((n: number) => setIdx(Math.max(0, Math.min(n, SLIDE_COUNT - 1))), []);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); goNext(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goPrev(); }
      else if (e.key === "Home") { e.preventDefault(); goTo(0); }
      else if (e.key === "End") { e.preventDefault(); goTo(SLIDE_COUNT - 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, goTo]);

  function onTouchStart(e: React.TouchEvent) { touchStartX.current = e.touches[0].clientX; touchEndX.current = null; }
  function onTouchMove(e: React.TouchEvent) { touchEndX.current = e.touches[0].clientX; }
  function onTouchEnd() {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const delta = touchStartX.current - touchEndX.current;
    if (Math.abs(delta) > 50) { delta > 0 ? goNext() : goPrev(); }
    touchStartX.current = null; touchEndX.current = null;
  }

  // Paleta basada en el theme principal de Nuvio (indigo-600 + emerald-500 + slate)
  const isDark = theme === "dark";
  const bg = isDark ? "#0a0c14" : "#f8fafc";
  const bgAlt = isDark ? "#0f1220" : "#ffffff";
  const cardBg = isDark ? "rgba(255,255,255,0.03)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0";
  const text = isDark ? "#f1f5f9" : "#0f172a";
  const textMuted = isDark ? "#94a3b8" : "#64748b";
  const textDim = isDark ? "#64748b" : "#94a3b8";
  const accent = "#6366f1"; // indigo-500
  const accentGreen = "#10b981"; // emerald-500
  const accentGradient = "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)";

  return (
    <div
      className={`propuesta-root theme-${theme}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      style={{ background: bg, color: text }}
    >
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');

        .propuesta-root {
          font-family: 'Inter', system-ui, sans-serif;
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          position: fixed;
          inset: 0;
          -webkit-font-smoothing: antialiased;
          transition: background 0.3s ease, color 0.3s ease;
        }
        .propuesta-root *::selection { background: ${accent}; color: #fff; }

        .slider {
          display: flex;
          transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
          height: 100vh;
          width: ${SLIDE_COUNT * 100}vw;
        }
        .slide {
          width: 100vw;
          height: 100vh;
          flex-shrink: 0;
          padding: clamp(2rem, 5vw, 4.5rem) clamp(1.25rem, 5vw, 5rem);
          box-sizing: border-box;
          position: relative;
          overflow-y: auto;
          overflow-x: hidden;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .slide::-webkit-scrollbar { width: 0; }

        @media (max-width: 768px) {
          .slide {
            padding: 1.5rem 1rem;
            justify-content: flex-start;
            padding-top: 4rem;
            padding-bottom: 6rem;
          }
        }

        .glow-tr {
          position: absolute; width: 700px; height: 700px;
          background: radial-gradient(circle, ${isDark ? "rgba(99, 102, 241, 0.18)" : "rgba(99, 102, 241, 0.10)"} 0%, rgba(0,0,0,0) 70%);
          top: -350px; right: -350px; border-radius: 50%; pointer-events: none;
        }
        .glow-bl {
          position: absolute; width: 800px; height: 800px;
          background: radial-gradient(circle, ${isDark ? "rgba(139, 92, 246, 0.15)" : "rgba(139, 92, 246, 0.08)"} 0%, rgba(0,0,0,0) 70%);
          bottom: -400px; left: -400px; border-radius: 50%; pointer-events: none;
        }
        .glow-c {
          position: absolute; width: 900px; height: 900px;
          background: radial-gradient(circle, ${isDark ? "rgba(99, 102, 241, 0.10)" : "rgba(99, 102, 241, 0.05)"} 0%, rgba(0,0,0,0) 65%);
          top: 50%; left: 50%; transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none;
        }

        .grid-bg {
          position: absolute; inset: 0;
          background-image:
            linear-gradient(${isDark ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.04)"} 1px, transparent 1px),
            linear-gradient(90deg, ${isDark ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.04)"} 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse at center, black 30%, transparent 75%);
          pointer-events: none;
        }

        .controls {
          position: fixed; bottom: 1.5rem; right: 1.5rem; z-index: 50;
          display: flex; gap: 0.6rem; align-items: center;
        }
        .ctrl {
          background: ${isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.9)"};
          border: 1px solid ${cardBorder};
          color: ${text};
          width: 42px; height: 42px;
          border-radius: 999px;
          display: flex; justify-content: center; align-items: center;
          cursor: pointer;
          transition: all 0.25s ease;
          backdrop-filter: blur(10px);
          font-size: 1.1rem;
        }
        .ctrl:hover {
          background: ${accent}; color: #fff; border-color: ${accent};
          transform: translateY(-2px);
          box-shadow: 0 10px 30px rgba(99,102,241,0.4);
        }
        .ctrl:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }
        .ctrl:disabled:hover { background: ${isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.9)"}; color: ${text}; border-color: ${cardBorder}; box-shadow: none; }

        .progress {
          position: fixed; top: 0; left: 0; right: 0; height: 3px;
          background: ${isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"}; z-index: 50;
        }
        .progress-bar {
          height: 100%;
          background: ${accentGradient};
          transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .slide-counter {
          position: fixed; bottom: 1.9rem; left: 1.5rem; z-index: 50;
          font-size: 0.7rem; color: ${textDim};
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.1em;
          background: ${isDark ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.7)"};
          padding: 0.4rem 0.8rem;
          border-radius: 999px;
          backdrop-filter: blur(10px);
          border: 1px solid ${cardBorder};
        }

        .badge-glow {
          background: ${isDark ? "rgba(99,102,241,0.12)" : "rgba(99,102,241,0.08)"};
          border: 1px solid ${isDark ? "rgba(99,102,241,0.35)" : "rgba(99,102,241,0.25)"};
          color: ${accent};
          padding: 0.45rem 1.1rem;
          border-radius: 999px;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          display: inline-flex; align-items: center; gap: 0.5rem;
        }
        .pulse-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: ${accent};
          box-shadow: 0 0 0 0 ${accent}b3;
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(99,102,241, 0.7); }
          70% { box-shadow: 0 0 0 12px rgba(99,102,241, 0); }
          100% { box-shadow: 0 0 0 0 rgba(99,102,241, 0); }
        }

        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }
        .float { animation: float 5s ease-in-out infinite; }

        .grad-text {
          background: ${accentGradient};
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .feature-card {
          background: ${cardBg};
          border: 1px solid ${cardBorder};
          border-radius: 1.25rem;
          padding: clamp(1.25rem, 2.5vw, 2rem);
          transition: all 0.3s ease;
          height: 100%;
          backdrop-filter: blur(10px);
        }
        .feature-card:hover {
          border-color: ${isDark ? "rgba(99,102,241,0.35)" : "rgba(99,102,241,0.5)"};
          transform: translateY(-4px);
          box-shadow: ${isDark ? "0 20px 40px rgba(0,0,0,0.3)" : "0 20px 40px rgba(99,102,241,0.15)"};
        }
        .feature-card.highlight {
          background: ${isDark ? "linear-gradient(180deg, rgba(99,102,241,0.08), rgba(139,92,246,0.04))" : "linear-gradient(180deg, rgba(99,102,241,0.05), rgba(255,255,255,1))"};
          border-color: ${isDark ? "rgba(99,102,241,0.4)" : "rgba(99,102,241,0.3)"};
        }

        .icon-box {
          width: 48px; height: 48px;
          border-radius: 0.75rem;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.4rem;
          margin-bottom: 1.25rem;
        }

        .check-li {
          display: flex; align-items: flex-start; gap: 0.7rem;
          color: ${text};
          font-size: 0.95rem;
          line-height: 1.55;
        }
        .check-li > span {
          display: block;
          flex: 1;
          min-width: 0;
        }
        .check-li strong {
          font-weight: 700;
          color: ${text};
        }
        .check-li::before {
          content: "✓";
          color: ${accentGreen};
          font-weight: 800;
          flex-shrink: 0;
          margin-top: 1px;
          line-height: 1.55;
        }

        .stat-card {
          background: ${cardBg};
          border: 1px solid ${cardBorder};
          border-radius: 1rem;
          padding: clamp(1.25rem, 2.5vw, 1.75rem);
          transition: all 0.3s ease;
        }
        .stat-card:hover { transform: translateY(-2px); border-color: ${accent}; }

        .section-eyebrow {
          color: ${accent};
          font-size: clamp(0.8rem, 1vw, 0.95rem); font-weight: 700;
          letter-spacing: 0.2em; text-transform: uppercase;
          display: inline-block;
          margin-bottom: 0.75rem;
        }
        .section-title {
          font-size: clamp(2.6rem, 7vw, 6rem);
          font-weight: 900;
          line-height: 1.02;
          letter-spacing: -0.025em;
          margin-top: 0.5rem;
        }

        .hero-mockup-left {
          position: absolute;
          left: -60px; top: 50%;
          width: 280px; height: auto;
          transform: translateY(-50%) rotate(-8deg);
          opacity: 0.45;
          filter: drop-shadow(0 30px 60px rgba(99,102,241,0.2));
          z-index: 1;
          pointer-events: none;
          animation: float 7s ease-in-out infinite;
        }
        .hero-mockup-right {
          position: absolute;
          right: -100px; top: 50%;
          width: 480px; height: auto;
          transform: translateY(-50%) rotate(6deg);
          opacity: 0.3;
          filter: drop-shadow(0 30px 60px rgba(139,92,246,0.2));
          z-index: 1;
          pointer-events: none;
          animation: float 9s ease-in-out infinite;
        }
        @media (max-width: 1024px) {
          .hero-mockup-left, .hero-mockup-right { display: none; }
        }

        .dots {
          position: fixed; bottom: 1.9rem; left: 50%; transform: translateX(-50%);
          z-index: 50; display: flex; gap: 0.5rem; align-items: center;
          padding: 0.5rem 0.9rem; border-radius: 999px;
          background: ${isDark ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.7)"};
          backdrop-filter: blur(10px);
          border: 1px solid ${cardBorder};
        }
        .dot {
          width: 8px; height: 8px; border-radius: 50%;
          background: ${isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)"};
          border: none; cursor: pointer; padding: 0;
          transition: all 0.3s ease;
        }
        .dot:hover { background: ${isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)"}; }
        .dot.active {
          background: ${accent};
          width: 24px; border-radius: 999px;
          box-shadow: 0 0 12px rgba(99,102,241,0.5);
        }
        @media (max-width: 640px) {
          .dots { display: none; }
        }

        .btn-primary {
          display: inline-flex; align-items: center; gap: 0.6rem;
          padding: 1.1rem 2.2rem;
          background: ${accentGradient};
          color: #fff;
          font-weight: 700;
          border-radius: 999px;
          font-size: 1rem;
          text-decoration: none;
          box-shadow: 0 10px 40px rgba(99,102,241,0.4);
          transition: all 0.25s ease;
          border: none; cursor: pointer;
        }
        .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 15px 50px rgba(99,102,241,0.55); }
        .btn-secondary {
          display: inline-flex; align-items: center; gap: 0.6rem;
          padding: 1.1rem 2.2rem;
          background: transparent;
          color: ${text};
          font-weight: 600;
          border-radius: 999px;
          font-size: 1rem;
          text-decoration: none;
          border: 1px solid ${cardBorder};
          transition: all 0.25s ease;
        }
        .btn-secondary:hover {
          background: ${isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"};
          border-color: ${accent};
        }

        @media (max-width: 900px) {
          .demo-grid { grid-template-columns: 1fr !important; gap: 2rem !important; }
          .floating-msg { right: 0 !important; bottom: 30px !important; max-width: 180px !important; font-size: 0.65rem !important; }
          .ia-grid { grid-template-columns: 1fr !important; gap: 1.75rem !important; }
          .bulk-grid { grid-template-columns: 1fr !important; gap: 1.75rem !important; }
        }
        @media (max-width: 640px) {
          .extra-service { grid-template-columns: 1fr !important; text-align: center; }
        }

        /* Tabla benchmark — scroll horizontal en mobile sin romper layout */
        .bench-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .bench-wrap table { min-width: 600px; }
        @media (max-width: 640px) {
          .bench-wrap th, .bench-wrap td { padding: 0.85rem 1rem !important; font-size: 0.85rem !important; }
        }

        @media print {
          @page { size: landscape; margin: 0; }

          /* Forzar que TODOS los colores e imágenes se impriman tal cual */
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }

          .propuesta-root { position: relative; height: auto; overflow: visible; background: #0a0c14 !important; color: #f1f5f9 !important; }
          .slider { display: block !important; transform: none !important; height: auto !important; width: 100% !important; }
          .slide { page-break-after: always; break-inside: avoid; height: 100vh !important; width: 100vw !important; background: #0a0c14 !important; color: #f1f5f9 !important; }
          .controls, .progress, .slide-counter, .dots, .no-print { display: none !important; }

          /* Fallback: reemplazar texto con gradient (background-clip: text) por color sólido visible */
          .grad-text {
            background: none !important;
            -webkit-background-clip: initial !important;
            background-clip: initial !important;
            color: #818cf8 !important;
            -webkit-text-fill-color: #818cf8 !important;
          }
          .step-number {
            background: none !important;
            -webkit-background-clip: initial !important;
            background-clip: initial !important;
            color: #6366f1 !important;
            -webkit-text-fill-color: #6366f1 !important;
            opacity: 0.4 !important;
          }

          /* Forzar tema dark en PDF: las stat-card y feature-card siempre con fondo oscuro */
          .feature-card, .stat-card {
            background: rgba(255,255,255,0.04) !important;
            border-color: rgba(255,255,255,0.12) !important;
            color: #f1f5f9 !important;
          }
          .section-eyebrow { color: #818cf8 !important; }
        }
      `}</style>

      <div className="grid-bg" />

      <div className="progress">
        <div className="progress-bar" style={{ width: `${((idx + 1) / SLIDE_COUNT) * 100}%` }} />
      </div>

      <div className="slide-counter no-print">
        {String(idx + 1).padStart(2, "0")} <span style={{ opacity: 0.4 }}>/ {String(SLIDE_COUNT).padStart(2, "0")}</span>
      </div>

      <div className="controls no-print">
        <button className="ctrl" onClick={toggleTheme} title={isDark ? "Modo claro" : "Modo oscuro"} aria-label="Cambiar tema">
          {isDark ? "☀" : "☾"}
        </button>
        <button className="ctrl" onClick={goPrev} disabled={idx === 0} title="Anterior (←)" aria-label="Anterior">‹</button>
        <button className="ctrl" onClick={goNext} disabled={idx === SLIDE_COUNT - 1} title="Siguiente (→)" aria-label="Siguiente">›</button>
        <button className="ctrl" onClick={() => window.print()} title="Guardar como PDF" aria-label="PDF">⬇</button>
      </div>

      <div className="dots no-print">
        {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
          <button
            key={i}
            className={`dot ${i === idx ? "active" : ""}`}
            onClick={() => goTo(i)}
            aria-label={`Ir al slide ${i + 1}`}
          />
        ))}
      </div>

      <div className="slider" style={{ transform: `translateX(-${idx * 100}vw)` }}>

        {/* SLIDE 1 — PORTADA */}
        <section className="slide">
          <div className="glow-tr" />
          <div className="glow-bl" />
          <img src="/mockup-cel.png" alt="" className="hero-mockup-left" aria-hidden="true" />
          <img src="/mockup-laptop.png" alt="" className="hero-mockup-right" aria-hidden="true" />

          <div style={{ position: "relative", zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", maxWidth: 1100, margin: "0 auto", width: "100%" }}>
            <div className="badge-glow" style={{ marginBottom: "2rem" }}>
              <span className="pulse-dot" /> NUVIO STUDIO · 2026
            </div>
            <img
              src="/nuvio-hero.png"
              alt="Nuvio"
              className="float"
              style={{ width: 140, height: 140, objectFit: "contain", marginBottom: "2rem", filter: isDark ? "drop-shadow(0 20px 60px rgba(99,102,241,0.4))" : "drop-shadow(0 20px 60px rgba(99,102,241,0.25))" }}
            />
            <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 5.5rem)", fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: "1.5rem" }}>
              El menú digital<br />
              que <span className="grad-text">vende por vos</span>.
            </h1>
            <p style={{ fontSize: "clamp(1rem, 1.5vw, 1.4rem)", color: textMuted, fontWeight: 300, maxWidth: 720, lineHeight: 1.5, paddingTop: "1.5rem", borderTop: `1px solid ${cardBorder}` }}>
              Carta digital + carrito por WhatsApp + analítica.<br />
              Listo en menos de 5 minutos.
            </p>
          </div>
        </section>

        {/* SLIDE 2 — EL PROBLEMA */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem" }}>
              <span style={{ color: "#ef4444", fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" }}>El problema</span>
              <h2 className="section-title">
                ¿Por qué estás <span style={{ color: "#ef4444" }}>perdiendo plata</span> hoy?
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1.25rem" }}>
              {[
                { icon: "🖨️", title: "Cartas desactualizadas", text: "Imprimir cuesta plata cada vez que cambia un precio. Y los PDFs estáticos quedan viejos al día siguiente." },
                { icon: "💬", title: "WhatsApp caótico", text: "Pedidos sin formato, clientes que tardan en elegir, totales mal calculados, mensajes perdidos en el chat." },
                { icon: "🙈", title: "Ceguera comercial", text: "No sabés qué productos miran, qué les llama la atención, ni por qué no terminan de comprar." },
                { icon: "⏱️", title: "Cuello de botella", text: "En horario pico tu equipo se traba respondiendo dudas básicas que un buen menú resolvería solo." },
              ].map((p) => (
                <div key={p.title} className="feature-card" style={{ borderColor: isDark ? "rgba(239,68,68,0.18)" : "rgba(239,68,68,0.25)" }}>
                  <div className="icon-box" style={{ background: "rgba(239,68,68,0.1)" }}>{p.icon}</div>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 700, marginBottom: "0.5rem" }}>{p.title}</h3>
                  <p style={{ color: textMuted, fontSize: "0.92rem", lineHeight: 1.5 }}>{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 3 — LA SOLUCIÓN */}
        <section className="slide">
          <div className="glow-c" />
          <div style={{ position: "relative", zIndex: 10, textAlign: "center", maxWidth: 1200, margin: "0 auto" }}>
            <span className="section-eyebrow">La solución</span>
            <h2 style={{ fontSize: "clamp(2.5rem, 7vw, 6rem)", fontWeight: 900, lineHeight: 1.1, marginTop: "1.5rem", marginBottom: "2rem", letterSpacing: "-0.025em" }}>
              Tu carta vive en un<br />
              <span className="grad-text">link, un QR y un chip NFC</span>.
            </h2>
            <p style={{ fontSize: "clamp(1.1rem, 2vw, 1.6rem)", color: textMuted, maxWidth: 950, margin: "0 auto", lineHeight: 1.5, fontWeight: 400 }}>
              Tus clientes piden por <strong style={{ color: text }}>WhatsApp con un toque</strong>.<br />
              Vos editás todo desde tu <strong style={{ color: text }}>celular, tablet o PC</strong>.
            </p>
            <div style={{ marginTop: "3rem", display: "flex", gap: "1rem", flexWrap: "wrap", justifyContent: "center" }}>
              {[
                { i: "🔗", t: "Link público" },
                { i: "📱", t: "QR con tu logo" },
                { i: "📡", t: "Chip NFC" },
              ].map((c) => (
                <div key={c.t} style={{ padding: "0.85rem 1.4rem", borderRadius: 999, background: cardBg, border: `1px solid ${cardBorder}`, fontSize: "0.95rem", fontWeight: 600 }}>
                  <span style={{ fontSize: "1.2rem", marginRight: "0.5rem" }}>{c.i}</span>{c.t}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 4 — DIFERENCIAL CRÍTICO: EDITOR MASIVO vs. INFLACIÓN */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2rem" }}>
              <span className="section-eyebrow">Diferencial crítico</span>
              <h2 className="section-title">
                Subí precios por inflación en <span className="grad-text">1 click</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.3fr)", gap: "2.5rem", alignItems: "center" }} className="bulk-grid">
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <p style={{ color: text, fontSize: "1.1rem", lineHeight: 1.6 }}>
                  Editor Masivo vs. Inflación. Olvidate de editar producto por producto: seleccioná todo, aplicá un <strong style={{ color: accent }}>+15%</strong> con redondeo inteligente, y listo.
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Ajuste de precios con porcentaje positivo o negativo.</span></li>
                  <li className="check-li"><span>Redondeo automático al $10, $50 o $100 más cercano.</span></li>
                  <li className="check-li"><span>Activar, desactivar o mover de categoría en bloque.</span></li>
                  <li className="check-li"><span>Importación masiva desde Excel: 100 productos en 2 minutos.</span></li>
                </ul>
                <div style={{ padding: "1rem 1.25rem", borderRadius: "0.75rem", background: isDark ? "rgba(99,102,241,0.08)" : "rgba(99,102,241,0.05)", border: `1px solid ${isDark ? "rgba(99,102,241,0.25)" : "rgba(99,102,241,0.15)"}` }}>
                  <p style={{ fontSize: "0.9rem", color: accent, margin: 0 }}>
                    ⚡ Lo que antes te llevaba <strong>una tarde</strong>, ahora son <strong>30 segundos</strong>.
                  </p>
                </div>
              </div>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: 0, background: "rgba(99,102,241,0.15)", filter: "blur(100px)", borderRadius: "50%" }} />
                <img
                  src="/dashboard-bulk.png"
                  alt="Editor masivo"
                  style={{ position: "relative", zIndex: 2, width: "100%", height: "auto", borderRadius: "1rem", boxShadow: isDark ? "0 30px 60px rgba(0,0,0,0.5)" : "0 30px 60px rgba(0,0,0,0.15)", border: `1px solid ${cardBorder}` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 5 — INNOVACIÓN: IA APLICADA (ASISTENTE IA DEL PANEL) */}
        <section className="slide">
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2rem" }}>
              <span className="section-eyebrow">Innovación</span>
              <h2 className="section-title">
                Asistente Virtual <span className="grad-text">24/7</span> en tu panel
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: "2.5rem", alignItems: "center" }} className="ia-grid">
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: 0, background: "rgba(139,92,246,0.18)", filter: "blur(100px)", borderRadius: "50%" }} />
                <img
                  src="/dashboard-ai.png"
                  alt="Asistente IA del panel"
                  style={{ position: "relative", zIndex: 2, width: "100%", height: "auto", borderRadius: "1rem", boxShadow: isDark ? "0 30px 60px rgba(0,0,0,0.5)" : "0 30px 60px rgba(0,0,0,0.15)", border: `1px solid ${cardBorder}` }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                <h3 style={{ fontSize: "1.6rem", fontWeight: 800, color: text, lineHeight: 1.2 }}>
                  Asistente IA del Panel
                </h3>
                <p style={{ color: text, fontSize: "1.1rem", lineHeight: 1.6 }}>
                  Gestioná tu catálogo <strong style={{ color: accent }}>hablando</strong>. Le decís <em>"Subí 10% las pizzas"</em> o <em>"Creá una descripción gourmet para este postre"</em> y la IA lo hace por vos.
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Bulk pricing y reorganización por lenguaje natural.</span></li>
                  <li className="check-li"><span>Generación automática de descripciones que venden.</span></li>
                  <li className="check-li"><span>Auditoría del menú: detecta huecos y oportunidades.</span></li>
                  <li className="check-li"><span>Sugerencias de combos y promos basadas en tu catálogo real.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 6 — MOZO VIRTUAL 24/7 (en el menú público) */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2rem" }}>
              <span className="section-eyebrow">Mozo virtual</span>
              <h2 className="section-title">
                Mesero Virtual <span className="grad-text">24/7</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2.2fr) minmax(0, 1fr)", gap: "2rem", alignItems: "center" }} className="ia-grid">
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: 0, background: "rgba(99,102,241,0.18)", filter: "blur(140px)", borderRadius: "50%" }} />
                <img
                  src="/menu-ejemplo.png"
                  alt="Mesero virtual integrado en el menú público"
                  style={{ position: "relative", zIndex: 2, width: "100%", height: "auto", maxHeight: "min(88vh, 900px)", objectFit: "contain", borderRadius: "1rem", boxShadow: isDark ? "0 30px 60px rgba(0,0,0,0.5)" : "0 30px 60px rgba(0,0,0,0.15)", border: `1px solid ${cardBorder}` }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <p style={{ color: text, fontSize: "1.05rem", lineHeight: 1.6 }}>
                  Integrado en tu menú, responde dudas sobre <strong style={{ color: accent }}>ingredientes, alergias y sugerencias del día</strong> sin interrumpir a tu personal.
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  <li className="check-li"><span>"¿Tienen algo sin gluten?" → lo recomienda en el momento.</span></li>
                  <li className="check-li"><span>"¿Cuánto sale medio kilo?" → calcula con tus precios reales.</span></li>
                  <li className="check-li"><span>"¿A qué hora abren los domingos?" → consulta tus horarios.</span></li>
                  <li className="check-li"><span>No depende de vos: vende también cuando dormís.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 7 — GESTIÓN: CENTRO DE CONTROL */}
        <section className="slide">
          <div className="glow-c" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2rem" }}>
              <span className="section-eyebrow">Gestión</span>
              <h2 className="section-title">
                El <span className="grad-text">Centro de Control</span> de tu negocio
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: "2.5rem", alignItems: "center" }} className="ia-grid">
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: 0, background: "rgba(99,102,241,0.15)", filter: "blur(100px)", borderRadius: "50%" }} />
                <img
                  src="/panel-estadistica.png"
                  alt="Panel de estadísticas Nuvio"
                  style={{ position: "relative", zIndex: 2, width: "100%", height: "auto", borderRadius: "1rem", boxShadow: isDark ? "0 30px 60px rgba(0,0,0,0.5)" : "0 30px 60px rgba(0,0,0,0.15)", border: `1px solid ${cardBorder}` }}
                />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                <p style={{ color: text, fontSize: "1.1rem", lineHeight: 1.6 }}>
                  <strong style={{ color: accent }}>Analítica de negocio real</strong>. Nuvio te muestra qué productos son los más vistos y en qué momento abandonan el carrito. Tomá decisiones basadas en datos, no en intuiciones.
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Productos top y abandono de carrito en tiempo real.</span></li>
                  <li className="check-li"><span>Control de stock: si se agota, se oculta solo del menú.</span></li>
                  <li className="check-li"><span>Pedidos con estados: <strong>Nuevo</strong> → <strong>Preparando</strong> → <strong>Entregado</strong>.</span></li>
                  <li className="check-li"><span>Picos por hora y día para planear mejor la operación.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 8 — ANÁLISIS COMPARATIVO (BENCHMARK) */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem" }}>
              <span className="section-eyebrow">Análisis comparativo</span>
              <h2 className="section-title">Benchmark de Mercado</h2>
            </div>
            <div className="bench-wrap" style={{ background: cardBg, border: `1px solid ${cardBorder}`, borderRadius: "1.25rem", backdropFilter: "blur(10px)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${isDark ? "rgba(16,185,129,0.4)" : "rgba(16,185,129,0.3)"}` }}>
                    <th style={{ padding: "1.25rem 2rem", color: accentGreen, fontWeight: 800, fontSize: "1rem", letterSpacing: "0.02em" }}>Característica</th>
                    <th style={{ padding: "1.25rem 2rem", color: textMuted, fontWeight: 700, fontSize: "1rem" }}>Carta PDF / Física</th>
                    <th style={{ padding: "1.25rem 2rem", color: accentGreen, fontWeight: 800, fontSize: "1rem" }}>Nuvio Studio</th>
                  </tr>
                </thead>
                <tbody style={{ fontSize: "1rem" }}>
                  {[
                    { f: "Actualización de Precios", o: "Lenta / Costosa", n: "Instantánea (Bulk Edit)" },
                    { f: "Tecnología de Acceso", o: "Sólo QR / Papel", n: "QR + NFC + Link" },
                    { f: "Inteligencia Artificial", o: "No disponible", n: "Asistente Nativo" },
                    { f: "Analítica de Clientes", o: "Inexistente", n: "Dashboard en Tiempo Real" },
                  ].map((row, i, arr) => (
                    <tr key={row.f} style={{ borderBottom: i === arr.length - 1 ? "none" : `1px solid ${cardBorder}` }}>
                      <td style={{ padding: "1.25rem 2rem", color: text, fontWeight: 500 }}>{row.f}</td>
                      <td style={{ padding: "1.25rem 2rem", color: textDim }}>{row.o}</td>
                      <td style={{ padding: "1.25rem 2rem", color: accentGreen, fontWeight: 700 }}>{row.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* SLIDE 9 — FUNCIONA PARA TU RUBRO */}
        <section className="slide">
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem" }}>
              <span className="section-eyebrow">Casos de uso</span>
              <h2 className="section-title">Funciona para tu rubro</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem" }}>
              {[
                { e: "🍽️", t: "Bar / Restaurante / Pastelería", d: "Cartas dinámicas, promos del día, pedidos por WhatsApp." },
                { e: "🥖", t: "Panadería", d: "Mostrá productos del día, encargos con anticipación." },
                { e: "🥩", t: "Carnicería", d: "Cortes, precios por kilo y pedidos para retirar o delivery." },
                { e: "🥬", t: "Verdulería", d: "Productos frescos del día con precios actualizables al toque." },
                { e: "🧀", t: "Fiambrería", d: "Variedad de cortes, precios por 100g, pedidos rápidos." },
                { e: "🍦", t: "Heladería", d: "Sabores, cuartos kilo y combos. Tu cliente arma su pedido." },
                { e: "🍰", t: "Pastelería / Catering", d: "Encargos con anticipación, nota personalizada del cliente." },
                { e: "🏪", t: "Almacén / Kiosco", d: "Catálogo entero por Excel y pedidos para envío a domicilio." },
                { e: "🍷", t: "Vinoteca", d: "Etiquetas, añadas, maridajes. Convertí curaduría en venta." },
                { e: "🛍️", t: "Comercios generales", d: "Cualquier rubro con catálogo: el sistema se adapta." },
              ].map((c) => (
                <div key={c.t} className="feature-card">
                  <div style={{ fontSize: "2rem", marginBottom: "0.6rem" }}>{c.e}</div>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.4rem", lineHeight: 1.25 }}>{c.t}</h3>
                  <p style={{ color: textMuted, fontSize: "0.85rem", lineHeight: 1.5 }}>{c.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 10 — DISEÑADO PARA VENDER MÁS (Ecosistema/Features) */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span className="section-eyebrow">Ecosistema</span>
              <h2 className="section-title">
                Diseñado para <span className="grad-text">vender más</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem" }}>
              <div className="feature-card">
                <div className="icon-box" style={{ background: "rgba(99,102,241,0.1)" }}>👤</div>
                <h3 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "1.25rem" }}>Para tu cliente</h3>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Menú con tu identidad: logo, colores y modo claro u oscuro.</span></li>
                  <li className="check-li"><span>Carrito con envío directo a WhatsApp.</span></li>
                  <li className="check-li"><span>Buscador y filtros por etiqueta, oferta y destacados.</span></li>
                  <li className="check-li"><span>Horarios y ubicación con Google Maps embebido.</span></li>
                  <li className="check-li"><span>Sistema de reseñas que genera prueba social y motiva el consumo.</span></li>
                  <li className="check-li"><span>Mozo Virtual con IA que responde dudas del menú las 24 horas.</span></li>
                </ul>
              </div>
              <div className="feature-card highlight" style={{ position: "relative" }}>
                <div style={{ position: "absolute", top: -12, right: 16, background: accentGradient, color: "#fff", fontSize: "0.65rem", fontWeight: 800, padding: "0.3rem 0.7rem", borderRadius: 999, letterSpacing: "0.05em" }}>CORE</div>
                <div className="icon-box" style={{ background: "rgba(99,102,241,0.15)" }}>🏪</div>
                <h3 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "1.25rem" }}>Para vos</h3>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Cargá cientos de productos con foto, descripción y etiquetas.</span></li>
                  <li className="check-li"><span>Editor masivo para ajustar toda la carta en un solo click.</span></li>
                  <li className="check-li"><span>Variantes de tamaño y cocción, más sabores para heladería.</span></li>
                  <li className="check-li"><span>Promociones por porcentaje o monto fijo, con fechas y alcance.</span></li>
                  <li className="check-li"><span>Historial de pedidos con estados Nuevo, Listo y Cancelado.</span></li>
                  <li className="check-li"><span>Editás todo desde el celular, la tablet o la computadora.</span></li>
                </ul>
              </div>
              <div className="feature-card">
                <div className="icon-box" style={{ background: "rgba(139,92,246,0.12)" }}>🤖</div>
                <h3 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.4rem" }}>Inteligencia artificial</h3>
                <p style={{ fontSize: "0.9rem", color: textMuted, marginBottom: "1.25rem" }}>Te ahorra horas de trabajo manual.</p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li"><span>Asistente IA en el panel: le decís "subí 10% las pizzas" y lo hace por vos.</span></li>
                  <li className="check-li"><span>Carga inicial por Excel: 100 productos en 2 minutos.</span></li>
                  <li className="check-li"><span>Analítica para tomar mejores decisiones de venta.</span></li>
                  <li className="check-li"><span>SEO y Open Graph para que tu link se vea premium en redes.</span></li>
                  <li className="check-li"><span>QR personalizable con tu logo en formato PNG o SVG.</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 11 — POR QUÉ NUVIO: LO QUE NO TIENE LA COMPETENCIA */}
        <section className="slide">
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span className="section-eyebrow">Por qué Nuvio</span>
              <h2 className="section-title">
                Lo que <span style={{ color: accent }}>no</span> tiene la competencia
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1.25rem" }}>
              {[
                { e: "🤖", t: "Inteligencia artificial real", d: "Asistente IA que carga, edita y responde por vos. Ningún competidor lo tiene." },
                { e: "📡", t: "Chip NFC incluido", d: "Tu cliente apoya el celular en la mesa y el menú aparece. Único en el mercado." },
                { e: "🛟", t: "Soporte 24/7", d: "Te respondemos por WhatsApp todos los días. No te dejamos solo." },
                { e: "💸", t: "Sin comisión por venta", d: "No te cobramos un % cada vez que vendés. Plan mensual fijo y listo." },
                { e: "📲", t: "WhatsApp directo", d: "No necesitás integrar pasarela de pago. Cobrás como cobrás siempre." },
                { e: "🎨", t: "100% personalizable", d: "Color principal, tipografía, modo oscuro/claro, banners, layout. Tu marca, no la nuestra." },
                { e: "🌎", t: "Multi-rubro", d: "Gastro, panadería, carnicería, vinoteca, indumentaria… La app se adapta a cada uno." },
                { e: "🔄", t: "Actualizaciones constantes", d: "Cada mes sumamos features nuevos sin costo extra." },
              ].map((d) => (
                <div key={d.t} className="feature-card">
                  <div style={{ fontSize: "2rem", marginBottom: "0.6rem" }}>{d.e}</div>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "0.4rem" }}>{d.t}</h3>
                  <p style={{ color: textMuted, fontSize: "0.88rem", lineHeight: 1.5 }}>{d.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 12 — EL IMPACTO: RESULTADOS QUE VAS A VER */}
        <section className="slide" style={{ background: bgAlt }}>
          <div className="glow-c" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%", textAlign: "center" }}>
            <div style={{ marginBottom: "3rem" }}>
              <span className="section-eyebrow">El impacto</span>
              <h2 className="section-title">Resultados que vas a ver</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.25rem" }}>
              {[
                { v: "5 min", l: "para tener tu menú online" },
                { v: "100+", l: "productos importados desde Excel en 2 minutos" },
                { v: "3 toques", l: "del cliente al pedido por WhatsApp" },
                { v: "0%", l: "de comisión por venta. Siempre." },
              ].map((s) => (
                <div key={s.l} className="stat-card" style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", minHeight: 200 }}>
                  <p style={{ fontSize: "clamp(2.2rem, 4.5vw, 3.5rem)", fontWeight: 900, lineHeight: 1, marginBottom: "1rem", margin: 0 }}>
                    <span className="grad-text">{s.v}</span>
                  </p>
                  <p style={{ color: textMuted, fontSize: "0.9rem", lineHeight: 1.4, marginTop: "1rem" }}>{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 13 — CÓMO FUNCIONA */}
        <section className="slide">
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "3rem" }}>
              <span className="section-eyebrow">El proceso</span>
              <h2 className="section-title">
                Empezás en <span className="grad-text">3 pasos</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.5rem" }}>
              {[
                { n: "01", t: "Te registrás", d: "Cargás los datos de tu negocio: logo, dirección, WhatsApp, redes. Listo para arrancar." },
                { n: "02", t: "Subís productos", d: "Por Excel, con la IA o uno por uno. Categorías, variantes, fotos, etiquetas." },
                { n: "03", t: "Compartís el menú", d: "Link público, QR personalizado o chip NFC. Vinculá redes, WhatsApp y empezá a recibir pedidos." },
              ].map((s) => (
                <div key={s.n} className="feature-card" style={{ display: "flex", flexDirection: "column", justifyContent: "flex-start", gap: "1rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                    <div style={{ flexShrink: 0, width: 56, height: 56, borderRadius: "0.85rem", background: accentGradient, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem", fontWeight: 900, boxShadow: "0 10px 30px rgba(99,102,241,0.4)", letterSpacing: "-0.02em" }}>{s.n}</div>
                    <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${accent}66, transparent)` }} />
                  </div>
                  <h3 style={{ fontSize: "1.5rem", fontWeight: 800, color: text, lineHeight: 1.2 }}>{s.t}</h3>
                  <p style={{ color: textMuted, fontSize: "0.95rem", lineHeight: 1.55, margin: 0 }}>{s.d}</p>
                </div>
              ))}
            </div>

            {/* Servicio "Cargamos por vos" */}
            <div style={{ marginTop: "2.5rem", padding: "1.75rem", borderRadius: "1.25rem", background: isDark ? "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.05))" : "linear-gradient(135deg, rgba(99,102,241,0.08), rgba(139,92,246,0.04))", border: `1px solid ${isDark ? "rgba(99,102,241,0.25)" : "rgba(99,102,241,0.18)"}` }}>
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "1.5rem", alignItems: "center" }} className="extra-service">
                <div style={{ fontSize: "3rem" }}>🛟</div>
                <div>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "0.5rem" }}>¿No tenés tiempo? Lo cargamos por vos</h3>
                  <p style={{ color: textMuted, fontSize: "0.92rem", lineHeight: 1.55, marginBottom: "0.75rem" }}>
                    Servicio opcional de carga inicial profesional. Vos solo nos pasás las fotos y los datos del negocio, nosotros nos encargamos del resto.
                  </p>
                  <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                    <span style={{ padding: "0.5rem 0.9rem", borderRadius: 999, background: cardBg, border: `1px solid ${cardBorder}`, fontSize: "0.85rem", fontWeight: 600 }}>
                      <strong style={{ color: accent }}>$40.000</strong> hasta 100 productos
                    </span>
                    <span style={{ padding: "0.5rem 0.9rem", borderRadius: 999, background: cardBg, border: `1px solid ${cardBorder}`, fontSize: "0.85rem", fontWeight: 600 }}>
                      <strong style={{ color: accent }}>$70.000</strong> hasta 250 productos
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 14 — PLANES */}
        <section className="slide" style={{ background: bgAlt }}>
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span className="section-eyebrow">Planes</span>
              <h2 className="section-title">
                Elegí el plan que <span style={{ color: accent }}>te conviene</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
              {[
                {
                  name: "Básico", price: "$25.000", sub: "/mes",
                  features: ["Hasta 100 productos", "Carrito por WhatsApp", "QR personalizable", "1 categoría superior", "Soporte por WhatsApp"],
                  cta: "Empezar",
                  highlight: false,
                },
                {
                  name: "Profesional", price: "$40.000", sub: "/mes",
                  features: ["Hasta 300 productos", "Editor masivo", "Variantes y promociones", "Asistente IA básico", "Soporte prioritario"],
                  cta: "Más popular",
                  highlight: true,
                },
                {
                  name: "Premium", price: "$50.000", sub: "/mes",
                  features: ["Hasta 1000 productos", "Analítica completa", "Mozo Virtual con IA", "Importación Excel", "Chip NFC incluido"],
                  cta: "Quiero el Premium",
                  highlight: false,
                },
              ].map((p) => (
                <div key={p.name} className={`feature-card ${p.highlight ? "highlight" : ""}`} style={{ position: "relative" }}>
                  {p.highlight && (
                    <div style={{ position: "absolute", top: -12, left: "50%", transform: "translateX(-50%)", background: accentGradient, color: "#fff", fontSize: "0.65rem", fontWeight: 800, padding: "0.3rem 0.9rem", borderRadius: 999, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>RECOMENDADO</div>
                  )}
                  <h3 style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: "0.5rem" }}>{p.name}</h3>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem", marginBottom: "1.5rem" }}>
                    <span style={{ fontSize: "clamp(2rem, 4vw, 2.5rem)", fontWeight: 900 }} className={p.highlight ? "grad-text" : ""}>{p.price}</span>
                    <span style={{ color: textMuted, fontSize: "0.9rem" }}>{p.sub}</span>
                  </div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.7rem", marginBottom: "1.5rem" }}>
                    {p.features.map((f) => (
                      <li key={f} className="check-li"><span>{f}</span></li>
                    ))}
                  </ul>
                  <div style={{
                    padding: "0.85rem", borderRadius: "0.6rem",
                    background: p.highlight ? accentGradient : (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"),
                    color: p.highlight ? "#fff" : text,
                    border: p.highlight ? "none" : `1px solid ${cardBorder}`,
                    textAlign: "center", fontWeight: 700, fontSize: "0.9rem",
                  }}>
                    {p.cta}
                  </div>
                </div>
              ))}
            </div>
            <p style={{ textAlign: "center", color: textMuted, fontSize: "0.85rem", marginTop: "2rem" }}>
              💡 Sin contratos largos · cancelás cuando quieras · sin comisión por venta
            </p>
          </div>
        </section>

        {/* SLIDE 15 — CIERRE */}
        <section className="slide">
          <div className="glow-tr" />
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, textAlign: "center", maxWidth: 1000, margin: "0 auto" }}>
            <h2 style={{ fontSize: "clamp(2rem, 5.5vw, 4.8rem)", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.02em", marginBottom: "1.5rem" }}>
              Mucho más que un QR:<br />
              el menú que <span className="grad-text">multiplica tus ventas</span>.
            </h2>
            <p style={{ fontSize: "clamp(1rem, 1.5vw, 1.25rem)", color: textMuted, marginBottom: "3rem", maxWidth: 760, marginLeft: "auto", marginRight: "auto", lineHeight: 1.55 }}>
              Convertí tu WhatsApp en una máquina de ventas automatizada.<br />
              Pedidos claros, rápidos y sin errores.
            </p>
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", marginBottom: "3rem" }}>
              <a
                href="https://wa.me/5491173713810?text=Hola!%20Vi%20la%20propuesta%20de%20Nuvio%20y%20me%20gustar%C3%ADa%20recibir%20asesoramiento%20sobre%20c%C3%B3mo%20digitalizar%20mi%20menú.%20%C2%BFPodemos%20coordinar%20una%20charla%3F"
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/></svg>
                Pedir asesoramiento por WhatsApp
              </a>
              <a
                href="https://nuviostudio.com"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                Conocé todos nuestros servicios →
              </a>
            </div>
            <div style={{ paddingTop: "2rem", borderTop: `1px solid ${cardBorder}`, color: textMuted, fontSize: "0.85rem" }}>
              <p style={{ margin: 0, fontWeight: 600, color: text }}>Nuvio Studio · 2026</p>
              <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem" }}>
                <a href="mailto:nuviostudioarg@gmail.com" style={{ color: textMuted, textDecoration: "none" }}>nuviostudioarg@gmail.com</a>
                <span style={{ margin: "0 0.6rem", opacity: 0.4 }}>·</span>
                <a href="https://wa.me/5491173713810" target="_blank" rel="noreferrer" style={{ color: textMuted, textDecoration: "none" }}>+54 9 11 7371-3810</a>
              </p>
              <p style={{ margin: "0.4rem 0 0", fontSize: "0.8rem" }}>
                <a href="https://nuviostudio.com" target="_blank" rel="noreferrer" style={{ color: accent, textDecoration: "none", fontWeight: 600 }}>nuviostudio.com</a>
              </p>
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
