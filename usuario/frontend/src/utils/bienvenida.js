/* Textos de la portada de bienvenida: saludo según la hora de Lima, fecha de hoy y nombre corto. */

function horaLima() {
  return Number(new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "numeric", hourCycle: "h23" }).format(new Date()));
}

export function saludo(hora = horaLima()) {
  if (hora >= 5 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

export function fechaHoy() {
  const texto = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// "jordan.abad" -> "Jordan"; "Ana María López" -> "Ana"
export function nombreCorto(nombre, correo) {
  const base = String(nombre ?? "").trim().split(/\s+/)[0] || String(correo ?? "").split("@")[0].split(/[._-]/)[0];
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
}

// Hora actual de Lima como "HH:MM" y día de la semana (1 = lunes … 7 = domingo)
export function ahoraLima() {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Lima", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const valor = (t) => partes.find((p) => p.type === t)?.value ?? "";
  const dia = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(valor("weekday")) + 1;
  return { hora: `${valor("hour")}:${valor("minute")}`, dia };
}
