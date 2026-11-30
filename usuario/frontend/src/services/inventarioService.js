import { apiFetch } from "./api";
import * as prueba from "./datosPrueba";

/* Inventario del almacén (T57.2). Backend de Farid (rama main, T57.1):
     GET  /admin/materials          -> todos los materiales, ordenados por nombre
          ?buscar=texto              (opcional) filtra por código o nombre
          ?soloBajoStock=true        (opcional) solo los que tienen stock ≤ mínimo (para T60.1)
     GET  /admin/materials/{id}     -> un material; 404 si no existe
     POST /admin/materials          -> crea; 201. 409 si el código ya existe
     PUT  /admin/materials/{id}     -> edita; 409 si el código lo usa otro material
   Borrado lógico (backend de Farid, PR #118):
     DELETE /admin/materials/{id}   -> 204: lo desactiva (el kardex y las órdenes antiguas lo conservan).
          404 "Material no encontrado", 409 "El material tiene solicitudes pendientes" o "El material ya fue eliminado"
     PUT  /admin/materials/{id}/reactivate -> 200 con el material; 409 "El material ya esta activo"
     GET  /admin/materials          -> por defecto solo los activos
          ?incluirInactivos=true     también los eliminados (campo activo); se usan para no repetir códigos
     El código sigue siendo único aunque el material esté eliminado. Ingresos, solicitudes y consumos sobre un
     material eliminado responden 409 "El material fue eliminado".
   Cuerpo:    { codigo, nombre, unidad, costoUnitario, stockMinimo }
   Respuesta: { idMaterial, codigo, nombre, unidad, costoUnitario, stockActual, stockMinimo, bajoStock, activo }
   Reglas del backend: código único (lo guarda en mayúsculas, máx. 30), nombre máx. 100,
   unidad de texto libre (la guarda en minúsculas, máx. 20), costo ≥ 0 (2 decimales), stock mínimo entero ≥ 0.
   Ingresos y kardex (T58.1):
     POST /admin/materials/{id}/entries { cantidad (1 a 100000), costoUnitario (opcional, ≥ 0: actualiza el costo
          del material), referencia (opcional, máx. 200) } -> el movimiento de ENTRADA; la fecha la pone el servidor
     GET  /admin/materials/{id}/kardex -> movimientos del material, del más antiguo al más nuevo
     Movimiento: { idMovimiento, idMaterial, codigoMaterial, tipo ENTRADA|SALIDA, cantidad, costoUnitario,
                   stockResultante, referencia, idOrden, registradoPor, fecha }
   Bandeja de solicitudes de repuestos (T59.1):
     GET /admin/material-requests[?estado=PENDIENTE|APROBADA|RECHAZADA] -> sin filtro: de la más nueva a la más
          antigua; con estado: de la más antigua a la más nueva (orden de atención)
     PUT /admin/material-requests/{id}/decision { decision APROBADA|RECHAZADA, observacion (opcional, máx. 200) }
          Al aprobar se registra la SALIDA en el kardex y se suma al costo de la orden.
          409 si ya fue atendida, si la orden ya no está activa o si no hay stock suficiente.
     Solicitud: { idSolicitud, idOrden, idMaterial, codigoMaterial, nombreMaterial, cantidad, stockDisponible, motivo,
                  estado, solicitadoPor, fechaSolicitud, atendidoPor, fechaAtencion, observacion }
   Un material nuevo empieza con stock 0: el stock solo cambia con el kardex
   (ingresos T58, salidas por solicitudes aprobadas T59 y consumo en la orden T51).
   Con VITE_DATOS_PRUEBA=true todo sale de datosPrueba.js. */

export const MAX_CODIGO = 30;
export const MAX_NOMBRE = 100;

// Unidades que ofrece el formulario: lo que se guarda (singular) y su plural
export const UNIDADES = [
  ["unidad", "unidades"],
  ["juego", "juegos"],
  ["litro", "litros"],
  ["galón", "galones"],
  ["kit", "kits"],
  ["metro", "metros"],
];

const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

// La unidad llega como texto libre ("unidad", "GALON", "caja"): se muestra en singular o plural
export function textoUnidad(unidad, cantidad = 2) {
  const u = String(unidad ?? "").trim().toLowerCase() || "unidad";
  const conocida = UNIDADES.find(([uno]) => sinTildes(uno) === sinTildes(u));
  if (conocida) return cantidad === 1 ? conocida[0] : conocida[1];
  if (cantidad === 1) return u;
  return /[aeiouáéó]$/.test(u) ? `${u}s` : `${u}es`;
}

// Unidad tal como se elige en el formulario ("GALON" o "galon" -> "galón")
export function unidadDelFormulario(unidad) {
  const u = String(unidad ?? "").trim().toLowerCase();
  return UNIDADES.find(([uno]) => sinTildes(uno) === sinTildes(u))?.[0] ?? u;
}

// "fre-001 " -> "FRE-001"
export const normalizarCodigo = (codigo) => String(codigo ?? "").trim().toUpperCase();

/* ---------- Código automático por categoría ----------
   El código se arma con el prefijo de la categoría y el siguiente número libre: FIL-001, FIL-002, LUB-001…
   El backend solo exige que sea único; la categoría no se guarda aparte: se reconoce por el prefijo. */

export const CATEGORIAS_MATERIAL = [
  { prefijo: "FIL", nombre: "Filtros", palabras: ["filtro"] },
  { prefijo: "LUB", nombre: "Aceites y fluidos", palabras: ["aceite", "lubricante", "grasa", "liquido", "refrigerante", "atf", "dot", "aditivo", "hidrolina"] },
  { prefijo: "FRE", nombre: "Frenos", palabras: ["freno", "pastilla", "zapata", "disco", "tambor", "caliper", "balata"] },
  { prefijo: "SUS", nombre: "Suspensión y dirección", palabras: ["amortiguador", "rotula", "terminal", "muelle", "resorte", "buje", "barra", "direccion", "suspension", "espiral"] },
  { prefijo: "MOT", nombre: "Motor y encendido", palabras: ["bujia", "distribucion", "correa", "faja", "empaquetadura", "junta", "bobina", "inyector", "bomba", "motor", "embrague", "valvula", "piston", "termostato"] },
  { prefijo: "ELE", nombre: "Eléctrico y baterías", palabras: ["bateria", "foco", "fusible", "alternador", "arrancador", "sensor", "cable", "rele", "luz", "faro"] },
  { prefijo: "NEU", nombre: "Llantas y neumáticos", palabras: ["llanta", "neumatico", "camara", "valvula de aire", "aro"] },
  { prefijo: "CAR", nombre: "Carrocería y accesorios", palabras: ["plumilla", "espejo", "parachoque", "moldura", "tapiz", "alfombra", "manija", "chapa"] },
  { prefijo: "INS", nombre: "Insumos de taller", palabras: ["limpiador", "desengrasante", "silicona", "cinta", "trapo", "guante", "adhesivo", "pegamento", "lija", "spray", "shampoo", "cera"] },
  { prefijo: "REP", nombre: "Repuestos varios", palabras: [] },
];

const enMinusculasSinTildes = (s) => sinTildes(String(s ?? "").toLowerCase());

// "FIL-004" -> { prefijo: "FIL", nombre: "Filtros" }; null si el prefijo no es de una categoría conocida
export const categoriaDeCodigo = (codigo) =>
  CATEGORIAS_MATERIAL.find((c) => normalizarCodigo(codigo).startsWith(`${c.prefijo}-`)) ?? null;

// Siguiente código libre de la categoría: con FIL-001…FIL-004 usados -> "FIL-005"
export function siguienteCodigo(prefijo, codigosUsados = []) {
  const patron = new RegExp(`^${prefijo}-(\\d+)$`);
  const mayor = codigosUsados.reduce((max, c) => {
    const m = normalizarCodigo(c).match(patron);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
  return `${prefijo}-${String(mayor + 1).padStart(3, "0")}`;
}

// Categoría sugerida por el nombre ("Pastillas de freno traseras" -> FRE); null si no se reconoce
export function sugerirCategoria(nombre) {
  const texto = enMinusculasSinTildes(nombre);
  if (texto.trim().length < 3) return null;
  return CATEGORIAS_MATERIAL.find((c) => c.palabras.some((p) => texto.includes(p))) ?? null;
}

const numero = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};

function normalizarMaterial(m = {}) {
  const stockActual = numero(m.stockActual ?? m.stock);
  const stockMinimo = numero(m.stockMinimo);
  return {
    id: m.idMaterial ?? m.id,
    codigo: normalizarCodigo(m.codigo),
    nombre: m.nombre ?? "",
    unidad: unidadDelFormulario(m.unidad) || "unidad",
    costoUnitario: numero(m.costoUnitario ?? m.costo),
    stockActual,
    stockMinimo,
    bajoStock: m.bajoStock ?? stockActual <= stockMinimo,
    activo: m.activo !== false,
  };
}

const aLista = (datos) => (Array.isArray(datos) ? datos : datos?.contenido ?? datos?.content ?? []);

// incluirInactivos: también los eliminados (activo = false); sin el parámetro solo vienen los activos
export async function listarMateriales({ incluirInactivos = false } = {}) {
  try {
    const datos = prueba.DATOS_PRUEBA
      ? await prueba.listarMateriales(incluirInactivos)
      : await apiFetch(`/admin/materials${incluirInactivos ? "?incluirInactivos=true" : ""}`);
    const lista = aLista(datos).map(normalizarMaterial);
    return incluirInactivos ? lista : lista.filter((m) => m.activo);
  } catch (e) {
    if (e.status === 404 || e.status === 405) {
      throw new Error("El servidor todavía no tiene el inventario (falta GET /admin/materials del backend).", {
        cause: e,
      });
    }
    throw e;
  }
}

export async function crearMaterial(material) {
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.crearMaterial(material)
    : await apiFetch("/admin/materials", { metodo: "POST", cuerpo: material });
  return normalizarMaterial({ stockActual: 0, ...material, ...datos });
}

export async function editarMaterial(id, material) {
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.editarMaterial(id, material)
    : await apiFetch(`/admin/materials/${id}`, { metodo: "PUT", cuerpo: material });
  return normalizarMaterial({ idMaterial: id, ...material, ...datos });
}

// Mensajes del backend explicados para el administrador
function errorBorrado(e) {
  const texto = String(e.message ?? "").toLowerCase();
  if (e.status === 405 || e.status === 501) {
    return new Error("El servidor no permite eliminar ni restaurar materiales: actualiza el backend a la versión de main.", { cause: e });
  }
  if (e.status === 409 && texto.includes("solicitudes pendientes")) {
    return Object.assign(
      new Error("Tiene solicitudes de repuestos pendientes. Apruébalas o recházalas en «Solicitudes de repuestos» y vuelve a intentarlo.", { cause: e }),
      { status: 409, pendientes: true },
    );
  }
  return e;
}

export async function eliminarMaterial(id) {
  try {
    if (prueba.DATOS_PRUEBA) await prueba.eliminarMaterial(id);
    else await apiFetch(`/admin/materials/${id}`, { metodo: "DELETE" });
  } catch (e) {
    throw errorBorrado(e);
  }
}

// Devuelve al inventario un material eliminado (con el stock que tenía)
export async function reactivarMaterial(id) {
  try {
    const datos = prueba.DATOS_PRUEBA
      ? await prueba.reactivarMaterial(id)
      : await apiFetch(`/admin/materials/${id}/reactivate`, { metodo: "PUT" });
    return normalizarMaterial({ ...datos, activo: true });
  } catch (e) {
    throw errorBorrado(e);
  }
}

/* ---------- Ingresos de mercadería y kardex (T58.2) ---------- */

export const MAX_REFERENCIA = 200;
export const MAX_CANTIDAD_INGRESO = 100000;

function normalizarMovimiento(m = {}) {
  return {
    id: m.idMovimiento ?? m.id,
    tipo: String(m.tipo ?? "").toUpperCase() === "SALIDA" ? "SALIDA" : "ENTRADA",
    cantidad: numero(m.cantidad),
    costoUnitario: numero(m.costoUnitario),
    stockResultante: numero(m.stockResultante),
    referencia: m.referencia ?? "",
    idOrden: m.idOrden ?? null,
    registradoPor: m.registradoPor ?? "",
    fecha: m.fecha ?? "",
  };
}

// Proveedor, documento y fecha de recepción van en la referencia (el backend no tiene campos propios)
export function armarReferencia({ proveedor, documento, fechaRecepcion, hoy }) {
  return [
    proveedor.trim() && `Proveedor: ${proveedor.trim()}`,
    documento.trim() && `Doc.: ${documento.trim()}`,
    fechaRecepcion && fechaRecepcion !== hoy && `Recibido el ${fechaRecepcion.split("-").reverse().join("/")}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export async function registrarIngreso(idMaterial, { cantidad, costoUnitario, referencia }) {
  const cuerpo = { cantidad: Number(cantidad), referencia: referencia || null };
  if (costoUnitario !== null && costoUnitario !== undefined) cuerpo.costoUnitario = Number(costoUnitario);
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.registrarIngreso(idMaterial, cuerpo)
    : await apiFetch(`/admin/materials/${idMaterial}/entries`, { metodo: "POST", cuerpo });
  return normalizarMovimiento(datos);
}

// Del más nuevo al más antiguo
export async function obtenerKardex(idMaterial) {
  const datos = prueba.DATOS_PRUEBA ? await prueba.obtenerKardex(idMaterial) : await apiFetch(`/admin/materials/${idMaterial}/kardex`);
  return (Array.isArray(datos) ? datos : []).map(normalizarMovimiento).reverse();
}

/* ---------- Bandeja de solicitudes de repuestos (T59.2) ---------- */

export const MAX_OBSERVACION = 200;
export const ESTADOS_SOLICITUD = { PENDIENTE: "Pendiente", APROBADA: "Aprobada", RECHAZADA: "Rechazada" };

function normalizarSolicitud(s = {}) {
  const estado = String(s.estado ?? "").toUpperCase();
  return {
    id: s.idSolicitud ?? s.id,
    idOrden: s.idOrden ?? null,
    idMaterial: s.idMaterial,
    codigo: normalizarCodigo(s.codigoMaterial),
    nombre: s.nombreMaterial ?? "",
    cantidad: numero(s.cantidad),
    stockDisponible: numero(s.stockDisponible),
    motivo: s.motivo ?? "",
    estado: ESTADOS_SOLICITUD[estado] ? estado : "PENDIENTE",
    solicitadoPor: s.solicitadoPor ?? "",
    fechaSolicitud: s.fechaSolicitud ?? "",
    atendidoPor: s.atendidoPor ?? "",
    fechaAtencion: s.fechaAtencion ?? "",
    observacion: s.observacion ?? "",
  };
}

// estado = "" para todas
export async function listarSolicitudesAlmacen(estado = "") {
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.listarSolicitudesAlmacen(estado)
    : await apiFetch(`/admin/material-requests${estado ? `?estado=${estado}` : ""}`);
  return (Array.isArray(datos) ? datos : []).map(normalizarSolicitud);
}

export async function decidirSolicitud(id, decision, observacion = "") {
  const cuerpo = { decision, observacion: observacion.trim() || null };
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.decidirSolicitud(id, cuerpo)
    : await apiFetch(`/admin/material-requests/${id}/decision`, { metodo: "PUT", cuerpo });
  return normalizarSolicitud(datos);
}

/* ---------- Alertas de stock mínimo (T60.1) ---------- */

// Un material está en alerta cuando su stock llegó al mínimo (stock ≤ mínimo): el backend lo marca con bajoStock
export const enAlerta = (m) => m.bajoStock;

export async function contarAlertasStock() {
  const materiales = await listarMateriales();
  return materiales.filter(enAlerta).length;
}

// Avisa a otras partes del panel (menú, resumen) que el stock cambió
export const EVENTO_STOCK = "autosmart:stock";
export const avisarCambioStock = () => window.dispatchEvent(new Event(EVENTO_STOCK));

// "2026-11-09T22:05:13" -> "09/11/2026 22:05"
export const fechaHora = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)} ${f.slice(11, 16)}` : "—");

// Formatos
const SOLES = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const CANTIDAD = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
export const formatoSoles = (n) => SOLES.format(n);
export const formatoCantidad = (n) => CANTIDAD.format(n);
