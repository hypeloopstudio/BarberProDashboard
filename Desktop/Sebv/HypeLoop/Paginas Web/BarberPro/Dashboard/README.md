# BarberPro Dashboard

Sistema de gestión para barberías con dashboard para administradores y barberos.

## 🚀 Instalación

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Crea un archivo `.env` en la raíz del proyecto con tus credenciales de Supabase:

```env
VITE_SUPABASE_URL=tu_url_de_supabase
VITE_SUPABASE_ANON_KEY=tu_anon_key_de_supabase
```

### 3. Configurar la base de datos

Ejecuta el script SQL `create_database.sql` en Supabase SQL Editor para crear todas las tablas, políticas RLS, triggers y funciones.

### 4. Crear el primer administrador

1. Crea un usuario en Supabase Auth (Authentication > Users > Add User)
   - Email: `admin@barberpro.com`
   - Password: (tu contraseña)

2. Ejecuta este SQL en Supabase SQL Editor:

```sql
INSERT INTO public.barbers (id, email, full_name, is_admin, specialty, is_active)
SELECT id, email, 'Admin Principal', true, 'Gerente', true
FROM auth.users 
WHERE email = 'admin@barberpro.com'
ON CONFLICT (id) DO UPDATE SET is_admin = true;
```

### 5. Ejecutar el proyecto

```bash
npm run dev
```

El proyecto estará disponible en `http://localhost:5174`

## 📚 Documentación

Ver `DOCUMENTACION_PROYECTO.md` para la documentación completa del sistema.

## 🗄️ Base de Datos

### Scripts SQL disponibles:

- **`create_database.sql`** - Crea toda la estructura de la base de datos
- **`delete_all_database.sql`** - Borra toda la estructura de la base de datos

## 🏗️ Estructura del Proyecto

```
├── src/
│   ├── context/
│   │   └── AuthContext.jsx      # Contexto de autenticación
│   ├── layouts/
│   │   └── DashboardLayout.jsx  # Layout del dashboard
│   ├── lib/
│   │   └── supabaseClient.js    # Cliente de Supabase
│   ├── pages/
│   │   ├── Login.jsx            # Página de login
│   │   ├── DashboardHome.jsx    # Página principal del dashboard
│   │   ├── Appointments.jsx     # Gestión de citas
│   │   ├── Services.jsx         # Gestión de servicios (solo barberos)
│   │   ├── Staff.jsx            # Gestión de personal (solo admin)
│   │   └── LandingConfig.jsx    # Configuración (solo admin)
│   ├── App.jsx                  # Componente principal
│   ├── main.jsx                 # Punto de entrada
│   └── index.css                # Estilos globales
├── create_database.sql          # Script SQL para crear la BD
├── delete_all_database.sql      # Script SQL para borrar la BD
└── DOCUMENTACION_PROYECTO.md    # Documentación completa
```

## 🔐 Roles de Usuario

### Administrador
- Resumen general de todos los clientes
- Ver todas las citas
- Gestionar personal (crear barberos/admins)
- Configuración de la barbería

### Barbero
- Resumen personal (solo sus datos)
- Ver solo sus citas
- Crear y gestionar sus servicios

## 📝 Notas

- Los clientes se registran desde la Landing Page (no incluida en este dashboard)
- Solo administradores y barberos pueden acceder al Dashboard
- El trigger `handle_new_client` crea automáticamente clientes cuando se registran desde la landing
