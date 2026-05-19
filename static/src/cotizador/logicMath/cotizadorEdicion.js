document.addEventListener('DOMContentLoaded', () => {
    console.log("Modulo Edicion iniciado (rehidratacion para editor embebido)");


    window.rehidratarFormulario = function (linea) {
        if (!linea) return;
        cargarDatosEnModal(linea);
    };


    function cargarDatosEnModal(linea) {
        const d = linea.desglose;

        const sanarPrecio = (p) => {
            let val = parseFloat(p) || 0;
            if (val > 0 && val % 1 !== 0 && val < 1000) val = Math.round(val * 1000);
            return val;
        };

        document.getElementById('inp-nombre-instalacion').value = d.rrhh.instalacion;

        let textoHorario = d.rrhh.horas || "";
        let hEnt = "08:00", hSal = "20:00", hEntN = "20:00", hSalN = "08:00";
        if (textoHorario.includes('y')) {
            let partes = textoHorario.split(' y ');
            if (partes.length === 2) {
                let pDia = partes[0].split(' a ');
                let pNoc = partes[1].split(' a ');
                if (pDia.length === 2) { hEnt = pDia[0].trim(); hSal = pDia[1].trim(); }
                if (pNoc.length === 2) { hEntN = pNoc[0].trim(); hSalN = pNoc[1].trim(); }
            }
        } else {
            let pDia = textoHorario.split(' a ');
            if (pDia.length === 2) { hEnt = pDia[0].trim(); hSal = pDia[1].trim(); }
        }
        document.getElementById('rrhh-hora-entrada').value = hEnt;
        document.getElementById('rrhh-hora-salida').value = hSal;
        document.getElementById('rrhh-hora-entrada-nocturna').value = hEntN;
        document.getElementById('rrhh-hora-salida-nocturna').value = hSalN;

        Array.from(document.getElementById('modal-tipo-servicio').options).forEach((opt, idx) => {
            if (opt.value === d.rrhh.id_tipo_servicio || opt.text === d.rrhh.tipo_servicio_texto) {
                document.getElementById('modal-tipo-servicio').selectedIndex = idx;
            }
        });


        const selTurno = document.getElementById('modal-turno');
        if (selTurno) {
            Array.from(selTurno.options).forEach((opt, idx) => {
                if (opt.value === d.rrhh.id_turno || opt.text === d.rrhh.turno_texto) selTurno.selectedIndex = idx;
            });
            selTurno.dispatchEvent(new Event('change')); 
        }


        setTimeout(() => {
            const selHoras = document.getElementById('modal-horas');
            if (selHoras) {
                selHoras.value = d.rrhh.horas_cant || '12';
                selHoras.dispatchEvent(new Event('change')); 
            }

  
            setTimeout(() => {
                const inpPuestos = document.getElementById('cant-puestos');
                if (inpPuestos) {
                    inpPuestos.value = d.rrhh.cantidad_puestos;
                    inpPuestos.dispatchEvent(new Event('input')); 
                }
            }, 50);
        }, 50);

        document.getElementById('inp-sueldo-base').value = sanarPrecio(d.rrhh.remuneracion.sueldo_base);
        document.getElementById('inp-factor').value = d.rrhh.remuneracion.factor_carga;
        document.getElementById('inp-asignacion').value = sanarPrecio(d.rrhh.remuneracion.asignacion);
        document.getElementById('inp-horas-extras').value = sanarPrecio(d.rrhh.remuneracion.horas_extras);
        document.getElementById('inp-bono-cant').value = d.rrhh.remuneracion.bono_jefe_cant;
        document.getElementById('inp-bono-monto').value = sanarPrecio(d.rrhh.remuneracion.bono_jefe_monto);
        document.getElementById('inp-turnos-cant').value = d.rrhh.remuneracion.turnos_extras_cant;
        document.getElementById('inp-turnos-monto').value = sanarPrecio(d.rrhh.remuneracion.turnos_extras_monto);


        window._tempUniformeData = null;

        if (d.logistica && d.logistica.items) {
            d.logistica.items.forEach(itemG => {
                if (itemG.nombre && itemG.nombre.toLowerCase().startsWith('uniforme')) {

                    const selTipoTmp = document.getElementById('sel-tipo-uniforme');
                    const rowUni = selTipoTmp ? selTipoTmp.closest('.logistica-row') : null;
                    if (rowUni) {
                        const checkUni = rowUni.querySelector('.calc-check');
                        if (checkUni) {
                            checkUni.checked = true;
                            const content = rowUni.closest('.toggle-row')?.querySelector('.toggle-content');
                            if (content) content.classList.remove('hidden-content');
                        }


                        const selTipo = rowUni.querySelector('#sel-tipo-uniforme');
                        let tipoExtraido = itemG.nombre.split(' (')[0].replace('Uniforme', '').trim();
                        if (!['Estándar', 'Táctico', 'Anfitrión'].includes(tipoExtraido)) {
                            tipoExtraido = 'Estándar';
                        }

                        if (selTipo) {
                            selTipo.value = tipoExtraido;

                            selTipo.dispatchEvent(new Event('change'));
                        }


                        const matchDetalle = itemG.nombre.match(/\((.*)\)/);
                        if (matchDetalle && matchDetalle[1]) {
                            const prendasBD = matchDetalle[1].split(',').map(p => p.trim());
                            rowUni.querySelectorAll('.prenda-row').forEach(row => {
                                const chk = row.querySelector('.chk-prenda');
                                if (chk) chk.checked = false;
                            });
                            prendasBD.forEach(prendaBD => {
                                const partes = prendaBD.split('x ');
                                const cant = partes[0].trim();
                                const nombrePrendaBD = partes.slice(1).join('x ').trim();
                                rowUni.querySelectorAll('.prenda-row').forEach(row => {
                                    const divTexto = row.querySelector('div:nth-child(2)');
                                    if (!divTexto) return;
                                    const nombrePuro = (divTexto.childNodes[0]?.textContent || '').trim();
                                    const textoCompleto = divTexto.textContent.trim();
                                    if (nombrePuro === nombrePrendaBD || textoCompleto.includes(nombrePrendaBD)) {
                                        const chk = row.querySelector('.chk-prenda');
                                        const inpCant = row.querySelector('.inp-prenda-cant');
                                        if (chk) chk.checked = true;
                                        if (inpCant) inpCant.value = cant;
                                    }
                                });
                            });
                            if (typeof window.calcularPrecioKitUniformeGlobal === 'function') {
                                setTimeout(() => window.calcularPrecioKitUniformeGlobal(), 30);
                            }
                        }

                        window._tempUniformeData = {
                            precio: sanarPrecio(itemG.precio),
                            meses: itemG.meses || 12,
                            cantidad: itemG.cantidad
                        };
                    }
                }
                else if (itemG.tipo_calculo === 'dinamico') {
                    const btnAg = document.getElementById('btn-agregar-item');
                    if (btnAg) {
                        btnAg.click();
                        const c = document.getElementById('contenedor-items-dinamicos');
                        const ultFila = c ? c.lastElementChild : null;
                        if (ultFila) {

                            const sel = ultFila.querySelector('.sel-dinamico-epp');
                            const inpPrecio = ultFila.querySelector('.calc-precio');
                            const inpMeses = ultFila.querySelector('.calc-meses');
                            const inpCant = ultFila.querySelector('.calc-cantidad');
                            if (sel && itemG.nombre) {
                                const idx = Array.from(sel.options).findIndex(o => o.text === itemG.nombre);
                                if (idx >= 0) {
                                    sel.selectedIndex = idx;
                                } else {

                                    const newOpt = document.createElement('option');
                                    newOpt.text = itemG.nombre;
                                    newOpt.value = sanarPrecio(itemG.precio);
                                    sel.add(newOpt);
                                    sel.value = newOpt.value;
                                }
                            }
                            if (inpPrecio) inpPrecio.value = sanarPrecio(itemG.precio);
                            if (inpMeses) inpMeses.value = itemG.meses;
                            if (inpCant) inpCant.value = itemG.cantidad;
                        }
                    }
                }
                else {
                    document.querySelectorAll('.logistica-row:not(.fila-dinamica)').forEach(row => {
                        let nombreFila = "";
                        if (row.closest('.toggle-row')) {
                            nombreFila = row.querySelector('.checkbox-container')?.textContent.trim() || "";
                        } else {
                            const chkCont = row.querySelector('.checkbox-container');
                            nombreFila = chkCont ? chkCont.textContent.trim() : row.querySelector('label')?.textContent.trim() || "";
                        }

                        if (nombreFila === itemG.nombre) {
                            const checkbox = row.querySelector('.calc-check');
                            if (checkbox) {
                                checkbox.checked = true;
                                const content = row.closest('.toggle-row')?.querySelector('.toggle-content') || row.closest('.toggle-card')?.querySelector('.toggle-content');
                                if (content) content.classList.remove('hidden-content');
                            }

                            const selectEl = row.querySelector('select');
                            if (selectEl && itemG.modelo) {
                                const modeloBuscado = itemG.modelo.trim().toLowerCase();
                                let encontrado = false;
                                for (let i = 0; i < selectEl.options.length; i++) {
                                    if (selectEl.options[i].text.trim().toLowerCase() === modeloBuscado) {
                                        selectEl.selectedIndex = i;
                                        encontrado = true;
                                        break;
                                    }
                                }
                                if (!encontrado) {
                                    const newOpt = document.createElement('option');
                                    newOpt.value = sanarPrecio(itemG.precio);
                                    newOpt.text = itemG.modelo;
                                    selectEl.appendChild(newOpt);
                                    selectEl.value = sanarPrecio(itemG.precio);
                                }
                            }

                            if (row.querySelector('.calc-precio')) row.querySelector('.calc-precio').value = sanarPrecio(itemG.precio);
                            if (row.querySelector('.calc-meses')) row.querySelector('.calc-meses').value = itemG.meses;
                            if (row.querySelector('.calc-cantidad')) {
                                row.querySelector('.calc-cantidad').value = itemG.cantidad;
                                row.querySelector('.calc-cantidad').setAttribute('data-manual', 'true');
                            }
                        }
                    });
                }
            });
        }


        const contExtras = document.getElementById('contenedor-items-extras');
        const contAlim = document.getElementById('contenedor-items-alimentacion');
        const contTrans = document.getElementById('contenedor-items-transporte');
        if (contExtras) contExtras.innerHTML = '';
        if (contAlim) contAlim.innerHTML = '';
        if (contTrans) contTrans.innerHTML = '';


        let itemsExtras = (d.extras && d.extras.extras) || [];
        let itemsAlim = (d.extras && d.extras.alimentacion) || [];
        let itemsTrans = (d.extras && d.extras.transporte) || [];
        const itemsLegacy = (d.extras && d.extras.items) || [];
        if (itemsLegacy.length && !itemsExtras.length && !itemsAlim.length && !itemsTrans.length) {
            itemsLegacy.forEach(it => {
                const n = it.nombre || '';
                if (n.startsWith('Transporte')) {
                    itemsTrans.push(it);
                } else if (n.includes('porciones a $') || n.toLowerCase().startsWith('alimentaci')) {
                    itemsAlim.push(it);
                } else {
                    itemsExtras.push(it);
                }
            });
        }


        if (itemsExtras.length && contExtras) {
            itemsExtras.forEach(extra => {
                const btnExtras = document.getElementById('btn-agregar-extra');
                if (!btnExtras) return;
                btnExtras.click();
                const ultimaFila = contExtras.lastElementChild;
                if (!ultimaFila) return;
                const sel = ultimaFila.querySelector('.sel-dinamico-extra');
                const inpNombre = ultimaFila.querySelector('.inp-nombre');
                const inpPrecio = ultimaFila.querySelector('.calc-precio');
                const inpMeses = ultimaFila.querySelector('.calc-meses');
                const inpCant = ultimaFila.querySelector('.calc-cantidad');
                if (inpNombre) inpNombre.value = extra.nombre || '';
                if (sel && extra.nombre) {
                    const idx = Array.from(sel.options).findIndex(o => o.text === extra.nombre);
                    if (idx >= 0) sel.selectedIndex = idx;
                }
                if (inpPrecio) inpPrecio.value = sanarPrecio(extra.precio);
                if (inpMeses) inpMeses.value = extra.meses || 1;
                if (inpCant) inpCant.value = extra.cantidad || 1;
            });
        }


        if (itemsAlim.length && contAlim) {
            itemsAlim.forEach(extra => {
                const btnAlim = document.getElementById('btn-agregar-alimentacion');
                if (!btnAlim) return;
                btnAlim.click();
                const ultimaFila = contAlim.lastElementChild;
                if (!ultimaFila) return;
                const inpTipo = ultimaFila.querySelector('.inp-tipo');
                const inpPrecio = ultimaFila.querySelector('.calc-precio');
                const inpPorciones = ultimaFila.querySelector('.calc-porciones');
                const inpNota = ultimaFila.querySelector('.inp-nota-alimentacion');
                if (inpTipo) inpTipo.value = extra.nombre || '';
                if (inpPrecio) inpPrecio.value = sanarPrecio(extra.precio);
                if (inpPorciones) inpPorciones.value = extra.cantidad || 0;
                if (inpNota && extra.nota) inpNota.value = extra.nota;
            });
        }


        if (itemsTrans.length && contTrans) {
            itemsTrans.forEach(extra => {
                const btnTrans = document.getElementById('btn-agregar-transporte');
                if (!btnTrans) return;
                btnTrans.click();
                const ultimaFila = contTrans.lastElementChild;
                if (!ultimaFila) return;


                const tieneNuevo = (extra.origen !== undefined || extra.destino !== undefined
                                    || extra.km !== undefined || extra.vehiculo !== undefined);
                if (tieneNuevo) {
                    if (ultimaFila.querySelector('.inp-desde')) ultimaFila.querySelector('.inp-desde').value = extra.origen || '';
                    if (ultimaFila.querySelector('.inp-hasta')) ultimaFila.querySelector('.inp-hasta').value = extra.destino || '';
                    if (ultimaFila.querySelector('.calc-km')) ultimaFila.querySelector('.calc-km').value = extra.km || 0;
                    if (ultimaFila.querySelector('.calc-dias')) ultimaFila.querySelector('.calc-dias').value = extra.dias || 0;
                    if (ultimaFila.querySelector('.calc-vueltas')) ultimaFila.querySelector('.calc-vueltas').value = extra.vueltas || 0;
                    const inpPas = ultimaFila.querySelector('.calc-pasajeros') || ultimaFila.querySelector('.inp-pasajeros');
                    if (inpPas) inpPas.value = extra.pasajeros || 0;
                    if (ultimaFila.querySelector('.calc-valorkm')) ultimaFila.querySelector('.calc-valorkm').value = extra.valor_km || 0;
                    const selVehiculo = ultimaFila.querySelector('.sel-tipo-transporte');
                    if (selVehiculo && extra.vehiculo) {
                        selVehiculo.innerHTML = `<option value="${extra.vehiculo}">${extra.vehiculo}</option>`;
                        selVehiculo.disabled = false;
                    }
                } else if (extra.nombre) {

                    const m = extra.nombre.match(/Transporte\s+(.*?)\s*\((.*?)\s*[kK]m,?\s*(\d+)?/);
                    if (m) {
                        const vehiculo = m[1].trim();
                        if (ultimaFila.querySelector('.calc-km')) ultimaFila.querySelector('.calc-km').value = parseFloat(m[2]) || 0;
                        const selVehiculo = ultimaFila.querySelector('.sel-tipo-transporte');
                        if (selVehiculo) {
                            selVehiculo.innerHTML = `<option value="${vehiculo}">${vehiculo}</option>`;
                            selVehiculo.disabled = false;
                        }
                    }
                }
            });
        }


        if (typeof window.calcularExtras === 'function') {
            setTimeout(() => window.calcularExtras(), 30);
        }


        const pFin = d.financiero?.parametros || {};
        document.getElementById('input-margen').value = pFin.pct_margen || 0;
        document.getElementById('input-multas').value = pFin.pct_multas || 0;
        document.getElementById('input-boleta').value = pFin.pct_boleta || 0;
        document.getElementById('input-gasto-fin').value = pFin.pct_gasto_financiero || pFin.pct_gasto_fin || 0;


        let intentosGuardian = 0;
        const guardianId = setInterval(() => {
            if (window._tempUniformeData) {

                const selTipoTmp = document.getElementById('sel-tipo-uniforme');
                const rowUni = selTipoTmp ? selTipoTmp.closest('.logistica-row') : null;
                if (rowUni) {
                    const calcPrecioUni = rowUni.querySelector('.calc-precio');
                    const calcMesesUni = rowUni.querySelector('.calc-meses');
                    const calcCantUni = rowUni.querySelector('.calc-cantidad');

                    if (calcPrecioUni) calcPrecioUni.value = window._tempUniformeData.precio;
                    if (calcMesesUni) calcMesesUni.value = window._tempUniformeData.meses;
                    if (calcCantUni) calcCantUni.value = window._tempUniformeData.cantidad;
                }
            }

 
            if (typeof window.calcularDotacion === 'function') window.calcularDotacion();
            if (typeof window.calcularRemuneraciones === 'function') window.calcularRemuneraciones();
            if (typeof window.calcularLogistica === 'function') window.calcularLogistica();
            if (typeof window.calcularExtras === 'function') window.calcularExtras();
            if (typeof window.calcularFinanciero === 'function') window.calcularFinanciero();

            intentosGuardian++;
            if (intentosGuardian >= 6) { 
                clearInterval(guardianId);
                window._tempUniformeData = null; 
            }
        }, 200);
    }




    function _rehidratarAlimentacionLegacy(extra) {
        const btnAlim = document.getElementById('btn-agregar-alimentacion');
        if (btnAlim) btnAlim.click();
        const filas = document.querySelectorAll('.alimentacion-row');
        const ultimaFila = filas[filas.length - 1];
        if (!ultimaFila) return;

        let notaExtraida = "";
        let textoParaProcesar = extra.nombre;

        if (extra.nombre.includes(' - Glosa: ')) {
            const partes = extra.nombre.split(' - Glosa: ');
            textoParaProcesar = partes[0];
            notaExtraida = partes[1] || "";
        }

        let tipoLimpio = textoParaProcesar.split('(')[0].trim();
        let porciones = "1";
        let precioUn = extra.precio;
        const match = textoParaProcesar.match(/\((.*?)\)/);
        if (match && match[1]) {
            const partes = match[1].split(' porciones a $');
            if (partes.length === 2) {
                porciones = partes[0].trim();
                precioUn = partes[1].trim();
            }
        }

        try {
            ultimaFila.querySelector('.inp-tipo').value = tipoLimpio;
            ultimaFila.querySelector('.calc-precio').value = precioUn;
            ultimaFila.querySelector('.calc-porciones').value = porciones;
            const inpNota = ultimaFila.querySelector('.inp-nota-alimentacion');
            if (inpNota) inpNota.value = notaExtraida;
        } catch (e) { console.error('Rehidratando alimentacion legacy:', e); }
    }

    function _parsearTransporteDeNombre(ultimaFila, extra) {
        try {
            const nombreExtra = extra.nombre || '';
            const vehiculoMatch = nombreExtra.match(/Transporte (.*?) \(/);
            const vehiculo = vehiculoMatch ? vehiculoMatch[1].trim() : 'Sedán';

            let kms = "0", pasajeros = "0";
            const parentesisMatch = nombreExtra.match(/\((.*?)\):/);
            if (parentesisMatch && parentesisMatch[1]) {
                const contenido = parentesisMatch[1];
                if (contenido.includes(',')) {
                    const partes = contenido.split(',');
                    kms = partes[0].replace('km', '').trim();
                    pasajeros = partes[1].replace('Pasajeros', '').trim();
                } else {
                    kms = contenido.replace('km', '').trim();
                }
            }

            let origen = "", destino = "", dias = "0", vueltas = "0";
            const infoIndex = nombreExtra.indexOf(':');
            if (infoIndex !== -1) {
                const routeAndStats = nombreExtra.substring(infoIndex + 1).trim();
                const lastDashIndex = routeAndStats.lastIndexOf(' - ');
                if (lastDashIndex !== -1) {
                    const route = routeAndStats.substring(0, lastDashIndex).trim();
                    const stats = routeAndStats.substring(lastDashIndex + 3).trim();
                    const lugares = route.split('->');
                    if (lugares.length >= 2) {
                        origen = lugares[0].trim();
                        destino = lugares.slice(1).join('->').trim();
                    }
                    const statsParts = stats.split(',');
                    if (statsParts.length >= 2) {
                        dias = statsParts[0].replace(/Dias/gi, '').trim();
                        vueltas = statsParts[1].replace(/Vueltas/gi, '').trim();
                    }
                }
            }

            if (ultimaFila.querySelector('.inp-desde')) ultimaFila.querySelector('.inp-desde').value = origen;
            if (ultimaFila.querySelector('.inp-hasta')) ultimaFila.querySelector('.inp-hasta').value = destino;
            if (ultimaFila.querySelector('.calc-km')) ultimaFila.querySelector('.calc-km').value = kms;
            const inpPasajeros = ultimaFila.querySelector('.calc-pasajeros') || ultimaFila.querySelector('.inp-pasajeros');
            if (inpPasajeros) inpPasajeros.value = pasajeros;
            if (ultimaFila.querySelector('.calc-dias')) ultimaFila.querySelector('.calc-dias').value = dias;
            if (ultimaFila.querySelector('.calc-vueltas')) ultimaFila.querySelector('.calc-vueltas').value = vueltas;
            const selVehiculo = ultimaFila.querySelector('.sel-tipo-transporte');
            if (selVehiculo) {
                selVehiculo.innerHTML = `<option value="${vehiculo}">${vehiculo}</option>`;
                selVehiculo.disabled = false;
            }
            let valorTotal = typeof extra.precio === 'string'
                ? parseFloat(extra.precio.replace(/[^0-9.-]+/g, ""))
                : extra.precio;
            if (isNaN(valorTotal)) valorTotal = 0;
            const inpValorKM = ultimaFila.querySelector('.calc-valorkm');
            if (inpValorKM && dias > 0 && vueltas > 0 && kms > 0) {
                inpValorKM.value = Math.round((valorTotal / (dias * vueltas)) / kms);
            }
        } catch (e) {
            console.error("Error parseando transporte legacy:", e);
        }
    }

});