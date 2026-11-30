package com.tecsup.autosmart.service;

import com.tecsup.autosmart.dto.HorarioRequest;
import com.tecsup.autosmart.dto.HorarioResponse;
import com.tecsup.autosmart.exception.BadRequestException;
import com.tecsup.autosmart.exception.ConflictException;
import com.tecsup.autosmart.model.HorarioMecanico;
import com.tecsup.autosmart.model.Usuario;
import com.tecsup.autosmart.repository.HorarioMecanicoRepository;
import com.tecsup.autosmart.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class HorarioMecanicoServiceTest {

    private HorarioMecanicoRepository horarioRepository;
    private HorarioMecanicoService service;
    private List<HorarioMecanico> anteriores;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void preparar() {
        UsuarioRepository usuarioRepository = mock(UsuarioRepository.class);
        horarioRepository = mock(HorarioMecanicoRepository.class);
        service = new HorarioMecanicoService(usuarioRepository, horarioRepository);

        Usuario mecanico = new Usuario();
        mecanico.setCorreo("mecanico@mail.com");
        when(usuarioRepository.findByCorreo("mecanico@mail.com")).thenReturn(Optional.of(mecanico));

        HorarioMecanico viejo = new HorarioMecanico();
        viejo.setMecanico(mecanico);
        viejo.setDiaSemana(1);
        viejo.setHoraInicio(LocalTime.of(9, 0));
        viejo.setHoraFin(LocalTime.of(17, 0));
        anteriores = List.of(viejo);
        when(horarioRepository.findByMecanicoOrderByDiaSemanaAscHoraInicioAsc(mecanico)).thenReturn(anteriores);
        when(horarioRepository.saveAll(anyList())).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void reemplazaLaSemanaCompletaYDevuelveLosTramosOrdenados() {
        List<HorarioResponse> res = service.reemplazarSemana("mecanico@mail.com", List.of(
                tramo(2, "14:00", "18:00"),
                tramo(1, "14:00", "18:00"),
                tramo(1, "08:00", "13:00")));

        verify(horarioRepository).deleteAll(anteriores);
        assertEquals(3, res.size());
        assertEquals(1, res.get(0).getDiaSemana());
        assertEquals("08:00", res.get(0).getHoraInicio());
        assertEquals(2, res.get(2).getDiaSemana());
    }

    @Test
    void permiteTramosSeguidosSinCruce() {
        List<HorarioResponse> res = service.reemplazarSemana("mecanico@mail.com", List.of(
                tramo(3, "08:00", "13:00"),
                tramo(3, "13:00", "18:00")));

        assertEquals(2, res.size());
    }

    @Test
    void rechazaTramosQueSeCruzanYNoBorraNada() {
        assertThrows(ConflictException.class, () -> service.reemplazarSemana("mecanico@mail.com", List.of(
                tramo(1, "08:00", "13:00"),
                tramo(1, "12:00", "18:00"))));

        verify(horarioRepository, never()).deleteAll(any());
        verify(horarioRepository, never()).saveAll(anyList());
    }

    @Test
    void rechazaUnTramoConHoraFinAntesDelInicio() {
        assertThrows(BadRequestException.class, () -> service.reemplazarSemana("mecanico@mail.com", List.of(
                tramo(1, "18:00", "08:00"))));

        verify(horarioRepository, never()).deleteAll(any());
    }

    private HorarioRequest tramo(int dia, String inicio, String fin) {
        HorarioRequest req = new HorarioRequest();
        req.setDiaSemana(dia);
        req.setHoraInicio(LocalTime.parse(inicio));
        req.setHoraFin(LocalTime.parse(fin));
        return req;
    }
}