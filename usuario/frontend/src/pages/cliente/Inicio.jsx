import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerPerfil } from "../../services/perfilClienteService";
import { obtenerUsuario } from "../../services/sesion";
import { proximaCita, listarMisCitas, ESTADOS_CITA_CLIENTE, ESTADOS_ACTIVOS } from "../../services/citasClienteService";
import { listarVehiculos, formatoKm } from "../../services/vehiculosService";
import Bienvenida from "../../components/Bienvenida";
import { nombreCorto } from "../../utils/bienvenida";
import fotoCliente from "../../assets/bienvenida/cliente.webp";
import { fechaLarga, hora12 } from "../../services/reservaService";
import "./Cliente.css";
import "../../components/PanelesInicio.css";

/* Inicio del panel del cliente: portada de bienvenida con sus datos, lo que necesita su respuesta (presupuesto por aprobar o servicio por pagar),
   aviso si falta el teléfono, su próxima cita y sus vehículos (con acceso al historial de cada uno). */
function Inicio() {
  const [perfil, setPerfil] = useState(null);
  const [proxima, setProxima] = useState({ cargada: false, cita: null });
  const [pendientes, setPendientes] = useState([]);
  const [citas, setCitas] = useState(null); // null mientras carga
  const [vehiculos, setVehiculos] = useState(null);

  useEffect(() => {
    let vigente = true;
    obtenerPerfil()
      .then((p) => vigente && setPerfil(p))
      .catch(() => vigente && setPerfil(null));
    proximaCita()
      .then((cita) => vigente && setProxima({ cargada: true, cita }))
      .catch(() => vigente && setProxima({ cargada: true, cita: null }));
    listarMisCitas()
      .then((lista) => {
        if (!vigente) return;
        setCitas(lista);
        setPendientes(lista.filter((c) => c.estado === "ESPERA_APROBACION" || c.estado === "FINALIZADA"));
      })
      .catch(() => vigente && setCitas(false));
    listarVehiculos()
      .then((lista) => vigente && setVehiculos(lista))
      .catch(() => vigente && setVehiculos(false));
    return () => {
      vigente = false;
    };
  }, []);

  const nombre = nombreCorto(perfil?.nombre, obtenerUsuario()?.correo);
  const datos = [
    vehiculos !== false && {
      valor: vehiculos ? vehiculos.length : null,
      etiqueta: vehiculos?.length === 1 ? "vehículo registrado" : "vehículos registrados",
      to: "/cliente/vehiculos",
      alerta: vehiculos?.length === 0,
    },
    citas !== false && {
      valor: citas ? citas.filter((c) => ESTADOS_ACTIVOS.includes(c.estado)).length : null,
      etiqueta: "citas en curso",
      to: "/cliente/citas",
    },
    citas !== false && {
      valor: citas ? citas.filter((c) => c.estado === "PAGADO").length : null,
      etiqueta: "servicios realizados",
      to: "/cliente/citas",
    },
  ].filter(Boolean);
  const sinVehiculos = vehiculos?.length === 0;

  return (
    <>
      <Bienvenida
        rol="CLIENTE"
        nombre={nombre}
        foto={fotoCliente}
        enfoque="78% 60%"
        mensaje={
          sinVehiculos
            ? "Registra tu vehículo para reservar tu primera cita y seguir su mantenimiento en línea."
            : "Reserva tus citas, sigue el trabajo del mecánico en tiempo real y paga en línea."
        }
        datos={datos}
        acciones={
          sinVehiculos
            ? [
                { texto: "Registrar mi vehículo", to: "/cliente/vehiculos", principal: true },
                { texto: "Mis citas", to: "/cliente/citas" },
              ]
            : [
                { texto: "Reservar una cita", to: "/cliente/reservar", principal: true },
                { texto: "Mis citas", to: "/cliente/citas" },
              ]
        }
      />

      {pendientes.map((c) =>
        c.estado === "FINALIZADA" ? (
          <Link key={c.id} to={`/cliente/citas/${c.id}/pago`} className="cli-accion lista">
            <strong>¡Tu {c.placa} está listo!</strong>
            <span>
              {c.servicio}: paga el servicio en línea y recógelo. Pagar ahora →
            </span>
          </Link>
        ) : (
          <Link key={c.id} to={`/cliente/citas/${c.id}#presupuesto`} className="cli-accion presupuesto">
            <strong>El mecánico espera tu aprobación</strong>
            <span>
              {c.servicio} ({c.placa}): revisa el presupuesto adicional para que continúe. Revisar →
            </span>
          </Link>
        ),
      )}

      {perfil && !perfil.telefono && (
        <Link to="/cliente/perfil" className="cli-aviso">
          <strong>Agrega tu teléfono</strong>
          <span>Así el taller podrá avisarte cuando tu vehículo esté listo. Completar tu perfil →</span>
        </Link>
      )}

      {proxima.cargada &&
        (proxima.cita ? (
          <Link to={`/cliente/citas?nueva=${proxima.cita.id}`} className="cli-proxima">
            <span className="cli-proxima-etiqueta">Tu próxima cita · {ESTADOS_CITA_CLIENTE[proxima.cita.estado].texto}</span>
            <strong>
              {proxima.cita.servicio} · {fechaLarga(proxima.cita.fecha)}, {hora12(proxima.cita.inicio)}
            </strong>
            <span>
              {proxima.cita.placa} con {proxima.cita.mecanico} · Ver mis citas →
            </span>
          </Link>
        ) : (
          <Link to="/cliente/reservar" className="cli-proxima vacia">
            <span className="cli-proxima-etiqueta">Sin citas próximas</span>
            <strong>¿Le toca mantenimiento a tu auto?</strong>
            <span>Reserva una cita en cuatro pasos →</span>
          </Link>
        ))}

      {vehiculos !== false && (
        <section className="ini-panel" aria-labelledby="ini-vehiculos">
          <div className="ini-cab">
            <h3 id="ini-vehiculos">
              Mis vehículos {vehiculos?.length > 0 && <span className="ini-cab-num">{vehiculos.length}</span>}
            </h3>
            <Link to="/cliente/vehiculos" className="ini-ver">
              Administrar →
            </Link>
          </div>
          {vehiculos === null ? (
            <div className="ini-cargando" aria-label="Cargando">
              <span />
              <span />
            </div>
          ) : (
            <div className="ini-vehiculos">
              {vehiculos.map((v) => (
                <Link key={v.id} to={`/cliente/vehiculos/${v.id}/historial`} className="ini-vehiculo">
                  <span className="ini-placa">{v.placa}</span>
                  <strong>
                    {v.marca} {v.modelo}
                  </strong>
                  <span>
                    {v.anio ? `${v.anio} · ` : ""}
                    {formatoKm(v.kilometraje)}
                  </span>
                  <span className="ini-ver">Ver historial →</span>
                </Link>
              ))}
              <Link to="/cliente/vehiculos" className="ini-vehiculo nuevo">
                + Registrar {vehiculos.length ? "otro vehículo" : "mi vehículo"}
              </Link>
            </div>
          )}
        </section>
      )}
    </>
  );
}

export default Inicio;
