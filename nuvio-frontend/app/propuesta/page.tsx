"use client";

import { useEffect, useState, useCallback } from "react";

const SLIDE_COUNT = 11;

export default function PropuestaPage() {
  const [idx, setIdx] = useState(0);

  const goNext = useCallback(() => setIdx((i) => Math.min(i + 1, SLIDE_COUNT - 1)), []);
  const goPrev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), []);
  const goTo = useCallback((n: number) => setIdx(Math.max(0, Math.min(n, SLIDE_COUNT - 1))), []);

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

  return (
    <div className="propuesta-root">
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');

        .propuesta-root {
          font-family: 'Inter', system-ui, sans-serif;
          background: #09090b;
          color: #fff;
          width: 100vw;
          height: 100vh;
          overflow: hidden;
          position: fixed;
          inset: 0;
          -webkit-font-smoothing: antialiased;
        }
        .propuesta-root *::selection { background: #deff9a; color: #000; }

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
          padding: 4rem 5rem;
          box-sizing: border-box;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        @media (max-width: 768px) {
          .slide { padding: 2rem 1.5rem; }
        }

        .glow-tr {
          position: absolute; width: 700px; height: 700px;
          background: radial-gradient(circle, rgba(222, 255, 154, 0.18) 0%, rgba(0,0,0,0) 70%);
          top: -350px; right: -350px; border-radius: 50%; pointer-events: none;
        }
        .glow-bl {
          position: absolute; width: 800px; height: 800px;
          background: radial-gradient(circle, rgba(99, 102, 241, 0.12) 0%, rgba(0,0,0,0) 70%);
          bottom: -400px; left: -400px; border-radius: 50%; pointer-events: none;
        }
        .glow-c {
          position: absolute; width: 900px; height: 900px;
          background: radial-gradient(circle, rgba(222, 255, 154, 0.08) 0%, rgba(0,0,0,0) 65%);
          top: 50%; left: 50%; transform: translate(-50%, -50%); border-radius: 50%; pointer-events: none;
        }

        .grid-bg {
          position: absolute; inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse at center, black 30%, transparent 75%);
          pointer-events: none;
        }

        .controls {
          position: fixed; bottom: 2rem; right: 2rem; z-index: 50;
          display: flex; gap: 0.75rem; align-items: center;
        }
        .ctrl {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.12);
          color: #fff;
          width: 44px; height: 44px;
          border-radius: 999px;
          display: flex; justify-content: center; align-items: center;
          cursor: pointer;
          transition: all 0.25s ease;
          backdrop-filter: blur(10px);
          font-size: 1.1rem;
        }
        .ctrl:hover { background: #deff9a; color: #000; border-color: #deff9a; transform: translateY(-2px); }
        .ctrl:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }
        .ctrl:disabled:hover { background: rgba(255,255,255,0.06); color: #fff; border-color: rgba(255,255,255,0.12); }

        .progress {
          position: fixed; top: 0; left: 0; right: 0; height: 3px;
          background: rgba(255,255,255,0.05); z-index: 50;
        }
        .progress-bar {
          height: 100%; background: linear-gradient(90deg, #deff9a, #a3d65c);
          transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .slide-counter {
          position: fixed; bottom: 2.4rem; left: 2rem; z-index: 50;
          font-size: 0.75rem; color: rgba(255,255,255,0.4);
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.1em;
        }

        .badge-glow {
          background: rgba(222,255,154,0.1);
          border: 1px solid rgba(222,255,154,0.3);
          color: #deff9a;
          padding: 0.4rem 1rem;
          border-radius: 999px;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          display: inline-flex; align-items: center; gap: 0.5rem;
        }
        .pulse-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #deff9a;
          box-shadow: 0 0 0 0 rgba(222,255,154, 0.7);
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(222,255,154, 0.7); }
          70% { box-shadow: 0 0 0 12px rgba(222,255,154, 0); }
          100% { box-shadow: 0 0 0 0 rgba(222,255,154, 0); }
        }

        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }
        .float { animation: float 5s ease-in-out infinite; }

        .grad-text {
          background: linear-gradient(135deg, #fff 0%, #deff9a 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .feature-card {
          background: linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 1.25rem;
          padding: 2rem;
          transition: all 0.3s ease;
          height: 100%;
        }
        .feature-card:hover {
          border-color: rgba(222,255,154,0.25);
          transform: translateY(-4px);
        }
        .feature-card.highlight {
          background: linear-gradient(180deg, rgba(222,255,154,0.06) 0%, rgba(222,255,154,0.01) 100%);
          border-color: rgba(222,255,154,0.3);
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
          color: #d4d4d8;
          font-size: 0.95rem;
          line-height: 1.5;
        }
        .check-li::before {
          content: "✓";
          color: #deff9a;
          font-weight: 800;
          flex-shrink: 0;
          margin-top: 1px;
        }

        .stat-card {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 1rem;
          padding: 1.5rem;
        }

        @media print {
          @page { size: landscape; margin: 0; }
          .propuesta-root { position: relative; height: auto; overflow: visible; }
          .slider { display: block !important; transform: none !important; height: auto !important; width: 100% !important; }
          .slide { page-break-after: always; break-inside: avoid; height: 100vh !important; width: 100vw !important; }
          .controls, .progress, .slide-counter, .no-print { display: none !important; }
        }

        .mobile-mock {
          width: 280px;
          aspect-ratio: 9/19;
          background: #18181b;
          border-radius: 2rem;
          border: 8px solid #27272a;
          box-shadow: 0 20px 60px rgba(222,255,154,0.15), 0 0 100px rgba(222,255,154,0.1);
          position: relative;
          overflow: hidden;
        }
        .mobile-mock::before {
          content: "";
          position: absolute; top: 12px; left: 50%; transform: translateX(-50%);
          width: 80px; height: 6px; background: #000; border-radius: 999px; z-index: 10;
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
        <button className="ctrl" onClick={goPrev} disabled={idx === 0} title="Anterior (←)" aria-label="Anterior">‹</button>
        <button className="ctrl" onClick={goNext} disabled={idx === SLIDE_COUNT - 1} title="Siguiente (→)" aria-label="Siguiente">›</button>
        <button className="ctrl" onClick={() => window.print()} title="Guardar como PDF" aria-label="PDF">⬇</button>
      </div>

      <div className="slider" style={{ transform: `translateX(-${idx * 100}vw)` }}>

        {/* SLIDE 1 — PORTADA */}
        <section className="slide">
          <div className="glow-tr" />
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", maxWidth: 1100, margin: "0 auto", width: "100%" }}>
            <div className="badge-glow" style={{ marginBottom: "2rem" }}>
              <span className="pulse-dot" /> NUVIO STUDIO · 2026
            </div>
            <img
              src="/nuvio-hero.png"
              alt="Nuvio"
              className="float"
              style={{ width: 180, height: 180, objectFit: "contain", marginBottom: "2.5rem", filter: "drop-shadow(0 20px 60px rgba(222,255,154,0.3))" }}
            />
            <h1 style={{ fontSize: "clamp(2.5rem, 6vw, 5.5rem)", fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: "2rem" }}>
              El menú digital<br />
              que <span className="grad-text">vende por vos</span>.
            </h1>
            <p style={{ fontSize: "clamp(1rem, 1.5vw, 1.4rem)", color: "#a1a1aa", fontWeight: 300, maxWidth: 700, lineHeight: 1.5, paddingTop: "1.5rem", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
              Carta digital + carrito por WhatsApp + analítica.<br />
              Listo en menos de 5 minutos.
            </p>
          </div>
        </section>

        {/* SLIDE 2 — EL PROBLEMA */}
        <section className="slide" style={{ background: "#0c0c0f" }}>
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "3rem" }}>
              <span style={{ color: "#f87171", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>El problema</span>
              <h2 style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                ¿Por qué estás <span style={{ color: "#f87171" }}>perdiendo plata</span> hoy?
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
              {[
                { icon: "🖨️", title: "Cartas desactualizadas", text: "Imprimir cuesta plata cada vez que cambia un precio. Y los PDFs estáticos quedan viejos al día siguiente." },
                { icon: "💬", title: "WhatsApp caótico", text: "Pedidos sin formato, clientes que tardan en elegir, totales mal calculados, mensajes perdidos en el chat." },
                { icon: "🙈", title: "Ceguera comercial", text: "No sabés qué productos miran, qué les llama la atención, ni por qué no terminan de comprar." },
                { icon: "⏱️", title: "Cuello de botella", text: "En horario pico tu equipo se traba respondiendo dudas básicas que un buen menú resolvería solo." },
              ].map((p) => (
                <div key={p.title} className="feature-card" style={{ borderColor: "rgba(248,113,113,0.15)" }}>
                  <div className="icon-box" style={{ background: "rgba(248,113,113,0.1)" }}>{p.icon}</div>
                  <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem" }}>{p.title}</h3>
                  <p style={{ color: "#a1a1aa", fontSize: "0.95rem", lineHeight: 1.5 }}>{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 3 — LA SOLUCIÓN EN UNA FRASE */}
        <section className="slide">
          <div className="glow-c" />
          <div style={{ position: "relative", zIndex: 10, textAlign: "center", maxWidth: 1100, margin: "0 auto" }}>
            <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>La solución</span>
            <h2 style={{ fontSize: "clamp(1.8rem, 4.5vw, 4rem)", fontWeight: 800, lineHeight: 1.25, marginTop: "1.5rem", letterSpacing: "-0.02em" }}>
              Tu carta vive en un <span style={{ color: "#deff9a", borderBottom: "4px solid #deff9a", paddingBottom: 4 }}>link y un QR</span>.<br /><br />
              Tus clientes piden por WhatsApp con <span className="grad-text">un toque</span>.<br /><br />
              Vos editás todo desde <span style={{ color: "#71717a" }}>el celular</span>.
            </h2>
          </div>
        </section>

        {/* SLIDE 4 — DEMO VISUAL */}
        <section className="slide" style={{ background: "#0c0c0f" }}>
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>Demo</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Así se ve tu negocio en Nuvio
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3rem", alignItems: "center" }}>
              <div style={{ display: "flex", justifyContent: "center", position: "relative" }}>
                <div style={{ position: "absolute", inset: 0, background: "rgba(222,255,154,0.15)", filter: "blur(80px)", borderRadius: "50%" }} />
                <div className="mobile-mock" style={{ position: "relative", zIndex: 2 }}>
                  <div style={{ padding: "2.5rem 1rem 1rem", height: "100%", overflow: "hidden", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", paddingBottom: "0.75rem", borderBottom: "1px solid #27272a" }}>
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#deff9a", display: "flex", alignItems: "center", justifyContent: "center", color: "#000", fontWeight: 800, fontSize: "0.85rem" }}>R</div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: "0.8rem", fontWeight: 700, margin: 0 }}>Restaurante Luis</p>
                        <p style={{ fontSize: "0.65rem", color: "#71717a", margin: 0 }}>📍 Buenos Aires</p>
                      </div>
                    </div>
                    {[
                      { n: "Pizza Muzzarella", p: "$2.500", d: "Mozzarella, oliva y orégano" },
                      { n: "Hamburguesa Doble", p: "$3.200", d: "Carne, cheddar, panceta" },
                      { n: "Ensalada Caesar", p: "$2.800", d: "Hojas frescas, parmesano" },
                    ].map((it, i) => (
                      <div key={i} style={{ display: "flex", gap: "0.5rem", padding: "0.6rem", borderRadius: "0.5rem", background: "#1f1f23", border: "1px solid #27272a" }}>
                        <div style={{ width: 38, height: 38, borderRadius: "0.4rem", background: "#deff9a", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1rem" }}>🍕</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: "0.7rem", fontWeight: 700, margin: 0, color: "#fff" }}>{it.n}</p>
                          <p style={{ fontSize: "0.55rem", color: "#71717a", margin: "1px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.d}</p>
                          <p style={{ fontSize: "0.7rem", fontWeight: 700, margin: "2px 0 0", color: "#deff9a" }}>{it.p}</p>
                        </div>
                        <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#deff9a", color: "#000", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, alignSelf: "center", fontSize: "0.85rem" }}>+</div>
                      </div>
                    ))}
                    <div style={{ marginTop: "auto", padding: "0.6rem", borderRadius: "999px", background: "#22c55e", color: "#fff", fontSize: "0.7rem", fontWeight: 700, textAlign: "center" }}>
                      💬 Pedir por WhatsApp
                    </div>
                  </div>
                </div>
                <div style={{ position: "absolute", right: -40, bottom: 60, background: "#fff", color: "#000", padding: "0.9rem", borderRadius: "0.75rem", boxShadow: "0 20px 40px rgba(0,0,0,0.4)", maxWidth: 240, borderLeft: "4px solid #22c55e", zIndex: 3 }}>
                  <p style={{ fontWeight: 700, fontSize: "0.75rem", margin: 0, color: "#16a34a" }}>📱 Pedido entrante</p>
                  <p style={{ fontSize: "0.7rem", color: "#525252", marginTop: 4, lineHeight: 1.4 }}>"Hola! 1 Pizza Muzzarella + 1 Hamburguesa Doble. Total: $5.700"</p>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                <div style={{ background: "linear-gradient(135deg, #18181b 0%, #0c0c0f 100%)", borderRadius: "1rem", border: "1px solid #27272a", padding: "1.5rem", boxShadow: "0 30px 60px rgba(0,0,0,0.5)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", paddingBottom: "1rem", borderBottom: "1px solid #27272a", marginBottom: "1rem" }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#facc15" }} />
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
                    <span style={{ fontSize: "0.7rem", color: "#71717a", marginLeft: "0.75rem" }}>nuvio.app/dashboard</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.75rem", marginBottom: "1rem" }}>
                    {[{ l: "Visitas", v: "1.247" }, { l: "Pedidos", v: "89" }, { l: "Conv.", v: "7.1%" }].map((s) => (
                      <div key={s.l} style={{ background: "#0c0c0f", borderRadius: "0.5rem", padding: "0.75rem", border: "1px solid #27272a" }}>
                        <p style={{ fontSize: "0.65rem", color: "#71717a", margin: 0 }}>{s.l}</p>
                        <p style={{ fontSize: "1.25rem", fontWeight: 800, color: "#deff9a", margin: 0 }}>{s.v}</p>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: "#0c0c0f", borderRadius: "0.5rem", padding: "0.75rem", border: "1px solid #27272a", display: "flex", alignItems: "center", gap: "0.6rem" }}>
                    <span style={{ fontSize: "1.1rem" }}>📦</span>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: "0.75rem", fontWeight: 700, margin: 0 }}>13 productos activos</p>
                      <p style={{ fontSize: "0.65rem", color: "#71717a", margin: 0 }}>2 con promoción · 4 destacados</p>
                    </div>
                    <span style={{ fontSize: "0.65rem", color: "#deff9a", fontWeight: 700 }}>EDITAR →</span>
                  </div>
                </div>
                <div>
                  <h3 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#deff9a", marginBottom: "0.5rem" }}>Todo bajo control</h3>
                  <p style={{ color: "#a1a1aa", fontSize: "1rem", lineHeight: 1.6 }}>
                    Mientras el cliente navega tu menú, vos gestionás catálogo, promociones y métricas desde un panel premium.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 5 — FEATURES (3 columnas) */}
        <section className="slide">
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>Ecosistema</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Diseñado para <span className="grad-text">vender más</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.5rem" }}>
              <div className="feature-card">
                <div className="icon-box" style={{ background: "rgba(99,102,241,0.1)" }}>👤</div>
                <h3 style={{ fontSize: "1.35rem", fontWeight: 800, marginBottom: "1.5rem" }}>Para tu cliente</h3>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li">Menú con tu identidad: logo, colores, modo claro/oscuro.</li>
                  <li className="check-li">Carrito con envío directo a WhatsApp.</li>
                  <li className="check-li">Buscador y filtros por etiqueta, oferta, destacados.</li>
                  <li className="check-li">Carrito persistente: vuelve y encuentra todo.</li>
                  <li className="check-li">Mozo Virtual con IA que responde dudas del menú.</li>
                </ul>
              </div>
              <div className="feature-card highlight" style={{ position: "relative" }}>
                <div style={{ position: "absolute", top: -12, right: 16, background: "#deff9a", color: "#000", fontSize: "0.65rem", fontWeight: 800, padding: "0.3rem 0.7rem", borderRadius: 999, letterSpacing: "0.05em" }}>CORE</div>
                <div className="icon-box" style={{ background: "rgba(222,255,154,0.15)" }}>🏪</div>
                <h3 style={{ fontSize: "1.35rem", fontWeight: 800, marginBottom: "1.5rem" }}>Para vos</h3>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li">Productos ilimitados con foto, descripción, etiquetas.</li>
                  <li className="check-li"><strong>Editor masivo:</strong> ajustá toda la carta en 1 clic.</li>
                  <li className="check-li">Variantes (Tamaño, Cocción) y sabores para heladería.</li>
                  <li className="check-li">Promociones con % o monto fijo, fechas y alcance.</li>
                  <li className="check-li">Historial de pedidos: Nuevo / Listo / Cancelado.</li>
                </ul>
              </div>
              <div className="feature-card">
                <div className="icon-box" style={{ background: "rgba(168,85,247,0.1)" }}>🤖</div>
                <h3 style={{ fontSize: "1.35rem", fontWeight: 800, marginBottom: "1.5rem" }}>Inteligencia</h3>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  <li className="check-li">Asistente IA: "subí 10% las pizzas" → lo hace.</li>
                  <li className="check-li">Carga inicial por Excel: 100 productos en 2 minutos.</li>
                  <li className="check-li">Analítica: visitas, productos top, conversión.</li>
                  <li className="check-li">SEO + Open Graph: tu link se ve premium en redes.</li>
                  <li className="check-li">QR personalizable con tu logo (PNG/SVG).</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SLIDE 6 — CASOS DE USO */}
        <section className="slide" style={{ background: "#0c0c0f" }}>
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1300, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>Casos de uso</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Funciona para tu rubro
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1.25rem" }}>
              {[
                { e: "🍕", t: "Gastronomía", d: "Mariano cambia precios desde el celular en 30 segundos sin reimprimir cartas." },
                { e: "🍦", t: "Heladería", d: "Lucía deja que el cliente arme el cuarto kilo eligiendo sabores y categorías." },
                { e: "👕", t: "Indumentaria", d: "Juli muestra talles disponibles y recibe consultas WhatsApp con foto y precio." },
                { e: "🏪", t: "Almacén / Kiosco", d: "Carlos sube su catálogo entero por Excel y recibe pedidos para envío." },
                { e: "💄", t: "Estética / Servicios", d: "Sole publica sus servicios con duración y precio. Las clientes piden turno." },
                { e: "🍰", t: "Pastelería / Catering", d: "María toma encargos con días de anticipación y nota personalizada." },
              ].map((c) => (
                <div key={c.t} className="feature-card">
                  <div style={{ fontSize: "2.2rem", marginBottom: "0.75rem" }}>{c.e}</div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: 800, marginBottom: "0.5rem" }}>{c.t}</h3>
                  <p style={{ color: "#a1a1aa", fontSize: "0.9rem", lineHeight: 1.5 }}>{c.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 7 — DIFERENCIALES */}
        <section className="slide">
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>Por qué Nuvio</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Lo que <span style={{ color: "#deff9a" }}>no</span> tiene la competencia
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
              {[
                { e: "⚡", t: "Carga express", d: "Subí 100 productos por Excel o pedile a la IA que los cargue por vos. Cero tipeo manual." },
                { e: "💸", t: "Sin comisión por venta", d: "No te cobramos un % cada vez que vendés. Plan mensual fijo y listo." },
                { e: "📲", t: "WhatsApp directo", d: "No necesitás integrar pasarela de pago. Cobrás como cobrás siempre." },
                { e: "🎨", t: "100% personalizable", d: "Color principal, tipografía, modo oscuro/claro, banners, layout. Tu marca, no la nuestra." },
                { e: "🌎", t: "Multi-rubro", d: "Gastro, heladería, kiosco, estética, indumentaria. La app se adapta a cada uno." },
                { e: "🔄", t: "Actualizaciones constantes", d: "Cada mes sumamos features nuevos (variantes, promos, pedidos, IA) sin costo extra." },
              ].map((d) => (
                <div key={d.t} className="feature-card">
                  <div style={{ fontSize: "2rem", marginBottom: "0.75rem" }}>{d.e}</div>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: 800, marginBottom: "0.5rem" }}>{d.t}</h3>
                  <p style={{ color: "#a1a1aa", fontSize: "0.9rem", lineHeight: 1.5 }}>{d.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 8 — STATS / NÚMEROS */}
        <section className="slide" style={{ background: "#0c0c0f" }}>
          <div className="glow-c" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%", textAlign: "center" }}>
            <div style={{ marginBottom: "3rem" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>El impacto</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Resultados que vas a ver
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1.5rem" }}>
              {[
                { v: "5 min", l: "para tener tu menú online" },
                { v: "100+", l: "productos importados desde Excel en 2 min" },
                { v: "3 toques", l: "del cliente al pedido por WhatsApp" },
                { v: "0%", l: "de comisión por venta. Siempre." },
              ].map((s) => (
                <div key={s.l} className="stat-card">
                  <p style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", fontWeight: 900, color: "#deff9a", lineHeight: 1, marginBottom: "0.75rem" }}>{s.v}</p>
                  <p style={{ color: "#a1a1aa", fontSize: "0.9rem", lineHeight: 1.4 }}>{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 9 — CÓMO FUNCIONA */}
        <section className="slide">
          <div className="glow-tr" />
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "3rem" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>El proceso</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Empezás en <span className="grad-text">3 pasos</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.5rem" }}>
              {[
                { n: "01", t: "Te registrás", d: "Cargás los datos de tu negocio: logo, dirección, WhatsApp, redes. Listo para arrancar." },
                { n: "02", t: "Subís productos", d: "Por Excel, con la IA o uno por uno. Categorías, variantes, fotos, etiquetas." },
                { n: "03", t: "Compartís el link", d: "Link público o QR personalizado. Tus clientes ya pueden pedir por WhatsApp." },
              ].map((s, i) => (
                <div key={s.n} className="feature-card" style={{ position: "relative" }}>
                  <div style={{ position: "absolute", top: -20, left: 24, fontSize: "4rem", fontWeight: 900, color: "rgba(222,255,154,0.15)", lineHeight: 1 }}>{s.n}</div>
                  <div style={{ marginTop: "2rem" }}>
                    <h3 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.75rem", color: "#deff9a" }}>{s.t}</h3>
                    <p style={{ color: "#a1a1aa", fontSize: "0.95rem", lineHeight: 1.6 }}>{s.d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SLIDE 10 — PLANES */}
        <section className="slide" style={{ background: "#0c0c0f" }}>
          <div style={{ position: "relative", zIndex: 10, maxWidth: 1200, margin: "0 auto", width: "100%" }}>
            <div style={{ marginBottom: "2.5rem", textAlign: "center" }}>
              <span style={{ color: "#deff9a", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase" }}>Planes</span>
              <h2 style={{ fontSize: "clamp(1.8rem, 3.5vw, 3rem)", fontWeight: 800, marginTop: "0.5rem", lineHeight: 1.1 }}>
                Elegí el plan que <span style={{ color: "#deff9a" }}>te conviene</span>
              </h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>
              {[
                {
                  name: "Básico", price: "Gratis", sub: "para empezar",
                  features: ["Hasta 100 productos", "Carrito por WhatsApp", "QR personalizable", "1 categoría superior"],
                  cta: "Empezar",
                  highlight: false,
                },
                {
                  name: "Profesional", price: "$X.XXX", sub: "/mes",
                  features: ["Hasta 300 productos", "Editor masivo", "Variantes y promociones", "Asistente IA básico", "Soporte WhatsApp"],
                  cta: "Más popular",
                  highlight: true,
                },
                {
                  name: "Premium", price: "$X.XXX", sub: "/mes",
                  features: ["Productos ilimitados", "Analítica completa", "Mozo Virtual con IA", "Importación Excel", "Soporte prioritario"],
                  cta: "Pedir demo",
                  highlight: false,
                },
              ].map((p) => (
                <div key={p.name} className={`feature-card ${p.highlight ? "highlight" : ""}`} style={{ position: "relative" }}>
                  {p.highlight && (
                    <div style={{ position: "absolute", top: -12, left: "50%", transform: "translateX(-50%)", background: "#deff9a", color: "#000", fontSize: "0.65rem", fontWeight: 800, padding: "0.3rem 0.9rem", borderRadius: 999, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>RECOMENDADO</div>
                  )}
                  <h3 style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: "0.5rem" }}>{p.name}</h3>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem", marginBottom: "1.5rem" }}>
                    <span style={{ fontSize: "2.5rem", fontWeight: 900, color: p.highlight ? "#deff9a" : "#fff" }}>{p.price}</span>
                    <span style={{ color: "#71717a", fontSize: "0.9rem" }}>{p.sub}</span>
                  </div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.7rem", marginBottom: "1.5rem" }}>
                    {p.features.map((f) => (
                      <li key={f} className="check-li">{f}</li>
                    ))}
                  </ul>
                  <div style={{
                    padding: "0.85rem", borderRadius: "0.6rem",
                    background: p.highlight ? "#deff9a" : "rgba(255,255,255,0.05)",
                    color: p.highlight ? "#000" : "#fff",
                    border: p.highlight ? "none" : "1px solid rgba(255,255,255,0.1)",
                    textAlign: "center", fontWeight: 700, fontSize: "0.9rem",
                  }}>
                    {p.cta}
                  </div>
                </div>
              ))}
            </div>
            <p style={{ textAlign: "center", color: "#71717a", fontSize: "0.85rem", marginTop: "2rem" }}>
              💡 Sin contratos largos · cancelás cuando quieras · sin comisión por venta
            </p>
          </div>
        </section>

        {/* SLIDE 11 — CIERRE */}
        <section className="slide">
          <div className="glow-tr" />
          <div className="glow-bl" />
          <div style={{ position: "relative", zIndex: 10, textAlign: "center", maxWidth: 1000, margin: "0 auto" }}>
            <img
              src="/nuvio-logo-full.png"
              alt="Nuvio"
              style={{ height: 50, objectFit: "contain", marginBottom: "3rem", filter: "invert(1)" }}
            />
            <h2 style={{ fontSize: "clamp(2rem, 5vw, 4.5rem)", fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.02em", marginBottom: "1.5rem" }}>
              Dejá de perder pedidos<br />
              por <span className="grad-text">WhatsApp desordenado</span>.
            </h2>
            <p style={{ fontSize: "clamp(1rem, 1.5vw, 1.3rem)", color: "#a1a1aa", marginBottom: "3rem", maxWidth: 700, marginLeft: "auto", marginRight: "auto", lineHeight: 1.5 }}>
              Probalo gratis. Si no te enamora, no pagás nada.
            </p>
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", marginBottom: "3rem" }}>
              <a
                href="/registro"
                style={{
                  padding: "1.1rem 2.5rem",
                  background: "#deff9a",
                  color: "#000",
                  fontWeight: 800,
                  borderRadius: "999px",
                  fontSize: "1rem",
                  textDecoration: "none",
                  boxShadow: "0 10px 40px rgba(222,255,154,0.3)",
                  transition: "transform 0.2s",
                  display: "inline-block",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}
              >
                🚀 Probar gratis
              </a>
              <a
                href="https://wa.me/5491173713810?text=Hola!%20Quiero%20saber%20m%C3%A1s%20sobre%20Nuvio"
                target="_blank"
                rel="noreferrer"
                style={{
                  padding: "1.1rem 2.5rem",
                  background: "transparent",
                  color: "#fff",
                  fontWeight: 700,
                  borderRadius: "999px",
                  fontSize: "1rem",
                  textDecoration: "none",
                  border: "1px solid rgba(255,255,255,0.2)",
                  transition: "all 0.2s",
                  display: "inline-block",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"; }}
              >
                💬 Hablemos por WhatsApp
              </a>
            </div>
            <div style={{ paddingTop: "2rem", borderTop: "1px solid rgba(255,255,255,0.08)", color: "#71717a", fontSize: "0.85rem" }}>
              <p style={{ margin: 0 }}>Nuvio Studio · 2026</p>
              <p style={{ margin: "0.4rem 0 0", fontSize: "0.75rem" }}>nuvio.app · contacto@nuvio.app</p>
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
