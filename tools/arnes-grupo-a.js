#!/usr/bin/env node
// Arnes de verificacion de los Grupo A aplicados (TRS-A6, CRT-A1/A2/A3/A6/A8/A11, CDF-A2), de ARI-B5 y de TRS-D1 (afterSubmit HEAD vs WORKTREE).
// Ejecuta las funciones REALES de cada _REF, en dos revisiones de git (antes/despues),
// con N/search, N/record, N/runtime, N/email, etc. simulados. NO toca la cuenta.
//
// Uso (desde la raiz del repo):  node tools/arnes-grupo-a.js
// Las revisiones estan fijadas abajo; si cambia el codigo, ajustar REV.
// Limite: verifica la logica contra una simulacion de la API, no contra NetSuite.
'use strict';
const { execFileSync } = require('child_process');

const REV = {
  trs: { antes: 'e0d360c~1', despues: 'e0d360c' },
  crt: { antes: '72b8474', despues: '513c71c' },
  cdf: { antes: '72b8474', despues: '2b5c36f' }
};
const FILE = {
  trs: 'LOC UY/L598 -Transacción (Servidor)_REF.js',
  crt: 'LOC UY/L598 - Calcular Retenciones (SS)V2_REF.js',
  cdf: 'LOC UY/L598 - Conexion Directa FE (SS)_REF.js',
  ari: 'LOC UY/L598 - Asignar Rubro IVA_REF.js',
  sui: 'LOC UY/L598 - Setear Unidad Indexada_REF.js'
};
const isEmpty = (v) => v === '' || v === null || v === undefined || v === 'null' || v === 'undefined';

// Carga el _REF de una revision exportando funciones internas (se inyecta antes del return del modulo).
function cargar(script, rev, nombres, inyectar) {
  // rev 'WORKTREE' = archivo tal como esta en disco (cambios sin commitear)
  let src = rev === 'WORKTREE' ? require('fs').readFileSync(FILE[script], 'utf8')
    : execFileSync('git', ['show', `${rev}:${FILE[script]}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const idx = [...src.matchAll(/\n\s*return \{\s*\n/g)].pop().index;
  src = src.slice(0, idx) + `\nglobalThis.__t={${nombres.join(',')}};\n` + src.slice(idx);
  const logs = [];
  const log = { debug() {}, audit() {}, error(_t, m) { logs.push(String(m)); } };
  let factory;
  globalThis.__t = null;
  new Function('define', 'log', src)((_d, fn) => { factory = fn; }, log);
  factory(...inyectar(log));
  return { t: globalThis.__t, logs };
}

const fila = (t, a, d) => console.log(t.padEnd(36), '|', String(a).padEnd(48), '|', d);

// ---- TRS-A6 ----
console.log('=== TRS-A6 getNumeroEnLetras ===');
{
  const inj = (log) => [log,
    { Operator: { IS: 'is', ANYOF: 'anyof' }, createFilter: (o) => o, create: () => ({ run: () => ({ getRange: () => [{ getValue: () => true }] }) }) },
    { getCurrentScript() { return { getParameter() { return null; } }; } }, {}, { isEmpty }];
  const a = cargar('trs', REV.trs.antes, ['getNumeroEnLetras'], inj).t.getNumeroEnLetras;
  const d = cargar('trs', REV.trs.despues, ['getNumeroEnLetras'], inj).t.getNumeroEnLetras;
  for (const n of [10.5, 100.5, 12.3, 10.05, 10, 15061.72, 10.567]) fila(String(n), a(n, null), d(n, null));
}

// ---- CRT ----
console.log('\n=== CRT ===');
const NOMBRES_CRT = ['getNumberLiteral', 'validarEdicionUruResguardo', 'limpiarResguardoEliminado',
  'eliminarDetallesDeUruRetencion', 'calcularGenerarResguardoAutomaticamente'];
function crt(rev) {
  const calls = { del: [], create: [] };
  const record = {
    Type: { VENDOR_BILL: 'vendorbill' }, delete: (o) => calls.del.push(o), submitFields() {},
    load: () => {
      const lines = ['a', 'b', 'c'];
      return {
        getLineCount: () => lines.length,
        removeLine: (o) => { if (typeof o === 'string' || o.line >= lines.length || o.line < 0) throw new Error('INVALID_LINE'); lines.splice(o.line, 1); },
        save: () => { calls.saved = lines.length; return 1; }
      };
    }
  };
  const search = {
    Operator: { IS: 'is', ANYOF: 'anyof', ISNOTEMPTY: 'isnotempty' }, createFilter: (o) => o,
    create: (o) => { calls.create.push(o.filters); return { run: () => ({ getRange: () => [{ getValue: () => true }] }) }; },
    load: () => ({ filters: [], run: () => ({ getRange: () => [{ columns: [0, 1], getValue: (c) => (c === 1 ? '77' : 'x') }] }) })
  };
  const runtime = { executionContext: 'USERINTERFACE', ContextType: { USER_INTERFACE: 'USERINTERFACE' }, getCurrentScript() { return { getParameter() { return null; } }; } };
  const error = { create: (o) => Object.assign(new Error(o.message), { name: o.name }) };
  const r = cargar('crt', rev, NOMBRES_CRT, (log) => [log, record, search, runtime, error, {}, {}, {}]);
  return { ...r, calls };
}
const A = crt(REV.crt.antes), D = crt(REV.crt.despues);
for (const n of [2000500, 1000000, 2500000, 3000000]) fila(`A8 getNumberLiteral(${n})`, A.t.getNumberLiteral(n).trim(), D.t.getNumberLiteral(n).trim());
for (const X of [A, D]) { X.logs.length = 0; X.r6 = X.t.getNumberLiteral('abc'); X.l6 = JSON.stringify(X.logs); }
fila('A6 retorno con entrada invalida', A.r6, D.r6);
fila('A6 log', A.l6, D.l6);
for (const X of [A, D]) { try { X.t.validarEdicionUruResguardo(true, 'customtransaction_l598_resguardos', 'edit', 5); X.a1 = 'no lanza (validacion muerta)'; } catch (e) { X.a1 = 'lanza ' + e.name; } }
fila('A1 editar Resguardo usado (UI)', A.a1, D.a1);
for (const X of [A, D]) { X.logs.length = 0; X.calls.del.length = 0; X.t.eliminarDetallesDeUruRetencion({ getValue: () => 9, getLineCount: () => 2, getSublistValue: (o) => 100 + o.line }); X.a2 = JSON.stringify(X.calls.del.map((x) => x.id)); X.l2 = X.logs[0] ? X.logs[0].slice(-45) : '(sin error)'; }
fila('A2 detalles borrados', A.a2, D.a2);
fila('A2 log', A.l2, D.l2);
for (const X of [A, D]) { X.logs.length = 0; X.calls.saved = undefined; X.t.limpiarResguardoEliminado({ id: 50, getLineCount: () => 1, getSublistValue: () => 1 }, 'customtransaction_l598_resguardos'); }
fila('A11 lineas al save (3 iniciales)', A.calls.saved === undefined ? 'save no ejecutado' : A.calls.saved, D.calls.saved === undefined ? 'save no ejecutado' : D.calls.saved);
for (const X of [A, D]) { X.calls.create.length = 0; X.t.calcularGenerarResguardoAutomaticamente('2'); X.a3 = JSON.stringify(X.calls.create[0]); }
fila('A3 filtros con subsidiaria', A.a3, D.a3);

// ---- CDF-A2 ----
console.log('\n=== CDF-A2 envioEmail ===');
function cdf(rev) {
  const sent = [];
  const cfg = { custrecord_l598_conf_fe_log: 'x', custrecord_l598_conf_fe_url_dom: 'd', custrecord_l598_conf_fe_enviar_email: true, custrecord_l598_conf_fe_empleado_notific: 'config@mail' };
  const r = cargar('cdf', rev, ['envioEmail'], () => [{},
    { create: () => ({ run: () => ({ getRange: () => [{ getValue: (k) => cfg[k] }] }) }) },
    new Proxy({ isEmpty }, { get: (t, k) => (k in t ? t[k] : () => null) }),
    { getCurrentUser: () => ({ email: 'user@mail', id: 5 }) }, {}, {}, {}, {},
    { HostType: { APPLICATION: 'a' }, resolveDomain: () => 'h.com', resolveRecord: () => '/r' }, {},
    { send: (o) => sent.push({ to: o.recipients }) }]);
  let thrown = '(ninguna)';
  try { r.t.envioEmail(false, '123', 'Factura', 'A', 'S1', 55, '2', 99, 'msg'); } catch (e) { thrown = `${e.name}: ${e.message}`; }
  return { sent: JSON.stringify(sent), thrown };
}
const ca = cdf(REV.cdf.antes), cd = cdf(REV.cdf.despues);
fila('mails enviados', ca.sent, cd.sent);
fila('excepcion que escapa', ca.thrown, cd.thrown);

// ---- CDF-C2 ----
// Es borrado de codigo SuiteScript 1.0 muerto: no hay funcion que correr, se verifica que no queden
// llamadas nlapi*/nlobj* fuera del comentario de encabezado del archivo.
console.log('\n=== CDF-C2 restos SuiteScript 1.0 ===');
{
  const cuerpo = (rev) => {
    const src = execFileSync('git', ['show', `${rev}:${FILE.cdf}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    return src.slice(src.indexOf('*/') + 2); // sin el bloque de encabezado
  };
  const cuenta = (rev) => (cuerpo(rev).match(/\b(nlapi\w+|nlobj\w+)/g) || []).length;
  fila('apariciones nlapi*/nlobj* (cuerpo)', cuenta(REV.cdf.antes), cuenta(REV.cdf.despues));
}

// ---- CDF-A8 ----
// Los cambios viven dentro de buscarInformacionFE (miles de lineas): se extrae el texto REAL de cada tramo y se
// ejecuta con variables simuladas. El tramo de los 3 log.error se verifica por conteo (no se puede aislar).
console.log('\n=== CDF-A8 ===');
{
  const REV_A8 = { antes: '72b8474', despues: 'cbe90dc' };
  const fuente = (rev) => execFileSync('git', ['show', `${rev}:${FILE.cdf}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const bloqueSubtotal = (src) => {
    const m = src.match(/informacionSubTotal = \{\};[\s\S]*?log\.error\(proceso, mensajeError\);\s*\}/);
    return m ? m[0] : null;
  };
  const correr = (src, descripcionLinea, transImporte) => {
    const bloque = bloqueSubtotal(src);
    if (!bloque) return 'bloque no encontrado';
    const logs = [];
    const utilities = { isEmpty };
    const objetoRespuesta = { detalleSubtotales: [] };
    const fn = new Function('utilities', 'descripcionLinea', 'transImporte', 'objetoRespuesta', 'toFixedOK', 'k', 'idTransaccion', 'proceso', 'log',
      'let informacionSubTotal, errorEncontrado = false, mensajeError = "";\n' + bloque + '\nreturn { errorEncontrado, mensajeError };');
    const r = fn(utilities, descripcionLinea, transImporte, objetoRespuesta, (v) => v, 3, 55, 'p', { error: (_t, m) => logs.push(m) });
    return JSON.stringify({ err: r.errorEncontrado, msg: r.mensajeError.replace(/\s+/g, ' ').trim(), log: logs.length });
  };
  const A = fuente(REV_A8.antes), D = fuente(REV_A8.despues);
  fila('subtotal: desc="X", importe vacio', correr(A, 'X', ''), correr(D, 'X', ''));
  fila('subtotal: desc vacia, importe="5"', correr(A, '', '5'), correr(D, '', '5'));
  fila('subtotal: ambos vacios', correr(A, '', ''), correr(D, '', ''));
  fila('subtotal: ambos con valor', correr(A, 'X', '5'), correr(D, 'X', '5'));
  const cuenta = (src) => (src.match(/log\.error\(proceso, mensaje\);/g) || []).length;
  fila('log.error(proceso, mensaje) restantes', cuenta(A), cuenta(D));
}

// ---- CRT-A10 U1 ----
// invocarSuitelet solo agrega log: devuelve la respuesta cruda y relanza las excepciones de https.post.
// Se ejecuta la funcion REAL con https simulado y se compara contra la revision anterior, que llamaba a https.post directo.
console.log('\n=== CRT-A10 U1 invocarSuitelet ===');
{
  const REV_A10 = { antes: '4728612', despues: '7ac798b' };
  const escenarios = [
    ['200 con body OK', () => ({ code: 200, body: JSON.stringify({ error: false, x: 1 }) })],
    ['200 con {"error":"msg"}', () => ({ code: 200, body: JSON.stringify({ error: 'falla de negocio' }) })],
    ['200 con {error:true,mensaje}', () => ({ code: 200, body: JSON.stringify({ error: true, mensaje: 'sin detalles' }) })],
    ['500 (governance/parse)', () => ({ code: 500, body: 'SSS_USAGE_LIMIT_EXCEEDED' })],
    ['200 con body no JSON', () => ({ code: 200, body: '<html>login</html>' })],
    ['https.post lanza', () => { throw new Error('SSS_REQUEST_TIME_EXCEEDED'); }]
  ];
  const correr = (rev, esc) => {
    const logs = [];
    const record = { Type: { VENDOR_BILL: 'vendorbill' } };
    const https = { post: (o) => esc() };
    const log = { debug() {}, audit() {}, error(t, m) { logs.push(t + ' :: ' + m); } };
    // cargar() inyecta log propio; se pasa https simulado en la posicion 8
    const r = cargar('crt', rev, ['invocarSuitelet', 'getNumberLiteral'], (l) => [l, record, { Operator: {}, createFilter: (o) => o, create: () => ({}) }, { executionContext: 'X', ContextType: {}, getCurrentScript() { return { getParameter() { return null; } }; } }, { create: (o) => new Error(o.message) }, {}, {}, https]);
    if (!r.t.invocarSuitelet) return { existe: false };
    let devuelve, lanza = '(no lanza)';
    try { devuelve = r.t.invocarSuitelet({ nombre: 'Crear Resguardo', url: 'u', body: {}, idTransaccion: 77 }); } catch (e) { lanza = e.message; }
    return { existe: true, devuelve: devuelve ? devuelve.code : devuelve, lanza, log: r.logs.length ? r.logs[0].slice(0, 110) : '(sin log)' };
  };
  for (const [nombre, esc] of escenarios) {
    const d = correr(REV_A10.despues, esc);
    fila(nombre, d.existe ? `devuelve=${d.devuelve} | ${d.lanza}` : 'no existe', d.log);
  }
  // El flujo de las llamadas 3 y 4 depende de JSON.parse(responseSL.body): debe seguir en las mismas dos llamadas.
  const parseos = (rev) => (execFileSync('git', ['show', `${rev}:${FILE.crt}`], { encoding: 'utf8', maxBuffer: 1 << 26 }).match(/JSON\.parse\(responseSL\.body\)/g) || []).length;
  fila('JSON.parse(responseSL.body) (llamadas 3 y 4)', parseos(REV_A10.antes), parseos(REV_A10.despues));
  const posts = (rev) => (execFileSync('git', ['show', `${rev}:${FILE.crt}`], { encoding: 'utf8', maxBuffer: 1 << 26 }).match(/https\.post\(/g) || []).length;
  fila('https.post( directos en el archivo', posts(REV_A10.antes), posts(REV_A10.despues));
}

// ---- TRS-A5 ----
// getNumberLiteral con entrada no numerica: antes llamaba alert() (ReferenceError en el servidor, caia al catch);
// despues loguea el motivo. El valor devuelto y las salidas para numeros validos deben ser identicos.
console.log('\n=== TRS-A5 getNumberLiteral (entrada no numerica) ===');
{
  const REV_A5 = { antes: '2330410', despues: 'c46af58' };
  const inj = (log) => [log,
    { Operator: { IS: 'is', ANYOF: 'anyof' }, createFilter: (o) => o, create: () => ({ run: () => ({ getRange: () => [{ getValue: () => true }] }) }) },
    { getCurrentScript() { return { getParameter() { return null; } }; } }, {}, { isEmpty }];
  const A = cargar('trs', REV_A5.antes, ['getNumberLiteral'], inj);
  const D = cargar('trs', REV_A5.despues, ['getNumberLiteral'], inj);
  for (const [x, nombre] of [['abc', "'abc'"], [NaN, 'NaN'], [undefined, 'undefined']]) {
    A.logs.length = 0; D.logs.length = 0;
    const ra = A.t.getNumberLiteral(x), rd = D.t.getNumberLiteral(x);
    fila(`retorno con ${nombre}`, JSON.stringify(ra), JSON.stringify(rd));
    fila(`  log con ${nombre}`, (A.logs[0] || '(sin log)').slice(-48), (D.logs[0] || '(sin log)').slice(0, 48));
  }
  const iguales = [1000500, 15061.72, 10.5, 2500000, 21000, 0, 1234567890].every((n) => A.t.getNumberLiteral(n) === D.t.getNumberLiteral(n));
  fila('salida identica en 7 numeros validos', 'n/a', iguales ? 'SI' : 'NO (revisar)');
}


// ---- CRT-A4 / CRT-A5 / CRT-B1 ----
// Se ejecutan las funciones REALES antes (HEAD) y despues (archivo en disco) con N/search, N/record, N/https simulados.
const REV_ABC = { antes: '9e4b84a~1', despues: '9e4b84a' };
const injCrt = (o) => (log) => [log, o.record || {}, o.search || {}, o.runtime || { getCurrentScript() { return { getParameter() { return null; } }; } },
  {}, {}, o.url || {}, o.https || {}];

console.log('\n=== CRT-A4 flags de configuracion (calcularGenerarResguardo / aplicarRetencionFactura) ===');
{
  const escenarios = [['sin registro de config', null], ['valor "F"', 'F'], ['valor "T"', 'T'], ['valor true', true], ['valor false', false], ['valor vacio ""', '']];
  const mkSearch = (val) => ({ Operator: {}, createFilter: (o) => o,
    create: () => ({ run: () => ({ getRange: () => (val === null ? [] : [{ getValue: () => val }]) }) }) });
  for (const [nombre, val] of escenarios) {
    const r = (rev) => { const t = cargar('crt', rev, ['calcularGenerarResguardoAutomaticamente', 'aplicarRetencionFacturaAutomaticamente'], injCrt({ search: mkSearch(val) })).t;
      return `${t.calcularGenerarResguardoAutomaticamente(1)}/${t.aplicarRetencionFacturaAutomaticamente(1)}`; };
    fila(nombre + ' (generar/aplicar)', r(REV_ABC.antes), r(REV_ABC.despues));
  }
}

console.log('\n=== CRT-A5 generarResguardoAutomatico (JSON enviado al Suitelet) ===');
{
  const vendor = { address1: 'Calle 1', city: 'Montevideo', country: [{ value: 'UY', text: 'Uruguay' }], zipcode: '11000' };
  const escenarios = [
    ['campos vacios en la retencion (fallback)', {}],
    ['campos completos en la retencion', { custbody_l598_resguardo_direccion_prov: 'D', custbody_l598_resguardo_ciudad: 'C', custbody_l598_resguardo_pais: 'P', custbody_l598_resguardo_cod_postal: 'Z' }],
    ['solo ciudad cargada', { custbody_l598_resguardo_ciudad: 'C' }]
  ];
  const correr = (rev, campos) => {
    const lookups = []; let enviado;
    const record = { load: () => ({ id: 9, getValue: (f) => campos[f] || '', getLineCount: () => 0, getSublistValue() {} }) };
    const search = { lookupFields: (o) => { lookups.push(o.type + ':' + o.columns.join(',')); return o.type === 'vendor' ? Object.fromEntries(o.columns.map((c) => [c, vendor[c]])) : { recordtype: 'vendorbill' }; } };
    const https = { post: (o) => { enviado = JSON.parse(o.body.newResguardo); return { code: 200, body: '{}' }; } };
    const runtime = { getCurrentUser() { return 1; }, getCurrentScript() { return { getParameter() { return null; } }; } };
    const t = cargar('crt', rev, ['generarResguardoAutomatico'], injCrt({ record, search, https, runtime, url: { resolveScript: () => 'u' } })).t;
    t.generarResguardoAutomatico('x', 9);
    return { enviado, lookups };
  };
  for (const [nombre, campos] of escenarios) {
    const a = correr(REV_ABC.antes, campos), d = correr(REV_ABC.despues, campos);
    console.log(' ' + nombre);
    for (const k of ['direccion', 'ciudad', 'pais', 'codigoPostal', 'origenRetencion']) fila('   ' + k, JSON.stringify(a.enviado[k]), JSON.stringify(d.enviado[k]));
    fila('   lecturas (lookupFields)', a.lookups.length + ' [vendor x' + a.lookups.filter((x) => x.startsWith('vendor')).length + ']', d.lookups.length + ' [vendor x' + d.lookups.filter((x) => x.startsWith('vendor')).length + ']');
  }
}

console.log('\n=== CRT-B1 getRange de customsearch_l598_transaction_det_ret ===');
{
  const fuente = (rev) => rev === 'WORKTREE' ? require('fs').readFileSync(FILE.crt, 'utf8') : execFileSync('git', ['show', `${rev}:${FILE.crt}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
  // getRange(end) de los 2 usos de la SS (beforeLoad y afterSubmit)
  const ends = (rev) => [...fuente(rev).matchAll(/id: "customsearch_l598_transaction_det_ret"[\s\S]*?end: (\d+)/g)].map((m) => m[1]).join(' y ');
  fila('end del getRange (beforeLoad y afterSubmit)', ends(REV_ABC.antes), ends(REV_ABC.despues));
  // beforeLoad: el boton "Calcular Retenciones" depende de la fila elegida. Con 1 sola fila no cambia; con 2 puede cambiar.
  const columnas = Array.from({ length: 18 }, (_, i) => i);
  const fil = (cod, ret) => ({ columns: columnas, getValue: (c) => ({ 12: cod, 17: ret }[c] || '') });
  const escenarios = [['1 fila con codigo sin retencion', [fil('A', '')]], ['1 fila con retencion', [fil('A', 5)]], ['2 filas: [sin ret, con ret]', [fil('A', ''), fil('A', 5)]], ['2 filas: [con ret, sin ret]', [fil('A', 5), fil('A', '')]]];
  for (const [nombre, filas] of escenarios) {
    const r = (rev) => { let boton = false;
      const search = { Operator: { ANYOF: 'anyof' }, createFilter: (o) => o, load: () => ({ filters: [], run: () => ({ getRange: ({ start, end }) => filas.slice(start, end) }) }) };
      const t = cargar('crt', rev, ['beforeLoad'], injCrt({ search })).t;
      t.beforeLoad({ type: 'view', newRecord: { id: 1, type: 'vendorbill', getValue: () => 1 }, form: { addButton() { boton = true; } } });
      return boton ? 'muestra boton' : 'sin boton'; };
    fila('beforeLoad: ' + nombre, r(REV_ABC.antes), r(REV_ABC.despues));
  }
}

// ---- Reversion de CRT-A3 y CRT-A4 (17/11/2026) ----
// Producto los rechazo. Las dos funciones de configuracion deben comportarse como antes de b42c82e (original):
// mismos flags y mismos filtros enviados a search.create. Se compara el archivo en disco contra b42c82e~1.
console.log('\n=== Reversion CRT-A3 / CRT-A4: archivo actual vs original (b42c82e~1) ===');
{
  const escenarios = [['sin registro de config', null], ['valor "F"', 'F'], ['valor "T"', 'T'], ['valor true', true], ['valor false', false], ['valor vacio ""', '']];
  for (const [subs, nombreSubs] of [[1, 'con subsidiaria'], [undefined, 'sin subsidiaria']]) {
    for (const [nombre, val] of escenarios) {
      const r = (rev) => {
        const filtros = [];
        const search = { Operator: {}, createFilter: (o) => o,
          create: (o) => { filtros.push(JSON.stringify(o.filters)); return { run: () => ({ getRange: () => (val === null ? [] : [{ getValue: () => val }]) }) }; } };
        const t = cargar('crt', rev, ['calcularGenerarResguardoAutomaticamente', 'aplicarRetencionFacturaAutomaticamente'], injCrt({ search })).t;
        return `${t.calcularGenerarResguardoAutomaticamente(subs)}/${t.aplicarRetencionFacturaAutomaticamente(subs)} filtros=${filtros[0]}`;
      };
      const a = r('b42c82e~1'), d = r('WORKTREE');
      fila(`${nombreSubs}, ${nombre}`, a.slice(0, 48), a === d ? 'IGUAL' : 'DISTINTO: ' + d);
    }
  }
}

console.log('\n=== CRT-A9 setearDetalleRetencionJson (guard antes de indexOf) ===');
{
  // antes a510ca7~1, despues a510ca7. Con datos completos el JSON debe ser identico; con una columna nula, antes no se setea.
  const completa = ['101', 'FAC-1', '01/11/2026', 'IRPF', '.07', '1000.00', '-,5', '1000', 'UYU', '1', 'COD'];
  const conNulo = completa.map((v, i) => (i === 2 ? null : v));
  const escenarios = [['datos completos (con ".07" y "-,5")', [completa]], ['columna 2 nula (MAX sin fecha)', [completa, conNulo]], ['columna 10 nula (fuera de 0..9)', [completa.map((v, i) => (i === 10 ? null : v))]]];
  for (const [nombre, filas] of escenarios) {
    const r = (rev) => { let json = '(sin setear)';
      const reg = { getValue: () => '5,6', setValue: (_f, v) => { json = v; }, save: () => 1, getLineCount: () => 0 };
      const record = { load: () => reg };
      const search = { Operator: { ANYOF: 'anyof' }, Summary: { GROUP: 'g', MAX: 'm' }, createFilter: (o) => o, createColumn: (o) => o,
        create: (o) => ({ run: () => ({ getRange: () => filas.map((f) => ({ getValue: (c) => f[o.columns.indexOf(c)] })) }) }) };
      const { t, logs } = cargar('crt', rev, ['setearDetalleRetencionJson'], injCrt({ record, search }));
      t.setearDetalleRetencionJson('edit', 'vendorbill', 9);
      return json + (logs.length ? ' | error: ' + logs[0].slice(-40) : ''); };
    const a = r('a510ca7~1'), d = r('a510ca7');
    console.log(' ' + nombre + (a === d ? '  [IGUAL]' : '  [CAMBIA]'));
    console.log('   antes  :', a); console.log('   despues:', d);
  }
}

console.log('\n=== ARI-B5 getRubrosIVA (.array de searchSavedPro en lugar de getValue) ===');
{
  // antes 93a4e36~1, despues 93a4e36. Usa el searchSavedPro y armarArreglosSS REALES de L598 - Utilities.js.
  const REV_B5 = { antes: '93a4e36~1', despues: '93a4e36' };
  const UTIL = 'LOC UY/src/FileCabinet/SuiteScripts/L598 - Utilities.js';
  const cols = [{ name: 'internalid' }, { name: 'name' }, { name: 'custrecord_rubro_compras' }, { name: 'custrecord_rubro_ventas' }];
  const mkSearch = (filas, filtros) => ({ Operator: { IS: 'is', ANYOF: 'anyof' }, createFilter: (o) => o,
    load: () => ({ filters: filtros, run: () => ({ columns: cols, getRange: ({ start, end }) => filas.slice(start, end).map((f) => ({ getValue: (o) => f[cols.indexOf(o.name)] })) }) }) });
  const utilidades = (search) => { let fac; new Function('define', 'log', require('fs').readFileSync(UTIL, 'utf8'))((_d, fn) => { fac = fn; }, { debug() {}, audit() {}, error() {} }); return fac({}, search); };
  const escenarios = [
    ['3 filas planas (una con rubro vacio)', [['10', 'IVA 22', '5', '6'], ['11', 'IVA 10', '7', ''], ['12', 'Exento', '', '']], '3'],
    ['sin subsidiaria (SS de codigos)', [['10', 'IVA 22', '5', '6']], null],
    ['0 filas', [], '3'],
    ['1500 filas (paginado)', Array.from({ length: 1500 }, (_, i) => [String(i), 'C' + i, '1', '2']), '3'],
    ['columna multi-select (fuera de lo confirmado)', [['10', 'IVA 22', [{ value: '5', text: 'R5' }], '6']], '3']
  ];
  for (const [nombre, filas, subs] of escenarios) {
    const r = (rev) => { const filtros = []; const search = mkSearch(filas, filtros);
      const t = cargar('ari', rev, ['getRubrosIVA'], (log) => [{}, search, utilidades(search), {}]).t;
      const out = t.getRubrosIVA('customsearch_x', subs);
      return JSON.stringify(out) + ' filtros=' + filtros.length; };
    const a = r(REV_B5.antes), d = r(REV_B5.despues);
    console.log(' ' + nombre + (a === d ? '  [IGUAL]' : '  [CAMBIA]'));
    if (a !== d || filas.length < 5) { console.log('   antes  :', a.slice(0, 220)); console.log('   despues:', d.slice(0, 220)); }
  }
}

console.log('\n=== TRS-D1 afterSubmit (dueño único de codigo/tasa de impuesto) ===');
{
  // antes HEAD, despues WORKTREE. Corre el afterSubmit REAL con un registro simulado.
  // Esperado: la unica diferencia son las escrituras de custcol_l598_codigo/tasa_impuesto en 'item'.
  const REV_D1 = { antes: 'efae94c~1', despues: 'efae94c' };
  const COLS_TC = ['custcol_l598_codigo_impuesto', 'custcol_l598_tasa_impuesto'];
  // Saved searches: dependen del tax code para que ind_facturacion / cod_perc_ret_cred lo reflejen.
  const SS = {
    customsearch_l598_cod_impuestos: [['TC1', 'IF-1', 'P-1', 'T', 'F'], ['TC2', 'IF-2', 'P-2', 'F', 'F'], ['TCS', 'IF-S', 'P-S', 'T', 'F']],
    customsearch_l598_articulos: [['A', 'Art A', 'UN'], ['B', 'Art B', 'KG'], ['G', 'Grupo G', 'UN'], ['D', 'Descuento', ''], ['IC', 'Costo', 'UN']],
    customsearch_l598_timebill: [['TB1', 'T1', 'Hora', 'HR']]
  };
  function correr(rev, recType, sublistas, cuerpo) {
    const ops = []; const errores = [];
    const lineas = JSON.parse(JSON.stringify(sublistas));
    // Linea fuera de rango: se simula la excepcion de NetSuite.
    const fuera = (s, l) => { if (!lineas[s] || l < 0 || l >= lineas[s].length) throw new Error(`SSS_INVALID_SUBLIST_OPERATION ${s}[${l}]`); };
    const reg = {
      getValue: (o) => cuerpo[o.fieldId],
      setValue: (o) => { ops.push(['setValue', o.fieldId, o.value]); cuerpo[o.fieldId] = o.value; },
      getLineCount: (o) => (lineas[o.sublistId] || []).length,
      getSublistValue: (...a) => { const [s, f, l] = typeof a[0] === 'object' ? [a[0].sublistId, a[0].fieldId, a[0].line] : a; fuera(s, l); return lineas[s][l][f]; },
      setSublistValue: (...a) => { const [s, f, l, v] = typeof a[0] === 'object' ? [a[0].sublistId, a[0].fieldId, a[0].line, a[0].value] : a; fuera(s, l); ops.push(['setSublistValue', s, f, l, v]); lineas[s][l][f] = v; },
      save: (o) => { ops.push(['save', JSON.stringify(o)]); return 77; }
    };
    const record = { load: () => reg };
    const search = {
      Operator: { IS: 'is', ANYOF: 'anyof' }, createFilter: (o) => o,
      create: (o) => ({ run: () => ({ getRange: () => (o.columns ? [{ getValue: () => true }] : []) }) }),
      load: ({ id }) => {
        const s = { filters: [] };
        s.run = () => ({ getRange: ({ start }) => {
          const vals = [].concat(s.filters[0].values).map(String);
          const col = id === 'customsearch_l598_timebill' ? 1 : 0;
          const filas = start > 0 ? [] : SS[id].filter((f) => vals.includes(String(f[col])));
          return filas.map((f) => ({ columns: f.map((_, i) => 'c' + i), getValue: (c) => f[Number(c.name.slice(1))] }));
        } });
        return s;
      }
    };
    const runtime = { getCurrentScript() { return { getParameter() { return null; } }; } };
    const log = { debug() {}, audit() {}, error(a, b) { errores.push(typeof a === 'object' ? a.title + ': ' + a.details : a + ': ' + b); } };
    const t = cargar('trs', rev, ['afterSubmit'], () => [log, search, runtime, record, { isEmpty }]).t;
    let excepcion = null;
    try {
      t.afterSubmit({ newRecord: { id: '77', type: recType }, type: 'edit', UserEventType: { DELETE: 'delete', CREATE: 'create', EDIT: 'edit', COPY: 'copy' } });
    } catch (e) { excepcion = e.message; }
    return { ops, errores, excepcion };
  }
  const it = (item, ref, extra) => Object.assign({ item, itemtype: 'InvtPart', taxdetailsreference: ref, custcol_l598_codigo_impuesto: '', custcol_l598_tasa_impuesto: '', lineuniquekey: 'k' + item + ref }, extra);
  const td = (ref, code, rate) => ({ taxdetailsreference: ref, taxcode: code, taxrate: rate });
  const TD = [td('r0', 'TC1', 22), td('r1', 'TC2', 10)];
  const cuerpo = () => ({ total: 1500.5, subsidiary: '3', custbody_l598_trans_exportacion: 'F' });
  const escenarios = [
    ['a) items simples con td', 'invoice', { item: [it('A', 'r0'), it('B', 'r1')], taxdetails: TD }],
    ['b) grupo (Group + ingroup + EndGroup)', 'invoice', { item: [it('G', '', { itemtype: 'Group' }), it('A', 'r0', { ingroup: 'T' }), it('B', 'r1', { ingroup: true }), it('', '', { itemtype: 'EndGroup' })], taxdetails: TD }],
    ['c) Discount despues de un item', 'invoice', { item: [it('A', 'r0'), it('D', 'rd', { itemtype: 'Discount' })], taxdetails: TD }],
    ['d) item sin td (no Discount) con valor guardado', 'invoice', { item: [it('A', 'r0'), it('B', 'rX', { custcol_l598_codigo_impuesto: 'TCS', custcol_l598_tasa_impuesto: 5 })], taxdetails: TD }],
    ['e) guardado distinto del td (+ Discount)', 'invoice', { item: [it('A', 'r0', { custcol_l598_codigo_impuesto: 'TCS', custcol_l598_tasa_impuesto: 5 }), it('D', 'rd', { itemtype: 'Discount', custcol_l598_codigo_impuesto: 'TCS' })], taxdetails: TD }],
    ['f) lineas time / itemcost / expense', 'invoice', { item: [it('A', 'r0')], taxdetails: TD,
      time: [{ apply: 'T', item: 'T1', doc: 'TB1', custcol_l598_codigo_impuesto: 'TC2', lineuniquekey: 't0' }, { apply: 'F', item: 'T1', doc: 'TB2', custcol_l598_codigo_impuesto: 'TC1' }],
      itemcost: [{ apply: 'T', item: 'IC', custcol_l598_codigo_impuesto: 'TC1' }], expense: [{ account: '9', custcol_l598_codigo_impuesto: 'TC1' }] }],
    ['g) taxdetails vacio (valores guardados)', 'invoice', { item: [it('A', 'r0', { custcol_l598_codigo_impuesto: 'TCS' }), it('B', 'r1')], taxdetails: [] }],
    ['h) salesorder (early return)', 'salesorder', { item: [it('A', 'r0')], taxdetails: TD }],
    ['i) ingroup en linea 0 (excepcion -> catch)', 'invoice', { item: [it('A', 'r0', { ingroup: 'T' }), it('B', 'r1')], taxdetails: TD }],
    ['j) Discount en linea 0 + creditmemo con apply', 'creditmemo', { item: [it('D', 'rd', { itemtype: 'Discount', custcol_l598_codigo_impuesto: 'TCS' }), it('A', 'r0')], taxdetails: TD,
      apply: [{ apply: 'T', internalid: '501' }, { apply: 'F', internalid: '502' }] }],
    ['k) Discount tras Discount, td duplicado', 'invoice', { item: [it('A', 'r1'), it('D', 'rd', { itemtype: 'Discount' }), it('D', 'rd', { itemtype: 'Discount' })], taxdetails: [td('r1', 'TC2', 10), td('r1', 'TC1', 22)] }]
  ];
  const esTC = (o) => o[0] === 'setSublistValue' && o[1] === 'item' && COLS_TC.includes(o[2]);
  for (const [nombre, recType, sublistas] of escenarios) {
    const a = correr(REV_D1.antes, recType, sublistas, cuerpo()), d = correr(REV_D1.despues, recType, sublistas, cuerpo());
    const J = (r, filtrar) => JSON.stringify({ ops: filtrar ? r.ops.filter((o) => !esTC(o)) : r.ops, errores: r.errores, excepcion: r.excepcion });
    const veredicto = J(a) === J(d) ? '[IGUAL]' : J(a, true) === J(d) ? '[IGUAL salvo escrituras codigo/tasa]' : '[DIFERENCIA]';
    console.log(' ' + nombre + '  ' + veredicto);
    const otras = (r) => r.ops.filter((o) => !esTC(o)).map((o) => o.slice(1).join(' ')).join(' ; ');
    console.log('   otras escrituras:', otras(a));
    if (a.ops.some(esTC)) console.log('   codigo/tasa (antes):', a.ops.filter(esTC).map((o) => `${o[2].slice(12)}[${o[3]}]=${o[4]}`).join(' '));
    if (a.errores.length) console.log('   log.error:', a.errores.length, a.errores.map((e) => e.slice(0, 70)).join(' | '));
    if (a.excepcion) console.log('   excepcion:', a.excepcion);
    if (veredicto === '[DIFERENCIA]') { console.log('   antes  :', J(a, true)); console.log('   despues:', J(d)); process.exitCode = 1; }
  }
}

console.log('\n=== TRS-A1 diagnostico (solo lectura) ===');
{
  // antes HEAD, despues WORKTREE. Corre beforeSubmit y afterSubmit REALES con el parametro
  // custscript_l598_trs_diag_a1_ref apagado y prendido. Mismos mocks que TRS-D1.
  // Esperado: apagado -> todo identico (escrituras, saves, logs, busquedas); prendido ->
  // escrituras, saves y orden identicos; solo se agregan entradas de log (y busquedas en beforeSubmit).
  const REV_A1 = { antes: '6e29d29~1', despues: '6e29d29' };
  const PARAM = 'custscript_l598_trs_diag_a1_ref';
  const SS = {
    customsearch_l598_cod_impuestos: [['TC1', 'IF-1', 'P-1', 'T', 'F'], ['TC2', 'IF-2', 'P-2', 'F', 'F'], ['TCS', 'IF-S', 'P-S', 'T', 'F']],
    customsearch_l598_articulos: [['A', 'Art A', 'UN'], ['B', 'Art B', 'KG'], ['G', 'Grupo G', 'UN'], ['D', 'Descuento', ''], ['IC', 'Costo', 'UN']],
    customsearch_l598_timebill: [['TB1', 'T1', 'Hora', 'HR']]
  };
  function correr(rev, entry, recType, sublistas, cuerpo, diag, eventType, id) {
    const ops = []; const logs = []; const busquedas = [];
    const lineas = JSON.parse(JSON.stringify(sublistas));
    const fuera = (s, l) => { if (!lineas[s] || l < 0 || l >= lineas[s].length) throw new Error(`SSS_INVALID_SUBLIST_OPERATION ${s}[${l}]`); };
    const reg = {
      id, type: recType,
      getValue: (o) => cuerpo[typeof o === 'object' ? o.fieldId : o],
      setValue: (o) => { ops.push(['setValue', o.fieldId, o.value]); cuerpo[o.fieldId] = o.value; },
      getLineCount: (o) => (lineas[o.sublistId] || []).length,
      getSublistValue: (...a) => { const [s, f, l] = typeof a[0] === 'object' ? [a[0].sublistId, a[0].fieldId, a[0].line] : a; fuera(s, l); return lineas[s][l][f]; },
      setSublistValue: (...a) => { const [s, f, l, v] = typeof a[0] === 'object' ? [a[0].sublistId, a[0].fieldId, a[0].line, a[0].value] : a; fuera(s, l); ops.push(['setSublistValue', s, f, l, v]); lineas[s][l][f] = v; },
      save: (o) => { ops.push(['save', JSON.stringify(o)]); return 77; }
    };
    const record = { load: () => { ops.push(['load']); return reg; } };
    const search = {
      Operator: { IS: 'is', ANYOF: 'anyof' }, createFilter: (o) => o, createColumn: (o) => o,
      lookupFields: () => ({}),
      create: (o) => { busquedas.push('create:' + o.type); return { run: () => ({ getRange: () => (o.columns ? [{ getValue: () => true }] : []) }) }; },
      load: ({ id: idSS }) => {
        busquedas.push('load:' + idSS);
        const s = { filters: [] };
        s.run = () => ({ getRange: ({ start }) => {
          const vals = [].concat(s.filters[0].values).map(String);
          const col = idSS === 'customsearch_l598_timebill' ? 1 : 0;
          const filas = start > 0 ? [] : SS[idSS].filter((f) => vals.includes(String(f[col])));
          return filas.map((f) => ({ columns: f.map((_, i) => 'c' + i), getValue: (c) => f[Number(c.name.slice(1))] }));
        } });
        return s;
      }
    };
    const runtime = { executionContext: 'USERINTERFACE', getCurrentScript() { return { getParameter: (o) => (o && o.name === PARAM && diag ? true : null) }; } };
    const fmt = (a, b) => (typeof a === 'object' ? a.title + ': ' + a.details : a + ': ' + b);
    const log = { debug(a, b) { logs.push('D ' + fmt(a, b)); }, audit(a, b) { logs.push('A ' + fmt(a, b)); }, error(a, b) { logs.push('E ' + fmt(a, b)); } };
    const t = cargar('trs', rev, ['beforeSubmit', 'afterSubmit'], () => [log, search, runtime, record, { isEmpty }]).t;
    let excepcion = null;
    const ctx = { newRecord: entry === 'beforeSubmit' ? reg : { id: '77', type: recType }, type: eventType, UserEventType: { DELETE: 'delete', CREATE: 'create', EDIT: 'edit', COPY: 'copy' } };
    try { t[entry](ctx); } catch (e) { excepcion = e.message; }
    // El timestamp del diagnostico cambia entre corridas: se neutraliza para comparar.
    return { ops, logs: logs.map((l) => l.replace(/"ts":"[^"]*"/, '"ts":"*"')), busquedas, excepcion };
  }
  const it = (item, ref, extra) => Object.assign({ item, itemtype: 'InvtPart', taxdetailsreference: ref, custcol_l598_codigo_impuesto: '', custcol_l598_tasa_impuesto: '', lineuniquekey: 'k' + item + ref }, extra);
  const td = (ref, code, rate) => ({ taxdetailsreference: ref, taxcode: code, taxrate: rate });
  const TD = [td('r0', 'TC1', 22), td('r1', 'TC2', 10)];
  const cuerpo = () => ({ total: 1500.5, subsidiary: '3', custbody_l598_trans_exportacion: 'F', tranid: 'INV-9' });
  const escenarios = [
    ['a) items simples (edit)', 'invoice', 'edit', { item: [it('A', 'r0'), it('B', 'r1')], taxdetails: TD }],
    ['b) grupo 3K con tax codes mixtos (create)', 'invoice', 'create', { item: [it('G', '', { itemtype: 'Group', custcol_l598_codigo_impuesto: 'TC1' }), it('A', 'r0', { ingroup: 'T', custcol_l598_codigo_impuesto: 'TC1' }), it('B', 'r1', { ingroup: true, custcol_l598_codigo_impuesto: 'TC1' }), it('', '', { itemtype: 'EndGroup' })], taxdetails: TD }],
    ['c) lineas time / itemcost', 'invoice', 'edit', { item: [it('A', 'r0')], taxdetails: TD,
      time: [{ apply: 'T', item: 'T1', doc: 'TB1', custcol_l598_codigo_impuesto: 'TC2', lineuniquekey: 't0' }], itemcost: [{ apply: 'T', item: 'IC', custcol_l598_codigo_impuesto: 'TC1' }] }],
    ['d) creditmemo con apply', 'creditmemo', 'edit', { item: [it('A', 'r0')], taxdetails: TD, apply: [{ apply: 'T', internalid: '501' }, { apply: 'F', internalid: '502' }] }],
    ['e) taxdetails vacio', 'invoice', 'create', { item: [it('A', 'r0', { custcol_l598_codigo_impuesto: 'TCS' })], taxdetails: [] }],
    ['f) vendorbill', 'vendorbill', 'edit', { item: [it('A', 'r0')], taxdetails: TD }],
    ['g) salesorder (early return)', 'salesorder', 'edit', { item: [it('A', 'r0')], taxdetails: TD }]
  ];
  // h es subsecuencia de d (orden preservado).
  const subsecuencia = (h, d) => { let i = 0; for (const x of d) if (i < h.length && x === h[i]) i++; return i === h.length; };
  let muestra = null;
  for (const [nombre, recType, eventType, sublistas] of escenarios) {
    for (const entry of ['beforeSubmit', 'afterSubmit']) {
      const idBS = entry === 'beforeSubmit' && eventType === 'create' ? null : '77';
      const r = (rev, diag) => correr(rev, entry, recType, sublistas, cuerpo(), diag, eventType, idBS);
      const aOff = r(REV_A1.antes, false), dOff = r(REV_A1.despues, false);
      const aOn = r(REV_A1.antes, true), dOn = r(REV_A1.despues, true);
      const J = (x) => JSON.stringify([x.ops, x.excepcion]);
      const off = J(aOff) === J(dOff) && JSON.stringify(aOff.logs) === JSON.stringify(dOff.logs) && JSON.stringify(aOff.busquedas) === JSON.stringify(dOff.busquedas);
      const on = J(aOn) === J(dOn) && subsecuencia(aOn.logs, dOn.logs);
      const diagLogs = dOn.logs.filter((l) => l.startsWith('A DIAG-TRS-A1'));
      const extra = dOn.logs.length - aOn.logs.length;
      const veredicto = off && on ? '[OK]' : '[DIFERENCIA]';
      console.log(` ${nombre} / ${entry}  OFF ${off ? 'identico' : 'DIFIERE'} | ON escrituras ${on ? 'identicas' : 'DIFIEREN'}, +${extra} logs (${diagLogs.length} DIAG), busquedas ${aOn.busquedas.length} -> ${dOn.busquedas.length}  ${veredicto}`);
      if (veredicto !== '[OK]') {
        console.log('   antes  :', J(aOn), aOn.logs.length); console.log('   despues:', J(dOn), dOn.logs.length);
        process.exitCode = 1;
      }
      // El diagnostico no corre con el parametro apagado ni para los tipos con early return.
      if (dOff.logs.some((l) => l.includes('DIAG-TRS-A1')) || (recType === 'salesorder' && diagLogs.length)) { console.log('   DIAG inesperado'); process.exitCode = 1; }
      if (recType !== 'salesorder' && diagLogs.length === 0) { console.log('   falta el log DIAG con el parametro prendido'); process.exitCode = 1; }
      if (nombre.startsWith('b)')) (muestra = muestra || []).push(...diagLogs);
    }
  }
  console.log(' Muestra (escenario b, WORKTREE, parametro prendido):');
  for (const l of muestra || []) console.log('   ' + l.slice(2));
}

console.log('\n=== ARI-A6 aplicarRubroPublicidad (parametro de publicidad vacio) ===');
{
  // antes d5cadf5~1, despues d5cadf5.
  const REV_A6 = { antes: 'd5cadf5~1', despues: 'd5cadf5' };
  const escenarios = [
    ['vendorbill con parametro "505"', 'vendorbill', '505'],
    ['vendorbill con parametro vacio', 'vendorbill', ''],
    ['vendorcredit con parametro null', 'vendorcredit', null],
    ['invoice con parametro vacio (no entra)', 'invoice', '']
  ];
  for (const [nombre, recType, param] of escenarios) {
    const r = (rev) => {
      const escr = []; let busquedas = 0;
      const search = { Summary: { GROUP: 'group' }, createColumn: (o) => o,
        create: (o) => { busquedas++; const filas = o.type === 'account' ? [{ getValue: () => 'A1' }]
          : [{ getValue: (c) => (c.name === 'item' ? 'I1' : true) }];
          return { run: () => ({ getRange: ({ start }) => (start === 0 ? filas : []) }) }; } };
      const rec = { getLineCount: ({ sublistId }) => 1, getSublistValue: ({ sublistId }) => (sublistId === 'item' ? 'I1' : 'A1'),
        setSublistValue: (o) => escr.push(o.sublistId + ':' + JSON.stringify(o.value)) };
      const utilities = { isEmpty: (v) => v === '' || v === null || v === undefined };
      const { t, logs } = cargar('ari', rev, ['aplicarRubroPublicidad'], (log) => [{}, search, utilities, {}]);
      t.aplicarRubroPublicidad(rec, recType, 9, param);
      return 'escrituras=[' + escr.join(', ') + '] busquedas=' + busquedas + ' errores=' + logs.length; };
    fila(nombre, r(REV_A6.antes), r(REV_A6.despues));
  }
}

console.log('\n=== CDF-B2 diagnostico de solo lectura (diagnosticoB2) ===');
{
  // Archivo en disco (la funcion no existe antes). Cargador propio que captura log.audit.
  const REV_B2 = 'WORKTREE';
  const cargarConAudit = (inyectar) => {
    let src = REV_B2 === 'WORKTREE' ? require('fs').readFileSync(FILE.cdf, 'utf8')
      : execFileSync('git', ['show', `${REV_B2}:${FILE.cdf}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const idx = [...src.matchAll(/\n\s*return \{\s*\n/g)].pop().index;
    src = src.slice(0, idx) + '\nglobalThis.__t={diagnosticoB2};\n' + src.slice(idx);
    const logs = [];
    const log = { debug() {}, audit(t, m) { logs.push(['audit', t, m]); }, error(t, m) { logs.push(['error', t, m]); } };
    let factory; new Function('define', 'log', src)((_d, fn) => { factory = fn; }, log);
    factory(...inyectar());
    return { t: globalThis.__t, logs };
  };
  const valores = { custbody_l598_cae: ['', ''], custbody_l598_trans_interna: [false, 'F'], custbody_l598_documento_xml_fe: ['77', 'doc.xml'],
    custbody_l598_sucursal: ['3', 'Casa central'], custbody_l598_tipo_comprobante: ['101', 'e-Ticket'], custbody_l598_serie_comprobante: ['5', 'A'], shipstatus: ['C', 'Enviado'] };
  const mkRec = (sobre = {}) => { const v = Object.assign({}, valores, sobre); let escrituras = 0;
    return { escrituras: () => escrituras, setValue() { escrituras++; }, getValue: ({ fieldId }) => v[fieldId][0], getText: ({ fieldId }) => v[fieldId][1] }; };
  const lookupOk = (o) => Object.fromEntries(o.columns.map((c) => [c, c === 'custbody_l598_cae' || c === 'custbody_l598_trans_interna' ? valores[c][0] : [{ value: valores[c][0], text: valores[c][1] }]]));
  const escenarios = [
    ['apagado (invoice)', false, 'invoice', mkRec(), lookupOk],
    ['prendido, invoice, todo igual', true, 'invoice', mkRec(), lookupOk],
    ['prendido, remito (con shipstatus)', true, 'itemfulfillment', mkRec(), lookupOk],
    ['prendido, newRecord con sucursal distinta', true, 'invoice', mkRec({ custbody_l598_sucursal: ['', ''] }), lookupOk],
    ['prendido, lookupFields lanza', true, 'invoice', mkRec(), () => { throw new Error('INVALID_SEARCH'); }],
    ['prendido, newRecord.getText lanza', true, 'invoice', Object.assign(mkRec(), { getText() { throw new Error('no disponible'); } }), lookupOk]
  ];
  for (const [nombre, activo, recType, nuevo, lookup] of escenarios) {
    let lookups = 0; const cargado = mkRec();
    const search = { lookupFields: (o) => { lookups++; return lookup(o); } };
    const runtime = { getCurrentScript: () => ({ getParameter: () => activo }) };
    const { t, logs } = cargarConAudit(() => [{}, search, {}, runtime, {}, {}, {}, {}, {}, {}, {}]);
    let lanzo = false;
    try { t.diagnosticoB2({ newRecord: nuevo }, cargado, recType, 9); } catch (e) { lanzo = true; }
    const audit = logs.find((l) => l[0] === 'audit');
    const resumen = audit ? JSON.parse(audit[2]) : null;
    fila(nombre, `lanza=${lanzo} escrituras=${cargado.escrituras() + nuevo.escrituras()} lookups=${lookups}`,
      resumen ? `todosIguales=${resumen.todosIguales} campos=${resumen.campos.length} lookupError=${resumen.lookupError}` : `sin log (${logs.length} logs)`);
  }
  // Un ejemplo completo del log, para ver el formato
  const search = { lookupFields: (o) => lookupOk(o) };
  const { t, logs } = cargarConAudit(() => [{}, search, {}, { getCurrentScript: () => ({ getParameter: () => true }) }, {}, {}, {}, {}, {}, {}, {}]);
  t.diagnosticoB2({ newRecord: mkRec() }, mkRec(), 'itemfulfillment', 9);
  console.log('   ejemplo:', logs[0][2].slice(0, 420) + '...');
}

// ---- SUI-A1 + SUI-A4 + SUI-A3 (UserEvent) ----
// Antes: afterSubmit + record.submitFields (con ignoreMandatoryFields). Despues: beforeSubmit + newRecord.setValue.
// Se ejecuta la funcion REAL de cada revision con N/currency, searchSavedPro y el registro simulados y se compara
// el valor que queda escrito en custbody_l598_valor_unidad_indexada.
console.log('\n=== SUI-A1 / A4 / A3: valor escrito en custbody_l598_valor_unidad_indexada ===');
{
  const REV_SUI = { antes: '60d1168~1', despues: '4973139' };
  const escenarios = [
    // [nombre, tipoContexto, config FE TAFACE?, rate de la SS de config UI, rate de exchangeRate, valor actual del campo]
    ['create, exchangeRate 1234.5678', 'create', false, null, 1234.5678, ''],
    ['edit, exchangeRate 1234.5678', 'edit', false, null, 1234.5678, '999'],
    ['create, TAFACE, rate SS "1500.25"', 'create', true, '1500.25', null, ''],
    ['xedit (se ignora)', 'xedit', false, null, 1234.5678, ''],
    ['delete (se ignora)', 'delete', false, null, 1234.5678, ''],
    ['rate 0, campo vacio', 'create', false, null, 0, ''],
    ['rate "abc", campo vacio', 'create', true, 'abc', null, ''],
    ['rate "" (SS sin dato), campo vacio', 'create', true, '', null, ''],
    ['exchangeRate lanza, campo vacio', 'create', false, null, 'LANZA', ''],
    ['rate 0, campo ya con valor 777', 'edit', false, null, 0, '777'],
    ['exchangeRate lanza, campo con 777', 'edit', false, null, 'LANZA', '777']
  ];
  const correr = (rev, [, tipo, taface, rateSS, rateEx, actual]) => {
    const escrito = []; const logs = [];
    const utilities = { isEmpty, l598esOneworld: () => false,
      searchSavedPro: (id) => ({ error: false, objRsponseFunction: { search: { columns: [0, 1, 'c'] },
        result: [{ getValue: () => (id === 'customsearch_l598_config_fe_seteo_ui' ? (taface ? 'TAFACE' : 'OTRO') : rateSS) }] } }) };
    const runtime = { getCurrentScript: () => ({ getParameter: () => 'TAFACE' }) };
    const currency = { exchangeRate: () => { if (rateEx === 'LANZA') throw new Error('boom'); return rateEx; } };
    const record = { submitFields: (o) => escrito.push(o.values.custbody_l598_valor_unidad_indexada + ' [ignoreMandatoryFields=' + o.options.ignoreMandatoryFields + ']') };
    const error = { create: (o) => Object.assign(new Error(o.message), { name: o.name }) };
    const newRecord = { id: 5, type: 'invoice', getValue: ({ fieldId }) => (fieldId === 'custbody_l598_valor_unidad_indexada' ? actual : ''),
      setValue: (o) => escrito.push(o.value + ' [setValue]') };
    const log = { debug() {}, audit() {}, error(_t, m) { logs.push(String(m)); } };
    let src = execFileSync('git', ['show', `${rev}:${FILE.sui}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const idx = [...src.matchAll(/\n\s*return \{\s*\n/g)].pop().index;
    src = src.slice(0, idx) + '\nglobalThis.__t={afterSubmit:typeof afterSubmit!=="undefined"?afterSubmit:null,beforeSubmit:typeof beforeSubmit!=="undefined"?beforeSubmit:null};\n' + src.slice(idx);
    let factory; new Function('define', 'log', src)((_d, fn) => { factory = fn; }, log);
    if (rev === REV_SUI.despues) factory(utilities, runtime, currency, error); else factory(record, utilities, runtime, currency);
    const ue = globalThis.__t.beforeSubmit || globalThis.__t.afterSubmit;
    let lanza = '';
    try { ue({ type: tipo, newRecord }); } catch (e) { lanza = ' LANZA: ' + e.name; }
    return (escrito.length ? escrito.join(', ') : '(no escribe)') + lanza;
  };
  for (const e of escenarios) fila(e[0], correr(REV_SUI.antes, e).slice(0, 48), correr(REV_SUI.despues, e));
}

// ---- CRT-A7 paginacion ----
// Antes: getRange({start:0, end:1000}) una sola vez (se perdian las filas desde la 1001). Despues: obtenerTodosLosResultados.
// Se ejecuta la funcion REAL con un ResultSet simulado de N filas.
console.log('\n=== CRT-A7 obtenerTodosLosResultados (filas leidas de un ResultSet de N filas) ===');
{
  const t = cargar('crt', '60d1168', ['obtenerTodosLosResultados'], injCrt({})).t;
  const resultSet = (n) => ({ getRange: ({ start, end }) => Array.from({ length: Math.max(0, Math.min(end, n) - start) }, (_, i) => start + i) });
  for (const n of [0, 1, 999, 1000, 1001, 2500]) {
    const antes = resultSet(n).getRange({ start: 0, end: 1000 }).length;
    const r = t.obtenerTodosLosResultados(resultSet(n));
    const enOrden = r.every((v, i) => v === i);
    fila(`ResultSet de ${n} filas`, `antes lee ${antes}`, `despues lee ${r.length} (orden ${enOrden ? 'OK' : 'ROTO'}${r.length === n ? ', completo' : ', INCOMPLETO'})`);
  }
  let lanza = '(no lanza)';
  try { t.obtenerTodosLosResultados({ getRange() { throw new Error('SSS_SEARCH_ERROR'); } }); } catch (e) { lanza = 'lanza ' + e.message; }
  fila('la busqueda lanza una excepcion', 'propaga', lanza);
  const fuente = execFileSync('git', ['show', '60d1168:' + FILE.crt], { encoding: 'utf8', maxBuffer: 1 << 26 });
  fila('usos de obtenerTodosLosResultados (sitios)', 'n/a', (fuente.match(/obtenerTodosLosResultados\(/g) || []).length - 1);
}

// ---- CRT-A10 U3 (D1-D4) ----
// Se ejecuta procesarPostRetencion REAL (Crear Resguardo -> Crear Pago Factura -> estado) con N/https, N/record y N/search
// simulados. Cada fila: que Suitelets se llaman y que queda escrito en custbody_l598_estado_retencion.
console.log('\n=== CRT-A10 U3: politica ante fallas (D1 a D4) ===');
{
  const REV_U3 = '7dee14e';
  const fuente = execFileSync('git', ['show', REV_U3 + ':' + FILE.crt], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const ok = (cuerpo) => ({ code: 200, body: JSON.stringify(cuerpo) });
  const escenarios = [
    // [nombre, config resguardo, resguardo, pago, estado previo, fallas previas de Detalle, submitFields estado lanza]
    ['todo OK, sin estado previo', true, () => ok(123), () => ok(456), '', [], false],
    ['todo OK, con estado previo (se limpia)', true, () => ok(123), () => ok(456), 'falla vieja', [], false],
    ['Resguardo responde {error}', true, () => ok({ error: 'sin detalles' }), () => ok(456), '', [], false],
    ['Resguardo responde vacio (sin id)', true, () => ok(null), () => ok(456), '', [], false],
    ['Resguardo responde 500', true, () => ({ code: 500, body: 'SSS_USAGE_LIMIT_EXCEEDED' }), () => ok(456), '', [], false],
    ['Resguardo body no es JSON', true, () => ({ code: 200, body: '<html>login</html>' }), () => ok(456), '', [], false],
    ['Resguardo: https.post lanza', true, () => { throw new Error('SSS_REQUEST_TIME_EXCEEDED'); }, () => ok(456), '', [], false],
    ['sin config de resguardo automatico', false, () => ok(123), () => ok(456), '', [], false],
    ['Pago responde {error}', true, () => ok(123), () => ok({ error: 'sin cuenta' }), '', [], false],
    ['Pago: https.post lanza', true, () => ok(123), () => { throw new Error('timeout'); }, '', [], false],
    ['Detalle fallo antes (D1): sigue', true, () => ok(123), () => ok(456), '', ['Crear Retencion Detalle: codigo HTTP 500'], false],
    ['escribir el estado lanza (campo inexistente)', true, () => ok({ error: 'x' }), () => ok(456), '', [], true]
  ];
  for (const [nombre, cfgResguardo, rResguardo, rPago, estadoPrevio, fallasPrevias, estadoLanza] of escenarios) {
    const llamados = []; const escrituras = []; const logs = [];
    const respuestas = { customscript_l598_crear_resguardo_sl_v2: rResguardo, customscript_l598_crear_pago_factura_slv: rPago };
    const record = {
      load: () => ({ id: 9, getValue: () => '', getLineCount: () => 0, getSublistValue() {} }),
      submitFields: (o) => { if (o.values.custbody_l598_estado_retencion !== undefined) { if (estadoLanza) throw new Error('INVALID_FLD'); escrituras.push(JSON.stringify(o.values.custbody_l598_estado_retencion)); } }
    };
    const search = { Operator: {}, createFilter: (o) => o,
      lookupFields: (o) => (o.type === 'vendor' ? {} : { recordtype: 'vendorbill' }),
      // la config del resguardo automatico varia por escenario; la del pago automatico siempre esta activa
      create: (o) => ({ run: () => ({ getRange: () => [{ getValue: () => (o.columns[0] === 'custrecord_l598_conf_proc_ret_cal_res_au' ? cfgResguardo : true) }] }) }) };
    const runtime = { getCurrentUser() { return 1; }, getCurrentScript() { return { getParameter() { return null; } }; } };
    const url = { resolveScript: (o) => o.scriptId };
    const https = { post: (o) => { llamados.push(o.url.replace('customscript_l598_', '').replace('_sl_v2', '').replace('_slv', '')); return respuestas[o.url](); } };
    const logsFn = { debug() {}, audit() {}, error(t, m) { logs.push(t + ' :: ' + m); } };
    let src = fuente;
    const idx = [...src.matchAll(/\n\s*return \{\s*\n/g)].pop().index;
    src = src.slice(0, idx) + '\nglobalThis.__t={procesarPostRetencion};\n' + src.slice(idx);
    let factory; new Function('define', 'log', src)((_d, fn) => { factory = fn; }, logsFn);
    factory(logsFn, record, search, runtime, {}, {}, url, https);
    const fallas = [...fallasPrevias];
    let lanza = '';
    try {
      globalThis.__t.procesarPostRetencion({ idCTRetencion: 'x', idRetencionNueva: 9, subsidiaria: 1, recType: 'vendorbill', entity: 1, moneda: 1, memo: 'm', recId: 5,
        tipoTransaccionOriginal: 'vendorbill', idTransaccionOriginal: 5, objRecord: { getValue: () => estadoPrevio }, fallas });
    } catch (e) { lanza = ' LANZA ' + e.message; }
    fila(nombre, 'llama: ' + (llamados.join(' + ') || '(ninguno)'), 'estado=' + (escrituras.join(',') || '(no escribe)').slice(0, 60) + lanza);
  }
  // D4: el link se graba antes de llamar a los Suitelets 2 a 4
  const iLink = fuente.indexOf('"custbody_l598_link_retencion": idRetencionNueva');
  const iDet = fuente.indexOf('nombre: "Crear Retencion Detalle"');
  fila('D4: link antes de Crear Retencion Detalle', 'n/a', iLink > 0 && iLink < iDet ? 'SI' : 'NO (revisar)');
  fila('D4: link grabado una sola vez', 'n/a', (fuente.match(/"custbody_l598_link_retencion": idRetencionNueva/g) || []).length);
}
