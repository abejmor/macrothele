# Macrothele API

API RESTful desarrollada en NestJS 11 (TypeScript) para orquestar escaneos Nmap con `vulners.nse`, auditoría de cabeceras HTTP OWASP ASVS v4.0, inspección de certificados TLS en puerto `443`, cálculo determinista de riesgo (`0–100`, `A–F`), generación de mitigaciones y almacenamiento cifrado en PostgreSQL.

---

## Stack técnico

- **Framework:** NestJS 11 (TypeScript)
- **Persistencia:** PostgreSQL 15 + TypeORM
- **Autenticación:** Passport JWT (`HS256`, `24 h`) + `bcryptjs` (coste `10`)
- **Cifrado en reposo:** `AES-256-GCM` nativo (`crypto`) en formato `iv:authTag:encryptedData`
- **Escaneo y TLS:** binario `nmap` vía `child_process.execFile` + `tls.connect` y `axios` (`maxRedirects: 0`)
- **Seguridad API:** `helmet`, `express-rate-limit` (`1.000 req / 15 min`), `ValidationPipe`, filtro anti-SSRF, semáforo (`MAX_CONCURRENT = 2`) y consentimiento obligatorio (`consent: true`)

---

## Arquitectura modular

```text
src/modules/
├── auth/        # Registro, login, perfil y guardia JWT global
├── config/      # SecretsService y validación de claves al arranque
├── database/    # Configuración TypeORM sobre PostgreSQL
├── encryption/  # Cifrado autenticado AES-256-GCM
├── report/      # Persistencia, anti-IDOR, saneamiento (>180s) y compartición
├── scanner/     # Orquestador NmapService + HeadersService + anti-SSRF
├── scoring/     # Algoritmo determinista A-F y catálogo de mitigaciones
└── user/        # Gestión de usuarios y contraseñas
```

---

## Algoritmo de puntuación

1. **Severidad CVE (CVSS v3.1 / `CVSS_TIERS`):** toma la vulnerabilidad más grave detectada una sola vez (`>= 9.0`: `-50`, `>= 7.0`: `-30`, `>= 4.0`: `-15`, `>= 0.1`: `-5`).
2. **Puertos inseguros (CIS):** `-10` por cada puerto abierto entre `21` (FTP), `23` (Telnet) y `3306` (MySQL).
3. **Cabeceras OWASP ASVS v4.0:** `-10` por cada cabecera ausente (`Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options`, `Content-Security-Policy`) cuando el host responde en HTTP/HTTPS.
4. **TLS:** `-10` por certificado X.509 caducado o inválido, o por servidor web activo solo en HTTP sin TLS.
5. **Escala final:** `A` (`>= 90`), `B` (`>= 80`), `C` (`>= 70`), `D` (`>= 50`), `F` (`< 50`) o `UNKNOWN` (`scoreValue: null` si el objetivo es inalcanzable). Si la web no responde o `vulners.com` / CPE quedan `UNVERIFIED`, el informe pasa a `PARTIAL`.

---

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
| `GET` | `/api/reports` | Historial paginado del usuario | JWT |
| `GET` | `/api/reports/:id` | Detalle descifrado (control IDOR) | JWT |
| `PATCH` | `/api/reports/:id/share` | Activa/revoca enlace público | JWT |
| `DELETE` | `/api/reports/:id` | Elimina informe del propietario | JWT |
| `GET` | `/api/reports/public/:id` | Consulta pública anonimizada | Pública |

Documentación Swagger en `/api/docs` cuando `NODE_ENV=development`.

---

## Comandos

```bash
npm run lint
npm run build
npm run test:cov
```
