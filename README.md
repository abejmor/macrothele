# Macrothele

Aplicación web para automatizar auditorías básicas de seguridad sobre servidores IPv4. Combina escaneo de puertos y versiones con Nmap (`vulners.nse`), revisión de cabeceras HTTP según OWASP ASVS v4.0, comprobación de certificados TLS, puntuación determinista de riesgo (`0-100`, `A-F`), plan de mitigación y almacenamiento cifrado con AES-256-GCM.

Desarrollado como Trabajo de Fin de Máster (TFM) en Ciberseguridad y Privacidad (UOC).

## Estructura del repositorio

```text
macrothele/
├── docker/
│   ├── nginx/nginx.conf        # Proxy inverso Nginx (SPA + /api/ con timeouts de 135 s)
│   └── target-aux-web/         # Nginx auxiliar de laboratorio (sin cabeceras, TLS caducado, 302)
├── docs/                       # Manual de instalación y manual de usuario
├── macrothele-api/             # Backend NestJS 11 + TypeORM + PostgreSQL + Nmap
├── macrothele-web/             # Frontend Vue 3 + Vite + Vuetify 3 + Vitest (ES/EN)
├── .env.example                # Plantilla de variables para Docker Compose
└── docker-compose.yml          # Orquestación de la app y del laboratorio (172.20.0.0/16)
```

### Topología Docker (`172.20.0.0/16`)

| Contenedor | Imagen / Build | IPv4 | Puertos | Función |
| :--- | :--- | :---: | :---: | :--- |
| `macrothele-web` | `macrothele-web/Dockerfile` (`nginx:1.27-alpine`) | `172.20.0.5` | `80` (`8080` host) | Frontend PWA y proxy `/api/` |
| `macrothele-api` | `macrothele-api/Dockerfile` (`node:22-bookworm-slim` + Nmap) | `172.20.0.10` | `3000` (`127.0.0.1:3000` host) | API REST, escaneo y cifrado AEAD |
| `macrothele-db` | `postgres:15-alpine` | `172.20.0.11` | `5432` (`127.0.0.1:5433` host) | Base de datos PostgreSQL |
| `target-vulnerable` | `tleemcjr/metasploitable2` | `172.20.0.20` | `21, 22, 23, 80, 3306` | Objetivo vulnerable de laboratorio |
| `target-aux-web` | `docker/target-aux-web/Dockerfile` (`nginx:alpine`) | `172.20.0.30` | `80, 443` | Objetivo web auxiliar (TLS caducado y `302`) |

## Funcionalidades principales

- Escaneo de red y CVEs con `nmap -sT -sV -F --script vulners --script-args mincvss=0.1 -oX -` vía `execFile` (timeout de `120 s` con `HTTP 504`). Incluye prechequeo de `vulners.com` (`5 s`) y marca `VERIFIED` o `UNVERIFIED` por puerto.
- Auditoría HTTP y TLS: revisa `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options` y `X-Content-Type-Options` con `maxRedirects: 0`, junto con el certificado X.509 del puerto `443` (`5 s`).
- Puntuación y mitigaciones: escala `0-100` (`A-F`, o `UNKNOWN` si el host no responde), desglose por categorías (`CVE`, `PORT`, `HEADER`, `TLS`), estado `PARTIAL` ante comprobaciones incompletas y pasos de remediación por hallazgo.
- Seguridad: filtro anti-SSRF con `SCAN_TARGET_WHITELIST`, consentimiento obligatorio (`consent: true`), semáforo (`MAX_CONCURRENT = 2`, `HTTP 503`), rate limit por usuario e IP, JWT `HS256` (`24h`), cifrado en reposo AES-256-GCM, limpieza de informes huérfanos en `RUNNING` (`> 180 s`), control anti-IDOR y compartición pública (`PATCH /api/reports/:id/share`).
- Historial y comparador: filtros por IP y nota, exportación a CSV, JSON y PDF (`@media print`), y comparativa entre dos informes con aviso para `UNKNOWN` o `PARTIAL`.

## Prerrequisitos

- Docker Engine y Docker Compose v2 para el despliegue completo y el laboratorio en `172.20.0.0/16`.
- Para ejecución local fuera de contenedores: Node.js 22+, npm y Nmap 7.9x+ con `vulners.nse`.

## Puesta en marcha

### Con Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

- Web (PWA y proxy `/api/`): `http://localhost:8080`
- Swagger (activo cuando `NODE_ENV` no es `production`, por ejemplo `development`): `http://localhost:3000/api/docs`
- PostgreSQL local (depuración desde el host): `127.0.0.1:5433`

### Desarrollo local

```bash
# Base de datos y objetivos de laboratorio
docker compose up -d macrothele-db target-vulnerable target-aux-web

# Backend
cd macrothele-api
cp .env.example .env
npm install
npm run start:dev

# Frontend (en otra terminal)
cd macrothele-web
cp .env.example .env.development
npm install
npm run dev
```

## Pruebas automatizadas

La batería suma 199 pruebas en verde en 23 suites (164 en `macrothele-api` con Jest y 35 en `macrothele-web` con Vitest).

```bash
# Backend (Jest + cobertura)
cd macrothele-api
npm run test:cov

# Frontend (Vitest)
cd macrothele-web
npm test
```

## Documentación

- [Manual de instalación y despliegue](docs/MANUAL_INSTALACION.md)
- [Manual de usuario](docs/MANUAL_USUARIO.md)

## Uso ético

Software desarrollado con fines académicos para auditorías en entornos autorizados o de laboratorio, teniendo en cuenta los artículos 197 bis, 197 ter y 264 del Código Penal español.
