# 🏠 GUÍA COMPLETA PARA LA LANDING PAGE - BarberPro

## 📋 Índice

1. [Visión General](#visión-general)
2. [Funcionalidades de la Landing Page](#funcionalidades-de-la-landing-page)
3. [Arquitectura de Base de Datos](#arquitectura-de-base-de-datos)
4. [Sistema de Permisos (RLS)](#sistema-de-permisos-rls)
5. [Flujo de Registro de Clientes](#flujo-de-registro-de-clientes)
6. [Integración con Supabase](#integración-con-supabase)
7. [Funcionalidades de Agendamiento](#funcionalidades-de-agendamiento)
8. [Estructura de Componentes](#estructura-de-componentes)
9. [Ejemplo de Implementación](#ejemplo-de-implementación)

---

## 🎯 Visión General

### ¿Qué es la Landing Page?

La **Landing Page** es la **página pública** de BarberPro donde:

- ✅ Los **clientes** se registran para poder agendar citas
- ✅ Los **visitantes** pueden ver información de la barbería (barberos, servicios, etc.)
- ✅ Los **clientes autenticados** pueden agendar citas con los barberos
- ❌ **NO** es accesible el Dashboard (solo para staff)

### Diferencias entre Landing y Dashboard

| Característica | Landing Page | Dashboard |
|---------------|--------------|-----------|
| **Acceso** | Público (cualquiera) | Solo Staff (barberos/admins) |
| **Registro** | Solo clientes | Solo staff (por admin) |
| **Autenticación** | Opcional (para agendar) | Requerida siempre |
| **Funcionalidad** | Ver info y agendar | Gestionar negocio |

---

## 🔧 Funcionalidades de la Landing Page

### 1. Secciones Públicas (Sin Autenticación)

#### 1.1. Hero Section
- **Título principal** de la barbería
- **Call-to-Action** (CTA) "Reservar Ahora" → Lleva a formulario de agendamiento
- **Descripción** del negocio

#### 1.2. Sección de Servicios
- **Lista de servicios** disponibles
- Datos desde: `public.services` (lectura pública)
- Información mostrada:
  - Nombre del servicio
  - Precio
  - Duración
  - Barbero que lo ofrece

#### 1.3. Sección de Barberos (Equipo)
- **Lista de barberos** activos
- Datos desde: `public.barbers` (lectura pública)
- Información mostrada:
  - Nombre completo
  - Foto de perfil
  - Especialidad (`specialty`)
  - Bio (opcional)
  - Estado activo/inactivo

#### 1.4. Formulario de Contacto (Opcional)
- Email
- Teléfono
- Mensaje

### 2. Funcionalidades Requieren Autenticación

#### 2.1. Registro de Clientes
- **Formulario de registro** con:
  - Nombre completo (`full_name`)
  - Email (`email`)
  - Contraseña (`password`)
  - Teléfono (`phone`) - opcional

#### 2.2. Login de Clientes
- **Formulario de login** con:
  - Email
  - Contraseña
- **NOTA**: Los clientes NO pueden acceder al Dashboard aunque hagan login

#### 2.3. Agendamiento de Citas
- Seleccionar barbero
- Seleccionar servicio
- Seleccionar fecha y hora disponible
- Confirmar cita

---

## 🗄️ Arquitectura de Base de Datos

### Tablas Principales para la Landing

#### 1. `auth.users` (Supabase Authentication)
- **Almacena**: Todos los usuarios del sistema
- **Campos clave**:
  - `id` (UUID, PK)
  - `email` (unique)
  - `encrypted_password`
  - `email_confirmed_at`
  - `raw_user_meta_data` → JSON con metadata del usuario

**Ejemplo de metadata para cliente:**
```json
{
  "full_name": "Juan Pérez"
}
```

**Ejemplo de metadata para staff:**
```json
{
  "role": "barber",  // o "admin"
  "full_name": "Carlos Barbero"
}
```

#### 2. `public.clients` (Clientes)
- **Almacena**: Solo usuarios que son clientes
- **Relación**: `id` → `auth.users(id)` (Foreign Key)
- **Campos**:
  ```sql
  - id (UUID, PK, FK → auth.users)
  - email (text)
  - full_name (text)
  - phone (text, nullable)
  - created_at (timestamptz)
  ```
- **Creación**: Automática mediante trigger cuando un cliente se registra

#### 3. `public.barbers` (Staff - Lectura Pública)
- **Almacena**: Barberos y administradores
- **Uso en Landing**: Solo lectura para mostrar equipo
- **Campos relevantes para Landing**:
  ```sql
  - id (UUID, PK)
  - full_name (text)
  - photo_url (text)
  - specialty (text) → Ej: "Cortes Clásicos", "Barbas"
  - bio (text, nullable)
  - is_active (boolean) → Solo mostrar si true
  ```
- **Permiso**: Lectura pública (cualquiera puede ver)

#### 4. `public.services` (Servicios - Lectura Pública)
- **Almacena**: Servicios ofrecidos por barberos
- **Uso en Landing**: Solo lectura para mostrar servicios disponibles
- **Campos relevantes**:
  ```sql
  - id (UUID, PK)
  - barber_id (UUID, FK → barbers) → Qué barbero ofrece el servicio
  - name (text) → "Corte de Cabello", "Barba", etc.
  - price (numeric) → Precio del servicio
  - duration_minutes (integer) → Duración en minutos
  ```
- **Permiso**: Lectura pública

#### 5. `public.appointments` (Citas)
- **Almacena**: Citas entre clientes y barberos
- **Uso en Landing**: Crear nuevas citas (clientes autenticados)
- **Campos**:
  ```sql
  - id (UUID, PK)
  - client_id (UUID, FK → clients) → Cliente que agenda
  - barber_id (UUID, FK → barbers) → Barbero seleccionado
  - service_id (UUID, FK → services) → Servicio seleccionado
  - start_time (timestamptz) → Fecha y hora de la cita
  - status (text) → 'pending', 'confirmed', 'canceled'
  - notes (text, nullable) → Notas adicionales
  - created_at (timestamptz)
  ```

#### 6. `public.barber_schedules` (Horarios - Para Validación)
- **Almacena**: Horarios regulares de trabajo de cada barbero
- **Uso en Landing**: Validar disponibilidad de horarios
- **No se muestra directamente**, pero se usa para:
  - Saber qué días trabaja cada barbero
  - Saber en qué horarios está disponible

#### 7. `public.schedule_blocks` (Bloqueos - Para Validación)
- **Almacena**: Horarios bloqueados (vacaciones, descansos)
- **Uso en Landing**: Validar que no se agenden citas en horarios bloqueados

---

## 🔐 Sistema de Permisos (RLS)

### ¿Qué es Row Level Security (RLS)?

**RLS** es un sistema de seguridad de Supabase/PostgreSQL que permite controlar el acceso a nivel de fila. En lugar de permitir/denegar acceso a toda la tabla, puedes definir políticas que permitan o denieguen acceso a filas específicas basadas en condiciones.

### Cómo Funciona en BarberPro

#### 1. RLS en `public.barbers` (Lectura Pública)

**Política de Lectura:**
```sql
CREATE POLICY "Lectura pública de barberos" 
ON public.barbers 
FOR SELECT 
USING (true);
```

**Significado:**
- ✅ **Cualquiera** (incluso sin autenticación) puede **leer** todos los barberos
- ✅ La Landing puede hacer `SELECT * FROM barbers` sin autenticación
- ❌ **Solo admins** pueden crear/editar/eliminar (política separada)

**Uso en Landing:**
```javascript
// Esto funciona SIN autenticación
const { data: barbers } = await supabase
  .from('barbers')
  .select('id, full_name, photo_url, specialty, bio, is_active')
  .eq('is_active', true)
```

#### 2. RLS en `public.services` (Lectura Pública)

**Política de Lectura:**
```sql
CREATE POLICY "Lectura pública de servicios" 
ON public.services 
FOR SELECT 
USING (true);
```

**Significado:**
- ✅ **Cualquiera** puede ver todos los servicios
- ✅ La Landing puede mostrar servicios sin autenticación

**Uso en Landing:**
```javascript
// Esto funciona SIN autenticación
const { data: services } = await supabase
  .from('services')
  .select('id, name, price, duration_minutes, barber_id, barbers(full_name)')
```

#### 3. RLS en `public.clients` (Solo Propio Perfil)

**Políticas:**
```sql
-- Cliente puede ver su propio perfil
CREATE POLICY "Cliente ve su perfil" 
ON public.clients 
FOR SELECT 
USING (auth.uid() = id);

-- Cliente puede actualizar su propio perfil
CREATE POLICY "Cliente actualiza su perfil" 
ON public.clients 
FOR UPDATE 
USING (auth.uid() = id);
```

**Significado:**
- ✅ **Cliente autenticado** puede ver/editar **solo su propio perfil**
- ❌ No puede ver otros clientes
- ✅ `auth.uid()` retorna el ID del usuario autenticado actual

**Uso en Landing (Cliente Autenticado):**
```javascript
// Solo funciona si el usuario está autenticado Y es cliente
const { data: myProfile } = await supabase
  .from('clients')
  .select('*')
  .eq('id', user.id)  // Solo su propio perfil
  .single()
```

#### 4. RLS en `public.appointments` (Cliente Gestiona Sus Citas)

**Política para Clientes:**
```sql
CREATE POLICY "Cliente gestiona sus citas" 
ON public.appointments 
FOR ALL 
USING (auth.uid() = client_id)
WITH CHECK (auth.uid() = client_id);
```

**Significado:**
- ✅ **Cliente autenticado** puede:
  - **Ver** sus propias citas
  - **Crear** nuevas citas (donde `client_id = auth.uid()`)
  - **Actualizar/Cancelar** sus propias citas
- ❌ No puede ver citas de otros clientes

**Uso en Landing (Crear Cita):**
```javascript
// Funciona si el usuario está autenticado Y es cliente
const { data, error } = await supabase
  .from('appointments')
  .insert({
    client_id: user.id,  // Automáticamente se valida que sea el usuario autenticado
    barber_id: selectedBarberId,
    service_id: selectedServiceId,
    start_time: selectedDateTime,
    status: 'pending'
  })
```

**Uso en Landing (Ver Mis Citas):**
```javascript
// Solo muestra las citas del cliente autenticado
const { data: myAppointments } = await supabase
  .from('appointments')
  .select(`
    id,
    start_time,
    status,
    services(name, price),
    barbers(full_name, photo_url)
  `)
  .eq('client_id', user.id)  // RLS también valida esto automáticamente
  .order('start_time', { ascending: true })
```

---

## 🔄 Flujo de Registro de Clientes

### Paso a Paso Completo

#### 1. Cliente Llena Formulario en Landing

**Campos requeridos:**
- Nombre Completo
- Email
- Contraseña
- Teléfono (opcional)

#### 2. Frontend Llama a `supabase.auth.signUp()`

```javascript
const { data, error } = await supabase.auth.signUp({
  email: formData.email,
  password: formData.password,
  options: {
    data: {
      full_name: formData.full_name,
      // NO incluir 'role' → Esto es importante!
      // Si incluyes role='barber' o 'admin', NO se creará en clients
    }
  }
})
```

**Importante:**
- ✅ **NO** incluir `role` en metadata para clientes
- ✅ Incluir `full_name` en metadata

#### 3. Supabase Crea Usuario en `auth.users`

**Registro creado en `auth.users`:**
```sql
id: uuid (generado automáticamente)
email: "cliente@ejemplo.com"
encrypted_password: "$2a$10$..."
raw_user_meta_data: {"full_name": "Juan Pérez"}
email_confirmed_at: NOW()  (si auto-confirm está activo)
```

#### 4. Trigger Automático: `handle_new_client()`

**¿Qué hace el trigger?**
- Se ejecuta automáticamente **después** de crear un usuario en `auth.users`
- Verifica si el usuario tiene `role='barber'` o `role='admin'` en metadata
- Si **NO** tiene role → Crea registro en `public.clients`
- Si **SÍ** tiene role → NO crea nada (return early)

**Código del Trigger (SQL):**
```sql
CREATE OR REPLACE FUNCTION public.handle_new_client()
RETURNS trigger AS $$
BEGIN
  -- Si es staff (barbero o admin), NO crear en clients
  IF (new.raw_user_meta_data->>'role' = 'barber' 
      OR new.raw_user_meta_data->>'role' = 'admin') THEN
    RETURN new;  -- Salir sin crear cliente
  END IF;
  
  -- Si es cliente normal, crear en clients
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

-- El trigger se ejecuta automáticamente:
CREATE TRIGGER on_auth_user_created_client
  AFTER INSERT ON auth.users
  FOR EACH ROW 
  EXECUTE FUNCTION public.handle_new_client();
```

#### 5. Cliente Creado en `public.clients`

**Registro creado automáticamente:**
```sql
id: uuid (mismo que auth.users)
email: "cliente@ejemplo.com"
full_name: "Juan Pérez"
phone: NULL (o el valor si se incluyó)
created_at: NOW()
```

#### 6. Cliente Puede Agendar Citas

Una vez registrado y autenticado:
- ✅ Puede ver servicios disponibles
- ✅ Puede agendar citas con barberos
- ✅ Puede ver sus propias citas
- ❌ **NO** puede acceder al Dashboard

---

## 🔌 Integración con Supabase

### 1. Configuración de Supabase Client

**Archivo: `lib/supabaseClient.js`**
```javascript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

**Variables de entorno (`.env`):**
```
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-aqui
```

### 2. Autenticación de Clientes

#### Registro
```javascript
const handleSignUp = async (email, password, fullName, phone) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        // NO incluir 'role'
      }
    }
  })
  
  if (error) {
    console.error('Error registrando:', error)
    return { error }
  }
  
  // El trigger crea automáticamente el registro en clients
  return { data }
}
```

#### Login
```javascript
const handleSignIn = async (email, password) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  })
  
  if (error) {
    console.error('Error iniciando sesión:', error)
    return { error }
  }
  
  return { data }
}
```

#### Cerrar Sesión
```javascript
const handleSignOut = async () => {
  const { error } = await supabase.auth.signOut()
  if (error) {
    console.error('Error cerrando sesión:', error)
  }
}
```

#### Verificar Usuario Autenticado
```javascript
const { data: { user } } = await supabase.auth.getUser()

if (user) {
  // Usuario autenticado
  // Verificar si es cliente o staff:
  const { data: isBarber } = await supabase
    .from('barbers')
    .select('id')
    .eq('id', user.id)
    .single()
  
  if (isBarber) {
    // Es staff (barbero o admin) → No debería estar en la landing
    // Redirigir al dashboard
  } else {
    // Es cliente → Puede usar la landing
  }
}
```

### 3. Consultas de Datos Públicos (Sin Autenticación)

#### Obtener Barberos
```javascript
const fetchBarbers = async () => {
  const { data, error } = await supabase
    .from('barbers')
    .select('id, full_name, photo_url, specialty, bio')
    .eq('is_active', true)
    .order('full_name')
  
  if (error) {
    console.error('Error obteniendo barberos:', error)
    return []
  }
  
  return data || []
}
```

#### Obtener Servicios
```javascript
const fetchServices = async () => {
  const { data, error } = await supabase
    .from('services')
    .select(`
      id,
      name,
      price,
      duration_minutes,
      barber_id,
      barbers (
        id,
        full_name,
        photo_url
      )
    `)
    .order('name')
  
  if (error) {
    console.error('Error obteniendo servicios:', error)
    return []
  }
  
  return data || []
}
```

#### Agrupar Servicios por Barbero
```javascript
const servicesByBarber = services.reduce((acc, service) => {
  const barberId = service.barber_id
  if (!acc[barberId]) {
    acc[barberId] = {
      barber: service.barbers,
      services: []
    }
  }
  acc[barberId].services.push({
    id: service.id,
    name: service.name,
    price: service.price,
    duration_minutes: service.duration_minutes
  })
  return acc
}, {})
```

---

## 📅 Funcionalidades de Agendamiento

### 1. Verificar Disponibilidad de Horario

**Función en Supabase: `check_barber_availability()`**
```sql
SELECT public.check_barber_availability(
  p_barber_id := 'uuid-del-barbero',
  p_date_time := '2026-01-15 14:00:00+00',
  p_duration_minutes := 30
);
```

**Uso en Frontend:**
```javascript
const checkAvailability = async (barberId, dateTime, durationMinutes) => {
  const { data, error } = await supabase.rpc('check_barber_availability', {
    p_barber_id: barberId,
    p_date_time: dateTime.toISOString(),
    p_duration_minutes: durationMinutes
  })
  
  return data === true  // true = disponible, false = no disponible
}
```

### 2. Obtener Horarios Disponibles

**Lógica:**
1. Obtener horario regular del barbero para ese día (`barber_schedules`)
2. Obtener bloqueos activos (`schedule_blocks`)
3. Obtener citas existentes (`appointments`)
4. Calcular slots disponibles (horario regular - bloqueos - citas)

**Implementación:**
```javascript
const getAvailableSlots = async (barberId, date) => {
  const dayOfWeek = date.getDay() === 0 ? 6 : date.getDay() - 1 // Convertir a 0-6 (Lun=0)
  const dateStr = date.toISOString().split('T')[0]
  
  // 1. Obtener horario regular
  const { data: schedule } = await supabase
    .from('barber_schedules')
    .select('start_time, end_time')
    .eq('barber_id', barberId)
    .eq('day_of_week', dayOfWeek)
    .eq('is_available', true)
    .single()
  
  if (!schedule) return [] // Sin horario = no disponible
  
  // 2. Obtener bloqueos
  const { data: blocks } = await supabase
    .from('schedule_blocks')
    .select('start_time, end_time, is_all_day')
    .eq('barber_id', barberId)
    .lte('start_date', dateStr)
    .gte('end_date', dateStr)
  
  // 3. Obtener citas existentes
  const { data: appointments } = await supabase
    .from('appointments')
    .select('start_time, services(duration_minutes)')
    .eq('barber_id', barberId)
    .eq('status', 'confirmed')  // Solo citas confirmadas
    .gte('start_time', `${dateStr}T00:00:00`)
    .lte('start_time', `${dateStr}T23:59:59`)
  
  // 4. Calcular slots disponibles (lógica simplificada)
  const slots = generateTimeSlots(schedule.start_time, schedule.end_time, 30)
  // Filtrar slots bloqueados y ocupados...
  
  return availableSlots
}
```

### 3. Crear Nueva Cita

**Validaciones antes de crear:**
1. ✅ Usuario está autenticado
2. ✅ Usuario es cliente (no staff)
3. ✅ Horario está disponible (verificar con `check_barber_availability`)
4. ✅ Barbero existe y está activo
5. ✅ Servicio existe y pertenece al barbero

**Implementación:**
```javascript
const createAppointment = async (barberId, serviceId, dateTime, notes = null) => {
  // 1. Verificar que el usuario está autenticado
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: { message: 'Debes iniciar sesión para agendar' } }
  }
  
  // 2. Verificar que el usuario es cliente (no staff)
  const { data: isBarber } = await supabase
    .from('barbers')
    .select('id')
    .eq('id', user.id)
    .single()
  
  if (isBarber) {
    return { error: { message: 'Los barberos no pueden agendar citas desde aquí' } }
  }
  
  // 3. Obtener duración del servicio
  const { data: service } = await supabase
    .from('services')
    .select('duration_minutes')
    .eq('id', serviceId)
    .single()
  
  if (!service) {
    return { error: { message: 'Servicio no encontrado' } }
  }
  
  // 4. Verificar disponibilidad
  const { data: isAvailable } = await supabase.rpc('check_barber_availability', {
    p_barber_id: barberId,
    p_date_time: dateTime.toISOString(),
    p_duration_minutes: service.duration_minutes
  })
  
  if (!isAvailable) {
    return { error: { message: 'El horario seleccionado no está disponible' } }
  }
  
  // 5. Crear la cita
  const { data, error } = await supabase
    .from('appointments')
    .insert({
      client_id: user.id,  // RLS valida automáticamente
      barber_id: barberId,
      service_id: serviceId,
      start_time: dateTime.toISOString(),
      status: 'pending',
      notes: notes
    })
    .select()
    .single()
  
  if (error) {
    console.error('Error creando cita:', error)
    return { error }
  }
  
  return { data }
}
```

### 4. Ver Mis Citas (Cliente Autenticado)

```javascript
const getMyAppointments = async () => {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  
  const { data, error } = await supabase
    .from('appointments')
    .select(`
      id,
      start_time,
      status,
      notes,
      services (
        id,
        name,
        price,
        duration_minutes
      ),
      barbers (
        id,
        full_name,
        photo_url,
        specialty
      )
    `)
    .eq('client_id', user.id)  // RLS valida esto automáticamente
    .order('start_time', { ascending: true })
  
  if (error) {
    console.error('Error obteniendo citas:', error)
    return []
  }
  
  return data || []
}
```

---

## 🏗️ Estructura de Componentes

### Recomendación de Estructura

```
src/
├── pages/
│   └── landing/
│       ├── LandingPage.jsx          # Página principal
│       ├── Hero.jsx                 # Sección hero
│       ├── Services.jsx             # Lista de servicios
│       ├── Team.jsx                 # Lista de barberos
│       ├── Booking.jsx              # Formulario de agendamiento
│       └── Contact.jsx              # Formulario de contacto
│
├── components/
│   ├── RegisterModal.jsx            # Modal de registro
│   ├── LoginModal.jsx               # Modal de login
│   ├── BookingForm.jsx              # Formulario de reserva
│   └── MyAppointments.jsx           # Mis citas (si está autenticado)
│
├── context/
│   └── LandingAuthContext.jsx       # Contexto de autenticación para landing
│
└── lib/
    └── supabaseClient.js            # Cliente de Supabase (compartido)
```

### Flujo de Navegación

```
Landing Page (Público)
├── Ver Servicios (Público)
├── Ver Barberos (Público)
├── Registrarse (Modal)
│   └── → Usuario creado → Puede agendar
├── Iniciar Sesión (Modal)
│   └── → Si es Cliente → Puede agendar
│   └── → Si es Staff → Redirigir al Dashboard
└── Agendar Cita (Requiere Auth)
    ├── Seleccionar Barbero
    ├── Seleccionar Servicio
    ├── Seleccionar Fecha/Hora
    └── Confirmar Cita
```

---

## 📝 Ejemplo de Implementación

### Componente Principal: LandingPage.jsx

```javascript
import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabaseClient'
import Hero from './Hero'
import Services from './Services'
import Team from './Team'
import Booking from './Booking'
import RegisterModal from '../components/RegisterModal'
import LoginModal from '../components/LoginModal'

export default function LandingPage() {
  const [user, setUser] = useState(null)
  const [barbers, setBarbers] = useState([])
  const [services, setServices] = useState([])
  const [showRegister, setShowRegister] = useState(false)
  const [showLogin, setShowLogin] = useState(false)

  useEffect(() => {
    // Verificar usuario autenticado
    supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    // Cargar datos públicos
    loadPublicData()
  }, [])

  const loadPublicData = async () => {
    // Cargar barberos
    const { data: barbersData } = await supabase
      .from('barbers')
      .select('id, full_name, photo_url, specialty, bio')
      .eq('is_active', true)

    // Cargar servicios
    const { data: servicesData } = await supabase
      .from('services')
      .select(`
        id,
        name,
        price,
        duration_minutes,
        barber_id,
        barbers(full_name, photo_url)
      `)

    setBarbers(barbersData || [])
    setServices(servicesData || [])
  }

  return (
    <div className="min-h-screen bg-background-dark">
      <Hero 
        onBookClick={() => {
          if (!user) {
            setShowRegister(true)
          }
        }}
      />
      <Services services={services} />
      <Team barbers={barbers} />
      <Booking 
        barbers={barbers}
        services={services}
        user={user}
        onLoginRequired={() => setShowLogin(true)}
      />

      {showRegister && (
        <RegisterModal 
          onClose={() => setShowRegister(false)}
          onSuccess={() => {
            setShowRegister(false)
            alert('¡Registro exitoso! Ya puedes agendar citas.')
          }}
        />
      )}

      {showLogin && (
        <LoginModal 
          onClose={() => setShowLogin(false)}
          onSuccess={() => {
            setShowLogin(false)
          }}
        />
      )}
    </div>
  )
}
```

---

## ✅ Checklist de Implementación

### Funcionalidades Esenciales

- [ ] **Secciones Públicas**:
  - [ ] Hero Section
  - [ ] Lista de Servicios (desde `services`)
  - [ ] Lista de Barberos (desde `barbers`)
  - [ ] Información de Contacto

- [ ] **Autenticación**:
  - [ ] Modal de Registro (solo clientes)
  - [ ] Modal de Login
  - [ ] Manejo de sesión (AuthContext)
  - [ ] Verificación de rol (cliente vs staff)

- [ ] **Agendamiento**:
  - [ ] Formulario de agendamiento (requiere auth)
  - [ ] Selección de barbero
  - [ ] Selección de servicio
  - [ ] Calendario de fechas disponibles
  - [ ] Selección de horario disponible
  - [ ] Validación de disponibilidad
  - [ ] Creación de cita
  - [ ] Ver mis citas (cliente autenticado)

- [ ] **Integración con Supabase**:
  - [ ] Configuración del cliente Supabase
  - [ ] Consultas públicas (barberos, servicios)
  - [ ] Autenticación (signUp, signIn, signOut)
  - [ ] Creación de citas (con validación RLS)
  - [ ] Verificación de disponibilidad (función RPC)

---

## 🚀 Próximos Pasos

1. **Crear estructura de carpetas** para la landing
2. **Implementar componentes públicos** (Hero, Services, Team)
3. **Implementar autenticación** (Register, Login)
4. **Implementar agendamiento** (Booking form)
5. **Integrar con Supabase** (consultas y validaciones)
6. **Probar flujo completo** (registro → agendamiento → ver cita)

---

**¿Listo para empezar?** Esta guía cubre todo lo necesario para crear la landing page. Si necesitas ayuda con algún componente específico o tienes preguntas sobre la implementación, avísame.
