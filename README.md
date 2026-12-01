# Macrothele

Aplicación web para automatizar auditorías básicas de seguridad sobre servidores IPv4: escaneo de puertos y versiones de servicios con **Nmap** (`vulners.nse`), revisión de cabeceras HTTP **OWASP ASVS v4.0**, inspección de certificados **TLS**, cálculo determinista de riesgo (`0–100`, `A–F`), plan de mitigación y almacenamiento cifrado con **AES-256-GCM**.

Proyecto desarrollado como Trabajo de Fin de Máster (TFM) en Ciberseguridad y Privacidad (UOC).

---

## Estructura del repositorio

```text
macrothele-1/
├── docker/
│   ├── nginx/nginx.conf        # Proxy inverso Nginx (SPA + /api/ con timeouts de 135 s)
│   └── target-aux-web/         # Servidor Nginx de laboratorio (sin cabeceras, TLS caducado, 302)
├── macrothele-api/             # Backend NestJS 11 + TypeORM + PostgreSQL + Nmap
├── macrothele-web/             # Frontend Vue 3 + Vite + Vuetify 3 + Vitest (ES/EN)
├── .env.example                # Plantilla de variables para Docker Compose
└── docker-compose.yml          # Orquestación de la aplicación y laboratorio (172.20.0.0/16)
```

### Topología Docker (`172.20.0.0/16`)

| Contenedor | Imagen / Build | IPv4 | Puertos | Función |
| :--- | :--- | :---: | :---: | :--- |
| `macrothele-web` | `macrothele-web/Dockerfile` + Nginx | `172.20.0.5` | `80` (`8080` host) | Frontend PWA y proxy `/api/` |
| `macrothele-api` | `macrothele-api/Dockerfile` (Node 22 + Nmap) | `172.20.0.10` | `3000` | API REST, escaneo y cifrado AEAD |
| `macrothele-db` | `postgres:15-alpine` | `172.20.0.11` | `5432` (`5433` host) | Base de datos PostgreSQL |
| `target-vulnerable` | `tleemcjr/metasploitable2` | `172.20.0.20` | `21, 22, 23, 80, 3306` | Objetivo vulnerable de laboratorio |
| `target-aux-web` | `docker/target-aux-web/Dockerfile` | `172.20.0.30` | `80, 443` | Objetivo web auxiliar (TLS caducado y `302`) |

---

## Funcionalidades principales

- **Escaneo de red y CVE:** ejecución de `nmap -sT -sV -F --script vulners --script-args mincvss=0.1 -oX -` mediante `execFile` (timeout de `120 s` → `HTTP 504`), pre-chequeo de conectividad hacia `vulners.com` (`5 s`) y marca `VERIFIED`/`UNVERIFIED` por puerto.
- **Análisis HTTP y TLS:** comprobación de `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options` y `X-Content-Type-Options` con `maxRedirects: 0` (sin seguir redirecciones `301/302`), más inspección del certificado X.509 en el puerto `443` (`5 s`).
- **Scoring y mitigaciones:** puntuación de `0` a `100` (`A–F` o `UNKNOWN` si el host no responde), desglose de deducciones (`CVE`, `PORT`, `HEADER`, `TLS`), detección de resultados parciales (`PARTIAL`) y guía de remediación por hallazgo.
- **Seguridad y acceso:** validación Anti-SSRF con soporte de `SCAN_TARGET_WHITELIST`, consentimiento obligatorio (`consent: true`), semáforo de concurrencia (`MAX_CONCURRENT = 2`, `HTTP 503`), rate limit por usuario e IP, JWT `HS256` (`24h`), cifrado en reposo **AES-256-GCM**, saneamiento de informes huérfanos en `RUNNING` (`> 180 s`), control anti-IDOR y compartición pública idempotente (`PATCH /api/reports/:id/share`).
- **Historial y comparador:** filtrado, exportación CSV/JSON/PDF y comparativa entre dos informes con aviso para resultados `UNKNOWN` o `PARTIAL`.

---

## Prerrequisitos

- **Docker y Docker Compose** para el despliegue completo y el entorno de pruebas en la subred `172.20.0.0/16`.
- Para ejecución local fuera de contenedores: **Node.js 22+**, **npm** y **Nmap 7.9x+** con el script `vulners.nse`.

---

## Puesta en marcha

### Con Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

- Web (PWA + proxy `/api/`): `http://localhost:8080`
- API REST (Swagger habilitado cuando `NODE_ENV=development`): `http://localhost:3000/api`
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

---

## Pruebas automatizadas

La batería automatizada suma **199 pruebas en verde** (**164** en `macrothele-api` con Jest y **35** en `macrothele-web` con Vitest).

```bash
# Backend (Jest + cobertura)
cd macrothele-api
npm run test:cov

# Frontend (Vitest)
cd macrothele-web
npm test
```

---

## Uso ético

Software desarrollado con fines académicos para auditorías sobre infraestructuras autorizadas o de laboratorio, conforme al **Artículo 197 bis del Código Penal español**.
