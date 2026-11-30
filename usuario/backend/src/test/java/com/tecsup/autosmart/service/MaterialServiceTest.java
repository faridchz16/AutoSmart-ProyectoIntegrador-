package com.tecsup.autosmart.service;

import com.tecsup.autosmart.dto.MaterialResponse;
import com.tecsup.autosmart.exception.ConflictException;
import com.tecsup.autosmart.exception.NotFoundException;
import com.tecsup.autosmart.model.EstadoSolicitud;
import com.tecsup.autosmart.model.Material;
import com.tecsup.autosmart.repository.MaterialRepository;
import com.tecsup.autosmart.repository.SolicitudMaterialRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MaterialServiceTest {

    private MaterialRepository materialRepository;
    private SolicitudMaterialRepository solicitudRepository;
    private MaterialService service;
    private Material filtro;

    @BeforeEach
    void preparar() {
        materialRepository = mock(MaterialRepository.class);
        solicitudRepository = mock(SolicitudMaterialRepository.class);
        service = new MaterialService(materialRepository, solicitudRepository);

        filtro = material(1L, "FIL-001", "Filtro de aceite", true);
        when(materialRepository.findById(1L)).thenReturn(Optional.of(filtro));
        when(materialRepository.save(any(Material.class))).thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void eliminarDesactivaElMaterialSinBorrarlo() {
        service.eliminar(1L);

        assertFalse(filtro.isActivo());
        verify(materialRepository).save(filtro);
        verify(materialRepository, never()).delete(any());
    }

    @Test
    void noEliminaSiTieneSolicitudesPendientes() {
        when(solicitudRepository.existsByMaterial_IdMaterialAndEstado(1L, EstadoSolicitud.PENDIENTE)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class, () -> service.eliminar(1L));
        assertEquals("El material tiene solicitudes pendientes", error.getMessage());
        assertTrue(filtro.isActivo());
    }

    @Test
    void noEliminaDosVeces() {
        filtro.setActivo(false);

        ConflictException error = assertThrows(ConflictException.class, () -> service.eliminar(1L));
        assertEquals("El material ya fue eliminado", error.getMessage());
    }

    @Test
    void eliminarUnMaterialInexistenteDa404() {
        assertThrows(NotFoundException.class, () -> service.eliminar(99L));
    }

    @Test
    void reactivarVuelveAActivarlo() {
        filtro.setActivo(false);

        MaterialResponse res = service.reactivar(1L);

        assertTrue(res.isActivo());
    }

    @Test
    void porDefectoSoloListaActivosYConElFiltroListaTodos() {
        Material aceite = material(2L, "LUB-001", "Aceite 10W-40", false);
        when(materialRepository.findByActivoTrueOrderByNombreAsc()).thenReturn(List.of(filtro));
        when(materialRepository.findAllByOrderByNombreAsc()).thenReturn(List.of(aceite, filtro));

        assertEquals(1, service.listar(null, false, false).size());
        List<MaterialResponse> todos = service.listar(null, false, true);
        assertEquals(2, todos.size());
        assertFalse(todos.get(0).isActivo());
    }

    @Test
    void unMaterialEliminadoNoAceptaMovimientos() {
        filtro.setActivo(false);

        ConflictException error = assertThrows(ConflictException.class, filtro::validarActivo);
        assertEquals("El material fue eliminado", error.getMessage());
    }

    private Material material(Long id, String codigo, String nombre, boolean activo) {
        Material m = new Material();
        m.setIdMaterial(id);
        m.setCodigo(codigo);
        m.setNombre(nombre);
        m.setUnidad("unidad");
        m.setCostoUnitario(new BigDecimal("25.00"));
        m.setStockActual(10);
        m.setStockMinimo(2);
        m.setActivo(activo);
        return m;
    }
}