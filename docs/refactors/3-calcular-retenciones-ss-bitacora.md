# Bitácora de aplicación — Calcular Retenciones (SS)V2

Registro de lo **ya aplicado** sobre `L598 - Calcular Retenciones (SS)V2_REF.js`: qué se cambió, qué verificación se corrió y qué quedó afuera con motivo. Se separó del [informe de análisis](3-calcular-retenciones-ss.md) para que ese documento se lea rápido.

← [Informe de análisis](3-calcular-retenciones-ss.md) · [Registro de aprobaciones](../registro-aprobaciones.md)

---

## 3.bis Unidades aplicadas (2026-09-15)

**Archivo:** `LOC UY/L598 - Calcular Retenciones (SS)V2_REF.js` · 2427 → 2510 líneas de código (crecen por firmas y JSDoc de las funciones extraídas; el código ejecutable no) · `node --check` ✔ · el original no se tocó.

Entraron **15** de los 18 IDs del plan: B2, B3, C1-C5, D2-D9. Afuera: **B1** y **D1** (🔴), **B4** y **B5** (ver §Exclusiones).

### Verificación — lo que se midió, no lo que se revisó

| Chequeo | Resultado |
|---|---|
| Sintaxis | `node --check` OK |
| Alcance (variables libres) | Solo `alert` y `g`. `alert` es **CRT-A6** (Grupo A: hoy lanza `ReferenceError` que el catch convierte en `"NO DISPONIBLE"`; corregirlo cambia el texto fiscal). `g` es el flag de dos regex `/…/g`, falso positivo del heurístico. El original tenía **28** variables libres; las otras 26 las cerró D5 |
| Invariantes (código sin comentarios, original = REF) | `log.error` 22=22 · `log.audit` 6=6 · `.save(` 3=3 · `submitFields` 4=4 · `.setValue(` 34=34 · `setCurrentSublistValue` 128=128 · `removeLine` 1=1 · `https.post` 4=4 · `record.create` 1=1 · `record.load` 3=3 · `lookupFields` 7=7 · `getRange` 14=14 · `JSON.parse` 4=4 · `search.create` 43=43 · `throw` 2=2 · `catch` 14=14 · `letras(` 7=7 |
| Diferencias esperadas | `eval(` 3→0 (C3) · `isEmptyOK` 3→0 (D2) · `var` 47→0 (C1) · `log.debug` 37→28: los 9 son exactamente los de D4 · `JSON.stringify` 14→10: los 4 estaban dentro de esos logs · `return` 36→34: el de `isEmptyOK` y el del callback del `filter` (B3). **Ningún `return` de entry point se perdió** |
| Bloques fiscales IRPF/IRNR/IRAE/IVA (orig. 1138-1546) | `diff -w` contra el REF: **solo** las 16 conversiones de `toFixedOK` y 4× `var arrayRetencion`→`const`. Ningún otro renglón |
| Fuga de datos en las extracciones (D7) | Para cada bloque extraído: ninguna variable escrita adentro se lee después en el caller. Verificado sobre los rangos originales |
| `removeLine(sublistaRefCFE, 1)` | Textualmente idéntico (CRT-A11 reservado) |

### Unidad 1 — C + D mecánicos (C1, C2, C4, D2, D3, D4, D6, D8)

| ID | Qué se hizo | Argumento de equivalencia |
|---|---|---|
| C1 | `var` → `const`/`let` (47 → 0) | Redeclaraciones (`var arrayRetencion` ×4 por rama) → una declaración por bloque |
| C2 | `getParameter({name})`; `getSublistValue({sublistId, fieldId, line})` en 1627 y 1873 | Forma documentada de 2.x, mismo valor. **`removeLine(sublista, 1)` no se tocó**: su semántica es CRT-A11 |
| C4 | Bloques comentados con `nlapi*`/`getLineItemCount` eliminados (incluidos 970 y 2043, no listados) | Solo comentarios: 0 llamadas 1.0 vivas antes y después |
| D2 | `isEmptyOK` eliminada; sus 3 usos → `isEmpty` | Los mismos 5 chequeos en otro orden |
| D3 | `999123456789;` eliminado. `var newRetencion = JSON.parse(…)` ×2 y `var newVendorPayment = JSON.parse(…)`: se quita la variable, **se conserva la llamada** | `JSON.parse` lanza si el body del Suitelet no es JSON válido y esa excepción hoy cae en un catch. Quitar la llamada habría cambiado el camino de error |
| D4 | 9 `log.debug` eliminados (`braian9`, `braian buscando…` ×3 con `JSON.stringify(objRecord)`, `LINE 765`, `LINE 934`, 3 dumps). Los 22 `log.error` quedan | Ninguno alimenta datos |
| D6 | El segundo `objRecord` de `afterSubmit` (la URU-Retención cargada, orig. 1587-1627) → `registroRetencion`, dentro de `generarResguardoAutomatico` | Renombre completo: el chequeo de alcance habría marcado cualquier referencia sobrante |
| D8 | `obtenerTipoTransaccionLocal(tipoTransStr, esND)`: se quita el tercer argumento (`subsidiaria`) que la función ignoraba; JSDoc dice que **no filtra por subsidiaria** | Agregar el filtro sería cambio de comportamiento (Grupo A) |

### Unidad 2 — B2, B3, C3, C5, D5, D9

| ID | Qué se hizo | Argumento de equivalencia |
|---|---|---|
| B2 | (a) `esOneworld()`: `getRange end:1000` → `end:1`. (b) Memo por ejecución `esOneworldMemo`, reseteado a `undefined` al inicio de los 3 entry points. (c) La llamada incondicional de `beforeSubmit` (orig. 2258) se movió adentro de `setearMontoEscrito`, la única rama que usaba `subsidiaria` una vez aplicado D8 | (a) chequeo de existencia. (b) el scope de módulo no se comparte entre entry points (medido en STC); el reset explícito lo hace independiente de eso. (c) `esOneworld` es una búsqueda sin efectos; correrla solo para Resguardos create/edit ahorra **1 búsqueda en cada guardado de cualquier otro tipo** |
| B3 | Dedup `filter((e,i,self) => i == self.indexOf(e))` → `Array.from(new Set(arr))` | Ambos conservan la primera aparición en orden de inserción. El `submitFields` dentro del loop se mantiene: es una escritura necesaria |
| C3 | `eval(c)`/`eval(d)`/`eval(u)` en `letras()` → `Number(…)` | Los 6 call sites pasan resultados de `parseInt`: números. `Number(x) ≡ eval(x)` para números y strings numéricos, y el `switch` usa `case 0:` estricto, así que el tipo tiene que ser número. **No** se usó asignación directa: `Number("0")` → `0` como `eval("0")`; `c` a secas no |
| C5 | `Number.prototype.toFixedOK` → `toFixedOK(valor, decimales)`, fórmula byte-idéntica; 21 usos convertidos | ⚠️ **Precedencia:** en `parseFloat(retImporte, 10) * parseFloat(-1, 10).toFixedOK(2)` (8 casos en los bloques fiscales) el método aplicaba **solo** a `parseFloat(-1, 10)` y el resultado es un número (string coercionado en la multiplicación). Quedó `parseFloat(retImporte, 10) * toFixedOK(parseFloat(-1, 10), 2)`. No se "arregló" |
| D5 | 21 variables implícitas de `getNumberLiteral` declaradas con `let`; `eslint-disable/enable` fuera | La función es recursiva. La rama `n ≥ 1e9` es la única que recursa, y después de las llamadas recursivas solo usa `tmp, s, tmp1, tmp2, tmpn1, tmpn2, pred`; las recursiones (n < 1000 y n < 1e9) no entran a esa rama. Sin dependencia entre niveles. **`if (mdata != "\t")` intacto** (CRT-A8) |
| D9 | `beforeLoad`: el loop que sobrescribía 5 variables → lectura directa de `results[results.length - 1]` | El cuerpo del loop no tenía otro efecto. Comentario en el código: "semántica original: última fila; afterSubmit usa la primera" |

### Unidad 3 — D7: 9 extracciones, extracción pura

Sin reordenar efectos, sin partir `try/catch`, sin closures: todo se pasa por parámetro y ninguna devuelve valor.

| Entry point | Función extraída | Origen |
|---|---|---|
| `afterSubmit` | `generarResguardoAutomatico(idCTRetencion, idRetencionNueva)` | 1586-1646 |
| | `aplicarPagoFacturaAutomatico(datos)` | 1648-1676 (try/catch completo) |
| | `setearDetalleRetencionJson(contextType, recType, recId)` | 1853-1995 |
| `beforeSubmit` | `validarEdicionUruRetencion(…)` — ERR001, el `throw` propaga igual | 2019-2026 |
| | `validarEdicionUruResguardo(…)` — ERR002 | 2031-2066 |
| | `eliminarDetallesDeUruRetencion(objRecord)` | 2095-2120 |
| | `limpiarResguardoEliminado(objRecord, recType)` — incluye B3 y el `removeLine` intacto | 2129-2237 |
| | `setearMontoEscrito(objRecord, contextType, idTransaccion)` — incluye B2(c) | 2262-2281 |
| | `setearTipoComprobanteFE(objRecord, contextType, recType, idTransaccion)` | 2285-2365 |

**No se extrajeron:** los 4 bloques IRPF/IRNR/IRAE/IVA (CRT-D1, 🔴); el `if (!isEmpty(idRetencionNueva))` completo (1575-1677) porque exigía ≥10 parámetros — se extrajeron sus dos sub-bloques; el `try` de `duedate` (2075-2087) por trivial.

### Exclusiones que no estaban en el plan

- **B4 — `save()` → `submitFields` en el bloque JSON del Resguardo.** `submitFields` no dispara el mismo sourcing ni las mismas validaciones que `save()`. CDF-B5, el mismo tipo de cambio, está clasificado 🔴. Se revisa con el código en mano antes de aplicarlo; no entra como 🟡 "revisión conjunta".
- **B5 — parcial.** Solo entra la caché de `esOneworld` (vía B2). Las 3 lecturas de `datos_impositivos_emp` (orig. 341, 450, 579) tienen **filtros y columnas distintos** — una sin filtro de subsidiaria. Consolidarlas no es equivalente si hay más de un registro de configuración activo: la misma lección de TRS-B3.

### Hallazgos nuevos durante el refactor (no corregidos)

- `var newResguardo = ''` (orig. 945) es dead code: la única aparición posterior de ese nombre es la clave de string `objInformacionResguardo['newResguardo']`. No estaba en D3; quedó como `const`.
- `errorGeneral = false` (943) y `mensajeError = ""` (944) son constantes: `if (!errorGeneral)` (967) es siempre verdadero y la rama `else` de 1845 es **inalcanzable**. Restos del bloque 1.0 que C4 eliminó.
- `decimal` en `getNumberLiteral` estaba declarado y no se usa.
- Dos logs con números de línea desactualizados sobreviven: `"LINE 2048"` y `"LINE 2076"` (orig. 2310 y 2340). D4 no los listaba.

### Riesgo residual declarado

Ninguna comparación cambió de `==` a `===` (el plan no lo pedía). Lo único que toca semántica de tipo es C3 (`eval` → `Number`), acotado a argumentos numéricos verificados. La caracterización byte a byte cierra el resto, con los casos del [§6 del informe](3-calcular-retenciones-ss.md#6-casos-de-caracterización-sugeridos).

### Pendiente

- [x] **Desvío de deploy (2026-09-16):** los IDs de parámetro no se pueden duplicar en la cuenta; el `_REF` los lee por constantes `PARAM_*` con sufijo `_ref`. Revertir al reemplazar al original. Regla en [carga y deploy §3.bis](../carga-y-deploy-de-scripts.md#3bis-parámetros-de-script-el-_ref-necesita-ids-propios).
- [ ] ⛔ **Bloqueado** — deploy aislado: el original `customscript_l598_calcular_ret_ss_v2` está **INACTIVE** en la cuenta ([nota del informe](3-calcular-retenciones-ss.md)). Precondición: que Tekiio decida reactivarlo o reorientar el refactor a `Calc Ret. Lineas`.
- [ ] ⛔ **Bloqueado por lo mismo** — caracterización: los 7 casos del §6, con **UAT Compras 04** como primario. Regla: elegir casos donde CRT-A3/A8 no se disparen.
- [ ] Medición GU: esperado ahorro **modesto** — 1 búsqueda por guardado de cualquier tipo (B2c) y las repetidas de `esOneworld` en Resguardo. El salto grande es B1 (🔴) y A13.

### Verificación en la cuenta — 2026-10-27/28 (CRT-A1/A2/A3/A6/A8/A11 y botón "Calcular Retenciones")

**Qué quedó hecho:** los 6 Grupo A aplicados al `_REF` (commits `b42c82e`, `513c71c`), archivo en el File Cabinet (id 15573), script record `REF - L598 - Calcular Retenciones (SS)` (id 707, `customscript_l598_calc_ret_ss_ref`) y 4 deployments en Testing (Vendor Bill 353, Vendor Credit 354, URU-Retención 355, URU-Resguardo 356), copiados del original con el rol de Mobeats. Bill de prueba #585 (id 15982, `crt-ref-t1`).

**Verificado en la cuenta:** `beforeSubmit` y `afterSubmit` del `_REF` corren sin errores sobre una factura nueva. El botón **Calcular Retenciones** aparece y ejecuta `calcularRetencionesl598` (el desvío de deploy #2, `CLIENT_SCRIPT_LIBS`, funciona).

> 🔴 **El cálculo no avanza, y no es por el `_REF`: la librería del bundle y la búsqueda guardada de la cuenta están desalineadas.**

- La librería `L598 - Calcular Retenciones (LIBS)V2.js` (SuiteBundles > Bundle 475567, archivo id 56) lee por **posición** la búsqueda guardada `customsearch_l598_transaction_det_ret` (id 20): `columns[11]` = "ESTADO DE APROBACIÓN FACTURA", `[12..15]` = códigos IRAE/IRNR/IRPF/IVA, `[17..]` = retención, dirección, ciudad, país, etc.
- La búsqueda de la cuenta tiene **otro orden**: el estado de aprobación (valor 2 en la #585) está en la posición 9; en la 11 está el código IRNR (10). Faltan al menos las columnas de **período** y **moneda** que la librería espera entre la 3 y la 7.
- Resultado: `estado` toma el código IRNR, no vale 2, y sale la alerta "La transacción debe estar en Estado de Aprobación = Aprobada…" (con el parámetro "procesar pendientes" en true o false). No se crea ninguna URU-Retención.
- Es el mismo tipo de deriva que en CDF (lectura posicional de una búsqueda editada en la cuenta). Explica por qué el CRT V2 original está **inactivo** en la cuenta: con esta búsqueda tampoco podría calcular.
- No se tocó ni la búsqueda ni la librería.

**Consecuencia:** CRT-A1, A2, A3 y A11 no se pueden ejercitar vía el botón en esta cuenta. A6 y A8 (monto en letras) y A1 se verificaron offline con `tools/arnes-grupo-a.js`.

**Pendiente (Tekiio):**
- [ ] Decidir cuál es la versión correcta: restaurar las columnas faltantes de `customsearch_l598_transaction_det_ret` o actualizar la librería del bundle.
- [ ] Hasta entonces, probar A1/A2/A3/A11 por otra vía (URU-Retención / URU-Resguardo directos, o la rama automática en `afterSubmit` con `custrecord_l598_conf_proc_ret` configurado).

#### Intento de ejercitar A1/A2/A3/A11 por otras vías — 2026-10-28 (solo lectura; nada guardado)

- **Camino automático (`afterSubmit`) también bloqueado:** lee la misma búsqueda `customsearch_l598_transaction_det_ret` por posición (`columns[11]` = estado, `[12..15]` = códigos, `[17..]` = retención/dirección…; líneas ~1100-1124 del `_REF`), así que no puede crear retenciones con la búsqueda actual de la cuenta. Toda creación de URU-Retención (botón o automática) queda bloqueada hasta que se alinee búsqueda y librería.
- **A1 (ERR002 al editar un Resguardo ya usado):** hay muchos Resguardos con detalle de retención (búsqueda `URU-RETENCION DETALLE W URU-RESGUARDO`, 847 detalles; p. ej. URU-Resguardo #1, #4, #9, #11…). La búsqueda `URU-Resguardos Pendiente de Envío` (111 resultados) **no sirve para elegir candidato**: el #9 (id interno 1402) figura ahí pero está en estado **"Informado a DGI"** (documento fiscal ya firmado). **No se guardó**: el handoff prohíbe re-guardar documentos fiscales. Para probar A1 hay que encontrar un Resguardo con detalle que **no esté informado a DGI**.
- **A2 y A11 requieren borrar** una URU-Retención / un Resguardo (borrado permanente de datos): no lo hace el asistente; si se prueban, lo borra una persona sobre un registro de prueba.
- Verificación offline de los 6 CRT con `tools/arnes-grupo-a.js` (A11 contra el comportamiento documentado de `removeLine`, no contra NetSuite).

**Estado de prueba por hallazgo (28/10/2026):**

| ID | Arnés offline | En la cuenta |
|---|:-:|---|
| CRT-A1 | ✅ | ✅ **verificado 2026-10-28** (ver abajo) |
| CRT-A2 | ✅ | ✅ **verificado en la cuenta 2026-10-28** (segunda prueba: los 4 detalles de la URU-Retención 15940 desaparecieron; la primera quedó parcial) |
| CRT-A3 | ✅ (forma del filtro) | ❌ depende de crear retenciones (búsqueda desalineada) |
| CRT-A6 | ✅ | ❌ ruta de error difícil de provocar |
| CRT-A8 | ✅ | ❌ requiere generar monto escrito ≥ 1M en URU-Retención/Resguardo |
| CRT-A11 | ✅ (simulado) | 🟡 **2026-10-28**: Resguardo #271 borrado con 1 línea de Información Referencia; sin errores en el log (ver abajo) |
| CDF-A2 | ✅ | ❌ bloqueado por deriva SICFE |
| CDF-C2 | ✅ (estático) | n/a |
| CDF-A8 (extra) | ❌ no cubierto | ❌ bloqueado por deriva SICFE |
| TRS-A6 (extra) | ✅ | ❌ campo `custbody_l598_monto_escrito` no aplicado a Vendor Credit |

#### CRT-A1 verificado en la cuenta — 2026-10-28

- **Caso:** URU-Resguardo #271 (id 15925), estado "Sin informar a DGI" (no firmado), proveedor "a proveedor 12", USD, con detalle de retención. Se abrió en edición **sin cambiar ningún campo** y se guardó una vez, con el rol de Mobeats (deployment `customdeploy_l598_crt_ref_resguardo`, Testing, parámetro "Ejecutar validaciones Resguardo/Retención" marcado).
- **Resultado:** el guardado se **rechazó** con `ERR002` — "No se puede editar la transaccion de URU-Resguardo porque ya fue considerada en una transaccion de URU-Retención - ID Transaccion: 15925 - TIPO Transaccion: URU-Resguardo" — lanzado desde `validarEdicionUruResguardo` (`_REF` línea 2282) vía `beforeSubmit` (línea 2174). Antes de A1 la comparación `runtime.executionContext == "userinterface"` nunca era verdadera y la validación no corría.
- **Efecto visible para usuarios:** con A1 aplicado, editar y guardar un Resguardo ya usado en una retención pasa a mostrar este error (Tekiio pidió avisarlo en las Release Notes).
- **Cómo se llegó:** lista de Resguardos filtrada por Status "SIN INFORMAR A DGI" (134 de 268). No alcanza con la búsqueda "Pendiente de Envío" (el #9 figuraba ahí pero estaba "Informado a DGI").
- **Detalle técnico:** la primera vez la pantalla se congeló al guardar; el log del `_REF` solo mostró `beforeLoad` (el guardado no llegaba al servidor). La segunda vez, con las alertas del navegador capturadas, el guardado llegó al servidor y devolvió el ERR002.

#### CRT-A2 — borrado manual de la URU-Retención 15944 — 2026-10-28 (parcial)

- **Quién:** el borrado lo ejecutó una persona (el asistente no borra datos): URU-Retención "Retencion ac3" (id 15944, vinculada a la factura #ac3 id 15941, sin Resguardo), `Edit > Actions > Delete`, con el rol de Mobeats. Se preparó la pantalla y el asistente verificó después.
- **Log del `_REF` (script 707), 28/10/2026 23:27:** `beforeSubmit` con `paramEjecutarValidacion: true` y `afterSubmit` (debug de cuenta y fechas). **Ninguna entrada de error** (Error/System) posterior. Antes del arreglo cada línea de detalle habría registrado `Ocurrio un error al borrar URU-Retencion Detalle… objRecord.delete is not a function`.
- **Lo que NO se pudo confirmar:** que los 4 URU-Retención Detalle ya no existan. No se anotaron sus IDs antes del borrado y la vista de la factura (subpestañas "URU-Retención Detalle", carga diferida) y la búsqueda `URU-RETENCION DETALLE W URU-RESGUARDO` (solo muestra detalles con Resguardo) no permiten verlos. Además la ausencia de error también ocurriría si el bucle no iteró (0 líneas en el registro en el momento del borrado). **Resultado: A2 sin error, no probado de punta a punta.**
- **Para cerrarlo:** repetir sobre otra URU-Retención de prueba sin Resguardo anotando antes los IDs de sus detalles (pestaña Localizaciones URU) y consultándolos después en la lista del tipo de registro *URU-Retención Detalle*.

#### CRT-A2 — segunda prueba: estado ANTES del borrado — 2026-10-28

Retención candidata: **URU-Retención "Retencion ac2"** (id 15940, 13/09/2026, factura origen #ac2 id 15934, estado Generado, sin Resguardo). Importes: IRPF 129.629,54 / IRNR 86.419,69 / IRAE 98.765,36 / IVA 84.197,47.

Pestañas de detalle (se ven solo desplazándose hacia abajo en la ficha; hay tres secciones con el mismo nombre): `URU-Retención Detalle (0)` · **`URU-Retención Detalle (4)`** · `URU-Retención Detalle (0)`; además `URU-Factura Electrónica Detalle Log (0)` y `URU-Información Referencia (0)`.

Detalles de la sección con 4 filas (todos con transacción Bill #ac2, fecha 13/09/2026, URY, tipo de cambio 1, estado URU-Retención ID "A"):

| Tipo | Código | Alícuota | Base de cálculo | Base de cálculo final |
|---|---|---|---|---|
| IRPF | 1146171 | 10,5% | 1.234.567,00 | 1.234.567,00 |
| IVA | 2 | 31,0% | 271.604,74 | 271.604,74 |
| IRAE | 1 | 8,0% | 1.234.567,00 | 1.234.567,00 |
| IRNR | 3 | 7,0% | 1.234.567,00 | 1.234.567,00 |

Los IDs internos de estos 4 registros no se anotaron; se identifican por esa combinación. Aprendizaje: la sublista **sí existe** en la ficha (fuera de la vista inicial), y la retención "Retencion ac3" borrada antes pudo tenerla o no: nunca se miró, por eso aquella prueba quedó como parcial.

#### CRT-A2 — segunda prueba: resultado DESPUES del borrado — 2026-10-28 (verificado)

La URU-Retención "Retencion ac2" (id 15940) fue borrada por una persona (Edit > Actions > Delete).

- **Log del `_REF` (script 707), 28/10/2026 23:41:** `beforeSubmit` (`paramEjecutarValidacion: true`) y `afterSubmit` (fecha de vencimiento 13/09/2026, la de la retención). **Ninguna entrada de error** con `Ocurrio un error al borrar URU-Retencion Detalle…`.
- **Factura origen #ac2 (id 15934), vista tras el borrado:** las tres secciones `URU-Retención Detalle` muestran **(0)**. Antes del borrado la segunda tenía las 4 filas anotadas arriba (IRPF, IVA, IRAE, IRNR). Tampoco quedaron huérfanos visibles en esa factura.
- **Resultado: A2 verificado de punta a punta.** `record.delete({type, id})` borra los URU-Retención Detalle al eliminar la URU-Retención.

#### CRT-A11 — borrado manual del URU-Resguardo #271 (id 15925) — 2026-10-28

Estado ANTES: SIN INFORMAR A DGI, 09/11/2026, proveedor "a proveedor 12", USD. **URU-Información Referencia: 1 línea ("Bill #Ref15")**; las tres secciones URU-Retención Detalle vacías (sin retenciones vinculadas); la pestaña URU-Factura Electrónica Detalle Log tenía contenido (no se abrió). Borrado por una persona (Edit > Actions > Delete).

- **Log del `_REF` (script 707), 28/10/2026 23:46:** `beforeSubmit` (`paramEjecutarValidacion: true`) y `afterSubmit` (`fechaVencRet` 09/11/2026, la del Resguardo). **Ninguna entrada de error**, ni `Ocurrio un error al borrar URU-Informacion Referencia…`. Con el código viejo, `removeLine(sublista, 1)` sobre una única línea (válida solo la 0) lanzaba excepción.
- La ficha ya no existe ("That record does not exist").
- **Limitaciones:** (a) el Resguardo no tenía retenciones vinculadas, así que no se comprobó que vuelvan a "Pendiente de Resguardo"; (b) la línea de referencia era parte del propio registro borrado, por lo que su limpieza no se puede observar después. **Resultado: A11 sin error con una línea (el caso que fallaba antes); efectos secundarios no observables.**

## CRT-A10 U1 — registro de las llamadas a Suitelets — 2026-10-30

- **Cambio (`7ac798b`):** `invocarSuitelet` envuelve las 4 llamadas `https.post` (Calcular Retenciones, Crear Retención Detalle, Crear Resguardo, Crear Pago Factura) y deja en el log el código HTTP, el body y el motivo de falla. Devuelve la respuesta cruda y relanza las excepciones: **el flujo no cambia**. Se corrigió D3 quitando el re-parseo de la respuesta de la llamada 1.
- **Validación:** `tools/arnes-grupo-a.js` (sección CRT-A10 U1): 6 escenarios de respuesta y conteo de los `JSON.parse(responseSL.body)` que deciden el flujo (2 antes, 2 después). Los `https.post(` directos pasaron de 4 a 1 (el del wrapper).
- **No probado en la cuenta:** ninguna de las 4 llamadas se puede ejecutar de punta a punta (búsqueda guardada id 20 desalineada). Ver [propuesta §9](../propuestas/CRT-A10-validacion-llamadas-suitelets.md).


## CRT-A4, CRT-A5 y CRT-B1 — 2026-11-11

- **Cambio (`9e4b84a`):** según lo aprobado por Desarrollo de Tekiio.
  - **CRT-A5:** `generarResguardoAutomatico` hace una sola lectura del proveedor (solo si falta algún dato) y envía escalares (`address1`, `city`, `zipcode`, `country[0].value`). `origenRetencion` pasa a `.recordtype`.
  - **CRT-A4:** `calcularGenerarResguardoAutomaticamente` y `aplicarRetencionFacturaAutomaticamente` parten de `false` y usan `convertToBoolean`.
  - **CRT-B1:** `getRange(0, 1)` en `beforeLoad` y `afterSubmit`.
- **Validación:** `tools/arnes-grupo-a.js`, secciones CRT-A4 / A5 / B1 (antes `9e4b84a~1`, después `9e4b84a`). A4: sin registro de configuración o con "F" pasa de `true` a `false`, el resto igual. A5: el JSON lleva texto en lugar de objetos y las lecturas del proveedor bajan de 4 a 1. B1: `afterSubmit` idéntico; `beforeLoad` con dos filas puede mostrar u ocultar el botón.
- **Subido a la cuenta (11/11/2026):** archivo 15573, 133.549 → 133.883 bytes (igual al local). Se comprobó en el contenido publicado la presencia de A4, A5, B1 y U1, y que ya no queda ningún `end: 1000` en las lecturas de la búsqueda.
- **Riesgos abiertos:** (a) A4 cambia el flujo automático de las subsidiarias sin configuración; (b) ~~B1 en `beforeLoad` depende de si la búsqueda devuelve más de una fila~~: verificado el 11/11/2026, la SS id 20 está agrupada por Internal ID (una fila por transacción), así que B1 no cambia el comportamiento; (c) nada se probó en la cuenta (búsqueda guardada id 20 desalineada).
- **Pendiente de decisión:** agregar "script" al título de `customsearch_l598_transaction_det_ret` (recomendación de Desarrollo; es un cambio en la cuenta).

## CRT-A3 y CRT-A4 revertidos — 2026-11-17

- **Motivo:** Producto (Maxi) los rechazó: "Recomendamos tomarlo nosotros". A3 afecta la configuración por subsidiaria que controla los resguardos automáticos; A4 cambia la generación automática cuando no hay configuración.
- **Cambio:** `calcularGenerarResguardoAutomaticamente` y `aplicarRetencionFacturaAutomaticamente` vuelven al texto que tenían antes de `b42c82e` (filtro plano, default `"F"`, `if` final). El resto del archivo no se toca: siguen aplicados CRT-A1, A2, A5, A6, A8, A11, B1 y U1 de CRT-A10.
- **Validación:** `tools/arnes-grupo-a.js`, sección "Reversión CRT-A3 / CRT-A4": 12 de 12 escenarios (con y sin subsidiaria; sin registro, "F", "T", true, false y vacío) dan el mismo resultado y los mismos filtros que `b42c82e~1`. El diff de las dos funciones contra esa revisión es vacío.
- **Efecto:** vuelve el comportamiento original: en OneWorld la búsqueda de configuración falla con el filtro plano y, sin registro de configuración, los flags dan `true`. Lo toma Tekiio.
- **Subido a la cuenta (17/11/2026):** archivo 15573, 133.883 → 134.261 bytes (igual al local). Contenido publicado: filtro plano de A3 presente, default de A4 ausente, A5, B1 y U1 presentes.
- **CRT-A6 y CRT-A8:** Producto los aprobó; ya estaban aplicados y quedan cerrados. La planilla también muestra aprobados por Producto a CRT-A1 y CRT-A5 (siguen aplicados).

## CRT-A9 y limpieza de CRT-B1 — 2026-11-25

- **Cambio (`a510ca7`):** según lo aprobado por Producto en el Tablero.
  - **CRT-A9:** en `setearDetalleRetencionJson`, `value = value ? String(value) : ""` antes del `indexOf`, solo en las columnas 0..9 (las únicas que llaman `indexOf`). No cambia la estructura del JSON.
  - **CRT-B1:** se quitaron del script las lecturas comentadas de `columns[16]` (CUENTA ACREEDOR) y `columns[27]` (FECHA DE VENCIMIENTO). La búsqueda guardada no se toca: el acceso sigue siendo por posición.
- **Validación:** `tools/arnes-grupo-a.js`, sección CRT-A9 (antes `a510ca7~1`, después `a510ca7`). Datos completos: JSON idéntico. Columna 2 nula: antes `TypeError` y el campo quedaba sin setear; ahora se setea con `"col2": ""`. Columna 10 nula: igual.
- **Observación (comportamiento previo, sin cambiar):** un valor `"-,5"` se guarda como `"0-,5"`, porque el `"0"` se antepone al signo. Producto pidió no cambiar el armado del JSON.
- **Pendiente:** subir a la cuenta y validar con un Resguardo real que el JSON salga igual que hoy.

## CRT-A7 — paginación de lecturas de 1000 — 2026-12-09

- **Cambio (`60d1168`):** `obtenerTodosLosResultados` lee el ResultSet completo de a 1000. Se usa en el detalle de retenciones del Resguardo (`customrecord_l598_ret_detalle`) y en el borrado de Resguardo (`customsearch_l598_ret_detalle_w_resg`). Mismo patrón que TRS-A7, con bucle local.
- **ERR002 no se pagina:** esa búsqueda solo pregunta si hay al menos una fila; con la primera página alcanza y no cambia el resultado.
- **Validación:** `tools/arnes-grupo-a.js`, sección CRT-A7. Con 0, 1, 999 y 1000 filas lee lo mismo que antes; con 1001 lee 1001 (antes 1000) y con 2500 lee 2500 (antes 1000); orden preservado; la excepción de la búsqueda se propaga. No probado en la cuenta: no hay volumen de más de 1000 detalles.
- **Subido a la cuenta (2026-12-09):** archivo 15573, 134.261 → 135.453 bytes (igual al local). Contenido publicado: `obtenerTodosLosResultados` y sus 2 usos; A3 y A4 siguen revertidos; A5, B1 y U1 presentes.
- **Producto:** Alexander Huaman aprobó (planilla 2026-12-09). Va junto con CRT-A9, ya aplicado.

## CRT-A10 U3 — política ante fallas de los Suitelets — 2026-12-09

- **Decisiones (D1 a D4 de la propuesta):** Mobeats dio por buenas las opciones por defecto el 2026-12-09; Producto aprobó la contrapropuesta con condiciones pero no respondió D1 a D4. **Pendiente confirmarlas con Tekiio.**
- **Cambio (`7dee14e`):**
  - `motivoDeFalla(response, devuelveId)`: criterio único de falla (sin respuesta, código distinto de 200, body no JSON, `{error}`, y respuesta sin id en Crear Resguardo y Crear Pago Factura). `invocarSuitelet` lo usa y mantiene los mismos logs que U1.
  - **D1:** una falla de Crear Retención Detalle (excepción o respuesta con error) se registra y el flujo sigue.
  - **D2:** si Crear Resguardo falla, no se llama a Crear Pago Factura. Antes: un `{error}` con 200 no cortaba nada y el pago seguía.
  - **D3:** las fallas quedan en `custbody_l598_estado_retencion` de la transacción (hasta 300 caracteres, separadas por " | "). Sin fallas, si el campo tenía un estado anterior se limpia. Si el campo no existe en la cuenta, la escritura falla en un `try/catch` y solo queda en el log: el flujo no se afecta. **El campo hay que crearlo en la cuenta** (Vendor Bill y Vendor Credit).
  - **D4:** el link `custbody_l598_link_retencion` se graba inmediatamente después de crear la URU-Retención, antes de llamar a los Suitelets 2 a 4.
  - `procesarPostRetencion` extrae el tramo posterior al guardado de la retención (Resguardo, pago y estado), solo para poder probarlo.
- **Validación:** `tools/arnes-grupo-a.js`, sección "CRT-A10 U3": 12 escenarios (todo OK, con y sin estado previo; Resguardo con `{error}`, vacío, 500, no JSON y excepción; sin configuración de Resguardo; Pago con `{error}` y excepción; falla previa de Detalle; escritura del estado que lanza) más el orden del link.
- **Qué no cambia:** la llamada 1 (Calcular Retenciones) solo se registra en el log, como en U1; sus respuestas con `{error}` pueden ser de negocio y no se llevan al campo.
- **Faltan:** U2 (contrato de respuesta uniforme en los 4 Suitelets, que están publicados sin login) y U4 (medición de governance). No probado de punta a punta en la cuenta: la búsqueda guardada id 20 impide ejecutar el flujo.
