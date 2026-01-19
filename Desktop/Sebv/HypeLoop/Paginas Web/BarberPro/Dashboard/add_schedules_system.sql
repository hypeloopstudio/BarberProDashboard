-- ============================================================================
-- SISTEMA DE AGENDAS PARA BARBERPRO
-- ============================================================================
-- Este script agrega las tablas y funcionalidades necesarias para el
-- sistema de gestión de agendas, horarios y bloqueos de tiempo.
-- 
-- Ejecutar DESPUÉS de create_database.sql
-- ============================================================================

-- ============================================================================
-- PASO 1: CREAR TABLA DE HORARIOS REGULARES DEL BARBERO
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.barber_schedules (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    
    -- Configuración de horario
    day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Domingo, 1=Lunes, ..., 6=Sábado
    start_time time NOT NULL, -- Ej: '09:00:00'
    end_time time NOT NULL, -- Ej: '18:00:00'
    is_available boolean DEFAULT true NOT NULL, -- Si false, el día está cerrado
    
    -- Control de timestamps
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL,
    
    -- Un barbero solo puede tener un horario por día de la semana
    UNIQUE(barber_id, day_of_week)
);

COMMENT ON TABLE public.barber_schedules IS 'Horarios regulares de trabajo de cada barbero por día de la semana';
COMMENT ON COLUMN public.barber_schedules.day_of_week IS '0=Domingo, 1=Lunes, 2=Martes, 3=Miércoles, 4=Jueves, 5=Viernes, 6=Sábado';

-- ============================================================================
-- PASO 2: CREAR TABLA DE BLOQUEOS DE HORARIO
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.schedule_blocks (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    
    -- Fechas del bloqueo
    start_date date NOT NULL,
    end_date date NOT NULL,
    start_time time, -- Opcional: hora inicio del bloqueo (si null = todo el día)
    end_time time, -- Opcional: hora fin del bloqueo (si null = todo el día)
    
    -- Tipo de bloqueo
    block_type text DEFAULT 'closure' NOT NULL CHECK (block_type IN ('closure', 'break', 'holiday')),
    reason text, -- Razón del bloqueo (ej: "Vacaciones", "Cierre por emergencia")
    
    -- Si es true, el bloqueo es para todo el día
    is_all_day boolean DEFAULT false NOT NULL,
    
    -- Control de timestamps
    created_at timestamptz DEFAULT now() NOT NULL
);

COMMENT ON TABLE public.schedule_blocks IS 'Bloqueos temporales de horarios (vacaciones, cierres, descansos)';
COMMENT ON COLUMN public.schedule_blocks.block_type IS 'closure: Cierre completo, break: Descanso, holiday: Día festivo';

-- Validar que end_date >= start_date
ALTER TABLE public.schedule_blocks 
ADD CONSTRAINT check_schedule_blocks_dates CHECK (end_date >= start_date);

-- ============================================================================
-- PASO 3: ACTUALIZAR TABLA APPOINTMENTS (si es necesario agregar campos)
-- ============================================================================

-- Verificar si necesitamos agregar end_time calculado o notas
-- Por ahora, end_time se calculará en el frontend basado en service.duration_minutes
-- El campo status ya existe: 'pending', 'confirmed', 'canceled'

-- Agregar campo notes si no existe (para notas adicionales de la cita)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'appointments' 
        AND column_name = 'notes'
    ) THEN
        ALTER TABLE public.appointments 
        ADD COLUMN notes text;
    END IF;
END $$;

COMMENT ON COLUMN public.appointments.status IS 'pending: Pendiente de confirmación, confirmed: Confirmada por cliente, canceled: Cancelada';
COMMENT ON COLUMN public.appointments.notes IS 'Notas adicionales sobre la cita';

-- ============================================================================
-- PASO 4: CREAR ÍNDICES PARA RENDIMIENTO
-- ============================================================================

-- Índice para consultas rápidas de horarios por barbero
CREATE INDEX IF NOT EXISTS idx_barber_schedules_barber 
ON public.barber_schedules(barber_id, day_of_week);

-- Índice para consultas de bloqueos por fecha
CREATE INDEX IF NOT EXISTS idx_schedule_blocks_dates 
ON public.schedule_blocks(barber_id, start_date, end_date);

-- Índice para consultas de citas por barbero y fecha (si no existe)
CREATE INDEX IF NOT EXISTS idx_appointments_barber_date 
ON public.appointments(barber_id, start_time);

-- Índice para consultas por estado
CREATE INDEX IF NOT EXISTS idx_appointments_status 
ON public.appointments(barber_id, status, start_time);

-- ============================================================================
-- PASO 5: HABILITAR ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.barber_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_blocks ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PASO 6: CREAR POLÍTICAS RLS PARA BARBER_SCHEDULES
-- ============================================================================

-- Política 1: Lectura - Barbero ve sus horarios, admin ve todos
CREATE POLICY "Ver horarios de barberos"
ON public.barber_schedules 
FOR SELECT
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

-- Política 2: Escritura - Barbero gestiona sus horarios, admin gestiona todos
CREATE POLICY "Gestionar horarios de barberos"
ON public.barber_schedules 
FOR ALL
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
)
WITH CHECK (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

-- ============================================================================
-- PASO 7: CREAR POLÍTICAS RLS PARA SCHEDULE_BLOCKS
-- ============================================================================

-- Política 1: Lectura - Barbero ve sus bloqueos, admin ve todos
CREATE POLICY "Ver bloqueos de barberos"
ON public.schedule_blocks 
FOR SELECT
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

-- Política 2: Escritura - Barbero gestiona sus bloqueos, admin gestiona todos
CREATE POLICY "Gestionar bloqueos de barberos"
ON public.schedule_blocks 
FOR ALL
USING (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
)
WITH CHECK (
    barber_id = auth.uid() 
    OR public.check_is_admin() = true
);

-- ============================================================================
-- PASO 8: FUNCIÓN PARA ACTUALIZAR updated_at AUTOMÁTICAMENTE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_barber_schedules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_barber_schedules_updated_at
    BEFORE UPDATE ON public.barber_schedules
    FOR EACH ROW
    EXECUTE FUNCTION public.update_barber_schedules_updated_at();

-- ============================================================================
-- PASO 9: FUNCIÓN PARA VALIDAR DISPONIBILIDAD
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_barber_availability(
    p_barber_id uuid,
    p_date_time timestamptz,
    p_duration_minutes integer DEFAULT 30
)
RETURNS boolean AS $$
DECLARE
    v_day_of_week integer;
    v_time time;
    v_end_time timestamptz;
    v_schedule RECORD;
    v_block RECORD;
    v_appointment RECORD;
    v_appointment_end_time timestamptz;
BEGIN
    -- Extraer día de la semana (0=Dom, 1=Lun, ..., 6=Sáb)
    v_day_of_week := EXTRACT(DOW FROM p_date_time::date);
    -- Extraer hora del timestamp
    v_time := p_date_time::time;
    -- Calcular tiempo de fin de la cita
    v_end_time := p_date_time + (p_duration_minutes || ' minutes')::interval;
    
    -- 1. Verificar horario regular del barbero
    SELECT * INTO v_schedule
    FROM public.barber_schedules
    WHERE barber_id = p_barber_id 
      AND day_of_week = v_day_of_week
      AND is_available = true;
    
    IF NOT FOUND THEN
        RETURN false; -- No tiene horario configurado para ese día o está cerrado
    END IF;
    
    -- Verificar que la hora esté dentro del horario de trabajo
    IF v_time < v_schedule.start_time OR v_time >= v_schedule.end_time THEN
        RETURN false; -- Fuera del horario de trabajo
    END IF;
    
    -- Verificar que la cita completa quepa en el horario
    IF (v_time + (p_duration_minutes || ' minutes')::interval)::time > v_schedule.end_time THEN
        RETURN false; -- La cita se sale del horario de trabajo
    END IF;
    
    -- 2. Verificar bloqueos (schedule_blocks)
    SELECT * INTO v_block
    FROM public.schedule_blocks
    WHERE barber_id = p_barber_id
      AND start_date <= p_date_time::date
      AND end_date >= p_date_time::date
      AND (
          is_all_day = true
          OR (
              (start_time IS NULL OR start_time <= v_time)
              AND (end_time IS NULL OR v_time < end_time)
          )
      )
    LIMIT 1;
    
    IF FOUND THEN
        RETURN false; -- Hay un bloqueo activo
    END IF;
    
    -- 3. Verificar citas existentes (no canceladas)
    -- Buscar citas que se solapen con el horario solicitado
    FOR v_appointment IN
        SELECT a.*, s.duration_minutes
        FROM public.appointments a
        LEFT JOIN public.services s ON a.service_id = s.id
        WHERE a.barber_id = p_barber_id
          AND a.status != 'canceled'
          AND a.start_time::date = p_date_time::date
    LOOP
        -- Calcular fin de la cita existente
        v_appointment_end_time := v_appointment.start_time + 
            COALESCE((v_appointment.duration_minutes || ' minutes')::interval, '30 minutes'::interval);
        
        -- Verificar solapamiento
        IF (p_date_time < v_appointment_end_time AND v_end_time > v_appointment.start_time) THEN
            RETURN false; -- Hay una cita que se solapa
        END IF;
    END LOOP;
    
    RETURN true; -- Disponible
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION public.check_barber_availability IS 'Valida si un barbero está disponible en un horario específico considerando horarios regulares, bloqueos y citas existentes';

-- ============================================================================
-- PASO 10: FUNCIÓN PARA CERRAR/ABRIR AGENDA (BLOQUEO MASIVO)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.toggle_barber_schedule(
    p_barber_id uuid,
    p_start_date date,
    p_end_date date,
    p_is_closed boolean,
    p_reason text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
    v_block_id uuid;
BEGIN
    -- Si se está cerrando, crear bloqueo
    IF p_is_closed THEN
        -- Verificar si ya existe un bloqueo para estas fechas
        SELECT id INTO v_block_id
        FROM public.schedule_blocks
        WHERE barber_id = p_barber_id
          AND start_date = p_start_date
          AND end_date = p_end_date
          AND is_all_day = true
          AND block_type = 'closure'
        LIMIT 1;
        
        IF NOT FOUND THEN
            -- Crear nuevo bloqueo
            INSERT INTO public.schedule_blocks (
                barber_id,
                start_date,
                end_date,
                is_all_day,
                block_type,
                reason
            )
            VALUES (
                p_barber_id,
                p_start_date,
                p_end_date,
                true,
                'closure',
                COALESCE(p_reason, 'Agenda cerrada')
            )
            RETURNING id INTO v_block_id;
        END IF;
    ELSE
        -- Si se está abriendo, eliminar bloqueos de cierre en ese rango
        DELETE FROM public.schedule_blocks
        WHERE barber_id = p_barber_id
          AND start_date = p_start_date
          AND end_date = p_end_date
          AND is_all_day = true
          AND block_type = 'closure';
        
        v_block_id := NULL;
    END IF;
    
    RETURN v_block_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.toggle_barber_schedule IS 'Cierra o abre la agenda de un barbero para un rango de fechas';

-- ============================================================================
-- PASO 11: FUNCIÓN PARA OBTENER DISPONIBILIDAD EN UN RANGO DE FECHAS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_barber_availability_range(
    p_barber_id uuid,
    p_start_date date,
    p_end_date date,
    p_interval_minutes integer DEFAULT 30
)
RETURNS TABLE (
    date_time timestamptz,
    is_available boolean,
    reason text
) AS $$
DECLARE
    v_current_date date;
    v_current_time time;
    v_end_time time;
    v_schedule RECORD;
    v_day_of_week integer;
    v_time_slot timestamptz;
    v_block RECORD;
BEGIN
    v_current_date := p_start_date;
    
    -- Iterar por cada día en el rango
    WHILE v_current_date <= p_end_date LOOP
        v_day_of_week := EXTRACT(DOW FROM v_current_date);
        
        -- Obtener horario regular para ese día
        SELECT * INTO v_schedule
        FROM public.barber_schedules
        WHERE barber_id = p_barber_id
          AND day_of_week = v_day_of_week
          AND is_available = true;
        
        -- Si hay horario configurado, generar slots
        IF FOUND THEN
            v_current_time := v_schedule.start_time;
            v_end_time := v_schedule.end_time;
            
            -- Generar slots cada p_interval_minutes
            WHILE v_current_time < v_end_time LOOP
                v_time_slot := (v_current_date || ' ' || v_current_time)::timestamptz;
                
                -- Verificar bloqueos
                SELECT * INTO v_block
                FROM public.schedule_blocks
                WHERE barber_id = p_barber_id
                  AND start_date <= v_current_date
                  AND end_date >= v_current_date
                  AND (
                      is_all_day = true
                      OR (
                          (start_time IS NULL OR start_time <= v_current_time)
                          AND (end_time IS NULL OR v_current_time < end_time)
                      )
                  )
                LIMIT 1;
                
                -- Determinar disponibilidad
                IF FOUND THEN
                    RETURN QUERY SELECT v_time_slot, false, 
                        COALESCE(v_block.reason, 'Bloqueado');
                ELSE
                    -- Verificar si hay cita en este slot (esto se hará mejor en el frontend)
                    RETURN QUERY SELECT v_time_slot, true, NULL;
                END IF;
                
                v_current_time := v_current_time + (p_interval_minutes || ' minutes')::interval;
            END LOOP;
        END IF;
        
        v_current_date := v_current_date + INTERVAL '1 day';
    END LOOP;
    
    RETURN;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION public.get_barber_availability_range IS 'Obtiene disponibilidad de un barbero en un rango de fechas con intervalos específicos';

-- ============================================================================
-- PASO 12: CREAR VISTAS ÚTILES (OPCIONAL)
-- ============================================================================

-- Vista para ver horarios completos de un barbero
CREATE OR REPLACE VIEW public.barber_schedules_view AS
SELECT 
    bs.*,
    b.full_name as barber_name,
    CASE bs.day_of_week
        WHEN 0 THEN 'Domingo'
        WHEN 1 THEN 'Lunes'
        WHEN 2 THEN 'Martes'
        WHEN 3 THEN 'Miércoles'
        WHEN 4 THEN 'Jueves'
        WHEN 5 THEN 'Viernes'
        WHEN 6 THEN 'Sábado'
    END as day_name
FROM public.barber_schedules bs
JOIN public.barbers b ON bs.barber_id = b.id;

-- Vista para ver bloqueos activos
CREATE OR REPLACE VIEW public.active_schedule_blocks_view AS
SELECT 
    sb.*,
    b.full_name as barber_name,
    CASE sb.block_type
        WHEN 'closure' THEN 'Cierre'
        WHEN 'break' THEN 'Descanso'
        WHEN 'holiday' THEN 'Festivo'
    END as block_type_label
FROM public.schedule_blocks sb
JOIN public.barbers b ON sb.barber_id = b.id
WHERE sb.end_date >= CURRENT_DATE;

-- ============================================================================
-- FIN DEL SCRIPT
-- ============================================================================

-- Mensaje de confirmación
DO $$
BEGIN
    RAISE NOTICE '✅ Sistema de agendas creado exitosamente';
    RAISE NOTICE '📋 Tablas creadas: barber_schedules, schedule_blocks';
    RAISE NOTICE '🔒 RLS habilitado y políticas creadas';
    RAISE NOTICE '⚙️  Funciones creadas: check_barber_availability, toggle_barber_schedule, get_barber_availability_range';
    RAISE NOTICE '📊 Vistas creadas: barber_schedules_view, active_schedule_blocks_view';
END $$;
