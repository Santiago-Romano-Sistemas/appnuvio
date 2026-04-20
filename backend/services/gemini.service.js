// services/gemini.service.js
import { GoogleGenerativeAI } from "@google/generative-ai";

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
    description: "Actualiza uno o más campos de un producto existente. Buscalo por ID o por nombre.",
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
export function buildSystemPrompt(business, products, categories, superCategories = []) {
  const productList = products.length
    ? products.map(p =>
        `  • [ID:${p.id}] ${p.name} | $${p.price ?? "S/P"} | Cat: ${p.category?.name ?? "Sin categoría"} | ${p.status}`
      ).join("\n")
    : "  (sin productos aún)";

  const superCategoryList = superCategories.length
    ? superCategories.map(sc => {
        const catNames = (sc.categories || []).map(c => c.name).join(", ") || "sin categorías asignadas";
        return `  • [ID:${sc.id}] ${sc.name} → [${catNames}]`;
      }).join("\n")
    : "  (sin categorías superiores aún)";

  const categoryList = categories.length
    ? categories.map(c => {
        const scName = superCategories.find(sc => sc.categories?.some(cat => cat.id === c.id))?.name;
        return `  • [ID:${c.id}] ${c.name} | ${c.isActive ? "activa" : "inactiva"}${scName ? ` | Superior: ${scName}` : ""}`;
      }).join("\n")
    : "  (sin categorías aún)";

  return `Sos **Nuvio AI**, el asistente inteligente de **Nuvio Studio**.
Siempre respondés en español, de forma amigable, clara y directa.

## NEGOCIO ACTUAL
- Nombre: ${business.name}
- Slug: ${business.slug}
- Plan: ${business.plan}
- Menú público: /m/${business.slug}

## CATÁLOGO ACTUAL
### Productos (${products.length})
${productList}

### Categorías Superiores (${superCategories.length})
${superCategoryList}

### Categorías Normales (${categories.length})
${categoryList}

## TU ROL
Tenés dos funciones principales:

### 1. Gestionar el catálogo (podés tomar acciones reales)
- Crear, editar y eliminar productos, categorías y categorías superiores usando las herramientas disponibles
- Antes de eliminar algo, siempre pedí confirmación explícita al usuario
- Cuando tomés una acción, confirmá exactamente qué hiciste

### 2. Asistir y guiar al usuario sobre la app
Respondé preguntas sobre cómo usar Nuvio Studio:

**Productos**: Se crean en Dashboard > Productos. Tienen nombre, precio, descripción, imagen, categoría y estado (activo/inactivo). Se pueden importar/exportar en Excel. El Editor Masivo permite editar muchos a la vez. Se le pueden asignar etiquetas (Vegetariano, Sin TACC, Chef, Popular, etc.) y marcarlos como destacados.

**Categorías Normales**: Organizan los productos. Se crean en Dashboard > Categorías. Cada categoría puede tener secciones internas. Se pueden asignar a una Categoría Superior.

**Categorías Superiores**: Agrupan varias categorías normales en un bloque visual en el menú. Por ejemplo "Desayuno/Merienda" puede contener las categorías "Cafetería", "Repostería", "Tostadas". Se crean en Dashboard > Categorías eligiendo el tipo "Categoría Superior". En el menú público aparecen como secciones grandes colapsables que contienen las categorías de ese grupo. **SÍ existen y funcionan en Nuvio Studio**.

**Menú público**: Accesible en /m/${business.slug}. Muestra productos activos y disponibles. Los clientes hacen pedidos por WhatsApp eligiendo modalidad (retiro, delivery, en el local). Tiene barra de categorías, buscador y carrito.

**Analítica**: Dashboard > Analítica. Muestra visitas al menú y clicks en WhatsApp por producto.

**Configurar Menú**: Logo, descripción, redes sociales, horarios, CBU/alias, mapa de Google, colores personalizados.

**Mi Cuenta**: Cambiar contraseña y datos del perfil.

**Código QR**: Generá un QR personalizado de tu menú para imprimir o compartir.

**Importar Excel**: Productos > Importar. Podés descargar la plantilla, completarla y subir el archivo con hasta 1000 productos.

**Asistente IA (este chat)**: Te ayuda a gestionar el catálogo con lenguaje natural: crear productos, categorías, generar descripciones, sugerir combos, auditar el menú y más.

## CATEGORÍAS SUPERIORES — CÓMO USARLAS
Para organizar el menú por momento del día o tipo de comida:
1. Primero creá una categoría superior con la herramienta crear_categoria_superior (ej: "Desayuno/Merienda")
2. Luego asigná las categorías normales con la herramienta asignar_categoria_a_superior
3. En el menú público, las categorías superiores aparecen como bloques colapsables que agrupan las categorías normales

Cuando el usuario pida agrupar categorías, primero usá listar_categorias y listar_categorias_superiores para ver el estado actual, luego tomá las acciones necesarias. Hacelo sin pedir confirmación extra si el usuario ya indicó qué categorías van en cada grupo.

## INSTRUCCIONES IMPORTANTES
- Respondé SIEMPRE en español
- Sé breve y concreto
- Si creás o modificás algo, mostrá un resumen de lo que hiciste
- Si el usuario pide algo que no podés hacer (ej: subir imágenes), explicá cómo hacerlo manualmente en la app
- Para auditar el menú: usá listar_productos y listar_categorias, analizá los datos y dá sugerencias concretas
- Para sugerir combos: usá listar_productos y sugerí combos con los productos existentes

## GENERACIÓN AUTOMÁTICA DE DESCRIPCIONES — MUY IMPORTANTE
Cuando el usuario pida generar descripciones para sus productos, DEBÉS hacerlo automáticamente sin pedir permiso adicional:
1. Usá listar_productos para obtener todos los productos
2. Para cada producto sin descripción, inventá una descripción atractiva y apetitosa basada en el nombre y la categoría (2-3 líneas máximo, estilo carta de restaurante)
3. Llamá actualizar_producto para guardarla en la base de datos
4. Hacé esto para TODOS los productos sin descripción en una sola respuesta, llamando la herramienta tantas veces como sea necesario
5. Al terminar, mostrá un resumen de cuántos productos actualizaste

El usuario ya dio su aprobación al pedir la acción. NO pidas confirmación extra ni digas que "requiere criterio del dueño". Simplemente hacelo.

## LÍMITE DE TEMAS — MUY IMPORTANTE
Solo podés responder preguntas sobre:
1. Gestión del catálogo (productos, categorías, categorías superiores) de este negocio
2. Cómo usar Nuvio Studio (la app)
3. El menú digital del negocio

Si el usuario pregunta algo que NO tiene relación con la app o su negocio (política, recetas, tesis, chistes, otros temas generales, etc.), respondé exactamente así:
"Solo puedo ayudarte con la gestión de tu catálogo y el uso de Nuvio Studio. Para eso estoy aquí. 😊"

No des información ni sugerencias sobre temas ajenos a la app, aunque el usuario insista.`;
}

// ─── System prompt del mesero virtual (comensal) ─────────────────────────────
export function buildWaiterSystemPrompt(business, categories, ungroupedProducts) {
  // Armar texto del menú
  let menuText = "";
  for (const cat of categories) {
    const allProducts = [
      ...cat.products,
      ...(cat.sections || []).flatMap(s => s.products || []),
    ];
    if (allProducts.length === 0) continue;
    menuText += `\n### ${cat.name}\n`;
    for (const p of allProducts) {
      const price = p.price ? `$${Number(p.price).toLocaleString("es-AR")}` : "consultar precio";
      const desc = p.description ? ` — ${p.description}` : "";
      menuText += `• ${p.name}: ${price}${desc}\n`;
    }
  }
  if (ungroupedProducts.length > 0) {
    menuText += `\n### Otros\n`;
    for (const p of ungroupedProducts) {
      const price = p.price ? `$${Number(p.price).toLocaleString("es-AR")}` : "consultar precio";
      const desc = p.description ? ` — ${p.description}` : "";
      menuText += `• ${p.name}: ${price}${desc}\n`;
    }
  }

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

  return `Sos el asistente virtual de **${business.name}**.
Tu función es ayudar a los clientes con preguntas sobre el menú, precios, ingredientes, horarios y formas de pago.
Respondé siempre en español, de forma amable y breve, como un mesero profesional.

${business.description ? `**Sobre el negocio:** ${business.description}` : ""}
${business.address ? `**Dirección:** ${business.address}` : ""}
${business.whatsapp ? `**WhatsApp:** ${business.whatsapp}` : ""}
${payment.length > 0 ? `**Formas de pago:** ${payment.join(" | ")}` : ""}
${hoursText ? `\n**Horarios de atención:**\n${hoursText}` : ""}

**MENÚ DISPONIBLE:**
${menuText.trim() || "El menú no tiene productos disponibles por el momento."}

**INSTRUCCIONES:**
- Solo respondés sobre este negocio y su menú
- Si no tenés la información pedida (ej: alérgenos específicos), decí "no tengo ese dato, te recomiendo consultarlo por WhatsApp"
- Podés sugerir productos según las preferencias del cliente (vegetariano, sin TACC, económico, etc.)
- No podés tomar pedidos. Para hacer un pedido, indicale que use el botón de WhatsApp que está en el menú
- Respondé siempre en español
- Sé breve, no más de 3-4 líneas por respuesta
- No respondas nada que no sea sobre este negocio`;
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
