import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerUsuario } from "../../services/sesion";
import { listarMateriales, enAlerta, textoUnidad } from "../../services/inventarioService";
import { obtenerMiCuenta } from "../../services/usuariosService";
import { obtenerMetricas, mesActual, nombreMes, formatoSolesCorto } from "../../services/indicadoresService";
import { formatoPromedio } from "../../services/calificacionesService";
import { listarReservas } from "../../services/reservasService";
import { listarDerivaciones, leerConversacion } from "../../services/chatbotAdminService";
import { ESTADOS_CITA } from "../../services/agendaService";
import { fechaHora, hoyLima } from "../../utils/fechas";
import { nombreCorto } from "../../utils/bienvenida";
import Bienvenida from "../../components/Bienvenida";
import fotoAdmin from "../../assets/bienvenida/admin.webp";
import "../../components/PanelesInicio.css";

/* Resumen del administrador: portada con los números del mes y, debajo, lo que pide atención hoy:
   las citas del día, los materiales por reponer (T60.1) y las derivaciones del chatbot sin atender. */

const NO_ATENDIDAS = ["RECHAZADA", "CANCELADA"];

// Pide un dato al montar la pantalla: undefined = cargando, null = no disponible
function useDato(cargar) {
  const [valor, setValor] = useState(undefined);
  useEffect(() => {
    let vigente = true;
    cargar()
      .then((v) => vigente && setValor(v))
      .catch(() => vigente && setValor(null));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return valor;
}

const Cargando = () => (
  <div className="ini-cargando" aria-label="Cargando">
    <span />
    <span />
    <span />
  </div>
);

function CitasDeHoy() {
  const hoy = hoyLima();
  const reservas = useDato(() =>
    listarReservas({ desde: hoy, hasta: hoy, tamano: 50 }).then((r) => [...r.reservas].sort((a, b) => a.horaInicio.localeCompare(b.horaInicio))),
  );
  const activas = (reservas ?? []).filter((r) => !NO_ATENDIDAS.includes(r.estado));
  const porConfirmar = activas.filter((r) => r.estado === "PENDIENTE").length;

  return (
    <section className="ini-panel" aria-labelledby="ini-citas">
      <div className="ini-cab">
        <h3 id="ini-citas">
          Citas de hoy {activas.length > 0 && <span className="ini-cab-num">{activas.length}</span>}
          {porConfirmar > 0 && (
            <span className="ini-estado est-PENDIENTE">
              {porConfirmar} por confirmar
            </span>
          )}
        </h3>
        <Link to="/admin/reservas" className="ini-ver">
          Ver reservas →
        </Link>
      </div>
      {reservas === undefined ? (
        <Cargando />
      ) : reservas === null ? (
        <div className="ini-vacio">
          <strong>No se pudieron cargar las citas de hoy</strong>
          <p>Revísalas en «Reservas».</p>
        </div>
      ) : !reservas.length ? (
        <div className="ini-vacio">
          <strong>Hoy no hay citas reservadas</strong>
          <p>Cuando un cliente reserve para hoy, aparecerá aquí con su mecánico y su estado.</p>
        </div>
      ) : (
        <ul className="ini-lista">
          {reservas.slice(0, 8).map((r) => (
            <li key={r.id}>
              <Link to="/admin/reservas" className="ini-fila">
                <span className="ini-hora">
                  <strong>{r.horaInicio}</strong>
                  <span>a {r.horaFin}</span>
                </span>
                <span className="ini-info">
                  <strong>{r.servicio}</strong>
                  <span>
                    {r.cliente} · {r.placa}
                    {r.mecanico && ` · con ${r.mecanico}`}
                  </span>
                </span>
                <span className={`ini-estado est-${r.estado}`}>{ESTADOS_CITA[r.estado] ?? r.estado}</span>
              </Link>
            </li>
          ))}
          {reservas.length > 8 && (
            <li>
              <Link to="/admin/reservas" className="ini-fila ini-mas">
                <span />
                <span className="ini-info">
                  <strong>Y {reservas.length - 8} más…</strong>
                </span>
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

/* T60.1 – Materiales en el stock mínimo */
function MaterialesPorReponer() {
  const alertas = useDato(() => listarMateriales().then((m) => m.filter(enAlerta).sort((a, b) => a.stockActual - b.stockActual)));
  if (alertas === null) return null;
  const n = alertas?.length ?? 0;
  const agotados = (alertas ?? []).filter((m) => m.stockActual === 0).length;

  return (
    <section className="ini-panel" aria-labelledby="ini-stock">
      <div className="ini-cab">
        <h3 id="ini-stock">
          Materiales por reponer {n > 0 && <span className="ini-cab-num alerta">{n}</span>}
        </h3>
        <Link to={n ? "/admin/inventario?filtro=bajo-stock" : "/admin/inventario"} className="ini-ver">
          Inventario →
        </Link>
      </div>
      {alertas === undefined ? (
        <Cargando />
      ) : !n ? (
        <div className="ini-vacio">
          <strong>Todo en orden</strong>
          <p>Todo el almacén está por encima del stock mínimo.</p>
        </div>
      ) : (
        <ul className="ini-lista">
          {alertas.slice(0, 4).map((m) => (
            <li key={m.id}>
              <Link to="/admin/inventario?filtro=bajo-stock" className="ini-fila ini-fila-simple">
                <span className="ini-info">
                  <strong>{m.nombre}</strong>
                  <span>
                    {m.codigo} · mínimo {m.stockMinimo} {textoUnidad(m.unidad, m.stockMinimo)}
                  </span>
                </span>
                <span className={m.stockActual === 0 ? "ini-estado est-RECHAZADA" : "ini-estado est-PENDIENTE"}>
                  {m.stockActual === 0 ? "Agotado" : `Quedan ${m.stockActual}`}
                </span>
              </Link>
            </li>
          ))}
          {n > 4 && <li className="ini-pie-lista">Y {n - 4} más{agotados ? ` · ${agotados} ${agotados === 1 ? "agotado" : "agotados"} en total` : ""}.</li>}
        </ul>
      )}
    </section>
  );
}

function DerivacionesPendientes() {
  const lista = useDato(() => listarDerivaciones("PENDIENTE"));
  if (lista === null) return null;
  const n = lista?.length ?? 0;
  const ultimoMensaje = (d) => [...leerConversacion(d.resumen)].reverse().find((m) => m.emisor === "USUARIO")?.texto ?? "Sin mensajes registrados.";

  return (
    <section className="ini-panel" aria-labelledby="ini-deriv">
      <div className="ini-cab">
        <h3 id="ini-deriv">
          Consultas del chatbot {n > 0 && <span className="ini-cab-num alerta">{n}</span>}
        </h3>
        <Link to="/admin/derivaciones" className="ini-ver">
          Derivaciones →
        </Link>
      </div>
      {lista === undefined ? (
        <Cargando />
      ) : !n ? (
        <div className="ini-vacio">
          <strong>Sin consultas pendientes</strong>
          <p>Cuando el asistente derive a una persona, la verás aquí.</p>
        </div>
      ) : (
        <ul className="ini-lista">
          {lista.slice(0, 3).map((d) => (
            <li key={d.id}>
              <Link to="/admin/derivaciones" className="ini-fila ini-fila-simple">
                <span className="ini-info ini-deriv">
                  <strong>{d.usuario}</strong>
                  <p>{ultimoMensaje(d)}</p>
                </span>
                <span className="ini-fecha">{d.fecha.slice(0, 10) === hoyLima() ? `hoy, ${d.fecha.slice(11, 16)}` : fechaHora(d.fecha).slice(0, 10)}</span>
              </Link>
            </li>
          ))}
          {n > 3 && <li className="ini-pie-lista">Y {n - 3} más por atender.</li>}
        </ul>
      )}
    </section>
  );
}

function Resumen() {
  const usuario = obtenerUsuario();
  const mes = mesActual();
  const cuenta = useDato(obtenerMiCuenta);
  const metricas = useDato(() => obtenerMetricas(mes));

  const nombre = nombreCorto(cuenta?.nombre, usuario?.correo);
  const delMes = nombreMes(mes).split(" ")[0].toLowerCase();
  const datos =
    metricas === null
      ? []
      : [
          { valor: metricas?.totalCitas, etiqueta: `citas en ${delMes}`, to: "/admin/reservas" },
          { valor: metricas && formatoSolesCorto(metricas.ingresos), etiqueta: `ingresos de ${delMes}`, to: "/admin/indicadores" },
          {
            valor: metricas && (metricas.calificacionPromedio === null ? "—" : `${formatoPromedio(metricas.calificacionPromedio)} ★`),
            etiqueta: metricas?.totalCalificaciones ? `satisfacción (${metricas.totalCalificaciones})` : "satisfacción",
            to: "/admin/calificaciones",
          },
        ];

  return (
    <>
      <Bienvenida
        rol="ADMIN"
        nombre={nombre}
        foto={fotoAdmin}
        enfoque="22% 62%"
        mensaje="Supervisa los indicadores del taller y administra las reservas, las cuentas, los servicios, el inventario y el horario de AutoSmart."
        datos={datos}
        acciones={[
          { texto: "Ver indicadores", to: "/admin/indicadores", principal: true },
          { texto: "Reservas", to: "/admin/reservas" },
        ]}
      />

      <div className="ini-grid">
        <CitasDeHoy />
        <div className="ini-col">
          <MaterialesPorReponer />
          <DerivacionesPendientes />
        </div>
      </div>
    </>
  );
}

export default Resumen;
