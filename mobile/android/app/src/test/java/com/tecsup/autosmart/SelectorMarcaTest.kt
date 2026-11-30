package com.tecsup.autosmart

import com.tecsup.autosmart.ui.components.MARCAS
import com.tecsup.autosmart.ui.components.MARCAS_POPULARES
import com.tecsup.autosmart.ui.components.buscarMarcas
import com.tecsup.autosmart.ui.components.marcaOficial
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SelectorMarcaTest {

    @Test fun sinTextoDevuelveTodas() = assertEquals(MARCAS, buscarMarcas(""))

    @Test fun ignoraTildesYMayusculas() = assertEquals("Citroën", buscarMarcas("CITRO").first())

    @Test fun encuentraPorPalabraInterna() = assertTrue("Mercedes-Benz" in buscarMarcas("benz"))

    @Test fun primeroLasQueEmpiezan() = assertEquals("Toyota", buscarMarcas("to").first())

    @Test fun sinCoincidenciasDevuelveVacio() = assertTrue(buscarMarcas("zzzz").isEmpty())

    @Test fun corrigeALaFormaOficial() = assertEquals("Toyota", marcaOficial("  toyota "))

    @Test fun marcaQueNoEstaSeRespeta() = assertEquals("Marca Nueva", marcaOficial(" Marca Nueva "))

    @Test fun lasPopularesEstanEnLaLista() = assertTrue(MARCAS.containsAll(MARCAS_POPULARES))
}
