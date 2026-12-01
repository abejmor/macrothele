export interface MitigationTemplate {
  type: 'PORT' | 'HEADER' | 'TLS' | 'CVE';
  title: string;
  description: string;
}

export const MITIGATION_CATALOG: Record<string, MitigationTemplate> = {
  'cve-vsftpd': {
    type: 'CVE',
    title: 'Actualizar o sustituir vsftpd afectado por CVE-2011-2523',
    description:
      "Actualiza vsftpd a una versión parcheada o migra a SFTP sobre SSH (en Debian/Ubuntu: 'sudo apt update && sudo apt install --only-upgrade vsftpd').",
  },
  'cve-proftpd': {
    type: 'CVE',
    title: 'Actualizar servicio afectado por CVE-2015-3306',
    description:
      "Actualiza ProFTPD a una versión sin la vulnerabilidad mod_copy (en Debian/Ubuntu: 'sudo apt update && sudo apt install --only-upgrade proftpd-basic').",
  },
  'high-cvss': {
    type: 'CVE',
    title: 'Parchear vulnerabilidades críticas o altas detectadas (CVSS ≥ 7.0)',
    description:
      "Se han detectado CVEs con CVSS ≥ 7.0. Aplica los parches de seguridad de los servicios afectados (por ejemplo, 'sudo apt update && sudo apt upgrade').",
  },
  'ftp-port-21': {
    type: 'PORT',
    title: 'Deshabilitar servicio FTP en puerto 21',
    description:
      "El puerto FTP (21) está abierto y transmite credenciales en claro. Sustitúyelo por SFTP sobre SSH y cierra el puerto en el firewall ('sudo ufw deny 21/tcp').",
  },
  'telnet-port-23': {
    type: 'PORT',
    title: 'Deshabilitar servicio Telnet en puerto 23',
    description:
      "Telnet (puerto 23) no cifra el tráfico. Desactiva el servicio, usa OpenSSH en su lugar y bloquea el puerto ('sudo ufw deny 23/tcp').",
  },
  'mysql-port-3306': {
    type: 'PORT',
    title: 'Restringir acceso al gestor de base de datos MySQL',
    description:
      "MySQL (3306) no debería exponerse fuera de la red interna. Configura 'bind-address = 127.0.0.1' en /etc/mysql/my.cnf y filtra el puerto ('sudo ufw deny 3306/tcp').",
  },
  'ssh-outdated': {
    type: 'PORT',
    title: 'Revisar y endurecer el servicio SSH expuesto',
    description:
      "Mantén OpenSSH actualizado y revisa la configuración de algoritmos permitidos ('sudo apt update && sudo apt install --only-upgrade openssh-server').",
  },
  'http-outdated': {
    type: 'PORT',
    title: 'Ocultar versión y parchear el servidor HTTP',
    description:
      "El servidor HTTP expone su versión en la cabecera Server. Actualiza el servicio y oculta el banner (en Nginx: 'server_tokens off;').",
  },
  'missing-strict-transport-security': {
    type: 'HEADER',
    title: 'Habilitar cabecera Strict-Transport-Security (HSTS)',
    description:
      'Fuerza HTTPS añadiendo Strict-Transport-Security en el servidor web (en Nginx: \'add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;\').',
  },
  'missing-content-security-policy': {
    type: 'HEADER',
    title: 'Habilitar cabecera Content-Security-Policy (CSP)',
    description:
      "Define una política Content-Security-Policy restrictiva frente a XSS (en Nginx: 'add_header Content-Security-Policy \"default-src 'self';\" always;').",
  },
  'missing-x-frame-options': {
    type: 'HEADER',
    title: 'Habilitar cabecera X-Frame-Options',
    description:
      'Añade X-Frame-Options para mitigar clickjacking (en Nginx: \'add_header X-Frame-Options "DENY" always;\').',
  },
  'missing-x-content-type-options': {
    type: 'HEADER',
    title: 'Habilitar cabecera X-Content-Type-Options',
    description:
      'Desactiva el MIME sniffing enviando X-Content-Type-Options (en Nginx: \'add_header X-Content-Type-Options "nosniff" always;\').',
  },
  'tls-missing-or-invalid': {
    type: 'TLS',
    title: 'Habilitar o renovar certificado TLS en puerto 443',
    description:
      "Configura HTTPS con un certificado X.509 válido emitido por una CA de confianza (por ejemplo, con Certbot: 'sudo certbot --nginx').",
  },
  'cve-unverified': {
    type: 'CVE',
    title: 'Revisión manual de versiones de servicios no comprobadas',
    description:
      'No se pudo comprobar el catálogo remoto de CVEs o faltó huella CPE en algún servicio. Revisa manualmente las versiones expuestas y aplica parches del fabricante.',
  },
};
