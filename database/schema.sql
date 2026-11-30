-- AutoSmart: esquema de base de datos (Sprint 1)

CREATE DATABASE IF NOT EXISTS autosmart_db;
USE autosmart_db;

-- ---------- Roles y usuarios ----------

CREATE TABLE IF NOT EXISTS roles (
    id_rol INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL
);

INSERT IGNORE INTO roles (nombre) VALUES ('CLIENTE'), ('MECANICO'), ('ADMIN');

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    id_rol INT,
    telefono VARCHAR(15),
    activo TINYINT(1) NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado_cambiado_en DATETIME NULL,   -- ultimo cambio de estado activo/inactivo (TEC2.4)
    fcm_token VARCHAR(255) NULL,        -- token del celular para notificaciones push (T54.1)
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol)
);

-- ---------- Vehiculos (T06.1, T08.1, T09.1) ----------

CREATE TABLE IF NOT EXISTS vehiculos (
    id_vehiculo BIGINT AUTO_INCREMENT PRIMARY KEY,
    placa VARCHAR(15) UNIQUE NOT NULL,
    marca VARCHAR(50) NOT NULL,
    modelo VARCHAR(50) NOT NULL,
    anio INT NOT NULL,
    kilometraje INT DEFAULT 0,
    id_cliente INT,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    FOREIGN KEY (id_cliente) REFERENCES usuarios(id_usuario)
);


-- ---------- Perfil profesional del mecanico (T13.1) ----------

CREATE TABLE IF NOT EXISTS especialidades (
    id_especialidad INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(60) UNIQUE NOT NULL
);


-- ---------- Catalogo de servicios (T18.1, T19.1, T10.1) ----------

CREATE TABLE IF NOT EXISTS servicios (
    id_servicio BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL,
    descripcion VARCHAR(500),
    precio_base DECIMAL(10,2) NOT NULL,
    duracion_minutos INT NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    categoria VARCHAR(15) NOT NULL DEFAULT 'PREVENTIVO',
    id_especialidad INT NULL,   
    FOREIGN KEY (id_especialidad) REFERENCES especialidades(id_especialidad) 
);


CREATE TABLE IF NOT EXISTS perfil_mecanico (
    id_perfil INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT UNIQUE NOT NULL,
    anios_experiencia INT NOT NULL DEFAULT 0,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE IF NOT EXISTS mecanico_especialidad (
    id_perfil INT NOT NULL,
    id_especialidad INT NOT NULL,
    PRIMARY KEY (id_perfil, id_especialidad),
    FOREIGN KEY (id_perfil) REFERENCES perfil_mecanico(id_perfil),
    FOREIGN KEY (id_especialidad) REFERENCES especialidades(id_especialidad)
);

-- ---------- Recuperacion de contrasena (T04.1) ----------

CREATE TABLE IF NOT EXISTS codigos_recuperacion (
    id_codigo BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    codigo_hash VARCHAR(100) NOT NULL,
    expira_en DATETIME NOT NULL,
    usado TINYINT(1) NOT NULL DEFAULT 0,
    intentos INT NOT NULL DEFAULT 0,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

-- ---------- Horario semanal del mecanico (T21.1) ----------

CREATE TABLE IF NOT EXISTS horario_mecanico (
    id_horario INT AUTO_INCREMENT PRIMARY KEY,
    id_mecanico INT NOT NULL,
    dia_semana TINYINT NOT NULL,          
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    FOREIGN KEY (id_mecanico) REFERENCES usuarios(id_usuario)
);

-- ---------- Citas (T23.1; la logica de reserva llega en T26.1) ----------

USE autosmart_db;

CREATE TABLE IF NOT EXISTS citas (
    id_cita BIGINT AUTO_INCREMENT PRIMARY KEY,
    ticket VARCHAR(20) UNIQUE NOT NULL,
    id_cliente INT NOT NULL,
    id_mecanico INT NOT NULL,
    id_vehiculo BIGINT NOT NULL,
    id_servicio BIGINT NOT NULL,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',   -- PENDIENTE, CONFIRMADA, RECHAZADA, CANCELADA, EN_PROCESO, ESPERA_APROBACION, FINALIZADA
    precio DECIMAL(10,2) NOT NULL,
    motivo_rechazo VARCHAR(300) NULL,   
    FOREIGN KEY (id_cliente) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_mecanico) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_vehiculo) REFERENCES vehiculos(id_vehiculo),
    FOREIGN KEY (id_servicio) REFERENCES servicios(id_servicio)
);

-- ---------- Fechas bloqueadas del mecanico (T22.1) ----------

CREATE TABLE IF NOT EXISTS fecha_bloqueada (
    id_bloqueo INT AUTO_INCREMENT PRIMARY KEY,
    id_mecanico INT NOT NULL,
    fecha DATE NOT NULL,
    motivo VARCHAR(200),
    UNIQUE KEY uk_mecanico_fecha (id_mecanico, fecha),
    FOREIGN KEY (id_mecanico) REFERENCES usuarios(id_usuario)
);
-- ---------- Horario del taller y feriados (T40.1) ----------

CREATE TABLE IF NOT EXISTS configuracion_taller (
    dia_semana INT PRIMARY KEY,           -- 1 = lunes ... 7 = domingo
    abierto TINYINT(1) NOT NULL,
    hora_apertura TIME NOT NULL,
    hora_cierre TIME NOT NULL
);

CREATE TABLE IF NOT EXISTS feriados (
    id_feriado INT AUTO_INCREMENT PRIMARY KEY,
    fecha DATE UNIQUE NOT NULL,
    descripcion VARCHAR(100) NOT NULL
);

-- ---------- Bloqueo temporal de turnos (T33.1) ----------

CREATE TABLE IF NOT EXISTS bloqueos_turno (
    id_bloqueo BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_cliente INT NOT NULL,
    id_mecanico INT NOT NULL,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    expira_en DATETIME NOT NULL,   -- vence 10 minutos despues de crearse
    FOREIGN KEY (id_cliente) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_mecanico) REFERENCES usuarios(id_usuario)
);

-- ---------- Orden de trabajo (T41.1) ----------

CREATE TABLE IF NOT EXISTS ordenes_trabajo (
    id_orden BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_cita BIGINT UNIQUE NOT NULL,
    fecha_inicio DATETIME NOT NULL,
    fecha_fin DATETIME NULL,                       -- se llena al finalizar (T52.1)
    diagnostico VARCHAR(2000) NULL,                -- diagnostico tecnico (T45.1)
    fecha_diagnostico DATETIME NULL,               -- cuando se registro el diagnostico (T45.1)
    costo_repuestos DECIMAL(10,2) NOT NULL DEFAULT 0,  -- suma de repuestos consumidos (T51.1)
    FOREIGN KEY (id_cita) REFERENCES citas(id_cita)
);
-- ---------- Checklist de recepcion (T42.1) ----------

CREATE TABLE IF NOT EXISTS checklists (
    id_checklist BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT UNIQUE NOT NULL,
    fecha_registro DATETIME NOT NULL,
    observacion_general VARCHAR(300) NULL,
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden)
);

CREATE TABLE IF NOT EXISTS checklist_items (
    id_item BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_checklist BIGINT NOT NULL,
    elemento VARCHAR(20) NOT NULL,     -- LUCES, FRENOS, NEUMATICOS, FLUIDOS, CARROCERIA
    estado VARCHAR(10) NOT NULL,       -- OK, OBSERVADO
    observacion VARCHAR(300) NULL,
    UNIQUE (id_checklist, elemento),
    FOREIGN KEY (id_checklist) REFERENCES checklists(id_checklist)
);

-- ---------- Deficiencias de la inspeccion (T43.1) ----------

CREATE TABLE IF NOT EXISTS deficiencias (
    id_deficiencia BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT NOT NULL,
    categoria VARCHAR(20) NOT NULL,    -- MOTOR, FRENOS, SUSPENSION, ELECTRICO, NEUMATICOS, CARROCERIA, FLUIDOS, OTRO
    severidad VARCHAR(10) NOT NULL,    -- LEVE, MODERADA, CRITICA
    descripcion VARCHAR(500) NOT NULL,
    fecha_registro DATETIME NOT NULL,
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden)
);

-- ---------- Inventario: materiales y repuestos (T57.1) ----------

CREATE TABLE IF NOT EXISTS materiales (
    id_material BIGINT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(30) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    unidad VARCHAR(20) NOT NULL,            -- unidad, litro, juego, ...
    costo_unitario DECIMAL(10,2) NOT NULL,  -- >= 0
    stock_actual INT NOT NULL DEFAULT 0,    -- solo cambia con el kardex (T58.1)
    stock_minimo INT NOT NULL,              -- alerta de stock bajo (T60.1)
    activo TINYINT(1) NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 0       -- control de concurrencia (@Version)
);

ALTER TABLE materiales ADD COLUMN IF NOT EXISTS activo TINYINT(1) NOT NULL DEFAULT 1 AFTER stock_minimo;

-- ---------- Fotos de las deficiencias (T44.1) ----------

CREATE TABLE IF NOT EXISTS fotos_deficiencia (
    id_foto BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_deficiencia BIGINT NOT NULL,
    nombre_archivo VARCHAR(100) UNIQUE NOT NULL,   -- nombre generado (UUID); la imagen vive en la carpeta del servidor
    tipo_contenido VARCHAR(20) NOT NULL,           -- image/jpeg o image/png
    tamano_bytes BIGINT NOT NULL,                  -- maximo 5 MB
    fecha_registro DATETIME NOT NULL,
    FOREIGN KEY (id_deficiencia) REFERENCES deficiencias(id_deficiencia)
);

-- ---------- Presupuesto de reparaciones adicionales (T46.1) ----------

CREATE TABLE IF NOT EXISTS presupuestos (
    id_presupuesto BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT NOT NULL,
    descripcion VARCHAR(500) NOT NULL,
    estado VARCHAR(10) NOT NULL DEFAULT 'PENDIENTE',   -- PENDIENTE, APROBADO, RECHAZADO
    total DECIMAL(10,2) NOT NULL,
    fecha_creacion DATETIME NOT NULL,
    fecha_decision DATETIME NULL,                      -- se llena al aprobar o rechazar (T48.1)
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden)
);

CREATE TABLE IF NOT EXISTS presupuesto_items (
    id_item BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_presupuesto BIGINT NOT NULL,
    tipo VARCHAR(10) NOT NULL,                         -- MANO_OBRA, REPUESTO
    descripcion VARCHAR(200) NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (id_presupuesto) REFERENCES presupuestos(id_presupuesto)
);

-- ---------- Tareas de la orden con avance (T49.1) ----------

CREATE TABLE IF NOT EXISTS tareas_orden (
    id_tarea BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT NOT NULL,
    descripcion VARCHAR(200) NOT NULL,
    completada BIT NOT NULL DEFAULT 0,
    fecha_creacion DATETIME NOT NULL,
    fecha_completada DATETIME NULL,
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden)
);

-- ---------- Kardex: movimientos de inventario (T58.1) ----------

CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id_movimiento BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_material BIGINT NOT NULL,
    tipo VARCHAR(10) NOT NULL,              -- ENTRADA, SALIDA
    cantidad INT NOT NULL,
    costo_unitario DECIMAL(10,2) NOT NULL,
    stock_resultante INT NOT NULL,          -- stock del material despues del movimiento
    referencia VARCHAR(200) NULL,           -- factura, guia, motivo
    id_orden BIGINT NULL,                   -- salidas por consumo en una orden (T51.1)
    registrado_por VARCHAR(100) NOT NULL,   -- correo de quien registra
    fecha DATETIME NOT NULL,
    FOREIGN KEY (id_material) REFERENCES materiales(id_material),
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden)
);

-- ---------- Solicitudes de repuestos del mecanico (T50.1) ----------

CREATE TABLE IF NOT EXISTS solicitudes_material (
    id_solicitud BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT NOT NULL,
    id_material BIGINT NOT NULL,
    cantidad INT NOT NULL,
    motivo VARCHAR(200) NULL,
    estado VARCHAR(10) NOT NULL DEFAULT 'PENDIENTE',   -- PENDIENTE, APROBADA, RECHAZADA
    solicitado_por VARCHAR(100) NOT NULL,              -- correo del mecanico
    fecha_solicitud DATETIME NOT NULL,
    atendido_por VARCHAR(100) NULL,                    -- correo del admin (T59.1)
    fecha_atencion DATETIME NULL,
    observacion VARCHAR(200) NULL,
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden),
    FOREIGN KEY (id_material) REFERENCES materiales(id_material)
);

-- ---------- Metodos de pago (T62.1) ----------

CREATE TABLE IF NOT EXISTS metodos_pago (
    id_metodo INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,         -- TARJETA, YAPE_PLIN, EFECTIVO
    nombre VARCHAR(60) NOT NULL,
    en_linea TINYINT(1) NOT NULL DEFAULT 1,     -- 1 = se paga desde la app o la web; 0 = en el taller
    habilitado TINYINT(1) NOT NULL DEFAULT 1,   -- 0 = no se muestra al cliente
    orden INT NOT NULL DEFAULT 0                -- orden en que se muestran
);

INSERT IGNORE INTO metodos_pago (codigo, nombre, en_linea, habilitado, orden) VALUES
    ('TARJETA', 'Tarjeta de crédito o débito', 1, 1, 1),
    ('YAPE_PLIN', 'Yape / Plin', 1, 1, 2),
    ('EFECTIVO', 'Efectivo en el taller', 0, 1, 3);

CREATE TABLE IF NOT EXISTS pagos (
    id_pago BIGINT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    id_orden BIGINT NOT NULL,
    id_metodo INT NOT NULL,
    estado VARCHAR(10) NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    fecha DATETIME NOT NULL,
    motivo_rechazo VARCHAR(200) NULL,
    referencia_externa VARCHAR(100) NULL,
    registrado_por VARCHAR(100) NULL,
    observacion VARCHAR(200) NULL,
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden),
    FOREIGN KEY (id_metodo) REFERENCES metodos_pago(id_metodo)
);

CREATE TABLE IF NOT EXISTS calificaciones (
    id_calificacion BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_orden BIGINT NOT NULL UNIQUE,
    id_mecanico INT NOT NULL,
    id_cliente INT NOT NULL,
    estrellas INT NOT NULL,
    comentario VARCHAR(500) NULL,
    fecha DATETIME NOT NULL,
    oculto TINYINT(1) NOT NULL DEFAULT 0,
    motivo_ocultado VARCHAR(200) NULL,
    ocultado_por VARCHAR(100) NULL,
    fecha_ocultado DATETIME NULL,
    CHECK (estrellas BETWEEN 1 AND 5),
    FOREIGN KEY (id_orden) REFERENCES ordenes_trabajo(id_orden),
    FOREIGN KEY (id_mecanico) REFERENCES usuarios(id_usuario),
    FOREIGN KEY (id_cliente) REFERENCES usuarios(id_usuario)
);

CREATE TABLE IF NOT EXISTS faq (
    id_faq INT AUTO_INCREMENT PRIMARY KEY,
    pregunta VARCHAR(255) NOT NULL,
    respuesta VARCHAR(1000) NOT NULL,
    palabras_clave VARCHAR(255) NULL,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    fecha_creacion DATETIME NOT NULL,
    fecha_actualizacion DATETIME NULL
);

INSERT INTO faq (pregunta, respuesta, palabras_clave, activa, fecha_creacion)
SELECT t.* FROM (
    SELECT '¿Aceptan Yape o Plin?' AS pregunta,
           'Sí. Puedes pagar con Yape o Plin desde la app, además de tarjeta o en efectivo en el taller.' AS respuesta,
           'yape, plin, pago, pagar' AS palabras_clave, 1 AS activa, NOW() AS fecha_creacion
    UNION ALL SELECT '¿Los trabajos tienen garantía?',
           'Sí. Todos nuestros servicios tienen 30 días de garantía en mano de obra.',
           'garantia, garantía, reclamo', 1, NOW()
    UNION ALL SELECT '¿Me avisan antes de hacer un trabajo adicional?',
           'Sí. Si el mecánico encuentra algo extra, te enviamos un presupuesto y solo se hace si lo apruebas desde la app.',
           'adicional, presupuesto, extra, aprobar', 1, NOW()
    UNION ALL SELECT '¿Dónde descargo mi comprobante?',
           'Cuando pagas, puedes descargar tu comprobante en PDF desde el detalle de tu servicio.',
           'comprobante, boleta, recibo, factura', 1, NOW()
) t
WHERE NOT EXISTS (SELECT 1 FROM faq);

CREATE TABLE IF NOT EXISTS chatbot_mensajes (
    id_mensaje BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_conversacion VARCHAR(36) NOT NULL,
    id_usuario INT NULL,
    emisor VARCHAR(10) NOT NULL,
    texto VARCHAR(1000) NOT NULL,
    intencion VARCHAR(30) NULL,
    fecha DATETIME NOT NULL,
    INDEX idx_chatbot_conversacion (id_conversacion),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);

CREATE TABLE IF NOT EXISTS chatbot_derivaciones (
    id_derivacion BIGINT AUTO_INCREMENT PRIMARY KEY,
    id_conversacion VARCHAR(36) NOT NULL,
    id_usuario INT NULL,
    contacto VARCHAR(120) NULL,
    resumen VARCHAR(2000) NOT NULL,
    estado VARCHAR(10) NOT NULL DEFAULT 'PENDIENTE',
    fecha DATETIME NOT NULL,
    nota VARCHAR(500) NULL,
    atendido_por VARCHAR(100) NULL,
    fecha_atencion DATETIME NULL,
    INDEX idx_derivacion_conversacion (id_conversacion),
    INDEX idx_derivacion_estado (estado),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario)
);
