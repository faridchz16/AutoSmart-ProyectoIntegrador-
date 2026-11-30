import { Link } from "react-router-dom";
import { saludo, fechaHoy } from "../utils/bienvenida";
import "./Bienvenida.css";

/* Portada de bienvenida del inicio de cada panel (administrador, mecánico y cliente).
   Saluda según la hora de Lima, muestra el rol, la fecha, unos datos rápidos y los accesos principales.
   La foto es decorativa (alt vacío) y cambia según el rol. */

const ROLES = {
  ADMIN: "Administrador",
  MECANICO: "Mecánico",
  CLIENTE: "Cliente",
};

/**
 * rol:       "ADMIN" | "MECANICO" | "CLIENTE"
 * nombre:    nombre que se muestra en el saludo
 * foto:      imagen importada desde assets/bienvenida
 * enfoque:   object-position de la foto (qué parte se ve al recortarla)
 * mensaje:   texto bajo el saludo
 * datos:     [{ valor, etiqueta, to?, alerta? }] — valor null = cargando
 * acciones:  [{ texto, to, principal? }]
 */
function Bienvenida({ rol, nombre, foto, enfoque = "center", mensaje, datos = [], acciones = [] }) {
  return (
    <section className={`bnv bnv-${rol.toLowerCase()}`} aria-labelledby="bnv-titulo">
      <div className="bnv-foto" aria-hidden="true">
        <img src={foto} alt="" style={{ objectPosition: enfoque }} />
      </div>

      <div className="bnv-texto">
        <p className="bnv-meta">
          <span className="bnv-rol">{ROLES[rol]}</span>
          <span>{fechaHoy()}</span>
        </p>
        <h2 id="bnv-titulo">
          {saludo()}
          {nombre && (
            <>
              , <span className="bnv-nombre">{nombre}</span>
            </>
          )}
        </h2>
        {mensaje && <p className="bnv-mensaje">{mensaje}</p>}

        {datos.length > 0 && (
          <ul className="bnv-datos">
            {datos.map((d) => {
              const contenido = (
                <>
                  <strong>{d.valor ?? <span className="bnv-cargando" aria-label="Cargando" />}</strong>
                  <span>{d.etiqueta}</span>
                </>
              );
              return (
                <li key={d.etiqueta} className={d.alerta ? "alerta" : undefined}>
                  {d.to ? <Link to={d.to}>{contenido}</Link> : <div>{contenido}</div>}
                </li>
              );
            })}
          </ul>
        )}

        {acciones.length > 0 && (
          <div className="bnv-acciones">
            {acciones.map((a) => (
              <Link key={a.to} to={a.to} className={a.principal ? "bnv-btn principal" : "bnv-btn"}>
                {a.texto} <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default Bienvenida;
