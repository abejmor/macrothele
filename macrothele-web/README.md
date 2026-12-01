# Macrothele Web

Aplicación web PWA desarrollada en Vue 3, TypeScript, Vite y Vuetify 3 para lanzar auditorías de seguridad sobre servidores IPv4, consultar el desglose de puntuación, exportar informes a PDF/CSV/JSON, comparar análisis y compartir resultados mediante enlaces públicos anonimizados.

---

## Stack técnico

- **Framework:** Vue 3 (`<script setup lang="ts">`)
- **UI y tema:** Vuetify 3, iconos MDI y soporte claro/oscuro (`macrotheleDark` / `macrotheleLight`)
- **Estado y rutas:** Pinia (`useAuthStore`) y Vue Router 4 con guarda de sesión JWT
- **Internacionalización:** `vue-i18n` 9 (`locales/es.json` y `locales/en.json`)
- **PWA y build:** Vite 5 + `vite-plugin-pwa` (Workbox)
- **Pruebas:** Vitest 3 + `@vue/test-utils`

---

## Estructura modular

```text
src/
├── apis/        # Cliente Axios, timeout de 130 s e interceptor HTTP 401
├── components/  # Landing, barra superior, selector de idioma y menú lateral
├── composables/ # useAlert, useSidebar y useTheme
├── modules/     # auth, dashboard, history, report y profile
├── plugins/     # i18n y vuetify
├── router/      # Rutas públicas, privadas y guards JWT
├── shared/      # Almacenamiento de sesión y store auth
└── validators/  # Reglas de formulario para IPv4, email y contraseña
```

---

## Comandos

```bash
npm install
npm run dev
npm run lint
npm run build
npm test
```
