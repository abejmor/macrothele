# Macrothele Web

Aplicación web PWA hecha con Vue 3, TypeScript, Vite y Vuetify 3. Permite lanzar auditorías sobre servidores IPv4, revisar el desglose de puntuación y mitigaciones, exportar informes a PDF, CSV y JSON, comparar análisis y compartir enlaces públicos de solo lectura.

## Stack técnico

- Framework: Vue 3 (`<script setup lang="ts">`)
- Interfaz y tema: Vuetify 3, iconos MDI y temas `macrotheleDark` y `macrotheleLight`
- Estado y rutas: Pinia (`useAuthStore`) y Vue Router 4 con guarda JWT
- Idiomas: `vue-i18n` 9 (`locales/es.json` y `locales/en.json`)
- PWA y empaquetado: Vite 5 y `vite-plugin-pwa` (Workbox)
- Pruebas: Vitest 3 y `@vue/test-utils`

## Estructura principal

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

## Comandos

```bash
npm install
npm run dev
npm run lint
npm run build
npm test
```
