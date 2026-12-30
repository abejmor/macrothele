# Manual de instalación y despliegue de Macrothele

Esta guía recoge los pasos para descargar, configurar, desplegar y comprobar Macrothele con Docker. Incluye también los comandos para lanzar las pruebas automatizadas en local.

## 1. Requisitos previos

Para desplegar la aplicación hacen falta las herramientas siguientes y tener tres puertos locales libres:

- Docker Engine (versión 24 o superior) y Docker Compose v2 (`docker compose`). En Windows o macOS sirve Docker Desktop con motor Linux (WSL 2).
- Git para clonar el repositorio.
- Node.js 22 LTS y npm, solo necesarios para desarrollo local o para ejecutar las pruebas (`Jest` y `Vitest`) fuera de contenedores.
- Puertos libres en el equipo anfitrión: `8080` (interfaz web y proxy Nginx), `3000` (API en `127.0.0.1`) y `5433` (PostgreSQL en `127.0.0.1` para depuración).

## 2. Clonado y estructura del repositorio

El código fuente se descarga desde GitHub con los comandos siguientes:

```bash
git clone https://github.com/abejmor/macrothele.git
cd macrothele
```

El directorio raíz contiene los bloques principales del sistema:

- `docker/nginx/nginx.conf`: proxy inverso Nginx que sirve la SPA compilada y redirige `/api/` a `macrothele-api:3000` con tiempos de espera de `135s`.
- `docker/target-aux-web/`: contenedor auxiliar de laboratorio (`nginx:alpine`) sin cabeceras OWASP, con certificado TLS caducado y redirección HTTP `302`.
- `docs/`: manual de instalación (`MANUAL_INSTALACION.md`) y manual de usuario (`MANUAL_USUARIO.md`).
- `macrothele-api/`: backend en NestJS 11, TypeORM, PostgreSQL y Nmap (`vulners.nse`).
- `macrothele-web/`: frontend PWA en Vue 3, TypeScript, Vite y Vuetify 3.
- `.env.example`: plantilla de variables para Docker Compose.
- `docker-compose.yml`: definición de los cinco contenedores y la red privada `172.20.0.0/16`.

## 3. Configuración de variables de entorno

Docker Compose lee la configuración desde un archivo `.env` en la raíz del proyecto, excluido en `.gitignore` para no subir secretos al repositorio. Se crea a partir de la plantilla:

```bash
# Linux / macOS
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

> **Advertencia de seguridad:** `.env.example` incluye claves hexadecimales de ejemplo y la contraseña `dev_password_123` solo para pruebas locales. Antes de cualquier despliegue real o compartido deben sustituirse `DB_PASSWORD`, `JWT_SECRET` y `ENCRYPTION_KEY`. Para generar claves nuevas de 32 bytes (64 caracteres hexadecimales) se ejecuta:
>
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

A continuación se recogen las variables del archivo `.env` raíz:

| Variable | Valor en plantilla | Función |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Modo de ejecución de NestJS. Con `production`, Swagger queda desactivado y el filtro anti-SSRF bloquea los rangos RFC 1918 salvo lista blanca. |
| `WEB_PORT` | `8080` | Puerto publicado en el equipo anfitrión para `macrothele-web`. |
| `DB_NAME` | `macrothele_db` | Nombre de la base de datos en PostgreSQL 15. |
| `DB_USERNAME` | `postgres` | Usuario de acceso a PostgreSQL. |
| `DB_PASSWORD` | `dev_password_123` | Contraseña de PostgreSQL (obligatoria en `docker-compose.yml`). |
| `DB_SYNCHRONIZE` | `true` | Creación automática de tablas por TypeORM. En laboratorio se deja en `true` para inicializar el esquema al arrancar. |
| `DB_SSL` | `false` | Activa SSL/TLS en la conexión a PostgreSQL si se usa un servidor externo. |
| `JWT_SECRET` | *(ejemplo de 64 hex)* | Secreto `HS256` para firmar tokens JWT. `SecretsService.onModuleInit()` aborta el arranque si falta. |
| `JWT_EXPIRES_IN` | `24h` | Vigencia del token JWT. El campo `expiresIn: 86400` de la respuesta de autenticación refleja este valor por defecto de 24 horas. |
| `ENCRYPTION_KEY` | *(ejemplo de 64 hex)* | Clave AES-256-GCM para cifrar informes en reposo. Debe medir exactamente 32 bytes UTF-8 o 64 caracteres hexadecimales (`SecretsService.onModuleInit()`). |
| `CORS_ORIGIN` | `http://localhost:8080,http://localhost:5173,http://localhost:3000` | Orígenes permitidos en CORS, separados por comas. |
| `SCAN_TARGET_WHITELIST` | `172.20.0.20,172.20.0.30` | Direcciones IPv4 privadas permitidas para las pruebas de laboratorio. |

Para ejecutar backend o frontend fuera de Docker existen también `macrothele-api/.env.example` (añade `PORT=3000`, `DB_HOST=localhost` y `DB_PORT=5433`) y `macrothele-web/.env.example` (`VITE_APP_API_URL=http://localhost:3000/api`).

## 4. Despliegue con Docker Compose

Desde la raíz del repositorio se construyen las imágenes y se levantan los cinco servicios en segundo plano:

```bash
docker compose up -d --build
```

En arranques siguientes sin cambios basta con `docker compose up -d`. Para detener los contenedores conservando datos e imágenes se usa `docker compose stop`. El comando `docker compose down` elimina contenedores y red manteniendo el volumen `postgres_data`.

### Laboratorio frente a producción

En el laboratorio, `docker-compose.yml` levanta cinco contenedores sobre `172.20.0.0/16`: `macrothele-web` (`172.20.0.5`), `macrothele-api` (`172.20.0.10`), `macrothele-db` (`172.20.0.11`), `target-vulnerable` (`172.20.0.20`) y `target-aux-web` (`172.20.0.30`). En un despliegue productivo deben aplicarse cinco ajustes:

1. Arrancar solo los tres contenedores de la aplicación (`docker compose up -d macrothele-db macrothele-api macrothele-web`), sin `target-vulnerable` ni `target-aux-web`.
2. Mantener `NODE_ENV=production` para desactivar Swagger en `/api/docs`.
3. Dejar `SCAN_TARGET_WHITELIST` vacía. El filtro anti-SSRF bloquea siempre `0.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16` y rangos desde `224.0.0.0`. Los rangos privados RFC 1918 (`10/8`, `172.16/12`, `192.168/16`) quedan bloqueados cuando `NODE_ENV=production` o cuando la lista blanca contiene direcciones. Solo se permiten fuera de producción con la lista blanca vacía para facilitar pruebas locales.
4. Colocar un proxy inverso con TLS en el puerto `443` y certificado X.509 válido delante de `macrothele-web`, ajustando `CORS_ORIGIN` al dominio definitivo.
5. Rotar `DB_PASSWORD`, `JWT_SECRET` y `ENCRYPTION_KEY`, no exponer puertos internos de depuración y valorar `DB_SYNCHRONIZE=false` tras crear el esquema inicial.

## 5. Comprobación del arranque

Tras ejecutar `docker compose up -d`, se valida el despliegue con tres comprobaciones:

1. Estado de los contenedores:
   ```bash
   docker compose ps
   ```
   Los cinco servicios deben aparecer como `Up` y `macrothele-db` como `healthy`.

2. Salud de la API a través de Nginx:
   ```bash
   curl http://localhost:8080/api/health
   ```
   Debe responder `HTTP 200 OK` con el cuerpo `{"status":"ok"}`.

3. Accesos web y documentación:
   - Interfaz PWA: `http://localhost:8080`
   - Swagger (activo cuando `NODE_ENV` es distinto de `production`, por ejemplo `development`): `http://localhost:3000/api/docs`

## 6. Pruebas automatizadas

El proyecto incluye 199 pruebas en verde en 23 suites (164 en Jest y 35 en Vitest). Se ejecutan sin necesidad de levantar Docker ni PostgreSQL porque emplean repositorios y servicios simulados.

### Backend (`macrothele-api`)

```bash
cd macrothele-api
npm install
npm run test:cov
npm run lint
npm run build
```

El resultado esperado son 15 suites y 164 pruebas en verde (12 unitarias con 124 pruebas y 3 E2E con 40 pruebas), con 0 errores de ESLint y 0 errores de compilación.

### Frontend (`macrothele-web`)

```bash
cd macrothele-web
npm install
npm test
npm run lint
npm run build
```

El resultado esperado son 8 archivos y 35 pruebas en verde en Vitest, con 0 errores de ESLint, tipos ni empaquetado PWA. Nota: la suite de Vitest valida los literales de la interfaz en castellano (`es`).

## 7. Incidencias frecuentes

Errores habituales durante la puesta en marcha y cómo resolverlos:

| Síntoma o mensaje | Causa probable | Solución |
| :--- | :--- | :--- |
| `JWT_SECRET no está definido` o `ENCRYPTION_KEY debe tener exactamente 32 bytes` al iniciar `macrothele-api` | Validación *fail-fast* de `SecretsService.onModuleInit()` por variables vacías o clave distinta de 32 bytes UTF-8 / 64 hex. | Revisar `.env`, generar claves de 64 hex con `crypto.randomBytes(32)` y reiniciar `macrothele-api`. |
| `required variable DB_PASSWORD is missing a value` en `docker compose up` | Falta `.env` en la raíz o `DB_PASSWORD` está vacía. | Copiar `.env.example` a `.env` y comprobar `DB_PASSWORD`, `JWT_SECRET` y `ENCRYPTION_KEY`. |
| `Bind for 0.0.0.0:8080 failed: port is already allocated` (o en `3000` / `5433`) | Otro proceso local ocupa alguno de los puertos publicados. | Cambiar `WEB_PORT` en `.env` (por ejemplo `8081`) o liberar los puertos `3000` y `5433`. |
| Escaneo sobre `172.20.0.20` devuelve `HTTP 403 Forbidden` | La IP no figura en `SCAN_TARGET_WHITELIST` con `NODE_ENV=production`. | Añadir `SCAN_TARGET_WHITELIST=172.20.0.20,172.20.0.30` en `.env` y recrear el contenedor con `docker compose up -d`. |
| El informe termina en estado `PARTIAL` con CVE `UNVERIFIED` | El contenedor `macrothele-api` no alcanza `https://vulners.com` dentro del prechequeo de 5 segundos. | Comprobar la salida HTTPS de Docker hacia `vulners.com` y repetir el análisis. |
