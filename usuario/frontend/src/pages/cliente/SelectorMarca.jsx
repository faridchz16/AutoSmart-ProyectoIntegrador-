import { useEffect, useId, useRef, useState } from "react";
import { buscarMarcas, marcaOficial, MARCAS, MARCAS_POPULARES } from "../../services/vehiculosService";
import "./SelectorMarca.css";

/* Selector de marca con buscador (reemplaza la lista del navegador, que se veía como una barra suelta).
   - Al abrirlo sin escribir muestra las más vendidas en el Perú y luego todas de la A a la Z
   - Al escribir filtra sin importar tildes ni mayúsculas ("citro" -> Citroën, "benz" -> Mercedes-Benz)
   - Si la marca no está en la lista, se puede usar tal como se escribió
   Accesible: combobox con lista (flechas, Enter, Escape) según el patrón ARIA.
   La lista se ubica fija en la pantalla (debajo o, si no cabe, encima del campo) para que no la recorte la ventana modal. */

const ALTO_MAXIMO = 280;
const MARGEN = 12;

function SelectorMarca({ id, valor, alCambiar, invalido, descripcion, autoFocus, disabled }) {
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(-1);
  const [posicion, setPosicion] = useState(null); // { left, width, top | bottom, maxHeight }
  const lista = useRef(null);
  const campo = useRef(null);

  // Mide dónde dibujar la lista: debajo del campo o encima si abajo no hay espacio
  const medir = () => {
    const el = campo.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Si algún contenedor (p. ej. una animación de la modal) cambia el origen de "fixed", se compensa
    const sonda = document.createElement("div");
    sonda.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden";
    el.parentElement.appendChild(sonda);
    const origen = sonda.getBoundingClientRect();
    sonda.remove();
    const abajo = window.innerHeight - r.bottom - MARGEN;
    const arriba = r.top - MARGEN;
    const haciaArriba = abajo < 180 && arriba > abajo;
    const maxHeight = Math.max(120, Math.min(ALTO_MAXIMO, haciaArriba ? arriba : abajo));
    setPosicion(
      haciaArriba
        ? { left: r.left - origen.left, width: r.width, bottom: window.innerHeight - r.top + origen.top + 6, maxHeight }
        : { left: r.left - origen.left, width: r.width, top: r.bottom - origen.top + 6, maxHeight },
    );
  };
  const abrir = () => {
    medir();
    setAbierto(true);
  };

  // Si la página o la ventana se desplaza o cambia de tamaño, la lista acompaña al campo
  useEffect(() => {
    if (!abierto) return undefined;
    const alMover = () => medir();
    window.addEventListener("resize", alMover);
    window.addEventListener("scroll", alMover, true);
    return () => {
      window.removeEventListener("resize", alMover);
      window.removeEventListener("scroll", alMover, true);
    };
  }, [abierto]);
  const idLista = `${useId()}-marcas`;

  const texto = valor.trim();
  const exacta = MARCAS.some((m) => m.toLowerCase() === texto.toLowerCase());
  const grupos = texto
    ? [{ titulo: null, marcas: buscarMarcas(texto) }]
    : [
        { titulo: "Más vendidas en el Perú", marcas: MARCAS_POPULARES },
        { titulo: "Todas las marcas", marcas: MARCAS },
      ];
  // Opciones en el orden en que se recorren con las flechas (las populares se repiten abajo, con otra clave)
  const opciones = grupos.flatMap((g, gi) => g.marcas.map((m) => ({ marca: m, clave: `${gi}-${m}` })));
  const otra = texto && !exacta ? { marca: texto, clave: "otra", otra: true } : null;
  const todas = otra ? [...opciones, otra] : opciones;

  const elegir = (marca) => {
    alCambiar(marcaOficial(marca));
    setAbierto(false);
    setActiva(-1);
  };

  const mover = (paso) => {
    if (!abierto) abrir();
    const siguiente = Math.max(0, Math.min(todas.length - 1, activa + paso));
    setActiva(siguiente);
    lista.current?.querySelector(`[data-indice="${siguiente}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const alTeclear = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      mover(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      mover(-1);
    } else if (e.key === "Enter" && abierto && activa >= 0) {
      e.preventDefault();
      elegir(todas[activa].marca);
    } else if (e.key === "Escape" && abierto) {
      e.preventDefault();
      setAbierto(false);
    }
  };

  let indice = -1;
  const opcion = (o) => {
    indice += 1;
    const i = indice;
    return (
      <li
        key={o.clave}
        id={`${idLista}-${i}`}
        role="option"
        data-indice={i}
        aria-selected={i === activa}
        className={[i === activa ? "activa" : "", o.marca === valor ? "elegida" : "", o.otra ? "otra" : ""].join(" ").trim() || undefined}
        onMouseDown={(e) => e.preventDefault()}
        onMouseEnter={() => setActiva(i)}
        onClick={() => elegir(o.marca)}
      >
        {o.otra ? (
          <>
            Usar «<strong>{o.marca}</strong>» (no está en la lista)
          </>
        ) : (
          o.marca
        )}
      </li>
    );
  };

  return (
    <div className="marca-combo">
      <input
        ref={campo}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={abierto}
        aria-controls={idLista}
        aria-activedescendant={abierto && activa >= 0 ? `${idLista}-${activa}` : undefined}
        aria-invalid={invalido}
        aria-describedby={descripcion}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        maxLength={50}
        placeholder="Busca o elige la marca"
        value={valor}
        onChange={(e) => {
          alCambiar(e.target.value);
          if (!abierto) abrir();
          setActiva(-1);
        }}
        onClick={() => !abierto && abrir()}
        onBlur={() => {
          setAbierto(false);
          if (exacta) alCambiar(marcaOficial(valor));
        }}
        onKeyDown={alTeclear}
      />
      <button
        type="button"
        className="marca-flecha"
        tabIndex={-1}
        aria-label={abierto ? "Cerrar la lista de marcas" : "Ver todas las marcas"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        disabled={disabled}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={abierto ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
        </svg>
      </button>
      {abierto && posicion && (
        <ul className="marca-lista" id={idLista} role="listbox" aria-label="Marcas" ref={lista} style={posicion}>
          {grupos.map((g) => (
            <li key={g.titulo ?? "resultados"} role="presentation">
              {g.titulo && (
                <span className="marca-grupo" role="presentation">
                  {g.titulo}
                </span>
              )}
              <ul role="group" aria-label={g.titulo ?? "Resultados"}>
                {g.marcas.map((m) => opcion({ marca: m, clave: `${g.titulo}-${m}` }))}
              </ul>
            </li>
          ))}
          {texto && !opciones.length && (
            <li className="marca-vacia" role="presentation">
              No encontramos «{texto}» en la lista.
            </li>
          )}
          {otra && opcion(otra)}
        </ul>
      )}
    </div>
  );
}

export default SelectorMarca;
