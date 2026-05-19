document.addEventListener('DOMContentLoaded', () => {

    console.log("Cerebro matemático iniciado: cotizador.js");


    const selectTurno = document.getElementById('modal-turno');
    const selectHoras = document.getElementById('modal-horas');
    const inputPuestos = document.getElementById('cant-puestos');
    const txtDotacion = document.getElementById('txt-dotacion');

    const inpSueldoBase = document.getElementById('inp-sueldo-base');
    const inpFactor = document.getElementById('inp-factor');
    const inpAsignacion = document.getElementById('inp-asignacion');
    const inpHorasExtras = document.getElementById('inp-horas-extras');
    const containerBonoJefe = document.getElementById('container-bono-jefe');
    const inpBonoCant = document.getElementById('inp-bono-cant');
    const inpBonoMonto = document.getElementById('inp-bono-monto');
    const inpTurnosCant = document.getElementById('inp-turnos-cant');
    const inpTurnosMonto = document.getElementById('inp-turnos-monto');

    const txtLiquido = document.getElementById('txt-liquido');
    const txtCostoRem = document.getElementById('txt-costo-rem');
    const txtCostoTotalRRHH = document.getElementById('txt-costo-total-rrhh');



    function calcularDotacion() {
        if (!inputPuestos || !selectTurno || !selectHoras || !txtDotacion) return;


        const puestos = parseFloat(inputPuestos.value) || 0;
        const textoTurno = selectTurno.options[selectTurno.selectedIndex]?.text.toLowerCase() || "";
        const horas = selectHoras.value;

        let factorAsignado = 0;


        if (textoTurno.includes('4x4') || textoTurno.includes('7x7')) {
            if (horas === '12') {
                factorAsignado = 2;
            } else if (horas === '24') {
                factorAsignado = 4;
            }
        }
        else if (textoTurno.includes('5x2') || textoTurno.includes('6x1')) {

            factorAsignado = 1;
        }
        else if (textoTurno !== "" && textoTurno !== "cargando...") {

            factorAsignado = 1;
        }


        const dotacionFinal = puestos * factorAsignado;
        txtDotacion.textContent = dotacionFinal;


        evaluarBonoJefe();       
        calcularRemuneraciones();


        if (typeof window.sincronizarCantidadesLogistica === 'function') {
            window.sincronizarCantidadesLogistica();
        }
    }


    function evaluarBonoJefe() {
        if (!containerBonoJefe || !inputPuestos) return;

        const puestos = parseFloat(inputPuestos.value) || 0;


        if (puestos >= 2) {
            containerBonoJefe.style.display = 'block';
        } else {
            containerBonoJefe.style.display = 'none';

            if (inpBonoMonto) inpBonoMonto.value = '0';
        }
    }



    if (selectTurno && selectHoras) {
        selectTurno.addEventListener('change', () => {

            const textoTurno = selectTurno.options[selectTurno.selectedIndex].text.toLowerCase();


            selectHoras.innerHTML = '';

            let opcionesPermitidas = [];


            if (textoTurno.includes('4x4') || textoTurno.includes('7x7')) {
                opcionesPermitidas = ['12', '24'];
            } else if (textoTurno.includes('5x2')) {
                opcionesPermitidas = ['9', '9.5', '10'];
            } else if (selectTurno.value === "") {
                opcionesPermitidas = ['--'];
            } else {
                opcionesPermitidas = ['8', '7.5'];
            }


            opcionesPermitidas.forEach(hora => {
                const nuevaOpcion = document.createElement('option');
                nuevaOpcion.value = hora === '--' ? '' : hora;
                nuevaOpcion.textContent = hora;
                selectHoras.appendChild(nuevaOpcion);
            });


            calcularDotacion();
        });
    }


    if (selectHoras) selectHoras.addEventListener('change', calcularDotacion);


    if (inputPuestos) {
        inputPuestos.addEventListener('input', function() {

            if (parseFloat(this.value) < 0) this.value = 0;
  
            calcularDotacion();
        });
    }



    function calcularRemuneraciones() {
        if (!inpSueldoBase) return;


        const sueldoBase = parseFloat(inpSueldoBase.value) || 0;

        const factorTexto = (inpFactor.value || "1.4").toString().replace(',', '.');
        let factor = parseFloat(factorTexto) || 1.4;
        const asignacion = parseFloat(inpAsignacion.value) || 0;
        const horasExtras = parseFloat(inpHorasExtras.value) || 0;

        const bonoCant = parseFloat(inpBonoCant.value) || 0;
        const bonoMonto = parseFloat(inpBonoMonto.value) || 0;
        const totalBonoJefe = bonoCant * bonoMonto;

        const turnosCant = parseFloat(inpTurnosCant.value) || 0;
        const turnosMonto = parseFloat(inpTurnosMonto.value) || 0;
        const totalTurnosExtras = turnosCant * turnosMonto;


        const liquido = sueldoBase + asignacion + horasExtras;


        const costoRemuneracion = (sueldoBase * factor) + asignacion + horasExtras;


        const dotacionActual = parseFloat(document.getElementById('txt-dotacion').textContent) || 0;
        const costoTotalRRHH = (costoRemuneracion * dotacionActual) + totalBonoJefe + totalTurnosExtras;


        const formatearCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

        txtLiquido.textContent = formatearCLP.format(liquido);
        txtCostoRem.textContent = formatearCLP.format(costoRemuneracion);
        txtCostoTotalRRHH.textContent = formatearCLP.format(costoTotalRRHH);


        if (typeof window.calcularHorariosYVHH === 'function') {
            window.calcularHorariosYVHH();
        }


        if (typeof window.calcularFinanciero === 'function') {
            window.calcularFinanciero();
        }
    }

    const inputsRemuneracion = [
        inpSueldoBase, inpFactor, inpAsignacion, inpHorasExtras,
        inpBonoCant, inpBonoMonto, inpTurnosCant, inpTurnosMonto
    ];



    inputsRemuneracion.forEach(input => {
        if (input) {
            input.addEventListener('input', function() {

                if (this.type === 'number' && parseFloat(this.value) < 0) {
                    this.value = 0;
                }

                calcularRemuneraciones();
            });
        }
    });



    const inputsExcel = document.querySelectorAll('.input-excel');

    inputsExcel.forEach(input => {

        input.addEventListener('blur', function () {
            let valor = this.value.trim();

            if (valor === "") {
                this.value = "0";
                calcularRemuneraciones();
                return;
            }


            if (valor.startsWith('=')) {
                valor = valor.substring(1);
            }

            try {

                const valorLimpio = valor.replace(/[^0-9+\-*/(). ]/g, '');


                const resultado = eval(valorLimpio);



                if (!isNaN(resultado)) {
   
                    let resultadoFinal = Math.round(resultado);
                    if (resultadoFinal < 0) resultadoFinal = 0;
                    this.value = resultadoFinal;

                }


            } catch (error) {
                console.warn("Fórmula inválida:", valor);

            }

            calcularRemuneraciones();
        });

        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                this.blur();
            }
        });
    });


    window.calcularHorariosYVHH = function () {
        const selectTurno = document.getElementById('modal-turno');
        const selectHoras = document.getElementById('modal-horas');
        const bloqueNocturno = document.getElementById('bloque-nocturno');
        const inputPuestos = document.getElementById('cant-puestos');

        if (!selectTurno || !selectHoras) return;

        const horasTexto = selectHoras.value;
        const horasCant = parseFloat(horasTexto) || 0;
        const puestos = parseFloat(inputPuestos?.value) || 1;
        const textoTurno = selectTurno.options[selectTurno.selectedIndex]?.text.toLowerCase() || "";


        if (horasTexto === '24' && (textoTurno.includes('4x4') || textoTurno.includes('7x7'))) {
            if (bloqueNocturno) bloqueNocturno.style.display = 'flex';
        } else {
            if (bloqueNocturno) bloqueNocturno.style.display = 'none';
        }


        const hEntDia = document.getElementById('rrhh-hora-entrada');
        const hSalDia = document.getElementById('rrhh-hora-salida');
        const hEntNoche = document.getElementById('rrhh-hora-entrada-nocturna');
        const hSalNoche = document.getElementById('rrhh-hora-salida-nocturna');

        if (hEntDia && hSalDia && hEntNoche && hSalNoche) {

            if (horasTexto === '24') {
                hEntNoche.value = hSalDia.value;
                hSalNoche.value = hEntDia.value;
            }
        }


  
        let totalHorasMes = 0;

        if (textoTurno.includes('4x4') || textoTurno.includes('7x7')) {

            totalHorasMes = (puestos * horasCant) * 30.42;
        }
        else if (textoTurno.includes('5x2') || textoTurno.includes('6x1') || textoTurno.includes('6x2')) {

            let diasTrabajo = 5;
            if (textoTurno.includes('6x1') || textoTurno.includes('6x2')) {
                diasTrabajo = 6;
            }

            totalHorasMes = puestos * diasTrabajo * horasCant * 4.345;
        }
        else {

            totalHorasMes = puestos * horasCant * 30;
        }


        const finTotalHoras = document.getElementById('fin-total-horas');
        if (finTotalHoras) finTotalHoras.textContent = Math.round(totalHorasMes) + ' hrs';


        const txtFacturacion = document.getElementById('fin-facturacion');

        const facturacionNum = parseFloat(txtFacturacion?.textContent.replace(/[^0-9,-]+/g, "")) || 0;

        let vhh = 0;
        if (totalHorasMes > 0) {
            vhh = facturacionNum / totalHorasMes;
        }


        const finVHH = document.getElementById('fin-vhh');
        const formatearCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
        if (finVHH) finVHH.textContent = formatearCLP.format(vhh);
    };


    const hEntrada = document.getElementById('rrhh-hora-entrada');
    const hSalida = document.getElementById('rrhh-hora-salida');

    if (hEntrada) hEntrada.addEventListener('change', window.calcularHorariosYVHH);
    if (hSalida) hSalida.addEventListener('change', window.calcularHorariosYVHH);




    const txtFacturacion = document.getElementById('fin-facturacion');
    if (txtFacturacion) {
        const observer = new MutationObserver(() => {
            if (typeof window.calcularHorariosYVHH === 'function') {
                window.calcularHorariosYVHH();
            }
        });

        observer.observe(txtFacturacion, { childList: true, characterData: true, subtree: true });
    }

});