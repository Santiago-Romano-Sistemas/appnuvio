// scripts/print-carteles.js — genera los archivos listos para imprenta de un
// lote de carteles: un SVG por código (template + QR vectorial + código
// legible), un PNG suelto del QR, y un CSV (mismo formato que exporta el
// panel admin, es lo que se carga en el grabador NFC).
//
// Uso:
//   npm run carteles:print -- --lote="LOTE-2026-09"
//   npm run carteles:print -- --codes=BCD234,FGH567 --out=./output/prueba
//   npm run carteles:print -- --lote=X --dry-run          (1 sola muestra)
//
// La composición del SVG (por qué SVG y no un PNG compuesto, cómo se tapa el
// QR de muestra del template, etc.) vive en ../lib/cartelPrint.js — la
// reusa también el botón de descarga individual del panel admin.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prisma from "../prismaClient.js";
import { normalizarCodigo, esCodigoValido } from "../lib/carteles.js";
import { TEMPLATES, svgDeUnCartel, qrPngDeUnCartel } from "../lib/cartelPrint.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── CLI args ─────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const args = {};
  for (const raw of argv) {
    const m = raw.match(/^--([^=]+)(?:=(.*))?$/);
    if (!m) continue;
    args[m[1]] = m[2] ?? true;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

function fail(msg) {
  console.error(`\n❌ ${msg}\n`);
  process.exit(1);
}

// El dominio queda grabado para siempre en cada acrílico impreso: no hay
// forma de deshacer un lote impreso apuntando a localhost.
const baseUrl = process.env.CARTELES_PUBLIC_BASE_URL;
if (!baseUrl) fail("Falta CARTELES_PUBLIC_BASE_URL en el .env. No se puede imprimir sin el dominio definitivo.");
if (/localhost|127\.0\.0\.1/i.test(baseUrl) && !args["allow-localhost"]) {
  fail(`CARTELES_PUBLIC_BASE_URL apunta a "${baseUrl}". Esto no se puede deshacer una vez impreso — si es a propósito (solo para probar el script), agregá --allow-localhost.`);
}

const templateName = args.template && TEMPLATES[args.template] ? args.template : "google_review";
const template = TEMPLATES[templateName];
if (!template.files.some((f) => fs.existsSync(f))) fail(`No encuentro el arte del cartel. Buscado en: ${template.files.join(" | ")}`);

const dryRun = !!args["dry-run"];
const outDir = args.out
  ? path.resolve(args.out)
  : path.join(__dirname, "..", "output", "carteles", args.lote || "manual");

const qrOverride = {
  x: args["qr-x"] !== undefined ? Number(args["qr-x"]) : template.qr.x,
  y: args["qr-y"] !== undefined ? Number(args["qr-y"]) : template.qr.y,
  size: args["qr-size"] !== undefined ? Number(args["qr-size"]) : template.qr.size,
};
const codeY = args["code-y"] !== undefined ? Number(args["code-y"]) : template.code.y;

// ── Obtener los códigos ──────────────────────────────────────────────────
async function obtenerCodigos() {
  if (args.codes) {
    return String(args.codes)
      .split(",")
      .map((c) => normalizarCodigo(c))
      .filter((c) => {
        if (!esCodigoValido(c)) { console.warn(`⚠️  Ignorado, no es un código válido: "${c}"`); return false; }
        return true;
      });
  }
  if (args.lote) {
    const carteles = await prisma.cartel.findMany({
      where: { lote: args.lote },
      select: { codigo: true },
      orderBy: { codigo: "asc" },
    });
    if (carteles.length === 0) fail(`No hay carteles en el lote "${args.lote}".`);
    return carteles.map((c) => c.codigo);
  }
  fail("Pasá --lote=NOMBRE o --codes=COD1,COD2,...");
}

// ── Main ─────────────────────────────────────────────────────────────────
async function main() {
  let codigos = await obtenerCodigos();
  if (dryRun) codigos = codigos.slice(0, 1);

  fs.mkdirSync(outDir, { recursive: true });

  const filasCsv = ["codigo,url"];

  for (const codigo of codigos) {
    const url = `${baseUrl}/r/${codigo}`; // el CSV/NFC va en minúscula prolija, es el mismo destino

    const svg = await svgDeUnCartel(codigo, baseUrl, { template: templateName, qr: qrOverride, codeY });
    fs.writeFileSync(path.join(outDir, `${codigo}.svg`), svg);

    const qrPngBuffer = await qrPngDeUnCartel(codigo, baseUrl);
    fs.writeFileSync(path.join(outDir, `${codigo}-qr.png`), qrPngBuffer);

    filasCsv.push(`${codigo},${url}`);
    console.log(`✓ ${codigo}`);
  }

  if (!dryRun) {
    const nombreCsv = args.lote ? `${args.lote}.csv` : "codigos.csv";
    fs.writeFileSync(path.join(outDir, nombreCsv), "﻿" + filasCsv.join("\n") + "\n");
  }

  console.log(`\n${codigos.length} cartel(es) generado(s) en: ${outDir}`);
  if (dryRun) console.log("(--dry-run: solo se generó 1 muestra, sin CSV)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
