# Modelo Entidad-Relación (MER)

Base de datos `autosmart_db` (MariaDB / MySQL) con **31 tablas**. El script completo está en [`database/schema.sql`](../../database/schema.sql).

**Leyenda:** `PK` clave primaria · `FK` clave foránea · `UK` valor único · `||--o{` uno a muchos · `||--o|` uno a uno · `|o--o{` relación opcional (la clave foránea admite nulos).

## Módulos

| Módulo | Tablas |
|---|---|
| Usuarios y acceso | `roles`, `usuarios`, `codigos_recuperacion`, `perfil_mecanico`, `especialidades`, `mecanico_especialidad` |
| Catálogo y vehículos | `servicios`, `vehiculos` |
| Agenda y reservas | `citas`, `horario_mecanico`, `fecha_bloqueada`, `bloqueos_turno`, `configuracion_taller`, `feriados` |
| Orden de trabajo | `ordenes_trabajo`, `checklists`, `checklist_items`, `deficiencias`, `fotos_deficiencia`, `presupuestos`, `presupuesto_items`, `tareas_orden` |
| Inventario | `materiales`, `movimientos_inventario`, `solicitudes_material` |
| Pagos y calificaciones | `metodos_pago`, `pagos`, `calificaciones` |
| Chatbot | `faq`, `chatbot_mensajes`, `chatbot_derivaciones` |

## Diagrama

```mermaid
erDiagram
    roles |o--o{ usuarios : "rol"
    usuarios |o--o{ vehiculos : "cliente"
    especialidades |o--o{ servicios : "especialidad"
    usuarios ||--o| perfil_mecanico : "usuario"
    perfil_mecanico ||--o{ mecanico_especialidad : "perfil"
    especialidades ||--o{ mecanico_especialidad : "especialidad"
    usuarios ||--o{ codigos_recuperacion : "usuario"
    usuarios ||--o{ horario_mecanico : "mecanico"
    usuarios ||--o{ citas : "cliente"
    usuarios ||--o{ citas : "mecanico"
    vehiculos ||--o{ citas : "vehiculo"
    servicios ||--o{ citas : "servicio"
    usuarios ||--o{ fecha_bloqueada : "mecanico"
    usuarios ||--o{ bloqueos_turno : "cliente"
    usuarios ||--o{ bloqueos_turno : "mecanico"
    citas ||--o| ordenes_trabajo : "cita"
    ordenes_trabajo ||--o| checklists : "orden"
    checklists ||--o{ checklist_items : "checklist"
    ordenes_trabajo ||--o{ deficiencias : "orden"
    deficiencias ||--o{ fotos_deficiencia : "deficiencia"
    ordenes_trabajo ||--o{ presupuestos : "orden"
    presupuestos ||--o{ presupuesto_items : "presupuesto"
    ordenes_trabajo ||--o{ tareas_orden : "orden"
    materiales ||--o{ movimientos_inventario : "material"
    ordenes_trabajo |o--o{ movimientos_inventario : "orden"
    ordenes_trabajo ||--o{ solicitudes_material : "orden"
    materiales ||--o{ solicitudes_material : "material"
    ordenes_trabajo ||--o{ pagos : "orden"
    metodos_pago ||--o{ pagos : "metodo"
    ordenes_trabajo ||--o| calificaciones : "orden"
    usuarios ||--o{ calificaciones : "mecanico"
    usuarios ||--o{ calificaciones : "cliente"
    usuarios |o--o{ chatbot_mensajes : "usuario"
    usuarios |o--o{ chatbot_derivaciones : "usuario"
    roles {
        int id_rol PK
        varchar nombre UK
    }
    usuarios {
        int id_usuario PK
        varchar nombre
        varchar correo UK
        varchar password_hash
        int id_rol FK
        varchar telefono
        tinyint activo
        timestamp creado_en
        datetime estado_cambiado_en
        varchar fcm_token
    }
    vehiculos {
        bigint id_vehiculo PK
        varchar placa UK
        varchar marca
        varchar modelo
        int anio
        int kilometraje
        int id_cliente FK
        tinyint activo
    }
    especialidades {
        int id_especialidad PK
        varchar nombre UK
    }
    servicios {
        bigint id_servicio PK
        varchar nombre UK
        varchar descripcion
        decimal precio_base
        int duracion_minutos
        tinyint activo
        varchar categoria
        int id_especialidad FK
    }
    perfil_mecanico {
        int id_perfil PK
        int id_usuario FK, UK
        int anios_experiencia
    }
    mecanico_especialidad {
        int id_perfil PK, FK
        int id_especialidad PK, FK
    }
    codigos_recuperacion {
        bigint id_codigo PK
        int id_usuario FK
        varchar codigo_hash
        datetime expira_en
        tinyint usado
        int intentos
    }
    horario_mecanico {
        int id_horario PK
        int id_mecanico FK
        tinyint dia_semana
        time hora_inicio
        time hora_fin
    }
    citas {
        bigint id_cita PK
        varchar ticket UK
        int id_cliente FK
        int id_mecanico FK
        bigint id_vehiculo FK
        bigint id_servicio FK
        date fecha
        time hora_inicio
        time hora_fin
        varchar estado
        decimal precio
        varchar motivo_rechazo
    }
    fecha_bloqueada {
        int id_bloqueo PK
        int id_mecanico FK
        date fecha
        varchar motivo
    }
    configuracion_taller {
        int dia_semana PK
        tinyint abierto
        time hora_apertura
        time hora_cierre
    }
    feriados {
        int id_feriado PK
        date fecha UK
        varchar descripcion
    }
    bloqueos_turno {
        bigint id_bloqueo PK
        int id_cliente FK
        int id_mecanico FK
        date fecha
        time hora_inicio
        time hora_fin
        datetime expira_en
    }
    ordenes_trabajo {
        bigint id_orden PK
        bigint id_cita FK, UK
        datetime fecha_inicio
        datetime fecha_fin
        varchar diagnostico
        datetime fecha_diagnostico
        decimal costo_repuestos
    }
    checklists {
        bigint id_checklist PK
        bigint id_orden FK, UK
        datetime fecha_registro
        varchar observacion_general
    }
    checklist_items {
        bigint id_item PK
        bigint id_checklist FK
        varchar elemento
        varchar estado
        varchar observacion
    }
    deficiencias {
        bigint id_deficiencia PK
        bigint id_orden FK
        varchar categoria
        varchar severidad
        varchar descripcion
        datetime fecha_registro
    }
    materiales {
        bigint id_material PK
        varchar codigo UK
        varchar nombre
        varchar unidad
        decimal costo_unitario
        int stock_actual
        int stock_minimo
        tinyint activo
        bigint version
    }
    fotos_deficiencia {
        bigint id_foto PK
        bigint id_deficiencia FK
        varchar nombre_archivo UK
        varchar tipo_contenido
        bigint tamano_bytes
        datetime fecha_registro
    }
    presupuestos {
        bigint id_presupuesto PK
        bigint id_orden FK
        varchar descripcion
        varchar estado
        decimal total
        datetime fecha_creacion
        datetime fecha_decision
    }
    presupuesto_items {
        bigint id_item PK
        bigint id_presupuesto FK
        varchar tipo
        varchar descripcion
        int cantidad
        decimal precio_unitario
        decimal subtotal
    }
    tareas_orden {
        bigint id_tarea PK
        bigint id_orden FK
        varchar descripcion
        bit completada
        datetime fecha_creacion
        datetime fecha_completada
    }
    movimientos_inventario {
        bigint id_movimiento PK
        bigint id_material FK
        varchar tipo
        int cantidad
        decimal costo_unitario
        int stock_resultante
        varchar referencia
        bigint id_orden FK
        varchar registrado_por
        datetime fecha
    }
    solicitudes_material {
        bigint id_solicitud PK
        bigint id_orden FK
        bigint id_material FK
        int cantidad
        varchar motivo
        varchar estado
        varchar solicitado_por
        datetime fecha_solicitud
        varchar atendido_por
        datetime fecha_atencion
        varchar observacion
    }
    metodos_pago {
        int id_metodo PK
        varchar codigo UK
        varchar nombre
        tinyint en_linea
        tinyint habilitado
        int orden
    }
    pagos {
        bigint id_pago PK
        varchar codigo UK
        bigint id_orden FK
        int id_metodo FK
        varchar estado
        decimal monto
        datetime fecha
        varchar motivo_rechazo
        varchar referencia_externa
        varchar registrado_por
        varchar observacion
    }
    calificaciones {
        bigint id_calificacion PK
        bigint id_orden FK, UK
        int id_mecanico FK
        int id_cliente FK
        int estrellas
        varchar comentario
        datetime fecha
        tinyint oculto
        varchar motivo_ocultado
        varchar ocultado_por
        datetime fecha_ocultado
    }
    faq {
        int id_faq PK
        varchar pregunta
        varchar respuesta
        varchar palabras_clave
        tinyint activa
        datetime fecha_creacion
        datetime fecha_actualizacion
    }
    chatbot_mensajes {
        bigint id_mensaje PK
        varchar id_conversacion
        int id_usuario FK
        varchar emisor
        varchar texto
        varchar intencion
        datetime fecha
    }
    chatbot_derivaciones {
        bigint id_derivacion PK
        varchar id_conversacion
        int id_usuario FK
        varchar contacto
        varchar resumen
        varchar estado
        datetime fecha
        varchar nota
        varchar atendido_por
        datetime fecha_atencion
    }
```

## Reglas principales del modelo

- Un **usuario** tiene un solo **rol** (`CLIENTE`, `MECANICO` o `ADMIN`).
- Un **cliente** registra varios **vehículos**, y cada **cita** une un cliente, un mecánico, un vehículo y un servicio.
- Una **cita** genera como máximo **una orden de trabajo**, y la orden tiene un **checklist**, sus **deficiencias** con fotos, **presupuestos**, **tareas**, **pagos** y una **calificación**.
- El **kardex** (`movimientos_inventario`) registra cada entrada y salida de un **material**. Las salidas por consumo quedan ligadas a la orden.
- Los **materiales** se eliminan con **borrado lógico** (`activo = 0`) para conservar su historial.
- Las tablas `configuracion_taller`, `feriados`, `metodos_pago` y `faq` son catálogos de configuración, sin claves foráneas.
