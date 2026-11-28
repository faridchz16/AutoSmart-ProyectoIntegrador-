package com.tecsup.autosmart.service;

import com.tecsup.autosmart.event.CitaEstadoEvent;
import com.tecsup.autosmart.exception.ConflictException;
import com.tecsup.autosmart.model.Cita;
import com.tecsup.autosmart.model.EstadoCita;
import com.tecsup.autosmart.model.OrdenTrabajo;
import com.tecsup.autosmart.model.Servicio;
import com.tecsup.autosmart.model.Usuario;
import com.tecsup.autosmart.model.Vehiculo;
import com.tecsup.autosmart.repository.CitaRepository;
import com.tecsup.autosmart.repository.OrdenTrabajoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class OrdenTrabajoServiceTest {

    private ApplicationEventPublisher eventos;
    private OrdenTrabajoService service;
    private Cita cita;

    @BeforeEach
    void preparar() {
        CitaRepository citaRepository = mock(CitaRepository.class);
        OrdenTrabajoRepository ordenRepository = mock(OrdenTrabajoRepository.class);
        eventos = mock(ApplicationEventPublisher.class);
        service = new OrdenTrabajoService(citaRepository, ordenRepository, eventos);

        Usuario mecanico = new Usuario();
        mecanico.setCorreo("mecanico@mail.com");
        Usuario cliente = new Usuario();
        cliente.setFcmToken("token-celular");
        Vehiculo vehiculo = new Vehiculo();
        vehiculo.setPlaca("DEF-456");
        Servicio servicio = new Servicio();
        servicio.setNombre("Cambio de aceite");

        cita = new Cita();
        cita.setIdCita(7L);
        cita.setTicket("AS-2026-00007");
        cita.setMecanico(mecanico);
        cita.setCliente(cliente);
        cita.setVehiculo(vehiculo);
        cita.setServicio(servicio);
        cita.setEstado(EstadoCita.CONFIRMADA);

        when(citaRepository.buscarDetalle(7L)).thenReturn(Optional.of(cita));
        when(ordenRepository.save(any(OrdenTrabajo.class))).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void alIniciarLaAtencionPublicaElAvisoEnProceso() {
        service.iniciarAtencion("mecanico@mail.com", 7L);

        ArgumentCaptor<CitaEstadoEvent> evento = ArgumentCaptor.forClass(CitaEstadoEvent.class);
        verify(eventos).publishEvent(evento.capture());
        assertEquals(EstadoCita.EN_PROCESO, evento.getValue().estado());
        assertEquals("token-celular", evento.getValue().tokenCliente());
        assertEquals("DEF-456", evento.getValue().placa());
    }

    @Test
    void siLaCitaNoEstaConfirmadaNoPublicaNada() {
        cita.setEstado(EstadoCita.PENDIENTE);

        assertThrows(ConflictException.class, () -> service.iniciarAtencion("mecanico@mail.com", 7L));
        verify(eventos, never()).publishEvent(any());
    }
}