# Diagrama de arquitectura

AutoSmart sigue una **arquitectura cliente-servidor por capas**: tres clientes consumen una sola **API REST** hecha en Spring Boot, que concentra las reglas del negocio y es la única que escribe en la base de datos del negocio. El panel Django es la administración interna y trabaja sobre la misma base de datos: edita los catálogos (servicios, horarios, feriados) y deja en solo lectura la información transaccional (citas, órdenes, pagos).

> **Entornos.** Durante el desarrollo el sistema corrió en local, en Windows: MariaDB con XAMPP (administrada con SQLyog), el backend desde IntelliJ, la web con `npm run dev` y la app en el emulador de Android Studio. La arquitectura es la misma en producción; lo que cambia es dónde se instala cada pieza (ver [Arquitectura de despliegue](#arquitectura-de-despliegue)).

## Vista general

```mermaid
flowchart TB
    subgraph Clientes
        direction LR
        APP["App Android<br/>Kotlin + Jetpack Compose<br/>(cliente y mecánico)"]
        WEB["Web<br/>React + Vite<br/>(cliente, mecánico y admin)"]
        ADM["Navegador del administrador"]
    end

    subgraph Servidor["Servidor"]
        NGINX["Nginx<br/>HTTPS · proxy inverso"]
        API["API REST<br/>Spring Boot 4 · Java 21<br/>JWT + BCrypt"]
        DJ["Panel Django 4.2<br/>administración interna"]
        DB[("MariaDB / MySQL<br/>autosmart_db · 31 tablas")]
        FOTOS[("Carpeta de fotos<br/>uploads/fotos")]
    end

    subgraph Externos["Servicios externos"]
        direction LR
        FCM["Firebase Cloud Messaging<br/>push al celular del cliente"]
        SMTP["Gmail SMTP<br/>correos"]
        GEM["Gemini · Firebase AI Logic<br/>asistente ARI"]
    end

    APP -- "HTTPS + JSON + JWT" --> NGINX
    WEB -- "HTTPS + JSON + JWT" --> NGINX
    ADM -- "HTTPS" --> NGINX
    NGINX -- "api.autosmart.pe" --> API
    NGINX -- "admin.autosmart.pe" --> DJ
    API -- "JPA / Hibernate" --> DB
    DJ -- "PyMySQL" --> DB
    API --> FOTOS
    API -- "Firebase Admin SDK" --> FCM
    API -- "Spring Mail" --> SMTP
    APP -. "Firebase SDK" .-> GEM
```

## Capas del backend

```mermaid
flowchart TB
    REQ["Petición HTTP<br/>(web o app)"] --> FILTRO["JwtAuthenticationFilter<br/>valida el token y el rol"]
    FILTRO --> SEC["SecurityConfig<br/>permisos por ruta y rol"]
    SEC --> CTRL["Controller<br/>recibe la petición · DTO de entrada"]
    CTRL --> SRV["Service<br/>reglas del negocio · @Transactional"]
    SRV --> REPO["Repository<br/>Spring Data JPA"]
    REPO --> DB[("MariaDB")]
    SRV --> EVT["Eventos<br/>(cita reservada, orden finalizada, cambio de estado)"]
    EVT --> PUSH["NotificacionPushService<br/>Firebase"]
    SRV --> ADP["Interfaces (SOLID)<br/>PasarelaPago · AlmacenFotos ·<br/>ExportadorReporte · ManejadorIntencion"]
    CTRL --> RES["Respuesta JSON<br/>DTO de salida"]
    SRV -. "excepciones" .-> GEH["GlobalExceptionHandler<br/>400 · 401 · 403 · 404 · 409 · 500 · 503"]
```

| Capa / paquete | Responsabilidad |
|---|---|
| `controller` | Expone los endpoints REST y valida la entrada con DTO (`@Valid`). |
| `service` | Aplica las reglas del taller (turnos, presupuestos, stock, pagos). |
| `repository` | Acceso a datos con Spring Data JPA. |
| `model` | Entidades JPA que representan las tablas. |
| `dto` / `mapper` | Datos de entrada y salida, y conversión entre entidades y DTO. |
| `security` / `config` | Token JWT, permisos por rol, Firebase y configuración general. |
| `exception` | Manejo global de errores con respuestas JSON uniformes. |
| `event` | Avisos asíncronos al confirmarse una transacción (notificaciones push). |
| `chatbot`, `pasarela`, `reporte`, `comprobante`, `almacenamiento` | Implementaciones intercambiables detrás de interfaces (principios SOLID). |

## Arquitectura de despliegue

Propuesta para poner el sistema en producción en un servidor Linux. Se eligió Ubuntu Server porque es la distribución más usada en servidores y está disponible en cualquier proveedor de nube (AWS, Azure, Google Cloud, DigitalOcean). Este despliegue está documentado, pero el proyecto se desarrolló y probó en local.

```mermaid
flowchart LR
    U["Usuarios"] -- "https://autosmart.pe" --> N
    U -- "https://api.autosmart.pe" --> N
    U -- "https://admin.autosmart.pe" --> N
    subgraph VPS["Servidor de producción (Linux)"]
        N["Nginx :443<br/>certificado Let's Encrypt"]
        N -- "archivos estáticos" --> F["/var/www/autosmart<br/>build de React"]
        N -- "proxy :8081" --> B["autosmart-backend.service<br/>java -jar backend.jar"]
        N -- "proxy :8000" --> G["autosmart-admin.service<br/>gunicorn + Django"]
        B --> M[("MariaDB :3306<br/>solo localhost")]
        G --> M
    end
    APK["App Android (APK)"] -- "https://api.autosmart.pe" --> N
```

La guía paso a paso para levantar este esquema está en [`docs/DESPLIEGUE.md`](../DESPLIEGUE.md).
