// Config en .mjs y no en .ts a propósito: para leer un config TypeScript, Next
// lo compila antes con el binario nativo de SWC. Si ese binario no carga —en el
// servidor de deploy la glibc es más vieja que la que pide— el build muere
// buscando el archivo temporal que iba a generar, con un error que no nombra la
// causa real. En JavaScript no hay nada que compilar. El tipado se mantiene con
// la anotación de abajo.

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const apiBase =
      process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

    return [
      {
        source: "/api/menu/:slug/qr.png",
        destination: `${apiBase}/api/menu/:slug/qr`,
      },
      // ✅ Upload proxy
      {
        source: "/api/upload",
        destination: `${apiBase}/api/upload`,
      },
      // ✅ Carteles QR+NFC: redirect fijo grabado en cada cartel físico.
      // El 302 lo emite Express (ver backend/routes/redirect.routes.js).
      {
        source: "/r/:codigo",
        destination: `${apiBase}/r/:codigo`,
      },
    ];
  },
};

export default nextConfig;
