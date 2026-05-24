"use client";

import React, { useState } from "react";

/*
  ┌─────────────────────────────────────────────────────────────────────────┐
  │  PAYITA'S PUMPLE ALBUM                                                  │
  │                                                                         │
  │  Renombrá tus fotos así y ponelas en /public:                           │
  │  portada.jpg · esnupi.jpg · bebe-1.jpg · bebe-2.jpg                    │
  │  oreo-amenazado.jpg · polo.jpg · emi-zapallo.jpg                        │
  │  emilia-feliz.jpg · emilia-diva.jpg · juzgacion.jpg                    │
  │  segunda-cita.jpg · noviazgo.jpg · oreo-atento.jpg                     │
  │  cocina-esclavo.jpg · tronquito.jpg · esquizo-amor.jpg                 │
  │  amor-esnupi.jpg · amor-lemon.jpg · amor-clare-navidad.jpg             │
  │  alma-verde.jpg · alma-taylor.jpg · emilia-glotona.jpg                 │
  │  pibble-dance.jpg · amorcito-bro.jpg · amorcito-bro-2.jpg             │
  │  amor-frio.jpg · pucherito.jpg · amor-juzga.jpg                        │
  │  spiderman.jpg · spiderman-2.jpg · recital.jpg · recital-2.jpg         │
  │  pagina-21-1.jpg · pagina-21-2.jpg · pagina-21-3.jpg · pagina-21-4.jpg │
  │  despedida.jpg · contra-1.jpg · contra-2.jpg · contra-3.jpg · contra-4.jpg │
  └─────────────────────────────────────────────────────────────────────────┘
*/

/* ─── IDs de todas las fotos (para revelar antes de imprimir) ─────────────── *
const ALL_PHOTOS = [
  "portada","esnupi","bebe-1","bebe-2",
  "oreo-amenazado","polo","emi-zapallo",
  "emilia-feliz","emilia-diva","juzgacion",
  "segunda-cita","noviazgo","oreo-atento","cocina-esclavo",
  "tronquito","esquizo-amor","amor-esnupi","amor-lemon",
  "amor-clare-navidad","alma-verde","alma-taylor",
  "emilia-glotona","pibble-dance","amorcito-labubu","amorcito-bro","amorcito-bro-2",
  "amor-frio","pucherito","amor-juzga","spiderman","spiderman-2",
  "recital","recital-2","pag21-1","pag21-2","pag21-3","pag21-4",
  "despedida","contra-1","contra-2","contra-3","contra-4",
];

/* ─── STICKERS SVG ──────────────────────────────────────────────────────────── */

const BotanicalCorner = ({ style, mirror = false }: { style?: React.CSSProperties; mirror?: boolean }) => (
  <svg viewBox="0 0 260 260" style={{ position:"absolute", pointerEvents:"none", zIndex:100, ...style }} xmlns="http://www.w3.org/2000/svg">
    <g transform={mirror ? "scale(-1,1) translate(-260,0)" : ""}>
      <path d="M15 245 C 55 190,100 145,140 105 S 210 45,242 15" stroke="#9b7e52" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.85"/>
      <path d="M75 185 C 58 165,40 170,46 182" stroke="#9b7e52" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.7"/>
      <path d="M115 148 C 134 130,148 138,140 150" stroke="#9b7e52" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.7"/>
      <path d="M160 108 C 176 94,188 103,182 114" stroke="#9b7e52" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.65"/>
      <ellipse cx="55"  cy="190" rx="19" ry="7.5" fill="#7a9e5a" opacity="0.78" transform="rotate(-42 55 190)"/>
      <ellipse cx="90"  cy="160" rx="17" ry="6.5" fill="#8aac68" opacity="0.73" transform="rotate(-55 90 160)"/>
      <ellipse cx="126" cy="128" rx="15" ry="6"   fill="#7a9e5a" opacity="0.78" transform="rotate(-65 126 128)"/>
      <ellipse cx="158" cy="100" rx="14" ry="5.5" fill="#8aac68" opacity="0.72" transform="rotate(-72 158 100)"/>
      <ellipse cx="186" cy="74"  rx="12" ry="5"   fill="#7a9e5a" opacity="0.7"  transform="rotate(-78 186 74)"/>
      <g opacity="0.9">
        {[0,60,120,180,240,300].map(a => { const [cx,cy,r]=[72,205,14]; const px=cx+Math.cos(a*Math.PI/180)*r; const py=cy+Math.sin(a*Math.PI/180)*r; return <ellipse key={a} cx={px} cy={py} rx="7" ry="4" fill="#d4a0b5" transform={`rotate(${a} ${px} ${py})`}/>; })}
        <circle cx="72" cy="205" r="5" fill="#f5e6a3"/>
      </g>
      <g opacity="0.85">
        {[0,72,144,216,288].map(a => { const [cx,cy,r]=[112,168,11]; const px=cx+Math.cos(a*Math.PI/180)*r; const py=cy+Math.sin(a*Math.PI/180)*r; return <ellipse key={a} cx={px} cy={py} rx="5.5" ry="3.5" fill="#e8c9a0" transform={`rotate(${a} ${px} ${py})`}/>; })}
        <circle cx="112" cy="168" r="4" fill="#f5e6a3"/>
      </g>
      <g opacity="0.8">
        {[0,72,144,216,288].map(a => { const [cx,cy,r]=[148,132,10]; const px=cx+Math.cos(a*Math.PI/180)*r; const py=cy+Math.sin(a*Math.PI/180)*r; return <ellipse key={a} cx={px} cy={py} rx="5" ry="3" fill="#c9a5cc" transform={`rotate(${a} ${px} ${py})`}/>; })}
        <circle cx="148" cy="132" r="3.5" fill="#f5e6a3"/>
      </g>
      <circle cx="180" cy="100" r="4"   fill="#d4a0b5" opacity="0.68"/>
      <circle cx="208" cy="72"  r="3.5" fill="#c9a5cc" opacity="0.6"/>
      <circle cx="228" cy="52"  r="3"   fill="#d4a0b5" opacity="0.55"/>
      <circle cx="32"  cy="232" r="2"   fill="#d4a0b5" opacity="0.45"/>
      <circle cx="40"  cy="226" r="1.5" fill="#e8c9a0" opacity="0.4"/>
    </g>
  </svg>
);

const GoldHeart = ({ style }: { style?: React.CSSProperties }) => (
  <svg viewBox="0 0 80 74" style={{ position:"absolute", pointerEvents:"none", zIndex:100, ...style }} xmlns="http://www.w3.org/2000/svg">
    <path d="M40 64 L11 38 C3 30,3 18,11 12 C19 6,29 8,35 14 L40 19 L45 14 C51 8,61 6,69 12 C77 18,77 30,69 38Z" fill="#b8905b" opacity="0.82"/>
    <path d="M40 56 L16 36 C10 30,10 22,16 17 C22 12,30 14,35 19 L40 24 L45 19 C50 14,58 12,64 17 C70 22,70 30,64 36Z" fill="#d4a96c" opacity="0.55"/>
  </svg>
);

const GoldStar = ({ style }: { style?: React.CSSProperties }) => (
  <svg viewBox="0 0 60 60" style={{ position:"absolute", pointerEvents:"none", zIndex:100, ...style }} xmlns="http://www.w3.org/2000/svg">
    <path d="M30 5L35 21H52L38.5 30.5L43.5 46.5L30 37L16.5 46.5L21.5 30.5L8 21H25Z" fill="#b8905b" opacity="0.72"/>
  </svg>
);

const WashiTape = ({ style, color="#f0d0d8" }: { style?: React.CSSProperties; color?: string }) => (
  <div style={{ position:"absolute", height:28, width:140, backgroundColor:color, opacity:0.76, zIndex:100, pointerEvents:"none", borderLeft:"1.5px solid rgba(255,255,255,0.45)", borderRight:"1.5px solid rgba(255,255,255,0.45)", ...style }}>
    <div style={{ position:"absolute", inset:0, backgroundImage:"repeating-linear-gradient(90deg,transparent,transparent 6px,rgba(255,255,255,0.22) 6px,rgba(255,255,255,0.22) 7px)" }}/>
  </div>
);

/* ─── POLAROID ──────────────────────────────────────────────────────────────── */
interface PolaroidProps {
  pid: string;
  src: string;
  caption?: string;
  isRevealed: boolean;
  onClick: () => void;
  style?: React.CSSProperties;
  tape?: boolean;
  tapeColor?: string;
  mini?: boolean;
  ratio?: string;
  hintText?: string;
}

const Pol = ({ pid:_, src, caption, isRevealed, onClick, style, tape, tapeColor="#f0d0d8", mini, ratio="4/5", hintText="Revelar foto" }: PolaroidProps) => (
  <div className={`pol${mini ? " pol-mini" : ""}${isRevealed ? " revealed" : ""}`} style={style} onClick={onClick}>
    {tape && <WashiTape style={{ top:-13, left:"50%", transform:"translateX(-50%) rotate(-2deg)" }} color={tapeColor}/>}
    <div className="pol-img" style={{ aspectRatio:ratio }}>
      {!isRevealed && <span className="tap-hint">{hintText}</span>}
      {src
        ? <img src={src} alt={caption || "foto"}/>
        : <div className="empty-img"><span>✦</span><small>Próximamente</small></div>
      }
    </div>
    {caption && <p className="pol-cap">{caption}</p>}
  </div>
);



/* ─── COMPONENTE PRINCIPAL ──────────────────────────────────────────────────── */
export default function PayitaAlbum() {
  const [rev, setRev] = useState<Record<string, boolean>>({});
  const reveal = (id: string) => setRev(p => ({ ...p, [id]: true }));
  const r = (id: string) => rev[id] || false;


  return (
    <div className="scrapbook">
      <style dangerouslySetInnerHTML={{ __html: CSS }}/>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 1 · PORTADA + ÍNDICE
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:245, top:-18, right:-18 }} mirror/>
        <BotanicalCorner style={{ width:200, bottom:-18, left:-18, transform:"rotate(180deg) scaleX(-1)" }}/>
        <GoldHeart style={{ width:56, bottom:"18%", right:"9%", transform:"rotate(12deg)" }}/>
        <GoldStar  style={{ width:40, top:"14%", left:"47%", transform:"rotate(-8deg)" }}/>

        {/* Izquierda – Portada */}
        <div className="page cover-page">
          <p className="eyebrow">🎂 Un Álbum Especial</p>
          <h1 className="cover-title">
            Payita&apos;s<br/>
            <span style={{ fontSize:"0.62em", letterSpacing:"0.08em" }}>Pumple Version</span>
          </h1>
          <p className="eyebrow" style={{ marginTop:"1.5rem" }}>Se viene el mejor álbum</p>
          <div className="ornament">✦ ✦ ✦</div>
          <Pol
            pid="portada" src="/img/portada,%20se%20viene%20album%20de%20payita%20pumple.jpeg" caption="acá empieza todo 🎀"
            isRevealed={r("portada")} onClick={() => reveal("portada")}
            style={{ marginTop:"2rem", transform:"rotate(-1.5deg)", maxWidth:280 }}
          />
        </div>

        {/* Derecha – Índice */}
        <div className="page right-page" style={{ justifyContent:"center" }}>
          <p className="section-label">Capítulos</p>
          <ol className="toc-list">
            {([
              ["01","Donde nace mi amor"],
              ["02","Cómo empezamos"],
              ["03","La vida juntos"],
              ["04","Por siempre"],
            ] as [string,string][]).map(([num, cap]) => (
              <li key={num} className="toc-item">
                <span className="toc-num">{num}</span>
                <span className="toc-cap">{cap}</span>
              </li>
            ))}
          </ol>
          <Pol
            pid="esnupi" src="/img/esnupi.jpg" caption="esnupi ❤️"
            isRevealed={r("esnupi")} onClick={() => reveal("esnupi")}
            style={{ marginTop:"2.5rem", transform:"rotate(2.5deg)", maxWidth:220 }}
            mini tape tapeColor="#e0d0ea"
          />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 2 · 01 — DONDE NACE MI AMOR
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:190, top:-15, left:-15 }}/>
        <GoldStar style={{ width:44, bottom:"20%", right:"52%", transform:"rotate(10deg)" }}/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="chapter-num">01</p>
          <h2 className="chapter-title">Donde nace mi amor</h2>
          <p className="body-text">
            Acá al ver estas fotos ya notaba que íbamos a comer tastys juntos y reírnos hasta que nos duela la pancita.
          </p>
          <Pol
            pid="bebe-1" src="/img/foto%20bebe%201.jpeg" caption="mini payita 🍼"
            isRevealed={r("bebe-1")} onClick={() => reveal("bebe-1")}
            style={{ marginTop:"2.5rem", transform:"rotate(-2deg)" }}
          />
        </div>

        {/* Derecha */}
        <div className="page right-page page-col" style={{ justifyContent:"center" }}>
          <Pol
            pid="bebe-2" src="/img/foto%20bebe%202.jpeg" caption="esa sonrisa 🥺"
            isRevealed={r("bebe-2")} onClick={() => reveal("bebe-2")}
            style={{ transform:"rotate(2.5deg)", marginBottom:"2.5rem" }}
            tape tapeColor="#f0d0d8"
          />
          <p className="body-text">
            Esta es la sonrisa que siempre busco sacar, y cuando te mimo pienso que la mimo también a ella.
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 3 · OREO AMENAZADO + POLO & EMI ZAPALLO
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:175, bottom:-15, right:-15, transform:"rotate(180deg)" }} mirror/>
        <GoldHeart style={{ width:46, top:"12%", left:"52%", transform:"rotate(-12deg)" }}/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="body-text quote-italic" style={{ marginBottom:"2.5rem" }}>
            Te hago este álbum con amor... porfa no le hagas daño ni te los comas 🐾
          </p>
          <Pol
            pid="oreo-amenazado" src="/img/oreo%20amenazado.jpeg" caption="oreo amenazado 🐶"
            isRevealed={r("oreo-amenazado")} onClick={() => reveal("oreo-amenazado")}
            style={{ transform:"rotate(-1.5deg)" }}
          />
        </div>

        {/* Derecha */}
        <div className="page right-page page-col">
          <p className="body-text" style={{ marginBottom:"2rem" }}>
            ni la intoxiques porfa 🌱
          </p>
          <div className="photo-pair">
            <Pol
              pid="polo" src="/img/foto%20polo.jpeg" caption="polo 🐱"
              isRevealed={r("polo")} onClick={() => reveal("polo")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="emi-zapallo" src="/img/emi%20zapallo.jpeg" caption="emi intoxicada"
              isRevealed={r("emi-zapallo")} onClick={() => reveal("emi-zapallo")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 4 · EMILIA DIVA + 02 CÓMO EMPEZAMOS
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <GoldStar style={{ width:38, top:"10%", right:"54%", transform:"rotate(-8deg)" }}/>
        <WashiTape style={{ top:0, left:"50%", transform:"translateX(-50%) rotate(-1deg)", width:175, backgroundColor:"#d4c0e8" }}/>

        {/* Izquierda – Emilia */}
        <div className="page page-col">
          <h2 className="chapter-title rose" style={{ marginBottom:"2rem", fontSize:"1.8rem" }}>
            ponete diva que se vienen cositas, mi amor 💅
          </h2>
          <div className="photo-pair">
            <Pol
              pid="emilia-feliz" src="/img/emilia%20feliz.jpeg" caption="emilia feliz ✨"
              isRevealed={r("emilia-feliz")} onClick={() => reveal("emilia-feliz")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="emilia-diva" src="/img/emilia%20diva.jpeg" caption="diva total 👑"
              isRevealed={r("emilia-diva")} onClick={() => reveal("emilia-diva")}
              mini style={{ transform:"rotate(2deg)" }}
            />
          </div>
        </div>

        {/* Derecha – Cap 02 */}
        <div className="page right-page page-col">
          <p className="chapter-num">02</p>
          <h2 className="chapter-title gold">Cómo empezamos</h2>
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            La historia que mil veces hablamos. Sabés que venía mal y 0 expectativas. Aunque el momento previo cuando te invité a salir lo contaba contento (porque así era), con una canción de Leo Mattioli de fondo. Y esta fue nuestra primera foto juntos juzgando cuán pelado se queda Lauti jajaj.
          </p>
          <Pol
            pid="juzgacion" src="/img/foto%20juzgacion.jpeg" caption="juzgando el pelado"
            isRevealed={r("juzgacion")} onClick={() => reveal("juzgacion")}
            style={{ transform:"rotate(-1.5deg)" }}
          />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 5 · SEGUNDA CITA + NOVIAZGO
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:185, top:-15, right:-15 }} mirror/>
        <GoldHeart style={{ width:50, bottom:"20%", left:"52%", transform:"rotate(10deg)" }}/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="body-text" style={{ marginBottom:"2rem", fontSize:"0.95rem" }}>
            Esta fue nuestra segunda cita, la disfruté mucho. Me acuerdo patente de jugar pool y sacarte charla con el péndulo. El pool lo quise jugar con la intención de estar más cerca tuyo. A la vez sentía una conexión y una química difícil de describir. Solo sabía que quería estar cerca, sentir tu olor y en algún momento darte un beso. Ese día quería bailar tango con vos y me dijiste que no jajajsk. Me fui frustrado de no haberte podido dar un beso.
          </p>
          <Pol
            pid="segunda-cita" src="/img/foto%20segunda%20cita.jpeg" caption="segunda cita 🎱"
            isRevealed={r("segunda-cita")} onClick={() => reveal("segunda-cita")}
            style={{ transform:"rotate(-2deg)" }}
          />
        </div>

        {/* Derecha */}
        <div className="page right-page page-col">
          <Pol
            pid="noviazgo" src="/img/foto%20noviazgo.jpeg" caption="uno de los días más lindos ❤️"
            isRevealed={r("noviazgo")} onClick={() => reveal("noviazgo")}
            style={{ transform:"rotate(2.5deg)", marginBottom:"2.5rem" }}
            tape tapeColor="#f0d0d8"
          />
          <p className="body-text" style={{ fontSize:"0.95rem" }}>
            Y después de tantas salidas pudimos crear esto. Recuerdo los patitos bravucones y el nene que querías que tirara al lago (sos re cruel, Carolina jajaj). También recuerdo los nervios que tenía, cómo temblaba mi mano, cómo leíste la carta. Tenía que tantear porque parte ibas para las canciones. Uno de los días más lindos de mi vida.
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 6 · OREO ATENTO / ESCLAVO + TRONQUITO / ESQUIZO
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <GoldStar style={{ width:38, top:"12%", left:"5%", transform:"rotate(-8deg)" }}/>
        <GoldStar style={{ width:32, bottom:"15%", right:"8%", transform:"rotate(15deg)" }}/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="body-text" style={{ marginBottom:"2rem" }}>
            Algún día sé que contaremos estas y mil anécdotas más mientras los rulitos escuchan atentos como Oreo acá jajaj...
          </p>
          <div className="photo-pair" style={{ marginBottom:"2rem" }}>
            <Pol
              pid="oreo-atento" src="/img/oreo%20atento.jpeg" caption="oreo atento 🐶"
              isRevealed={r("oreo-atento")} onClick={() => reveal("oreo-atento")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="cocina-esclavo" src="/img/cocina%20esclavo.jpeg" caption="esclavo en la cocina 😔"
              isRevealed={r("cocina-esclavo")} onClick={() => reveal("cocina-esclavo")}
              mini style={{ transform:"rotate(2deg)" }}
            />
          </div>
          <p className="body-text">
            ...y verán los rulitos cómo me maltratabas y sufría un gigante por un labubu de 1,52 y medio.
          </p>
        </div>

        {/* Derecha */}
        <div className="page right-page page-col">
          <div className="photo-pair" style={{ marginBottom:"2rem" }}>
            <Pol
              pid="esquizo-amor" src="/img/esquizo%20amor.jpeg" caption="mi POV cuando se enoja 😰"
              isRevealed={r("esquizo-amor")} onClick={() => reveal("esquizo-amor")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="tronquito" src="/img/tronquito%20durmiendo.jpeg" caption="tronquito durmiendo 😴"
              isRevealed={r("tronquito")} onClick={() => reveal("tronquito")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
          </div>
          <p className="body-text">
            Mismo labubu que si se enojaba, ese era mi POV (pray for me). Y aún así me quedé, porque al dormir amo abrazarte a pesar de que ronques y duermas como un tronquito.
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 7 · 03 AMOR COMPLETO + FELIZ PUMPLE
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:200, top:-15, left:-15 }}/>
        <BotanicalCorner style={{ width:170, bottom:-15, right:-15, transform:"rotate(180deg)" }} mirror/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="chapter-num">03</p>
          <h2 className="chapter-title">La vida juntos</h2>
          <p className="body-text" style={{ marginBottom:"2rem", fontSize:"0.95rem" }}>
            Aunque todavía nos preguntemos qué condición tenés jajajsk, fuera de joda: amo completamente todo de vos, tus locuras, tus risas, tus formas de ser y cómo sos. Sos el solcito que ilumina mi vida. Siempre anhelo estar yendo a nuestra casa e imagino que quien me espera es esta mujer bellísima, a quien denomino el amor de mi vida.
          </p>
          <div className="photo-pair">
            <Pol
              pid="amor-esnupi" src="/img/amor%20esnupi.jpeg" caption="mi solcito ☀️"
              isRevealed={r("amor-esnupi")} onClick={() => reveal("amor-esnupi")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="amor-lemon" src="/img/amor%20lemon.jpeg" caption="amor lemon 🍋"
              isRevealed={r("amor-lemon")} onClick={() => reveal("amor-lemon")}
              mini style={{ transform:"rotate(2deg)" }}
            />
          </div>
        </div>

        {/* Derecha – Pumple */}
        <div className="page right-page cover-page" style={{ justifyContent:"center", gap:"2rem" }}>
          <div>
            <p className="eyebrow gold" style={{ marginBottom:"0.8rem" }}>🎂 Hoy es tu día</p>
            <h2 className="chapter-title rose" style={{ fontSize:"2.8rem", marginBottom:"1.2rem" }}>Feliz Pumple</h2>
            <p className="body-text" style={{ fontSize:"0.95rem" }}>
              Amor que hoy pumple añitos, y qué mejor que poder disfrutarlo con vos y hacerte saber mediante mimos y gestos el amor enorme que te tengo. Mimarte y amarte son los placeres más lindos de esta vida. Y aunque Clare le encanta la Navidad, sabe que para mí tu cumple es más importante que la misma Navidad.
            </p>
          </div>
          <Pol
            pid="amor-clare-navidad" src="/img/amor%20clare%20navidat.jpeg" caption="más importante que navidad 🎄"
            isRevealed={r("amor-clare-navidad")} onClick={() => reveal("amor-clare-navidad")}
            style={{ transform:"rotate(-1deg)", maxWidth:320 }}
            tape tapeColor="#f0e8d0"
          />
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 8 · ALMA + MINI KIM / EMILIA
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <GoldHeart style={{ width:50, top:"10%", right:"52%", transform:"rotate(-12deg)" }}/>
        <GoldStar  style={{ width:38, bottom:"15%", left:"5%", transform:"rotate(8deg)" }}/>

        {/* Izquierda – Alma */}
        <div className="page page-col">
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            Nunca es mal momento para recordar a una de las personas que más me la sube con su existencia, que es Alma, a quien pude conocer gracias a vos.
          </p>
          <div className="photo-pair">
            <Pol
              pid="alma-verde" src="/img/alma%20verde.jpeg" caption="alma verde 🌿"
              isRevealed={r("alma-verde")} onClick={() => reveal("alma-verde")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="alma-taylor" src="/img/alma%20taylor.jpeg" caption="alma taylor era"
              isRevealed={r("alma-taylor")} onClick={() => reveal("alma-taylor")}
              mini style={{ transform:"rotate(2deg)" }}
            />
          </div>
        </div>

        {/* Derecha – Mini Kim */}
        <div className="page right-page page-col">
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            Y también disfruto mucho de jugar con mini Kim / Grogu / el exorcista / Hulk / glotona mundial de Emilia, quien tiene la fortuna de que su madrina no es cualquiera sino la mejor del mundo.
          </p>
          <div className="photo-pair">
            <Pol
              pid="emilia-glotona" src="/img/emilia%20glotona.jpeg" caption="glotona mundial 🍼"
              isRevealed={r("emilia-glotona")} onClick={() => reveal("emilia-glotona")}
              mini style={{ transform:"rotate(-1.5deg)" }}
            />
            <Pol
              pid="pibble-dance" src="/img/pibble-dance.png" caption="emilia hoy 💃"
              isRevealed={r("pibble-dance")} onClick={() => reveal("pibble-dance")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
            
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 9 · BRO + DISTANCIA
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:185, top:-15, right:-15 }} mirror/>
        <GoldHeart style={{ width:46, bottom:"18%", left:"52%", transform:"rotate(8deg)" }}/>

        {/* Izquierda */}
        <div className="page page-col">
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            Aprovecho el espacio para decirte que me encanta que puedas ser mi novia como mi bro jajaja. Eso sí, mi mejor amiga sin ninguna duda.
          </p>
          <div className="photo-pair">
            <Pol
              pid="amorcito-bro" src="/img/amorcito%20bro.jpeg" caption="amorcito bro 🤜🤛"
              isRevealed={r("amorcito-bro")} onClick={() => reveal("amorcito-bro")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="amorcito-bro-2" src="/img/amorcito%20bro%202.jpeg" caption="mi bro"
              isRevealed={r("amorcito-bro-2")} onClick={() => reveal("amorcito-bro-2")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
          </div>
        </div>

        {/* Derecha */}
        <div className="page right-page page-col">
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            Nunca dejes de mandarme fotos, porque hoy mientras te extraño en la distancia, cada vez que me contás tu día o me mandás una foto es sinónimo para mí de un mimo para el alma.
          </p>
          <div className="photo-pair" style={{ marginBottom:"2rem" }}>
            <Pol
              pid="amor-frio" src="/img/amor%20frio.jpeg" caption="ice frio hielo 🧊"
              isRevealed={r("amor-frio")} onClick={() => reveal("amor-frio")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="pucherito" src="/img/pucherito.jpeg" caption="pucherito como vos 🥺"
              isRevealed={r("pucherito")} onClick={() => reveal("pucherito")}
              mini style={{ transform:"rotate(2deg)" }}
            />
          </div>
          <p className="body-text quote-italic">
            PD: siempre que extraño hago pucherito como vos en esta foto.
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 10 · JUZGA + SPIDERMANS
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <GoldStar style={{ width:42, top:"12%", left:"5%", transform:"rotate(-8deg)" }}/>
        <GoldStar style={{ width:36, bottom:"12%", right:"53%", transform:"rotate(10deg)" }}/>

        {/* Izquierda – foto grande + texto */}
        <div className="page page-col" style={{ gap:"2rem" }}>
          <Pol
            pid="amor-juzga" src="/img/amor%20juzga.jpeg" caption="juzgándome como siempre... 👀"
            isRevealed={r("amor-juzga")} onClick={() => reveal("amor-juzga")}
            style={{ transform:"rotate(-1.5deg)" }}
          />
          <p className="body-text">
            Aunque me estés juzgando como en esta foto, insisto en que cada momento, cada risa, cada salida vale la pena. Cada segundo, no importa la distancia, el clima ni nada. Todo por mi mujer. Te amo infinitamente, mi amor.
          </p>
        </div>

        {/* Derecha – Spidermans */}
        <div className="page right-page page-col">
          <h2 className="chapter-title" style={{ fontSize:"1.85rem", marginBottom:"1.2rem" }}>
            Prohibido olvidar que cumplimos nuestro sueño de ser Spidermans 🕷️
          </h2>
          <p className="body-text" style={{ marginBottom:"2rem" }}>
            Y pude serlo con la mujer que más amo en este mundo.
          </p>
          <div className="photo-pair">
            <Pol
              pid="spiderman" src="/img/foto%20spiderman.jpeg" caption="spider-payita 🕸️"
              isRevealed={r("spiderman")} onClick={() => reveal("spiderman")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="spiderman-2" src="/img/foto%20spiderman%202.jpeg" caption="spider-noviecito"
              isRevealed={r("spiderman-2")} onClick={() => reveal("spiderman-2")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 11 · RECITALES + PROGRESO
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:190, bottom:-15, left:-15, transform:"rotate(180deg) scaleX(-1)" }}/>
        <GoldHeart style={{ width:48, top:"10%", right:"52%", transform:"rotate(-12deg)" }}/>

        {/* Izquierda – Recitales */}
        <div className="page page-col">
          <p className="chapter-num">04</p>
          <h2 className="chapter-title">Por siempre</h2>
          <p className="body-text" style={{ marginBottom:"2.5rem" }}>
            Lo mejor es seguir teniendo aventuras y poder disfrutar de tantas cosas con vos, como la música y los recitales.
          </p>
          <div className="photo-pair">
            <Pol
              pid="recital" src="/img/foto%20recital.jpeg" caption="recital ✨"
              isRevealed={r("recital")} onClick={() => reveal("recital")}
              mini style={{ transform:"rotate(-2deg)" }}
            />
            <Pol
              pid="recital-2" src="/img/foto%20recital%202.jpeg" caption="recital 2 🎶"
              isRevealed={r("recital-2")} onClick={() => reveal("recital-2")}
              mini style={{ transform:"rotate(2.5deg)" }}
            />
          </div>
        </div>

        {/* Derecha – Progreso (4 fotos · renombrá como pagina-21-1.jpg … pagina-21-4.jpg) */}
        <div className="page right-page page-col">
          <p className="body-text" style={{ marginBottom:"2rem" }}>
            Por poder seguir mimándote y amándote fuerte, siendo cada día mejor y viendo nuestro progreso juntos de la forma más linda.
          </p>
          <div className="photo-quad">
            {(["pag21-1","pag21-2","pag21-3","pag21-4"] as const).map((pid, i) => (
              <Pol
                key={pid}
                pid={pid}
                src={`/img/foto%20pagina%2021.${i === 0 ? '1' : i === 1 ? '2' : i === 2 ? '3' : '4'}.jpeg`}
                caption=""
                isRevealed={r(pid)}
                onClick={() => reveal(pid)}
                mini
                style={{ transform:`rotate(${[-2,2,-1.5,2.5][i]}deg)` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          SPREAD 12 · DESPEDIDA + CONTRAPORTADA
      ═══════════════════════════════════════════════════════════════════ */}
      <div className="spread">
        <BotanicalCorner style={{ width:220, top:-18, right:-18 }} mirror/>
        <GoldHeart style={{ width:52, bottom:"22%", left:"52%", transform:"rotate(8deg)" }}/>
        <GoldStar  style={{ width:38, top:"15%", left:"52%", transform:"rotate(-5deg)" }}/>

        {/* Izquierda – Despedida */}
        <div className="page cover-page" style={{ justifyContent:"center", gap:"2rem", flexWrap:"wrap" }}>
          <div style={{ display:"flex", gap:"1.5rem", alignItems:"center", justifyContent:"center" }}>
            <Pol
              pid="despedida" src="/img/foto%20despedida.jpeg" caption="te amo mi amor ❤️"
              isRevealed={r("despedida")} onClick={() => reveal("despedida")}
              style={{ transform:"rotate(-1.5deg)", maxWidth:300 }}
              tape tapeColor="#f0d0d8"
            />
            <Pol
                pid="amorcito-labubu" src="/img/amorcito%20labubu.jpeg" caption="amorcito labubu 🧸"
                isRevealed={r("amorcito-labubu")} onClick={() => reveal("amorcito-labubu")}
                mini style={{ transform:"rotate(-1.5deg)" }}
              />
          </div>
          <div style={{ textAlign:"center", width:"100%" }}>
            <p className="body-text" style={{ marginBottom:"1.2rem", fontSize:"0.95rem" }}>
              Bueno, acá se despide tu noviecito. Espero que te haya gustado; me gustó hacerlo porque quiero que te sientas amada y feliz. Te dejo nuestra canción, que siempre es inevitable pensar en vos cada que suena. Te amo mucho, mi amor.
            </p>
            <p className="handwriting rose" style={{ fontSize:"2rem" }}>
              Feliz pumple. Te ama tu noviecito. ❤️
            </p>
          </div>

          {/* Spotify */}
          <div style={{ width:"100%", maxWidth:400 }}>
            <p className="eyebrow gold" style={{ marginBottom:"1rem" }}>Nuestra Canción</p>
            <iframe
              className="spotify-iframe"
              style={{ borderRadius:12 }}
              src="https://open.spotify.com/embed/track/5TpPSTItCwtZ8Sltr3vdzm?utm_source=generator&theme=0"
              width="100%" height="152" frameBorder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
            <div className="spotify-print">
              <span>♫</span>
              <p>Nuestra canción — buscala en Spotify</p>
            </div>
          </div>
        </div>

        {/* Derecha – Contraportada (4 fotos · renombrá como contra-1.jpg … contra-4.jpg) */}
        <div className="page right-page cover-page">
          <div className="photo-quad" style={{ marginBottom:"2.5rem" }}>
            {(["contra-1","contra-2","contra-3","contra-4"] as const).map((pid, i) => (
              <Pol
                key={pid}
                pid={pid}
                src={`/img/${pid === 'contra-1' ? 'foto%20contraportada.1.jpeg' : pid === 'contra-2' ? 'foto%20contraportada.2.jpeg' : pid === 'contra-3' ? 'foto%20contraportada.3.jpeg' : 'foto%20contraportada.4.jpeg'}`}
                caption=""
                isRevealed={r(pid)}
                onClick={() => reveal(pid)}
                mini
                style={{ transform:`rotate(${[-2,2,-1.5,2.5][i]}deg)` }}
              />
            ))}
          </div>
          <div className="ornament">✦</div>
          <p className="handwriting gold" style={{ fontSize:"1.75rem", marginTop:"1rem", lineHeight:1.55 }}>
            Simplemente te amo mucho, mi amor.<br/>
            Por más momentos y años con vos.<br/>
            Si es posible, una y mil vidas más.
          </p>
          <div className="ornament" style={{ marginTop:"1.5rem" }}>✦ ✦ ✦</div>
        </div>
      </div>

    </div>
  );
}

/* ─── CSS ────────────────────────────────────────────────────────────────────── */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Caveat:wght@500;700&display=swap');

*,*::before,*::after { box-sizing:border-box; margin:0; padding:0; }

/* ── Root ── */
.scrapbook {
  font-family: 'Montserrat', sans-serif;
  background: #d0cbc4;
  min-height: 100vh;
  padding: 3.5rem 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3.5rem;
  overflow-x: hidden;
}

/* ── Spread (doble página) ── */
.spread {
  width: 90vw;
  max-width: 1340px;
  min-height: 82vh;
  background: #fcf9f2;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4'%3E%3Crect width='4' height='4' fill='%23fcf9f2'/%3E%3Ccircle cx='1' cy='1' r='0.4' fill='%23e8e0d0' opacity='0.35'/%3E%3C/svg%3E");
  box-shadow: 0 28px 64px -10px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(0,0,0,0.04);
  position: relative;
  display: flex;
  overflow: hidden;
  border-radius: 3px;
}

/* Sombra del lomo */
.spread::after {
  content:'';
  position:absolute; top:0; bottom:0; left:50%;
  width:64px; transform:translateX(-50%);
  background:linear-gradient(to right,transparent 0%,rgba(0,0,0,0.04) 40%,rgba(0,0,0,0.09) 50%,rgba(0,0,0,0.04) 60%,transparent 100%);
  pointer-events:none; z-index:50;
}

/* ── Páginas ── */
.page {
  flex:1; padding:5rem 4.5rem;
  position:relative; display:flex;
  flex-direction:column; justify-content:center;
  z-index:5; overflow:hidden;
}
.right-page  { border-left:1px solid rgba(0,0,0,0.05); }
.cover-page  { align-items:center; text-align:center; }
.page-col    { justify-content:center; }

/* ── Tipografía ── */
.cover-title {
  font-family:'Playfair Display',serif;
  font-size:clamp(3rem,5.5vw,5.5rem);
  font-style:italic; font-weight:400;
  color:#b8905b; line-height:1.05; margin:1rem 0;
}
.eyebrow {
  font-size:0.76rem; letter-spacing:0.44em;
  text-transform:uppercase; color:#b8905b; font-weight:600;
}
.ornament { margin-top:2.5rem; font-size:1.2rem; color:#d4c0a0; letter-spacing:0.85em; }
.chapter-num {
  font-family:'Playfair Display',serif;
  font-size:4.5rem; color:#b8905b; opacity:0.25;
  line-height:1; margin-bottom:0.3rem;
}
.chapter-title {
  font-family:'Playfair Display',serif;
  font-size:2.2rem; font-weight:400;
  color:#1a1a1a; margin-bottom:1.2rem;
}
.section-label {
  font-size:0.76rem; letter-spacing:0.44em;
  text-transform:uppercase; color:#b8905b;
  font-weight:600; margin-bottom:2.8rem;
}
.body-text { font-size:1.03rem; line-height:1.88; color:#666; }
.quote-italic { font-style:italic; color:#888; }
.handwriting { font-family:'Caveat',cursive; font-weight:500; }
.serif { font-family:'Playfair Display',serif; }
.gold  { color:#b8905b; }
.rose  { color:#c48b8b; }

/* ── Índice ── */
.toc-list { list-style:none; display:flex; flex-direction:column; gap:2rem; }
.toc-item { display:flex; align-items:baseline; gap:1.2rem; border-bottom:1px solid #eaeaea; padding-bottom:0.8rem; }
.toc-num  { font-family:'Playfair Display',serif; font-size:1.8rem; color:#b8905b; flex-shrink:0; }
.toc-cap  { font-size:0.95rem; letter-spacing:0.07em; text-transform:uppercase; color:#333; }

/* ── Polaroid ── */
.pol {
  background:white;
  padding:1.3rem 1.3rem 3.8rem;
  box-shadow:0 12px 36px rgba(0,0,0,0.10),0 2px 6px rgba(0,0,0,0.06);
  border:1px solid #f0f0f0;
  width:100%; max-width:400px; margin:0 auto;
  position:relative; cursor:pointer;
  transition:transform 0.5s cubic-bezier(0.16,1,0.3,1);
}
.pol:hover { transform:scale(1.03) rotate(-0.4deg) !important; }

/* Mini variant */
.pol.pol-mini { padding:0.8rem 0.8rem 2.8rem; }

.pol-img {
  width:100%; aspect-ratio:4/5;
  background:#f0ebe1; overflow:hidden; position:relative;
}
.pol-img img {
  width:100%; height:100%; object-fit:cover; display:block;
  transition:filter 1.4s cubic-bezier(0.4,0,0.2,1),
             transform 1.4s cubic-bezier(0.4,0,0.2,1),
             opacity 1.4s;
}
.pol:not(.revealed) .pol-img img {
  filter:sepia(0.8) blur(12px) brightness(1.2) saturate(0.15);
  transform:scale(1.12); opacity:0.18;
}
.pol.revealed .pol-img img { filter:none; transform:scale(1); opacity:1; }

.pol-cap {
  font-family:'Caveat',cursive; font-size:1.5rem;
  text-align:center; position:absolute;
  bottom:1.1rem; left:0; right:0; color:#444;
}
.pol.pol-mini .pol-cap { font-size:1.25rem; bottom:0.9rem; }

/* ── Photo pair (2 col) ── */
.photo-pair { display:grid; grid-template-columns:1fr 1fr; gap:1.5rem; }
.photo-pair .pol { max-width:100%; }

/* ── Photo quad (2×2) ── */
.photo-quad { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
.photo-quad .pol { max-width:100%; padding:0.6rem 0.6rem 2.4rem; }
.photo-quad .pol-cap { font-size:1.1rem; bottom:0.7rem; }

/* ── Empty placeholder ── */
.empty-img {
  width:100%; height:100%;
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:0.5rem; background:#f0ebe1; color:#b8905b;
  font-family:'Playfair Display',serif;
}
.empty-img span { font-size:2rem; }
.empty-img small { font-size:0.82rem; font-style:italic; letter-spacing:0.1em; }

/* ── Tap hint ── */
.tap-hint {
  position:absolute; inset:0;
  display:flex; align-items:center; justify-content:center;
  font-family:'Playfair Display',serif; font-style:italic;
  color:#b8905b; font-size:1.15rem;
  z-index:10; pointer-events:none; transition:opacity 0.5s;
}
.pol.revealed .tap-hint { opacity:0; }

/* ── Spotify ── */
.spotify-print { display:none; }

/* ─────────────────────────────────────────────────────
   RESPONSIVE MOBILE
───────────────────────────────────────────────────── */
@media (max-width:1024px) {
  .spread { flex-direction:column; width:95vw; min-height:auto; }
  .spread::after { display:none; }
  .page { padding:3.5rem 2rem; min-height:auto; overflow:visible; }
  .right-page { border-left:none; border-top:1px solid rgba(0,0,0,0.05); }
  .cover-title { font-size:3rem; }
  .photo-pair { grid-template-columns:1fr; }
  .photo-quad { grid-template-columns:1fr 1fr; }
  .chapter-num { font-size:3rem; }
}

/* ─────────────────────────────────────────────────────
   IMPRESIÓN 🖨️
   · @page → A4 apaisado, 1cm de margen
   · Cada .spread = una hoja impresa
   · Todas las fotos se muestran reveladas
   · El JS las revela antes de llamar a window.print()
   · Spotify → reemplazado por texto
───────────────────────────────────────────────────── */
@media print {
  @page { size: A4 landscape; margin: 1cm; }

  html, body { background: white !important; }

  .scrapbook { background:white !important; padding:0 !important; gap:0 !important; }

  .spread {
    box-shadow:none !important; border:0.5px solid #ddd !important;
    width:100% !important; max-width:100% !important;
    min-height:0 !important; border-radius:0 !important;
    page-break-after: always; break-after: page;
  }
  .spread:last-child { page-break-after:avoid; break-after:avoid; }
  .spread::after { display:none !important; }

  /* Revelar todas las fotos (fallback CSS, el JS ya lo hizo) */
  .pol:not(.revealed) .pol-img img {
    filter:none !important; opacity:1 !important; transform:none !important;
  }
  .tap-hint { display:none !important; }
  .pol, .pol-mini { cursor:default !important; }
  .pol:hover { transform:none !important; }

  /* Reducir padding para que todo entre en la hoja */
  .page { padding:2.2rem 2.8rem !important; overflow:visible !important; }

  /* Spotify → texto */
  .spotify-iframe { display:none !important; }
  .spotify-print {
    display:flex !important; align-items:center; gap:0.8rem;
    border:1px solid #d4c0a0; padding:0.9rem 1.4rem;
    font-family:'Playfair Display',serif;
    font-style:italic; color:#b8905b; font-size:0.95rem;
  }

  /* Los stickers SVG SÍ se imprimen (vectores) */
}
`;