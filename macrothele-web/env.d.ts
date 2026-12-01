/// <reference types="vite/client" />
/// <reference types="vitest" />
/// <reference path="./src/auto-imports.d.ts" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}
