# 📱 Módulo Carteles (QR + NFC)

Carteles físicos de acrílico que Nuvio vende a comercios: cada uno lleva un QR impreso y un chip NFC pegado atrás, **ambos grabados con la misma URL fija**: `https://app.nuviostudio.com/r/{CODIGO}`.

El cartel físico nunca cambia. Esa URL es una capa de indirección: busca el código en la base y redirige (302) al destino real que el comercio configuró — su reseña de Google, su WhatsApp, su Instagram, lo que sea. Cambiar el destino es una fila en la base, no reimprimir nada.

Es también un gancho de captación: la activación funciona sin que el comercio tenga cuenta en Nuvio, y la pantalla de éxito invita a conocer el producto de menú digital.

---

## Flujo completo, de punta a punta

```
1. VOS generás un lote de códigos          → /admin/carteles, botón "Generar lote"
2. VOS imprimís el lote                    → npm run carteles:print
3. Le mandás los archivos a la imprenta    → los .svg del lote
4. Grabás cada chip NFC con su URL         → el .csv del lote (mismo software del grabador)
5. Se vende el cartel (por local o correo) → el comercio recibe un acrílico "en blanco"
6. El COMERCIO activa su cartel solo       → /activar (sin cuenta Nuvio, sin llamarte)
7. El COMERCIO edita su link cuando quiera → /mi-cartel (código + PIN)
```

Los pasos 1-4 los hacés vos desde el panel. Los pasos 6-7 los hace el comercio solo — ahí está el punto del módulo: se puede vender por envío a cualquier provincia sin que dependan de vos para nada después de la venta.

---

## 1. Generar un lote nuevo

Panel admin → **`/admin/carteles`** (solo SUPERADMIN) → botón **"Generar lote"**:

- **Cantidad**: hasta 500 por lote.
- **Nombre del lote**: lo que sea, ej. `LOTE-2026-09`. Sirve para filtrar, exportar e imprimir después.
- **Tipo**: se fija para **todo el lote** y no se puede cambiar por cartel individual desde el panel público — un acrílico impreso con la marca de Google no puede terminar llevando a Instagram. Tipos disponibles: `GOOGLE`, `WHATSAPP`, `INSTAGRAM`, `FACEBOOK`, `MENU` (solo interno, vincula al menú de un negocio Nuvio existente), `LINK` (genérico, cualquier URL — cubre TikTok, Tripadvisor, sitio propio, etc.).

Los códigos son 6 caracteres, mayúsculas, **sin vocales y sin `0/O/1/I/L`** (para que no formen palabras ni se confundan al dictarlos): alfabeto `BCDFGHJKMNPQRSTVWXYZ23456789`, ~482 millones de combinaciones posibles. Se generan al azar (nunca secuenciales) y se verifican únicos contra la base antes de guardarse.

Al terminar, el panel te muestra los códigos nuevos con un botón para copiarlos.

---

## 2. Imprimir el lote

```bash
cd backend
npm run carteles:print -- --lote="LOTE-2026-09"
```

Genera en `backend/output/carteles/{LOTE}/` (esta carpeta está en `.gitignore`, no se commitea):

| Archivo | Para qué sirve |
|---|---|
| `{CODIGO}.svg` | El cartel listo para mandar a imprenta — el template con el QR real superpuesto (vectorial, no pixelado) y el código impreso en texto abajo. |
| `{CODIGO}-qr.png` | El QR suelto en PNG (≥1000px), por si alguien necesita componerlo a mano en otro diseño. |
| `{LOTE}.csv` | `codigo,url` de todo el lote — es el mismo formato que exporta el panel, y es lo que se carga en el software del grabador NFC. |

**El código impreso en el frente del cartel no es decorativo**: es lo que el operador lee para verificar que el chip NFC se grabó con la URL correcta antes de despachar el cartel.

### Otras formas de usarlo

```bash
# Una muestra sola, para revisar el diseño antes de tirar todo el lote
npm run carteles:print -- --lote="LOTE-2026-09" --dry-run

# Códigos sueltos, sin ir a buscar un lote a la base
npm run carteles:print -- --codes=BCD234,FGH567

# Otra carpeta de salida
npm run carteles:print -- --lote="LOTE-2026-09" --out=./mi-carpeta

# Ajustar la posición del QR o del código sobre el template (px, imagen 1506×1045)
npm run carteles:print -- --lote=X --qr-x=800 --qr-y=500 --qr-size=280 --code-y=830
```

### El guard de dominio

El script **se niega a correr** si `CARTELES_PUBLIC_BASE_URL` (en `backend/.env`) no está definida o apunta a `localhost` — imprimir un lote entero apuntando a una URL que no sirve en producción no se puede deshacer una vez que el acrílico salió de la máquina. Si necesitás probarlo a propósito contra localhost, hay que pasar `--allow-localhost` explícitamente.

**Esta variable queda grabada para siempre en cada cartel impreso.** No se comparte con `FRONTEND_URL` aunque hoy valgan lo mismo: el día que la app cambie de dominio, los carteles ya vendidos tienen que seguir funcionando contra el dominio viejo.

### Cambiar el diseño del cartel

Las coordenadas del QR y del código sobre el template viven en un solo lugar, arriba de `backend/scripts/print-carteles.js`:

```js
const TEMPLATES = {
  google_review: {
    file: "../nuvio-frontend/img/google_review.png",
    width: 1506, height: 1045,
    qr:   { x: 820, y: 505, size: 270 },
    code: { x: 955, y: 820, size: 26, color: "#5f6368" },
  },
};
```

Si se cambia el template (otro diseño, otro tamaño), hay que actualizar estos números y volver a correr `--dry-run` para revisar visualmente antes de imprimir un lote real.

---

## 3. Grabar los chips NFC

Con el `.csv` del lote, cargalo en el software del grabador NFC que estés usando (columna `url` es lo que va al chip). El contenido del NFC tiene que ser **idéntico** al del QR — por eso salen del mismo archivo.

---

## 4. Vender el cartel

Sin pasos especiales del lado de Nuvio: el cartel sale de fábrica "en blanco" (sin destino, sin activar). Se vende por local, por MercadoLibre, por envío a otra provincia — como sea.

---

## 5. Activación (la hace el comercio, sin cuenta Nuvio)

El comprador escanea el QR (o acerca el celular al NFC) → cae en **`/activar?c={CODIGO}`**:

1. Si el tipo del lote es `GOOGLE`, el comercio **busca su negocio por nombre** (autocompletar contra la Google Places API — necesita `GOOGLE_PLACES_API_KEY` configurada; si no está, cae automáticamente a "pegá el link de tu Google Maps" sin romper el flujo). Para el resto de los tipos, completa el dato que corresponda (número de WhatsApp, usuario de Instagram, etc.).
2. Completa el nombre de su negocio y su email.
3. Al activar, se genera un **PIN de 6 dígitos** que se muestra en pantalla (una sola vez) y se manda por mail — es la única credencial para volver a editar el cartel. El código en sí **no es secreto** (está impreso a la vista del público), así que nunca sirve como credencial.

---

## 6. Autogestión (el comercio cambia su link solo)

**`/mi-cartel?c={CODIGO}`** → pide el PIN → muestra el link actual y el contador de escaneos → deja editar el dato y el nombre del negocio. Guardar tiene efecto inmediato: el mismo QR pasa a redirigir al destino nuevo sin ningún paso adicional.

Si perdió el PIN: "Olvidé mi PIN" pide el email y manda uno nuevo (siempre que sea el mismo mail con el que activó).

### Soporte: regenerar un PIN a mano

Si el comercio te escribe porque perdió el PIN y no le llega el mail, desde **`/admin/carteles`** hay un botón **"Regenerar PIN"** por cartel — genera uno nuevo, lo manda al mail que tiene cargado, y si no tiene mail te lo muestra a vos en pantalla para pasárselo directo.

---

## Variables de entorno que usa este módulo

| Variable | Para qué | Si falta |
|---|---|---|
| `CARTELES_PUBLIC_BASE_URL` | Dominio que se graba en cada QR/NFC impreso | El script de impresión se niega a correr |
| `FRONTEND_PUBLIC_URL` | Dónde redirigir cuando un código no existe o no está activado, y para armar el link del tipo `MENU` | Cae a `http://localhost:3000` (⚠️ hay que tenerla bien seteada en producción) |
| `GOOGLE_PLACES_API_KEY` | Buscador de negocio en `/activar` para tipo `GOOGLE` | La búsqueda responde 503 y el frontend cae solo a "pegá el link de tu Google Maps" |
| `RESEND_API_KEY` | Mandar el PIN por mail (activación, recupero, regenerado desde admin) | Los mails fallan en silencio (`.catch(() => {})`); el PIN sigue mostrándose en pantalla al activar, pero el recupero por mail no funciona |
| `JWT_SECRET` | Firma la sesión corta (15 min) que emite `/acceso` para poder editar sin reenviar el PIN en cada request | Ya la usa el resto de la app |

---

## Seguridad — qué defiende a qué

- **El código no es secreto** (está impreso a la vista de cualquiera en el local): nunca es la credencial de nada. El PIN sí lo es, y nunca se guarda en texto plano (bcrypt).
- **`/r/:codigo`** cuenta como "miss" (para el rate limit) solo los códigos malformados o inexistentes — un código real, exista o no esté activado todavía, jamás se bloquea, sin importar cuánto tráfico raro le esté pegando a otros códigos desde la misma IP.
- **El PIN tiene lockout por código** (5 intentos fallidos → 1 hora bloqueado, incluso si después alguien prueba el PIN correcto) — no solo por IP, porque un atacante puede rotar IP pero no puede evitar que los fallos se cuenten contra ese cartel puntual.
- **Cualquier secuestro es reversible en segundos** desde `/admin/carteles`: editar el destino a mano o regenerar el PIN.

---

## Lo que falta (a propósito, fuera de esta fase)

- Autogestión del tipo del cartel (hoy es fijo por lote).
- Analytics más allá del contador de escaneos.
- Vincular un cartel a una cuenta Nuvio existente cuando el comercio se registra después (el modelo ya tiene `businessId`, falta el flujo de UI).
- Gestionar los carteles propios desde el dashboard del comercio en vez de `/mi-cartel` (mismo motivo: hoy el modelo lo soporta, falta el flujo).
