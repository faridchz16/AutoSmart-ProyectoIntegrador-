import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerUsuario } from "../../services/sesion";
import { obtenerPerfil } from "../../services/perfilMecanicoService";
import { listarCitasHoy, ESTADOS_CITA, ESTADOS_OCULTOS } from "../../services/agendaService";
import { listarHorarios, duracionMinutos, formatoHoras, DIAS } from "../../services/horariosService";
import { obtenerMisCalificaciones, formatoPromedio } from "../../services/calificacionesService";
import { hoyLima } from "../../utils/fechas";
import { nombreCorto, ahoraLima } from "../../utils/bienvenida";
import Bienvenida from "../../components/Bienvenida";
import fotoMecanico from "../../assets/bienvenida/mecanico.webp";
import "../../components/PanelesInicio.css";

/* Inicio del panel del mecánico (TEC2.1): portada de bienvenida con sus datos del día y, debajo,
   "Tu día" (las citas de hoy en orden, con la siguiente resaltada) y "Tu semana" (horas de atención por día). */

const CON_ORDEN = ["EN_PROCESO", "ESPERA_APROBACION", "FINALIZADA", "PAGADO"];
const POR_ATENDER = ["PENDIENTE", "CONFIRMADA"];

// Cada dato se pide por separado: si uno falla, los demás se muestran igual
function useDato(cargar) {
  const [valor, setValor] = useState(undefined); // undefined = cargando, null = no disponible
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

function TuDia({ citas, sinHorario }) {
  const ahora = ahoraLima().hora;
  const lista = citas ?? [];
  const siguiente = lista.find((c) => c.estado === "EN_PROCESO") ?? lista.find((c) => POR_ATENDER.includes(c.estado) && c.horaFin > ahora);

  return (
    <section className="ini-panel" aria-labelledby="ini-dia">
      <div className="ini-cab">
        <h3 id="ini-dia">
          Tu día {citas?.length > 0 && <span className="ini-cab-num">{citas.length}</span>}
        </h3>
        <Link to="/mecanico/citas-hoy" className="ini-ver">
          Citas de hoy →
        </Link>
      </div>
      {citas === undefined ? (
        <Cargando />
      ) : citas === null ? (
        <div className="ini-vacio">
          <strong>No se pudieron cargar tus citas</strong>
          <p>Ábrelas desde «Citas de hoy».</p>
        </div>
      ) : !lista.length ? (
        <div className="ini-vacio">
          <strong>No tienes citas para hoy</strong>
          <p>{sinHorario ? "Registra tu horario para que los clientes puedan reservar contigo." : "Revisa tu agenda para ver las de los próximos días."}</p>
          <Link to={sinHorario ? "/mecanico/horarios" : "/mecanico/agenda"} className="btn btn-sec">
            {sinHorario ? "Configurar mi horario" : "Abrir agenda semanal"}
          </Link>
        </div>
      ) : (
        <ul className="ini-lista">
          {lista.map((c) => (
            <li key={c.id}>
              <Link
                to={CON_ORDEN.includes(c.estado) ? `/mecanico/citas/${c.id}/orden` : "/mecanico/citas-hoy"}
                className={c === siguiente ? "ini-fila siguiente" : "ini-fila"}
              >
                <span className="ini-hora">
                  <strong>{c.horaInicio}</strong>
                  <span>a {c.horaFin}</span>
                </span>
                <span className="ini-info">
                  <strong>
                    {c.servicio}
                    {c === siguiente && <span className="ini-marca-sig">{c.estado === "EN_PROCESO" ? "Ahora" : "Siguiente"}</span>}
                  </strong>
                  <span>
                    {c.cliente || "Cliente"} · {c.placa}
                  </span>
                </span>
                <span className={`ini-estado est-${c.estado}`}>{ESTADOS_CITA[c.estado] ?? c.estado}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TuSemana({ horarios }) {
  const hoy = ahoraLima().dia;
  const porDia = DIAS.map((nombre, i) => {
    const rangos = (horarios ?? []).filter((h) => h.diaSemana === i + 1).sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    return { nombre, dia: i + 1, rangos, minutos: rangos.reduce((t, h) => t + duracionMinutos(h.horaInicio, h.horaFin), 0) };
  });
  const maximo = Math.max(600, ...porDia.map((d) => d.minutos));
  const dias = porDia.filter((d) => d.minutos).length;

  return (
    <section className="ini-panel" aria-labelledby="ini-semana">
      <div className="ini-cab">
        <h3 id="ini-semana">Tu semana</h3>
        <Link to="/mecanico/horarios" className="ini-ver">
          {horarios?.length ? "Editar horario →" : "Mis horarios →"}
        </Link>
      </div>
      {horarios === undefined ? (
        <Cargando />
      ) : horarios === null ? (
        <div className="ini-vacio">
          <strong>No se pudo cargar tu horario</strong>
        </div>
      ) : !horarios.length ? (
        <div className="ini-vacio">
          <strong>Aún no registras tu horario</strong>
          <p>Con «Configurar semana» lo fijas para todos los días de una vez.</p>
          <Link to="/mecanico/horarios" className="btn btn-pri">
            Configurar semana
          </Link>
        </div>
      ) : (
        <>
          <ul className="ini-semana">
            {porDia.map((d) => (
              <li
                key={d.dia}
                className={["ini-dia", d.dia === hoy && "hoy", !d.minutos && "libre"].filter(Boolean).join(" ")}
                title={d.rangos.map((r) => `${r.horaInicio}–${r.horaFin}`).join(", ") || "Libre"}
              >
                <span className="ini-dia-nom" aria-label={d.nombre}>
                  {d.nombre.slice(0, 3)}
                </span>
                <span className="ini-barra" aria-hidden="true">
                  {d.minutos > 0 && <span style={{ width: `${(d.minutos / maximo) * 100}%` }} />}
                </span>
                <span className="ini-dia-horas">{d.minutos ? formatoHoras(d.minutos) : "Libre"}</span>
              </li>
            ))}
          </ul>
          <p className="ini-semana-pie">
            Atiendes {dias} {dias === 1 ? "día" : "días"} · {formatoHoras(porDia.reduce((t, d) => t + d.minutos, 0))} por semana. Las citas solo se reservan dentro de
            estas horas.
          </p>
        </>
      )}
    </section>
  );
}

function Inicio() {
  const perfil = useDato(obtenerPerfil);
  const citas = useDato(() => listarCitasHoy(hoyLima()).then((l) => l.filter((c) => !ESTADOS_OCULTOS.includes(c.estado))));
  const horarios = useDato(listarHorarios);
  const calificacion = useDato(obtenerMisCalificaciones);

  const nombre = nombreCorto(perfil?.nombre, obtenerUsuario()?.correo);
  const minutosSemana = horarios ? horarios.reduce((t, h) => t + duracionMinutos(h.horaInicio, h.horaFin), 0) : horarios;
  const sinHorario = minutosSemana === 0;
  const datos = [
    citas !== null && { valor: citas?.length, etiqueta: citas?.length === 1 ? "cita para hoy" : "citas para hoy", to: "/mecanico/citas-hoy" },
    minutosSemana !== null && {
      valor: minutosSemana === undefined ? undefined : sinHorario ? "Sin horario" : formatoHoras(minutosSemana),
      etiqueta: sinHorario ? "regístralo aquí" : "de atención por semana",
      to: "/mecanico/horarios",
      alerta: sinHorario,
    },
    calificacion !== null && {
      valor: calificacion === undefined ? undefined : calificacion.promedio === null ? "—" : `${formatoPromedio(calificacion.promedio)} ★`,
      etiqueta: calificacion?.total ? `de ${calificacion.total} ${calificacion.total === 1 ? "calificación" : "calificaciones"}` : "sin calificaciones aún",
      to: "/mecanico/calificaciones",
    },
  ].filter(Boolean);

  return (
    <>
      <Bienvenida
        rol="MECANICO"
        nombre={nombre}
        foto={fotoMecanico}
        enfoque="30% 30%"
        mensaje={
          sinHorario
            ? "Registra tu horario de atención para que los clientes puedan reservar contigo."
            : "Revisa tus citas, registra el diagnóstico y mantén informado al cliente en cada paso."
        }
        datos={datos}
        acciones={
          sinHorario
            ? [
                { texto: "Configurar mi horario", to: "/mecanico/horarios", principal: true },
                { texto: "Mi perfil", to: "/mecanico/perfil" },
              ]
            : [
                { texto: "Ver citas de hoy", to: "/mecanico/citas-hoy", principal: true },
                { texto: "Agenda semanal", to: "/mecanico/agenda" },
              ]
        }
      />

      <div className="ini-grid">
        <TuDia citas={citas} sinHorario={sinHorario} />
        <TuSemana horarios={horarios} />
      </div>
    </>
  );
}

export default Inicio;
