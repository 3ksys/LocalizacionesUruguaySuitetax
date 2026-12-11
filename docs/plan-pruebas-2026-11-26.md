# Plan de pruebas — subida del 2026-11-26

**Alcance:** los 4 `_REF` tocados entre el 25 y el 26/11/2026 (commit de referencia `991a8e6`, rama `refactorizacion_code_scripts`).
**Puntos:** CRT-A9, CRT-B1 (limpieza), ARI-B5, ARI-A6, TRS-D1, TRS-A1 (paso 1, diagnóstico) y CDF-B2 (diagnóstico).
**Procedimiento general:** [carga y deploy de scripts](carga-y-deploy-de-scripts.md). Todo se prueba con el usuario de Mobeats y los `_REF` en `Testing`.

---

## 1. Scripts involucrados

| Script `_REF` | Archivo (File Cabinet) | Script record | Puntos | Deployments existentes (Testing) |
|---|---|---|---|---|
| `L598 - Calcular Retenciones (SS)V2_REF.js` | 15573 | 707 `customscript_l598_calc_ret_ss_ref` | CRT-A9, CRT-B1 | Vendor Bill (353), Vendor Credit (354), URU-Retención (355), URU-Resguardo (356) |
| `L598 - Asignar Rubro IVA_REF.js` | 15572 | `customscript_l598_asignar_rubro_iva_ref` | ARI-B5, ARI-A6 | `customdeploy_l598_ari_ref_vendorbill`, `_vendorcredit` |
| `L598 -Transacción (Servidor)_REF.js` | 15552 | `customscript_l598_transaccion_serv_ref` | TRS-D1, TRS-A1 (diag.) | `customdeploy_l598_trs_ref_vendorbill`, `_vendorcredit`, `_salesorder` — **falta Invoice** |
| `L598 - Conexion Directa FE (SS)_REF.js` | 15574 | 706 `customscript_l598_cdf_ss_ref` | CDF-B2 (diag.) | `customdeploy_l598_cdf_ref_itemfulfill` (352) — **falta Invoice (opcional)** |

---

## 2. Instalación

### 2.1 Reemplazar los archivos

Carpeta `SuiteScripts > Refactor LOC URU - Mobeats`, sobre el mismo id. Verificar tamaño y SHA-256 contra el repo (`991a8e6`):

| Archivo | Bytes | SHA-256 (primeros 16) | ✔ |
|---|---|---|---|
| `L598 - Calcular Retenciones (SS)V2_REF.js` | 140.318 | `cd98d5a13635d1ef` | [x] 2026-12-09. Versión posterior al 26/11: suma CRT-A7 y CRT-A10 U3 (no es el `991a8e6`). |
| `L598 - Asignar Rubro IVA_REF.js` | 30.396 | `58dd29784c07fe7f` | [x] 2026-12-09 |
| `L598 -Transacción (Servidor)_REF.js` | 99.503 (CRLF) / 96.963 (LF) | `92a20e1c4fac61bd` (CRLF) / `77526753709ba3c5` (LF) | [x] 2026-12-09, subido con LF: 96.963 en la cuenta |
| `L598 - Conexion Directa FE (SS)_REF.js` | 374.991 (CRLF) / 370.720 (LF) | `e0bf5d1e9226f97f` (CRLF) / `04f5270cf39df4f1` (LF) | [x] 2026-12-09, subido con LF: 370.720 en la cuenta |

> Los bytes del plan original corresponden a una copia de trabajo con CRLF. El 2026-12-09 se subieron las copias del repo con LF (mismo contenido, otro tamaño); se agregan ambos valores. El de Calcular Retenciones es el de la versión con CRT-A7 y CRT-A10 U3 (ver [bitácora CRT](refactors/3-calcular-retenciones-ss-bitacora.md)).

- [ ] Reabrir cada script record y confirmar que los entry points no cambiaron.

### 2.2 Parámetros de diagnóstico (nuevos)

Con **`New Parameter`** (no el editor en línea), tipo **Checkbox**, **desmarcados** por defecto:

- [x] `custscript_l598_trs_diag_a1_ref` en el script de Transacción (Servidor) `_REF` (script 704). Creado el 2026-12-09, Check Box, desmarcado.
- [x] `custscript_l598_cdf_ref_diag_b2` en el script 706 (Conexion Directa FE `_REF`). Creado el 2026-12-09, Check Box, desmarcado.

Si el parámetro no existe o está desmarcado, el diagnóstico no corre.

### 2.3 Deployments de Invoice (nuevos)

Copiar la configuración del deployment original de Invoice (`Event Type`, `Execute As Role`, `Log Level`, valores de parámetros), con `Status = Testing` y audiencia solo Mobeats:

- [x] `customdeploy_l598_trs_ref_invoice` (necesario para TRS-D1 y TRS-A1: los grupos y descuentos están en ventas). Creado el 2026-12-09 (id 361): Invoice, Testing, Log Debug, Execute As Administrator (igual que el original `customdeploy_l598_transaccion_servidor`), audiencia solo URU-Contador Suitetax (Mobeats).
- [ ] `customdeploy_l598_cdf_ref_invoice` (opcional: solo para el diagnóstico de CDF-B2 en facturas). **No creado (2026-12-09):** el original (`customdeploy3`, Released, Administrator, Debug, audiencia URU - Contador y Administrator) lleva valores de parámetros que habría que copiar a mano, y el script tiene `afterSubmit`: guardar una factura con ese deployment activo para Mobeats podría disparar la conexión con el proveedor de FE. F3 y F4 quedan sin ejecutar salvo decisión en contrario.

### 2.4 Verificaciones previas a TRS-D1

- [x] **El original de Transacción (Servidor) no corre en Invoice para el usuario de Mobeats** (audiencia de sus deployments). Si corre, escribe los códigos de impuesto y tapa el efecto de TRS-D1. **Verificado 2026-12-09:** `customdeploy_l598_transaccion_servidor` (Invoice, Released) tiene audiencia solo "URU - Contador" y "Administrator"; Mobeats no está.
- [x] **Seteo de Tax Codes corre en Invoice para el usuario de Mobeats.** **Verificado 2026-12-09: NO corría.** El original (`customdeploy1`, Released) tiene audiencia solo "Administrator" y "URU - Contador", y el deployment de Invoice del `_REF` (`customdeploy_l598_stc_ref_invoice`, id 335, Testing) tenía la **audiencia vacía**. Se agregó el rol URU-Contador Suitetax (Mobeats) a la audiencia del 335 (sin otros cambios) para que escriba las columnas en las pruebas de TRS-D1. Texto original de la verificación: Con TRS-D1 es el único que escribe `custcol_l598_codigo_impuesto` / `_tasa_impuesto`. En Vendor Bill se encontró que su original corre solo para Administrador ([caracterización STC](caracterizacion/1-seteo-de-tax-codes.md)). Si en Invoice pasa lo mismo, usar el deployment de Invoice del `_REF` de STC; si no, las columnas quedan vacías por la prueba, no por el cambio.

---

## 3. Pruebas por punto

Por cada prueba anotar: número e id interno de la transacción, hora, rol y el id de los logs del `_REF` en **Script Execution Logs** (el proceso lleva el sufijo `[REF]`).

### CRT-A9 y CRT-B1 — Calcular Retenciones

| # | Caso | Resultado esperado | Transacción / log | ✔ |
|---|---|---|---|---|
| C1 | Crear un URU-Resguardo nuevo desde una factura de compra con retenciones | `custbody_l598_resguardo_ret_det_json` cargado, misma estructura (`col0`…`col10`) que un resguardo anterior; sin log "Excepcion grabando transaccion" | **No concluyente (2026-12-11).** Vendor Bill nº 586 (id 16351, con códigos de retención IRAE 6, IRNR 8, IRPF 1, IVA 4). Se apretó "Calcular Retenciones" y se aceptó la confirmación ("el proceso puede demorar unos segundos"). Después: sin URU-Retención vinculada, "URU-Retencion Detalle (0)", y el deployment 356 (URU-Resguardo) sin ningún log. El deployment 353 (Vendor Bill) solo muestra `beforeLoad`/`afterSubmit` del propio bill. No se generó ningún resguardo con el rol de Mobeats; pendiente revisar con Producto/Tekiio el requisito (búsqueda guardada id 20 desalineada, según la bitácora de CRT) | [ ] |
| C2 | Misma corrida, revisar el log completo | Sin errores nuevos (CRT-B1 solo borró líneas comentadas) | 2026-12-11, deployment 353 tras la corrida del Bill 586: sin ningún log de error; `beforeLoad` y `afterSubmit` corren normales con CRT-B1 aplicado (el botón se muestra). Solo cubre el camino del bill, no el del resguardo | [x] |

### ARI-B5 y ARI-A6 — Asignar Rubro IVA

| # | Caso | Resultado esperado | Transacción / log | ✔ |
|---|---|---|---|---|
| A1 | Vendor Bill con una línea de ítem y una de gasto | `URU-RUBRO IVA` y su equivalente iguales a la caracterización previa (505 / 502) | 2026-12-11, Vendor Bill nº 586 (id 16351, ref `ari-a1`), copia de la #583 (`ac6-ref`): ítem y las 2 líneas de gasto (Utilities / Tasa Mínima y Office Expense / Tasa Básica) quedan con rubro **505 \| IVA Compras Plaza Tasa Básica**, igual que la #583. Sin errores visibles al guardar | [x] |
| A2 | Vendor Bill con un ítem de publicidad, parámetro `custscript_l598_rubro_publicidad_ref` cargado | La línea de publicidad recibe el rubro del parámetro (sin cambios) | **Bloqueado por rol (2026-12-11).** El rol de Mobeats no puede buscar el flag "UY - Aplica Conceptos de Publicidad" de ítems ni de cuentas (no aparece como criterio) y no se modifican ítems ni cuentas compartidas. Hace falta que Tekiio indique un ítem o cuenta con el flag marcado | [ ] |
| A3 | Vaciar el parámetro en `customdeploy_l598_ari_ref_vendorbill`, repetir A2 | El rubro IVA de la línea de publicidad **no se borra**; log.error "Parametro ... vacio en el deployment" | Bloqueado por lo mismo que A2 | [ ] |
| A4 | **Volver a cargar el valor del parámetro** | Deployment igual al original | No aplica: el parámetro no se tocó (A3 no se ejecutó) | [ ] |

### TRS-D1 — Transacción (Servidor)

Requiere 2.3 y 2.4. Comparar contra una invoice con la misma estructura guardada con el original.

| # | Caso | Resultado esperado | Transacción / log | ✔ |
|---|---|---|---|---|
| T1 | Invoice con ítems simples | Columnas de código y tasa correctas (las escribe STC); `ind_facturacion`, `cod_perc_ret_cred` y monto en letras iguales al original | 2026-12-11, Invoices 811 (id 16347) y 812 (id 16349): código 26 y tasa 22 %, `ind_facturacion` 3 y monto en letras correctos en el diagnóstico `DIAG-TRS-A1` (mismos valores en `beforeSubmit` y `afterSubmit`). No se comparó contra una factura guardada con el original (los originales no corren para Mobeats) | [x] |
| T2 | Invoice con un grupo de ítems | Encabezado del grupo y miembros con código y tasa; mismos `ind_facturacion` que el original | | [ ] |
| T3 | Invoice con un ítem de descuento después de un ítem | El descuento hereda código y tasa de la línea anterior; resto igual al original | | [ ] |
| T4 | Log del `_REF` | Sin `setSublistValue` de código/tasa desde Transacción; sin errores nuevos | 2026-12-11: revisión de código (el `_REF` ya no escribe `custcol_l598_codigo_impuesto` ni `_tasa_impuesto`; comentario TRS-D1 en el encabezado y en ~L2318) y logs de las invoices 811/812 sin errores nuevos | [x] |

### TRS-A1 (paso 1) — diagnóstico

**Resultado parcial (2026-12-10 y 2026-12-11):** en factura (alta, edición con cambio de cantidad, descuento de cabecera y envío) y en nota de crédito nueva, `beforeSubmit` ya ve los `taxdetails` y calcula los mismos códigos de impuesto, `ind_facturacion` y monto en letras que `afterSubmit`. `nro_comprobante` depende del id del registro (no existe en un alta antes de guardar), así que se queda en `afterSubmit`. **No probado:** grupo de ítems con tax codes distintos (D7), nota de crédito aplicada a una factura (D6), edición sin cambios (D2).

Marcar `custscript_l598_trs_diag_a1_ref` solo durante la ventana de prueba (~50 GU extra por guardado). Se leen los logs `DIAG-TRS-A1 beforeSubmit` y `DIAG-TRS-A1 afterSubmit`.

| # | Caso | Pregunta que responde | Transacción / log | Resultado | ✔ |
|---|---|---|---|---|---|
| D1 | Invoice: alta por UI | ¿Están los taxdetails en beforeSubmit? | Factura 811 (id 16347), copia de la 808. 2026-12-10, deployment 361 | **Sí.** `taxdetails:1`; código 26, tasa 22, `ind_facturacion` 3 y monto en letras iguales entre beforeSubmit y afterSubmit. Única diferencia: `nroComprobante` (beforeSubmit trae el de la factura copiada, 16341; afterSubmit el id nuevo, 16347) | [x] |
| D2 | Invoice: edición sin cambios | Ídem | Factura 811. Guardó sin errores; su log quedó fuera de las 25 líneas visibles del Execution Log | No se pudo leer | [ ] |
| D3 | Invoice: edición cambiando cantidad y artículo | Ídem | Factura 811, cantidad 1 → 2 (total 135,42 → 270,84). Solo se cambió la cantidad, no el artículo | **Igual que D1** (códigos, tasa, `ind_facturacion` y monto en letras "SON DOSCIENTOS SETENTA CON 84/100"). En edición `nroComprobante` no difiere | [x] |
| D4 | Creditmemo: alta | Ídem | Credit Memo nº 259 (id 16348), nuevo (no transformado), total 135,42. 2026-12-11, deployment 362 (creado para esta prueba, `customdeploy_l598_trs_ref_creditmemo`) | **Igual que D1.** beforeSubmit ve taxdetails, sublista `apply` y los mismos códigos y monto en letras que afterSubmit. `nroComprobante` vacío en beforeSubmit, 16348 en afterSubmit | [x] |
| D5 | Invoice con descuento de cabecera, envío y total con 1 decimal | Pregunta 10: ¿`total` y monto en letras iguales entre beforeSubmit y afterSubmit? | Factura 812 (id 16349): subtotal 222,00, descuento -10,50, envío 20,00, IVA 46,53, total 278,03. 2026-12-11. El total tiene 2 decimales (no 1) | **Sí, iguales.** `total` 278,03 y "SON DOSCIENTOS SETENTA Y OCHO CON 03/100" en ambos. `nroComprobante` difiere como en D1 | [x] |
| D6 | Creditmemo aplicada a una factura: alta y edición | ¿Hace falta el toggle de aplicaciones? Comparar `apply` y que las aplicaciones queden intactas | **No ejecutado.** El Credit Memo de D4 no se aplicó a ninguna factura | Pendiente: requiere un Credit Memo con aplicación (alta y edición) | [ ] |
| D7 | Invoice con un grupo cuyos miembros tienen tax codes distintos | Caso 3K (§4 de la [propuesta TRS-D1](propuestas/TRS-D1-dueno-unico-tax-codes.md)): código guardado aplanado vs resuelto; `ind_facturacion` y `cod_perc_ret_cred` iguales a afterSubmit | **No ejecutado.** Por UI no se pudo elegir un ítem de grupo: el campo Item de la línea no recibe texto, Add Multiple no lista grupos y la lista desplegable es larga | Pendiente: lo corre alguien con acceso que pueda cargar el grupo (hay ítems "Artículo de grupo ventas QA Com x-Ven y" en la cuenta) | [ ] |
| D8 | **Desmarcar el parámetro** | — | 2026-12-11: desmarcado en los deployments 361 (Invoice) y 362 (Credit Memo); verificado en vista en el 361 | — | [x] |

### SUI-D6 — Setear Unidad Indexada (lectura por ID de campo)

Deployment `customdeploy_3k_sui_ref_salesorder` (id 346, Sales Order, Testing, audiencia solo Mobeats). El script solo loguea errores (SUI-D2), así que un log vacío significa sin errores.

| # | Caso | Resultado esperado | Transacción / log | ✔ |
|---|---|---|---|---|
| U1 | Alta de un Sales Order como rol Mobeats, partiendo de una copia con el campo vacío | `custbody_l598_valor_unidad_indexada` cargado; sin `log.error` en el deployment 346 | 2026-12-11, Sales Order nº 58 (id 16350), copia del nº 55 (id 16339). El nº 55 tiene "URU-VALOR UNIDAD INDEXADA" vacío; el nº 58 quedó con **4,1488**. Execution Log del 346: sin registros (sin errores). Las dos búsquedas se leyeron por ID de campo | [x] |

### CDF-B2 — diagnóstico

Marcar `custscript_l598_cdf_ref_diag_b2` (1 `lookupFields` extra por VIEW). Se lee el log `DIAG-CDF-B2`.

| # | Caso | Resultado esperado | Transacción / log | ✔ |
|---|---|---|---|---|
| F1 | Abrir en VIEW un remito enviado | `todosIguales: true`; formato de `shipstatus` en `lookupFields` | 2026-12-10, remito 15785 (Shipped): `todosIguales: true`. `load` y `newRecord` devuelven `shipstatus` = `["C","Shipped"]`. **`lookupFields` falla** con `An nlobjSearchColumn contains an invalid column … shipstatus`, así que ningún campo se pudo comparar contra `lookupFields`. | [x] |
| F2 | Abrir en VIEW un remito no enviado | `todosIguales: true`; el log sale aunque el beforeLoad corte después | 2026-12-10, remito 16340 (Picked): `todosIguales: true`, `shipstatus` = `["A","Picked"]`; el log `DIAG-CDF-B2` salió aunque `getConfigurationFE` cortó con error. | [x] |
| F3 | (opcional, requiere deployment de Invoice) Factura sin CAE | `todosIguales: true` | | [ ] |
| F4 | (opcional) Factura con CAE | `todosIguales: true` | | [ ] |
| F5 | **Desmarcar el parámetro** | — | 2026-12-10, deployment `customdeploy_l598_cdf_ref_itemfulfill` (id 352), guardado y verificado desmarcado. | [x] |

Si `todosIguales` es `true` en todos los casos, CDF-B2 se aplica leyendo de `scriptContext.newRecord`, sin `lookupFields`.

**Resultado (2026-12-10, F1 y F2):** `load` y `newRecord` coinciden en los 7 campos en un remito enviado y en uno no enviado. Lo que **no se pudo comparar** es `lookupFields`: el diagnóstico lo pide en una sola llamada con `shipstatus`, y `shipstatus` no es una columna válida de búsqueda en Item Fulfillment, por lo que toda la llamada falló (`lookupFields: "error"` en los 7 campos). Conclusiones: (1) la comparación que importa para CDF-B2 (`load` vs `newRecord`) da igual; (2) `shipstatus` hay que leerlo de `newRecord` (valor `A`/`C`, texto `Picked`/`Shipped`), no por `lookupFields`; (3) el diagnóstico deja sin medir el formato de los campos de lista en `lookupFields` (arrays), que Producto pidió contemplar. F3 y F4 (facturas) no se ejecutaron: no se creó el deployment de Invoice. **Efecto lateral:** cada VIEW con error de configuración de FE hace que el script grabe un registro de LOG de FE (`grabarError`); estas pruebas dejaron los logs 3368, 3369 y 3370 y sus detalles 3377 a 3379. Los remitos usados no tienen configuración de FE completa (16340 sin tipo de comprobante: `Cannot read property 'value' of undefined`; 15785 sin proveedor de FE para el tipo Remito).

**Prueba del script aplicado (2026-12-11):** con `beforeLoad` leyendo de `scriptContext.newRecord`, se abrió en VIEW el remito 15785 (Shipped). El Execution Log del deployment 352 muestra el flujo completo sin excepciones nuevas: lee los campos (sucursal "liftec", tipo Remito, serie A, subsidiaria 2, código 181), llama a `getConfigurationFE` y corta con el error ya conocido de configuración (no hay Proveedor de FE para el tipo Remito, subsidiaria 2). Por eso el botón "Generar CAE 2.0" no apareció. Queda **sin probar** el camino que sí agrega el botón: hace falta un remito con proveedor de FE configurado para Remito y XML cargado. Efecto lateral conocido: cada VIEW graba un LOG de FE (esta vez 3372 y 3373, detalles 3381 y 3382).

---

## 4. Cierre

- [ ] Parámetros de diagnóstico desmarcados.
- [ ] Resultados y ids registrados en las bitácoras de cada script.
- [ ] Planilla: CRT-A9, ARI-B5, ARI-A6 y TRS-D1 → "Aplicado"; TRS-A1 y CDF-B2 → "En diagnóstico".
- [ ] Logs `DIAG-TRS-A1` y `DIAG-CDF-B2` exportados para el análisis.
