import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  listarMateriales,
  eliminarMaterial,
  textoUnidad,
  formatoSoles,
  formatoCantidad,
  enAlerta,
  avisarCambioStock,
  CATEGORIAS_MATERIAL,
  categoriaDeCodigo,
} from "../../services/inventarioService";
import Modal from "../../components/admin/Modal";
import Paginacion from "../../components/admin/Paginacion";
import Aviso from "../../components/admin/Aviso";
import FormMaterial from "./FormMaterial";
import FormIngreso from "./FormIngreso";
import "../../components/admin/admin-ui.css";
import "./Inventario.css";

/* T57.2 – Inventario del almacén: catálogo de materiales y repuestos (API /admin/materials de T57.1).
   - Tabla con código, nombre, unidad, stock (con su mínimo), costo unitario y valor en almacén
   - Búsqueda por código o nombre
   - Registrar y editar con formulario (código único, costo ≥ 0, stock mínimo)
   El stock no se edita aquí: cambia con los ingresos (T58) y las salidas del almacén (T51 y T59).
   T58.2: botón «Ingreso» por material: formulario de ingreso de mercadería y su kardex.
   T60.1: materiales con stock ≤ mínimo en rojo («Reponer» / «Agotado») y filtro «Solo bajo stock»
          (también se abre filtrado con /admin/inventario?filtro=bajo-stock, desde el resumen).
   Mejoras: el código se genera por categoría (FIL-001, LUB-002…), la lista se filtra por categoría
   y el administrador puede eliminar un material (borrado lógico: DELETE /admin/materials/{id}). */

const TAMANO = 10;

const sinTildes = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const IconoIngreso = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
    <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
  </svg>
);

const IconoEliminar = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M10 11v6M14 11v6" />
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);

const IconoEditar = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </svg>
);

function Inventario() {
  const [recarga, setRecarga] = useState(0);
  const [resultado, setResultado] = useState({ clave: null, materiales: [], error: "" });
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState(""); // prefijo de la categoría ("" = todas)
  const [pagina, setPagina] = useState(0);
  const [parametros, setParametros] = useSearchParams();
  const soloBajo = parametros.get("filtro") === "bajo-stock";
  const [formulario, setFormulario] = useState(null); // { material: null | {...} }
  const [ingreso, setIngreso] = useState(null); // material al que se registra un ingreso
  const [aviso, setAviso] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState("");

  const cargando = resultado.clave !== recarga;
  const primeraCarga = resultado.clave === null;

  const contadorAvisos = useRef(0);
  const avisar = (tipo, texto) => {
    contadorAvisos.current += 1;
    setAviso({ tipo, texto, id: contadorAvisos.current });
  };
  const cerrarAviso = useCallback(() => setAviso(null), []);

  useEffect(() => {
    let vigente = true;
    // Se piden también los eliminados: sus códigos no se vuelven a usar al generar uno nuevo
    listarMateriales({ incluirInactivos: true })
      .then((materiales) => vigente && setResultado({ clave: recarga, materiales, error: "" }))
      .catch((e) => vigente && setResultado({ clave: recarga, materiales: [], error: e.message }));
    return () => {
      vigente = false;
    };
  }, [recarga]);

  const materiales = resultado.materiales.filter((m) => m.activo);
  const texto = sinTildes(busqueda.trim());
  const enAlertas = materiales.filter(enAlerta);
  const filtrados = materiales
    .filter((m) => !soloBajo || enAlerta(m))
    .filter((m) => !categoria || (categoria === "OTROS" ? !categoriaDeCodigo(m.codigo) : m.codigo.startsWith(`${categoria}-`)))
    .filter((m) => !texto || sinTildes(`${m.codigo} ${m.nombre}`).includes(texto))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
  const paginas = Math.max(1, Math.ceil(filtrados.length / TAMANO));
  const paginaActual = Math.min(pagina, paginas - 1);
  const visibles = filtrados.slice(paginaActual * TAMANO, paginaActual * TAMANO + TAMANO);
  const valorStock = materiales.reduce((total, m) => total + m.stockActual * m.costoUnitario, 0);
  const codigosUsados = resultado.materiales.map((m) => m.codigo);
  // Categorías presentes en el almacén, con cuántos materiales tiene cada una
  const conteoCategorias = CATEGORIAS_MATERIAL.map((c) => ({ ...c, total: materiales.filter((m) => m.codigo.startsWith(`${c.prefijo}-`)).length })).filter(
    (c) => c.total,
  );
  const sinCategoria = materiales.filter((m) => !categoriaDeCodigo(m.codigo)).length;

  const cambiarSoloBajo = (activo) => {
    setParametros(activo ? { filtro: "bajo-stock" } : {}, { replace: true });
    setPagina(0);
  };

  const alGuardar = (guardado, editando) => {
    setFormulario(null);
    avisarCambioStock();
    if (editando) {
      setResultado((r) => ({ ...r, materiales: r.materiales.map((m) => (m.id === guardado.id ? guardado : m)) }));
      avisar("ok", `Se guardaron los cambios de ${guardado.codigo} · "${guardado.nombre}".`);
    } else {
      setResultado((r) => ({ ...r, materiales: [...r.materiales, guardado] }));
      setBusqueda(guardado.codigo);
      setPagina(0);
      avisar("ok", `Se registró ${guardado.codigo} · "${guardado.nombre}" con stock 0.`);
    }
  };

  const confirmarEliminar = async () => {
    const m = porEliminar;
    setEliminando(true);
    setErrorEliminar("");
    try {
      await eliminarMaterial(m.id);
      setResultado((r) => ({ ...r, materiales: r.materiales.map((x) => (x.id === m.id ? { ...x, activo: false } : x)) }));
      setPorEliminar(null);
      avisarCambioStock();
      avisar("ok", `Se eliminó ${m.codigo} · "${m.nombre}" del inventario.`);
    } catch (err) {
      if (err.status === 404) {
        setPorEliminar(null);
        setRecarga((n) => n + 1);
        avisar("error", "Ese material ya no existe. Se actualizó el inventario.");
      } else setErrorEliminar(err.message);
    } finally {
      setEliminando(false);
    }
  };

  const alIngresar = (actualizado, mov) => {
    setIngreso(null);
    const bajoStock = actualizado.stockActual <= actualizado.stockMinimo;
    setResultado((r) => ({
      ...r,
      materiales: r.materiales.map((m) => (m.id === actualizado.id ? { ...m, ...actualizado, bajoStock } : m)),
    }));
    avisarCambioStock();
    avisar(
      "ok",
      `Ingresaron ${formatoCantidad(mov.cantidad)} ${textoUnidad(actualizado.unidad, mov.cantidad)} de ${actualizado.nombre}. Stock: ${formatoCantidad(mov.stockResultante)}.`
    );
  };

  return (
    <section className="gestion inv">
      <div className="gestion-cabecera">
        <div>
          <h2>Inventario</h2>
          <p>
            Materiales y repuestos del almacén.
            {!primeraCarga && !resultado.error && (
              <>
                {" "}
                <strong>{materiales.length}</strong> {materiales.length === 1 ? "material" : "materiales"} · valor del stock{" "}
                <strong>{formatoSoles(valorStock)}</strong>.
                {enAlertas.length > 0 && (
                  <span className="inv-alerta-cab">
                    {" "}
                    {enAlertas.length} {enAlertas.length === 1 ? "material está" : "materiales están"} en el stock mínimo.
                  </span>
                )}
              </>
            )}
          </p>
        </div>
        <button type="button" className="btn btn-pri" onClick={() => setFormulario({ material: null })}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo material
        </button>
      </div>

      {/* ---------- Búsqueda ---------- */}
      <div className="filtros">
        <label className="buscador">
          <span className="sr-only">Buscar por código o nombre</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            placeholder="Buscar por código o nombre"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setPagina(0);
            }}
          />
        </label>
        {!primeraCarga && !resultado.error && conteoCategorias.length > 0 && (
          <label className="inv-filtro-cat">
            <span className="sr-only">Filtrar por categoría</span>
            <select
              value={categoria}
              onChange={(e) => {
                setCategoria(e.target.value);
                setPagina(0);
              }}
            >
              <option value="">Todas las categorías ({materiales.length})</option>
              {conteoCategorias.map((c) => (
                <option key={c.prefijo} value={c.prefijo}>
                  {c.nombre} ({c.total})
                </option>
              ))}
              {sinCategoria > 0 && <option value="OTROS">Sin categoría ({sinCategoria})</option>}
            </select>
          </label>
        )}
        {!primeraCarga && !resultado.error && (
          <button
            type="button"
            className={soloBajo ? "inv-filtro-bajo activo" : "inv-filtro-bajo"}
            aria-pressed={soloBajo}
            onClick={() => cambiarSoloBajo(!soloBajo)}
          >
            <span className="inv-punto" aria-hidden="true" />
            Solo bajo stock ({enAlertas.length})
          </button>
        )}
        {(texto || soloBajo || categoria) && !primeraCarga && !resultado.error && (
          <span className="inv-encontrados" role="status">
            {filtrados.length} de {materiales.length}
          </span>
        )}
      </div>

      {/* ---------- Tabla ---------- */}
      <div className={cargando && !primeraCarga ? "tabla-caja actualizando" : "tabla-caja"} aria-busy={cargando}>
        {resultado.error ? (
          <div className="tabla-estado">
            <p className="tabla-estado-titulo">No se pudo cargar el inventario</p>
            <p>{resultado.error}</p>
            <button type="button" className="btn btn-sec" onClick={() => setRecarga((n) => n + 1)}>
              Reintentar
            </button>
          </div>
        ) : !primeraCarga && filtrados.length === 0 ? (
          <div className="tabla-estado">
            <p className="tabla-estado-titulo">
              {!materiales.length ? "El almacén está vacío" : soloBajo && !texto ? "No hay materiales por reponer" : "Sin resultados"}
            </p>
            <p>
              {!materiales.length
                ? "Registra el primer material con el botón «Nuevo material»."
                : soloBajo && !texto
                  ? "Todos los materiales están por encima de su stock mínimo."
                  : texto
                    ? `Ningún material coincide con «${busqueda.trim()}»${soloBajo ? " entre los de bajo stock" : ""}${categoria ? " en esa categoría" : ""}.`
                    : "No hay materiales en esa categoría con los filtros elegidos."}
            </p>
          </div>
        ) : (
          <table className="tabla inv-tabla">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Material</th>
                <th scope="col" className="col-num">Stock</th>
                <th scope="col" className="col-num">Costo unit.</th>
                <th scope="col" className="col-num">Valor en almacén</th>
                <th scope="col"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {primeraCarga
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="fila-esqueleto" aria-hidden="true">
                      <td><span className="esq" /></td>
                      <td><span className="esq esq-largo" /></td>
                      <td><span className="esq" /></td>
                      <td><span className="esq" /></td>
                      <td><span className="esq" /></td>
                      <td />
                    </tr>
                  ))
                : visibles.map((m) => (
                    <tr key={m.id} className={enAlerta(m) ? (m.stockActual === 0 ? "inv-fila-alerta agotado" : "inv-fila-alerta") : undefined}>
                      <td data-label="Código">
                        <span className="inv-codigo">{m.codigo}</span>
                        <span className="inv-cat">{categoriaDeCodigo(m.codigo)?.nombre ?? "Sin categoría"}</span>
                      </td>
                      <td data-label="Material">
                        <div className="servicio-info">
                          <strong>{m.nombre}</strong>
                          <span>Se mide por {textoUnidad(m.unidad, 1)}</span>
                        </div>
                      </td>
                      <td data-label="Stock" className="col-num">
                        <span className="inv-stock">
                          <strong>{formatoCantidad(m.stockActual)}</strong> {textoUnidad(m.unidad, m.stockActual)}
                          <small>mín. {formatoCantidad(m.stockMinimo)}</small>
                          {enAlerta(m) && <span className="inv-etq-alerta">{m.stockActual === 0 ? "Agotado" : "Reponer"}</span>}
                        </span>
                      </td>
                      <td data-label="Costo unit." className="col-num">
                        <span className="precio">{formatoSoles(m.costoUnitario)}</span>
                        <small className="inv-por">por {textoUnidad(m.unidad, 1)}</small>
                      </td>
                      <td data-label="Valor en almacén" className="col-num">
                        <span className="inv-valor">{formatoSoles(m.stockActual * m.costoUnitario)}</span>
                      </td>
                      <td data-label="Acciones" className="col-acciones">
                        <button
                          type="button"
                          className="btn-icono inv-btn-ingreso"
                          onClick={() => setIngreso(m)}
                          aria-label={`Registrar ingreso de ${m.codigo} ${m.nombre}`}
                        >
                          <IconoIngreso />
                          <span>Ingreso</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icono"
                          onClick={() => setFormulario({ material: m })}
                          aria-label={`Editar ${m.codigo} ${m.nombre}`}
                        >
                          <IconoEditar />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icono inv-btn-eliminar"
                          onClick={() => {
                            setPorEliminar(m);
                            setErrorEliminar("");
                          }}
                          aria-label={`Eliminar ${m.codigo} ${m.nombre}`}
                        >
                          <IconoEliminar />
                          <span>Eliminar</span>
                        </button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </div>

      {!resultado.error && (
        <Paginacion pagina={paginaActual} paginas={paginas} total={filtrados.length} tamano={TAMANO} alCambiar={setPagina} />
      )}

      {/* ---------- Registrar / editar ---------- */}
      <Modal
        abierto={!!formulario}
        alCerrar={() => setFormulario(null)}
        titulo={formulario?.material ? "Editar material" : "Nuevo material"}
      >
        {formulario && (
          <FormMaterial
            material={formulario.material}
            codigosUsados={codigosUsados}
            alGuardar={alGuardar}
            alCerrar={() => setFormulario(null)}
          />
        )}
      </Modal>

      {/* ---------- Ingreso de mercadería (T58.2) ---------- */}
      <Modal abierto={!!ingreso} alCerrar={() => setIngreso(null)} titulo="Registrar ingreso">
        {ingreso && <FormIngreso material={ingreso} alGuardar={alIngresar} alCerrar={() => setIngreso(null)} />}
      </Modal>

      {/* ---------- Eliminar ---------- */}
      <Modal abierto={!!porEliminar} alCerrar={() => !eliminando && setPorEliminar(null)} titulo="Eliminar material" pequeno>
        {porEliminar && (
          <div className="confirmar">
            <p>
              ¿Eliminar <strong>{porEliminar.codigo} · {porEliminar.nombre}</strong> del inventario? Dejará de aparecer en el almacén y en los
              presupuestos de los mecánicos. El kardex y las órdenes donde se usó conservan su historial, y el código {porEliminar.codigo} no se
              volverá a usar.
            </p>
            {porEliminar.stockActual > 0 && (
              <p className="inv-eliminar-stock" role="note">
                Aún tiene{" "}
                <strong>
                  {formatoCantidad(porEliminar.stockActual)} {textoUnidad(porEliminar.unidad, porEliminar.stockActual)}
                </strong>{" "}
                en el almacén ({formatoSoles(porEliminar.stockActual * porEliminar.costoUnitario)}), que dejarán de contarse en el inventario.
              </p>
            )}
            {errorEliminar && (
              <p className="form-error-general" role="alert">
                {errorEliminar}
              </p>
            )}
            <div className="form-acciones">
              <button type="button" className="btn btn-sec" onClick={() => setPorEliminar(null)} disabled={eliminando}>
                Cancelar
              </button>
              <button type="button" className="btn btn-peligro" onClick={confirmarEliminar} disabled={eliminando}>
                {eliminando && <span className="btn-spinner" aria-hidden="true" />}
                {eliminando ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Aviso aviso={aviso} alCerrar={cerrarAviso} />
    </section>
  );
}

export default Inventario;
