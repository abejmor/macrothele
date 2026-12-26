# Macrothele API

API REST en NestJS 11 (TypeScript) que orquesta escaneos Nmap con `vulners.nse`, comprueba cabeceras HTTP (OWASP ASVS v4.0) y certificados TLS en el puerto `443`, calcula la nota de riesgo (`0-100`, `A-F`), genera mitigaciones y guarda los informes cifrados en PostgreSQL.

## Stack técnico

- Framework: NestJS 11 (TypeScript)
- Persistencia: PostgreSQL 15 y TypeORM
- Autenticación: Passport JWT (`HS256`, `24 h`) y `bcryptjs` (coste `10`)
- Cifrado en reposo: AES-256-GCM nativo (`crypto`) en formato `iv:authTag:encryptedData`
- Escaneo y TLS: binario `nmap` mediante `child_process.execFile`, `tls.connect` y `axios` (`maxRedirects: 0`)
- Seguridad: `helmet`, `express-rate-limit` (`1.000 req / 15 min`), `ValidationPipe`, filtro anti-SSRF, semáforo (`MAX_CONCURRENT = 2`) y consentimiento obligatorio (`consent: true`)

## Arquitectura modular

```text
src/modules/
├── auth/        # Registro, login, perfil y guardia JWT global (APP_GUARD)
├── config/      # SecretsService y validación fail-fast al arranque
├── database/    # Configuración TypeORM sobre PostgreSQL
├── encryption/  # Cifrado autenticado AES-256-GCM
├── report/      # Persistencia, anti-IDOR, limpieza de huérfanos (>180s) y compartición
├── scanner/     # Orquestador NmapService + HeadersService + anti-SSRF
├── scoring/     # Algoritmo determinista A-F y catálogo de mitigaciones
└── user/        # Gestión de usuarios y contraseñas
```

## Algoritmo de puntuación

1. Severidad CVE (`CVSS_TIERS`): aplica los umbrales de CVSS v3.1 sobre el valor numérico más alto devuelto por `vulners.nse` una sola vez (`>= 9.0`: `-50`, `>= 7.0`: `-30`, `>= 4.0`: `-15`, `>= 0.1`: `-5`).
2. Puertos inseguros (CIS): `-10` por cada puerto abierto entre `21` (FTP), `23` (Telnet) y `3306` (MySQL).
3. Cabeceras OWASP ASVS v4.0: `-10` por cada cabecera ausente (`Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Content-Security-Policy`) cuando el host responde por HTTP o HTTPS.
4. TLS: `-10` si el certificado X.509 está caducado o es inválido, o si el servidor web responde solo por HTTP sin TLS.
5. Escala final: `A` (`>= 90`), `B` (`>= 80`), `C` (`>= 70`), `D` (`>= 50`), `F` (`< 50`) o `UNKNOWN` (`scoreValue: null` si el destino no responde). Si la web no responde o algún servicio queda `UNVERIFIED`, el informe pasa a estado `PARTIAL`.

## Endpoints principales

| Método | Endpoint | Descripción | Acceso |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Estado de la API | Pública |
| `POST` | `/api/auth/register` | Alta de usuario y emisión de JWT | Pública |
| `POST` | `/api/auth/login` | Autenticación y emisión de JWT | Pública |
| `GET` | `/api/auth/profile` | Perfil del usuario autenticado | JWT |
| `PUT` | `/api/auth/profile` | Actualización de perfil y tema | JWT |
| `PUT` | `/api/auth/profile/password` | Cambio de contraseña | JWT |
| `POST` | `/api/scanner/scan` | Lanza auditoría IPv4 (`consent: true`) | JWT |
| `GET` | `/api/reports` | Historial paginado del usuario (`page`, `limit`) | JWT |
| `GET` | `/api/reports/:id` | Detalle descifrado (control IDOR) | JWT |
| `PATCH` | `/api/reports/:id/share` | Activa o revoca el enlace público | JWT |
| `DELETE` | `/api/reports/:id` | Elimina un informe del propietario | JWT |
| `GET` | `/api/reports/public/:id` | Consulta pública anonimizada | Pública |

Swagger se monta en `/api/docs` cuando `NODE_ENV` es distinto de `production` (por ejemplo `development`).

## Comandos

```bash
npm run lint
npm run build
npm run test:cov
```
