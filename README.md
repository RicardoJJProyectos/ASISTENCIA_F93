# Asistencia QR — Prefectura

Sistema de registro de asistencia para una secundaria de 9 grupos (1°, 2° y 3°, cada uno con A, B y C), del **31 de agosto de 2026** al **9 de julio de 2027**, sin fines de semana.

Cómo funciona, en resumen:

- Un **Google Sheet** es la base de datos: guarda a los alumnos, genera un **código QR único por alumno** y registra cada entrada.
- Una **mini app web (PWA)** corre en el navegador del celular Android de prefectura: abre la cámara, lee el QR y avisa al Google Sheet.
- El Sheet **anota automáticamente fecha y hora** de entrada de cada alumno, y marca "A tiempo" o "Retardo" según la hora límite que definas.

No requiere Play Store ni compilar nada: se "instala" desde Chrome como acceso directo en la pantalla de inicio.

---

## Parte 1 — Preparar el Google Sheet (la base de datos)

1. Crea un Google Sheet nuevo (sheets.new) y ponle un nombre, ej. "Asistencia Secundaria 2026-2027".
2. Menú **Extensiones → Apps Script**.
3. Borra todo lo que haya en `Code.gs` y pega el contenido completo del archivo **`Codigo_AppsScript.gs`** que te entregué.
4. Guarda (ícono de disco, o Ctrl/Cmd+S).
5. Regresa a tu hoja de cálculo y **recarga la página**. Debe aparecer un nuevo menú: **📋 Asistencia QR**.
6. Usa ese menú, en este orden:
   1. **1) Crear estructura inicial** → crea las hojas `Alumnos`, `Asistencia`, `Calendario`, `Resumen`.
   2. **2) Generar alumnos de ejemplo** → llena 5 alumnos de ejemplo por grupo (45 en total) para que veas cómo funciona.
   3. **3) Generar calendario de días hábiles** → genera automáticamente todos los días de clase (excluyendo sábados y domingos) del 31-ago-2026 al 9-jul-2027.
   4. **4) Generar/actualizar códigos QR** → crea el código QR de cada alumno en la columna "Código QR".
7. La primera vez que ejecutes cualquier opción del menú, Google te pedirá autorización (tu propia cuenta) — es normal, acepta los permisos.

### Cargar tu lista real de alumnos

En la hoja **`Alumnos`**, borra las filas de ejemplo y captura (o pega desde tu lista actual) solo estas 4 columnas:

| ID | Nombre | Grado | Grupo |
|----|--------|-------|-------|
| 1A-01 | Juan Pérez López | 1 | A |
| 1A-02 | ... | 1 | A |

- **ID**: cualquier clave única, por ejemplo `1A-01`, `2B-14`, tu número de control escolar, etc.
- **Grado**: `1`, `2` o `3`.
- **Grupo**: `A`, `B` o `C`.

Cuando termines de capturar/pegar tu lista, ejecuta de nuevo **"4) Generar/actualizar códigos QR"** — esto llenará automáticamente las columnas "Grupo completo", "QR (datos)" e imprimirá el código QR de cada alumno en la columna "Código QR". Puedes imprimir esa columna o mostrarla en pantalla para que cada alumno tenga su credencial con QR (por ejemplo pegándolo en una credencial o gafete).

> El QR de cada alumno contiene su ID, nombre, grado y grupo (no se puede alterar sin que se note, porque el sistema siempre verifica el ID contra la base de datos real).

### Publicar el Web App (para que el celular pueda escribir en el Sheet)

1. En el editor de Apps Script: botón **Implementar → Nueva implementación**.
2. Tipo: **Aplicación web**.
3. Ejecutar como: **Yo** (tu cuenta de Google, la dueña de la hoja).
4. Quién tiene acceso: **Cualquier usuario**.
5. Clic en **Implementar**, autoriza si te lo pide, y **copia la URL que termina en `/exec`**.
   Ejemplo: `https://script.google.com/macros/s/AKfycb.../exec`

Guarda esa URL, la vas a pegar en la app del celular.

> Si más adelante editas el código del script, tendrás que hacer "Gestionar implementaciones → Editar → Nueva versión" para que los cambios se reflejen en esa misma URL.

---

## Parte 2 — Publicar la app del celular (PWA)

Los archivos `index.html`, `manifest.json`, `sw.js`, `icon-192.png` e `icon-512.png` deben subirse a un hosting con HTTPS (los navegadores exigen HTTPS para usar la cámara). La forma más simple y gratuita es **GitHub Pages**:

1. Crea una cuenta gratuita en [github.com](https://github.com) si no tienes.
2. Crea un repositorio nuevo, por ejemplo `asistencia-qr` (puede ser público).
3. Sube ahí los 5 archivos que te entregué (botón "Add file → Upload files").
4. Ve a **Settings → Pages**, en "Source" elige la rama `main` y carpeta `/root`, guarda.
5. En un par de minutos tu app estará disponible en algo como:
   `https://tu-usuario.github.io/asistencia-qr/`

(Alternativas igual de válidas: Firebase Hosting, Netlify, Vercel — cualquier hosting estático con HTTPS funciona.)

### Configurar la app en el celular de prefectura

1. En el celular Android, abre Chrome y entra a la URL de tu app (paso anterior).
2. La primera vez te pedirá la **URL del Web App** de Apps Script (la que copiaste en la Parte 1) — pégala y guarda.
3. Acepta el permiso de cámara cuando el navegador lo solicite.
4. Para tenerla como "app": menú de Chrome (⋮) → **"Instalar aplicación"** o **"Agregar a pantalla de inicio"**. Quedará con su ícono, como cualquier app instalada.

---

## Parte 3 — Uso diario

1. Prefectura abre la app (ícono en pantalla de inicio).
2. Apunta la cámara al QR del alumno (en su credencial/gafete).
3. La app muestra de inmediato: nombre, grado y grupo, hora, y si llegó **"A tiempo"** o en **"Retardo"** (según la hora límite configurada, por defecto 07:10 — se cambia en `CONFIG.HORA_LIMITE` dentro del script).
4. Si el alumno ya había sido registrado ese día, la app lo avisa y no lo duplica.
5. Todo queda guardado en la hoja **`Asistencia`** del Google Sheet, en tiempo real, con fecha, hora, ID, nombre, grado, grupo y estatus.

## Parte 4 — Consultar reportes

- Hoja **`Asistencia`**: bitácora completa, una fila por cada entrada registrada — se puede filtrar, ordenar o exportar.
- Hoja **`Resumen`**: escribe una fecha en la celda B3 y verás automáticamente cuántos alumnos hay, cuántos asistieron y cuántas faltas hay por cada uno de los 9 grupos.
- Hoja **`Calendario`**: lista de todos los días hábiles del ciclo, útil para cruzar con la asistencia si más adelante quieres construir reportes por periodo.

---

## Notas y personalización

- **Hora límite de retardo**: cambia `HORA_LIMITE: '07:10'` en `Codigo_AppsScript.gs` por la hora que use tu escuela, y vuelve a guardar el script.
- **Más de un prefecto/celular**: pueden usar la misma app y la misma URL sin problema; todos escriben a la misma hoja.
- **Días festivos**: el calendario generado solo excluye sábados y domingos (como pediste). Si además quieres excluir puentes o vacaciones oficiales, lo más simple es borrar esas fechas manualmente de la hoja `Calendario` — puedo ayudarte a automatizarlo si me compartes las fechas oficiales del ciclo.
- **Seguridad**: cualquiera con la URL del Web App podría, en teoría, enviarle datos directamente sin pasar por la app; para una escuela esto normalmente es un riesgo aceptable, pero si quieres, se puede añadir una clave secreta simple que la app envíe junto con el código — avísame y lo agrego.
