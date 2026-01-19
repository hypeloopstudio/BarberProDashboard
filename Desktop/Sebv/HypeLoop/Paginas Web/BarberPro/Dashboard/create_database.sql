-- ============================================================================
-- SCRIPT COMPLETO DE CREACIÓN DE BASE DE DATOS - BARBERPRO
-- ============================================================================
-- Este script crea toda la estructura de la base de datos para BarberPro
-- Incluye: Tablas, Funciones, Triggers, Políticas RLS
-- Ejecutar en Supabase SQL Editor
-- ============================================================================

-- ============================================================================
-- PASO 1: LIMPIEZA PREVIA (opcional, en caso de que existan)
-- ============================================================================

-- Eliminar triggers existentes
DROP TRIGGER IF EXISTS on_auth_user_created_client ON auth.users CASCADE;
DROP TRIGGER IF EXISTS on_auth_user_signup_confirm_staff ON auth.users CASCADE;

-- Eliminar funciones existentes
DROP FUNCTION IF EXISTS public.check_is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_client() CASCADE;
DROP FUNCTION IF EXISTS public.auto_confirm_staff_users() CASCADE;

-- Eliminar tablas (en orden inverso por dependencias)
DROP TABLE IF EXISTS public.appointments CASCADE;
DROP TABLE IF EXISTS public.services CASCADE;
DROP TABLE IF EXISTS public.barbers CASCADE;
DROP TABLE IF EXISTS public.clients CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP TABLE IF EXISTS public.landing_config CASCADE;

-- ============================================================================
-- PASO 2: CREAR ESTRUCTURA DE TABLAS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- TABLA 1: BARBERS (Barberos y Administradores)
-- ----------------------------------------------------------------------------
CREATE TABLE public.barbers (
    id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    email text UNIQUE NOT NULL,
    full_name text NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    photo_url text DEFAULT 'https://images.unsplash.com/photo-1580518337843-f959e992563b?ixlib=rb-4.0.3',
    specialty text DEFAULT 'General',
    bio text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- ----------------------------------------------------------------------------
-- TABLA 2: CLIENTS (Clientes)
-- ----------------------------------------------------------------------------
CREATE TABLE public.clients (
    id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    full_name text,
    email text,
    phone text,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- ----------------------------------------------------------------------------
-- TABLA 3: SERVICES (Servicios de Barberos)
-- ----------------------------------------------------------------------------
CREATE TABLE public.services (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    name text NOT NULL,
    price numeric(10, 2) NOT NULL CHECK (price >= 0),
    duration_minutes integer DEFAULT 30 NOT NULL CHECK (duration_minutes > 0),
    created_at timestamptz DEFAULT now() NOT NULL
);

-- ----------------------------------------------------------------------------
-- TABLA 4: APPOINTMENTS (Citas)
-- ----------------------------------------------------------------------------
CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
    barber_id uuid REFERENCES public.barbers(id) ON DELETE CASCADE NOT NULL,
    service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
    start_time timestamptz NOT NULL,
    status text DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'confirmed', 'canceled')),
    created_at timestamptz DEFAULT now() NOT NULL
);

-- ============================================================================
-- PASO 3: HABILITAR ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PASO 4: FUNCIÓN AUXILIAR PARA EVITAR RECURSIÓN EN POLÍTICAS RLS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM public.barbers 
    WHERE id = auth.uid() 
    AND is_admin = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- PASO 5: CREAR POLÍTICAS RLS PARA BARBERS
-- ============================================================================

-- Política 1: LECTURA PÚBLICA
CREATE POLICY "Lectura pública de barberos" 
ON public.barbers 
FOR SELECT 
USING (true);

-- Política 2: GESTIÓN SOLO POR ADMINS
CREATE POLICY "Solo admins gestionan barberos" 
ON public.barbers 
FOR ALL 
USING (
  public.check_is_admin() = true 
  OR 
  auth.email() = 'admin@barberpro.com'
)
WITH CHECK (
  public.check_is_admin() = true 
  OR 
  auth.email() = 'admin@barberpro.com'
);

-- ============================================================================
-- PASO 6: CREAR POLÍTICAS RLS PARA CLIENTS
-- ============================================================================

-- Política 1: STAFF puede ver todos los clientes
CREATE POLICY "Staff puede ver clientes" 
ON public.clients 
FOR SELECT 
USING (
  auth.uid() IN (SELECT id FROM public.barbers)
);

-- Política 2: CLIENTES pueden ver su propio perfil
CREATE POLICY "Cliente ve su perfil" 
ON public.clients 
FOR SELECT 
USING (
  auth.uid() = id
);

-- Política 3: STAFF puede insertar/actualizar clientes
CREATE POLICY "Staff gestiona clientes" 
ON public.clients 
FOR ALL 
USING (
  auth.uid() IN (SELECT id FROM public.barbers)
)
WITH CHECK (
  auth.uid() IN (SELECT id FROM public.barbers)
);

-- Política 4: CLIENTES pueden actualizar su propio perfil
CREATE POLICY "Cliente actualiza su perfil" 
ON public.clients 
FOR UPDATE 
USING (
  auth.uid() = id
)
WITH CHECK (
  auth.uid() = id
);

-- ============================================================================
-- PASO 7: CREAR POLÍTICAS RLS PARA SERVICES
-- ============================================================================

-- Política 1: LECTURA PÚBLICA
CREATE POLICY "Lectura pública de servicios" 
ON public.services 
FOR SELECT 
USING (true);

-- Política 2: STAFF gestiona servicios
CREATE POLICY "Staff gestiona servicios" 
ON public.services 
FOR ALL 
USING (
  public.check_is_admin() = true
  OR
  barber_id = auth.uid()
)
WITH CHECK (
  public.check_is_admin() = true
  OR
  barber_id = auth.uid()
);

-- ============================================================================
-- PASO 8: CREAR POLÍTICAS RLS PARA APPOINTMENTS
-- ============================================================================

-- Política 1: STAFF gestiona citas
CREATE POLICY "Staff gestiona citas" 
ON public.appointments 
FOR ALL 
USING (
  public.check_is_admin() = true
  OR
  barber_id = auth.uid()
)
WITH CHECK (
  public.check_is_admin() = true
  OR
  barber_id = auth.uid()
);

-- Política 2: CLIENTES gestionan sus citas
CREATE POLICY "Cliente gestiona sus citas" 
ON public.appointments 
FOR ALL 
USING (
  auth.uid() = client_id
)
WITH CHECK (
  auth.uid() = client_id
);

-- ============================================================================
-- PASO 9: TRIGGER PARA CREAR CLIENTES AUTOMÁTICAMENTE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_client()
RETURNS trigger AS $$
BEGIN
  -- Si el usuario tiene metadata 'role' = 'barber' o 'admin', NO crear cliente
  IF (new.raw_user_meta_data->>'role' = 'barber' OR new.raw_user_meta_data->>'role' = 'admin') THEN
    RETURN new;
  END IF;

  -- Si es un usuario normal, crear su registro en clients
  BEGIN
    INSERT INTO public.clients (id, email, full_name)
    VALUES (
      new.id, 
      new.email, 
      COALESCE(new.raw_user_meta_data->>'full_name', 'Nuevo Usuario')
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error no crítico creando cliente automático: %', SQLERRM;
  END;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear el trigger
CREATE TRIGGER on_auth_user_created_client
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_client();

-- ============================================================================
-- PASO 10: TRIGGER PARA AUTO-CONFIRMAR STAFF (Barberos/Admins)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auto_confirm_staff_users()
RETURNS trigger AS $$
BEGIN
  -- Si el usuario tiene metadata 'role' = 'barber' o 'admin', auto-confirmarlo
  IF (NEW.raw_user_meta_data->>'role' = 'barber' OR NEW.raw_user_meta_data->>'role' = 'admin') THEN
    NEW.email_confirmed_at = COALESCE(NEW.email_confirmed_at, NOW());
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Crear el trigger ANTES de insertar
CREATE TRIGGER on_auth_user_signup_confirm_staff
  BEFORE INSERT ON auth.users
  FOR EACH ROW 
  WHEN (NEW.raw_user_meta_data->>'role' IN ('barber', 'admin'))
  EXECUTE FUNCTION public.auto_confirm_staff_users();

-- ============================================================================
-- VERIFICACIÓN
-- ============================================================================

-- Ejecuta estas consultas para verificar que todo se creó correctamente:

-- Verificar tablas creadas
-- SELECT table_name 
-- FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_type = 'BASE TABLE'
-- ORDER BY table_name;

-- Verificar políticas RLS
-- SELECT tablename, policyname, cmd 
-- FROM pg_policies 
-- WHERE schemaname = 'public' 
-- ORDER BY tablename, policyname;

-- Verificar funciones
-- SELECT proname 
-- FROM pg_proc 
-- WHERE pronamespace = 'public'::regnamespace
-- ORDER BY proname;

-- ============================================================================
-- NOTA IMPORTANTE
-- ============================================================================
-- Después de ejecutar este script, necesitarás crear manualmente el primer admin:
--
-- 1. Crea un usuario en Supabase Auth (Authentication > Users > Add User)
--    - Email: admin@barberpro.com
--    - Password: (tu contraseña)
--
-- 2. Ejecuta este SQL para convertirlo en admin:
--    INSERT INTO public.barbers (id, email, full_name, is_admin, specialty, is_active)
--    SELECT id, email, 'Admin Principal', true, 'Gerente', true
--    FROM auth.users 
--    WHERE email = 'admin@barberpro.com'
--    ON CONFLICT (id) DO UPDATE SET is_admin = true;
-- ============================================================================
