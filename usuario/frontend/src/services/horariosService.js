import { apiFetch } from "./api";
import * as prueba from "./datosPrueba";

/* Horarios del mecánico (T21.2) – backend de Farid (T21.1, rama main):
     GET    /mechanics/me/schedule        -> [{ idHorario, diaSemana, horaInicio, horaFin }]
     POST   /mechanics/me/schedule        { diaSemana, horaInicio, horaFin }
     PUT    /mechanics/me/schedule/{id}   { diaSemana, horaInicio, horaFin }
     DELETE /mechanics/me/schedule/{id}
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
   El mecánico elige los días y los tramos (p. ej., 08:00–13:00 y 14:00–18:00) y se aplica a toda la semana
   con los mismos endpoints: por cada día se quitan los rangos que no coinciden y se crean los que faltan
   (primero se borran, así nunca se cruzan con los nuevos). Los rangos que ya coinciden no se tocan. */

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

// Cambios necesarios para dejar la semana como se pide.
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

// Ejecuta el plan en orden (primero borra, luego crea). alAvanzar(hechos, total) para mostrar el progreso.
// Si algo falla se detiene y el error indica cuántos cambios alcanzaron a guardarse.
export async function aplicarSemana({ borrar, crear }, alAvanzar = () => {}) {
  const total = borrar.length + crear.length;
  let hechos = 0;
  try {
    for (const h of borrar) {
      await eliminarHorario(h.id);
      alAvanzar(++hechos, total);
    }
    for (const h of crear) {
      await crearHorario(h);
      alAvanzar(++hechos, total);
    }
  } catch (e) {
    throw Object.assign(new Error(`${e.message} Se guardaron ${hechos} de ${total} cambios; revisa tu semana.`), { status: e.status, hechos });
  }
  return total;
}
