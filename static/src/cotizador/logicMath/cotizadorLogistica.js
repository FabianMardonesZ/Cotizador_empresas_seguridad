document.addEventListener('DOMContentLoaded', () => {
    console.log("Módulo Logística iniciado");

    const txtTotalLogistica = document.getElementById('txt-total-logistica');
    const contenedorLogistica = document.getElementById('tab-logistica');
    const btnAgregarItem = document.getElementById('btn-agregar-item');
    const contenedorDinamicos = document.getElementById('contenedor-items-dinamicos');

    const formatearCLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });


    window.calcularLogistica = function () {
        let sumaTotalLogistica = 0;

        const filas = document.querySelectorAll('.logistica-row');

        filas.forEach(fila => {
            const tipoCalculo = fila.getAttribute('data-tipo');
            const txtTotalFila = fila.querySelector('.calc-total');

            const inpPrecio = fila.querySelector('.calc-precio');
            const inpMeses = fila.querySelector('.calc-meses');
            const inpCantidad = fila.querySelector('.calc-cantidad');
            const inpCheck = fila.querySelector('.calc-check');

            let totalItem = 0;
            let aplicarCalculo = true;


            if (inpCheck && !inpCheck.checked) {
                aplicarCalculo = false;
            }

            if (aplicarCalculo && inpPrecio) {

                const pn = window.parseLidermanNum || (v => parseFloat(v) || 0);
                const precio = pn(inpPrecio.value);
                const meses = inpMeses ? pn(inpMeses.value) : 0;

                const cantidad = inpCantidad ? pn(inpCantidad.value) : 0;

                switch (tipoCalculo) {
                    case 'estandar-dotacion':
                    case 'estandar-puestos':
                    case 'opcional-meses':
                    case 'dinamico':

                        if (meses > 0) totalItem = (precio / meses) * cantidad;
                        break;
                    case 'opcional-directo':
                        totalItem = precio * cantidad;
                        break;
                }
            }

            totalItem = Math.round(totalItem);

            if (txtTotalFila) {
                txtTotalFila.textContent = formatearCLP.format(totalItem);
            }

            sumaTotalLogistica += totalItem;
        });

        if (txtTotalLogistica) {
            txtTotalLogistica.textContent = formatearCLP.format(sumaTotalLogistica);
        }

        if (typeof window.calcularFinanciero === 'function') {
            window.calcularFinanciero();
        }
    };



    window.sincronizarCantidadesLogistica = function () {
        const puestosTotales = parseFloat(document.getElementById('cant-puestos')?.value) || 0;
        const dotacionTotal = parseFloat(document.getElementById('txt-dotacion')?.textContent) || 0;
        const sector = document.getElementById('modal-sector')?.value || 'empresa';

        document.querySelectorAll('.logistica-row').forEach(fila => {
            const inpCantidad = fila.querySelector('.calc-cantidad');
            if (!inpCantidad) return;


            if (inpCantidad.getAttribute('data-manual') === 'true') return;

            const tipoCalculo = fila.getAttribute('data-tipo');
            const labelItemElement = fila.querySelector('label') || fila.querySelector('.equip-item select option:checked');
            const nombreItem = labelItemElement ? labelItemElement.textContent.toLowerCase() : '';

            if (tipoCalculo === 'estandar-dotacion') {
  
                if (sector === 'empresa' && (nombreItem.includes('epp') || nombreItem.includes('chaleco'))) {
                    inpCantidad.value = puestosTotales;
                } else {
                    inpCantidad.value = dotacionTotal;
                }
            } else if (tipoCalculo === 'estandar-puestos') {
                inpCantidad.value = puestosTotales;
            }
        });


        if (typeof window.calcularLogistica === 'function') {
            window.calcularLogistica();
        }
    };



    if (contenedorLogistica) {
        contenedorLogistica.addEventListener('input', (event) => {
            const trg = event.target;


            if (trg.type === 'number' && parseFloat(trg.value) < 0) {
                trg.value = 0;
            }



            if (trg.classList.contains('calc-cantidad')) {
                trg.setAttribute('data-manual', 'true');
            }

            if (trg.classList.contains('calc-precio') ||
                trg.classList.contains('calc-meses') ||
                trg.classList.contains('calc-cantidad') ||
                trg.classList.contains('calc-check')) {
                window.calcularLogistica();
            }
        });
    }





    window.renderizarPrendasOdoo = function (tipoSeleccionado) {
        const listaPrendas = document.getElementById('lista-prendas-uniforme');
        if (!listaPrendas) return;
        listaPrendas.innerHTML = ''; 


        const inventarioSeguro = window.inventarioUniformes || [];

        const prendasFiltradas = inventarioSeguro.filter(prenda => {
            if (!prenda.codigo) return false;
            if (tipoSeleccionado === 'Estándar') return prenda.codigo.includes('EST');
            else if (tipoSeleccionado === 'Táctico') return prenda.codigo.includes('TAC');
            else if (tipoSeleccionado === 'Anfitrión' || tipoSeleccionado === 'Anfitrion') return prenda.codigo.includes('ANF');
            return false;
        });


        prendasFiltradas.forEach((prenda, index) => {
            let cantDefecto = 1;
            const nombreMin = prenda.nombre.toLowerCase();
            if (nombreMin.includes('camisa') || nombreMin.includes('pantalón') || nombreMin.includes('pantalon')) {
                cantDefecto = 2;
            }

            const html = `
                <div class="prenda-row" style="display: flex; gap: 10px; align-items: center; background: #1e293b; padding: 8px 12px; border-radius: 6px; margin-bottom: 5px;">
                    <input type="checkbox" class="chk-prenda" checked data-index="${index}" style="cursor: pointer;">
                    <div style="flex: 2; font-size: 13px; color: #cbd5e1;">
                        ${prenda.nombre} 
                        <span style="font-size:10px; color:#64748b; display:block;">${prenda.codigo}</span>
                    </div>
                    <div class="input-group" style="margin-bottom: 0; width: 90px;">
                        <label style="font-size: 9px; color: #64748b;">PRECIO U.</label>
                        <input type="number" class="inp-prenda-precio" value="${prenda.precio}" style="font-size: 12px; padding: 6px;" readonly>
                    </div>
                    <div class="input-group" style="margin-bottom: 0; width: 70px;">
                        <label style="font-size: 9px; color: #64748b;">CANTIDAD</label>
                        <input type="number" class="inp-prenda-cant" value="${cantDefecto}" min="1" style="font-size: 12px; padding: 6px;">
                    </div>
                    <div style="width: 90px; text-align: right; font-size: 14px; font-weight: bold; color: #e2e8f0;" class="txt-prenda-subtotal">
                        $${prenda.precio * cantDefecto}
                    </div>
                </div>
            `;
            listaPrendas.insertAdjacentHTML('beforeend', html);
        });


        if (typeof window.calcularPrecioKitUniformeGlobal === 'function') {
            window.calcularPrecioKitUniformeGlobal();
        }
    };




    window.calcularPrecioKitUniformeGlobal = function () {
        const listaPrendas = document.getElementById('lista-prendas-uniforme');
        const inpPrecioUniforme = document.getElementById('inp-precio-uniforme');
        if (!listaPrendas) return;
        let totalKit = 0;

        const filasPrendas = listaPrendas.querySelectorAll('.prenda-row');
        filasPrendas.forEach(fila => {
            const chk = fila.querySelector('.chk-prenda');
            const txtSubtotal = fila.querySelector('.txt-prenda-subtotal');

            if (chk && chk.checked) {
                const precio = parseFloat(fila.querySelector('.inp-prenda-precio').value) || 0;
                const cant = parseFloat(fila.querySelector('.inp-prenda-cant').value) || 0;
                const subtotal = precio * cant;


                const formateadorLocal = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
                txtSubtotal.textContent = formateadorLocal.format(subtotal);
                txtSubtotal.style.color = '#e2e8f0';
                totalKit += subtotal;
            } else {
                txtSubtotal.textContent = '$0';
                txtSubtotal.style.color = '#475569';
            }
        });

        if (inpPrecioUniforme) {
            inpPrecioUniforme.value = totalKit;
            if (typeof window.calcularLogistica === 'function') {
                window.calcularLogistica();
            }
        }
    };



    window.inyectarPreciosLogistica = function () {
        const inventario = window.inventarioLogistica || [];

        
        function armarSelectDinámico(idSelect, idInputPrecio, prefijoBuscado) {
            const select = document.getElementById(idSelect);
            const inputPrecio = document.getElementById(idInputPrecio);

            if (!select || !inputPrecio) return;


            
            const opciones = inventario.filter(prod => prod.codigo && prod.codigo.includes(prefijoBuscado));


            
            select.innerHTML = '';


            
            if (opciones.length === 0) {
                select.innerHTML = '<option value="0">Sin opciones disponibles</option>';
                inputPrecio.value = 0;
            } else {
                opciones.forEach(prod => {
                    const htmlOption = `<option value="${prod.precio}">${prod.nombre}</option>`;
                    select.insertAdjacentHTML('beforeend', htmlOption);
                });

                
                inputPrecio.value = opciones[0].precio;
            }

            
            select.addEventListener('change', (e) => {
                inputPrecio.value = e.target.value;
                if (typeof window.calcularLogistica === 'function') {
                    window.calcularLogistica(); 
                }
            });
        }

        armarSelectDinámico('sel-radio', 'inp-precio-radio', 'LOG-RAD');
        armarSelectDinámico('sel-chaleco', 'inp-precio-chaleco', 'LOG-EPP');
        armarSelectDinámico('sel-examen', 'inp-precio-examen', 'LOG-EXA');
        armarSelectDinámico('sel-manos-libres', 'inp-precio-manos-libres', 'LOG-ACC');
        armarSelectDinámico('sel-funda-chaleco', 'inp-precio-funda-chaleco', 'LOG-FUN');

        armarSelectDinámico('sel-celular', 'inp-precio-celular', 'LOG-CEL');
        armarSelectDinámico('sel-plan-celular', 'inp-precio-plan-celular', 'LOG-PLAN');
        armarSelectDinámico('sel-notebook', 'inp-precio-notebook', 'LOG-NOT');
        armarSelectDinámico('sel-rondas', 'inp-precio-rondas', 'LOG-RON');
        armarSelectDinámico('sel-boton', 'inp-precio-boton', 'LOG-BOT');
        armarSelectDinámico('sel-control-acceso', 'inp-precio-control-acceso', 'LOG-ACCES');
        armarSelectDinámico('sel-hervidor', 'inp-precio-hervidor', 'LOG-HER');
        armarSelectDinámico('sel-frigobar', 'inp-precio-frigobar', 'LOG-FRI');
        armarSelectDinámico('sel-microondas', 'inp-precio-microondas', 'LOG-MIC');
        armarSelectDinámico('sel-bodycam', 'inp-precio-bodycam', 'LOG-CAM');
        armarSelectDinámico('sel-articulos', 'inp-precio-articulos', 'LOG-ART');
  
        if (typeof window.calcularLogistica === 'function') {
            window.calcularLogistica();
        }
    };






    const btnDetalleUniforme = document.getElementById('btn-detalle-uniforme');
    const contenedorDetalle = document.getElementById('detalle-uniforme-container');
    const selTipoUniforme = document.getElementById('sel-tipo-uniforme');
    const listaPrendasDOM = document.getElementById('lista-prendas-uniforme');

    if (btnDetalleUniforme && contenedorDetalle) {
        btnDetalleUniforme.addEventListener('click', () => {
            if (contenedorDetalle.style.display === 'none' || contenedorDetalle.style.display === '') {
                contenedorDetalle.style.display = 'block';
                btnDetalleUniforme.innerHTML = '👁️ Ocultar Detalle';
            } else {
                contenedorDetalle.style.display = 'none';
                btnDetalleUniforme.innerHTML = '👁️ Ver Detalle / Modificar Prendas';
            }
        });
    }

    if (selTipoUniforme) {
        selTipoUniforme.addEventListener('change', (e) => {
            window.renderizarPrendasOdoo(e.target.value);
        });
    }

    if (listaPrendasDOM) {
        listaPrendasDOM.addEventListener('input', (e) => {
            const trg = e.target;
            

            if (trg.type === 'number' && parseFloat(trg.value) < 0) {
                trg.value = 0;
            }


            if (trg.classList.contains('chk-prenda') || trg.classList.contains('inp-prenda-cant')) {
                window.calcularPrecioKitUniformeGlobal();
            }
        });
    }


});



const selectSectorGlobal = document.getElementById('modal-sector');
if (selectSectorGlobal) {
    selectSectorGlobal.addEventListener('change', () => {

        if (typeof window.sincronizarCantidadesLogistica === 'function') {
            window.sincronizarCantidadesLogistica();
        }
    });
}