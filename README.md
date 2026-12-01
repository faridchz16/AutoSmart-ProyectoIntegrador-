# AutoSmart

Sistema de gestión para un taller mecánico. El cliente registra sus vehículos y reserva servicios (cambio de aceite, frenos, alineación, etc.). El mecánico atiende la cita, registra el diagnóstico, los materiales y las fotos, y envía el presupuesto para aprobación. El administrador gestiona usuarios, servicios, horarios, feriados e inventario. El cliente sigue el avance de su vehículo desde la web o desde la app Android, con notificaciones push.

Proyecto Integrador · Tecsup · 2026

---

## Componentes

| Componente | Carpeta | Tecnología | Usuarios |
|---|---|---|---|
| API REST | [`usuario/backend`](usuario/backend) | Spring Boot 4.1 · Java 21 · JPA · Spring Security (JWT + BCrypt) | Todas las apps |
| Web | [`usuario/frontend`](usuario/frontend) | React 19 · Vite | Cliente, mecánico y administrador |
| Panel de administración | [`usuario/backend-django`](usuario/backend-django) | Django 4.2 LTS · Python 3.12 | Administrador (uso interno) |
| App móvil | [`mobile/android`](mobile/android) | Kotlin · Jetpack Compose | Cliente y mecánico |
| Base de datos | [`database`](database) | MariaDB / MySQL · 31 tablas | — |
| Documentación | [`docs`](docs) | Markdown · Mermaid · Postman | Equipo |

Servicios externos: Firebase Cloud Messaging (notificaciones push), Gmail SMTP (correos) y Gemini mediante Firebase AI Logic (asistente ARI de la app).

## Documentación

| Documento | Contenido |
|---|---|
| [Guía de despliegue](docs/DESPLIEGUE.md) | Cómo instalar AutoSmart en un servidor Linux (Ubuntu) con MariaDB, Nginx, systemd y HTTPS |
| [Diagrama de arquitectura](docs/diagramas/ARQUITECTURA.md) | Vista general, capas del backend y arquitectura de despliegue |
| [Modelo entidad-relación (MER)](docs/diagramas/MER.md) | Las 31 tablas, sus columnas y relaciones |
| [Diagrama de Gantt](docs/diagramas/GANTT.md) | Cronograma de los 4 sprints |
| [Pruebas funcionales](docs/pruebas/PRUEBAS_FUNCIONALES.md) | Casos de prueba de la API y de la web |
| [Colección de Postman](docs/pruebas/AutoSmart.postman_collection.json) | Pruebas de la API listas para importar |

Los diagramas están en Mermaid y GitHub los muestra directamente al abrir cada archivo.

## Arquitectura

```mermaid
flowchart LR
    APP["App Android"] --> API
    WEB["Web React"] --> API
    ADM["Administrador"] --> DJ
    API["API REST<br/>Spring Boot"] --> DB[("MariaDB<br/>autosmart_db")]
    DJ["Panel Django"] --> DB
    API --> FCM["Firebase<br/>push"]
    API --> SMTP["Gmail<br/>correos"]
```

Más detalle en [docs/diagramas/ARQUITECTURA.md](docs/diagramas/ARQUITECTURA.md).

## Ejecutar en local

**Requisitos:** XAMPP (MariaDB), Java 21, Node.js 22, Python 3.12 y Android Studio.

1. **Base de datos.** Inicia MySQL en XAMPP e importa el esquema (con SQLyog, phpMyAdmin o por consola):

   ```bash
   mysql -u root < database/schema.sql
   ```

2. **Backend** (queda en `http://localhost:8081`):

   ```bash
   cd usuario/backend
   ./mvnw spring-boot:run
   ```

   En Windows: `mvnw.cmd spring-boot:run`. Pruebas: `./mvnw test`.

3. **Web** (queda en `http://localhost:5173`):

   ```bash
   cd usuario/frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

4. **Panel Django** (queda en `http://localhost:8000/admin/`):

   ```bash
   cd usuario/backend-django
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   copy .env.example .env
   python manage.py migrate
   python manage.py runserver
   ```

   En Linux o macOS: `source venv/bin/activate` y `cp .env.example .env`. Si tienes varias versiones de Python en Windows, crea el entorno con `py -3.12 -m venv venv`.

5. **App Android.** Abre `mobile/android` en Android Studio, agrega en `local.properties`:

   ```properties
   autosmart.baseUrl=http://10.0.2.2:8081/
   ```

   y copia `google-services.json` en `mobile/android/app/`. Ejecuta en un emulador con API 36.

> Archivos que **nunca** se suben al repositorio: `local.properties`, `google-services.json`, la cuenta de servicio de Firebase del backend, el `.env` de Django y la carpeta `venv`.

## Despliegue

La guía completa para producción está en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md). En resumen:

| Dominio | Servicio |
|---|---|
| `autosmart.pe` | Web React (archivos estáticos en Nginx) |
| `api.autosmart.pe` | API Spring Boot (systemd, puerto 8081) |
| `admin.autosmart.pe` | Panel Django (gunicorn, puerto 8000) |

## Versiones

Cada sprint está cerrado con una etiqueta y una release en GitHub:

| Versión | Contenido |
|---|---|
| [`sprint-1`](https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-/releases/tag/sprint-1) | Acceso y datos base: registro, login, roles, vehículos y catálogo de servicios |
| [`sprint-2`](https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-/releases/tag/sprint-2) | Reservas, gestión de citas, panel del administrador y correo de confirmación |
| [`sprint-3`](https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-/releases/tag/sprint-3) | Órdenes de trabajo, inspección, presupuesto, inventario, seguimiento y notificaciones push |
| [`sprint-4`](https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-/releases/tag/sprint-4) | Pagos, calificaciones, chatbot, reportes, métricas, SOLID, inventario y horario semanal |

Todas las versiones: [Releases](https://github.com/faridchz16/AutoSmart-ProyectoIntegrador-/releases).

## Equipo

| Integrante | Responsabilidad |
|---|---|
| Farid | Backend Spring Boot, base de datos y panel Django |
| Jordan | Web React |
| Yony | App Android |
