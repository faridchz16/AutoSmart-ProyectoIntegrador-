import { apiFetch } from "./api";
import * as prueba from "./datosPrueba";

/* Horarios del mecánico (T21.2) – backend de Farid (T21.1, rama main):
     GET    /mechanics/me/schedule        -> [{ idHorario, diaSemana, horaInicio, horaFin }]
     POST   /mechanics/me/schedule        { diaSemana, horaInicio, horaFin }
     PUT    /mechanics/me/schedule/{id}   { diaSemana, horaInicio, horaFin }
     DELETE /mechanics/me/schedule/{id}
     PUT    /mechanics/me/schedule/week   [{ diaSemana, horaInicio, horaFin }] -> reemplaza TODA la semana en una sola
            transacción y responde 200 con la lista ordenada (cada tramo con su idHorario). Si dos tramos se cruzan
            responde 409 y no cambia nada; 400 si un tramo está incompleto, el día no es 1-7 o el fin no es posterior
            al inicio. Los tramos seguidos (08:00–13:00 y 13:00–18:00) sí se permiten. Con [] borra todo el horario.
   diaSemana: 1 = lunes … 7 = domingo. Horas en formato "HH:mm".
   El backend rechaza rangos con fin <= inicio (400) y rangos que se cruzan el mismo día (409). */

const RUTA = "/mechanics/me/schedule";

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

// "08:00:00" o "08:00" -> "08:00"
const hora = (h) => String(h ?? "").slice(0, 5);

function normalizar(h = {}) {
  return {
    id: h.idHorario ?? h.id,
    diaSemana: Number(h.diaSemana),
    horaInicio: hora(h.horaInicio),
    horaFin: hora(h.horaFin),
  };
}

const ordenar = (lista) =>
  [...lista].sort((a, b) => a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio));

export async function listarHorarios() {
  const datos = prueba.DATOS_PRUEBA ? await prueba.listarHorarios() : await apiFetch(RUTA);
  return ordenar((Array.isArray(datos) ? datos : []).map(normalizar));
}

export async function crearHorario(horario) {
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.crearHorario(horario)
    : await apiFetch(RUTA, { metodo: "POST", cuerpo: horario });
  return normalizar(datos);
}

export async function editarHorario(id, horario) {
  const datos = prueba.DATOS_PRUEBA
    ? await prueba.editarHorario(id, horario)
    : await apiFetch(`${RUTA}/${id}`, { metodo: "PUT", cuerpo: horario });
  return normalizar({ idHorario: id, ...horario, ...datos });
}

export async function eliminarHorario(id) {
  if (prueba.DATOS_PRUEBA) return prueba.eliminarHorario(id);
  await apiFetch(`${RUTA}/${id}`, { metodo: "DELETE" });
}

// Minutos entre dos horas "HH:mm"
export function duracionMinutos(inicio, fin) {
  const [h1, m1] = inicio.split(":").map(Number);
  const [h2, m2] = fin.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
}

export function formatoHoras(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/* ---------- Horario semanal en un solo paso ----------
   El mecánico elige los días y los tramos (p. ej., 08:00–13:00 y 14:00–18:00) y se guarda toda la semana de una
   vez con PUT /mechanics/me/schedule/week: o se guarda todo o no cambia nada. */

export const MAX_TRAMOS = 4;
export const PLANTILLAS = [
  { nombre: "Lun a Vie · 8:00 a 17:00", dias: [1, 2, 3, 4, 5], tramos: [["08:00", "17:00"]] },
  { nombre: "Lun a Vie · mañana y tarde", dias: [1, 2, 3, 4, 5], tramos: [["08:00", "13:00"], ["14:00", "18:00"]] },
  { nombre: "Lun a Sáb · mañana y tarde", dias: [1, 2, 3, 4, 5, 6], tramos: [["08:00", "13:00"], ["14:00", "18:00"]] },
  { nombre: "Lun a Sáb · solo mañana", dias: [1, 2, 3, 4, 5, 6], tramos: [["08:00", "13:00"]] },
];

// Errores de los tramos (índice -> mensaje) y error general; vacío si todo está bien
export function validarTramos(tramos) {
  const errores = {};
  tramos.forEach(([ini, fin], i) => {
    if (!ini || !fin) errores[i] = "Completa la hora de inicio y de fin.";
    else if (duracionMinutos(ini, fin) <= 0) errores[i] = "La hora de fin debe ser posterior a la de inicio.";
    else if (duracionMinutos(ini, fin) < 30) errores[i] = "Cada tramo debe durar al menos 30 minutos.";
  });
  const ordenados = tramos.map((t, i) => [...t, i]).filter(([ini, fin]) => ini && fin).sort((a, b) => a[0].localeCompare(b[0]));
  for (let k = 1; k < ordenados.length; k++) {
    if (ordenados[k][0] < ordenados[k - 1][1]) errores[ordenados[k][2]] = errores[ordenados[k][2]] ?? "Se cruza con otro tramo.";
  }
  return errores;
}

// Cambios respecto al horario actual (para el resumen: cuántos rangos se agregan y cuántos se quitan).
// liberarOtros: los días no elegidos quedan libres (se quitan sus rangos)
export function planSemana(actuales, dias, tramos, liberarOtros = true) {
  const deseado = [...tramos].sort((a, b) => a[0].localeCompare(b[0]));
  const borrar = [];
  const crear = [];
  for (let d = 1; d <= 7; d++) {
    const delDia = actuales.filter((h) => h.diaSemana === d);
    if (!dias.includes(d)) {
      if (liberarOtros) borrar.push(...delDia);
      continue;
    }
    const iguales = (h, [ini, fin]) => h.horaInicio === ini && h.horaFin === fin;
    borrar.push(...delDia.filter((h) => !deseado.some((t) => iguales(h, t))));
    deseado.filter((t) => !delDia.some((h) => iguales(h, t))).forEach(([horaInicio, horaFin]) => crear.push({ diaSemana: d, horaInicio, horaFin }));
  }
  return { borrar, crear };
}

// La semana completa que se envía: los tramos en los días elegidos y, si no se liberan, los rangos actuales de los demás días
export function semanaFinal(actuales, dias, tramos, liberarOtros = true) {
  const semana = [];
  for (let d = 1; d <= 7; d++) {
    if (dias.includes(d)) tramos.forEach(([horaInicio, horaFin]) => semana.push({ diaSemana: d, horaInicio, horaFin }));
    else if (!liberarOtros)
      actuales.filter((h) => h.diaSemana === d).forEach(({ horaInicio, horaFin }) => semana.push({ diaSemana: d, horaInicio, horaFin }));
  }
  return ordenar(semana);
}

// Reemplaza toda la semana; devuelve el horario guardado. Nunca envía una semana vacía (borraría todo el horario).
export async function guardarSemana(semana) {
  if (!semana.length) throw new Error("Agrega al menos un día con horario de atención.");
  try {
    const datos = prueba.DATOS_PRUEBA
      ? await prueba.reemplazarSemana(semana)
      : await apiFetch(`${RUTA}/week`, { metodo: "PUT", cuerpo: semana });
    return ordenar((Array.isArray(datos) ? datos : []).map(normalizar));
  } catch (e) {
    if (e.status === 405 || e.status === 404) {
      throw new Error("El servidor no permite guardar la semana completa: actualiza el backend a la versión de main.", { cause: e });
    }
    throw e;
  }
}
