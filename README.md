# BiTube

BiTube es una base de plataforma de video open source, construida como monorepo con:

- `frontend`: Vite + React + TypeScript (TSX)
- `backend`: Node.js + Express + MongoDB (Mongoose)

## Estructura de carpetas

```text
BiTube/
  backend/
    src/
      config/
      controllers/
      models/
      routes/
      server.js
    .env.example
    package.json
  frontend/
    src/
      components/
        layout/
        videos/
      data/
      lib/
      styles/
      types/
      App.tsx
      main.tsx
    .env.example
    index.html
    package.json
    tsconfig.json
    vite.config.ts
  .gitignore
  package.json
  README.md
```

## Requisitos

- Node.js 18 o superior
- MongoDB local o remoto (opcional en modo demo)

## Instalacion

```bash
npm install
```

## Configuracion de entorno

1. Copia `backend/.env.example` a `backend/.env`.
2. Copia `frontend/.env.example` a `frontend/.env`.
3. Ajusta valores segun tu entorno.

Si no defines `MONGODB_URI`, el backend inicia en modo demo con datos locales para desarrollo UI.

## Ejecutar en desarrollo

```bash
npm run dev
```

Servicios:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4100`
- Health check: `http://localhost:4100/api/health`

`GET /api/health` ahora reporta `database: "connected"` cuando Mongo esta activa o `database: "demo"` cuando corre sin Mongo.

## Scripts utiles

- `npm run dev`: levanta frontend y backend en paralelo.
- `npm run dev:frontend`: levanta solo frontend.
- `npm run dev:backend`: levanta solo backend.
- `npm run build`: compila frontend para produccion.
- `npm run start`: ejecuta backend en modo produccion.

## Estado inicial incluido

- Layout base de BiTube con `Navbar`, `Sidebar` y `VideoGrid`.
- Datos mock para visualizar videos de ejemplo.
- API base con ruta de salud y listado de videos.
- Conexion inicial a MongoDB con manejo de errores.

## Mejoras integradas en esta version

- Diseno visual glassmorphism en toda la plataforma.
- Apartados con identidad visual separada (`Inicio`, `Shorts`, `Suscripciones`, `Tu`, etc.).
- Consumo real de API para listado de videos por seccion, categoria y busqueda.
- Panel flotante de perfil, panel de notificaciones ampliado y reproductor flotante.
- Backend con endpoints para:
  - `GET /api/platform/config`
  - `GET /api/videos?section=&category=&q=`
  - `GET /api/videos/:id`
  - `PATCH /api/videos/:id/views`

