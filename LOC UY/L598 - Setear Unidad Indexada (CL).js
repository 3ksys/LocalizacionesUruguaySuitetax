/**
 * @NApiVersion 2.x
 * @NAmdConfig /SuiteScripts/configuration_l598.json
 * @NScriptType ClientScript
 * @NModuleScope Public
 * @Name L598 - Setear Unidad Indexada (CL).js
 */
define(['N/runtime', 'L598/utilities', 'L598/calculoUnidadesIndexadas'],

    function(runtime, utilities, libUI) {

        var proceso = "CS Setear UI";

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

        function ejecutarSeteo(currentRecord) {
            try {
                var currScript = runtime.getCurrentScript();
                
                var parametroTipoIntegracionFE = currScript.getParameter('custscript_l598_cs_tipo_in_fe_taface'); 
                
                var isOneWorld = utilities.l598esOneworld();
                var subsidiaria = '';

                if (isOneWorld) {
                    subsidiaria = currentRecord.getValue('subsidiary');
                    if (utilities.isEmpty(subsidiaria)) return;
                }

                console.log(proceso + ': Consultando Librería...');

                var rate = libUI.obtenerValorUI(parametroTipoIntegracionFE, subsidiaria, isOneWorld);

                if (!utilities.isEmpty(rate) && !isNaN(rate) && parseFloat(rate, 10) > 0) {
                    
                    currentRecord.setValue({
                        fieldId: 'custbody_l598_valor_unidad_indexada',
                        value: rate,
                        ignoreFieldChange: true
                    });
                    
                    console.log(proceso + ': Unidad Indexada seteada con éxito: ' + rate);
                } else {
                    console.log(proceso + ': No se obtuvo una tasa válida para la configuración actual.');
                }

            } catch (e) {
                console.error(proceso + ' - Error: ', e);
            }
        }

        return {
            pageInit: pageInit,
            fieldChanged: fieldChanged
        };
    });