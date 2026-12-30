# Manual de usuario de Macrothele

Esta guía explica el uso completo de la interfaz web de Macrothele, desde el acceso inicial hasta la interpretación de informes, la comparativa entre análisis, la compartición pública y la exportación de resultados.

## 1. Registro e inicio de sesión

Al abrir la aplicación en el navegador (`http://localhost:8080` en despliegue local), el acceso al área privada se realiza desde la vista de inicio de sesión (`/login`) o creando una cuenta nueva desde `/register`. En la esquina superior derecha permanece siempre visible el selector de idioma para alternar entre castellano (`ES`) e inglés (`EN`).

![Pantalla de inicio de sesión de Macrothele](images/01_login_register.png)

Para autenticarse basta con introducir correo electrónico y contraseña y pulsar **ACCEDER**. Al registrarse, el servidor exige un nombre de entre 2 y 100 caracteres, un correo válido y una contraseña de al menos 8 caracteres. Si el token JWT caduca tras 24 horas, el interceptor de sesión redirige automáticamente a `/login?expired=1` para volver a iniciar sesión.

## 2. Lanzamiento de un análisis de seguridad

Tras autenticarse, la aplicación abre la vista **Dashboard** (`/dashboard`) con el formulario **Nuevo Análisis**. En la barra lateral izquierda figuran los accesos a **Dashboard**, **Mis Escaneos** y **Mi Perfil**.

![Formulario de nuevo análisis con dirección IPv4 y consentimiento informado](images/02_dashboard_scan.png)

Para iniciar una auditoría se siguen tres pasos:

1. Escribir la dirección IPv4 del servidor objetivo en el campo **Dirección IPv4 del Target** (por ejemplo, `172.20.0.20` en el laboratorio). El formulario valida el formato IPv4 antes de habilitar el envío.
2. Marcar la casilla de consentimiento informado, confirmando autorización explícita sobre el servidor. Mientras la casilla no esté marcada o la IP sea inválida, el botón **Iniciar Escaneo** permanece desactivado.
3. Pulsar **Iniciar Escaneo**. El escaneo suele tardar entre 6 y 13 segundos en el entorno de laboratorio y redirige al informe al finalizar.

Si la petición no cumple alguna política de seguridad o disponibilidad, la interfaz muestra una alerta contextual en pantalla:

| Código HTTP | Situación | Comportamiento en la interfaz |
| :--- | :--- | :--- |
| `400` | Dirección IPv4 inválida o consentimiento ausente | Aviso de validación de entrada antes de ejecutar Nmap. |
| `403` | Destino bloqueado por el filtro anti-SSRF | Aviso de dirección prohibida (red local, loopback, link-local, multicast o rango RFC 1918 fuera de lista blanca). |
| `503` | Límite de concurrencia alcanzado (`MAX_CONCURRENT = 2`) | Alerta ámbar indicando que hay demasiados análisis en curso y que debe reintentarse en unos segundos. |
| `504` | Tiempo máximo de ejecución superado (`120s`) | Alerta de error indicando que Nmap excedió el límite permitido. |

## 3. Interpretación del informe técnico

Al terminar el escaneo, la vista de detalle (`/report/:id`) presenta la cabecera con la dirección objetivo, la etiqueta de visibilidad (`PRIVADO` o `PÚBLICO`), el banner del servidor web y la latencia HTTP medida, junto con los botones de acción (**HACER PÚBLICO**, **RE-ANALIZAR**, **EXPORTAR PDF** y **ELIMINAR**).

![Informe completado sobre 172.20.0.20 con puntuación 0/100, nota F y plan de mitigación](images/03_report_completed_hd.png)

Debajo de la cabecera, el informe se organiza en cuatro bloques principales:

1. Tarjetas de resumen: puntuación de seguridad en escala `0-100` con calificación de la `A` a la `F`, recuento de vulnerabilidades críticas y total de advertencias.
2. Plan de Mitigación: lista priorizada de acciones correctoras agrupadas por categoría (CVE, puertos inseguros, cabeceras HTTP y TLS). Cada recomendación orientativa incluye un comando listo para copiar al portapapeles con el botón azul de la derecha.
3. Desglose Matemático del Score (Audit Log): panel desplegable que muestra cada deducción aplicada (`CVE`, `PORT`, `HEADER` y `TLS`) para verificar cómo se obtuvo la puntuación numérica final.
4. Hallazgos y Evidencias Técnicas: tabla de puertos abiertos detectados por Nmap con sus servicios, versiones y CVEs asociados, panel con el estado de las cuatro cabeceras OWASP (`Strict-Transport-Security`, `X-Frame-Options`, `X-Content-Type-Options` y `Content-Security-Policy`) y tarjeta del certificado SSL/TLS del puerto `443`.

### Diferencia entre estado de ejecución y calificación

Conviene distinguir los cuatro estados operativos del informe (`ScanStatus`) de la calificación de riesgo (`score`), que se gestionan por separado:

- `RUNNING`: el escaneo está en ejecución. Si un registro queda bloqueado más de 180 segundos por caída del servidor, el sistema lo marca automáticamente como `FAILED`.
- `COMPLETED`: todas las sondas se completaron con normalidad. Si el objetivo no respondió ni a Nmap ni a HTTP/HTTPS, el estado cierra en `COMPLETED` pero la calificación aparece como `UNKNOWN` (`Sin puntuación numérica` y etiqueta `OBJETIVO INALCANZABLE`).
- `PARTIAL`: el análisis obtuvo resultados incompletos porque la capa web HTTP/HTTPS no respondió dentro del límite de 5 segundos o porque algún servicio quedó sin verificar frente al catálogo CVE (`UNVERIFIED`).
- `FAILED`: ocurrió un error interno o el proceso superó el límite de 120 segundos.

![Informe en estado parcial con aviso ámbar de evaluación incompleta](images/04_report_partial_hd.png)

Cuando un informe cierra en estado `PARTIAL`, la interfaz muestra un banner ámbar en la parte superior y la etiqueta `Calificación parcial / incompleta` dentro de la tarjeta de puntuación para advertir de que ciertas deducciones no pudieron aplicarse.

## 4. Historial de escaneos y exportación a CSV y JSON

La sección **Mis Escaneos** (`/history`) reúne todos los informes del usuario autenticado ordenados del más reciente al más antiguo.

![Historial de escaneos con filtros, estados y exportación a CSV y JSON](images/05_history_csv_json.png)

Desde esta pantalla es posible:

- Buscar informes por dirección IPv4 desde la caja **Buscar por IP o servidor...**.
- Filtrar por calificación (`Todas las Notas` o `Nota A` a `Nota F`) mediante el desplegable **Filtrar por Nota**.
- Exportar el listado del historial pulsando **EXPORTAR CSV** o **EXPORTAR JSON**.
- Gestionar cada informe desde la columna **Acciones**: el icono del ojo abre el detalle (`/report/:id`), el icono de compartir activa y copia el enlace público (la revocación se realiza desde la vista de detalle del informe) y la papelera solicita confirmación antes de eliminar el registro.

## 5. Comparativa diferencial entre dos informes

Cuando el historial cuenta al menos con dos análisis, se habilita el botón **COMPARAR ESCANEOS** en la parte superior derecha. Al pulsarlo se abre el modal **Comparativa y Evolución de Análisis**.

![Modal de comparativa diferencial mostrando el aviso ámbar ante un informe parcial](images/06_compare_modal.png)

En la parte superior se eligen el **Análisis Inicial (Base)** y el **Análisis Reciente (Comparado)**, con un botón central para invertir el orden al instante. El modal calcula tres indicadores:

- Variación de puntuación numérica entre ambos escaneos (con etiqueta de evolución temporal si comparten la misma dirección IPv4).
- Evolución de puertos expuestos: puertos cerrados respecto al análisis base, puertos nuevos detectados y puertos comunes en ambos informes.
- Evolución de cabeceras HTTP: cabeceras defensivas añadidas o perdidas entre ambas auditorías.

Si alguno de los dos informes tiene estado `PARTIAL` o calificación `UNKNOWN`, el modal muestra una advertencia ámbar específica indicando que la diferencia debe interpretarse con cautela (y omite el delta numérico cuando interviene un informe `UNKNOWN`).

## 6. Compartición pública, revocación y exportación a PDF

Desde el detalle de cualquier informe privado se puede pulsar **HACER PÚBLICO** y confirmar en el diálogo de aviso. La aplicación actualiza la visibilidad, copia automáticamente al portapapeles la URL `/public-report/:id` y cambia el botón principal por **COPIAR ENLACE** y **HACER PRIVADO**.

![Vista pública de solo lectura de un informe compartido sin menú lateral](images/07_public_report.png)

Quien reciba la URL `/public-report/:id` accede sin necesidad de iniciar sesión a una vista anonimizada de solo lectura con la etiqueta **REPORTE PÚBLICO**, sin barra lateral, sin datos del propietario (`userId`) y sin acciones de modificación o borrado. Si el propietario pulsa **HACER PRIVADO**, el acceso queda revocado al instante y cualquier visita posterior a ese enlace recibe un aviso de acceso revocado (`HTTP 403`). Si el identificador no existe, se muestra la pantalla de informe no encontrado (`HTTP 404`).

Tanto en la vista privada como en la vista pública, el botón **EXPORTAR PDF** invoca el diálogo de impresión del navegador aplicando la hoja de estilos `@media print`, que oculta menús y botones y formatea el informe sobre fondo blanco listo para guardar como PDF.

## 7. Ajustes de perfil, idioma, tema y experiencia PWA

En **Mi Perfil** (`/profile`) el usuario gestiona los datos de su cuenta y las preferencias visuales persistentes.

![Vista de ajustes de perfil con edición de datos, selector de tema y cambio de contraseña](images/08_profile_settings.png)

El bloque **Editar Perfil** permite actualizar nombre, correo electrónico y tema visual (**Macrothele Oscuro** o **Macrothele Claro**), guardando la preferencia en base de datos al pulsar **GUARDAR CAMBIOS**. El bloque **Cambiar Contraseña** solicita la contraseña actual y la nueva contraseña (mínimo 8 caracteres) junto con su confirmación antes de aplicar el cambio.

El idioma (`ES`/`EN`) se cambia en cualquier pantalla desde el selector de la barra superior y queda guardado en el navegador. Al incluir manifiesto web y Service Worker (`vite-plugin-pwa`), Macrothele puede instalarse también como aplicación web progresiva (PWA) desde la barra de direcciones en navegadores compatibles de escritorio o móvil.
