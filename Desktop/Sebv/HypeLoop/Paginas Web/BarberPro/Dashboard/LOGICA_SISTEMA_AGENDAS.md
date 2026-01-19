# 📅 LÓGICA DEL SISTEMA DE AGENDAS - BarberPro

## 🎯 Objetivo General

Implementar un sistema de gestión de agendas que permita a los barberos gestionar sus horarios de trabajo, bloquear tiempos y visualizar sus citas en un calendario semanal estilo AgendaPro.

---

## 🗄️ Estructura de Base de Datos Propuesta

### 1. Nueva Tabla: `barber_schedules` (Horarios de Trabajo del Barbero)

**Propósito:** Almacena los horarios de trabajo regulares de cada barbero.

```sql
CREATE TABLE public.barber_schedules (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    
    -- Configuración de horario
    day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Dom, 1=Lun, ..., 6=Sáb
    start_time time NOT NULL, -- Ej: '09:00:00'
    end_time time NOT NULL, -- Ej: '18:00:00'
    is_available boolean DEFAULT true NOT NULL, -- Si false, el día está cerrado
    
    -- Control de creación/actualización
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    
    -- Un barbero solo puede tener un horario por día de la semana
    UNIQUE(barber_id, day_of_week)
);
```

**Ejemplo de datos:**
- Barbero trabaja Lunes a Viernes de 9:00 a 18:00 → 5 registros (day_of_week: 1,2,3,4,5)
- Barbero trabaja solo Martes y Jueves de 10:00 a 15:00 → 2 registros

### 2. Nueva Tabla: `schedule_blocks` (Bloqueos de Horario)

**Propósito:** Permite bloquear horas específicas (vacaciones, días libres, cierres temporales).

```sql
CREATE TABLE public.schedule_blocks (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    
    -- Fechas del bloqueo
    start_date date NOT NULL, -- Fecha inicio del bloqueo
    end_date date NOT NULL, -- Fecha fin del bloqueo
    start_time time, -- Opcional: hora inicio (si null = todo el día)
    end_time time, -- Opcional: hora fin (si null = todo el día)
    
    -- Tipo de bloqueo
    block_type text DEFAULT 'closure' NOT NULL CHECK (block_type IN ('closure', 'break', 'holiday')),
    reason text, -- Razón del bloqueo (ej: "Vacaciones", "Cierre por emergencia")
    
    -- Si es true, el bloqueo reemplaza el horario regular
    is_all_day boolean DEFAULT false NOT NULL,
    
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Validar que end_date >= start_date
ALTER TABLE public.schedule_blocks 
ADD CONSTRAINT check_dates CHECK (end_date >= start_date);
```

**Tipos de bloqueo:**
- `closure`: Cierre completo (no se pueden agendar citas)
- `break`: Descanso/receso (dentro del horario de trabajo)
- `holiday`: Día festivo

### 3. Modificación a `appointments` (Ya existe, agregar campos si necesario)

**Campos actuales:**
- `id`, `client_id`, `barber_id`, `service_id`
- `start_time` (timestamp)
- `status` (pending, confirmed, canceled)
- `created_at`

**Consideraciones:**
- El `start_time` ya indica la fecha/hora de la cita
- Podríamos agregar `end_time` calculado basado en `service.duration_minutes`
- `notes` (text, opcional) para notas adicionales de la cita

### 4. Índices para Rendimiento

```sql
-- Para consultas rápidas de horarios por barbero
CREATE INDEX idx_barber_schedules_barber ON public.barber_schedules(barber_id, day_of_week);

-- Para consultas de bloqueos por fecha
CREATE INDEX idx_schedule_blocks_dates ON public.schedule_blocks(barber_id, start_date, end_date);

-- Para consultas de citas por barbero y fecha
CREATE INDEX idx_appointments_barber_date ON public.appointments(barber_id, start_time);
```

---

## 🔄 LÓGICA DE FUNCIONAMIENTO

### 1. Configuración de Horarios Regulares

**Flujo:**
1. Barbero accede a "Configuración de Horarios" en su dashboard
2. Selecciona días de la semana y horarios (ej: Lunes a Viernes, 9:00 - 18:00)
3. Sistema crea/actualiza registros en `barber_schedules`:
   - Si selecciona "Todos los días": Crea 7 registros (0-6)
   - Si selecciona días específicos: Solo crea esos días
   - Si desmarca un día: Marca `is_available = false` o elimina el registro

**Validaciones:**
- `end_time` debe ser mayor que `start_time`
- No se puede tener dos horarios para el mismo día
- Formato de tiempo: HH:MM (ej: "09:00", "18:00")

### 2. Bloqueos de Horario (Cerrar Agenda)

**Flujo:**
1. Barbero quiere cerrar su agenda (vacaciones, día libre, etc.)
2. Selecciona tipo de bloqueo:
   - **Bloqueo completo (is_all_day = true):** Todo el día bloqueado
     - Ej: "Vacaciones del 15 al 20 de enero" → bloquea todos esos días
   - **Bloqueo parcial (is_all_day = false):** Solo ciertas horas
     - Ej: "Descanso diario de 13:00 a 14:00" → bloqueo recurrente
3. Sistema crea registro en `schedule_blocks`
4. Al validar disponibilidad, se verifica si hay un bloqueo que se superpone

**Validación de disponibilidad:**
```javascript
function isBarberAvailable(barberId, dateTime) {
    const date = new Date(dateTime);
    const dayOfWeek = date.getDay(); // 0-6
    const time = date.toTimeString().slice(0, 5); // "HH:MM"
    
    // 1. Verificar horario regular
    const schedule = getSchedule(barberId, dayOfWeek);
    if (!schedule || !schedule.is_available) return false;
    if (time < schedule.start_time || time > schedule.end_time) return false;
    
    // 2. Verificar bloqueos
    const blocks = getBlocks(barberId, date);
    for (const block of blocks) {
        if (block.is_all_day) return false;
        if (time >= block.start_time && time <= block.end_time) return false;
    }
    
    // 3. Verificar citas existentes
    const appointment = getAppointment(barberId, dateTime);
    if (appointment && appointment.status !== 'canceled') return false;
    
    return true;
}
```

### 3. Vista de Calendario Semanal

**Componente Principal:**
- **Header:** Navegación de semanas (anterior/siguiente), filtros (barbero, sucursal)
- **Sidebar izquierdo:** Filtros, calendario mensual, información del barbero
- **Grid principal:** 
  - Columnas: 7 días de la semana
  - Filas: Horarios en intervalos (ej: cada 30 min o 1 hora)
  - Cada celda muestra citas o disponibilidad

**Estructura visual:**
```
           Lun 12/01    Mar 13/01    Mié 14/01    ...
09:00      [Cita]       [Libre]      [Bloqueado]
10:00      [Libre]      [Cita]       [Libre]
11:00      [Libre]      [Libre]      [Libre]
...
```

**Estados de cada slot:**
- **Libre (verde claro):** Horario disponible según `barber_schedules`
- **Ocupado (naranja):** Cita agendada
- **Bloqueado (gris):** Bloqueado por `schedule_blocks`
- **Fuera de horario (gris oscuro):** Fuera del horario regular

### 4. Gestión de Citas desde el Calendario

**Funcionalidades:**
1. **Crear cita:**
   - Click en slot disponible
   - Modal con: cliente, servicio, hora, notas
   - Validar que el slot esté disponible

2. **Ver cita:**
   - Click en slot ocupado
   - Modal con detalles: cliente, servicio, duración, estado

3. **Editar cita:**
   - Desde modal de ver cita
   - Permite cambiar hora (validando disponibilidad), servicio, estado

4. **Cancelar cita:**
   - Botón en modal
   - Cambia `status` a `'canceled'`
   - Slot vuelve a estar disponible

### 5. Validaciones al Agendar

**Antes de crear una cita:**
1. ✅ Barbero tiene horario para ese día (`barber_schedules`)
2. ✅ Hora está dentro del horario regular (start_time - end_time)
3. ✅ No hay bloqueo activo (`schedule_blocks`)
4. ✅ No hay otra cita en ese horario (`appointments`)
5. ✅ Servicio existe y pertenece al barbero
6. ✅ Duración del servicio no se solapa con otra cita

**Ejemplo:**
- Cita: "Corte de cabello" (30 min) a las 10:00
- Verificar: 10:00-10:30 está libre
- Si hay cita a las 10:30, no puede haber otra que termine después de 10:00

---

## 🎨 Interfaz de Usuario

### Vista Principal: Calendario Semanal

**Layout:**
```
┌─────────────────────────────────────────────────────────────────┐
│ [Semana]  <  Lunes 12 Ene - Domingo 18 Ene  >  [Actualizado]   │
├──────────┬──────────────────────────────────────────────────────┤
│          │                                                       │
│ Filtros  │   Lun 12    Mar 13    Mié 14    ...                 │
│          │   09:00     [Cita]    [Libre]    ...                 │
│ Calend.  │   10:00     [Libre]   [Cita]     ...                 │
│          │   11:00     [Libre]   [Libre]    ...                 │
│ Info     │   ...       ...       ...        ...                 │
│          │                                                       │
└──────────┴──────────────────────────────────────────────────────┘
```

**Componentes:**
1. **Header superior:**
   - Vista actual (Semana/Mes/Día)
   - Navegación (anterior/siguiente)
   - Fecha actual mostrada
   - Botones: Actualizar, Configurar, Nuevo (crear cita)

2. **Sidebar izquierdo:**
   - **Filtros:**
     - Sucursal (si hay múltiples)
     - Barbero (si es admin, puede filtrar)
     - Estado de reserva (Todas, Pendiente, Confirmada, Cancelada)
   - **Calendario mensual:** Vista rápida para saltar a fechas
   - **Info del barbero:** Foto, nombre, horarios actuales

3. **Grid principal:**
   - **Columna de horas:** Horas del día (09:00, 10:00, ...)
   - **Columnas de días:** 7 columnas (Lun a Dom)
   - **Celdas:** Cada celda representa un slot de tiempo
     - Color según estado (libre/ocupado/bloqueado)
     - Si hay cita: mostrar nombre cliente y hora

### Configuración de Horarios

**Formulario:**
```
┌─────────────────────────────────────┐
│ Configuración de Horarios           │
├─────────────────────────────────────┤
│                                      │
│ [✓] Lunes      [09:00] - [18:00]    │
│ [✓] Martes     [09:00] - [18:00]    │
│ [✓] Miércoles  [09:00] - [18:00]    │
│ [✓] Jueves     [09:00] - [18:00]    │
│ [✓] Viernes    [09:00] - [18:00]    │
│ [ ] Sábado                          │
│ [ ] Domingo                         │
│                                      │
│ [Aplicar a todos] [09:00] - [18:00] │
│                                      │
│ [Guardar Horarios]                  │
└─────────────────────────────────────┘
```

### Cerrar Agenda (Bloqueos)

**Formulario:**
```
┌─────────────────────────────────────┐
│ Cerrar Agenda                       │
├─────────────────────────────────────┤
│ Tipo: [Cierre completo ▼]           │
│                                      │
│ Fecha inicio: [15/01/2026]          │
│ Fecha fin:    [20/01/2026]          │
│                                      │
│ [Bloqueo todo el día] ☑             │
│                                      │
│ Razón: [Vacaciones...]              │
│                                      │
│ [Cerrar Agenda]                     │
└─────────────────────────────────────┘
```

---

## 🔐 Permisos y Seguridad (RLS)

### Políticas para `barber_schedules`

```sql
-- Lectura: Barbero ve sus horarios, admin ve todos
CREATE POLICY "Ver horarios propios"
ON public.barber_schedules FOR SELECT
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

-- Escritura: Barbero gestiona sus horarios, admin gestiona todos
CREATE POLICY "Gestionar horarios propios"
ON public.barber_schedules FOR ALL
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
)
WITH CHECK (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);
```

### Políticas para `schedule_blocks`

```sql
-- Similar a barber_schedules
CREATE POLICY "Ver bloqueos propios"
ON public.schedule_blocks FOR SELECT
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

CREATE POLICY "Gestionar bloqueos propios"
ON public.schedule_blocks FOR ALL
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
)
WITH CHECK (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);
```

---

## 📊 Queries y Funciones Principales

### 1. Obtener horarios de un barbero

```sql
SELECT day_of_week, start_time, end_time, is_available
FROM public.barber_schedules
WHERE barber_id = :barber_id
ORDER BY day_of_week;
```

### 2. Obtener bloqueos en un rango de fechas

```sql
SELECT id, start_date, end_date, start_time, end_time, 
       block_type, reason, is_all_day
FROM public.schedule_blocks
WHERE barber_id = :barber_id
  AND start_date <= :end_date
  AND end_date >= :start_date;
```

### 3. Obtener citas de una semana

```sql
SELECT a.*, 
       c.full_name as client_name,
       s.name as service_name,
       s.duration_minutes
FROM public.appointments a
LEFT JOIN public.clients c ON a.client_id = c.id
LEFT JOIN public.services s ON a.service_id = s.id
WHERE a.barber_id = :barber_id
  AND a.start_time >= :week_start
  AND a.start_time < :week_end
  AND a.status != 'canceled'
ORDER BY a.start_time;
```

### 4. Función: Validar disponibilidad

```sql
CREATE OR REPLACE FUNCTION public.check_availability(
    p_barber_id uuid,
    p_date_time timestamptz,
    p_duration_minutes integer DEFAULT 30
)
RETURNS boolean AS $$
DECLARE
    v_day_of_week integer;
    v_time time;
    v_schedule RECORD;
    v_block RECORD;
    v_appointment RECORD;
    v_end_time timestamptz;
BEGIN
    v_day_of_week := EXTRACT(DOW FROM p_date_time::date);
    v_time := p_date_time::time;
    v_end_time := p_date_time + (p_duration_minutes || ' minutes')::interval;
    
    -- 1. Verificar horario regular
    SELECT * INTO v_schedule
    FROM public.barber_schedules
    WHERE barber_id = p_barber_id 
      AND day_of_week = v_day_of_week;
    
    IF NOT FOUND OR NOT v_schedule.is_available THEN
        RETURN false;
    END IF;
    
    IF v_time < v_schedule.start_time OR v_time > v_schedule.end_time THEN
        RETURN false;
    END IF;
    
    -- 2. Verificar bloqueos
    SELECT * INTO v_block
    FROM public.schedule_blocks
    WHERE barber_id = p_barber_id
      AND start_date <= p_date_time::date
      AND end_date >= p_date_time::date
      AND (
          is_all_day = true
          OR (start_time IS NULL OR v_time >= start_time)
          OR (end_time IS NULL OR v_time <= end_time)
      );
    
    IF FOUND THEN
        RETURN false;
    END IF;
    
    -- 3. Verificar citas existentes
    SELECT * INTO v_appointment
    FROM public.appointments
    WHERE barber_id = p_barber_id
      AND status != 'canceled'
      AND (
          (start_time >= p_date_time AND start_time < v_end_time)
          OR (start_time <= p_date_time AND start_time + (30 || ' minutes')::interval > p_date_time)
      );
    
    IF FOUND THEN
        RETURN false;
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql STABLE;
```

---

## 🚀 Plan de Implementación

### Fase 1: Base de Datos
1. ✅ Crear tablas `barber_schedules` y `schedule_blocks`
2. ✅ Crear índices
3. ✅ Configurar RLS
4. ✅ Crear función de validación de disponibilidad
5. ✅ Migrar datos si hay barberos existentes (crear horarios por defecto)

### Fase 2: Backend/API
1. ✅ Endpoints para gestionar horarios (GET, POST, PUT, DELETE)
2. ✅ Endpoints para gestionar bloqueos
3. ✅ Endpoint para obtener disponibilidad en rango de fechas
4. ✅ Modificar endpoint de citas para usar validación

### Fase 3: Frontend - Configuración
1. ✅ Página "Configuración de Horarios"
2. ✅ Formulario para establecer horarios regulares
3. ✅ Página "Cerrar Agenda" (bloqueos)

### Fase 4: Frontend - Calendario
1. ✅ Componente de calendario semanal
2. ✅ Navegación de semanas
3. ✅ Renderizado de slots (libre/ocupado/bloqueado)
4. ✅ Modal para crear/ver/editar citas
5. ✅ Integración con datos reales

### Fase 5: Validaciones y Optimizaciones
1. ✅ Validaciones en frontend
2. ✅ Validaciones en backend
3. ✅ Optimización de queries
4. ✅ Testing

---

## ❓ Preguntas y Consideraciones

1. **Intervalos de tiempo:** ¿Citas cada 30 minutos o cada 15 minutos?
   - Sugerencia: Configurable por barbero (ej: 15, 30, 60 min)

2. **Duración de servicios:** ¿Variable o fija?
   - Actualmente `services.duration_minutes` existe, usar eso

3. **Bloqueos recurrentes:** ¿Se soportan bloqueos recurrentes?
   - Ej: "Todos los lunes de 13:00 a 14:00"
   - Sugerencia: Fase 2 (después del MVP)

4. **Notificaciones:** ¿Se notificarán nuevos bloqueos a clientes?
   - Sugerencia: Fase 2

5. **Múltiples sucursales:** ¿Se manejarán múltiples sucursales?
   - Actualmente no hay tabla `locations`, sugerencia: Futuro

---

## 📝 Resumen

El sistema permite:
- ✅ Configurar horarios regulares por día de la semana
- ✅ Cerrar agenda completamente (bloqueos totales)
- ✅ Bloquear horas específicas (bloqueos parciales)
- ✅ Visualizar citas en calendario semanal
- ✅ Validar disponibilidad antes de agendar
- ✅ Gestionar citas desde el calendario

¿Hay algo que ajustar o agregar a esta lógica?
