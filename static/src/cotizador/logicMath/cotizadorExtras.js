document.addEventListener('DOMContentLoaded', () => {
    console.log("Módulo Extras, Alimentación y Transporte iniciado");

    const txtTotalExtras = document.getElementById('txt-total-extras');
    const tabExtras = document.getElementById('tab-extras');


    const btnAgregarAlimentacion = document.getElementById('btn-agregar-alimentacion');
    const contenedorAlimentacion = document.getElementById('contenedor-items-alimentacion');
    const btnAgregarTransporte = document.getElementById('btn-agregar-transporte');
    const contenedorTransporte = document.getElementById('contenedor-items-transporte');

    const formatearCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });



if (btnAgregarAlimentacion) {
        btnAgregarAlimentacion.addEventListener('click', () => {
            const fila = document.createElement('div');
            fila.className = 'alimentacion-row';
            fila.style.cssText = 'border-bottom: 1px dashed #334155; margin-bottom: 15px; padding-bottom: 15px;';
            fila.innerHTML = `
                <div style="display: flex; gap: 12px; align-items: flex-end; margin-bottom: 10px;">
                    <div class="input-group" style="flex: 2; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">TIPO DE ALIMENTACIÓN</label>
                        <input type="text" placeholder="Ej: Colación Guardia" class="inp-tipo">
                    </div>
                    <div class="input-group" style="flex: 1; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">VALOR UNITARIO</label>
                        <input type="number" class="calc-precio" value="0">
                    </div>
                    <div class="input-group" style="flex: 1; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">CANT. PORCIONES</label>
                        <input type="text" class="input-excel calc-porciones" value="0" placeholder="Ej: 2*15">
                    </div>
                    <div style="min-width: 90px; text-align: right;">
                        <label style="font-size: 10px; color: #64748b; display: block;">SUBTOTAL</label>
                        <span class="calc-total" style="font-weight: bold; font-size: 16px; color: #10b981;">$0</span>
                    </div>
                    <button type="button" class="btn-eliminar-fila" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 16px; padding-bottom: 5px;" title="Eliminar ítem">🗑️</button>
                </div>
                <div class="input-group" style="margin-bottom: 0;">
                    <label style="font-size: 10px; color: #64748b;">GLOSA / NOTA EXPLICATIVA</label>
                    <input type="text" class="inp-nota-alimentacion" placeholder="Ej: 2 colaciones diarias L-D, turnos día y noche" style="font-size: 12px;">
                </div>
            `;
            contenedorAlimentacion.appendChild(fila);
        });
    }

    if (btnAgregarTransporte) {
        btnAgregarTransporte.addEventListener('click', () => {
            const fila = document.createElement('div');
            fila.className = 'transporte-row';
            fila.style.cssText = 'border-bottom: 1px dashed #334155; margin-bottom: 15px; padding-bottom: 15px;';
            fila.innerHTML = `
                <div style="display: flex; gap: 10px; align-items: flex-end; margin-bottom: 10px;">
                    <div class="input-group" style="flex: 2; margin-bottom: 0; position: relative;">
                        <label style="font-size: 10px; color: #64748b;">ORIGEN</label>
                        <input type="text" placeholder="📍 Buscar dirección..." class="inp-desde" style="font-size: 12px;" autocomplete="off">
                        <div class="autocomplete-results" style="display:none; position:absolute; top:100%; left:0; right:0; background:#1e293b; border:1px solid #334155; z-index:10; max-height:150px; overflow-y:auto; border-radius:4px; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>
                    </div>
                    <div class="input-group" style="flex: 2; margin-bottom: 0; position: relative;">
                        <label style="font-size: 10px; color: #64748b;">DESTINO</label>
                        <input type="text" placeholder="🏁 Buscar dirección..." class="inp-hasta" style="font-size: 12px;" autocomplete="off">
                        <div class="autocomplete-results" style="display:none; position:absolute; top:100%; left:0; right:0; background:#1e293b; border:1px solid #334155; z-index:10; max-height:150px; overflow-y:auto; border-radius:4px; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>
                    </div>
                    <div class="input-group" style="width: 80px; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">KMs</label>
                        <input type="number" class="calc-km" value="0" step="0.1">
                    </div>
                    <button type="button" class="btn-calcular-ruta btn-outline-small" style="margin-bottom: 0; height: 35px; padding: 0 15px; display: flex; align-items: center; gap: 5px;">
                        <span>📍</span> Calcular
                    </button>
                </div>

                <div style="display: flex; gap: 10px; align-items: flex-end;">
                    <div class="input-group" style="width: 80px; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">PASAJEROS</label>
                        <input type="number" class="inp-pasajeros" min="1" value="0" placeholder="0">
                    </div>
                    <div class="input-group" style="flex: 1; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">VEHÍCULO</label>
                        <select class="sel-tipo-transporte" disabled>
                            <option value="">--</option>
                        </select>
                    </div>
                    <div class="input-group" style="width: 90px; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">VALOR KM</label>
                        <input type="number" class="calc-valorkm" value="0">
                    </div>
                    <div class="input-group" style="width: 70px; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">DÍAS</label>
                        <input type="number" class="calc-dias" value="0">
                    </div>
                    <div class="input-group" style="width: 70px; margin-bottom: 0;">
                        <label style="font-size: 10px; color: #64748b;">VUELTAS</label>
                        <input type="number" class="calc-vueltas" value="0">
                    </div>
                    <div style="min-width: 90px; text-align: right;">
                        <label style="font-size: 10px; color: #64748b; display: block;">SUBTOTAL</label>
                        <span class="calc-total" style="font-weight: bold; font-size: 16px; color: #3b82f6;">$0</span>
                    </div>
                    <button type="button" class="btn-eliminar-fila" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 16px; padding-bottom: 5px;" title="Eliminar ítem">🗑️</button>
                </div>

                <div class="mapa-container" style="display: none; margin-top: 15px; border-radius: 8px; overflow: hidden; border: 1px solid #334155; text-align: center; background-color: #1e293b;">
                    <img class="img-mapa" src="" alt="Mapa de la ruta" style="width: 100%; max-height: 250px; object-fit: cover; display: block;">
                </div>
            `;
            contenedorTransporte.appendChild(fila);
        });
    }



    window.calcularExtras = function () {
        let sumaTotalExtras = 0;


        document.querySelectorAll('.extra-row').forEach(fila => {
            const inpPrecio = fila.querySelector('.calc-precio');
            const inpMeses = fila.querySelector('.calc-meses');
            const inpCantidad = fila.querySelector('.calc-cantidad');
            const txtTotalFila = fila.querySelector('.calc-total');


            const pn = window.parseLidermanNum || (v => parseFloat(v) || 0);

            let totalItem = 0;
            if (inpPrecio && inpMeses && inpCantidad) {
                const precio = pn(inpPrecio.value);
                const meses = pn(inpMeses.value);
                const cantidad = pn(inpCantidad.value);
                if (meses > 0) totalItem = (precio / meses) * cantidad;
            }
            totalItem = Math.round(totalItem);
            if (txtTotalFila) txtTotalFila.textContent = formatearCLP.format(totalItem);
            sumaTotalExtras += totalItem;
        });

        document.querySelectorAll('.alimentacion-row').forEach(fila => {
            const inpPrecio = fila.querySelector('.calc-precio');
            const inpPorciones = fila.querySelector('.calc-porciones');
            const txtTotalFila = fila.querySelector('.calc-total');

            const pn = window.parseLidermanNum || (v => parseFloat(v) || 0);
            let totalItem = 0;
            if (inpPrecio && inpPorciones) {
                const precio = pn(inpPrecio.value);
                const porciones = pn(inpPorciones.value);
                totalItem = precio * porciones;
            }
            totalItem = Math.round(totalItem);
            if (txtTotalFila) txtTotalFila.textContent = formatearCLP.format(totalItem);
            sumaTotalExtras += totalItem;
        });


        document.querySelectorAll('.transporte-row').forEach(fila => {
            const inpValorKM = fila.querySelector('.calc-valorkm');
            const inpKM = fila.querySelector('.calc-km');
            const inpDias = fila.querySelector('.calc-dias');
            const inpVueltas = fila.querySelector('.calc-vueltas');
            const selVehiculo = fila.querySelector('.sel-tipo-transporte');
            const txtTotalFila = fila.querySelector('.calc-total');

            const pn = window.parseLidermanNum || (v => parseFloat(v) || 0);

            const pfDecimal = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0;
            let totalItem = 0;
            if (inpValorKM && inpKM && inpDias && inpVueltas && selVehiculo) {
                const valorKM = pn(inpValorKM.value);
                const kms = pfDecimal(inpKM.value);
                const dias = pn(inpDias.value);
                const vueltas = pn(inpVueltas.value);
                const vehiculo = selVehiculo.value;


                let costoPorViaje = valorKM * kms;


                if (costoPorViaje > 0 || kms > 0) {
                    if (vehiculo === 'Sedán' && costoPorViaje < 8000) {
                        costoPorViaje = 8000;
                    } else if (vehiculo === 'Van' && costoPorViaje < 20000) {
                        costoPorViaje = 20000;
                    } else if (vehiculo === 'Minibus' && costoPorViaje < 32000) {
                        costoPorViaje = 32000;
                    }
                }


                totalItem = costoPorViaje * dias * vueltas;
            }

            totalItem = Math.round(totalItem);
            if (txtTotalFila) txtTotalFila.textContent = formatearCLP.format(totalItem);
            sumaTotalExtras += totalItem;
        });


        if (txtTotalExtras) {
            txtTotalExtras.textContent = formatearCLP.format(sumaTotalExtras);
        }


        if (typeof window.calcularFinanciero === 'function') {
            window.calcularFinanciero();
        }
    };


    if (tabExtras) {


        tabExtras.addEventListener('input', (event) => {
            const trg = event.target;


            if (trg.type === 'number' && parseFloat(trg.value) < 0) {
                trg.value = 0;
            }


    
            if (trg.classList.contains('inp-pasajeros')) {
                const fila = trg.closest('.transporte-row');
                const select = fila.querySelector('.sel-tipo-transporte');
                const num = parseInt(trg.value) || 0;

                select.innerHTML = '';
                if (num > 0 && num <= 4) {
                    select.innerHTML = '<option value="Sedán">Sedán</option>';
                    select.disabled = false;
                } else if (num >= 5 && num <= 8) {
                    select.innerHTML = '<option value="Van">Van</option>';
                    select.disabled = false;
                } else if (num >= 9) {
                    select.innerHTML = '<option value="Minibus">Minibus</option>';
                    select.disabled = false;
                } else {
                    select.innerHTML = '<option value="">--</option>';
                    select.disabled = true;
                }
            }


            if (trg.classList.contains('calc-precio') ||
                trg.classList.contains('calc-meses') ||
                trg.classList.contains('calc-cantidad') ||
                trg.classList.contains('calc-porciones') ||
                trg.classList.contains('calc-valorkm') ||
                trg.classList.contains('calc-km') ||
                trg.classList.contains('calc-dias') ||
                trg.classList.contains('calc-vueltas')) {
                window.calcularExtras();
            }
        });


        tabExtras.addEventListener('click', (event) => {
            const btnEliminar = event.target.closest('.btn-eliminar-fila');
            if (btnEliminar) {

                const fila = btnEliminar.closest('.extra-row, .alimentacion-row, .transporte-row');
                if (fila) {
                    fila.remove();
                    window.calcularExtras();
                }
            }
        });


        tabExtras.addEventListener('focusout', (event) => {
            if (event.target.classList.contains('input-excel')) {
                let valor = event.target.value.trim();

                if (valor === "") {
                    event.target.value = "0";
                } else {
                    if (valor.startsWith('=')) valor = valor.substring(1);
                    try {
                        const valorLimpio = valor.replace(/[^0-9+\-*/(). ]/g, '');
                        const resultado = eval(valorLimpio);

                        if (!isNaN(resultado)) {
                            let resultadoFinal = Math.round(resultado);
                            if (resultadoFinal < 0) resultadoFinal = 0;
                            event.target.value = resultadoFinal;
                        }

                    } catch (error) {
                        console.warn("Fórmula inválida:", valor);
                    }
                }
                window.calcularExtras();
            }
        });


        tabExtras.addEventListener('keydown', (event) => {
            if (event.target.classList.contains('input-excel') && event.key === 'Enter') {
                event.target.blur();
            }
        });
    }




    function debounce(func, wait) {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }


    const buscarSugerencias = debounce(async (inputElement) => {
        const query = inputElement.value.trim();
        const cajaResultados = inputElement.nextElementSibling;


        if (query.length < 3) {
            cajaResultados.style.display = 'none';
            return;
        }

        try {
            const res = await fetch('/cotizador/api/buscar-direccion', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ texto: query })
            });
            const data = await res.json();

            if (data.exito && data.resultados.length > 0) {
                cajaResultados.innerHTML = '';


                data.resultados.forEach(lugar => {
                    const opcion = document.createElement('div');
                    opcion.style.cssText = 'padding: 8px 10px; font-size: 11px; color: #cbd5e1; cursor: pointer; border-bottom: 1px solid #334155;';
                    opcion.textContent = lugar.texto;


                    opcion.onmouseover = () => opcion.style.backgroundColor = '#334155';
                    opcion.onmouseout = () => opcion.style.backgroundColor = 'transparent';


                    opcion.onclick = () => {
                        inputElement.value = lugar.texto;
                        cajaResultados.style.display = 'none';
                    };

                    cajaResultados.appendChild(opcion);
                });
                cajaResultados.style.display = 'block';
            } else {
                cajaResultados.style.display = 'none';
            }
        } catch (error) {
            console.error("Error buscando dirección:", error);
        }
    }, 600);


    tabExtras.addEventListener('input', (event) => {
        if (event.target.classList.contains('inp-desde') || event.target.classList.contains('inp-hasta')) {
            buscarSugerencias(event.target);
        }
    });


    document.addEventListener('click', (event) => {
        if (!event.target.classList.contains('inp-desde') && !event.target.classList.contains('inp-hasta')) {
            document.querySelectorAll('.autocomplete-results').forEach(caja => {
                caja.style.display = 'none';
            });
        }
    });




    tabExtras.addEventListener('click', async (event) => {
        const btnCalcular = event.target.closest('.btn-calcular-ruta');
        if (btnCalcular) {
            const fila = btnCalcular.closest('.transporte-row');
            const inpDesde = fila.querySelector('.inp-desde');
            const inpHasta = fila.querySelector('.inp-hasta');
            const inpKm = fila.querySelector('.calc-km');

            if (!inpDesde.value.trim() || !inpHasta.value.trim()) {
                alert("⚠️ Por favor, ingresa una dirección de origen y un destino.");
                return;
            }


            const textoOriginal = btnCalcular.innerHTML;
            btnCalcular.innerHTML = "⏳ Calculando...";
            btnCalcular.disabled = true;

            try {

                const respuesta = await fetch('/cotizador/api/calcular-distancia', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        origen: inpDesde.value,
                        destino: inpHasta.value
                    })
                });

                const data = await respuesta.json();

                if (data.exito) {
  
                    inpKm.value = data.distanciaKm;

                    window.calcularExtras();


                    const contenedorMapa = fila.querySelector('.mapa-container');
                    const imgMapa = fila.querySelector('.img-mapa');
                    if (contenedorMapa && imgMapa && data.mapaUrl) {
                        imgMapa.src = data.mapaUrl;
                        contenedorMapa.style.display = 'block';
                    }

                    btnCalcular.innerHTML = "✅ ¡Listo!";
                    btnCalcular.style.backgroundColor = "#10b981";
                    btnCalcular.style.color = "white";
                    btnCalcular.style.borderColor = "#10b981";

                    setTimeout(() => {
                        btnCalcular.innerHTML = textoOriginal;
                        btnCalcular.style.backgroundColor = "";
                        btnCalcular.style.color = "";
                        btnCalcular.style.borderColor = "";
                    }, 3000);

                } else {
                    alert("❌ Error al calcular: " + data.error);
                    btnCalcular.innerHTML = textoOriginal;
                }
            } catch (error) {
                console.error(error);
                alert("❌ Error de conexión al intentar calcular la ruta.");
                btnCalcular.innerHTML = textoOriginal;
            } finally {
                btnCalcular.disabled = false;
            }
        }
    });

});