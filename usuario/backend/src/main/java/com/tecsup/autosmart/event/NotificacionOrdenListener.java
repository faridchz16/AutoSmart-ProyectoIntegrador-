package com.tecsup.autosmart.event;

import com.tecsup.autosmart.service.NotificacionPushService;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

@Component
public class NotificacionOrdenListener {

    private final NotificacionPushService pushService;

    public NotificacionOrdenListener(NotificacionPushService pushService) {
        this.pushService = pushService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void alFinalizarOrden(OrdenFinalizadaEvent evento) {
        pushService.enviar(
                evento.tokenCliente(),
                "Tu vehículo está listo",
                "El servicio " + evento.servicio() + " de tu vehículo " + evento.placa()
                        + " terminó. Ya puedes recogerlo.",
                Map.of(
                        "tipo", "ORDEN_FINALIZADA",
                        "idOrden", String.valueOf(evento.idOrden()),
                        "idCita", String.valueOf(evento.idCita()),
                        "ticket", evento.ticket()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void alCambiarEstadoCita(CitaEstadoEvent evento) {
        String titulo;
        String cuerpo;
        switch (evento.estado()) {
            case EN_PROCESO -> {
                titulo = "Tu vehículo está en el taller";
                cuerpo = "El mecánico empezó el servicio " + evento.servicio() + " de tu vehículo "
                        + evento.placa() + ". Toca para ver el avance.";
            }
            case ESPERA_APROBACION -> {
                titulo = "Presupuesto por aprobar";
                cuerpo = "El mecánico envió un presupuesto" + monto(evento.monto()) + " para tu vehículo "
                        + evento.placa() + ". Toca para revisarlo.";
            }
            default -> {
                return;
            }
        }
        pushService.enviar(
                evento.tokenCliente(),
                titulo,
                cuerpo,
                Map.of(
                        "tipo", evento.estado().name(),
                        "idCita", String.valueOf(evento.idCita()),
                        "ticket", evento.ticket()));
    }

    private String monto(BigDecimal monto) {
        return monto == null ? "" : " de S/ " + monto.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }
}