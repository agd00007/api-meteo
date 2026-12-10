import express from 'express';
import { capitales } from './data/capitales.js';
import cors from 'cors';
import 'dotenv/config';

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());

const urlBase = "https://archive-api.open-meteo.com/v1/archive"

// Comprobamos que el servidor funciona

app.get("/api/salud", (req, res) => {

    res.json({
        estado: "ok",
        servicio: "api-meteo-es",
        fecha: new Date().toISOString()
    })

})

// Pedimos las ciudades y las provincias

app.get("/api/capitales", (req, res) => {

    const q = (req.query.q || '').trim().toLowerCase();

    const ciudades = capitales.filter((ciudad) => {

        if ((q === "") ||
            (ciudad.nombre.toLowerCase().includes(q)) ||
            (ciudad.provincia.toLowerCase().includes(q))) {

            return true
        }

        return false
    })

    res.json({
        total: ciudades.length,
        datos: ciudades
    })

})

// Consultamos la meteorología

app.get("/api/meteorologia", async (req, res) => {

    // Recogemos los parámetros de la petición

    const capital = (req.query.capital || "").trim().toLowerCase()
    const fechaInicio = (req.query.fechaInicio || "").trim()
    const fechaFin = (req.query.fechaFin || "").trim()
    const agrupacion = (req.query.agrupacion || "hora").trim().toLowerCase()

    // Buscamos la capital

    const buscarcapital = capitales.find((ciudad) => {
        return ciudad.id === capital
    })

    // Comprobamos que la capital existe

    if (buscarcapital === undefined) {
        return res.status(404).json({
            error: "Capital no encontrada"
        })
    }

    // Comprobamos que se han introducido ambas fechas

    if ((fechaInicio === "") || (fechaFin === "")) {
        return res.status(400).json({
            error: "Fecha no introducida"
        })
    }

    // Comprobamos el formato de las fechas

    if ((!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)) ||
        (!/^\d{4}-\d{2}-\d{2}$/.test(fechaFin))) {

        return res.status(400).json({
            error: "Formato de fecha no válido"
        })
    }

    // Convertimos las fechas

    const inicio = new Date(fechaInicio)
    const fin = new Date(fechaFin)

    // Comprobamos que JavaScript puede interpretar las fechas

    if ((isNaN(inicio.getTime())) || (isNaN(fin.getTime()))) {

        return res.status(400).json({
            error: "Fecha no válida"
        })
    }

    // Comprobamos que las fechas existen en el calendario

    if ((inicio.toISOString().slice(0, 10) !== fechaInicio) ||
        (fin.toISOString().slice(0, 10) !== fechaFin)) {

        return res.status(400).json({
            error: "Fecha no válida"
        })
    }

    // Comprobamos que la fecha de inicio no es posterior a la de fin

    if (inicio > fin) {

        return res.status(400).json({
            error: "La fecha de inicio no puede ser posterior a la fecha de fin"
        })
    }

    // Comprobamos que el intervalo no supera los 365 días

    const dias = (fin - inicio) / (1000 * 60 * 60 * 24) + 1

    if (dias > 365) {

        return res.status(400).json({
            error: "El intervalo no puede superar los 365 días"
        })
    }

    // Comprobamos que la agrupación es válida

    if ((agrupacion !== "hora") &&
        (agrupacion !== "dia") &&
        (agrupacion !== "mes")) {

        return res.status(400).json({
            error: "Agrupación no válida"
        })
    }

    // Creamos la URL de petición a Open-Meteo

    const url = `${urlBase}?latitude=${buscarcapital.latitud}&longitude=${buscarcapital.longitud}&start_date=${fechaInicio}&end_date=${fechaFin}&timezone=Europe/Madrid&hourly=temperature_2m,precipitation`

    try {

        // Solicitamos los datos a la API externa

        const respuesta = await fetch(url)

        if (respuesta.ok === false) {

            return res.status(502).json({
                error: "Error al consultar el proveedor meteorológico"
            })
        }

        const datos = await respuesta.json()

        // Comprobamos la estructura de los datos recibidos

        if ((!Array.isArray(datos.hourly?.time)) ||
            (!Array.isArray(datos.hourly?.temperature_2m)) ||
            (!Array.isArray(datos.hourly?.precipitation)) ||
            (datos.hourly.time.length === 0) ||
            (datos.hourly.time.length !== datos.hourly.temperature_2m.length) ||
            (datos.hourly.time.length !== datos.hourly.precipitation.length)) {

            return res.status(502).json({
                error: "Datos meteorológicos no válidos"
            })
        }

        // Normalizamos los datos

        const resultado = datos.hourly.time.map((fecha, indice) => {

            return {
                fecha: fecha,
                temperatura: datos.hourly.temperature_2m[indice],
                precipitacion: datos.hourly.precipitation[indice]
            }

        })

        // Obtenemos todas las temperaturas válidas

        const temperaturas = resultado.map((registro) => {
            return registro.temperatura
        }).filter((temperatura) => {
            return Number.isFinite(temperatura)
        })

        // Obtenemos todas las precipitaciones válidas

        const precipitaciones = resultado.map((registro) => {
            return registro.precipitacion
        }).filter((precipitacion) => {
            return Number.isFinite(precipitacion)
        })

        // Calculamos el resumen general

        const resumen = {
            temperaturaMinima: null,
            temperaturaMaxima: null,
            temperaturaMedia: null,
            precipitacionMinima: null,
            precipitacionMaxima: null,
            precipitacionMedia: null,
            precipitacionAcumulada: null
        }

        if (temperaturas.length > 0) {

            resumen.temperaturaMinima = Math.min(...temperaturas)

            resumen.temperaturaMaxima = Math.max(...temperaturas)

            resumen.temperaturaMedia = temperaturas.reduce((a, b) => {
                return a + b
            }, 0) / temperaturas.length

        }

        if (precipitaciones.length > 0) {

            resumen.precipitacionMinima = Math.min(...precipitaciones)

            resumen.precipitacionMaxima = Math.max(...precipitaciones)

            resumen.precipitacionMedia = precipitaciones.reduce((a, b) => {
                return a + b
            }, 0) / precipitaciones.length

            resumen.precipitacionAcumulada = precipitaciones.reduce((a, b) => {
                return a + b
            }, 0)

        }

        // Creamos el array donde guardaremos los datos agrupados

        let datosAgrupados = []

        // Agrupación por horas

        if (agrupacion === "hora") {

            datosAgrupados = resultado.map((registro) => {

                let temperatura = null
                let precipitacion = null

                if (Number.isFinite(registro.temperatura)) {
                    temperatura = registro.temperatura
                }

                if (Number.isFinite(registro.precipitacion)) {
                    precipitacion = registro.precipitacion
                }

                return {
                    periodo: registro.fecha,
                    temperaturaMinima: temperatura,
                    temperaturaMaxima: temperatura,
                    temperaturaMedia: temperatura,
                    precipitacionMinima: precipitacion,
                    precipitacionMaxima: precipitacion,
                    precipitacionMedia: precipitacion,
                    precipitacionAcumulada: precipitacion
                }

            })

        }

        // Agrupación por días y meses

        if ((agrupacion === "dia") || (agrupacion === "mes")) {

            const diasAgrupados = {}

            resultado.forEach((registro) => {

                let dia

                if (agrupacion === "dia") {
                    dia = registro.fecha.slice(0, 10)
                } else {
                    dia = registro.fecha.slice(0, 7)
                }

                if (diasAgrupados[dia] === undefined) {

                    diasAgrupados[dia] = {
                        fecha: dia,
                        temperaturas: [],
                        precipitaciones: []
                    }

                }

                // Guardamos únicamente las observaciones válidas

                if (Number.isFinite(registro.temperatura)) {

                    diasAgrupados[dia].temperaturas.push(
                        registro.temperatura
                    )

                }

                if (Number.isFinite(registro.precipitacion)) {

                    diasAgrupados[dia].precipitaciones.push(
                        registro.precipitacion
                    )

                }

            })

            // Calculamos las estadísticas de cada grupo

            datosAgrupados = Object.values(diasAgrupados).map((dia) => {

                const estadisticas = {
                    periodo: dia.fecha,
                    temperaturaMinima: null,
                    temperaturaMaxima: null,
                    temperaturaMedia: null,
                    precipitacionMinima: null,
                    precipitacionMaxima: null,
                    precipitacionMedia: null,
                    precipitacionAcumulada: null
                }

                if (dia.temperaturas.length > 0) {

                    estadisticas.temperaturaMinima = Math.min(
                        ...dia.temperaturas
                    )

                    estadisticas.temperaturaMaxima = Math.max(
                        ...dia.temperaturas
                    )

                    estadisticas.temperaturaMedia = dia.temperaturas.reduce((a, b) => {
                        return a + b
                    }, 0) / dia.temperaturas.length

                }

                if (dia.precipitaciones.length > 0) {

                    estadisticas.precipitacionMinima = Math.min(
                        ...dia.precipitaciones
                    )

                    estadisticas.precipitacionMaxima = Math.max(
                        ...dia.precipitaciones
                    )

                    estadisticas.precipitacionMedia = dia.precipitaciones.reduce((a, b) => {
                        return a + b
                    }, 0) / dia.precipitaciones.length

                    estadisticas.precipitacionAcumulada = dia.precipitaciones.reduce((a, b) => {
                        return a + b
                    }, 0)

                }

                return estadisticas

            })

        }

        // Redondeamos los valores del resumen general

        Object.keys(resumen).forEach((propiedad) => {

            if (Number.isFinite(resumen[propiedad])) {

                resumen[propiedad] = Number(
                    resumen[propiedad].toFixed(2)
                )

            }

        })

        // Redondeamos los valores de los datos agrupados

        datosAgrupados.forEach((registro) => {

            Object.keys(registro).forEach((propiedad) => {

                if (Number.isFinite(registro[propiedad])) {

                    registro[propiedad] = Number(
                        registro[propiedad].toFixed(2)
                    )

                }

            })

        })

        // Construimos la respuesta final para el frontend

        return res.json({

            consulta: {
                capital: buscarcapital.nombre,
                fechaInicio: fechaInicio,
                fechaFin: fechaFin,
                agrupacion: agrupacion,
                zonaHoraria: "Europe/Madrid"
            },

            resumen: resumen,

            datos: datosAgrupados

        })

    } catch (error) {

        return res.status(502).json({
            error: "Error al consultar el proveedor meteorológico"
        })

    }

})

// Iniciamos el servidor

app.listen(process.env.PORT || 3000, () => {
    console.log("API lista")
})