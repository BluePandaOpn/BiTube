# Frontend Organization (BiTube)

## Objetivo
Mantener el frontend simple de escalar separando responsabilidades:
- `pages/`: orquestacion por ruta
- `components/`: UI reutilizable
- `lib/`: acceso API y servicios
- `types/`: contratos de datos
- `constants/`: valores de configuracion/fallback

## Estructura aplicada
- `frontend/src/App.tsx`: solo rutas.
- `frontend/src/pages/HomePage.tsx`: listado, filtros y paneles de inicio.
- `frontend/src/pages/WatchPage.tsx`: reproduccion, comentarios, engagement (like/dislike), suscripciones, campana y mensajes.
- `frontend/src/lib/platform.ts`: cliente de plataforma y videos/comentarios.
- `frontend/src/constants/platform.ts`: secciones/categorias fallback y helper de tema.

## Reglas de mantenimiento
1. Evitar logica de negocio extensa dentro de `App.tsx`.
2. Mantener cada pagina con una responsabilidad principal.
3. Si una pagina supera ~350 lineas, extraer subcomponentes o hooks.
4. Mantener tipos compartidos en `types/` y evitar `any`.
5. Documentar en comentarios solo bloques de negocio no obvios.

## Funciones avanzadas actuales
- Sistema de comentarios (carga, publicar, like).
- Acciones de video: like/dislike.
- Suscripcion por canal con control de campana.
- Panel de canales suscritos.
- Panel de mensajes del canal.

