import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Recuperar from "./pages/Recuperar";
import RestablecerPassword from "./pages/RestablecerPassword";
import NoAutorizado from "./pages/NoAutorizado";
import NoEncontrado from "./pages/NoEncontrado";
import RutaProtegida from "./components/RutaProtegida";
import AdminLayout from "./layouts/AdminLayout";
import MecanicoLayout from "./layouts/MecanicoLayout";
import ClienteLayout from "./layouts/ClienteLayout";

/* Las pantallas de cada panel se cargan recién cuando se abren (code splitting): la página pública y el
   login descargan mucho menos. Mientras llega una pantalla, el panel muestra «Cargando…» (PanelLayout). */
const Resumen = lazy(() => import("./pages/admin/Resumen"));
const Usuarios = lazy(() => import("./pages/admin/Usuarios"));
const Servicios = lazy(() => import("./pages/admin/Servicios"));
const Reservas = lazy(() => import("./pages/admin/Reservas"));
const Taller = lazy(() => import("./pages/admin/Taller"));
const Inventario = lazy(() => import("./pages/admin/Inventario"));
const Solicitudes = lazy(() => import("./pages/admin/Solicitudes"));
const Indicadores = lazy(() => import("./pages/admin/Indicadores"));
const Pagos = lazy(() => import("./pages/admin/Pagos"));
const HistorialPlaca = lazy(() => import("./pages/admin/HistorialPlaca"));
const CalificacionesAdmin = lazy(() => import("./pages/admin/Calificaciones"));
const Derivaciones = lazy(() => import("./pages/admin/Derivaciones"));
const PreguntasChatbot = lazy(() => import("./pages/admin/PreguntasChatbot"));
const InicioMecanico = lazy(() => import("./pages/mecanico/Inicio"));
const Agenda = lazy(() => import("./pages/mecanico/Agenda"));
const CitasHoy = lazy(() => import("./pages/mecanico/CitasHoy"));
const Horarios = lazy(() => import("./pages/mecanico/Horarios"));
const Bloqueos = lazy(() => import("./pages/mecanico/Bloqueos"));
const Perfil = lazy(() => import("./pages/mecanico/Perfil"));
const OrdenTrabajo = lazy(() => import("./pages/mecanico/OrdenTrabajo"));
const Calificaciones = lazy(() => import("./pages/mecanico/Calificaciones"));
const InicioCliente = lazy(() => import("./pages/cliente/Inicio"));
const PerfilCliente = lazy(() => import("./pages/cliente/Perfil"));
const VehiculosCliente = lazy(() => import("./pages/cliente/Vehiculos"));
const ReservarCita = lazy(() => import("./pages/cliente/Reservar"));
const MisCitas = lazy(() => import("./pages/cliente/MisCitas"));
const SeguimientoCita = lazy(() => import("./pages/cliente/Seguimiento"));
const PagarServicio = lazy(() => import("./pages/cliente/Pagar"));
const DetalleMantenimiento = lazy(() => import("./pages/cliente/DetalleMantenimiento"));
const HistorialVehiculo = lazy(() => import("./pages/cliente/HistorialVehiculo"));
const Historial = lazy(() => import("./pages/mecanico/Historial"));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          {/* Páginas públicas */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/recuperar/nueva" element={<RestablecerPassword />} />
          <Route path="/sin-acceso" element={<NoAutorizado />} />

          {/* Panel de administración: solo con sesión iniciada y rol ADMIN */}
          <Route element={<RutaProtegida roles={["ADMIN"]} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Resumen />} />
              <Route path="indicadores" element={<Indicadores />} />
              <Route path="reservas" element={<Reservas />} />
              <Route path="pagos" element={<Pagos />} />
              <Route path="historial-placa" element={<HistorialPlaca />} />
              <Route path="calificaciones" element={<CalificacionesAdmin />} />
              <Route path="derivaciones" element={<Derivaciones />} />
              <Route path="preguntas-chatbot" element={<PreguntasChatbot />} />
              <Route path="usuarios" element={<Usuarios />} />
              <Route path="servicios" element={<Servicios />} />
              <Route path="inventario" element={<Inventario />} />
              <Route path="solicitudes" element={<Solicitudes />} />
              <Route path="taller" element={<Taller />} />
            </Route>
          </Route>

          {/* Panel del mecánico: solo con sesión iniciada y rol MECANICO (TEC2.1) */}
          <Route element={<RutaProtegida roles={["MECANICO"]} />}>
            <Route path="/mecanico" element={<MecanicoLayout />}>
              <Route index element={<InicioMecanico />} />
              <Route path="agenda" element={<Agenda />} />
              <Route path="citas-hoy" element={<CitasHoy />} />
              <Route path="horarios" element={<Horarios />} />
              <Route path="bloqueos" element={<Bloqueos />} />
              <Route path="perfil" element={<Perfil />} />
              <Route path="historial" element={<Historial />} />
              <Route path="calificaciones" element={<Calificaciones />} />
              <Route path="citas/:idCita/orden" element={<OrdenTrabajo />} />
            </Route>
          </Route>

          {/* Panel del cliente: solo con sesión iniciada y rol CLIENTE (Sprint 4) */}
          <Route element={<RutaProtegida roles={["CLIENTE"]} />}>
            <Route path="/cliente" element={<ClienteLayout />}>
              <Route index element={<InicioCliente />} />
              <Route path="reservar" element={<ReservarCita />} />
              <Route path="citas" element={<MisCitas />} />
              <Route path="citas/:id" element={<SeguimientoCita />} />
              <Route path="citas/:id/pago" element={<PagarServicio />} />
              <Route path="citas/:id/detalle" element={<DetalleMantenimiento />} />
              <Route path="vehiculos" element={<VehiculosCliente />} />
              <Route path="vehiculos/:id/historial" element={<HistorialVehiculo />} />
              <Route path="perfil" element={<PerfilCliente />} />
            </Route>
          </Route>

          {/* Cualquier otra dirección */}
          <Route path="*" element={<NoEncontrado />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
