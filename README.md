# Aplicativo de Gestión Académica (`json-server` + JS/HTML · MVC)

Aplicación web para la gestión académica con operaciones **CRUD completas**, validaciones de negocio y resolución de relaciones sobre las 6 entidades del sistema: `programas`, `aprendices`, `instructores`, `cursos`, `matriculas` y `calificaciones`.

## Enfoque y reglas de negocio (SENA · Colombia)

El aplicativo está orientado a la gestión académica de formación titulada del **SENA en Colombia** (niveles **Técnico** y **Tecnólogo**), por lo que sus validaciones siguen el contexto colombiano:

* **Edad mínima del aprendiz (14 años):** en el SENA se permite el ingreso a formación titulada a partir de los **14 años** (fecha de nacimiento válida desde `1940-01-01` hasta 14 años antes de la fecha actual).
* **Identificación en Colombia (SENA):** **`C.C`** (Cédula de Ciudadanía), **`T.I`** (Tarjeta de Identidad), **`C.E`** (Cédula de Extranjería), **`PA`** (Pasaporte, alfanumérico de `6–15` caracteres), **`PEP`** (Permiso Especial de Permanencia) y **`PPT`** (Permiso por Protección Temporal), sin duplicados.
* **Contacto y ubicación:** teléfono colombiano de `10` dígitos numéricos, correo con formato válido (`@` y dominio), selección entre los **33 departamentos de Colombia** y municipio.
* **Escala de calificación:** notas de **`0.0` a `5.0`** (máximo un decimal), con aprobación desde `3.0`.

---

## Arquitectura (Modelo - Vista - Controlador)

```text
.
├── index.html                  # Vista principal (Dashboard) en la raíz
├── package.json                # Dependencias y scripts de ejecución
├── README.md
├── models/                     # Capa Modelo: datos, API, validaciones y relaciones
│   ├── db.json                 # Base de datos observada por json-server
│   ├── data/                   # Respaldo/semillas separadas por entidad
│   │   ├── programas.json
│   │   ├── aprendices.json
│   │   ├── instructores.json
│   │   ├── cursos.json
│   │   ├── matriculas.json
│   │   └── calificaciones.json
│   ├── config.js               # URL base de la API
│   ├── api.js                  # Cliente HTTP genérico (fetch)
│   ├── utils.js                # Helpers de fechas, ordenamiento y escape HTML
│   ├── validators.js           # Reglas de validación y negocio centralizadas
│   └── relations.js            # Resolución de IDs a nombres y control de integridad
├── views/                      # Capa Vista: páginas HTML, CSS y componentes UI
│   ├── css/
│   │   └── styles.css
│   ├── ui.js                   # Shell común, tablas, modales, confirmaciones y toasts
│   ├── programas.html
│   ├── aprendices.html
│   ├── instructores.html
│   ├── cursos.html
│   ├── matriculas.html
│   └── calificaciones.html
└── controllers/                # Capa Controlador: conecta vistas con modelos
    ├── dashboard.js
    ├── programas.js
    ├── aprendices.js
    ├── instructores.js
    ├── cursos.js
    ├── matriculas.js
    └── calificaciones.js
```

---

## Requisitos y ejecución

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Iniciar el aplicativo (API + Frontend estático desde la raíz):**
   ```bash
   npm start
   ```
   Esto ejecuta `json-server models/db.json --port 3000 --static .` y deja disponible:
   - **Frontend:** `http://localhost:3000/`
   - **REST API:** `http://localhost:3000/programas`, `/aprendices`, `/instructores`, `/cursos`, `/matriculas`, `/calificaciones`

3. *(Opcional)* Si prefieres servir el frontend por separado (por ejemplo con Live Server), puedes iniciar solo la API con:
   ```bash
   npm run api
   ```

---

## Funcionalidades implementadas

* **Dashboard (`index.html`):** indicadores por entidad, estado de conexión con la API, matrículas recientes y promedios por aprendiz/curso.
* **Programas:** CRUD, búsqueda por nombre/código, filtros por nivel y estado y ordenamiento.
* **Aprendices:** CRUD, validación de documento numérico único, correo válido, teléfono de 10 dígitos y fecha no futura; filtros por ciudad y estado.
* **Instructores:** CRUD, validación de documento único y consulta inversa de cursos asignados (`GET /cursos?instructorId=...`).
* **Cursos:** CRUD con selector dinámico de instructores y validación de intensidad horaria (`> 0`).
* **Matrículas:** CRUD con selectores dependientes de aprendiz y curso, prevención de duplicidad activa y validación de estados (`Activo` y `Disponible`).
* **Calificaciones:** CRUD restringido a matrículas en estado `Matriculado`, notas entre `0.0` y `5.0` (hasta un decimal), más tabla de promedios agrupados por matrícula.
* **Integridad referencial:** bloquea la eliminación de instructores, aprendices, cursos o matrículas que tengan registros dependientes asociados.

---

## Evidencia de funcionamiento

![Ejecución simultánea navegador y consola del servidor](./docs/evidencia-servidor-navegador.jpg)

![Vista de Calificaciones con observaciones y promedios](./docs/evidencia-calificaciones.png)

### Registros de actividad en consola (`json-server`)

```text
> gestion-academica-json-server@1.0.0 start
> json-server models/db.json --port 3000 --static .

  Resources
  http://localhost:3000/programas
  http://localhost:3000/aprendices
  http://localhost:3000/instructores
  http://localhost:3000/cursos
  http://localhost:3000/matriculas
  http://localhost:3000/calificaciones

GET /programas 304 8.868 ms - -
GET /aprendices 304 9.130 ms - -
GET /instructores 304 9.347 ms - -
GET /cursos 304 9.195 ms - -
GET /matriculas 304 9.386 ms - -
GET /calificaciones 304 9.668 ms - -
```
