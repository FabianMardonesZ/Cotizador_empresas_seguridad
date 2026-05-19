document.addEventListener('DOMContentLoaded', () => {
    console.log("Módulo Financiero iniciado");


    const txtFinRRHH = document.getElementById('fin-rrhh');
    const txtFinLogistica = document.getElementById('fin-logistica');
    const txtFinExtras = document.getElementById('fin-extras');
    const txtFinBaseTotal = document.getElementById('fin-base-total');

    const txtFinMontoMultas = document.getElementById('fin-monto-multas');
    const txtFinMontoGasto = document.getElementById('fin-monto-gasto');
    const txtFinRealTotal = document.getElementById('fin-real-total');
    const txtFinFacturacion = document.getElementById('fin-facturacion');


    const inpMargen = document.getElementById('input-margen');
    const inpMultas = document.getElementById('input-multas');
    const inpBoleta = document.getElementById('input-boleta');
    const inpGastoFin = document.getElementById('input-gasto-fin');


    const lblMargen = document.getElementById('lbl-margen');
    const lblMultas = document.getElementById('lbl-multas');
    const lblBoleta = document.getElementById('lbl-boleta');
    const lblFin = document.getElementById('lbl-fin');

    const formatearCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });


    function limpiarMoneda(texto) {
        if (!texto) return 0;
        const numeroLimpio = texto.replace(/\$|\./g, '').trim();
        return parseFloat(numeroLimpio) || 0;
    }


    window.calcularFinanciero = function () {


        const totalRRHH = limpiarMoneda(document.getElementById('txt-costo-total-rrhh')?.textContent);
        const totalLogistica = limpiarMoneda(document.getElementById('txt-total-logistica')?.textContent);
        const totalExtras = limpiarMoneda(document.getElementById('txt-total-extras')?.textContent);


        if (txtFinRRHH) txtFinRRHH.textContent = formatearCLP.format(totalRRHH);
        if (txtFinLogistica) txtFinLogistica.textContent = formatearCLP.format(totalLogistica);
        if (txtFinExtras) txtFinExtras.textContent = formatearCLP.format(totalExtras);


        const costoBaseVisual = totalRRHH + totalLogistica + totalExtras;
        if (txtFinBaseTotal) txtFinBaseTotal.textContent = formatearCLP.format(costoBaseVisual);


        const pctMargen = (parseFloat((inpMargen?.value || "0").toString().replace(',', '.')) || 0) / 100;
        const pctMultas = (parseFloat((inpMultas?.value || "0").toString().replace(',', '.')) || 0) / 100;
        const pctBoleta = (parseFloat((inpBoleta?.value || "0").toString().replace(',', '.')) || 0) / 100;
        const pctGastoFin = (parseFloat((inpGastoFin?.value || "0").toString().replace(',', '.')) || 0) / 100;


        if (lblMargen) lblMargen.textContent = (pctMargen * 100).toFixed(1);
        if (lblMultas) lblMultas.textContent = (pctMultas * 100).toFixed(1);
        if (lblBoleta) lblBoleta.textContent = (pctBoleta * 100).toFixed(1);
        if (lblFin) lblFin.textContent = (pctGastoFin * 100).toFixed(1);




        const costoOperativo = totalRRHH + totalLogistica;


        const divisorMargen = (1 - pctMargen) > 0 ? (1 - pctMargen) : 1;
        const preFacturacion = costoOperativo / divisorMargen;


        const montoMultas = Math.round(preFacturacion * pctMultas);
        const montoBoleta = preFacturacion * pctBoleta;
        const montoGastoFin = Math.round(montoBoleta * pctGastoFin);


        if (txtFinMontoMultas) txtFinMontoMultas.textContent = formatearCLP.format(montoMultas);
        if (txtFinMontoGasto) txtFinMontoGasto.textContent = formatearCLP.format(montoGastoFin);

    
        const costoRealTotal = costoOperativo + montoMultas + montoGastoFin + totalExtras;
        if (txtFinRealTotal) txtFinRealTotal.textContent = formatearCLP.format(costoRealTotal);


        const costoBaseCastigado = costoOperativo + montoMultas + montoGastoFin;
        const facturacionFinalNeta = Math.round((costoBaseCastigado / divisorMargen) + totalExtras);


        if (txtFinFacturacion) txtFinFacturacion.textContent = formatearCLP.format(facturacionFinalNeta);
    };


    [inpMargen, inpMultas, inpBoleta, inpGastoFin].forEach(input => {
        if (input) {
            input.addEventListener('input', function () {

                if (this.type === 'number' && parseFloat(this.value) < 0) {
                    this.value = 0;
                }

                window.calcularFinanciero();
            });
        }
    });

});