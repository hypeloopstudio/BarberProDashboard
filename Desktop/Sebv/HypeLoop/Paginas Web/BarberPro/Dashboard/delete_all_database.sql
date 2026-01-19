-- ============================================================================
-- 🚨 SCRIPT PARA BORRAR TODO - RESET COMPLETO DE LA BASE DE DATOS 🚨
-- ============================================================================
-- ADVERTENCIA: Este script BORRARÁ TODO en la base de datos incluyendo:
-- - Todas las tablas
-- - Todas las funciones
-- - Todos los triggers
-- - Todas las políticas RLS
-- - TODOS LOS USUARIOS de authentication (usando supabase_functions)
-- ============================================================================
-- Ejecutar en Supabase SQL Editor
-- ============================================================================

-- ============================================================================
-- PASO 1: ELIMINAR TRIGGERS
-- ============================================================================

DROP TRIGGER IF EXISTS on_auth_user_created_client ON auth.users CASCADE;
DROP TRIGGER IF EXISTS on_auth_user_signup_confirm_staff ON auth.users CASCADE;
DROP TRIGGER IF EXISTS on_auth_user_signup_confirm ON auth.users CASCADE;

-- ============================================================================
-- PASO 2: ELIMINAR FUNCIONES
-- ============================================================================

DROP FUNCTION IF EXISTS public.check_is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_client() CASCADE;
DROP FUNCTION IF EXISTS public.auto_confirm_staff_users() CASCADE;
DROP FUNCTION IF EXISTS public.auto_confirm_new_users() CASCADE;

-- ============================================================================
-- PASO 3: ELIMINAR POLÍTICAS RLS (si existen)
-- ============================================================================

-- Políticas de barbers
DROP POLICY IF EXISTS "Lectura pública de barberos" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Solo admins gestionan barberos" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Público puede ver barberos" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Solo Admins gestionan Staff" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Admin Control Total" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Admins pueden hacer todo en Barbers" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Gestión de Staff solo por Admins" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Lectura Pública de Barberos" ON public.barbers CASCADE;
DROP POLICY IF EXISTS "Lectura Pública" ON public.barbers CASCADE;

-- Políticas de clients
DROP POLICY IF EXISTS "Staff puede ver clientes" ON public.clients CASCADE;
DROP POLICY IF EXISTS "Cliente ve su perfil" ON public.clients CASCADE;
DROP POLICY IF EXISTS "Staff gestiona clientes" ON public.clients CASCADE;
DROP POLICY IF EXISTS "Cliente actualiza su perfil" ON public.clients CASCADE;
DROP POLICY IF EXISTS "Lectura de Clientes para Staff" ON public.clients CASCADE;
DROP POLICY IF EXISTS "Staff ve clientes" ON public.clients CASCADE;

-- Políticas de services
DROP POLICY IF EXISTS "Lectura pública de servicios" ON public.services CASCADE;
DROP POLICY IF EXISTS "Staff gestiona servicios" ON public.services CASCADE;
DROP POLICY IF EXISTS "Ver servicios público" ON public.services CASCADE;

-- Políticas de appointments
DROP POLICY IF EXISTS "Staff gestiona citas" ON public.appointments CASCADE;
DROP POLICY IF EXISTS "Cliente gestiona sus citas" ON public.appointments CASCADE;

-- ============================================================================
-- PASO 4: DESHABILITAR RLS Y ELIMINAR TABLAS
-- ============================================================================

-- Deshabilitar RLS antes de borrar las tablas
ALTER TABLE IF EXISTS public.appointments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.services DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.barbers DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.clients DISABLE ROW LEVEL SECURITY;

-- Eliminar tablas en orden (respetando foreign keys con CASCADE)
DROP TABLE IF EXISTS public.appointments CASCADE;
DROP TABLE IF EXISTS public.services CASCADE;
DROP TABLE IF EXISTS public.barbers CASCADE;
DROP TABLE IF EXISTS public.clients CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP TABLE IF EXISTS public.landing_config CASCADE;

-- ============================================================================
-- PASO 5: ELIMINAR TODOS LOS USUARIOS DE AUTHENTICATION
-- ============================================================================
-- ⚠️ IMPORTANTE: No puedes eliminar usuarios de auth.users directamente desde SQL
-- porque requiere permisos de superusuario que Supabase no permite por seguridad.
--
-- OPCIÓN 1: Borrar manualmente desde Supabase Dashboard (RECOMENDADO)
-- 1. Ve a: Supabase Dashboard > Authentication > Users
-- 2. Selecciona todos los usuarios o bórralos uno por uno
-- 3. Haz clic en "Delete user" o usa el menú de acciones
--
-- OPCIÓN 2: Usar la API Admin de Supabase (desde tu código)
-- https://supabase.com/docs/reference/javascript/admin-api-delete-user
-- 
-- OPCIÓN 3: Si tienes acceso directo a PostgreSQL con permisos de superusuario:
-- DELETE FROM auth.users; (ejecutar desde psql o cliente SQL con permisos de superuser)
--
-- NOTA: Si borras las tablas primero (con CASCADE), las foreign keys se resolverán,
-- pero los usuarios seguirán existiendo en auth.users hasta que los borres manualmente.
-- ============================================================================

-- ============================================================================
-- VERIFICACIÓN: Consultas para verificar que todo se borró
-- ============================================================================

-- Verificar que no quedan tablas
-- SELECT table_name 
-- FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_type = 'BASE TABLE'
-- ORDER BY table_name;

-- Verificar que no quedan usuarios (excepto el usuario anónimo del sistema)
-- SELECT COUNT(*) as total_usuarios FROM auth.users;

-- Verificar que no quedan funciones
-- SELECT proname 
-- FROM pg_proc 
-- WHERE pronamespace = 'public'::regnamespace
-- ORDER BY proname;

-- ============================================================================
-- ⚠️ NOTA IMPORTANTE SOBRE USUARIOS DE AUTH
-- ============================================================================
-- Si el script anterior no puede borrar usuarios de auth (por restricciones de seguridad),
-- puedes hacerlo manualmente desde Supabase Dashboard:
--
-- 1. Ve a: Authentication > Users
-- 2. Selecciona todos los usuarios (o uno por uno)
-- 3. Haz clic en "Delete user" o usa el menú de acciones
--
-- O puedes usar la API de Supabase Admin desde tu código:
-- https://supabase.com/docs/reference/javascript/admin-api-delete-user
-- ============================================================================
