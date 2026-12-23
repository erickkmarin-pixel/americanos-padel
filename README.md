# PádelClub · Aplicación Web para Torneos de Pádel Americano y Mexicano

Aplicación web responsive diseñada para grupos de amigos que organizan torneos de **pádel americano** y **mexicano**.

## Características principales

- **Canchas en vivo (diagramas SVG interactivos):** Vista superior de cada cancha con paredes de cristal, red, marcador central, indicador de saque, aviso de cambio de lado y posición de las 4 personas.
- **Rotación automática matemáticamente verificada:**
  - Tablas **Whist exactas** para **4, 8, 12 y 16 jugadores** (ninguna pareja se repite y todos juegan contra todos exactamente 2 veces).
  - Algoritmo justo para cualquier otra cantidad de jugadores (5, 6, 7, 9, 10, 11, 13+...) rotando descansos equitativamente.
  - Modo **Mexicano**: a partir de la Ronda 2, empareja automáticamente según la tabla actual (`1°+4° vs 2°+3°`).
- **¿Dónde me toca?:** Filtra cualquier jugador y resalta su cancha, su pareja y sus rivales al instante.
- **Perfiles con foto real:** Cada amigo puede subir su foto desde el celular (se recorta y comprime automáticamente a 240×240 px).
- **Ranking global con ELO y mejores duplas:** Podio Top 3, historial por jugador, racha (`V`/`E`/`D`), mejor compañero, rival más duro y química de parejas.
- **Sistema de roles sin fricción:**
  - **Espectador (solo lectura):** Cualquiera que abra el link ve las canchas y la tabla sin registrarse y sin riesgo de borrar nada.
  - **Jugador (con PIN personal):** Puede editar su propia foto/perfil, **crear nuevos torneos**, gestionar o eliminar **solo sus torneos abiertos** y enviar resultados de su propio partido. **No puede** eliminar a otros jugadores, ni reabrir ni borrar torneos ya cerrados.
  - **Administrador (PIN `1234` por defecto, modificable):** Único autorizado para **eliminar jugadores**, **reabrir o borrar torneos cerrados**, editar resultados de torneos cerrados/confirmados, aprobar cualquier marcador y restaurar respaldos.
- **Cronómetro de ronda** y **resumen listo para WhatsApp**.
- **Respaldo Exportar / Importar `.json`** para no perder temporadas.

---

## Cómo obtener un link público real para pasarle a tus amigos

### Opción 1: La más rápida (2 minutos, gratis) — Netlify Drop
1. Descarga o comprime la carpeta `padel-americano/`.
2. Ve a https://app.netlify.com/drop
3. Arrastra la carpeta `padel-americano/` en el navegador.
4. ¡Listo! Te dará un enlace público `https://...netlify.app` para compartir por WhatsApp (incluso pueden instalarla en la pantalla de inicio del celular gracias a `manifest.json`).

### Opción 2: GitHub Pages o Vercel (gratis)
Sube el contenido de `padel-americano/` a un repositorio de GitHub y activa **Settings → Pages → Deploy from branch (`main`)**.

### Sincronización en tiempo real entre varios celulares (Opcional pero recomendado)
En la versión estática sin servidor, los datos se guardan en el navegador (`localStorage`) de cada teléfono (ideal si un solo celular/tablet lleva el marcador en la cancha y luego comparte el resumen por WhatsApp).

Si quieres que **todos tus amigos entren desde sus celulares y vean los marcadores actualizarse en vivo** con **seguridad real en servidor** (para que nadie pueda saltarse el rol Admin):
1. Crea un proyecto gratis en https://supabase.com
2. Abre el **SQL Editor** y ejecuta el archivo [`supabase-schema.sql`](./supabase-schema.sql).
3. Conecta el cliente oficial `@supabase/supabase-js` usando tus claves públicas (`SUPABASE_URL` y `SUPABASE_ANON_KEY`) y activa **Email/Google Auth** solo para tu cuenta de administrador (o también para jugadores).
4. Las políticas **RLS** incluidas ya impiden en el servidor que cualquier jugador borre torneos, elimine amigos o modifique resultados confirmados.

---

## Estructura de archivos

- `index.html` — Página principal de la aplicación.
- `styles.css` — Estilos limpios en Vanilla CSS (modo claro y oscuro con variables).
- `manifest.json` — Configuración PWA para instalar como app en iPhone/Android.
- `supabase-schema.sql` — Esquema PostgreSQL + RLS listo para producción.
- `README.md` — Esta guía.
