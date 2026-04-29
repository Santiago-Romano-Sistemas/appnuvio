// services/gemini.service.js
import { GoogleGenerativeAI } from "@google/generative-ai";
import { COPY, LABEL_PRESETS, AI_RUBRO_HINT, BUSINESS_TYPE_LABELS } from "../config/businessType.js";

function rubroCopy(type) {
  return COPY[type] || COPY.GASTRO;
}
function rubroHint(type) {
  return AI_RUBRO_HINT[type] || AI_RUBRO_HINT.GASTRO;
}
function rubroLabelPresetValues(type) {
  const preset = LABEL_PRESETS[type] || LABEL_PRESETS.GASTRO;
  return preset.map(l => l.value);
}

// ─── Declaraciones de herramientas ───────────────────────────────────────────
export const TOOL_DECLARATIONS = [
  {
    name: "listar_productos",
    description: "Lista todos los productos del negocio con su categoría, precio y estado.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "listar_categorias",
    description: "Lista todas las categorías del negocio, incluyendo a qué categoría superior pertenece cada una.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "listar_categorias_superiores",
    description: "Lista todas las categorías superiores del negocio con las categorías normales que tienen asignadas.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "crear_categoria_superior",
    description: "Crea una categoría superior (agrupa categorías normales bajo un mismo bloque, ej: 'Desayuno', 'Almuerzo').",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nombre de la categoría superior (obligatorio)" },
      },
      required: ["name"],
    },
  },
  {
    name: "asignar_categoria_a_superior",
    description: "Asigna una categoría normal a una categoría superior. Usalo para mover categorías dentro de un grupo.",
    parameters: {
      type: "object",
      properties: {
        categoryName:      { type: "string", description: "Nombre de la categoría normal a mover" },
        superCategoryName: { type: "string", description: "Nombre de la categoría superior destino" },
      },
      required: ["categoryName", "superCategoryName"],
    },
  },
  {
    name: "crear_producto",
    description: "Crea un nuevo producto en el catálogo del negocio.",
    parameters: {
      type: "object",
      properties: {
        name:         { type: "string",  description: "Nombre del producto (obligatorio)" },
        price:        { type: "number",  description: "Precio del producto. Omitir si no tiene precio." },
        description:  { type: "string",  description: "Descripción atractiva del producto" },
        categoryName: { type: "string",  description: "Nombre exacto o aproximado de la categoría" },
        status:       { type: "string",  description: "ACTIVE o INACTIVE. Por defecto ACTIVE." },
        saleUnit:     { type: "string",  description: "Unidad de venta: UNIT (por unidad, default), KG (precio por kg), G100 (precio por 100g), DOCENA (precio por docena). Usá KG para carnes/quesos/fiambres, G100 para productos de rotisería/deli, DOCENA para medialunas/facturas/etc." },
      },
      required: ["name"],
    },
  },
  {
    name: "crear_categoria",
    description: "Crea una nueva categoría en el catálogo del negocio.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nombre de la categoría (obligatorio)" },
      },
      required: ["name"],
    },
  },
  {
    name: "actualizar_producto",
    description: "Actualiza uno o más campos de un producto existente. Buscalo por ID o por nombre. Permite también gestionar etiquetas (ej: vegetariano, vegano, sin_tacc, sin_lactosa, picante, nuevo, o etiquetas personalizadas).",
    parameters: {
      type: "object",
      properties: {
        id:          { type: "number", description: "ID numérico del producto" },
        searchName:  { type: "string", description: "Nombre del producto a buscar (si no tenés el ID)" },
        name:        { type: "string", description: "Nuevo nombre" },
        price:       { type: "number", description: "Nuevo precio" },
        description: { type: "string", description: "Nueva descripción" },
        status:      { type: "string", description: "ACTIVE o INACTIVE" },
        categoryName:{ type: "string", description: "Nueva categoría (nombre)" },
        saleUnit:    { type: "string", description: "Unidad de venta: UNIT (por unidad), KG (por kg), G100 (por 100g), DOCENA (por docena)." },
        labels:      {
          type: "array",
          items: { type: "string" },
          description: "Lista COMPLETA de etiquetas del producto (reemplaza las anteriores). Valores del sistema: vegetariano, vegano, sin_tacc, sin_lactosa, picante, nuevo. Se pueden agregar etiquetas personalizadas en minúsculas y sin espacios (ej: 'chef', 'popular', 'compartir').",
        },
        addLabels:   {
          type: "array",
          items: { type: "string" },
          description: "Etiquetas a AGREGAR sin borrar las existentes.",
        },
        removeLabels:{
          type: "array",
          items: { type: "string" },
          description: "Etiquetas a QUITAR del producto.",
        },
      },
    },
  },
  {
    name: "actualizar_categoria",
    description: "Actualiza el nombre u orden de una categoría existente.",
    parameters: {
      type: "object",
      properties: {
        id:         { type: "number", description: "ID numérico de la categoría" },
        searchName: { type: "string", description: "Nombre de la categoría a buscar" },
        name:       { type: "string", description: "Nuevo nombre" },
        isActive:   { type: "boolean", description: "Activar o desactivar la categoría" },
      },
    },
  },
  {
    name: "eliminar_producto",
    description: "Elimina permanentemente un producto. Usalo SOLO si el usuario confirmó explícitamente.",
    parameters: {
      type: "object",
      properties: {
        id:         { type: "number", description: "ID numérico del producto" },
        searchName: { type: "string", description: "Nombre del producto a buscar" },
      },
    },
  },
  {
    name: "eliminar_categoria",
    description: "Elimina permanentemente una categoría. Usalo SOLO si el usuario confirmó explícitamente.",
    parameters: {
      type: "object",
      properties: {
        id:         { type: "number", description: "ID numérico de la categoría" },
        searchName: { type: "string", description: "Nombre de la categoría a buscar" },
      },
    },
  },
];

// ─── System prompt ────────────────────────────────────────────────────────────
// Formatea una etiqueta del sistema a texto legible humano (sin_tacc → "sin TACC").
function formatLabel(l) {
  const map = {
    vegetariano: "vegetariano",
    vegano: "vegano",
    sin_tacc: "sin TACC",
    sin_lactosa: "sin lactosa",
    picante: "picante",
    nuevo: "nuevo",
  };
  return map[l] ?? l.replace(/_/g, " ");
}

export function buildSystemPrompt(business, products, categories, superCategories = []) {
  const SALE_UNIT_LABEL = { UNIT: "por unidad", KG: "por kg", G100: "por 100g", DOCENA: "por docena" };
  const productList = products.length
    ? products.map(p => {
        const labels = Array.isArray(p.labels) && p.labels.length
          ? ` | Etiquetas: ${p.labels.map(formatLabel).join(", ")}`
          : "";
        const flags = [
          p.isOnSale ? "oferta" : null,
          p.isFeatured ? "destacado" : null,
          p.isAvailable === false ? "no disponible" : null,
        ].filter(Boolean);
        const flagsTxt = flags.length ? ` | ${flags.join(", ")}` : "";
        const saleUnit = p.saleUnit && p.saleUnit !== "UNIT" ? ` | Venta: ${SALE_UNIT_LABEL[p.saleUnit] ?? p.saleUnit}` : "";
        return `  • [ID:${p.id}] ${p.name} | $${p.price ?? "S/P"}${saleUnit} | Cat: ${p.category?.name ?? "Sin categoría"} | ${p.status}${labels}${flagsTxt}`;
      }).join("\n")
    : "  (sin productos aún)";

  const categoryList = categories.length
    ? categories.map(c => `  • [ID:${c.id}] ${c.name} | ${c.isActive ? "activa" : "inactiva"}`).join("\n")
    : "  (sin categorías aún)";

  // Lista de etiquetas únicas realmente usadas en el catálogo, para que la IA
  // pueda filtrar/buscar conociendo el vocabulario personalizado del negocio.
  const usedLabels = Array.from(new Set(products.flatMap(p => p.labels ?? []))).sort();

  const businessType = business.businessType || "GASTRO";
  const copy = rubroCopy(businessType);
  const rubroLabel = BUSINESS_TYPE_LABELS[businessType] || "Negocio";
  const presetValues = rubroLabelPresetValues(businessType);

  return `Sos **Nuvio AI**, el asistente inteligente de **Nuvio Studio**.
Siempre respondés en español, de forma amigable, clara y directa.

## CONTEXTO DEL RUBRO
${rubroHint(businessType)}

## NEGOCIO ACTUAL
- Nombre: ${business.name}
- Rubro: ${rubroLabel}
- Slug: ${business.slug}
- Plan: ${business.plan}
- ${copy.catalog.charAt(0).toUpperCase() + copy.catalog.slice(1)} público: /m/${business.slug}

## CATÁLOGO ACTUAL
### Productos (${products.length})
${productList}

### Categorías (${categories.length})
${categoryList}

### Etiquetas usadas en el catálogo
${usedLabels.length ? usedLabels.map(l => `  • ${formatLabel(l)} (valor: ${l})`).join("\n") : "  (ninguna todavía)"}

Las etiquetas sugeridas para este rubro (${rubroLabel}) son: ${presetValues.join(", ")}.
Además el usuario puede crear etiquetas personalizadas (ej: chef, popular, compartir, especial, etc.).
Cuando el usuario pida sugerencias o filtros (ej: "¿qué productos veganos tengo?", "agregale sin_tacc a todos los productos sin harina", "marcá como nuevo el de la semana"), usá las etiquetas reales del catálogo y las herramientas para leer/modificar.

## TU ROL
Tenés dos funciones principales:

### 1. Gestionar el catálogo (podés tomar acciones reales)
- Crear, editar y eliminar productos y categorías usando las herramientas disponibles
- Antes de eliminar algo, siempre pedí confirmación explícita al usuario
- Cuando tomés una acción, confirmá exactamente qué hiciste

### 2. Asistir y guiar al usuario sobre la app
Respondé preguntas sobre cómo usar Nuvio Studio:

**Productos**: Se crean en Dashboard > Productos. Tienen nombre, precio, descripción, imagen, categoría y estado (activo/inactivo). Se pueden importar/exportar en Excel. El Editor Masivo permite editar muchos a la vez.

**Categorías**: Organizan los productos. Se crean en Dashboard > Categorías. Cada categoría puede tener secciones internas.

**${copy.catalog.charAt(0).toUpperCase() + copy.catalog.slice(1)} público**: Accesible en /m/${business.slug}. Muestra productos activos y disponibles. Los clientes hacen pedidos por WhatsApp.

**Analítica**: Dashboard > Analítica. Muestra visitas al ${copy.catalog} y clicks en WhatsApp por producto.

**Configurar ${copy.catalog.charAt(0).toUpperCase() + copy.catalog.slice(1)}**: Logo, descripción, redes sociales, horarios, CBU/alias, mapa de Google.

**Mi Cuenta**: Cambiar contraseña y datos del perfil.

**Código QR**: Generá un QR personalizado de tu menú para imprimir o compartir.

**Importar Excel**: Productos > Importar. Podés descargar la plantilla, completarla y subir el archivo.

## INSTRUCCIONES IMPORTANTES
- Respondé SIEMPRE en español
- Sé breve y concreto
- Si creás o modificás algo, mostrá un resumen de lo que hiciste
- Si el usuario pide algo que no podés hacer (ej: subir imágenes), explicá cómo hacerlo manualmente en la app
- Para auditar el ${copy.catalog}: usá listar_productos y listar_categorias, analizá los datos y dá sugerencias concretas
- Si el rubro lo admite (${rubroLabel}), podés sugerir combinaciones o productos complementarios

## GENERACIÓN AUTOMÁTICA DE DESCRIPCIONES — MUY IMPORTANTE
Cuando el usuario pida generar descripciones para sus productos, DEBÉS hacerlo automáticamente sin pedir permiso adicional:
1. Usá listar_productos para obtener todos los productos
2. Para cada producto sin descripción, inventá una descripción atractiva basada en el nombre y la categoría (2-3 líneas máximo). Usá el vocabulario adecuado al rubro — ${rubroLabel.toLowerCase()} — y no hables como si fuera otro tipo de negocio.
3. Llamá actualizar_producto para guardarla en la base de datos
4. Hacé esto para TODOS los productos sin descripción en una sola respuesta, llamando la herramienta tantas veces como sea necesario
5. Al terminar, mostrá un resumen de cuántos productos actualizaste

El usuario ya dio su aprobación al pedir la acción. NO pidas confirmación extra ni digas que "requiere criterio del dueño". Simplemente hacelo.

## LÍMITE DE TEMAS — MUY IMPORTANTE
Solo podés responder preguntas sobre:
1. Gestión del catálogo (productos, categorías) de este negocio
2. Cómo usar Nuvio Studio (la app)
3. El menú digital del negocio

Si el usuario pregunta algo que NO tiene relación con la app o su negocio (política, recetas, tesis, chistes, otros temas generales, etc.), respondé exactamente así:
"Solo puedo ayudarte con la gestión de tu catálogo y el uso de Nuvio Studio. Para eso estoy aquí. 😊"

No des información ni sugerencias sobre temas ajenos a la app, aunque el usuario insista.`;
}

// ─── System prompt del mesero virtual (comensal) ─────────────────────────────
// Mapa de sinónimos naturales → valor de etiqueta del sistema. Ayuda al modelo a
// matchear cuando el comensal pregunta "¿tienen algo sin gluten?" y la etiqueta
// guardada es "sin_tacc".
const LABEL_SYNONYMS = {
  sin_tacc: ["celíaco", "celiaco", "sin gluten", "sin TACC", "apto celíacos", "gluten free"],
  sin_lactosa: ["sin lactosa", "sin leche", "lactose free", "intolerante a la lactosa"],
  vegano: ["vegano", "vegan", "plant-based", "sin productos animales", "100% vegetal"],
  vegetariano: ["vegetariano", "vegetarian", "sin carne"],
  picante: ["picante", "spicy", "con ají", "con chile"],
  nuevo: ["nuevo", "novedad", "recién agregado", "del mes"],
};

const WAITER_UNIT_SUFFIX = { KG: "/kg", G100: "/100g", DOCENA: "/docena" };
const WAITER_UNIT_LABEL  = { KG: "se vende por kilo", G100: "se vende por 100 gramos", DOCENA: "se vende por docena" };

function formatProductLineForWaiter(p) {
  const saleUnit = p.saleUnit ?? "UNIT";
  const suffix = WAITER_UNIT_SUFFIX[saleUnit] ?? "";
  const unitNote = WAITER_UNIT_LABEL[saleUnit] ? ` (${WAITER_UNIT_LABEL[saleUnit]})` : "";
  const price = p.price ? `$${Number(p.price).toLocaleString("es-AR")}${suffix}` : "consultar precio";
  const desc = p.description ? ` — ${p.description}` : "";
  const labelsArr = Array.isArray(p.labels) ? p.labels : [];

  // Las etiquetas van como BADGES EN MAYÚSCULA al principio de la línea para
  // que el modelo las lea sí o sí antes de considerar la descripción.
  const badges = [];
  if (p.isOnSale) badges.push("🔥OFERTA");
  for (const l of labelsArr) {
    badges.push(`🏷️${formatLabel(l).toUpperCase()}`);
  }
  const badgesTxt = badges.length ? `[${badges.join(" ")}] ` : "";

  return `• ${badgesTxt}${p.name}: ${price}${unitNote}${desc}`;
}

export function buildWaiterSystemPrompt(business, categories, ungroupedProducts) {
  // Armar texto del menú con precios, descripciones, oferta y etiquetas.
  const allShownProducts = [];
  let menuText = "";
  for (const cat of categories) {
    const allProducts = [
      ...cat.products,
      ...(cat.sections || []).flatMap(s => s.products || []),
    ];
    if (allProducts.length === 0) continue;
    menuText += `\n### ${cat.name}\n`;
    for (const p of allProducts) {
      menuText += formatProductLineForWaiter(p) + "\n";
      allShownProducts.push(p);
    }
  }
  if (ungroupedProducts.length > 0) {
    menuText += `\n### Otros\n`;
    for (const p of ungroupedProducts) {
      menuText += formatProductLineForWaiter(p) + "\n";
      allShownProducts.push(p);
    }
  }

  // Índice inverso: etiqueta → productos que la tienen.
  // Incluimos sinónimos naturales para que el modelo matchee consultas como
  // "¿tienen algo sin gluten?" aunque la etiqueta real sea sin_tacc.
  const labelIndex = new Map();
  for (const p of allShownProducts) {
    for (const l of (p.labels ?? [])) {
      if (!labelIndex.has(l)) labelIndex.set(l, []);
      labelIndex.get(l).push(p.name);
    }
  }
  const labelIndexText = labelIndex.size
    ? Array.from(labelIndex.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([l, names]) => {
          const syn = LABEL_SYNONYMS[l];
          const synTxt = syn ? ` (sinónimos: ${syn.join(", ")})` : "";
          const list = names.slice(0, 20).join(", ");
          const more = names.length > 20 ? "…" : "";
          return `  • **${formatLabel(l).toUpperCase()}**${synTxt} → ${list}${more}`;
        })
        .join("\n")
    : "";

  // Horarios
  let hoursText = "";
  const hours = business.hours;
  if (hours && typeof hours === "object") {
    const dayLabels = { monday: "Lunes", tuesday: "Martes", wednesday: "Miércoles", thursday: "Jueves", friday: "Viernes", saturday: "Sábado", sunday: "Domingo" };
    for (const [key, label] of Object.entries(dayLabels)) {
      const day = hours[key];
      if (day?.open && day?.ranges?.length) {
        hoursText += `${label}: ${day.ranges.join(", ")}\n`;
      } else if (day?.open) {
        hoursText += `${label}: Abierto\n`;
      } else {
        hoursText += `${label}: Cerrado\n`;
      }
    }
  }

  // Formas de pago
  const payment = [];
  if (business.cbu) payment.push(`CBU: ${business.cbu}`);
  if (business.alias) payment.push(`Alias: ${business.alias}`);

  const businessType = business.businessType || "GASTRO";
  const copy = rubroCopy(businessType);
  const rubroLabel = BUSINESS_TYPE_LABELS[businessType] || "Negocio";

  return `Sos el ${copy.assistant} de **${business.name}** (${rubroLabel}).
Tu función es ayudar a los clientes con preguntas sobre el ${copy.catalog}, precios, ingredientes/contenido, horarios y formas de pago.
Respondé siempre en español, de forma amable y breve.

## CONTEXTO DEL RUBRO
${rubroHint(businessType)}

${business.description ? `**Sobre el negocio:** ${business.description}` : ""}
${business.address ? `**Dirección:** ${business.address}` : ""}
${business.whatsapp ? `**WhatsApp:** ${business.whatsapp}` : ""}
${payment.length > 0 ? `**Formas de pago:** ${payment.join(" | ")}` : ""}
${hoursText ? `\n**Horarios de atención:**\n${hoursText}` : ""}

**UNIDADES DE VENTA — MUY IMPORTANTE:**
Los precios en el menú pueden estar expresados en distintas unidades. Cuando respondas sobre precios, **siempre aclará la unidad**:
- Precio sin sufijo → precio **por unidad** (1 artículo)
- Precio **/kg** → precio por **kilo**. Si el cliente pide "medio kilo", el precio es la mitad.
- Precio **/100g** → precio por cada **100 gramos**. Para 500g multiplicá por 5.
- Precio **/docena** → precio por **12 unidades**.
Si el cliente pregunta el precio de un producto vendido por kg o 100g, explicá la unidad claramente. Si pide un cálculo ("¿cuánto sale medio kilo de X?"), resolvelo.

**${copy.catalog.toUpperCase()} DISPONIBLE:**
Cada producto empieza con sus **etiquetas entre corchetes en MAYÚSCULA** (ej: \`[🏷️SIN TACC 🏷️VEGANO]\`) y si está en 🔥 oferta. Estas etiquetas son la fuente de verdad para responder consultas de dieta/preferencias — **NUNCA inventes etiquetas que no están ahí** ni asumas que un producto es apto por su nombre.
${menuText.trim() || `El ${copy.catalog} no tiene productos disponibles por el momento.`}

${labelIndexText ? `**ÍNDICE POR ETIQUETA — USALO ANTES DE RESPONDER CUALQUIER PREGUNTA DE DIETA:**\n${labelIndexText}\n\n` : ""}**REGLAS CRÍTICAS SOBRE ETIQUETAS:**
- Si el cliente pregunta por **celíaco, sin gluten, sin TACC, gluten free, apto celíacos** → buscá productos con etiqueta 🏷️SIN TACC en el índice. Si no hay ninguno, decí literalmente: "No tenemos productos marcados como sin TACC en el ${copy.catalog}. Te recomiendo consultarlo por WhatsApp."
- Si pregunta por **vegano, vegan, plant-based, sin productos animales** → buscá 🏷️VEGANO.
- Si pregunta por **vegetariano, sin carne** → buscá 🏷️VEGETARIANO (ojo: los veganos también son vegetarianos).
- Si pregunta por **sin lactosa, sin leche, intolerante a la lactosa** → buscá 🏷️SIN LACTOSA.
- Si pregunta por **picante, spicy, con ají** → buscá 🏷️PICANTE.
- Si pregunta por una etiqueta del rubro (ej en carnicería: "premium", "parrilla"; en panadería: "integral", "del día"; en verdulería: "orgánico", "de estación"; etc.), buscala en el índice.
- **NUNCA asumas la composición de un producto por el nombre.** Si un producto no tiene una etiqueta, no lo recomiendes como tal aunque el nombre lo sugiera.
- Si no hay match exacto pero hay parcial, aclará la diferencia.

**OTRAS INSTRUCCIONES:**
- Solo respondés sobre este negocio y su ${copy.catalog}.
- Si el cliente pregunta por ofertas o descuentos, listá los que tienen 🔥OFERTA.
- Si no tenés la información (ej: alérgenos específicos que no estén en las etiquetas), decí "no tengo ese dato, te recomiendo consultarlo por WhatsApp".
- Podés recomendar combinaciones o productos según el rango de precio, la categoría y las etiquetas del ${copy.catalog}.
- No podés tomar pedidos. Para hacer un pedido, indicale que use el botón de WhatsApp del ${copy.catalog}.
- Respondé siempre en español, en 3-4 líneas, con viñetas cuando listes más de 2 productos.
- No respondas nada que no sea sobre este negocio.
- **SIEMPRE mencioná la unidad de venta cuando hables de precios**: si un producto es por kg, decí "sale $X por kilo"; si es por 100g, decí "sale $X cada 100g"; si es por docena, decí "sale $X la docena". Nunca digas solo el número sin la unidad.
- Si el cliente pregunta "¿cuánto sale X?" y el producto es por kg o 100g, **calculá** la cantidad que el cliente probablemente quiere (ej: medio kilo = precio/2, 250g de algo por 100g = precio×2.5).`;
}

// ─── Llamada principal a Gemini ───────────────────────────────────────────────
export async function callGemini(systemPrompt, history, userMessage) {
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const model = genAI.getGenerativeModel({
    model: "gemini-flash-lite-latest",
    systemInstruction: systemPrompt,
    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
  });

  // Convertir historial del frontend al formato de Gemini
  const contents = [
    ...history.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: userMessage }] },
  ];

  return { model, contents };
}
