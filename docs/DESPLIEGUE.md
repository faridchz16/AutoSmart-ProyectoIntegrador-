# Despliegue de AutoSmart en un servidor

Esta guía explica cómo poner AutoSmart en producción en un servidor Linux (Ubuntu Server 24.04 LTS). Al terminar, el sistema queda así:

| Dominio | Qué sirve | Detrás de Nginx |
|---|---|---|
| `https://autosmart.pe` | Web React (cliente, mecánico y admin) | Archivos estáticos en `/var/www/autosmart` |
| `https://api.autosmart.pe` | API REST Spring Boot | `127.0.0.1:8081` (servicio `autosmart-backend`) |
| `https://admin.autosmart.pe` | Panel Django (administración interna) | `127.0.0.1:8000` (servicio `autosmart-admin`, gunicorn) |
| — | Base de datos MariaDB | `127.0.0.1:3306`, sin acceso desde internet |

La app Android no se instala en el servidor: se compila apuntando a `https://api.autosmart.pe` y se distribuye como APK.

> `autosmart.pe` es un dominio de ejemplo. Reemplázalo por el dominio real en todos los pasos.

El diagrama de despliegue está en [diagramas/ARQUITECTURA.md](diagramas/ARQUITECTURA.md#arquitectura-de-despliegue).

---

## Índice

1. [Requisitos](#1-requisitos)
2. [Preparar el servidor](#2-preparar-el-servidor)
3. [Base de datos (MariaDB)](#3-base-de-datos-mariadb)
4. [Backend Spring Boot](#4-backend-spring-boot)
5. [Frontend React](#5-frontend-react)
6. [Panel Django](#6-panel-django)
7. [Nginx](#7-nginx)
8. [HTTPS con Let's Encrypt](#8-https-con-lets-encrypt)
9. [Crear la cuenta del administrador](#9-crear-la-cuenta-del-administrador)
10. [App Android](#10-app-android)
11. [Verificación](#11-verificación)
12. [Actualizar a una nueva versión](#12-actualizar-a-una-nueva-versión)
13. [Solución de problemas](#13-solución-de-problemas)

---

## 1. Requisitos

**Servidor**

| Recurso | Mínimo | Recomendado |
|---|---|---|
| Sistema operativo | Ubuntu Server 22.04 LTS | Ubuntu Server 24.04 LTS |
| CPU | 1 vCPU | 2 vCPU |
| Memoria RAM | 2 GB | 4 GB |
| Disco | 20 GB | 40 GB (las fotos de las órdenes ocupan espacio) |
| Puertos abiertos | 22, 80, 443 | 22, 80, 443 |

**Software que se instala en la guía**

| Componente | Versión |
|---|---|
| MariaDB | 10.11 o superior |
| Java (OpenJDK) | 21 |
| Node.js | 22 LTS (solo para compilar la web) |
| Python | 3.12 (Django 4.2 no funciona con Python 3.14) |
| Nginx | la del repositorio de Ubuntu |
| Certbot | la del repositorio de Ubuntu |

**DNS**

Crea tres registros `A` apuntando a la IP pública del servidor:

```
autosmart.pe         A   <IP del servidor>
api.autosmart.pe     A   <IP del servidor>
admin.autosmart.pe   A   <IP del servidor>
```

**Credenciales que necesitas tener a la mano**

- Una contraseña para el usuario de la base de datos.
- Una clave secreta para JWT (mínimo 32 caracteres).
- Una clave secreta para Django.
- Correo de Gmail y su **contraseña de aplicación** (para enviar correos).
- El archivo de cuenta de servicio de Firebase (`autosmart-firebase.json`) para las notificaciones push. **Nunca se sube al repositorio.**
- El archivo `google-services.json` de la app Android. **Nunca se sube al repositorio.**

Para generar claves aleatorias:

```bash
openssl rand -base64 48
```

---

## 2. Preparar el servidor

Conéctate por SSH y actualiza el sistema:

```bash
ssh usuario@<IP del servidor>
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl unzip ufw
```

Activa el firewall dejando pasar solo SSH, HTTP y HTTPS:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

> Si `Nginx Full` todavía no existe, ejecuta este comando después de instalar Nginx (paso 7).

Crea un usuario de sistema para ejecutar los servicios y descarga el código:

```bash
sudo useradd --system --create-home --home-dir /opt/autosmart --shell /usr/sbin/nologin autosmart
sudo git clone https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-.git /opt/autosmart/src
sudo chown -R autosmart:autosmart /opt/autosmart
```

Para desplegar una versión cerrada en lugar de la última de `main`, entra a la carpeta y cambia a la etiqueta del sprint:

```bash
cd /opt/autosmart/src
sudo -u autosmart git checkout sprint-4
```

---

## 3. Base de datos (MariaDB)

Instala MariaDB y ejecuta el asistente de seguridad (pon contraseña a root, elimina usuarios anónimos y la base `test`, y desactiva el login remoto de root):

```bash
sudo apt install -y mariadb-server
sudo systemctl enable --now mariadb
sudo mariadb-secure-installation
```

Crea la base de datos con el script del repositorio. El script crea `autosmart_db` con sus 31 tablas, los roles (`CLIENTE`, `MECANICO`, `ADMIN`) y las preguntas frecuentes del chatbot:

```bash
sudo mariadb < /opt/autosmart/src/database/schema.sql
```

Crea un usuario propio para la aplicación (no uses `root` en producción):

```bash
sudo mariadb
```

```sql
CREATE USER 'autosmart'@'localhost' IDENTIFIED BY 'CAMBIA_ESTA_CLAVE';
GRANT ALL PRIVILEGES ON autosmart_db.* TO 'autosmart'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Comprueba que el usuario entra y ve las tablas:

```bash
mariadb -u autosmart -p autosmart_db -e "SHOW TABLES;"
```

Por defecto MariaDB solo escucha en `127.0.0.1`, así que la base no queda expuesta a internet. El modelo de datos está en [diagramas/MER.md](diagramas/MER.md).

---

## 4. Backend Spring Boot

### 4.1 Instalar Java 21 y compilar

```bash
sudo apt install -y openjdk-21-jdk-headless
java -version
```

Compila el proyecto con el Maven Wrapper incluido (no hace falta instalar Maven):

```bash
cd /opt/autosmart/src/usuario/backend
sudo -u autosmart chmod +x mvnw
sudo -u autosmart ./mvnw clean package -DskipTests
```

> Se usa `-DskipTests` porque la prueba `contextLoads` necesita una base de datos de pruebas. Las pruebas unitarias se ejecutan en desarrollo con `./mvnw test`.

Copia el JAR generado y crea la carpeta de fotos:

```bash
sudo -u autosmart cp target/backend-0.0.1-SNAPSHOT.jar /opt/autosmart/backend.jar
sudo -u autosmart mkdir -p /opt/autosmart/uploads/fotos
```

### 4.2 Variables de entorno

Los valores de `application.properties` son para desarrollo local. En producción se sobrescriben con variables de entorno, que Spring Boot lee automáticamente.

Copia la cuenta de servicio de Firebase al servidor (desde tu PC, no desde el repositorio):

```bash
scp autosmart-firebase.json usuario@<IP del servidor>:/tmp/
```

En el servidor, muévela a la carpeta de secretos con permisos restringidos:

```bash
sudo mkdir -p /etc/autosmart
sudo mv /tmp/autosmart-firebase.json /etc/autosmart/
sudo chown autosmart:autosmart /etc/autosmart/autosmart-firebase.json
sudo chmod 600 /etc/autosmart/autosmart-firebase.json
```

Crea el archivo de variables del backend:

```bash
sudo nano /etc/autosmart/backend.env
```

```ini
SPRING_DATASOURCE_URL=jdbc:mysql://127.0.0.1:3306/autosmart_db
SPRING_DATASOURCE_USERNAME=autosmart
SPRING_DATASOURCE_PASSWORD=CAMBIA_ESTA_CLAVE
SPRING_JPA_SHOW_SQL=false

JWT_SECRET=PEGA_AQUI_UNA_CLAVE_ALEATORIA_LARGA

MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=correo.del.taller@gmail.com
MAIL_PASSWORD=contraseña_de_aplicacion_de_gmail

FOTOS_DIR=/opt/autosmart/uploads/fotos
FIREBASE_CREDENTIALS=/etc/autosmart/autosmart-firebase.json
```

| Variable | Para qué sirve |
|---|---|
| `SPRING_DATASOURCE_*` | Conexión a MariaDB con el usuario creado en el paso 3 |
| `SPRING_JPA_SHOW_SQL` | En `false` evita llenar el log con cada consulta SQL |
| `JWT_SECRET` | Firma de los tokens de sesión. Si cambia, todos los usuarios deben volver a iniciar sesión |
| `MAIL_*` | Envío de correos (recuperación de contraseña y avisos) |
| `FOTOS_DIR` | Carpeta donde se guardan las fotos de las órdenes de trabajo |
| `FIREBASE_CREDENTIALS` | Ruta a la cuenta de servicio de Firebase. Si se deja vacía, el backend arranca igual pero sin notificaciones push |

Protege el archivo, porque contiene contraseñas:

```bash
sudo chown root:autosmart /etc/autosmart/backend.env
sudo chmod 640 /etc/autosmart/backend.env
```

### 4.3 Servicio systemd

```bash
sudo nano /etc/systemd/system/autosmart-backend.service
```

```ini
[Unit]
Description=AutoSmart - API REST (Spring Boot)
After=network.target mariadb.service
Requires=mariadb.service

[Service]
User=autosmart
Group=autosmart
WorkingDirectory=/opt/autosmart
EnvironmentFile=/etc/autosmart/backend.env
ExecStart=/usr/bin/java -Xms256m -Xmx768m -jar /opt/autosmart/backend.jar --server.address=127.0.0.1 --server.port=8081
SuccessExitStatus=143
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Arranca el servicio y revisa el log:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now autosmart-backend
sudo journalctl -u autosmart-backend -f
```

Debe aparecer `Started BackendApplication` y `Tomcat started on port 8081`. Sal del log con `Ctrl + C`.

> `--server.address=127.0.0.1` hace que la API solo sea accesible a través de Nginx.

---

## 5. Frontend React

### 5.1 Instalar Node.js 22

Vite 8 necesita Node 20.19 o superior. Instala Node 22 LTS desde NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
```

### 5.2 Configurar la URL de la API y compilar

La web lee la dirección del backend de la variable `VITE_API_URL` **al momento de compilar**:

```bash
cd /opt/autosmart/src/usuario/frontend
sudo -u autosmart nano .env.production
```

```ini
VITE_API_URL=https://api.autosmart.pe
VITE_DATOS_PRUEBA=false
```

Compila:

```bash
sudo -u autosmart npm ci
sudo -u autosmart npm run build
```

### 5.3 Publicar los archivos

```bash
sudo mkdir -p /var/www/autosmart
sudo rsync -a --delete dist/ /var/www/autosmart/
sudo chown -R www-data:www-data /var/www/autosmart
```

> El proxy de `vite.config.js` solo funciona con `npm run dev`. En producción la web llama directo a `VITE_API_URL`, por eso la URL debe estar bien antes de compilar.

---

## 6. Panel Django

### 6.1 Instalar Python 3.12 y dependencias

Ubuntu 24.04 ya trae Python 3.12:

```bash
sudo apt install -y python3 python3-venv python3-dev
python3 --version
```

Crea el entorno virtual e instala las dependencias más gunicorn (el servidor WSGI de producción):

```bash
cd /opt/autosmart/src/usuario/backend-django
sudo -u autosmart python3 -m venv venv
sudo -u autosmart venv/bin/pip install --upgrade pip
sudo -u autosmart venv/bin/pip install -r requirements.txt gunicorn
```

### 6.2 Archivo `.env`

```bash
sudo -u autosmart cp .env.example .env
sudo -u autosmart nano .env
```

```ini
DJANGO_SECRET_KEY=PEGA_AQUI_OTRA_CLAVE_ALEATORIA_LARGA
DJANGO_DEBUG=False
DB_NAME=autosmart_db
DB_USER=autosmart
DB_PASSWORD=CAMBIA_ESTA_CLAVE
DB_HOST=127.0.0.1
DB_PORT=3306
```

```bash
sudo chmod 600 .env
```

### 6.3 Ajustar `settings.py` para el dominio

En `autosmart_admin/settings.py`, agrega el dominio del panel a `ALLOWED_HOSTS` y declara los orígenes de confianza para el formulario de login por HTTPS:

```python
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "admin.autosmart.pe"]
CSRF_TRUSTED_ORIGINS = ["https://admin.autosmart.pe"]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
```

> Sin `ALLOWED_HOSTS` Django responde **400 Bad Request**. Sin `CSRF_TRUSTED_ORIGINS` el login del panel falla con **403 CSRF verification failed**.

### 6.4 Migraciones y archivos estáticos

Las tablas de AutoSmart ya existen (las creó `schema.sql`) y Django las usa con `managed = False`, así que `migrate` solo crea las tablas internas de Django (sesiones, permisos, usuarios del panel):

```bash
sudo -u autosmart venv/bin/python manage.py migrate
sudo -u autosmart venv/bin/python manage.py collectstatic --noinput
```

`collectstatic` copia los estilos del panel a `staticfiles/`, que luego sirve Nginx.

Opcional: crea un superusuario de Django como acceso de emergencia. Los administradores de AutoSmart (rol `ADMIN`) también pueden entrar al panel con su correo y contraseña.

```bash
sudo -u autosmart venv/bin/python manage.py createsuperuser
```

### 6.5 Servicio systemd con gunicorn

```bash
sudo nano /etc/systemd/system/autosmart-admin.service
```

```ini
[Unit]
Description=AutoSmart - Panel de administración (Django + gunicorn)
After=network.target mariadb.service
Requires=mariadb.service

[Service]
User=autosmart
Group=autosmart
WorkingDirectory=/opt/autosmart/src/usuario/backend-django
ExecStart=/opt/autosmart/src/usuario/backend-django/venv/bin/gunicorn autosmart_admin.wsgi:application --bind 127.0.0.1:8000 --workers 3
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now autosmart-admin
sudo systemctl status autosmart-admin
```

---

## 7. Nginx

```bash
sudo apt install -y nginx
sudo nano /etc/nginx/sites-available/autosmart
```

```nginx
server {
    listen 80;
    server_name autosmart.pe www.autosmart.pe;

    root /var/www/autosmart;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}

server {
    listen 80;
    server_name api.autosmart.pe;

    client_max_body_size 6M;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}

server {
    listen 80;
    server_name admin.autosmart.pe;

    location /static/ {
        alias /opt/autosmart/src/usuario/backend-django/staticfiles/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

| Directiva | Por qué |
|---|---|
| `try_files ... /index.html` | La web es una SPA: rutas como `/admin` o `/mis-citas` las resuelve React. Sin esto, recargar la página da 404 |
| `client_max_body_size 6M` | Igual al límite del backend (fotos de hasta 5 MB). Sin esto Nginx corta las subidas de más de 1 MB con 413 |
| `alias .../staticfiles/` | Nginx entrega los estilos del panel Django; gunicorn no sirve archivos estáticos |

Activa el sitio, desactiva el sitio por defecto y recarga:

```bash
sudo ln -s /etc/nginx/sites-available/autosmart /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Nginx necesita leer los estáticos de Django, que están dentro de `/opt/autosmart`:

```bash
sudo chmod o+x /opt/autosmart /opt/autosmart/src /opt/autosmart/src/usuario /opt/autosmart/src/usuario/backend-django
sudo chmod -R o+rX /opt/autosmart/src/usuario/backend-django/staticfiles
```

---

## 8. HTTPS con Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d autosmart.pe -d www.autosmart.pe -d api.autosmart.pe -d admin.autosmart.pe
```

Cuando pregunte, elige **redirigir HTTP a HTTPS**. Certbot edita los bloques de Nginx y deja la renovación automática programada. Para comprobarla:

```bash
sudo certbot renew --dry-run
```

> HTTPS es obligatorio: la app Android no permite tráfico HTTP sin cifrar hacia dominios públicos, y el login con Google exige un origen seguro.

---

## 9. Crear la cuenta del administrador

`schema.sql` no trae usuarios. Registra la cuenta como cualquier cliente y luego súbele el rol a `ADMIN`.

1. Registra la cuenta (la contraseña necesita 8 caracteres, una mayúscula y un número):

   ```bash
   curl -X POST https://api.autosmart.pe/auth/register \
     -H "Content-Type: application/json" \
     -d '{"nombre":"Administrador","correo":"admin@autosmart.pe","password":"Admin2026"}'
   ```

2. Cámbiale el rol en la base de datos:

   ```bash
   sudo mariadb autosmart_db
   ```

   ```sql
   UPDATE usuarios
   SET id_rol = (SELECT id_rol FROM roles WHERE nombre = 'ADMIN')
   WHERE correo = 'admin@autosmart.pe';
   EXIT;
   ```

3. Entra a `https://autosmart.pe` con esa cuenta: debe abrir el panel del administrador. Desde ahí se crean los mecánicos, servicios, horario del taller, feriados y materiales.

La misma cuenta sirve para entrar a `https://admin.autosmart.pe/admin/`.

---

## 10. App Android

La app se compila en la PC de desarrollo con Android Studio, no en el servidor.

1. En `mobile/android/local.properties` (no se sube al repositorio) apunta a la API de producción. La barra final es obligatoria:

   ```properties
   autosmart.baseUrl=https://api.autosmart.pe/
   ```

2. Copia `google-services.json` del proyecto Firebase en `mobile/android/app/` (tampoco se sube al repositorio).

3. En Firebase, registra la huella SHA-1 de la llave de firma de producción (para el login con Google y App Check).

4. Genera el APK firmado: **Build → Generate Signed App Bundle / APK → APK → release**.

5. Distribuye el APK (`app/release/app-release.apk`) o súbelo a Google Play.

| Dato | Valor |
|---|---|
| `applicationId` | `com.tecsup.autosmart` |
| Android mínimo | 7.0 (API 24) |
| `targetSdk` | 37 |

> Las notificaciones push llegan solo si el backend tiene configurado `FIREBASE_CREDENTIALS` (paso 4.2) y la app usa el `google-services.json` del mismo proyecto Firebase.

---

## 11. Verificación

Estado de los servicios:

```bash
systemctl is-active mariadb autosmart-backend autosmart-admin nginx
```

Las cuatro líneas deben decir `active`.

Pruebas desde cualquier PC:

| Prueba | Comando | Resultado esperado |
|---|---|---|
| Web | `curl -I https://autosmart.pe` | `200` |
| Ruta interna de la web | `curl -I https://autosmart.pe/login` | `200` (lo resuelve React) |
| API pública | `curl -i -X POST https://api.autosmart.pe/auth/login -H "Content-Type: application/json" -d '{"correo":"admin@autosmart.pe","password":"Admin2026"}'` | `200` con `token` |
| API protegida sin token | `curl -i https://api.autosmart.pe/admin/users` | `401` o `403` |
| Panel Django | `curl -I https://admin.autosmart.pe/admin/login/` | `200` |
| Estilos del panel | `curl -I https://admin.autosmart.pe/static/admin/css/base.css` | `200` |

Pruebas funcionales: la colección de Postman [`pruebas/AutoSmart.postman_collection.json`](pruebas/AutoSmart.postman_collection.json) funciona contra producción cambiando la variable `baseUrl` a `https://api.autosmart.pe`. Los casos están en [pruebas/PRUEBAS_FUNCIONALES.md](pruebas/PRUEBAS_FUNCIONALES.md).

---

## 12. Actualizar a una nueva versión

```bash
cd /opt/autosmart/src
sudo -u autosmart git fetch --tags
sudo -u autosmart git checkout <etiqueta o main>
sudo -u autosmart git pull
```

Si `database/schema.sql` cambió, vuelve a aplicarlo. El script usa `CREATE TABLE IF NOT EXISTS` y `ADD COLUMN IF NOT EXISTS`, así que no borra datos. Igual, haz respaldo antes:

```bash
sudo mariadb-dump autosmart_db > ~/respaldo_$(date +%F).sql
sudo mariadb < database/schema.sql
```

**Backend**

```bash
cd /opt/autosmart/src/usuario/backend
sudo -u autosmart ./mvnw clean package -DskipTests
sudo -u autosmart cp target/backend-0.0.1-SNAPSHOT.jar /opt/autosmart/backend.jar
sudo systemctl restart autosmart-backend
```

**Frontend**

```bash
cd /opt/autosmart/src/usuario/frontend
sudo -u autosmart npm ci && sudo -u autosmart npm run build
sudo rsync -a --delete dist/ /var/www/autosmart/
```

**Panel Django**

```bash
cd /opt/autosmart/src/usuario/backend-django
sudo -u autosmart venv/bin/pip install -r requirements.txt gunicorn
sudo -u autosmart venv/bin/python manage.py migrate
sudo -u autosmart venv/bin/python manage.py collectstatic --noinput
sudo systemctl restart autosmart-admin
```

> Si `git pull` se queja de `settings.py`, es por el cambio del paso 6.3. Guárdalo con `git stash`, actualiza y recupéralo con `git stash pop`.

**Respaldo diario de la base de datos** (opcional, recomendado):

```bash
sudo mkdir -p /var/backups/autosmart
echo '0 3 * * * root mariadb-dump autosmart_db | gzip > /var/backups/autosmart/autosmart_$(date +\%F).sql.gz' | sudo tee /etc/cron.d/autosmart-respaldo
```

---

## 13. Solución de problemas

Logs de cada parte:

```bash
sudo journalctl -u autosmart-backend -n 100 --no-pager
sudo journalctl -u autosmart-admin -n 100 --no-pager
sudo tail -n 50 /var/log/nginx/error.log
```

| Síntoma | Causa probable | Solución |
|---|---|---|
| `502 Bad Gateway` en `api.` | El backend no arrancó | Revisa su log. Lo más común: contraseña de la base mal escrita en `backend.env` |
| `502 Bad Gateway` en `admin.` | gunicorn no arrancó | Revisa su log y que exista `venv/bin/gunicorn` |
| Backend: `Access denied for user 'autosmart'` | Usuario o clave de MariaDB incorrectos | Revisa `SPRING_DATASOURCE_*` y el `GRANT` del paso 3 |
| Backend: `FIREBASE_CREDENTIALS no esta configurada` | Falta la ruta o el archivo | Es solo un aviso: el sistema funciona sin push. Revisa la ruta y los permisos del JSON |
| La web carga en blanco o las llamadas van a `localhost` | Se compiló sin `.env.production` | Crea el archivo del paso 5.2 y vuelve a compilar |
| Al recargar `/admin` en la web sale 404 | Falta `try_files` | Revisa el primer bloque de Nginx |
| Subir una foto da `413` | Límite de Nginx | Revisa `client_max_body_size 6M` en el bloque de `api.` |
| Panel Django: `400 Bad Request` | Dominio fuera de `ALLOWED_HOSTS` | Paso 6.3 |
| Panel Django: `403 CSRF verification failed` | Falta `CSRF_TRUSTED_ORIGINS` | Paso 6.3 |
| Panel Django sin estilos | No se ejecutó `collectstatic` o Nginx no puede leer la carpeta | Paso 6.4 y los permisos del paso 7 |
| La app Android no conecta | URL sin `https` o sin `/` final | Paso 10.1 y vuelve a generar el APK |
| No llegan correos | Se usa la contraseña normal de Gmail | Usa una contraseña de aplicación (requiere verificación en dos pasos) |
| Todos los usuarios deben volver a iniciar sesión | Cambió `JWT_SECRET` | Es lo esperado; no cambies la clave sin necesidad |
