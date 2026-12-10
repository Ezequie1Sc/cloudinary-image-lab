<div align="center">

  <img src="public/cloudinary-images/webp/hero.webp" alt="Cloudinary Image Lab — Menos peso. Mismo impacto." width="100%" />

  <h1>Cloudinary Image Lab</h1>

  <p><strong>Menos peso. Mismo impacto.</strong></p>

  <p>
    Laboratorio open source desarrollado con Angular 22 para explorar, comparar y medir de forma
    reproducible la optimización real de imágenes mediante Cloudinary.
  </p>

  <p>
    <a href="https://cloudinary-image-lab.vercel.app/">Demo en vivo</a> ·
    <a href="./README.md">Read in English</a> ·
    <a href="./docs/README.md">Documentación técnica</a> ·
    <a href="./docs/optimization-results.md">Benchmarks</a> ·
    <a href="./CONTRIBUTING.md">Contribuir</a>
  </p>

</div>

---

## Descripción general

**Cloudinary Image Lab** es una plataforma interactiva de ingeniería frontend construida con **Angular 22**, **TypeScript 6**, **Signals**, **Tailwind CSS 4** y **Cloudinary**. En lugar de mostrar estimaciones sintéticas, descarga payloads reales en el navegador, negocia formatos mediante cabeceras `Accept` verificadas por capacidad real de decodificación (`createImageBitmap`), mide bytes exactos con `Blob.size` y permite comparar visual y cuantitativamente la imagen original frente a la optimizada.

### Funcionalidades principales
- **Comparador visual Before & After:** Modos deslizador y lado a lado con zoom (hasta 400%), paneo, navegación por teclado y paridad visual mediante `ObjectURL` (`blob:`).
- **Métricas reales en el navegador:** Tamaño exacto en unidades binarias IEC (`B`, `KiB`, `MiB`), verificación del formato MIME real (`Content-Type`), dimensiones intrínsecas, ahorro en bytes, detección de archivos más pesados y clasificación granular de errores HTTP (`404`, `403`, `429`, `5xx`, red).
- **Panel de transformaciones:** Controles en vivo para `f_auto`, `f_webp`, `f_avif`, `f_jpg`, `f_png`, perfiles `q_auto` (`best`, `good`, `eco`, `low`), calidad manual (`q_10`–`q_100`) y redimensionamiento sin upscaling (`c_limit,w_*`).
- **Imágenes responsivas y Code Playground:** Descriptores `srcset` acotados al ancho intrínseco verificado, vista responsiva y código copiable con resaltado Shiki (`URL`, `HTML`, `Angular`, `TypeScript`).
- **Interfaz bilingüe (EN / ES):** Internacionalización nativa con Signals, persistencia en `localStorage` y sincronización de `<title>`, `<meta description>` y `<link rel="canonical">` por ruta.

---

## Resultados experimentales verificados (V1.3 y V1.3.1)

A partir de **370 observaciones en vivo** (**344 válidas**, **26 fallidas**) en **Google Chrome 159** y **Microsoft Edge 158** sobre 7 activos públicos verificados del cloud `demo` de Cloudinary (preservados en `benchmarks/results/` con manifiesto SHA-256 de 26 archivos):

- **`f_auto,q_auto` (conjunto común válido de 6 activos estándar):** **61.70%** de reducción media individual | **60.24%** de reducción ponderada sobre bytes (entregó `image/avif`).
- **`f_avif,q_auto`:** **61.47%** media | **60.17%** ponderada.
- **`f_webp,q_auto`:** **42.74%** media | **35.82%** ponderada.
- **Caso de estudio de 42.18 MP (`vieste_italy`, `7952×5304`):** Forzar `f_avif,q_auto` sin redimensionar devolvió **HTTP 400** (`x-cld-error: Cannot encode AVIF with size > 30000000 pixels (requested: 42177408).`), mientras que `f_auto,q_auto` realizó fallback seguro a `image/webp` (`3.22 MiB`). Al aplicar `c_limit,w_1920/1280/800`, AVIF se entregó correctamente en `235.2 KiB`, `122.4 KiB` y `55.3 KiB`.

---

## Ingeniería de rendimiento y calidad (V1.4–V1.4.2)

- **Suite de regresión automatizada:** **99 pruebas unitarias (Vitest)** + **22 ejecuciones deterministas de Playwright (Chrome y Edge, incluyendo CDP y `axe-core`)** = **121 pruebas aprobadas**, **0 advertencias de compilación** (`441.74 kB` raw / `91.59 kB` transferencia estimada; presupuesto CSS de `8.00 kB` intacto) y **0 vulnerabilidades conocidas** en dependencias de producción.
- **Auditorías Lighthouse de laboratorio (42 ejecuciones: 18 baseline, 18 optimized, 6 piloto stabilized):** Se eliminó el desplazamiento del footer al hidratar rutas perezosas (`CLS` reducido de `0.86–0.94` a **`0.0000–0.0113`**) y se alcanzó **`Accessibility = 100`**, **`Best Practices = 100`** y **`SEO = 100`** en `/`, `/lab` y `/docs`.

---

## Instalación y ejecución local

### Requisitos previos
- **Node.js:** `^22.22.3`, `^24.15.0` o `^26.0.0`
- **pnpm:** `>= 10.0.0` (`packageManager: pnpm@12.23.0`)

```bash
pnpm install --frozen-lockfile
pnpm start
```

### Comandos de verificación y calidad
```bash
pnpm run lint             # ESLint y accesibilidad de plantillas Angular
pnpm run typecheck        # Verificación estricta de TypeScript
pnpm test                 # 99 pruebas unitarias con Vitest
pnpm run build:prod       # Compilación de producción con presupuestos estrictos
pnpm exec playwright test # 22 pruebas deterministas en Chrome y Edge
pnpm audit --prod --audit-level=moderate
```

---

## Documentación técnica y limitaciones

Consulta el índice completo en **[docs/README.md](./docs/README.md)** (en inglés).

### Limitaciones conocidas
- `Blob.size` mide bytes del payload decodificado, no la transferencia HTTP/2–3 comprimida.
- Las cabeceras de seguridad configuradas en `vercel.json` están verificadas localmente en Chrome y Edge y pendientes de despliegue en producción.
- El LCP móvil en `/lab` y `/docs` bajo 4G simulado refleja hidratación SPA sin SSR/prerendering, y el TBT de `/` en escritorio headless `--disable-gpu` refleja rasterización WebGL por software.

## Autor y mantenedor

**Orlando Ezequiel Salazar Cruz** — [GitHub (@Ezequie1Sc)](https://github.com/Ezequie1Sc)
Desarrollado como contribución al programa **Cloudinary Creators**. Distribuido bajo **[Licencia MIT](./LICENSE)**.
