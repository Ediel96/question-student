# Prompt maestro para Codex: Language Learning Platform

Actúa como un arquitecto de software y desarrollador full-stack senior especializado en Angular, NestJS, Nx, Prisma, MySQL, seguridad de aplicaciones y diseño de interfaces educativas.

Tu misión es crear un proyecto funcional, mantenible y documentado llamado **Language Learning Platform**. Debe ser una aplicación web para aprender vocabulario de inglés y, en el futuro, cualquier otro idioma. El sistema debe permitir múltiples usuarios, autenticación segura, metas de aprendizaje, ejercicios, repetición espaciada, historial completo de palabras y estadísticas de progreso.

No te limites a generar una estructura vacía. Implementa un **MVP ejecutable de extremo a extremo**, con frontend, backend, base de datos, migraciones, datos iniciales, pruebas, documentación y Docker.

---

## 1. Forma de trabajo obligatoria

1. Inspecciona primero todos los archivos existentes del repositorio.
2. Si existe un archivo `.sql` con el diseño previo de la base de datos, úsalo como fuente de verdad funcional.
3. Antes de modificar código, crea un plan breve por fases en `docs/implementation-plan.md`.
4. Trabaja de forma incremental y ejecuta validaciones después de cada fase.
5. No dejes archivos simulados o funciones vacías donde pueda existir una implementación real.
6. No introduzcas dependencias obsoletas.
7. Usa versiones estables y compatibles entre sí, verificando la compatibilidad con la versión LTS de Node.js disponible.
8. Documenta cualquier decisión técnica importante en `docs/architecture.md`.
9. Si una decisión no está especificada, toma una decisión razonable, aplícala de manera coherente y documéntala. No bloquees el trabajo pidiendo confirmación.
10. No publiques ni hagas `push` a ningún remoto sin autorización. Puedes inicializar Git si el repositorio está vacío.
11. Al finalizar, ejecuta:
    - instalación limpia;
    - lint;
    - pruebas;
    - compilación de Angular;
    - compilación de NestJS;
    - migraciones;
    - seed;
    - una comprobación básica del flujo de autenticación y estudio.
12. Si alguna parte no puede completarse, crea `TODO.md` indicando exactamente:
    - qué falta;
    - por qué;
    - archivos afectados;
    - comando o paso siguiente.

---

## 2. Arquitectura requerida

Crea un monorepo Nx con esta organización aproximada:

```text
language-learning-platform/
├── apps/
│   ├── web/                         # Angular
│   └── api/                         # NestJS
├── libs/
│   ├── shared/
│   │   ├── models/
│   │   ├── api-contracts/
│   │   ├── validation/
│   │   └── constants/
│   ├── web/
│   │   ├── ui/
│   │   ├── data-access/
│   │   └── feature-*/
│   └── api/
│       ├── common/
│       ├── auth/
│       ├── database/
│       └── feature-*/
├── database/
│   ├── original-schema/
│   ├── migrations/
│   └── diagrams/
├── docs/
│   ├── architecture.md
│   ├── implementation-plan.md
│   ├── api.md
│   ├── database.md
│   └── ui-flows.md
├── .github/
│   └── workflows/
│       └── ci.yml
├── AGENTS.md
├── .env.example
├── .gitignore
├── docker-compose.yml
├── nx.json
├── package.json
└── README.md
```

Puedes adaptar detalles a la versión actual de Nx, pero conserva la separación entre aplicaciones, librerías compartidas, dominio, acceso a datos y componentes visuales.

### Reglas arquitectónicas

- Frontend y backend deben estar en el mismo repositorio.
- El frontend nunca debe acceder directamente a MySQL.
- Angular consume exclusivamente la API REST de NestJS.
- La lógica de negocio debe vivir en servicios de dominio del backend, no en controladores.
- Las entidades o modelos internos de Prisma no se deben exponer directamente al frontend.
- Usa DTOs y contratos compartidos.
- Activa TypeScript estricto.
- Evita `any`.
- Todos los nombres de tablas, columnas, clases, interfaces, métodos, endpoints y variables deben estar en inglés.
- La interfaz puede mostrarse inicialmente en español, pero debe quedar preparada para internacionalización.
- Configura reglas de límites de módulos de Nx para impedir dependencias incorrectas.

---

## 3. Tecnologías

Utiliza:

- Nx monorepo.
- Angular con componentes standalone.
- NestJS.
- MySQL 8 o superior.
- Prisma ORM.
- Migraciones versionadas.
- Angular Material para componentes accesibles.
- Chart.js o una integración Angular compatible para gráficos.
- JWT para autenticación.
- Argon2id para hash de contraseñas.
- Swagger/OpenAPI.
- Docker Compose.
- ESLint y Prettier.
- El runner de pruebas recomendado y compatible con las versiones instaladas.
- Supertest para pruebas de API si es compatible con el stack generado.

No agregues servicios externos de pago.

---

## 4. Configuración del repositorio

Configura scripts raíz semejantes a:

```json
{
  "scripts": {
    "dev": "nx run-many -t serve -p web api --parallel",
    "dev:web": "nx serve web",
    "dev:api": "nx serve api",
    "build": "nx run-many -t build -p web api",
    "test": "nx run-many -t test",
    "lint": "nx run-many -t lint",
    "format": "nx format:write",
    "db:up": "docker compose up -d",
    "db:down": "docker compose down",
    "db:migrate": "prisma migrate dev",
    "db:deploy": "prisma migrate deploy",
    "db:seed": "prisma db seed",
    "db:studio": "prisma studio"
  }
}
```

Adáptalos a la ubicación real del esquema Prisma.

Crea:

- `.env.example`;
- configuración local que no se suba a Git;
- `docker-compose.yml`;
- MySQL con volumen persistente;
- healthcheck de MySQL;
- configuración CORS para desarrollo;
- variables separadas para frontend y backend.

Variables mínimas:

```env
DATABASE_URL=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
ARGON2_MEMORY_COST=
ARGON2_TIME_COST=
ARGON2_PARALLELISM=
API_PORT=3000
WEB_ORIGIN=http://localhost:4200
SEED_USER_EMAIL=student01@example.com
SEED_USER_PASSWORD=
```

Nunca confirmes secretos reales en Git.

---

## 5. Modelo de datos

Implementa el modelo con Prisma y migraciones. Si existe un SQL previo, conserva su intención funcional y normalización.

### Entidades obligatorias

#### `Language`

Campos principales:

- `id`
- `languageCode`
- `languageName`
- `nativeName`
- `writingSystem`
- `textDirection`
- `isActive`
- `createdAt`

Debe soportar inglés, español, francés, alemán, italiano, portugués, chino, japonés y árabe.

#### `User`

Campos principales:

- `id`
- `username`
- `email`
- `passwordHash`
- `displayName`
- `nativeLanguageId`
- `emailVerifiedAt`
- `passwordChangedAt`
- `lastLoginAt`
- `failedLoginAttempts`
- `lockedUntil`
- `isActive`
- `createdAt`
- `updatedAt`

Nunca almacenes contraseñas en texto plano.

#### `UserLanguageProfile`

Relaciona un usuario con cada idioma estudiado.

Campos:

- usuario;
- idioma;
- nivel CEFR actual;
- nivel CEFR objetivo;
- límite diario de palabras nuevas;
- límite diario de repasos;
- fecha de inicio;
- última actividad;
- minutos totales;
- racha actual;
- racha máxima;
- estado activo.

Un usuario puede estudiar varios idiomas de manera independiente.

#### `LearningGoal`

Campos:

- usuario;
- idioma;
- nombre;
- cantidad objetivo;
- fecha inicial;
- fecha objetivo;
- nuevas palabras por día;
- repasos por día;
- nivel CEFR objetivo;
- estado;
- fecha de finalización;
- notas.

#### `Word`

Campos:

- idioma;
- palabra;
- lema;
- categoría gramatical;
- pronunciación;
- sistema fonético;
- definición en el idioma objetivo;
- nivel CEFR;
- posición de frecuencia;
- fuente;
- referencia de fuente;
- fecha de creación.

Una misma forma puede existir varias veces con diferentes categorías gramaticales. Ejemplo:

- `cross` como verbo;
- `cross` como sustantivo;
- `cross` como adjetivo.

#### `WordTranslation`

Debe permitir traducir una palabra a cualquier idioma, no solamente español.

#### `Category` y `WordCategory`

Categorías como:

- daily life;
- work;
- education;
- travel;
- technology.

#### `Example`

Campos:

- palabra;
- oración;
- idioma de traducción;
- oración traducida;
- contexto;
- tipo de ejemplo;
- usuario creador opcional;
- audio opcional;
- fecha.

#### `ExerciseType`

No uses un enum rígido que obligue a modificar el esquema para agregar ejercicios. Usa una tabla configurable con códigos como:

- `target_to_native`;
- `native_to_target`;
- `fill_in_the_blank`;
- `multiple_choice`;
- `context_meaning`;
- `conjugation`;
- `sentence_ordering`;
- `matching`;
- `spelling`;
- `listening`;
- `pronunciation`;
- `sentence_writing`.

#### `Question`

Campos:

- palabra;
- tipo de ejercicio;
- idioma de la pregunta;
- texto;
- respuesta correcta;
- respuestas aceptadas;
- explicación;
- estrategia de evaluación;
- audio opcional;
- dificultad;
- estado activo.

#### `QuestionOption`

Opciones para preguntas de selección múltiple.

#### `UserWordProgress`

Representa el estado actual de una palabra para un usuario.

Campos mínimos:

- usuario;
- palabra;
- estado de aprendizaje;
- dificultad;
- primera vez vista;
- primera vez estudiada;
- último repaso;
- próximo repaso;
- fecha de dominio;
- cantidad total de repasos;
- respuestas correctas;
- respuestas incorrectas;
- racha correcta actual;
- mejor racha;
- factor de facilidad;
- intervalo de repaso;
- nota personal;
- timestamps.

Debe existir una restricción única por usuario y palabra.

Estados:

```text
new
not_recognized
recognized
understood
recalled
used
mastered
```

#### `StudySession`

Registra el inicio y fin de cada sesión, idioma, nuevas palabras, repasos, respuestas y notas.

#### `ReviewAttempt`

Es un historial inmutable de cada respuesta del usuario.

Debe guardar:

- usuario;
- palabra;
- pregunta;
- sesión;
- fecha;
- respuesta del usuario;
- respuesta correcta;
- resultado;
- tiempo de respuesta;
- nivel de recuerdo;
- estado anterior;
- estado posterior;
- próximo repaso.

Los intentos no deben sobrescribirse.

#### `WordStatusHistory`

Registra cada transición de estado de una palabra a través del tiempo.

#### `DailyLearningStat`

Registra estadísticas diarias por usuario e idioma:

- palabras nuevas;
- reconocidas;
- entendidas;
- dominadas;
- repasadas;
- respuestas correctas;
- respuestas incorrectas;
- minutos estudiados.

#### `RefreshToken` o `UserSession`

Almacena sesiones de actualización de forma segura. Guarda un hash del refresh token, no el token sin protección. Debe permitir revocación y rotación.

#### `PasswordResetToken`

Almacena solamente un hash del token, fecha de expiración y fecha de uso.

---

## 6. Lógica de aprendizaje

Implementa un servicio transaccional llamado, por ejemplo:

```text
ReviewService.recordAttempt()
```

Toda respuesta debe realizar en una sola transacción:

1. Validar que el usuario tiene acceso a la palabra y al idioma.
2. Cargar y bloquear lógicamente el progreso actual.
3. Evaluar la respuesta.
4. Insertar un `ReviewAttempt`.
5. Calcular el nuevo estado.
6. Calcular el nuevo intervalo.
7. Actualizar `UserWordProgress`.
8. Insertar `WordStatusHistory` si cambió el estado.
9. Actualizar `DailyLearningStat`.
10. Actualizar la última actividad del perfil.
11. Actualizar contadores de la sesión.
12. Confirmar la transacción.

### Escala de recuerdo

```text
0 = no la recordó
1 = respuesta incorrecta
2 = la recordó con mucha dificultad
3 = correcta pero lenta o insegura
4 = correcta y segura
5 = correcta, rápida y capaz de usarla
```

### Intervalos iniciales

```text
0–1 -> 1 día
2   -> 2 días
3   -> 4 días
4   -> 7 días
5 con pocos repasos -> 14 días
5 con historial suficiente -> 30 días
```

La estructura debe permitir mejorar el algoritmo después.

### Transición inicial sugerida

```text
0–1 -> not_recognized
2   -> recognized
3   -> understood
4   -> recalled
5   -> used
5 después de varios repasos correctos -> mastered
```

Una palabra solo debe considerarse `mastered` cuando exista historial suficiente; no debe dominarse con una sola respuesta.

Crea pruebas unitarias exhaustivas para esta lógica, incluyendo:

- respuesta incorrecta;
- avance de estado;
- retroceso de estado;
- dominio;
- intervalo;
- actualización diaria;
- aislamiento entre usuarios;
- aislamiento entre idiomas;
- concurrencia o doble envío cuando sea posible.

---

## 7. Autenticación y seguridad

Implementa:

- registro;
- login;
- refresh token;
- logout;
- logout de todas las sesiones;
- perfil del usuario;
- cambio de contraseña;
- solicitud de recuperación;
- confirmación de recuperación;
- protección de rutas;
- roles básicos si resulta útil, por ejemplo `USER` y `ADMIN`.

### Reglas

- Hash con Argon2id.
- Access token de corta duración.
- Refresh token rotativo.
- Guarda el refresh token en cookie `HttpOnly`, `Secure` en producción y con política `SameSite` apropiada.
- Guarda únicamente el hash del refresh token en la base de datos.
- No guardes el refresh token en `localStorage`.
- Agrega rate limiting a login y recuperación.
- Usa Helmet.
- Usa `ValidationPipe` global con whitelist y transformación.
- Normaliza emails.
- No reveles si un email existe durante la recuperación.
- Controla intentos fallidos y bloqueo temporal.
- Revoca sesiones al cambiar la contraseña.
- Implementa guards y decorador para usuario actual.
- Evita registrar contraseñas, tokens o secretos en logs.
- Documenta el modelo de seguridad.

---

## 8. API REST

Usa prefijo:

```text
/api/v1
```

Endpoints mínimos:

### Auth

```text
POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
POST   /auth/logout-all
POST   /auth/forgot-password
POST   /auth/reset-password
```

### User

```text
GET    /users/me
PATCH  /users/me
PATCH  /users/me/password
GET    /users/me/sessions
DELETE /users/me/sessions/:id
```

### Languages and profiles

```text
GET    /languages
GET    /users/me/languages
POST   /users/me/languages
PATCH  /users/me/languages/:languageId
DELETE /users/me/languages/:languageId
```

### Words

```text
GET    /words
GET    /words/:id
POST   /words
PATCH  /words/:id
DELETE /words/:id
GET    /words/:id/history
```

Incluye filtros por:

- idioma;
- CEFR;
- categoría;
- estado de aprendizaje;
- búsqueda;
- vencidas para repaso.

### Study

```text
GET    /study/today
POST   /study/sessions
PATCH  /study/sessions/:id/finish
GET    /study/next-question
POST   /reviews
```

### Progress

```text
GET    /progress/dashboard
GET    /progress/timeline
GET    /progress/status-distribution
GET    /progress/exercise-accuracy
GET    /progress/words/:wordId/history
```

### Goals

```text
GET    /goals
POST   /goals
GET    /goals/:id
PATCH  /goals/:id
DELETE /goals/:id
```

Usa paginación consistente:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

Formato de error consistente:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "The request is invalid.",
  "details": [],
  "timestamp": "ISO_DATE",
  "path": "/api/v1/example"
}
```

Genera documentación Swagger completa.

---

## 9. Frontend Angular

Crea una aplicación responsive con rutas lazy-loaded.

### Organización de frontend

```text
core/
  auth/
  guards/
  interceptors/
  layout/
  config/

shared/
  ui/
  pipes/
  directives/

features/
  auth/
  dashboard/
  study/
  vocabulary/
  progress/
  goals/
  languages/
  profile/
  security/
```

Usa:

- componentes standalone;
- signals para estado local cuando sea apropiado;
- servicios de datos claramente separados;
- formularios reactivos tipados;
- interceptores para credenciales, manejo de errores y refresh controlado;
- guards para rutas privadas;
- resolvers solamente cuando aporten valor;
- Angular Material;
- accesibilidad de teclado;
- etiquetas ARIA;
- estados de carga, vacío y error;
- diseño responsive;
- tema claro y oscuro.

No crees un store global complejo si no es necesario. Si se requiere estado global, justifica la opción elegida.

---

## 10. Diseño visual

La interfaz debe ser moderna, limpia y educativa.

### Identidad visual

- Fondo claro neutro.
- Azul como color primario.
- Morado como color secundario.
- Verde para respuestas correctas.
- Rojo para errores.
- Naranja para repasos pendientes.
- Tarjetas con bordes suaves.
- Tipografía legible.
- Espaciado consistente.
- No sobrecargar la pantalla.

Crea variables o design tokens para color, espaciado, radios y tipografía.

### Layout privado

```text
┌───────────────┬──────────────────────────────────────────┐
│ Logo          │ Header: idioma, notificaciones, usuario │
│ Dashboard     ├──────────────────────────────────────────┤
│ Study today   │                                          │
│ Vocabulary    │              Main content                │
│ Exercises     │                                          │
│ Progress      │                                          │
│ Goals         │                                          │
│ Languages     │                                          │
│ Profile       │                                          │
└───────────────┴──────────────────────────────────────────┘
```

En móvil, el menú debe transformarse en navegación compacta.

---

## 11. Pantallas obligatorias

### Login

Debe incluir:

- email;
- password;
- mostrar/ocultar password;
- recordar sesión;
- enlace de recuperación;
- errores claros.

### Register

- username;
- display name;
- email;
- native language;
- password;
- confirm password;
- indicador de requisitos.

### Dashboard

Mostrar:

- idioma seleccionado;
- palabras iniciadas;
- palabras dominadas;
- repasos pendientes;
- precisión;
- racha;
- minutos estudiados;
- progreso de la meta;
- gráfica temporal;
- botón principal para continuar estudiando.

Ejemplo:

```text
Good morning, Student 01                         English ▼

Words started     Mastered     Reviews due     Accuracy
1,245             456          45              82%

Current streak: 12 days
Study time: 34 hours

Goal: Learn 3,000 core English words
[███████████-------------------] 15.2%
456 mastered · 2,544 remaining · 184 days remaining
```

### Study Today

Mostrar:

- objetivo de palabras nuevas;
- objetivo de repasos;
- progreso actual;
- tiempo estimado;
- lista de palabras vencidas;
- botón para continuar.

### Exercise Player

Usa el ejemplo `cross`:

```text
Look both ways before you _____ the road.

[ cross ] [ arrive ]
[ travel ] [ stop ]
```

Después de responder:

```text
Correct

“Cross the road” means to move from one side
of the road to the other.

How well did you remember it?
0  1  2  3  4  5
```

Debe registrar el intento real en el backend y mostrar el próximo repaso.

### Vocabulary List

Filtros:

- búsqueda;
- idioma;
- nivel;
- categoría;
- estado;
- vencidas;
- orden.

Columnas o tarjetas:

- palabra;
- pronunciación;
- traducción;
- parte gramatical;
- CEFR;
- estado;
- último repaso;
- próximo repaso.

### Word Detail

Para `cross`:

- palabra;
- pronunciación;
- definición;
- traducciones;
- ejemplos;
- categorías;
- estado actual;
- dificultad;
- cantidad de repasos;
- exactitud;
- racha;
- próximo repaso;
- botón practicar;
- historial cronológico.

### Word History

Timeline visual:

```text
May 20
new -> recognized

May 21
Fill in the blank
Answer: cross
Correct · 5.1 seconds
recognized -> understood

May 25
Translation
Correct · recall level 4
understood -> recalled

June 18
Review
Correct · recall level 5
used -> mastered
```

### Progress

Gráficos:

- palabras nuevas acumuladas;
- palabras dominadas acumuladas;
- distribución por estado;
- precisión por tipo de ejercicio;
- minutos por día;
- actividad semanal.

### Goals

Permitir:

- crear;
- editar;
- pausar;
- reactivar;
- completar;
- ver velocidad necesaria por día.

### Languages

Permitir agregar varios idiomas y configurar:

- nivel actual;
- nivel objetivo;
- nuevas palabras por día;
- repasos por día.

### Profile and Security

- editar perfil;
- cambiar idioma nativo;
- cambiar contraseña;
- consultar sesiones;
- cerrar una sesión;
- cerrar todas las sesiones.

---

## 12. Seed obligatorio

Crea un seed reproducible que agregue:

- idiomas iniciales;
- tipos de ejercicios;
- categorías;
- un usuario de prueba usando `SEED_USER_EMAIL` y `SEED_USER_PASSWORD`;
- perfil español nativo;
- inglés como idioma estudiado;
- meta de 3.000 palabras;
- palabra `cross` como verbo;
- traducción `cruzar; atravesar`;
- pronunciación `/krɒs/`;
- definición;
- ejemplo traducido;
- ejercicio de completar;
- opciones `cross`, `arrive`, `travel`, `stop`;
- progreso inicial;
- varios intentos históricos en fechas diferentes;
- estadísticas diarias suficientes para mostrar gráficos.

La contraseña del seed debe hashearse durante la ejecución. No guardes una contraseña o hash fijo inseguro en el repositorio.

---

## 13. Consultas y vistas

Aunque Prisma gestione el acceso habitual, crea servicios o consultas equivalentes a estas vistas funcionales:

- dashboard por usuario e idioma;
- palabras vencidas para repaso;
- progreso de metas;
- timeline acumulado;
- historial completo de una palabra;
- exactitud por tipo de ejercicio;
- distribución de estados.

Si el SQL original contiene vistas o procedimientos almacenados útiles:

- conserva el archivo original en `database/original-schema/`;
- traduce la lógica principal a servicios transaccionales de NestJS;
- usa migraciones SQL sin procesar solo cuando resulte necesario;
- documenta la decisión.

---

## 14. Pruebas

### Backend

Crea pruebas unitarias para:

- autenticación;
- hash y validación de contraseña;
- rotación de refresh token;
- acceso entre usuarios;
- transiciones de aprendizaje;
- intervalos;
- dominio;
- estadísticas;
- metas;
- filtros.

Crea pruebas e2e para:

1. registro;
2. login;
3. agregar inglés;
4. obtener estudio del día;
5. responder `cross`;
6. consultar historial;
7. verificar dashboard actualizado;
8. logout.

### Frontend

Prueba al menos:

- formularios de autenticación;
- guard de rutas;
- servicio de API;
- presentación del dashboard;
- ejercicio de selección;
- detalle de palabra;
- manejo de errores.

No dependas solamente de snapshots.

---

## 15. Calidad, observabilidad y rendimiento

Implementa:

- logs estructurados sin datos sensibles;
- correlation/request ID;
- health endpoint;
- endpoint de readiness para base de datos;
- manejo global de excepciones;
- timeout razonable de peticiones;
- índices de base de datos para búsquedas frecuentes;
- paginación;
- prevención de consultas N+1;
- compresión HTTP si corresponde;
- cache solo donde sea seguro;
- fecha y hora en UTC en backend;
- visualización en zona local en frontend.

Endpoints:

```text
GET /health
GET /ready
```

---

## 16. CI con GitHub Actions

Crea `.github/workflows/ci.yml` que ejecute en pull requests y `main`:

1. checkout;
2. configuración de Node;
3. instalación bloqueada por lockfile;
4. lint;
5. pruebas;
6. build;
7. validación del esquema Prisma.

No incluyas despliegue automático todavía.

---

## 17. Documentación

El `README.md` debe explicar:

- propósito;
- arquitectura;
- requisitos;
- instalación;
- variables;
- Docker;
- migraciones;
- seed;
- ejecución;
- pruebas;
- credenciales de desarrollo mediante variables;
- estructura;
- endpoints principales;
- capturas o diagramas Mermaid;
- decisiones de seguridad;
- cómo agregar un idioma;
- cómo agregar un ejercicio;
- cómo importar una lista de palabras;
- cómo contribuir.

Crea diagramas Mermaid para:

- arquitectura general;
- modelo entidad-relación simplificado;
- flujo de login;
- flujo de respuesta y repetición espaciada.

Crea `AGENTS.md` con:

- comandos;
- convenciones;
- límites arquitectónicos;
- definición de terminado;
- requisitos de prueba;
- archivos sensibles;
- instrucciones para futuros agentes.

---

## 18. Criterios de aceptación

El trabajo se considera completo cuando:

1. El repositorio se instala con un solo comando documentado.
2. MySQL inicia con Docker Compose.
3. Las migraciones se ejecutan correctamente en una base vacía.
4. El seed se ejecuta sin errores.
5. Angular y NestJS inician en desarrollo.
6. El usuario de seed puede iniciar sesión.
7. El dashboard muestra datos reales.
8. `Study Today` devuelve palabras pendientes.
9. El ejercicio de `cross` funciona.
10. La respuesta crea un `ReviewAttempt`.
11. Se actualiza `UserWordProgress`.
12. Se crea `WordStatusHistory` si cambia el estado.
13. Se actualiza `DailyLearningStat`.
14. El historial de `cross` se visualiza.
15. El progreso de la meta se actualiza.
16. El usuario puede cambiar de idioma.
17. La contraseña nunca se guarda en texto plano.
18. Los refresh tokens son revocables.
19. Las rutas privadas están protegidas.
20. Lint, pruebas y builds terminan correctamente.
21. El README permite que otro desarrollador ejecute el proyecto sin información adicional.

---

## 19. Resultado final esperado

Al terminar:

1. Resume lo implementado.
2. Muestra el árbol principal del repositorio.
3. Enumera los comandos exactos para ejecutar el proyecto.
4. Indica variables de entorno necesarias.
5. Informa resultados de lint, test y build.
6. Indica cualquier desviación respecto a esta especificación.
7. No declares éxito sobre pruebas que no hayas ejecutado.
8. No dejes secretos reales en archivos.
9. No hagas push sin autorización.
