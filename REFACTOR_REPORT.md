# Informe de Auditoría y Refactorización

**Proyecto:** Language Learning Platform  
**Fecha:** 2026-07-28  
**Stack:** Angular 22 + NestJS 11 + Prisma 7 + MySQL (Nx Monorepo)

---

## 1. RESUMEN EJECUTIVO

### Estado Actual
- ✅ **Build:** Exitoso (con advertencias de CSS)
- ✅ **Tests:** 51 tests pasando (muchas librerías sin tests)
- ✅ **Lint:** Pasando sin errores críticos
- ⚠️ **Cobertura de tests:** ~36% (48 archivos con tests de 133 archivos fuente)

### Métricas del Proyecto
- **Modelos Prisma:** 44 (modelos + enums)
- **Servicios Backend:** 12
- **Componentes Angular:** ~15
- **Archivos TypeScript:** 133 (sin contar tests)
- **Migraciones:** 7

---

## 2. PROBLEMAS DE ARQUITECTURA IDENTIFICADOS

### 2.1 Backend (NestJS)

#### 🔴 CRÍTICO: Servicio con Responsabilidades Excesivas
**`libs/api/feature-study/src/lib/study.service.ts`** - **691 líneas**

**Problemas:**
- Maneja sesiones de estudio, selección de preguntas, cálculo de progreso diario, lógica de scheduling SRS
- Contiene lógica compleja de generación de opciones para ejercicios principiantes
- Múltiples responsabilidades: orquestación, acceso a datos, lógica de negocio
- Métodos privados grandes (>100 líneas): `toExerciseQuestion`, `beginnerTranslationOptions`

**Recomendación:**
```
Dividir en:
- StudySessionService: manejo de sesiones
- QuestionSelectionService: selección y generación de preguntas
- StudySchedulerService: lógica de SRS y programación de reviews
- StudyProgressCalculator: cálculo de métricas diarias
```

#### 🟡 MEDIO: DTOs Duplicados y Mal Ubicados
**`libs/api/feature-users/src/lib/dto/classroom.dto.ts`** - **295 líneas**

**Problemas:**
- Contiene 15+ DTOs diferentes en un solo archivo
- Mezcla DTOs de usuarios, roles, classroom, teachers, assignments
- Duplica constantes que deberían estar en `@shared/constants`

**Recomendación:**
```
Separar en archivos individuales:
- libs/api/feature-users/src/lib/dto/role.dto.ts
- libs/api/feature-users/src/lib/dto/teacher-student.dto.ts
- libs/api/feature-classroom/src/lib/dto/...
- libs/api/feature-assignments/src/lib/dto/...
```

#### 🟡 MEDIO: Acceso Directo a Prisma desde Múltiples Capas
- **9 servicios** inyectan `PrismaService` directamente
- No hay capa de repositorio
- Lógica de queries compleja mezclada con lógica de negocio

**Recomendación:**
```
Introducir patrón Repository para queries complejas:
- libs/api/database/src/lib/repositories/word.repository.ts
- libs/api/database/src/lib/repositories/user-word-progress.repository.ts
```

### 2.2 Frontend (Angular)

#### 🟡 MEDIO: Interfaces Duplicadas
**Problema:** Interfaces definidas múltiples veces en diferentes lugares

**Ejemplos encontrados:**
```typescript
// libs/web/data-access/src/lib/languages/languages-api.service.ts
export interface Language { ... }
export interface UserLanguageProfile { ... }

// Estas deberían estar en @shared/models o @shared/api-contracts
```

**Impacto:**
- Dificulta el mantenimiento
- Riesgo de inconsistencias entre frontend y backend
- Duplicación de código

**Recomendación:**
```
Centralizar en shared:
- libs/shared/models/src/lib/language.model.ts
- libs/shared/models/src/lib/user-language-profile.model.ts
```

#### 🟡 MEDIO: Uso Excesivo de `firstValueFrom`
- **44 usos** de `firstValueFrom` en servicios Angular
- Convierte Observables a Promises innecesariamente
- Pierde capacidades reactivas de RxJS

**Recomendación:**
```typescript
// ❌ Actual
async loadData() {
  const data = await firstValueFrom(this.http.get(...));
  this.data.set(data);
}

// ✅ Mejor
loadData() {
  this.http.get(...).pipe(
    tap(data => this.data.set(data))
  ).subscribe();
}

// ✅ Mejor aún con signals
data = toSignal(this.http.get(...));
```

#### 🟢 BAJO: Componentes con Tamaño Aceptable
- Dashboard: 123 líneas ✅
- La mayoría de componentes están bien estructurados
- Uso correcto de signals y computed

### 2.3 Base de Datos (Prisma)

#### 🟢 BUENO: Esquema Bien Diseñado
- **44 entidades** bien modeladas
- Relaciones correctamente definidas
- Índices apropiados
- Documentación inline

#### 🟡 MEDIO: Campos Potencialmente Sin Uso

**Sospechosos (requieren verificación):**
```sql
-- Example.context - No se usa en queries
-- Word.phoneticAlphabet - Siempre "IPA" por defecto
-- AuditLog.ipAddress - No se captura en algunos casos
```

**Acción:** Verificar uso real antes de eliminar

---

## 3. DUPLICACIONES DETECTADAS

### 3.1 Código Duplicado

#### Patrón: Validación de Fechas
```typescript
// Repetido en multiple servicios
function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), ...));
}
```
**Ubicación:** `study.service.ts`, potencialmente en otros

**Solución:** Mover a `libs/shared/utils/src/lib/date.utils.ts`

#### Patrón: Conversión Usuario a Perfil
```typescript
// auth.service.ts:18
export function toUserProfile(user: User): UserProfile { ... }
```
**Solución:** Mover a `libs/shared/mappers/src/lib/user.mapper.ts`

### 3.2 Constantes Duplicadas

```typescript
// Encontrado en múltiples archivos:
const USER_ROLES = ['STUDENT', 'TEACHER', 'ADMIN'];
const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
```

**Ya existe:** `libs/shared/constants/src/lib/cefr-level.ts`

**Acción:** Usar imports en lugar de redefinir

---

## 4. CÓDIGO NO UTILIZADO (CANDIDATOS)

### 4.1 Requiere Verificación

⚠️ **IMPORTANTE:** Estos requieren verificación exhaustiva antes de eliminarse

#### Controladores
```
✓ CategoriesController - Solo lectura, puede estar sin uso si no hay UI
```

#### Campos de Base de Datos
```
? Word.phoneticAlphabet - Valor por defecto siempre "IPA"
? Example.context - No aparece en queries
? AuditLog.changes - JSON genérico, verificar uso real
```

#### Enums
```
✓ ExampleType - Usado en schema, verificar en código
✓ AnswerEvaluationStrategy - Usado pero no todos los valores
```

### 4.2 Archivos Generados sin Uso Directo
```
database/generated/client/* - Generados por Prisma, no tocar
```

---

## 5. PROBLEMAS DE CALIDAD DE CÓDIGO

### 5.1 Warnings de Build

```
⚠️ CSS Budget Exceeded:
- exercise-player-page.component.scss: +498 bytes (4.50 kB / 4.00 kB)
- dashboard-page.component.scss: +1.24 kB (5.24 kB / 4.00 kB)
- goals-page.component.scss: +529 bytes (4.53 kB / 4.00 kB)
- word-detail-page.component.scss: +1.09 kB (5.09 kB / 4.00 kB)
```

**Solución:** Extraer estilos comunes o aumentar budget

### 5.2 Tests Faltantes

**Librerías sin tests:**
```
- shared-models (0 tests)
- shared-api-contracts (0 tests)
- api-database (0 tests)
- api-feature-progress (0 tests)
- web-feature-languages (0 tests)
- web-feature-progress (0 tests)
- web-feature-profile (0 tests)
- web-ui (0 tests)
```

**Prioridad:** Añadir tests a:
1. `shared-constants` (lógica de CEFR levels)
2. `api-feature-study` (lógica compleja de SRS)
3. `web-data-access` (servicios críticos)

---

## 6. MEJORAS RECOMENDADAS

### 6.1 Refactorizaciones Prioritarias

#### 🔴 P1: Dividir StudyService
- **Impacto:** Alto
- **Riesgo:** Medio
- **Esfuerzo:** 4-6 horas
- **Beneficio:** Mantenibilidad, testabilidad

#### 🟡 P2: Centralizar Interfaces en Shared
- **Impacto:** Medio
- **Riesgo:** Bajo
- **Esfuerzo:** 2-3 horas
- **Beneficio:** Consistencia, reduce duplicación

#### 🟡 P3: Separar classroom.dto.ts
- **Impacto:** Medio
- **Riesgo:** Bajo
- **Esfuerzo:** 1-2 horas
- **Beneficio:** Organización, claridad

#### 🟡 P4: Migrar firstValueFrom a Observables/Signals
- **Impacto:** Medio
- **Riesgo:** Medio
- **Esfuerzo:** 4-6 horas
- **Beneficio:** Reactividad, rendimiento

### 6.2 Arquitectura

#### Introducir Capa de Repositorios (Opcional)
```
✅ Pros:
- Separa queries de lógica de negocio
- Facilita testing con mocks
- Reutilización de queries complejas

❌ Contras:
- Añade complejidad
- Prisma ya es un ORM
- Para proyecto actual, puede ser over-engineering
```

**Decisión:** No implementar ahora. Evaluar si servicios crecen >500 líneas

---

## 7. VERIFICACIÓN DE USO DINÁMICO

### 7.1 Inyección de Dependencias ✅
- Todos los servicios registrados en módulos
- Guards y interceptors registrados correctamente
- No se encontraron providers huérfanos

### 7.2 Rutas Dinámicas ✅
- Lazy loading funcional en todas las rutas
- Guards aplicados correctamente
- No se encontraron componentes sin ruta

### 7.3 Decoradores ✅
- `@Controller`, `@Injectable`, `@Component` usados correctamente
- No se encontraron clases decoradas sin uso

### 7.4 Prisma ✅
- Todos los modelos tienen al menos una query
- Relaciones utilizadas
- Indices aplicados correctamente

---

## 8. PLAN DE EJECUCIÓN

### Fase 1: Refactorizaciones Seguras (Ahora)
1. ✅ Separar classroom.dto.ts en archivos individuales
2. ✅ Centralizar interfaces duplicadas en shared
3. ✅ Mover constantes duplicadas a shared/constants
4. ✅ Extraer funciones utilitarias (fechas, mappers)
5. ✅ Optimizar CSS que excede budget

### Fase 2: Refactorización de StudyService (Siguiente)
1. Extraer QuestionSelectionService
2. Extraer StudySchedulerService  
3. Extraer StudyProgressCalculator
4. Añadir tests unitarios para cada servicio

### Fase 3: Mejoras de Reactividad (Futuro)
1. Migrar servicios clave de firstValueFrom a Observables
2. Evaluar uso de toSignal() donde aplique
3. Añadir tests para flujos reactivos

### Fase 4: Cobertura de Tests (Continuo)
1. Añadir tests a shared-constants
2. Añadir tests a api-feature-study
3. Añadir tests a componentes críticos

---

## 9. RIESGOS Y MITIGACIONES

### Riesgo 1: Romper Funcionalidad Existente
**Mitigación:**
- Ejecutar tests después de cada cambio
- Ejecutar build después de cada grupo de cambios
- Commits pequeños e incrementales
- Probar flujos críticos manualmente

### Riesgo 2: Introducir Regresiones
**Mitigación:**
- Mantener comportamiento funcional idéntico
- No cambiar lógica de negocio, solo estructura
- Validar con git diff antes de commit

### Riesgo 3: Breaking Changes en Contratos API
**Mitigación:**
- No modificar DTOs existentes
- Si se renombran archivos, mantener exports
- Verificar que frontend/backend siguen sincronizados

---

## 10. MÉTRICAS DE ÉXITO

### Antes de Refactorización
- Archivo más grande: 691 líneas (study.service.ts)
- Interfaces duplicadas: 3+
- Constantes duplicadas: 5+
- Tests: 51 pasando
- Warnings de build: 4 (CSS budget)

### Después de Refactorización (Objetivo Fase 1)
- Archivo más grande: <300 líneas
- Interfaces duplicadas: 0
- Constantes duplicadas: 0
- Tests: 51+ pasando (mínimo mantener)
- Warnings de build: 0-2

---

## CONCLUSIÓN

El proyecto está en **buen estado general** con arquitectura sólida y organización clara en monorepo. Los principales problemas son:

1. **StudyService demasiado grande** (691 líneas) - Requiere refactorización
2. **Duplicaciones menores** de interfaces y constantes - Fácil de resolver
3. **Tests insuficientes** en algunas librerías - Mejorar gradualmente
4. **CSS excediendo budget** - Optimización menor

**No se encontró código claramente sin uso** que pueda eliminarse de forma segura sin análisis runtime adicional.

Las refactorizaciones propuestas son **de bajo riesgo** y **alto beneficio** para mantenibilidad a largo plazo.
