package com.tecsup.autosmart.event;

import com.tecsup.autosmart.model.EstadoCita;

import java.math.BigDecimal;

public record CitaEstadoEvent(Long idCita, String ticket, String placa, String servicio,
                              EstadoCita estado, BigDecimal monto, String tokenCliente) {
}