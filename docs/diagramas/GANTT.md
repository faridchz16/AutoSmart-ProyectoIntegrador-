# Diagrama de Gantt

Planificación del proyecto en **4 sprints**, del 30 de septiembre al 30 de noviembre de 2026. Las fechas de cada actividad salen del historial de commits del repositorio, y cada sprint cierra con su etiqueta (`sprint-1` a `sprint-4`).

![Diagrama de Gantt de AutoSmart](img/GANTT.png)

Cómo leerlo: a la izquierda está el responsable y la tarea; a la derecha, la barra con el color de cada integrante (azul Farid, verde Jordan, naranja Yony, gris Equipo) y su duración en días. El rombo marca el cierre de cada sprint con su etiqueta en GitHub.

La misma planificación en Mermaid:

```mermaid
%%{init: {"gantt": {"barHeight": 22, "barGap": 6, "topPadding": 60, "leftPadding": 170, "fontSize": 13, "sectionFontSize": 14, "numberSectionStyles": 2}}}%%
gantt
    title AutoSmart · Cronograma por sprint y responsable
    dateFormat YYYY-MM-DD
    axisFormat %d/%m
    tickInterval 1week
    todayMarker off

    section Sprint 1
    Equipo · Planificación             :done, s1a, 2026-09-30, 3d
    Farid · Backend – acceso y usuarios :done, s1b, 2026-10-03, 10d
    Jordan · Web – login y panel admin  :done, s1c, 2026-10-06, 7d
    Yony · Móvil – inicio de sesión     :done, s1d, 2026-10-06, 9d
    Equipo · Pruebas e integración     :done, s1e, 2026-10-13, 4d
    Cierre Sprint 1                    :milestone, m1, 2026-10-16, 0d

    section Sprint 2
    Farid · BD – citas y horarios       :done, s2a, 2026-10-17, 10d
    Farid · Backend – reservas y agenda :done, s2b, 2026-10-17, 10d
    Jordan · Web – agenda y reservas    :done, s2c, 2026-10-17, 10d
    Yony · Móvil – reserva y mis citas  :done, s2d, 2026-10-19, 8d
    Cierre Sprint 2                    :milestone, m2, 2026-10-26, 0d

    section Sprint 3
    Farid · BD – órdenes e inventario   :done, s3a, 2026-11-01, 9d
    Farid · Backend – órdenes y push    :done, s3b, 2026-11-01, 10d
    Farid · Panel Django               :done, s3c, 2026-11-05, 4d
    Jordan · Web – órdenes e inventario :done, s3d, 2026-11-02, 9d
    Yony · Móvil – seguimiento          :done, s3e, 2026-10-31, 11d
    Cierre Sprint 3                    :milestone, m3, 2026-11-10, 0d

    section Sprint 4
    Farid · Panel Django – nuevas tablas :done, s4a, 2026-11-14, 2d
    Farid · Backend – pagos y chatbot   :done, s4b, 2026-11-15, 15d
    Farid · BD – pagos y calificaciones :done, s4c, 2026-11-16, 14d
    Jordan · Web – panel cliente y reportes :done, s4d, 2026-11-23, 8d
    Yony · Móvil – pagos y asistente ARI :done, s4e, 2026-11-12, 19d
    Equipo · Documentación y entrega   :done, s4f, 2026-11-28, 3d
    Cierre Sprint 4                    :milestone, m4, 2026-11-30, 0d
```

## Resumen por sprint

| Sprint | Fechas | Entregable principal |
|---|---|---|
| Sprint 1 | 30/09 – 16/10 | Registro, login con JWT, recuperación de contraseña, vehículos, servicios y gestión de usuarios |
| Sprint 2 | 17/10 – 26/10 | Turnos libres, reserva de citas con ticket, agenda del mecánico, horario del taller y feriados |
| Sprint 3 | 27/10 – 10/11 | Orden de trabajo, checklist, diagnóstico, presupuesto, inventario con kardex, seguimiento y push |
| Sprint 4 | 11/11 – 30/11 | Pagos y comprobante PDF, calificaciones, chatbot, asistente ARI, métricas y reportes |

## Equipo

| Integrante | Responsabilidad |
|---|---|
| Farid Chávez | Backend (Spring Boot), base de datos y panel Django |
| Jordan | Aplicación web (React) |
| Yony | Aplicación móvil (Android) |
