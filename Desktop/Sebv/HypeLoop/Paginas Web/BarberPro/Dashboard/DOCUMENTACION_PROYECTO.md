# 📚 Documentación Completa del Proyecto BarberPro

## 🎯 Visión General

BarberPro es un sistema de gestión para barberías que permite gestionar clientes, citas y personal. El sistema está dividido en dos partes principales:

1. **Landing Page (Página Pública)**: Donde los clientes se registran
2. **Dashboard (Panel Administrativo)**: Donde administradores y barberos gestionan el negocio

---

## 👥 Sistema de Usuarios y Autenticación

### Tipos de Usuarios

El sistema maneja **tres tipos de usuarios** diferentes:

#### 1. **Clientes** 👤
- Se registran **solo desde la Landing Page**
- Acceso: Solo pueden acceder a la página pública para agendar citas
- **NO tienen acceso al Dashboard**

#### 2. **Barberos** ✂️
- Se registran **solo desde el Dashboard** (por un administrador)
- Acceso: Tienen su propio dashboard con:
  - Sus citas programadas
  - Gestión de sus servicios
  - Ver solo sus propios datos

#### 3. **Administradores** 👑
- Se registran **solo desde el Dashboard** (por otro administrador o manualmente)
- Acceso: Dashboard completo con:
  - **Resumen general de TODOS los clientes** que ha tenido la barbería
  - Gestión de barberos y administradores
  - **NO tiene servicios de peluquero** (solo gestión)

---

## 🏠 Landing Page - Registro de Clientes

### Funcionalidad

La Landing Page es la **única vía de registro para clientes**. Aquí es donde los clientes normales se registran para poder agendar citas.

### Proceso de Registro

Cuando un cliente se registra desde la Landing Page:

1. **Se crea el usuario en Supabase Authentication** (`auth.users`)
   - Email
   - Contraseña (hasheada)
   - Metadata con el nombre completo (`full_name`)

2. **Se crea automáticamente el registro en la tabla `clients`**
   - Esto se hace mediante un **trigger automático** en la base de datos
   - El trigger detecta que NO tiene metadata `role='barber'` ni `role='admin'`
   - Inserta automáticamente en `public.clients` con:
     - `id` (UUID del usuario en auth)
     - `email`
     - `full_name`
     - `phone` (opcional)

### Estructura de Datos del Cliente

```sql
-- Tabla: public.clients
- id (UUID) → Referencia a auth.users
- email (text)
- full_name (text)
- phone (text, opcional)
- created_at (timestamp)
```

### Campos del Formulario de Registro (Landing)

- ✅ **Nombre Completo** (`full_name`)
- ✅ **Correo Electrónico** (`email`) - Usado para login
- ✅ **Contraseña** (`password`) - Encriptada en Auth
- (Opcional) **Teléfono** (`phone`)

---

## 🎛️ Dashboard - Panel Administrativo

### Acceso al Dashboard

**Solo Administradores y Barberos** pueden acceder al Dashboard. Los clientes **NO tienen acceso**.

El Dashboard requiere autenticación:
- URL: `/login`
- Formulario: Email y Contraseña
- Validación: Verifica que el usuario exista en la tabla `barbers` (NO en `clients`)

### Sistema de Roles

El sistema determina el rol del usuario mediante:

1. **Busca en la tabla `barbers`**:
   - Si existe → Es Staff (barbero o admin)
   - Si `is_admin = true` → Es Administrador
   - Si `is_admin = false` → Es Barbero

2. **Si NO existe en `barbers`**:
   - Busca en `clients` → Es Cliente (no puede acceder al Dashboard)

---

## 👑 Dashboard de Administrador

### Características

El administrador tiene acceso a un dashboard **sin servicios de peluquero**, enfocado en la **gestión general del negocio**.

### Funcionalidades Disponibles

#### 1. **Resumen General** (Dashboard Home)
- 📊 **Resumen de todos los clientes** que ha tenido la barbería
  - Total de clientes registrados
  - Citas del día (todas las citas, no solo las suyas)
  - Ingresos totales
  - Estadísticas generales

#### 2. **Gestión de Citas** (`/appointments`)
- Ver **todas las citas** de todos los barberos
- Gestionar estados (pendiente, confirmada, cancelada)
- Filtrar por estado
- Vista global del calendario

#### 3. **Gestión de Personal** (`/staff`) ⭐ **EXCLUSIVO DE ADMIN**
- Ver lista de todos los barberos y administradores
- **Crear nuevos barberos**
- **Crear nuevos administradores**
- Eliminar personal
- Ver información de cada miembro del staff

#### 4. **Configuración** (`/config`) ⭐ **EXCLUSIVO DE ADMIN**
- Configuración general de la barbería
- Configuración de la landing page

### Restricciones

- ❌ **NO puede crear servicios** (solo los barberos pueden tener servicios)
- ❌ **NO tiene citas propias** (no es un barbero)
- ✅ **Puede ver TODO**: todas las citas, todos los clientes, todos los servicios

---

## ✂️ Dashboard de Barbero

### Características

El barbero tiene su **propio dashboard personalizado** con sus citas y servicios.

### Funcionalidades Disponibles

#### 1. **Mi Resumen** (Dashboard Home)
- 📊 **Resumen personalizado**:
  - Citas de hoy (solo las suyas)
  - Ingresos (solo de sus citas confirmadas)
  - Estadísticas personales

#### 2. **Mis Citas** (`/appointments`)
- Ver **solo sus propias citas**
- Gestionar estados de sus citas
- Filtrar por estado
- Ver detalles del cliente y servicio

#### 3. **Mis Servicios** (`/services`) ⭐ **EXCLUSIVO DE BARBERO**
- Crear sus propios servicios
- Editar precios y duración
- Eliminar servicios
- Cada barbero tiene su propio catálogo de servicios

### Restricciones

- ❌ **NO puede ver citas de otros barberos**
- ❌ **NO puede gestionar personal** (solo admins)
- ❌ **NO puede ver todos los clientes** (solo su propio resumen)
- ✅ **Puede gestionar sus servicios y citas**

---

## 🆕 Registro de Staff (Barberos y Administradores)

### ¿Quién puede registrar staff?

**Solo los Administradores** pueden registrar nuevos barberos o administradores desde la página `/staff`.

### Proceso de Registro

Cuando un administrador registra un nuevo miembro del staff:

1. **Llena el formulario** con:
   - Nombre Completo
   - Email (usado para login)
   - Contraseña
   - Especialidad (para barberos)
   - **Checkbox**: "Otorgar Permisos de Administrador" (si se marca → es admin)

2. **Se crea el usuario en Supabase Authentication** (`auth.users`)
   - Email
   - Contraseña (hasheada)
   - Metadata con:
     - `role`: `'admin'` o `'barber'` (según el checkbox)
     - `full_name`: Nombre completo

3. **Se inserta en la tabla `barbers`** con:
   - `id`: UUID del usuario en auth
   - `email`: Email del usuario
   - `full_name`: Nombre completo
   - `is_admin`: `true` si tiene permisos de admin, `false` si es barbero
   - `specialty`: Especialidad (ej: "Barbas", "Cortes Clásicos")
   - `is_active`: `true`
   - `photo_url`: URL por defecto

### Diferencias entre Registrar Admin vs Barbero

| Campo | Admin | Barbero |
|-------|-------|---------|
| `is_admin` | `true` | `false` |
| `role` en metadata | `'admin'` | `'barber'` |
| Puede gestionar personal | ✅ Sí | ❌ No |
| Puede crear servicios | ❌ No | ✅ Sí |
| Ve todas las citas | ✅ Sí | ❌ Solo las suyas |
| Ve todos los clientes | ✅ Sí | ❌ No |

### Nota Importante

El **trigger de auto-creación de clientes** (`handle_new_client`) está diseñado para **omitir** a usuarios con `role='barber'` o `role='admin'`. Esto significa que:

- Si un usuario se crea con `role='barber'` o `role='admin'` → **NO se crea** en `clients`
- Solo se crea en `barbers` (manualmente desde el Dashboard)

---

## 🗄️ Estructura de la Base de Datos

### Tablas Principales

#### 1. `auth.users` (Supabase Authentication)
- **Almacena**: Todos los usuarios del sistema (clientes, barberos, admins)
- **Campos clave**:
  - `id` (UUID)
  - `email`
  - `encrypted_password`
  - `email_confirmed_at`
  - `raw_user_meta_data` → `{ role: 'barber'|'admin'|undefined, full_name: '...' }`

#### 2. `public.barbers` (Staff del Dashboard)
- **Almacena**: Solo barberos y administradores
- **Relación**: `id` referencia a `auth.users(id)`
- **Campos clave**:
  - `id` (UUID, PK, FK → auth.users)
  - `email`
  - `full_name`
  - `is_admin` (boolean) → Determina si es admin o barbero
  - `specialty` (text) → Especialidad del barbero
  - `is_active` (boolean)
  - `photo_url` (text)
  - `bio` (text, opcional)
  - `created_at` (timestamp)

#### 3. `public.clients` (Clientes)
- **Almacena**: Solo clientes (usuarios normales)
- **Relación**: `id` referencia a `auth.users(id)`
- **Campos clave**:
  - `id` (UUID, PK, FK → auth.users)
  - `email`
  - `full_name`
  - `phone` (text, opcional)
  - `created_at` (timestamp)

#### 4. `public.services` (Servicios de Barberos)
- **Almacena**: Servicios que ofrecen los barberos
- **Relación**: `barber_id` referencia a `barbers(id)`
- **Campos clave**:
  - `id` (UUID, PK)
  - `barber_id` (UUID, FK → barbers) → **Cada servicio pertenece a un barbero**
  - `name` (text) → Nombre del servicio
  - `price` (numeric) → Precio
  - `duration_minutes` (integer) → Duración en minutos
  - `created_at` (timestamp)

#### 5. `public.appointments` (Citas)
- **Almacena**: Citas entre clientes y barberos
- **Relaciones**:
  - `client_id` → `clients(id)`
  - `barber_id` → `barbers(id)`
  - `service_id` → `services(id)`
- **Campos clave**:
  - `id` (UUID, PK)
  - `client_id` (UUID, FK → clients)
  - `barber_id` (UUID, FK → barbers)
  - `service_id` (UUID, FK → services, nullable)
  - `start_time` (timestamp) → Fecha y hora de la cita
  - `status` (text) → `'pending'`, `'confirmed'`, `'canceled'`
  - `created_at` (timestamp)

### Diagrama de Relaciones

```
auth.users (todos los usuarios)
    ├─→ public.clients (solo clientes, sin role='barber'|'admin')
    └─→ public.barbers (solo staff, con role='barber'|'admin')
            └─→ public.services (servicios por barbero)
                    └─→ public.appointments
                └─→ public.appointments (citas con clientes)
```

---

## 🔐 Seguridad y Permisos (RLS)

### Row Level Security (RLS)

Todas las tablas tienen **RLS habilitado** para seguridad:

#### `barbers`
- ✅ **Lectura pública**: Cualquiera puede ver la lista (para la landing)
- ✅ **Gestión**: Solo admins pueden crear/editar/eliminar

#### `clients`
- ✅ **Staff**: Barberos y admins pueden ver todos los clientes
- ✅ **Cliente**: Pueden ver y actualizar su propio perfil

#### `services`
- ✅ **Lectura pública**: Cualquiera puede ver servicios (para la landing)
- ✅ **Gestión**: Cada barbero gestiona solo sus servicios (admins ven todos)

#### `appointments`
- ✅ **Staff**: Barbero ve solo sus citas, admin ve todas
- ✅ **Cliente**: Pueden ver y crear sus propias citas

---

## 🔄 Flujo de Registro Completo

### Flujo 1: Cliente se registra en Landing Page

```
1. Cliente llena formulario en Landing
   ↓
2. signUp() en Supabase Auth
   - Email: cliente@ejemplo.com
   - Password: *****
   - Metadata: { full_name: "Juan Pérez" }
   ↓
3. Trigger automático: handle_new_client()
   - Detecta: NO tiene role='barber'|'admin'
   - Crea registro en public.clients
   ↓
4. ✅ Cliente creado en:
   - auth.users
   - public.clients
```

### Flujo 2: Admin registra Barbero/Admin en Dashboard

```
1. Admin llena formulario en /staff
   - Email: barbero@ejemplo.com
   - Password: *****
   - is_admin: false (barbero) o true (admin)
   ↓
2. signUp() en Supabase Auth (cliente temporal)
   - Metadata: { role: 'barber' o 'admin', full_name: "..." }
   ↓
3. Trigger automático: handle_new_client()
   - Detecta: role='barber' o 'admin'
   - ❌ NO crea en clients (return early)
   ↓
4. Insert manual en public.barbers
   - is_admin: según el checkbox
   ↓
5. ✅ Staff creado en:
   - auth.users
   - public.barbers (NO en clients)
```

---

## 📝 Resumen de Diferencias

| Aspecto | Cliente | Barbero | Administrador |
|---------|---------|---------|---------------|
| **Registro** | Landing Page | Dashboard (admin) | Dashboard (admin) |
| **Tabla en DB** | `clients` | `barbers` | `barbers` |
| **is_admin** | N/A | `false` | `true` |
| **Acceso Dashboard** | ❌ No | ✅ Sí | ✅ Sí |
| **Ver todas las citas** | ❌ No | ❌ No (solo suyas) | ✅ Sí |
| **Ver todos los clientes** | ❌ No | ❌ No | ✅ Sí |
| **Crear servicios** | ❌ No | ✅ Sí (propios) | ❌ No |
| **Gestionar personal** | ❌ No | ❌ No | ✅ Sí |
| **Dashboard Home** | N/A | Mi Resumen | Resumen Global |

---

## ✅ Checklist de Funcionalidades

### Landing Page
- [x] Registro de clientes con nombre, email y contraseña
- [x] Trigger automático para crear en `clients`
- [x] Los clientes NO tienen acceso al Dashboard

### Dashboard Admin
- [x] Resumen general de todos los clientes
- [x] Ver todas las citas
- [x] Gestionar personal (crear barberos/admins)
- [x] NO tiene servicios de peluquero
- [x] Configuración de la barbería

### Dashboard Barbero
- [x] Resumen personal (solo sus datos)
- [x] Ver solo sus citas
- [x] Crear y gestionar sus servicios
- [x] NO puede gestionar personal

### Registro de Staff
- [x] Solo admins pueden registrar staff
- [x] Checkbox para otorgar permisos de admin
- [x] Se crea en `auth.users` y `barbers`
- [x] NO se crea en `clients` (trigger lo omite)

---

## 🎯 Flujo de Autenticación

### Login en Dashboard

1. Usuario ingresa email y contraseña en `/login`
2. `supabase.auth.signInWithPassword()` valida credenciales
3. `AuthContext` determina el rol:
   - Busca en `barbers` por `id = auth.uid()`
   - Si existe y `is_admin = true` → Rol: `'admin'`
   - Si existe y `is_admin = false` → Rol: `'barber'`
   - Si no existe → No puede acceder al Dashboard
4. Redirección según el rol:
   - Admin → Dashboard con todas las funcionalidades
   - Barbero → Dashboard limitado a sus datos

---

## 📌 Notas Importantes

1. **Un usuario NO puede ser cliente Y barbero/admin al mismo tiempo**
   - Si está en `clients` → Es cliente
   - Si está en `barbers` → Es staff (barbero o admin)
   - No puede estar en ambas tablas

2. **El trigger `handle_new_client` es inteligente**
   - Omite usuarios con `role='barber'` o `role='admin'`
   - Solo crea en `clients` a usuarios normales

3. **El campo `is_admin` en `barbers` determina el acceso**
   - `is_admin = true` → Puede gestionar personal
   - `is_admin = false` → Solo puede gestionar sus servicios/citas

4. **Los servicios pertenecen a barberos, NO a admins**
   - Solo barberos pueden tener servicios
   - Los admins NO tienen servicios propios

5. **Las citas siempre tienen un `barber_id`**
   - Un cliente agenda cita con un barbero específico
   - El administrador puede ver todas las citas, pero NO tiene citas propias

---

**Documentación actualizada:** Este documento refleja la arquitectura actual del sistema BarberPro.
