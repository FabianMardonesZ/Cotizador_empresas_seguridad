document.addEventListener('DOMContentLoaded', () => {
    console.log("Modulo Carrito y Memoria iniciado (Layout embebido sidebar+editor)");

    let lineasCotizacion = JSON.parse(localStorage.getItem('liderman_cotizacion')) || [];

    const listaInstalaciones = document.getElementById('lista-instalaciones');
    const instalacionesVacio = document.getElementById('instalaciones-vacio');
    const vistaResumen = document.getElementById('vista-resumen');
    const vistaEditor = document.getElementById('vista-editor');
    const panelContenido = document.getElementById('panel-editor-contenido');


    (function moverTabsAlPanel() {
        const template = document.getElementById('modal-cotizador-template');
        if (template && panelContenido && !panelContenido.dataset.moved) {
            while (template.firstChild) {
                panelContenido.appendChild(template.firstChild);
            }
            panelContenido.dataset.moved = '1';
            template.remove();
        }
    })();


    function esLineaCompleta(linea) {
        const rrhh = linea?.desglose?.rrhh;
        if (!rrhh) return false;
        return !!(
            (rrhh.instalacion || '').trim() &&
            rrhh.id_tipo_servicio &&
            rrhh.id_turno &&
            (parseFloat(rrhh.dotacion) || 0) >= 1
        );
    }

    function actualizarHeader() {
        try {
            const elNum = document.getElementById('header-cot-numero');
            const elCliente = document.getElementById('resumen-cliente-nombre');
            let numero = null;
            try { numero = window.LidermanAutoguardado?.numeroActual?.() || null; } catch (e) {}
            if (!numero) numero = sessionStorage.getItem('editando_cot');
            if (!numero) numero = new URLSearchParams(window.location.search).get('editar');
            if (elNum) elNum.textContent = numero ? `N° ${numero}` : 'Nueva Cotización';

            if (elCliente) {
                try {
                    const cli = JSON.parse(localStorage.getItem('liderman_cliente_temp') || '{}') || {};
                    elCliente.textContent = cli.razon_social || 'Sin cliente';
                } catch (e) { elCliente.textContent = 'Sin cliente'; }
            }
        } catch (err) {
            console.warn('[actualizarHeader] omitido:', err);
        }
    }
    window.actualizarHeaderCotizador = actualizarHeader;


    window.renderizarLineas = function () {
        if (!listaInstalaciones || !instalacionesVacio) return;

        listaInstalaciones.innerHTML = '';

        if (lineasCotizacion.length === 0) {
            instalacionesVacio.style.display = '';
        } else {
            instalacionesVacio.style.display = 'none';

            const esReadOnly = (sessionStorage.getItem('cotizacion_state') || 'borrador') !== 'borrador';

            lineasCotizacion.forEach(linea => {
                const completa = esLineaCompleta(linea);
                const warning = completa ? '' : '<span class="instalacion-card-warning" title="Servicio incompleto">⚠️</span>';
                const factNum = parseFloat((linea.facturacionNeta || '0').toString().replace(/[^0-9,-]+/g, '')) || 0;
                const factFmt = factNum > 0 ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(factNum) : '—';

                const botonesAccion = esReadOnly
                    ? `<button class="btn-card-accion editar" data-editar-id="${linea.id}" title="Ver detalle">👁️</button>`
                    : `<button class="btn-card-accion editar" data-editar-id="${linea.id}" title="Editar servicio">✏️</button>
                       <button class="btn-card-accion eliminar" data-eliminar-id="${linea.id}" title="Eliminar">🗑️</button>`;

                const html = `
                    <div class="instalacion-card ${completa ? '' : 'incompleta'}" data-id="${linea.id}">
                        <div class="instalacion-card-info">
                            <p class="instalacion-card-titulo">🏢 ${escapeHTML(linea.instalacion || 'Sin nombre')} ${warning}</p>
                            <div class="instalacion-card-meta">
                                <span>🛡️ ${escapeHTML(linea.tipoServicio || 'Servicio sin definir')}</span>
                                <span>👥 Dotación: ${linea.dotacion || 0} personas</span>
                            </div>
                        </div>
                        <div class="instalacion-card-facturacion">
                            <p class="label">Facturación Neta Mensual</p>
                            <div class="valor">${factFmt}</div>
                        </div>
                        <div class="instalacion-card-acciones">
                            ${botonesAccion}
                        </div>
                    </div>
                `;
                listaInstalaciones.insertAdjacentHTML('beforeend', html);
            });
        }


        const parseCLP = (txt) => {
            const s = (txt || '').toString();
            const partes = s.replace(/[^0-9,-]/g, '').split(',');
            const entero = partes[0].replace(/-/g, '');
            const decimal = partes[1] || '';
            const signo = s.trim().startsWith('-') ? -1 : 1;
            const num = parseFloat(entero + (decimal ? '.' + decimal : ''));
            return isFinite(num) ? signo * num : 0;
        };

        let totalPersonas = 0, totalHoras = 0, sumaVhh = 0, sumaMargen = 0, sumaMultas = 0, totalFacturacionNum = 0;
        const numLineas = lineasCotizacion.length;
        lineasCotizacion.forEach(linea => {
            totalPersonas += parseFloat(linea.dotacion) || 0;
            totalHoras += parseFloat(linea.desglose?.rrhh?.total_horas_mes) || 0;
            sumaVhh += parseFloat(linea.desglose?.rrhh?.vhh) || 0;
            sumaMargen += parseFloat(linea.desglose?.financiero?.parametros?.pct_margen) || 0;
            sumaMultas += parseFloat(linea.desglose?.financiero?.parametros?.pct_multas) || 0;
            totalFacturacionNum += parseCLP(linea.facturacionNeta);
        });
        const vhhPromedio = totalHoras > 0 ? (totalFacturacionNum / totalHoras) : 0;
        const margenPromedio = numLineas > 0 ? (sumaMargen / numLineas) : 0;
        const multasPromedio = numLineas > 0 ? (sumaMultas / numLineas) : 0;
        const costoPorGuardia = totalPersonas > 0 ? (totalFacturacionNum / totalPersonas) : 0;
        const fmtCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

        const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        setText('global-personas', totalPersonas);
        setText('global-horas', Math.round(totalHoras) + ' hrs');
        setText('global-vhh', fmtCLP.format(vhhPromedio));
        setText('global-margen', margenPromedio.toFixed(1) + ' %');
        setText('global-multas', multasPromedio.toFixed(1) + ' %');
        setText('global-costo-guardia', fmtCLP.format(costoPorGuardia));
        setText('global-facturacion-total', fmtCLP.format(totalFacturacionNum));

        actualizarHeader();
    };

    function escapeHTML(s) {
        return (s || '').toString()
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    window.renderizarLineas();


    const getVal = (id) => document.getElementById(id)?.value || "";
    const getText = (id) => document.getElementById(id)?.textContent || "";
    const getNum = (id) => parseFloat(document.getElementById(id)?.value) || 0;


    window.capturarLineaDelEditor = function () {
        try {
        const selectServicio = document.getElementById('modal-tipo-servicio');
        const selectTurno = document.getElementById('modal-turno');


        const safeText = (id) => {
            try { return (document.getElementById(id)?.textContent || '').trim(); }
            catch (e) { return ''; }
        };
        const safeVal = (id) => {
            try { return document.getElementById(id)?.value || ''; }
            catch (e) { return ''; }
        };
        const safeNum = (id) => {
            const v = parseFloat(safeVal(id));
            return isFinite(v) ? v : 0;
        };
        const safeNumFromText = (id) => {

            const txt = safeText(id);
            const partes = txt.replace(/[^0-9,-]/g, '').split(',');
            const entero = partes[0].replace(/-/g, ''); 
            const decimal = partes[1] || '';
            const signo = txt.trim().startsWith('-') ? -1 : 1;
            const num = parseFloat(entero + (decimal ? '.' + decimal : ''));
            return isFinite(num) ? signo * num : 0;
        };


        const parseInputNum = (v) => {
            if (v === undefined || v === null || v === '') return 0;
            const s = String(v).replace(/\./g, '').replace(',', '.');
            const n = parseFloat(s);
            return isFinite(n) ? n : 0;
        };

        const parseCLP = (v) => {
            if (typeof v !== 'string') v = String(v ?? '');
            const partes = v.replace(/[^0-9,-]/g, '').split(',');
            const entero = partes[0].replace(/-/g, '');
            const decimal = partes[1] || '';
            const signo = v.trim().startsWith('-') ? -1 : 1;
            const num = parseFloat(entero + (decimal ? '.' + decimal : ''));
            return isFinite(num) ? signo * num : 0;
        };

        const horaEntrada = safeVal('rrhh-hora-entrada') || "08:00";
        const horaSalida = safeVal('rrhh-hora-salida') || "20:00";
        const horaEntradaNoct = safeVal('rrhh-hora-entrada-nocturna') || "20:00";
        const horaSalidaNoct = safeVal('rrhh-hora-salida-nocturna') || "08:00";
        const horasCant = safeVal('modal-horas');

        let textoHorarioSugerido = `${horaEntrada} a ${horaSalida}`;
        if (horasCant === '24') {
            textoHorarioSugerido = `${horaEntrada} a ${horaSalida} y ${horaEntradaNoct} a ${horaSalidaNoct}`;
        }

        const totalHorasNum = safeNumFromText('fin-total-horas');
        const vhhNum = safeNumFromText('fin-vhh');

        const detalleRRHH = {
            instalacion: safeVal('inp-nombre-instalacion'),
            id_tipo_servicio: safeVal('modal-tipo-servicio'),
            tipo_servicio_texto: (selectServicio && selectServicio.selectedIndex >= 0)
                ? (selectServicio.options[selectServicio.selectedIndex]?.text || "") : "",
            id_turno: safeVal('modal-turno'),
            turno_texto: (selectTurno && selectTurno.selectedIndex >= 0)
                ? (selectTurno.options[selectTurno.selectedIndex]?.text || "") : "",
            horas_cant: horasCant,
            horas: textoHorarioSugerido,
            total_horas_mes: totalHorasNum,
            vhh: vhhNum,
            cantidad_puestos: safeNum('cant-puestos'),
            dotacion: safeNumFromText('txt-dotacion'),
            remuneracion: {
                sueldo_base: safeVal('inp-sueldo-base'),
                factor_carga: safeNum('inp-factor'),
                asignacion: safeVal('inp-asignacion'),
                horas_extras: safeVal('inp-horas-extras'),
                bono_jefe_cant: safeNum('inp-bono-cant'),
                bono_jefe_monto: safeVal('inp-bono-monto'),
                turnos_extras_cant: safeNum('inp-turnos-cant'),
                turnos_extras_monto: safeVal('inp-turnos-monto'),
                liquido: safeText('txt-liquido'),
                costo_remuneracion: safeText('txt-costo-rem'),
                costo_total: safeText('txt-costo-total-rrhh')
            }
        };

        const detalleLogistica = { items: [], total_mensual: safeText('txt-total-logistica') };
        document.querySelectorAll('.logistica-row').forEach(row => {
            try {
                const checkbox = row.querySelector('.calc-check');
                if (checkbox && !checkbox.checked) return;

                let nombreItem = "";
                const selectEl = row.querySelector('select');
                if (row.classList.contains('fila-dinamica')) {
                    const inputDinamico = row.querySelector('.inp-dinamico-nombre');
                    if (inputDinamico) {
                        nombreItem = inputDinamico.value.trim() || "Item Dinamico";
                    } else {
                        nombreItem = (selectEl && selectEl.selectedIndex >= 0) ? selectEl.options[selectEl.selectedIndex].text : "Item Dinamico";
                    }
                } else if (row.closest('.toggle-row')) {
                    nombreItem = row.querySelector('.checkbox-container')?.textContent.trim() || "";
                } else {
                    const checkContainer = row.querySelector('.checkbox-container');
                    nombreItem = checkContainer ? checkContainer.textContent.trim() : row.querySelector('label')?.textContent.trim() || "";
                }

                const selUniforme = row.querySelector('#sel-tipo-uniforme');
                if (selUniforme) {
                    const prendasMarcadas = [];
                    row.querySelectorAll('.prenda-row').forEach(prendaFila => {
                        try {
                            const chkPrenda = prendaFila.querySelector('.chk-prenda');
                            if (chkPrenda && chkPrenda.checked) {
                                const divTexto = prendaFila.querySelector('div:nth-child(2)');
                                const nombrePrenda = divTexto?.childNodes[0]?.textContent?.trim() || '';
                                const cantPrenda = prendaFila.querySelector('.inp-prenda-cant')?.value || '1';
                                prendasMarcadas.push(`${cantPrenda}x ${nombrePrenda}`);
                            }
                        } catch (eP) {  }
                    });
                    const tipoUniformeVal = (selUniforme.selectedIndex >= 0) ? selUniforme.value : 'Estandar';
                    nombreItem = prendasMarcadas.length > 0
                        ? `Uniforme ${tipoUniformeVal} (${prendasMarcadas.join(', ')})`
                        : `Uniforme ${tipoUniformeVal}`;
                }

                const modelo = (selectEl && selectEl.selectedIndex >= 0 && !row.classList.contains('fila-dinamica')) ? selectEl.options[selectEl.selectedIndex].text : null;

                detalleLogistica.items.push({
                    tipo_calculo: row.getAttribute('data-tipo'),
                    nombre: nombreItem,
                    modelo: modelo,

                    precio: parseInputNum(row.querySelector('.calc-precio')?.value),
                    meses: parseInputNum(row.querySelector('.calc-meses')?.value),
                    cantidad: parseInputNum(row.querySelector('.calc-cantidad')?.value),
                    subtotal_mensual: row.querySelector('.calc-total')?.textContent || "$0"
                });
            } catch (eRow) {
                console.warn('[capturarLineaDelEditor] fila logistica omitida:', eRow);
            }
        });


        const capturarExtrasGenericos = () => {
            const items = [];
            document.querySelectorAll('#contenedor-items-extras .extra-row').forEach(row => {
                try {
                    const inpOculto = row.querySelector('.inp-nombre');
                    const sel = row.querySelector('.sel-dinamico-extra');
                    let nombre = inpOculto?.value || '';
                    if (!nombre && sel && sel.selectedIndex >= 0) {
                        nombre = sel.options[sel.selectedIndex]?.text || '';
                    }
                    const precio = parseInputNum(row.querySelector('.calc-precio')?.value);
                    const meses = parseInputNum(row.querySelector('.calc-meses')?.value) || 1;
                    const cantidad = parseInputNum(row.querySelector('.calc-cantidad')?.value) || 1;
                    const subtotal = row.querySelector('.calc-total')?.textContent || '$ 0';
                    if (nombre || precio) {
                        items.push({ nombre, precio, meses, cantidad, subtotal });
                    }
                } catch (e) {  }
            });
            return items;
        };

        const capturarAlimentacion = () => {
            const items = [];
            document.querySelectorAll('#contenedor-items-alimentacion .alimentacion-row').forEach(row => {
                try {
                    const nombre = row.querySelector('.inp-tipo')?.value || '';
                    const precio = parseInputNum(row.querySelector('.calc-precio')?.value);
                    const cantidad = parseInputNum(row.querySelector('.calc-porciones')?.value);
                    const nota = row.querySelector('.inp-nota-alimentacion')?.value || '';
                    const subtotal = row.querySelector('.calc-total')?.textContent || '$ 0';
                    if (nombre || precio || cantidad) {
                        items.push({ nombre, precio, cantidad, nota, subtotal });
                    }
                } catch (e) { }
            });
            return items;
        };

        const capturarTransporte = () => {
            const items = [];
            document.querySelectorAll('#contenedor-items-transporte .transporte-row').forEach(row => {
                try {
                    const selVehiculo = row.querySelector('.sel-tipo-transporte');
                    const vehiculo = selVehiculo && selVehiculo.selectedIndex >= 0
                        ? selVehiculo.options[selVehiculo.selectedIndex]?.text : '';
                    const origen = row.querySelector('.inp-desde')?.value || '';
                    const destino = row.querySelector('.inp-hasta')?.value || '';

                    const km = parseFloat(String(row.querySelector('.calc-km')?.value || '').replace(',', '.')) || 0;
                    const dias = parseInputNum(row.querySelector('.calc-dias')?.value);
                    const vueltas = parseInputNum(row.querySelector('.calc-vueltas')?.value);
                    const pasajeros = parseInputNum((row.querySelector('.calc-pasajeros') || row.querySelector('.inp-pasajeros'))?.value);
                    const valor_km = parseInputNum(row.querySelector('.calc-valorkm')?.value);

                    const precio = parseCLP(row.querySelector('.calc-total')?.textContent);
                    const subtotal = row.querySelector('.calc-total')?.textContent || '$ 0';
                    const nombre = `Transporte ${vehiculo} (${km}km, ${pasajeros} Pasajeros): ${origen}->${destino} - ${dias} Dias, ${vueltas} Vueltas`;
                    if (origen || destino || km) {
                        items.push({
                            nombre, vehiculo, origen, destino,
                            km, dias, vueltas, pasajeros, valor_km,
                            precio, subtotal,
                        });
                    }
                } catch (e) {  }
            });
            return items;
        };

        const detalleExtras = {
            extras: capturarExtrasGenericos(),
            alimentacion: capturarAlimentacion(),
            transporte: capturarTransporte(),
            total_extras: safeText('txt-total-extras'),
            total_alimentacion: safeText('txt-total-alimentacion'),
            total_transporte: safeText('txt-total-transporte')
        };

        const detalleFinanciero = {
            parametros: {
                pct_margen: safeNum('input-margen'),
                pct_multas: safeNum('input-multas'),
                pct_boleta: safeNum('input-boleta'),
                pct_gasto_fin: safeNum('input-gasto-fin')
            },
            resumen: {
                monto_multas: safeText('fin-monto-multas'),
                monto_gasto_financiero: safeText('fin-monto-gasto'),
                costo_base_total: safeText('fin-base-total'),
                costo_real_total: safeText('fin-real-total'),
                facturacion_final_neta: safeText('fin-facturacion')
            }
        };

        return {
            id: null,
            instalacion: detalleRRHH.instalacion || "Instalacion sin nombre",
            tipoServicio: detalleRRHH.tipo_servicio_texto || "Servicio Generico",
            dotacion: detalleRRHH.dotacion,
            facturacionNeta: detalleFinanciero.resumen.facturacion_final_neta || '$0',
            costoRealTotal: detalleFinanciero.resumen.costo_real_total || '$0',
            desglose: {
                rrhh: detalleRRHH,
                logistica: detalleLogistica,
                extras: detalleExtras,
                financiero: detalleFinanciero
            }
        };
        } catch (errGlobal) {
            console.error('[capturarLineaDelEditor] error global, retornando null:', errGlobal);
            return null;
        }
    };


    let timerPersistirLinea = null;
    window.persistirLineaActiva = function () {
        try {
            const activaId = window.lineaActivaId || sessionStorage.getItem('linea_activa_id');
            if (!activaId) return;
            const idx = lineasCotizacion.findIndex(l => l.id === activaId);
            if (idx === -1) return;

            const capturada = window.capturarLineaDelEditor();
            if (!capturada) return;
            capturada.id = activaId;
            lineasCotizacion[idx] = capturada;
            localStorage.setItem('liderman_cotizacion', JSON.stringify(lineasCotizacion));
            window.renderizarLineas();
        } catch (err) {
            console.error('[persistirLineaActiva] error capturando, se omite este ciclo:', err);

        }
    };

    function persistirDebounced() {
        clearTimeout(timerPersistirLinea);
        timerPersistirLinea = setTimeout(window.persistirLineaActiva, 300);
    }


    const vistaEditorEl = document.getElementById('vista-editor');
    if (vistaEditorEl) {
        vistaEditorEl.addEventListener('input', persistirDebounced);
        vistaEditorEl.addEventListener('change', persistirDebounced);

        vistaEditorEl.addEventListener('click', (e) => {
            const t = e.target;
            if (!t || !t.closest) return;
            const esAgregar = t.closest(
                '#btn-agregar-extra, #btn-agregar-alimentacion, ' +
                '#btn-agregar-transporte, #btn-agregar-item'
            );
            const esEliminar = t.closest('.btn-eliminar-fila, .btn-delete, .btn-delete-extra');
            if (esAgregar || esEliminar) {
                persistirDebounced();
            }
        });
    }


    if (listaInstalaciones) {
        listaInstalaciones.addEventListener('click', (e) => {
            const btnEliminar = e.target.closest('.btn-card-accion.eliminar');
            if (btnEliminar) {
                const id = btnEliminar.getAttribute('data-eliminar-id');
                eliminarLinea(id);
                return;
            }
            const btnEditar = e.target.closest('.btn-card-accion.editar');
            if (btnEditar) {
                const id = btnEditar.getAttribute('data-editar-id');
                activarLinea(id);
                return;
            }

            const card = e.target.closest('.instalacion-card');
            if (card) {
                activarLinea(card.getAttribute('data-id'));
            }
        });
    }

    function activarLinea(id) {
        const linea = lineasCotizacion.find(l => l.id === id);
        if (!linea) return;
        window.lineaActivaId = id;
        sessionStorage.setItem('linea_activa_id', id);


        if (vistaResumen) vistaResumen.classList.add('hidden');
        if (vistaEditor) vistaEditor.classList.remove('hidden');


        const elTitulo = document.getElementById('editor-titulo-instalacion');
        if (elTitulo) elTitulo.textContent = linea.instalacion || 'Sin nombre';


        if (typeof window.rehidratarFormulario === 'function') {
            window.rehidratarFormulario(linea);
        }
    }
    window.activarLinea = activarLinea;


    const btnVolver = document.getElementById('btn-volver-resumen');
    if (btnVolver) {
        btnVolver.addEventListener('click', volverAResumen);
    }
    function volverAResumen() {
        try {

            if (window.LidermanAutoguardado?.estaSucio?.()) {
                try { window.LidermanAutoguardado.forzarAhora(); } catch (e) { console.warn('flush forzado fallo:', e); }
            }
            window.lineaActivaId = null;
            sessionStorage.removeItem('linea_activa_id');
            if (vistaEditor) vistaEditor.classList.add('hidden');
            if (vistaResumen) vistaResumen.classList.remove('hidden');
            window.renderizarLineas();
        } catch (err) {
            console.error('[volverAResumen] error:', err);

            if (vistaEditor) vistaEditor.classList.add('hidden');
            if (vistaResumen) vistaResumen.classList.remove('hidden');
        }
    }
    window.volverAResumen = volverAResumen;

    function eliminarLinea(id) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                title: 'Eliminar servicio?',
                text: 'Se eliminara este servicio del cotizador.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#ef4444',
                cancelButtonColor: '#475569',
                confirmButtonText: 'Si, eliminar',
                cancelButtonText: 'Cancelar',
                background: '#1e293b',
                color: '#fff',
                reverseButtons: true,
            }).then(r => {
                if (r.isConfirmed) doEliminar(id);
            });
        } else if (confirm('Eliminar servicio?')) {
            doEliminar(id);
        }
    }

    function doEliminar(id) {
        lineasCotizacion = lineasCotizacion.filter(l => l.id !== id);
        localStorage.setItem('liderman_cotizacion', JSON.stringify(lineasCotizacion));
        if (window.lineaActivaId === id) {
            window.lineaActivaId = null;
            sessionStorage.removeItem('linea_activa_id');
        }
        window.renderizarLineas();
    }


    const btnNueva = document.getElementById('btn-nueva-instalacion');
    if (btnNueva) {
        btnNueva.addEventListener('click', async () => {
            let nombre = '';
            if (typeof Swal !== 'undefined') {
                const r = await Swal.fire({
                    title: 'Nuevo servicio',
                    input: 'text',
                    inputLabel: 'Nombre del servicio',
                    inputPlaceholder: 'Ej: Sucursal Las Condes',
                    showCancelButton: true,
                    confirmButtonColor: '#3b82f6',
                    cancelButtonColor: '#475569',
                    confirmButtonText: 'Crear',
                    cancelButtonText: 'Cancelar',
                    background: '#1e293b',
                    color: '#fff',
                    reverseButtons: true,
                    inputValidator: (val) => !val || !val.trim() ? 'Ingresa un nombre' : null,
                });
                if (!r.isConfirmed) return;
                nombre = r.value.trim();
            } else {
                nombre = prompt('Nombre del servicio:');
                if (!nombre) return;
                nombre = nombre.trim();
            }


            const nuevaLinea = {
                id: Date.now().toString(),
                instalacion: nombre,
                tipoServicio: '',
                dotacion: 0,
                facturacionNeta: '$0',
                costoRealTotal: '$0',
                desglose: {
                    rrhh: {
                        instalacion: nombre, id_tipo_servicio: '', id_turno: '',
                        dotacion: 0, cantidad_puestos: 1, horas_cant: '12',
                        remuneracion: { factor_carga: 1.4 }
                    },
                    logistica: { items: [], total_mensual: '$0' },
                    extras: { extras: [], alimentacion: [], transporte: [] },
                    financiero: { parametros: { pct_margen: 10, pct_multas: 1, pct_boleta: 5, pct_gasto_fin: 3 }, resumen: {} }
                }
            };
            lineasCotizacion.push(nuevaLinea);
            localStorage.setItem('liderman_cotizacion', JSON.stringify(lineasCotizacion));


            if (typeof window.resetearModalCotizador === 'function') {
                window.resetearModalCotizador();
            }
            activarLinea(nuevaLinea.id);

            const inpNombre = document.getElementById('inp-nombre-instalacion');
            if (inpNombre) inpNombre.value = nombre;
            window.LidermanAutoguardado?.marcarDirty();
        });
    }



    window.resetearModalCotizador = function () {

        const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        set('inp-nombre-instalacion', '');
        const ts = document.getElementById('modal-tipo-servicio');
        if (ts) ts.selectedIndex = 0;
        const tt = document.getElementById('modal-turno');
        if (tt) tt.selectedIndex = 0;
        set('modal-horas', '12');
        set('cant-puestos', '1');
        set('rrhh-hora-entrada', '08:00');
        set('rrhh-hora-salida', '20:00');
        set('rrhh-hora-entrada-nocturna', '20:00');
        set('rrhh-hora-salida-nocturna', '08:00');
        const bnoc = document.getElementById('bloque-nocturno');
        if (bnoc) bnoc.style.display = 'none';
        set('inp-sueldo-base', '0');
        set('inp-factor', '1.4');
        set('inp-asignacion', '0');
        set('inp-horas-extras', '0');
        set('inp-turnos-cant', '0');
        set('inp-turnos-monto', '0');
        const cbj = document.getElementById('container-bono-jefe');
        if (cbj) cbj.style.display = 'none';
        set('inp-bono-cant', '1');
        set('inp-bono-monto', '0');


        document.querySelectorAll('#tab-logistica .toggle-checkbox').forEach(chk => {
            chk.checked = false;
            const content = chk.closest('.toggle-row')?.querySelector('.toggle-content') || chk.closest('.toggle-card')?.querySelector('.toggle-content');
            if (content) content.classList.add('hidden-content');
        });
        document.querySelectorAll('#tab-logistica .calc-meses, #tab-logistica .calc-cantidad').forEach(inp => {
            inp.value = '0';
            inp.removeAttribute('data-manual');
        });
        const cdl = document.getElementById('contenedor-items-dinamicos');
        if (cdl) cdl.innerHTML = '';


        ['contenedor-items-extras', 'contenedor-items-alimentacion', 'contenedor-items-transporte'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '';
        });


        set('input-margen', '10');
        set('input-multas', '1');
        set('input-boleta', '5');
        set('input-gasto-fin', '3');


        if (typeof window.calcularDotacion === 'function') window.calcularDotacion();
        if (typeof window.calcularRemuneraciones === 'function') window.calcularRemuneraciones();
    };



    const inpRut = document.getElementById('cliente-rut');
    const inpRazon = document.getElementById('cliente-razon');
    const inpRubro = document.getElementById('cliente-rubro');
    const inpDireccion = document.getElementById('cliente-direccion');

    if (inpRut) {

        inpRut.addEventListener('input', (e) => {

            let valor = e.target.value.replace(/[^0-9kK]+/g, '').toUpperCase();

            if (valor.length === 0) {
                e.target.value = '';
                return;
            }


            if (valor.length > 9) {
                valor = valor.slice(0, 9);
            }


            if (valor.length > 1) {
                let cuerpo = valor.slice(0, -1);
                let dv = valor.slice(-1);


                cuerpo = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

                e.target.value = `${cuerpo}-${dv}`;
            } else {
                e.target.value = valor;
            }
        });


        if (inpRazon) {
            const mensajeAlerta = document.createElement('p');
            mensajeAlerta.style.cssText = 'color: #f59e0b; font-size: 11px; margin: 5px 0 0 0; display: none;';
            mensajeAlerta.innerHTML = '⚠️ Cliente ya registrado en la BD. Razón Social bloqueada.';
            inpRut.parentNode.appendChild(mensajeAlerta);

            inpRut.addEventListener('blur', async () => {
                const rutValor = inpRut.value.trim();
                if (!rutValor) return;

                try {

                    const respuesta = await fetch(`/cotizador/api/buscar-cliente/${encodeURIComponent(rutValor)}`);
                    const data = await respuesta.json();

                    if (data.encontrado) {
                        inpRazon.value = data.cliente.razon_social;
                        inpRazon.readOnly = true;
                        inpRazon.style.backgroundColor = '#334155';
                        mensajeAlerta.style.display = 'block';

                        if (inpRubro && data.cliente.rubro) inpRubro.value = data.cliente.rubro;
                        if (inpDireccion && data.cliente.direccion) inpDireccion.value = data.cliente.direccion;
                    } else {
                        inpRazon.readOnly = false;
                        inpRazon.style.backgroundColor = '';
                        mensajeAlerta.style.display = 'none';
                    }
                } catch (error) {
                    console.error("Error buscando el RUT en la BD:", error);
                }
            });
        }
    }








});