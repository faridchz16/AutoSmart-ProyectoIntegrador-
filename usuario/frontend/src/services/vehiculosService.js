import { apiFetch } from "./api";
import * as prueba from "./datosPrueba";

/* Vehículos del cliente (panel web del cliente). Backend de Farid (rama main, T07.1 a T09.1):
     GET    /vehicles       -> [{ idVehiculo, placa, marca, modelo, anio, kilometraje, idCliente, nombreCliente }]
     POST   /vehicles       { placa, marca, modelo, anio, kilometraje } -> el vehículo registrado
            placa: formato ABC-123 (3 letras o números, guion y 3 números); 409 si ya está registrada en el sistema
     PUT    /vehicles/{id}  { marca, modelo, anio, kilometraje } -> actualizado. La placa no se puede cambiar
            y el kilometraje no puede ser menor al registrado.
     DELETE /vehicles/{id}  -> 204. Lo quita de la lista del cliente (el taller conserva su historial).
   El backend solo valida marca, modelo y año al editar: el formulario los exige siempre.
   Con VITE_DATOS_PRUEBA=true todo sale de datosPrueba.js. */

export const PATRON_PLACA = /^[A-Z0-9]{3}-[0-9]{3}$/;
export const ANIO_MINIMO = 1980;
export const KM_MAXIMO = 2000000;
export const MAX_TEXTO = 50;

// Marcas que se venden o circulan en el Perú (ranking de la AAP 2025 y parque automotor), de la A a la Z
export const MARCAS = [
  "Alfa Romeo", "Aston Martin", "Audi", "BAIC", "Bentley", "BMW", "Brilliance", "BYD", "Changan", "Chery", "Chevrolet",
  "Chrysler", "Citroën", "Cupra", "Daewoo", "Daihatsu", "DFSK", "Dodge", "Dongfeng", "DS", "Exeed", "FAW", "Ferrari", "Fiat",
  "Ford", "Foton", "GAC", "Geely", "Great Wall", "Haima", "Haval", "Hino", "Honda", "Hyundai", "Infiniti", "Isuzu", "JAC",
  "Jaecoo", "Jaguar", "Jeep", "Jetour", "JMC", "Kaiyi", "Kia", "King Long", "Lamborghini", "Land Rover", "Lexus", "Lifan",
  "Mahindra", "Maserati", "Maxus", "Mazda", "McLaren", "Mercedes-Benz", "MG", "Mini", "Mitsubishi", "Nissan", "Omoda", "Opel",
  "Peugeot", "Porsche", "RAM", "Renault", "Rolls-Royce", "Seat", "Shineray", "Skoda", "Soueast", "SsangYong (KGM)", "Subaru",
  "Suzuki", "Tank", "Tesla", "Toyota", "Volkswagen", "Volvo",
];
// Las más vendidas en el Perú (AAP, 2025): se muestran primero cuando aún no se escribe nada
export const MARCAS_POPULARES = [
  "Toyota", "Kia", "Hyundai", "Changan", "Chevrolet", "Suzuki", "Nissan", "Mitsubishi", "Volkswagen", "Mazda", "JAC", "Geely",
  "Chery", "DFSK", "Ford", "Jetour", "Great Wall", "Subaru", "Honda", "Renault",
];

const sinTildesMinusculas = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Marcas que coinciden con lo escrito: primero las que empiezan así, luego las que lo contienen
export function buscarMarcas(texto) {
  const q = sinTildesMinusculas(texto);
  if (!q) return MARCAS;
  const normal = MARCAS.map((m) => [m, sinTildesMinusculas(m)]);
  const empiezan = normal.filter(([, n]) => n.startsWith(q));
  const palabra = normal.filter(([, n]) => !n.startsWith(q) && n.split(/[\s()-]+/).some((p) => p.startsWith(q)));
  const contienen = normal.filter(([m, n]) => n.includes(q) && !empiezan.some(([x]) => x === m) && !palabra.some(([x]) => x === m));
  return [...empiezan, ...palabra, ...contienen].map(([m]) => m);
}

// "toyota" -> "Toyota"; si no es una marca de la lista se deja como la escribió el cliente
export const marcaOficial = (texto) => MARCAS.find((m) => sinTildesMinusculas(m) === sinTildesMinusculas(texto)) ?? String(texto ?? "").trim();

const numero = (n) => {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
};

const normalizar = (v = {}) => ({
  id: v.idVehiculo ?? v.id,
  placa: String(v.placa ?? "").toUpperCase(),
  marca: v.marca ?? "",
  modelo: v.modelo ?? "",
  anio: v.anio ?? null,
  kilometraje: numero(v.kilometraje),
});

// "abc123" -> "ABC-123" mientras se escribe
export function formatearPlaca(texto) {
  const limpio = String(texto ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return limpio.length > 3 ? `${limpio.slice(0, 3)}-${limpio.slice(3)}` : limpio;
}

export async function listarVehiculos() {
  const datos = prueba.DATOS_PRUEBA ? await prueba.listarVehiculosCliente() : await apiFetch("/vehicles");
  return (Array.isArray(datos) ? datos : []).map(normalizar).sort((a, b) => a.placa.localeCompare(b.placa));
}

const cuerpo = ({ marca, modelo, anio, kilometraje }) => ({
  marca: marca.trim(),
  modelo: modelo.trim(),
  anio: Number(anio),
  kilometraje: Number(kilometraje || 0),
});

export async function registrarVehiculo(datos) {
  const c = { placa: formatearPlaca(datos.placa), ...cuerpo(datos) };
  const r = prueba.DATOS_PRUEBA ? await prueba.registrarVehiculoCliente(c) : await apiFetch("/vehicles", { metodo: "POST", cuerpo: c });
  return normalizar(r);
}

export async function editarVehiculo(id, datos) {
  const c = cuerpo(datos);
  const r = prueba.DATOS_PRUEBA ? await prueba.editarVehiculoCliente(id, c) : await apiFetch(`/vehicles/${id}`, { metodo: "PUT", cuerpo: c });
  return normalizar(r);
}

export async function eliminarVehiculo(id) {
  if (prueba.DATOS_PRUEBA) return prueba.eliminarVehiculoCliente(id);
  await apiFetch(`/vehicles/${id}`, { metodo: "DELETE" });
}

export const formatoKm = (n) => `${Number(n || 0).toLocaleString("es-PE")} km`;

/* ---------- Historial de mantenimiento del vehículo (CLI-08) ----------
   GET /vehicles/{id}/history -> { idVehiculo, placa, marca, modelo, anio, kilometraje, propietario: { nombre, correo },
        totalMantenimientos, mantenimientos: [{ idOrden, idCita, ticket, estado, servicio, mecanico, fechaInicio,
        fechaFin (null si sigue en el taller), diagnostico, costoRepuestos }] } (del más reciente al más antiguo)
   Solo el dueño del vehículo (403). Incluye las atenciones en curso. */

export async function obtenerHistorial(idVehiculo) {
  const h = prueba.DATOS_PRUEBA ? await prueba.historialVehiculoCliente(idVehiculo) : await apiFetch(`/vehicles/${idVehiculo}/history`);
  return {
    vehiculo: normalizar(h),
    mantenimientos: (h.mantenimientos ?? [])
      .map((m) => ({
        idOrden: m.idOrden,
        idCita: m.idCita,
        ticket: m.ticket ?? "",
        estado: String(m.estado ?? "").toUpperCase(),
        servicio: m.servicio ?? "",
        mecanico: m.mecanico ?? "",
        inicio: m.fechaInicio ?? "",
        fin: m.fechaFin ?? "",
        diagnostico: m.diagnostico ?? "",
        costoRepuestos: numero(m.costoRepuestos),
      }))
      .sort((a, b) => b.inicio.localeCompare(a.inicio)),
  };
}
