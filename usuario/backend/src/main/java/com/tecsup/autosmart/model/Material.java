package com.tecsup.autosmart.model;

import com.tecsup.autosmart.exception.ConflictException;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "materiales")
public class Material {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_material")
    private Long idMaterial;

    @Column(name = "codigo", nullable = false, unique = true, length = 30)
    private String codigo;

    @Column(name = "nombre", nullable = false, length = 100)
    private String nombre;

    @Column(name = "unidad", nullable = false, length = 20)
    private String unidad;

    @Column(name = "costo_unitario", nullable = false, precision = 10, scale = 2)
    private BigDecimal costoUnitario;

    @Column(name = "stock_actual", nullable = false)
    private Integer stockActual = 0;

    @Column(name = "stock_minimo", nullable = false)
    private Integer stockMinimo;

    @Column(name = "activo", nullable = false, columnDefinition = "TINYINT(1) NOT NULL DEFAULT 1")
    private boolean activo = true;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public Material() {}

    public Long getIdMaterial() { return idMaterial; }
    public void setIdMaterial(Long idMaterial) { this.idMaterial = idMaterial; }
    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }
    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }
    public String getUnidad() { return unidad; }
    public void setUnidad(String unidad) { this.unidad = unidad; }
    public BigDecimal getCostoUnitario() { return costoUnitario; }
    public void setCostoUnitario(BigDecimal costoUnitario) { this.costoUnitario = costoUnitario; }
    public Integer getStockActual() { return stockActual; }
    public void setStockActual(Integer stockActual) { this.stockActual = stockActual; }
    public Integer getStockMinimo() { return stockMinimo; }
    public void setStockMinimo(Integer stockMinimo) { this.stockMinimo = stockMinimo; }
    public boolean isActivo() { return activo; }
    public void setActivo(boolean activo) { this.activo = activo; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }

    public boolean isBajoStock() {
        return stockActual <= stockMinimo;
    }

    public void validarActivo() {
        if (!activo) {
            throw new ConflictException("El material fue eliminado");
        }
    }

    public void desactivar() {
        if (!activo) {
            throw new ConflictException("El material ya fue eliminado");
        }
        activo = false;
    }

    public void reactivar() {
        if (activo) {
            throw new ConflictException("El material ya esta activo");
        }
        activo = true;
    }

    public void ingresar(int cantidad) {
        stockActual = stockActual + cantidad;
    }

    public BigDecimal descontar(int cantidad) {
        if (stockActual < cantidad) {
            throw new ConflictException("Stock insuficiente de " + nombre + ": disponible " + stockActual
                    + ", requerido " + cantidad);
        }
        stockActual = stockActual - cantidad;
        return costoUnitario.multiply(BigDecimal.valueOf(cantidad));
    }
}