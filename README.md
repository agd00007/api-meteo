# API Meteorología España

API REST desarrollada con Node.js y Express para consultar datos meteorológicos históricos de las 50 capitales de provincia españolas.

Los datos se obtienen mediante la API externa Open-Meteo y se procesan para ofrecer estadísticas de temperatura y precipitación agrupadas por hora, día o mes.

## URL pública

URL base:

https://api-meteo-zy2w.onrender.com

Comprobación del estado del servicio:

https://api-meteo-zy2w.onrender.com/api/salud

## Tecnologías utilizadas

- Node.js
- Express
- JavaScript
- CORS
- dotenv
- Nodemon
- Fetch API
- Open-Meteo
- Render

## Instalación y ejecución local

### 1. Clonar el repositorio

`git clone https://github.com/agd00007/api-meteo.git`

`cd api-meteo`

### 2. Instalar las dependencias

`npm install`

### 3. Configurar las variables de entorno

Crear un archivo `.env` tomando como referencia `.env.example`:

`PORT=3000`

`FRONTEND_URL=http://localhost:5173`

### 4. Iniciar el servidor

Modo desarrollo:

`npm run dev`

Modo producción:

`npm start`

La API estará disponible localmente en http://localhost:3000.

## Endpoints

### GET /api/salud

Comprueba la disponibilidad de la API.

Devuelve el estado del servicio y la fecha actual.

### GET /api/capitales

Devuelve el catálogo de capitales de provincia españolas.

Admite el parámetro opcional `q` para buscar por nombre de capital o provincia.

Ejemplo:

https://api-meteo-zy2w.onrender.com/api/capitales?q=sev

### GET /api/meteorologia

Consulta datos meteorológicos históricos de una capital durante un intervalo de fechas.

| Parámetro | Descripción |
|---|---|
| capital | Identificador de la capital |
| fechaInicio | Fecha inicial en formato YYYY-MM-DD |
| fechaFin | Fecha final en formato YYYY-MM-DD |
| agrupacion | hora, dia o mes |

Ejemplo:

https://api-meteo-zy2w.onrender.com/api/meteorologia?capital=madrid&fechaInicio=2025-01-01&fechaFin=2025-01-31&agrupacion=mes

## Estructura de la respuesta

La respuesta meteorológica se organiza en tres bloques:

- **consulta:** capital, fechas, agrupación y zona horaria.
- **resumen:** estadísticas generales del intervalo consultado.
- **datos:** estadísticas correspondientes a cada periodo de agrupación.

Las métricas disponibles son:

- Temperatura mínima, máxima y media (°C).
- Precipitación mínima, máxima, media y acumulada (mm).

## Validaciones

La API comprueba:

- Existencia de la capital seleccionada.
- Presencia y formato de las fechas.
- Validez de las fechas introducidas.
- Orden cronológico de las fechas.
- Intervalo máximo de 365 días.
- Agrupación válida.
- Disponibilidad de los datos del proveedor externo.

## Códigos de respuesta HTTP

| Código | Descripción |
|---|---|
| 200 | Consulta realizada correctamente |
| 400 | Parámetros incorrectos |
| 404 | Capital no encontrada |
| 502 | Error del proveedor meteorológico externo |

## Decisiones de desarrollo

- Separación entre frontend y backend.
- Consumo de Open-Meteo mediante Fetch API.
- Normalización de los datos meteorológicos a propiedades en español.
- Agrupación de observaciones por hora, día y mes.
- Exclusión de observaciones no válidas en los cálculos.
- Redondeo de los resultados después de realizar las operaciones.
- Uso de la zona horaria Europe/Madrid.
- Configuración mediante variables de entorno.
- Despliegue del backend en Render.

## Autora

Ana María Gutiérrez Díaz.

Proyecto desarrollado como práctica de aprendizaje de desarrollo Full Stack.