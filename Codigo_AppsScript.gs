/**
 * =========================================================================
 *  ASISTENCIA QR - SECUNDARIA (Prefectura)
 * =========================================================================
 *  Este script convierte esta hoja de cálculo en la base de datos y el
 *  servidor de un sistema de registro de asistencia por código QR.
 *
 *  INSTALACIÓN:
 *  1. Abre tu Google Sheet.
 *  2. Menú "Extensiones" > "Apps Script".
 *  3. Borra el contenido de Code.gs y pega TODO este archivo.
 *  4. Guarda (icono de disco) y vuelve a la hoja de cálculo (recarga la
 *     página si no aparece el menú "📋 Asistencia QR").
 *  5. Usa el menú "📋 Asistencia QR" en este orden:
 *     1) Crear estructura inicial
 *     2) Generar alumnos de ejemplo   (luego sustitúyelos por tu lista real)
 *     3) Generar calendario de días hábiles
 *     4) Generar/actualizar códigos QR
 *  6. Publica el Web App: "Implementar" > "Nueva implementación" > tipo
 *     "Aplicación web". Ejecutar como: "Yo". Quién tiene acceso:
 *     "Cualquier usuario". Copia la URL que te da: la necesitarás en la
 *     app del celular (archivo index.html).
 * =========================================================================
 */

const CONFIG = {
  CICLO_ESCOLAR: '2026-2027',
  FECHA_INICIO: '2026-08-31',   // Inicio de clases
  FECHA_FIN: '2027-07-09',      // Fin de clases
  HORA_LIMITE: '07:10',         // Después de esta hora se marca "Retardo"
  GRADOS: ['1', '2', '3'],
  GRUPOS: ['A', 'B', 'C'],
  ALUMNOS_POR_GRUPO_EJEMPLO: 5,
  SHEET_ALUMNOS: 'Alumnos',
  SHEET_ASISTENCIA: 'Asistencia',
  SHEET_CALENDARIO: 'Calendario',
  SHEET_RESUMEN: 'Resumen',
  QR_API: 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data='
};

// -------------------------------------------------------------------------
// MENÚ
// -------------------------------------------------------------------------
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📋 Asistencia QR')
    .addItem('1) Crear estructura inicial', 'crearEstructura')
    .addItem('2) Generar alumnos de ejemplo', 'generarAlumnosEjemplo')
    .addItem('3) Generar calendario de días hábiles', 'generarCalendario')
    .addItem('4) Generar/actualizar códigos QR', 'generarQRs')
    .addSeparator()
    .addItem('Ver instrucciones de publicación', 'mostrarInstrucciones')
    .addToUi();
}

// -------------------------------------------------------------------------
// 1) ESTRUCTURA DE HOJAS
// -------------------------------------------------------------------------
function crearEstructura() {
  const ss = SpreadsheetApp.getActive();
  const hojas = {};
  hojas[CONFIG.SHEET_ALUMNOS] = ['ID', 'Nombre', 'Grado', 'Grupo', 'Grupo completo', 'QR (datos)', 'Código QR'];
  hojas[CONFIG.SHEET_ASISTENCIA] = ['Marca de tiempo', 'Fecha', 'Hora', 'ID', 'Nombre', 'Grado', 'Grupo', 'Estatus', 'Registrado por'];
  hojas[CONFIG.SHEET_CALENDARIO] = ['Fecha', 'Día'];
  hojas[CONFIG.SHEET_RESUMEN] = [];

  Object.keys(hojas).forEach(function (nombre) {
    let sh = ss.getSheetByName(nombre);
    if (!sh) sh = ss.insertSheet(nombre);
    if (hojas[nombre].length) {
      sh.getRange(1, 1, 1, hojas[nombre].length)
        .setValues([hojas[nombre]])
        .setFontWeight('bold')
        .setBackground('#1e3a5f')
        .setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });

  armarResumen();
  SpreadsheetApp.getUi().alert('Listo. Se crearon las hojas: Alumnos, Asistencia, Calendario y Resumen.');
}

// -------------------------------------------------------------------------
// 2) ALUMNOS DE EJEMPLO (bórralos/edítalos y vuelve a correr "Generar QRs")
// -------------------------------------------------------------------------
function generarAlumnosEjemplo() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(CONFIG.SHEET_ALUMNOS);
  if (!sh) { SpreadsheetApp.getUi().alert('Primero ejecuta "1) Crear estructura inicial".'); return; }

  const nombres = ['María González', 'José Ramírez', 'Ana Torres', 'Luis Hernández', 'Sofía Martínez',
    'Diego López', 'Valentina Cruz', 'Carlos Morales', 'Camila Reyes', 'Miguel Ángel Flores'];

  const filas = [];
  CONFIG.GRADOS.forEach(function (grado) {
    CONFIG.GRUPOS.forEach(function (grupo) {
      for (let i = 1; i <= CONFIG.ALUMNOS_POR_GRUPO_EJEMPLO; i++) {
        const id = grado + grupo + '-' + String(i).padStart(2, '0');
        const nombre = nombres[(i - 1) % nombres.length] + ' (ejemplo ' + grado + grupo + ')';
        filas.push([id, nombre, grado, grupo]);
      }
    });
  });

  sh.getRange(2, 1, filas.length, 4).setValues(filas);
  generarQRs();
  SpreadsheetApp.getUi().alert(
    'Se generaron ' + filas.length + ' alumnos de ejemplo (5 por grupo).\n\n' +
    'Sustituye estos datos por tu lista real (columnas ID, Nombre, Grado, Grupo) ' +
    'y vuelve a ejecutar "4) Generar/actualizar códigos QR".'
  );
}

// -------------------------------------------------------------------------
// 3) CALENDARIO DE DÍAS HÁBILES (excluye sábados y domingos)
// -------------------------------------------------------------------------
function generarCalendario() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_CALENDARIO);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEET_CALENDARIO);
  sh.clear();
  sh.getRange(1, 1, 1, 2).setValues([['Fecha', 'Día']]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  sh.setFrozenRows(1);

  const inicio = new Date(CONFIG.FECHA_INICIO + 'T00:00:00');
  const fin = new Date(CONFIG.FECHA_FIN + 'T00:00:00');
  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const filas = [];
  let d = new Date(inicio);
  while (d <= fin) {
    const diaSemana = d.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) {
      filas.push([Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'), dias[diaSemana]]);
    }
    d.setDate(d.getDate() + 1);
  }
  if (filas.length) sh.getRange(2, 1, filas.length, 2).setValues(filas);
  SpreadsheetApp.getUi().alert('Calendario generado: ' + filas.length + ' días hábiles del ciclo ' + CONFIG.CICLO_ESCOLAR + '.');
}

// -------------------------------------------------------------------------
// 4) CÓDIGOS QR (uno por alumno, se regenera si cambias datos)
// -------------------------------------------------------------------------
function generarQRs() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(CONFIG.SHEET_ALUMNOS);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) { SpreadsheetApp.getUi().alert('No hay alumnos capturados todavía.'); return; }

  for (let row = 2; row <= lastRow; row++) {
    const id = sh.getRange(row, 1).getValue();
    if (!id) continue;

    // Columna E: grupo completo (ej. "1A")
    sh.getRange(row, 5).setFormula('=C' + row + '&D' + row);

    // Columna F: datos del QR en formato JSON (usa CHAR(34) para las comillas)
    const payload =
      '="{"&CHAR(34)&"id"&CHAR(34)&":"&CHAR(34)&A' + row + '&CHAR(34)&' +
      '","&CHAR(34)&"nombre"&CHAR(34)&":"&CHAR(34)&B' + row + '&CHAR(34)&' +
      '","&CHAR(34)&"grado"&CHAR(34)&":"&CHAR(34)&C' + row + '&CHAR(34)&' +
      '","&CHAR(34)&"grupo"&CHAR(34)&":"&CHAR(34)&D' + row + '&CHAR(34)&"}"';
    sh.getRange(row, 6).setFormula(payload);

    // Columna G: imagen del QR generada a partir de la columna F
    sh.getRange(row, 7).setFormula('=IMAGE("' + CONFIG.QR_API + '"&ENCODEURL(F' + row + '))');
  }
  sh.setColumnWidth(7, 190);
  sh.setRowHeights(2, lastRow - 1, 190);
  SpreadsheetApp.getUi().alert('Códigos QR generados/actualizados para ' + (lastRow - 1) + ' alumnos.');
}

// -------------------------------------------------------------------------
// TABLERO "Resumen"
// -------------------------------------------------------------------------
function armarResumen() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(CONFIG.SHEET_RESUMEN);
  sh.clear();
  sh.getRange('A1').setValue('Resumen de asistencia').setFontWeight('bold').setFontSize(14);
  sh.getRange('A3').setValue('Fecha a consultar (AAAA-MM-DD):');
  sh.getRange('B3').setValue(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd')).setBackground('#fff2cc');
  sh.getRange('A5:D5').setValues([['Grupo', 'Alumnos', 'Asistencias', 'Faltas']]).setFontWeight('bold');

  const grupos = [];
  CONFIG.GRADOS.forEach(function (g) { CONFIG.GRUPOS.forEach(function (gr) { grupos.push(g + gr); }); });

  grupos.forEach(function (grupo, i) {
    const row = 6 + i;
    sh.getRange(row, 1).setValue(grupo);
    sh.getRange(row, 2).setFormula('=COUNTIF(Alumnos!E:E,"' + grupo + '")');
    sh.getRange(row, 3).setFormula(
      '=COUNTIFS(Asistencia!F:F,LEFT(A' + row + ',1),Asistencia!G:G,RIGHT(A' + row + ',1),Asistencia!B:B,$B$3)'
    );
    sh.getRange(row, 4).setFormula('=B' + row + '-C' + row);
  });
  sh.autoResizeColumns(1, 4);
}

// -------------------------------------------------------------------------
// WEB APP: recibe el escaneo desde el celular y registra la asistencia
// -------------------------------------------------------------------------
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse(e.postData.contents);
    const codigo = body.codigo;

    let datos;
    try {
      datos = JSON.parse(codigo);
    } catch (err) {
      return respuesta({ ok: false, mensaje: 'Código QR no válido o dañado.' });
    }

    const id = datos.id;
    if (!id) return respuesta({ ok: false, mensaje: 'El QR no contiene un ID de alumno.' });

    const ss = SpreadsheetApp.getActive();
    const shAlumnos = ss.getSheetByName(CONFIG.SHEET_ALUMNOS);
    const alumnos = shAlumnos.getDataRange().getValues();
    let alumno = null;
    for (let i = 1; i < alumnos.length; i++) {
      if (String(alumnos[i][0]).trim() === String(id).trim()) {
        alumno = { id: alumnos[i][0], nombre: alumnos[i][1], grado: alumnos[i][2], grupo: alumnos[i][3] };
        break;
      }
    }
    if (!alumno) return respuesta({ ok: false, mensaje: 'Alumno no encontrado en la base de datos.' });

    const ahora = new Date();
    const fecha = Utilities.formatDate(ahora, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const hora = Utilities.formatDate(ahora, Session.getScriptTimeZone(), 'HH:mm:ss');

    const shAsist = ss.getSheetByName(CONFIG.SHEET_ASISTENCIA);
    const datosAsist = shAsist.getDataRange().getValues();
    for (let i = 1; i < datosAsist.length; i++) {
      const filaFecha = datosAsist[i][1] instanceof Date
        ? Utilities.formatDate(datosAsist[i][1], Session.getScriptTimeZone(), 'yyyy-MM-dd')
        : datosAsist[i][1];
      if (String(datosAsist[i][3]).trim() === String(id).trim() && filaFecha === fecha) {
        return respuesta({
          ok: false,
          yaRegistrado: true,
          mensaje: 'Ya se había registrado hoy.',
          nombre: alumno.nombre,
          grado: alumno.grado,
          grupo: alumno.grupo,
          hora: datosAsist[i][2]
        });
      }
    }

    const partesLimite = CONFIG.HORA_LIMITE.split(':').map(Number);
    const limiteMin = partesLimite[0] * 60 + partesLimite[1];
    const actualMin = ahora.getHours() * 60 + ahora.getMinutes();
    const estatus = actualMin <= limiteMin ? 'A tiempo' : 'Retardo';

    shAsist.appendRow([ahora, fecha, hora, alumno.id, alumno.nombre, alumno.grado, alumno.grupo, estatus, 'App QR']);

    return respuesta({
      ok: true,
      nombre: alumno.nombre,
      grado: alumno.grado,
      grupo: alumno.grupo,
      hora: hora,
      estatus: estatus
    });
  } catch (err) {
    return respuesta({ ok: false, mensaje: 'Error del servidor: ' + err.message });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  return respuesta({ ok: true, mensaje: 'El servicio de asistencia está funcionando correctamente.' });
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// -------------------------------------------------------------------------
function mostrarInstrucciones() {
  SpreadsheetApp.getUi().alert(
    'Para publicar el servicio:\n\n' +
    '1. Extensiones > Apps Script > botón "Implementar" > "Nueva implementación".\n' +
    '2. Tipo: "Aplicación web".\n' +
    '3. Ejecutar como: Yo (tu cuenta).\n' +
    '4. Quién tiene acceso: Cualquier usuario.\n' +
    '5. Copia la URL que termina en /exec.\n' +
    '6. Pega esa URL en la app del celular (archivo index.html o en el ' +
    'menú de Ajustes de la app cuando la abras por primera vez).'
  );
}
