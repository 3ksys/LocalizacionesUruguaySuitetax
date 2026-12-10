/**
 * @NApiVersion 2.1
 * @NAmdConfig /SuiteScripts/configuration_l598.json
 * @NScriptType UserEventScript
 * @NModuleScope Public
 *
 * ============================================================================
 * REFACTOR (Mobeats) de "L598 - Setear Unidad Indexada".
 * ----------------------------------------------------------------------------
 * Alcance: C (estándares 2.1) + D (mantenibilidad). Sin Grupo A ni 🔴.
 * Comportamiento preservado: mismo valor escrito en
 * custbody_l598_valor_unidad_indexada, mismas condiciones para escribirlo.
 *
 * Cambios aplicados (Unidad 1 — mecánicos):
 *   C1  var -> const/let. `subsidiaria` y `rate` se declaraban en ambas ramas
 *       de su if/else apoyándose en hoisting; ahora una sola declaración `let`
 *       antes de la bifurcación.
 *   C2  parseFloat(rate, 10) -> parseFloat(rate). parseFloat no acepta radix;
 *       el 10 se ignoraba.
 *   C3  eliminado 'N/error' del define (se importaba y no se usaba).
 *   C4  `==` -> `===` en el chequeo de scriptContext.type (strings literales).
 *       En la comparación tipoIntegracionFE vs parámetro se normaliza con
 *       String() en vez de migrar a ciegas: el valor de la SS es string y el
 *       parámetro podría no serlo. Mismo criterio que STC §3.
 *   D1  eliminados los logs "LINE 44"/"LINE 55" (números desincronizados).
 *   D2  eliminados log.audit INICIO/FIN, governance remaining y log.debug de
 *       dump. Se conservan los 3 log.error.
 *   D3  eliminado el segundo chequeo de no-vacuidad sobre el mismo array
 *       (rama muerta: la condición externa ya lo garantizaba).
 *   D4  `!isEmpty(x) && x` sobre un boolean -> `if (x)`.
 *
 * Cambios aplicados (Unidad 2 — estructural):
 *   D5  getConfigFE y getConfigUnidadIndexada duplicaban el desempaquetado de
 *       searchSavedPro -> helper leerPrimeraFila(). Devuelve undefined cuando no
 *       hay fila para que getConfigFE no compare (como el original) y
 *       getConfigUnidadIndexada devuelva '' (como el original). Los títulos de
 *       los log.error se pasan por parámetro y quedan idénticos.
 *
 * DESVIO DE DEPLOY (no de refactor): los IDs de parametro de script son unicos
 * en la cuenta y pertenecen al Script record ORIGINAL; el _REF no puede
 * declararlos (verificado 2026-09-16: "This custom field already exists").
 * El _REF lee sus parametros por constantes PARAM_* con sufijo _ref. El dia que
 * este archivo reemplace al original, volver los valores de esas constantes a
 * los IDs originales. Ver docs/carga-y-deploy-de-scripts.md.
 *
 * Cambios aplicados (Grupo A, aprobados por Producto, 2026-12):
 *   SUI-A1 + SUI-A4 (van juntos): el valor se setea en beforeSubmit con
 *       newRecord.setValue en lugar de afterSubmit + record.submitFields. Con eso
 *       desaparece la segunda escritura y ignoreMandatoryFields deja de aplicar
 *       (Producto: no hace falta ignorar los obligatorios en este script).
 *   SUI-A3 (parte UserEvent): si no hay una tasa valida se frena el guardado con
 *       un error explicito, haya o no valor previo en el campo (decision de
 *       Mobeats 2026-12-09: ante cualquier falla, que falle siempre). La parte
 *       Client Script no esta en este archivo.
 *
 * Pendientes de este script:
 *   D6  columnas de las 2 saved searches de configuracion por ID de campo, no por posicion
 *       (columns[2]). Aprobado por Producto. Verificado en la cuenta el 2026-12-10: ambas
 *       son campos propios del registro, sin join ni resumen:
 *         customsearch_l598_config_ui_seteo_ui -> custrecord_3k_config_ui_valor
 *         customsearch_l598_config_fe_seteo_ui  -> custrecord_l598_conf_factura_elec_integr
 *   B1  SS -> SuiteQL/N/cache — 🔴 requiere aprobación de Tekiio.
 *   B2  memoizar l598esOneworld — vía utilities_REF, coordinado.
 *   A2  Client Script — registro de aprobaciones.
 * ============================================================================
 */
define(['L598/utilities', 'N/runtime', 'N/currency', 'N/error'],

    function (utilities, runtime, currency, error) {

        const proceso = "Setear Unidad Indexada";

        // DESVÍO DE DEPLOY: el ID original es 'custscript_l598_set_ui_tipo_in_fe_taface'
        // (List/Record → URU-Tipo Integración). Ver header.
        const PARAM_TIPO_INTEGRACION_FE = 'custscript_l598_set_ui_tipo_fe_ref';

        /**
         * SUI-A1 + SUI-A4: el valor se setea antes de persistir (newRecord.setValue).
         * SUI-A3: sin tasa valida se frena el guardado.
         */
        function beforeSubmit(scriptContext) {

            if (scriptContext.type !== 'create' && scriptContext.type !== 'edit') {
                return;
            }

            const currScript = runtime.getCurrentScript();
            const objRecord = scriptContext.newRecord;
            let rate;

            try {

                const parametroTipoIntegracionFE = currScript.getParameter(PARAM_TIPO_INTEGRACION_FE);

                // Get Data From Transaction
                const isOneWorld = utilities.l598esOneworld();

                let subsidiaria = '';
                if (isOneWorld) {
                    subsidiaria = objRecord.getValue({ fieldId: 'subsidiary' });
                }

                const resultConfigFETaface = getConfigFE(parametroTipoIntegracionFE, subsidiaria, isOneWorld);

                // Se verifica si la configuración de FE es de TAFACE
                if (resultConfigFETaface) {

                    // Se setean la unidad indexada predeterminada del RT URU-Configuración Unidad Indexada
                    rate = getConfigUnidadIndexada();

                } else {

                    // Se setean la unidad indexada desde el tipo de cambio registrado en NS
                    // Get Exchange Rate For UNIDAD INDEXADA
                    rate = currency.exchangeRate({
                        source: 'UI',
                        target: 'UYU'
                    });
                }

            } catch (e) {
                log.error(proceso, proceso + '- Netsuite Exception - Detalles Error: ' + JSON.stringify(e.message));
            }

            if (!utilities.isEmpty(rate) && !isNaN(rate) && parseFloat(rate) > 0) {
                objRecord.setValue({
                    fieldId: 'custbody_l598_valor_unidad_indexada',
                    value: parseFloat(rate)
                });
                return;
            }

            // SUI-A3: no hay tasa valida, se frena el guardado siempre
            const valorActual = objRecord.getValue({ fieldId: 'custbody_l598_valor_unidad_indexada' });
            log.error(proceso, proceso + ' - No se obtuvo una tasa de Unidad Indexada valida (rate: ' + rate + '). Valor actual del campo: ' + valorActual);

            throw error.create({
                name: 'L598_UI_SIN_TASA_VALIDA',
                message: 'No se pudo obtener la cotización de la Unidad Indexada (UI). La transacción no se guardó: verifique la configuración de la UI y vuelva a intentar.',
                notifyOff: true
            });
        }

        /**
         * Lee una columna de la primera fila de una saved search (vía searchSavedPro).
         * SUI-D6: la columna se pide por el ID del campo, no por su posición en search.columns.
         *
         * Devuelve `undefined` si la búsqueda falló o no trajo filas. Ese sentinela
         * es deliberado: los dos llamadores necesitan distinguir "sin resultado" de
         * un valor vacío legítimo, porque el original no comparaba nada cuando no
         * había filas. getValue nunca devuelve undefined (string/boolean/null), así
         * que no hay ambigüedad.
         *
         * @param {string} idSavedSearch
         * @param {Array|null} filtros     - formato de searchSavedPro
         * @param {string} idCampo         - ID del campo de la columna (SUI-D6; antes era la posición en search.columns)
         * @param {string} nombreLog       - título del log.error, igual al del original
         */
        function leerPrimeraFila(idSavedSearch, filtros, idCampo, nombreLog) {
            try {
                const respuesta = utilities.searchSavedPro(idSavedSearch, filtros);

                if (!respuesta.error && !utilities.isEmpty(respuesta.objRsponseFunction.result) && respuesta.objRsponseFunction.result.length > 0) {
                    return respuesta.objRsponseFunction.result[0].getValue({
                        name: idCampo
                    });
                }
            } catch (e) {
                log.error(nombreLog, nombreLog + ' - NetSuite Exception - Detalles Error: ' + e.message);
            }
            return undefined;
        }

        function getConfigFE(parametroTipoIntegracionFE, idSubsidiaria, isOneWorld) {

            const filtrosConfiguracionFE = [];

            if (isOneWorld && !utilities.isEmpty(idSubsidiaria)) {
                const filtroSubsidiaria = {};
                filtroSubsidiaria.name = 'custrecord_l598_conf_fe_subsidiaria';
                filtroSubsidiaria.operator = 'IS';
                filtroSubsidiaria.values = idSubsidiaria;
                filtrosConfiguracionFE.push(filtroSubsidiaria);
            }

            const tipoIntegracionFE = leerPrimeraFila('customsearch_l598_config_fe_seteo_ui', filtrosConfiguracionFE, 'custrecord_l598_conf_factura_elec_integr', 'consultaConfigFE');

            return tipoIntegracionFE !== undefined && String(tipoIntegracionFE) === String(parametroTipoIntegracionFE);
        }

        function getConfigUnidadIndexada() {

            const valorUnidadIndexada = leerPrimeraFila('customsearch_l598_config_ui_seteo_ui', null, 'custrecord_3k_config_ui_valor', 'getConfigUnidadIndexada');

            return valorUnidadIndexada !== undefined ? valorUnidadIndexada : '';
        }

        return {
            beforeSubmit: beforeSubmit
        };
    });
