import { useState } from "react";
import {
  DIAS,
  PLANTILLAS,
  MAX_TRAMOS,
  validarTramos,
  planSemana,
  semanaFinal,
  guardarSemana,
  duracionMinutos,
  formatoHoras,
} from "../../services/horariosService";

/* Configurar la semana de una vez: el mecánico marca los días, define los tramos del día y lo aplica a todos.
   Parte de su horario actual (los días con atención y los tramos del primero de ellos) o de una plantilla.
   Se guarda toda la semana en una sola llamada (PUT /mechanics/me/schedule/week): o se guarda todo o nada. */

const INICIALES = ["L", "M", "X", "J", "V", "S", "D"];
const ATAJOS = [
  { texto: "Lun a Vie", dias: [1, 2, 3, 4, 5] },
  { texto: "Lun a Sáb", dias: [1, 2, 3, 4, 5, 6] },
  { texto: "Todos", dias: [1, 2, 3, 4, 5, 6, 7] },
];
const mismos = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function valoresIniciales(horarios) {
  const dias = [...new Set(horarios.map((h) => h.diaSemana))].sort();
  if (!dias.length) return { dias: PLANTILLAS[2].dias, tramos: PLANTILLAS[2].tramos };
  const tramos = horarios.filter((h) => h.diaSemana === dias[0]).map((h) => [h.horaInicio, h.horaFin]);
  return { dias, tramos: tramos.slice(0, MAX_TRAMOS) };
}

function FormSemana({ horarios, alAplicar, alCerrar }) {
  const inicial = valoresIniciales(horarios);
  const [dias, setDias] = useState(inicial.dias);
  const [tramos, setTramos] = useState(inicial.tramos);
  const [liberarOtros, setLiberarOtros] = useState(true);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);

  const tramosValidos = tramos.filter(([a, b]) => a && b && duracionMinutos(a, b) > 0);
  const plan = planSemana(horarios, dias, tramosValidos, liberarOtros);
  const minutosDia = tramos.reduce((t, [a, b]) => t + (a && b && duracionMinutos(a, b) > 0 ? duracionMinutos(a, b) : 0), 0);
  const cambios = plan.borrar.length + plan.crear.length;

  const limpiar = () => {
    setErrores({});
    setErrorGeneral("");
  };
  const alternarDia = (d) => {
    setDias((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));
    limpiar();
  };
  const cambiarTramo = (i, j, valor) => {
    setTramos((t) => t.map((tr, k) => (k === i ? (j === 0 ? [valor, tr[1]] : [tr[0], valor]) : tr)));
    limpiar();
  };
  const usarPlantilla = (p) => {
    setDias(p.dias);
    setTramos(p.tramos);
    limpiar();
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!dias.length) return setErrorGeneral("Marca al menos un día en que atiendes.");
    if (!tramos.length) return setErrorGeneral("Agrega al menos un tramo de atención.");
    const nuevos = validarTramos(tramos);
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;
    if (!cambios) return alCerrar();
    setErrorGeneral("");
    setEnviando(true);
    try {
      const guardado = await guardarSemana(semanaFinal(horarios, dias, tramosValidos, liberarOtros));
      alAplicar({ dias: dias.length, minutos: minutosDia * dias.length, horarios: guardado });
    } catch (err) {
      setErrorGeneral(`${err.message.replace(/\.?\s*$/, ".")}${err.status >= 400 ? " Tu horario no cambió." : ""}`);
      setEnviando(false);
    }
  };

  return (
    <form className="adm-form sem-form" onSubmit={enviar} noValidate>
      <div className="sem-bloque">
        <span className="sem-etiqueta">Plantillas rápidas</span>
        <div className="sem-plantillas">
          {PLANTILLAS.map((p) => (
            <button key={p.nombre} type="button" className="sem-chip" onClick={() => usarPlantilla(p)} disabled={enviando}>
              {p.nombre}
            </button>
          ))}
        </div>
      </div>

      <fieldset className="sem-bloque" disabled={enviando}>
        <legend className="sem-etiqueta">Días que atiendes</legend>
        <div className="sem-dias">
          {DIAS.map((dia, i) => (
            <button
              key={dia}
              type="button"
              className={dias.includes(i + 1) ? "sem-dia activo" : "sem-dia"}
              aria-pressed={dias.includes(i + 1)}
              aria-label={dia}
              title={dia}
              onClick={() => alternarDia(i + 1)}
            >
              {INICIALES[i]}
            </button>
          ))}
        </div>
        <div className="sem-atajos">
          {ATAJOS.map((a) => (
            <button
              key={a.texto}
              type="button"
              className={mismos(dias, a.dias) ? "res-enlace activo" : "res-enlace"}
              onClick={() => {
                setDias(a.dias);
                limpiar();
              }}
            >
              {a.texto}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="sem-bloque" disabled={enviando}>
        <legend className="sem-etiqueta">Horario de cada día</legend>
        <ul className="sem-tramos">
          {tramos.map(([ini, fin], i) => (
            <li key={i}>
              <div className="sem-tramo">
                <label>
                  <span className="sr-only">Tramo {i + 1}: desde</span>
                  <input type="time" step={900} value={ini} aria-invalid={!!errores[i]} onChange={(e) => cambiarTramo(i, 0, e.target.value)} />
                </label>
                <span aria-hidden="true">a</span>
                <label>
                  <span className="sr-only">Tramo {i + 1}: hasta</span>
                  <input type="time" step={900} value={fin} aria-invalid={!!errores[i]} onChange={(e) => cambiarTramo(i, 1, e.target.value)} />
                </label>
                {tramos.length > 1 && (
                  <button
                    type="button"
                    className="btn-mini peligro"
                    aria-label={`Quitar el tramo ${i + 1}`}
                    title="Quitar tramo"
                    onClick={() => {
                      setTramos((t) => t.filter((_, k) => k !== i));
                      limpiar();
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
              {errores[i] && <p className="campo-error">{errores[i]}</p>}
            </li>
          ))}
        </ul>
        {tramos.length < MAX_TRAMOS && (
          <button
            type="button"
            className="res-enlace"
            onClick={() => {
              const ultimo = tramos[tramos.length - 1]?.[1] ?? "08:00";
              setTramos((t) => [...t, [ultimo, ""]]);
              limpiar();
            }}
          >
            + Agregar otro tramo (por ejemplo, después del almuerzo)
          </button>
        )}
      </fieldset>

      <label className="sem-check">
        <input type="checkbox" checked={liberarOtros} onChange={(e) => setLiberarOtros(e.target.checked)} disabled={enviando} />
        Los días que no marqué quedan libres (se quita su horario actual)
      </label>

      <div className="sem-resumen" role="status">
        <strong>
          {dias.length} {dias.length === 1 ? "día" : "días"} · {minutosDia ? formatoHoras(minutosDia) : "0 h"} por día ·{" "}
          {minutosDia ? formatoHoras(minutosDia * dias.length) : "0 h"} por semana
        </strong>
        <span>
          {cambios
            ? `Se ${plan.crear.length === 1 ? "agregará 1 rango" : `agregarán ${plan.crear.length} rangos`} y se ${
                plan.borrar.length === 1 ? "quitará 1" : `quitarán ${plan.borrar.length}`
              }. Las citas ya reservadas no se modifican.`
            : "Tu semana ya está así: no hay cambios por guardar."}
        </span>
      </div>

      {errorGeneral && (
        <p className="form-error-general" role="alert">
          {errorGeneral}
        </p>
      )}

      <div className="form-acciones">
        <button type="button" className="btn btn-sec" onClick={alCerrar} disabled={enviando}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-pri" disabled={enviando}>
          {enviando && <span className="btn-spinner" aria-hidden="true" />}
          {enviando ? "Guardando tu semana..." : "Aplicar a la semana"}
        </button>
      </div>
    </form>
  );
}

export default FormSemana;
