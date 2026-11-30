package com.tecsup.autosmart.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.outlined.DirectionsCar
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tecsup.autosmart.ui.cliente.coloresCliente
import java.text.Normalizer

/** Marcas que se venden o circulan en el Perú, de la A a la Z (la misma lista que usa la web). */
val MARCAS = listOf(
    "Alfa Romeo", "Aston Martin", "Audi", "BAIC", "Bentley", "BMW", "Brilliance", "BYD", "Changan", "Chery", "Chevrolet",
    "Chrysler", "Citroën", "Cupra", "Daewoo", "Daihatsu", "DFSK", "Dodge", "Dongfeng", "DS", "Exeed", "FAW", "Ferrari", "Fiat",
    "Ford", "Foton", "GAC", "Geely", "Great Wall", "Haima", "Haval", "Hino", "Honda", "Hyundai", "Infiniti", "Isuzu", "JAC",
    "Jaecoo", "Jaguar", "Jeep", "Jetour", "JMC", "Kaiyi", "Kia", "King Long", "Lamborghini", "Land Rover", "Lexus", "Lifan",
    "Mahindra", "Maserati", "Maxus", "Mazda", "McLaren", "Mercedes-Benz", "MG", "Mini", "Mitsubishi", "Nissan", "Omoda", "Opel",
    "Peugeot", "Porsche", "RAM", "Renault", "Rolls-Royce", "Seat", "Shineray", "Skoda", "Soueast", "SsangYong (KGM)", "Subaru",
    "Suzuki", "Tank", "Tesla", "Toyota", "Volkswagen", "Volvo"
)

/** Las más vendidas en el Perú: se muestran primero cuando aún no se escribe nada. */
val MARCAS_POPULARES = listOf(
    "Toyota", "Kia", "Hyundai", "Changan", "Chevrolet", "Suzuki", "Nissan", "Mitsubishi", "Volkswagen", "Mazda", "JAC", "Geely",
    "Chery", "DFSK", "Ford", "Jetour", "Great Wall", "Subaru", "Honda", "Renault"
)

private fun normalizar(texto: String): String =
    Normalizer.normalize(texto, Normalizer.Form.NFD).replace(Regex("\\p{Mn}+"), "").lowercase().trim()

/** Marcas que coinciden con lo escrito, sin importar tildes ni mayúsculas:
 *  primero las que empiezan así, luego las que tienen una palabra que empieza así y al final las que lo contienen. */
fun buscarMarcas(texto: String): List<String> {
    val q = normalizar(texto)
    if (q.isEmpty()) return MARCAS
    val normal = MARCAS.map { it to normalizar(it) }
    val empiezan = normal.filter { (_, n) -> n.startsWith(q) }.map { it.first }
    val palabra = normal.filter { (m, n) -> m !in empiezan && n.split(Regex("[\\s()-]+")).any { it.startsWith(q) } }.map { it.first }
    val contienen = normal.filter { (m, n) -> n.contains(q) && m !in empiezan && m !in palabra }.map { it.first }
    return empiezan + palabra + contienen
}

/** "toyota" -> "Toyota"; si no es una marca de la lista se deja como la escribió el cliente. */
fun marcaOficial(texto: String): String = MARCAS.firstOrNull { normalizar(it) == normalizar(texto) } ?: texto.trim()

/** Campo "Marca" con buscador: al tocarlo muestra las más vendidas y todas de la A a la Z;
 *  al escribir filtra (p. ej. "citro" -> Citroën, "benz" -> Mercedes-Benz). Si la marca no está, se usa tal cual. */
@Composable
fun SelectorMarca(
    valor: String,
    alCambiar: (String) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isError: Boolean = false
) {
    val c = coloresCliente()
    val foco = LocalFocusManager.current
    var abierto by remember { mutableStateOf(false) }
    val resultados = remember(valor) { buscarMarcas(valor) }

    val elegir: (String) -> Unit = { marca ->
        alCambiar(marca)
        abierto = false
        foco.clearFocus()
    }

    Column(modifier.fillMaxWidth()) {
        OutlinedTextField(
            value = valor,
            onValueChange = { alCambiar(it); abierto = true },
            label = { Text("Marca") },
            placeholder = { Text("Busca o escribe la marca") },
            leadingIcon = { Icon(Icons.Outlined.DirectionsCar, contentDescription = null) },
            trailingIcon = {
                Row {
                    if (valor.isNotEmpty() && enabled) {
                        IconButton(onClick = { alCambiar(""); abierto = true }) {
                            Icon(Icons.Filled.Close, contentDescription = "Borrar marca")
                        }
                    }
                    IconButton(onClick = { abierto = !abierto }, enabled = enabled) {
                        Icon(
                            if (abierto) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown,
                            contentDescription = if (abierto) "Cerrar lista de marcas" else "Ver lista de marcas"
                        )
                    }
                }
            },
            singleLine = true,
            enabled = enabled,
            isError = isError,
            modifier = Modifier
                .fillMaxWidth()
                .onFocusChanged { estado ->
                    if (estado.isFocused) abierto = true
                    else if (valor.isNotBlank()) {
                        // Al salir del campo se corrige a la forma oficial ("toyota" -> "Toyota")
                        val oficial = marcaOficial(valor)
                        if (oficial != valor) alCambiar(oficial)
                    }
                }
        )

        if (abierto && enabled) {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = c.superficie,
                border = BorderStroke(1.dp, c.borde),
                shadowElevation = 6.dp,
                modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
            ) {
                Column(
                    Modifier
                        .heightIn(max = 280.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(vertical = 6.dp)
                ) {
                    if (valor.isBlank()) {
                        TituloGrupoMarca("Más vendidas en el Perú")
                        MARCAS_POPULARES.forEach { FilaMarca(it, it == valor) { elegir(it) } }
                        HorizontalDivider(color = c.borde, modifier = Modifier.padding(vertical = 4.dp))
                        TituloGrupoMarca("Todas las marcas (A–Z)")
                        MARCAS.forEach { FilaMarca(it, it == valor) { elegir(it) } }
                    } else if (resultados.isEmpty()) {
                        Text(
                            "No está en la lista.",
                            fontSize = 13.sp, color = c.textoSecundario,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                        )
                        FilaMarca("Usar \"${valor.trim()}\"", false) { elegir(valor.trim()) }
                    } else {
                        resultados.forEach { FilaMarca(it, normalizar(it) == normalizar(valor)) { elegir(it) } }
                    }
                }
            }
        }
    }
}

@Composable
private fun TituloGrupoMarca(texto: String) {
    Text(
        texto.uppercase(),
        fontSize = 11.sp, fontWeight = FontWeight.Bold, color = coloresCliente().textoSecundario,
        modifier = Modifier.padding(start = 16.dp, top = 8.dp, bottom = 4.dp)
    )
}

@Composable
private fun FilaMarca(texto: String, seleccionada: Boolean, onClick: () -> Unit) {
    val c = coloresCliente()
    Row(
        Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            texto,
            fontSize = 15.sp,
            fontWeight = if (seleccionada) FontWeight.Bold else FontWeight.Normal,
            color = if (seleccionada) c.azul else c.texto
        )
    }
}
