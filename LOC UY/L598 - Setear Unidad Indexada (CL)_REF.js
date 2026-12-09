/**
 * @NApiVersion 2.1
 * @NAmdConfig /SuiteScripts/configuration_l598.json
 * @NScriptType ClientScript
 * @NModuleScope Public
 * @Name L598 - Setear Unidad Indexada (CL)_REF.js
 *
 * ============================================================================
 * REFACTOR (Mobeats) de "L598 - Setear Unidad Indexada (CL)".
 * ----------------------------------------------------------------------------
 * Cambios aplicados (Grupo A, aprobados por Producto, 2026-12):
 *   SUI-A3 (parte Client Script): se agrega saveRecord. Si el campo
 *       custbody_l598_valor_unidad_indexada esta vacio se intenta setearlo; si no hay
 *       una tasa valida se frena el guardado con un aviso. Antes, sin tasa solo
 *       quedaba un console.log y el guardado seguia.
 *   SUI-A2 (parte Client Script): el campo se asigna y se valida en pantalla antes de
 *       que corra la validacion de las 5.000 UI de los e-Tickets; el seteo del
 *       UserEvent (beforeSubmit, SUI-A1) queda como respaldo para integraciones/CSV.
 *   ejecutarSeteo devuelve true/false (antes no devolvia nada) y parseFloat(rate, 10)
 *       pasa a parseFloat(rate) (parseFloat no tiene radix).
 *
 * DESVIO DE DEPLOY (no de refactor): los IDs de parametro de script son unicos en la
 * cuenta y pertenecen al Script record ORIGINAL; el _REF lee su parametro por la
 * constante PARAM_TIPO_INTEGRACION_FE con sufijo _ref. Ver docs/carga-y-deploy-de-scripts.md.
 * ============================================================================
 */
define(['N/runtime', 'L598/utilities', 'L598/calculoUnidadesIndexadas'],

    function(runtime, utilities, libUI) {

        var proceso = "CS Setear UI";

        // DESVIO DE DEPLOY: el ID original es 'custscript_l598_cs_tipo_in_fe_taface'. Ver header.
        var PARAM_TIPO_INTEGRACION_FE = 'custscript_l598_cs_tipo_in_fe_taface_ref';

        function pageInit(scriptContext) {
            if (scriptContext.mode === 'create' || scriptContext.mode === 'copy') {
                var currentRecord = scriptContext.currentRecord;
                var valorActual = currentRecord.getValue('custbody_l598_valor_unidad_indexada');

                if (utilities.isEmpty(valorActual)) {
                    ejecutarSeteo(currentRecord);
                }
            }
        }

        function fieldChanged(scriptContext) {
            if (scriptContext.fieldId === 'subsidiary') {
                console.log(proceso + ': Cambio de subsidiaria detectado. Recalculando...');
                ejecutarSeteo(scriptContext.currentRecord);
            }
        }

        /**
         * Setea custbody_l598_valor_unidad_indexada con la tasa de la libreria.
         * @returns {boolean} true si el campo quedo con una tasa valida; false si no se pudo (o hubo una excepcion)
         */
        function ejecutarSeteo(currentRecord) {
            try {
                var currScript = runtime.getCurrentScript();

                var parametroTipoIntegracionFE = currScript.getParameter(PARAM_TIPO_INTEGRACION_FE);

                var isOneWorld = utilities.l598esOneworld();
                var subsidiaria = '';

                if (isOneWorld) {
                    subsidiaria = currentRecord.getValue('subsidiary');
                    if (utilities.isEmpty(subsidiaria)) return false;
                }

                console.log(proceso + ': Consultando Librería...');

                var rate = libUI.obtenerValorUI(parametroTipoIntegracionFE, subsidiaria, isOneWorld);

                if (!utilities.isEmpty(rate) && !isNaN(rate) && parseFloat(rate) > 0) {

                    currentRecord.setValue({
                        fieldId: 'custbody_l598_valor_unidad_indexada',
                        value: rate,
                        ignoreFieldChange: true
                    });

                    console.log(proceso + ': Unidad Indexada seteada con éxito: ' + rate);
                    return true;
                }

                console.log(proceso + ': No se obtuvo una tasa válida para la configuración actual.');
                return false;

            } catch (e) {
                console.error(proceso + ' - Error: ', e);
                return false;
            }
        }

        /**
         * SUI-A3 / SUI-A2: antes de guardar el campo tiene que tener una tasa valida.
         * Si ya la tiene se deja pasar (el UserEvent la vuelve a calcular en el servidor); si esta vacia se intenta
         * setear y, si no se logra, se frena el guardado.
         */
        function saveRecord(scriptContext) {
            var currentRecord = scriptContext.currentRecord;
            var valorActual = currentRecord.getValue('custbody_l598_valor_unidad_indexada');

            if (!utilities.isEmpty(valorActual) && !isNaN(valorActual) && parseFloat(valorActual) > 0) {
                return true;
            }

            if (ejecutarSeteo(currentRecord)) {
                return true;
            }

            alert('No se pudo obtener la cotización de la Unidad Indexada (UI). La transacción no se guardó: verifique la configuración de la UI y vuelva a intentar.');
            return false;
        }

        return {
            pageInit: pageInit,
            fieldChanged: fieldChanged,
            saveRecord: saveRecord
        };
    });