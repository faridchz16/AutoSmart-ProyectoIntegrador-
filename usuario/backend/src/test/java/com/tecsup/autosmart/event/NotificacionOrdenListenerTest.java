package com.tecsup.autosmart.event;

import com.tecsup.autosmart.model.EstadoCita;
import com.tecsup.autosmart.service.NotificacionPushService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class NotificacionOrdenListenerTest {

    private NotificacionPushService pushService;
    private NotificacionOrdenListener listener;

    @BeforeEach
    void preparar() {
        pushService = mock(NotificacionPushService.class);
        listener = new NotificacionOrdenListener(pushService);
    }

    @Test
    @SuppressWarnings("unchecked")
    void avisaCuandoElVehiculoEntraAlTaller() {
        listener.alCambiarEstadoCita(new CitaEstadoEvent(7L, "AS-2026-00007", "DEF-456", "Cambio de aceite",
                EstadoCita.EN_PROCESO, null, "token-celular"));

        ArgumentCaptor<String> cuerpo = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Map<String, String>> datos = ArgumentCaptor.forClass(Map.class);
        verify(pushService).enviar(eq("token-celular"), eq("Tu vehículo está en el taller"), cuerpo.capture(), datos.capture());

        assertTrue(cuerpo.getValue().contains("Cambio de aceite"));
        assertTrue(cuerpo.getValue().contains("DEF-456"));
        assertEquals("EN_PROCESO", datos.getValue().get("tipo"));
        assertEquals("7", datos.getValue().get("idCita"));
        assertEquals("AS-2026-00007", datos.getValue().get("ticket"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void avisaDelPresupuestoConSuMonto() {
        listener.alCambiarEstadoCita(new CitaEstadoEvent(7L, "AS-2026-00007", "DEF-456", "Cambio de aceite",
                EstadoCita.ESPERA_APROBACION, new BigDecimal("120"), "token-celular"));

        ArgumentCaptor<String> cuerpo = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Map<String, String>> datos = ArgumentCaptor.forClass(Map.class);
        verify(pushService).enviar(eq("token-celular"), eq("Presupuesto por aprobar"), cuerpo.capture(), datos.capture());

        assertTrue(cuerpo.getValue().contains("S/ 120.00"));
        assertEquals("ESPERA_APROBACION", datos.getValue().get("tipo"));
    }

    @Test
    void noAvisaDeOtrosEstados() {
        listener.alCambiarEstadoCita(new CitaEstadoEvent(7L, "AS-2026-00007", "DEF-456", "Cambio de aceite",
                EstadoCita.CONFIRMADA, null, "token-celular"));

        verify(pushService, never()).enviar(anyString(), anyString(), anyString(), any());
    }
}