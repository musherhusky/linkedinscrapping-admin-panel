# 🚀 Hallon Admin Panel

Panel administrativo para gestionar tus empresas, configuración y estadísticas de Hallon.

## 📱 Características

- 🔐 Autenticación con Supabase
- 🏢 Gestión de empresas (CRUD)
- ⚙️ Configuración de opciones
- 📊 Estadísticas en tiempo real
- 📋 Histórico de logs
- 🎨 Interfaz moderna con Tailwind CSS

## 🛠️ Setup

### 1. Clonar y instalar

```bash
git clone https://github.com/TU_USUARIO/hallon-admin-panel
cd hallon-admin-panel
npm install
```

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Edita `.env.local` y agrega:

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Obtenlos de Supabase → Settings → API

### 3. Desarrollo

```bash
npm run dev
```

Abre: http://localhost:5173

### 4. Build para producción

```bash
npm run build
npm run preview
```

## 🌐 Deploy en Vercel

### 1. Push a GitHub

```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Importar en Vercel

```
1. Abre: https://vercel.com/new
2. Click: [Import Git Repository]
3. Selecciona: hallon-admin-panel
4. Click: [Import]
```

### 3. Configurar variables de entorno

En Vercel, Settings → Environment Variables:

```
VITE_SUPABASE_URL = https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Marca: Production

### 4. Deploy

Click: [Deploy]

---

## 📚 Componentes

- **Login.jsx** - Inicio de sesión
- **Signup.jsx** - Registro
- **Dashboard.jsx** - Panel principal
- **EmpresasTab.jsx** - Gestión de empresas
- **ConfigTab.jsx** - Configuración
- **StatsTab.jsx** - Estadísticas
- **LogsTab.jsx** - Logs

## 🔌 API

Conecta con tu backend en:
```
https://linkedinscrapping.vercel.app
```

## 📄 Licencia

MIT
