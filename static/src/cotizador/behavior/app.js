document.addEventListener('DOMContentLoaded', () => {


    const rutaActual = window.location.pathname.toLowerCase();


    if (!rutaActual.includes('cotizaciones')) {
        const urlParamsSeguridad = new URLSearchParams(window.location.search);
        const tieneLead = urlParamsSeguridad.get('lead_id');
        const estaEditando = urlParamsSeguridad.get('editar');
        const tieneBorrador = localStorage.getItem('liderman_cliente_temp');


        if (!tieneLead && !estaEditando && !tieneBorrador) {
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Acceso Restringido',
                    text: 'Sólo se puede acceder a este módulo haciendo clic en "Nueva Cotización" desde una Oportunidad en el CRM.',
                    confirmButtonColor: '#000000',
                    background: '#b81f08',
                    color: '#fff',
                    backdrop: '#000000',     
                    allowOutsideClick: false,   
                    allowEscapeKey: false        
                }).then(() => {
                    window.location.href = '/cotizador/cotizaciones';
                });
            } else {
                alert("⚠️ Acceso Restringido: Sólo se puede acceder a este módulo haciendo clic en 'Nueva Cotización' desde una Oportunidad en el CRM.");
                window.location.href = '/cotizador/cotizaciones';
            }
            return;
        }
    }



    const modalCotizador = document.getElementById('panel-editor-contenido');


    const themeToggleBtn = document.getElementById('btn-theme-toggle');
    const body = document.body;

    if (localStorage.getItem('liderman-theme') === 'dark') {
        body.classList.add('dark-mode');
        if (themeToggleBtn) themeToggleBtn.textContent = '☀️';
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            body.classList.toggle('dark-mode');
            if (body.classList.contains('dark-mode')) {
                localStorage.setItem('liderman-theme', 'dark');
                themeToggleBtn.textContent = '☀️';
            } else {
                localStorage.setItem('liderman-theme', 'light');
                themeToggleBtn.textContent = '🌙';
            }
        });
    }

    const selectTipoServicio = document.getElementById('modal-tipo-servicio');
    const selectTurno = document.getElementById('modal-turno');


    const tabs = document.querySelectorAll('.modal-tab');
    const tabBodies = {
        'RRHH': document.getElementById('tab-rrhh'),
        'Logística': document.getElementById('tab-logistica'),
        'Extras': document.getElementById('tab-extras'),
        'Financiero': document.getElementById('tab-financiero')
    };


    const accionesFinales = document.getElementById('acciones-finales');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {

            tabs.forEach(t => t.classList.remove('active'));

            tab.classList.add('active');


            Object.values(tabBodies).forEach(body => {
                if (body) body.classList.add('hidden');
            });


            const tabName = tab.textContent.trim();
            if (tabBodies[tabName]) {
                tabBodies[tabName].classList.remove('hidden');
            } else {
                console.error(`No se encontró el contenedor para la pestaña: "${tabName}"`);
            }


            if (accionesFinales) {
                if (tabName === 'Financiero') {
                    accionesFinales.classList.remove('hidden');
                } else {
                    accionesFinales.classList.add('hidden');
                }
            }
        });
    });




    window.inventarioUniformes = [];

    const cargarCatalogos = async () => {
        try {

            const resPuestos = await fetch('/cotizador/api/puestos');
            const puestos = await resPuestos.json();
            if (selectTipoServicio) {
                selectTipoServicio.innerHTML = '<option value="">-- Seleccionar --</option>';
                puestos.forEach(p => {
                    selectTipoServicio.innerHTML += `<option value="${p.id_puesto}">${p.nombre_puesto}</option>`;
                });
            }


            const resPautas = await fetch('/cotizador/api/pautas');
            const pautas = await resPautas.json();
            if (selectTurno) {
                selectTurno.innerHTML = '<option value="">-- Seleccionar --</option>';
                pautas.forEach(t => {
                    selectTurno.innerHTML += `<option value="${t.id_pauta}">${t.nombre_formato}</option>`;
                });
            }


            const resUniformes = await fetch('/cotizador/api/uniformes');
            window.inventarioUniformes = await resUniformes.json();


            const resLogistica = await fetch('/cotizador/api/logistica');
            window.inventarioLogistica = await resLogistica.json();


            const selTipoUniforme = document.getElementById('sel-tipo-uniforme');
            if (typeof window.renderizarPrendasOdoo === 'function' && selTipoUniforme) {
                window.renderizarPrendasOdoo(selTipoUniforme.value);
            }


            if (typeof window.inyectarPreciosLogistica === 'function') {
                window.inyectarPreciosLogistica();
            }

        } catch (error) {
            console.error('Error cargando los catálogos de la BD:', error);
        }
    };


    const checkboxesItems = document.querySelectorAll('.toggle-checkbox');

    checkboxesItems.forEach(checkbox => {
        checkbox.addEventListener('change', function () {

            let contentDiv;
            if (this.closest('.toggle-row')) {
                contentDiv = this.closest('.toggle-row').querySelector('.toggle-content');
            } else {
                contentDiv = this.closest('.toggle-card').querySelector('.toggle-content');
            }

            if (contentDiv) {
                if (this.checked) {
                    contentDiv.classList.remove('hidden-content');

                    const cantidadInput = contentDiv.querySelector('.calc-cantidad');
                    const mesesInput = contentDiv.querySelector('.calc-meses');
                    if (cantidadInput && (parseFloat(cantidadInput.value) || 0) === 0) {
                        cantidadInput.value = 1;
                    }
                    if (mesesInput && (parseFloat(mesesInput.value) || 0) === 0) {
                        mesesInput.value = 1;
                    }
                    if (typeof window.calcularLogistica === 'function') {
                        window.calcularLogistica();
                    }
                } else {
                    contentDiv.classList.add('hidden-content');
                }
            }


            if (this.classList.contains('multi-group-check')) {
                const groupCard = this.closest('.multiple-group-card');
                const sharedHeaders = groupCard.querySelector('.shared-headers');
                const anyChecked = groupCard.querySelectorAll('.multi-group-check:checked').length > 0;

                if (anyChecked) {
                    sharedHeaders.classList.remove('hidden-content');
                } else {
                    sharedHeaders.classList.add('hidden-content');
                }
            }
        });
    });


    const btnAgregarItem = document.getElementById('btn-agregar-item');
    const contenedorItems = document.getElementById('contenedor-items-dinamicos');

    if (btnAgregarItem) {
        btnAgregarItem.addEventListener('click', () => {

            const inventario = window.inventarioLogistica || [];
            const opcionesOtros = inventario.filter(prod => prod.codigo && prod.codigo.includes('LOG-OTR'));


            let opcionesHTML = '';
            if (opcionesOtros.length === 0) {
                opcionesHTML = '<option value="0">Cargando catálogo...</option>';
            } else {
                opcionesOtros.forEach(prod => {
                    opcionesHTML += `<option value="${prod.precio}">${prod.nombre}</option>`;
                });
            }


            const precioInicial = opcionesOtros.length > 0 ? opcionesOtros[0].precio : 0;


            const nuevaFilaHTML = `
                <div class="equip-card fila-dinamica logistica-row" data-tipo="dinamico">
                    <div class="dynamic-grid">
                        <div class="equip-item">
                            <label>Nombre EPP</label>
                            <select class="sel-dinamico-epp">
                                ${opcionesHTML}
                            </select>
                        </div>
                        <div class="equip-item">
                            <label>Precio</label>
                            <input type="number" class="calc-precio inp-precio-dinamico" value="${precioInicial}" readonly>
                        </div>
                        <div class="equip-item"><label>Meses</label><input type="number" class="calc-meses" value="0"></div>
                        <div class="equip-item"><label>Cantidad</label><input type="number" class="calc-cantidad" value="0"></div>
                        <div class="equip-total"><label>Subtotal</label><span class="calc-total">$ 0</span></div>
                        <div style="text-align: right;">
                            <button type="button" class="btn-delete" title="Eliminar ítem">🗑️</button>
                        </div>
                    </div>
                </div>
            `;

            contenedorItems.insertAdjacentHTML('beforeend', nuevaFilaHTML);


            const filas = contenedorItems.querySelectorAll('.fila-dinamica');
            const ultimaFila = filas[filas.length - 1];

            const selectElement = ultimaFila.querySelector('.sel-dinamico-epp');
            const precioElement = ultimaFila.querySelector('.inp-precio-dinamico');

            if (selectElement && precioElement) {
                selectElement.addEventListener('change', (e) => {
                    precioElement.value = e.target.value;
                    if (typeof window.calcularLogistica === 'function') {
                        window.calcularLogistica();
                    }
                });
            }
        });
    }


    if (contenedorItems) {
        contenedorItems.addEventListener('click', (e) => {
            if (e.target.closest('.btn-delete')) {
                const filaAEliminar = e.target.closest('.fila-dinamica');
                if (filaAEliminar) {
                    filaAEliminar.remove();
                    if (typeof window.calcularLogistica === 'function') {
                        window.calcularLogistica();
                    }
                }
            }
        });
    }


    const btnAgregarExtra = document.getElementById('btn-agregar-extra');
    const contenedorExtras = document.getElementById('contenedor-items-extras');

    if (btnAgregarExtra) {
        btnAgregarExtra.addEventListener('click', () => {


            const inventario = window.inventarioLogistica || [];
            const opcionesExtras = inventario.filter(prod => prod.codigo && prod.codigo.includes('LOG-EXT'));


            let opcionesHTML = '';
            if (opcionesExtras.length === 0) {
                opcionesHTML = '<option value="0">Sin opciones en Odoo...</option>';
            } else {
                opcionesExtras.forEach(prod => {
                    opcionesHTML += `<option value="${prod.precio}">${prod.nombre}</option>`;
                });
            }


            const precioInicial = opcionesExtras.length > 0 ? opcionesExtras[0].precio : 0;
            const nombreInicial = opcionesExtras.length > 0 ? opcionesExtras[0].nombre : "";

      
            const nuevaFilaExtraHTML = `
                <div class="equip-card fila-extra extra-row">
                    <div class="extra-grid-2filas">
                        <div class="equip-item extra-nombre-full">
                            <label>Nombre Ítem Extra</label>
                            <select class="sel-dinamico-extra" style="width: 100%;">
                                ${opcionesHTML}
                            </select>
                            <input type="hidden" class="inp-nombre" value="${nombreInicial}">
                        </div>
                        <div class="equip-item">
                            <label>Precio Total</label>
                            <input type="number" class="calc-precio inp-precio-extra" value="${precioInicial}" readonly style="background-color: #334155;">
                        </div>
                        <div class="equip-item"><label>Meses a Prorratear</label><input type="number" class="calc-meses" value="1"></div>
                        <div class="equip-item"><label>Cantidad</label><input type="number" class="calc-cantidad" value="1"></div>
                        <div class="equip-total"><label>Subtotal Mensual</label><span class="calc-total">$ 0</span></div>
                        <div class="extra-eliminar-cell">
                            <button type="button" class="btn-eliminar-fila btn-delete-extra btn-delete" title="Eliminar ítem">🗑️</button>
                        </div>
                    </div>
                </div>
            `;


            contenedorExtras.insertAdjacentHTML('beforeend', nuevaFilaExtraHTML);


            const emptyState = document.getElementById('empty-state-extras');
            if (emptyState) emptyState.style.display = 'none';


            const filasExtra = contenedorExtras.querySelectorAll('.fila-extra');
            const filaNueva = filasExtra[filasExtra.length - 1]; 
            
            const selectElement = filaNueva.querySelector('.sel-dinamico-extra');
            const inputOculto = filaNueva.querySelector('.inp-nombre');
            const precioElement = filaNueva.querySelector('.inp-precio-extra');

            if (selectElement && precioElement && inputOculto) {
                selectElement.addEventListener('change', (e) => {

                    precioElement.value = e.target.value;

                    inputOculto.value = e.target.options[e.target.selectedIndex].text;

                    if (typeof window.calcularExtras === 'function') {
                        window.calcularExtras();
                    }
                });
            }


            if (typeof window.calcularExtras === 'function') window.calcularExtras();
        });
    }


    if (contenedorExtras) {
        contenedorExtras.addEventListener('click', (e) => {
            if (e.target.closest('.btn-delete-extra')) {
                const filaAEliminar = e.target.closest('.fila-extra');
                if (filaAEliminar) {
                    filaAEliminar.remove();
                    if (typeof window.calcularExtras === 'function') {
                        window.calcularExtras();
                    }
                }

                const extrasRestantes = contenedorExtras.querySelectorAll('.fila-extra').length;
                const emptyState = document.getElementById('empty-state-extras');
                if (extrasRestantes === 0 && emptyState) {
                    emptyState.style.display = 'block';
                }
            }
        });
    }


    const modalDatosCliente = document.getElementById('modal-datos-cliente');
    const btnAbrirDatosCliente = document.getElementById('btn-abrir-datos-cliente');
    const btnCerrarDatosCliente = document.getElementById('btn-cerrar-datos-cliente');
    const btnAplicarCliente = document.getElementById('btn-aplicar-cliente');


    function restaurarClienteBorrador() {
        const clienteGuardado = localStorage.getItem('liderman_cliente_temp');
        if (!clienteGuardado) {
            console.log('No hay cliente en localStorage aún.');
            return;
        }

        const cliente = JSON.parse(clienteGuardado);


        const inputClienteRazon = document.getElementById('cliente-razon');
        const inputClienteRut = document.getElementById('cliente-rut');
        const inputClienteRubro = document.getElementById('cliente-rubro');
        const inputClienteDireccion = document.getElementById('cliente-direccion');
        const inputContactoNombre = document.getElementById('contacto-nombre');
        const inputContactoCargo = document.getElementById('contacto-cargo');
        const inputContactoTelefono = document.getElementById('contacto-telefono');
        const inputContactoEmail = document.getElementById('contacto-email');
        const inputCotizacionNotas = document.getElementById('cotizacion-notas');

        if (inputClienteRazon) inputClienteRazon.value = cliente.razon_social || '';
        if (inputClienteRut) inputClienteRut.value = cliente.rut || '';
        if (inputClienteRubro) inputClienteRubro.value = cliente.rubro || '';
        if (inputClienteDireccion) inputClienteDireccion.value = cliente.direccion || '';
        if (inputContactoNombre) inputContactoNombre.value = cliente.nombre_contacto || '';
        if (inputContactoCargo) inputContactoCargo.value = cliente.cargo_contacto || '';
        if (inputContactoTelefono) inputContactoTelefono.value = cliente.telefono_contacto || '';
        if (inputContactoEmail) inputContactoEmail.value = cliente.email_contacto || '';
        if (inputCotizacionNotas) inputCotizacionNotas.value = cliente.notas || '';

        const resumenClienteNombre = document.getElementById('resumen-cliente-nombre');
        const resumenContactoNombre = document.getElementById('resumen-contacto-nombre');

        if (resumenClienteNombre) {
            resumenClienteNombre.textContent = cliente.razon_social || 'Sin cliente asignado';
        }

        if (resumenContactoNombre) {
            const cargoTexto = cliente.cargo_contacto ? ` (${cliente.cargo_contacto})` : '';
            resumenContactoNombre.textContent = cliente.nombre_contacto
                ? `${cliente.nombre_contacto}${cargoTexto}`
                : 'No hay contacto asignado';
        }
    }


    if (btnAbrirDatosCliente) {
        btnAbrirDatosCliente.addEventListener('click', (e) => {
            e.preventDefault();
            modalDatosCliente.classList.remove('hidden');
        });
    }

    if (btnCerrarDatosCliente) {
        btnCerrarDatosCliente.addEventListener('click', () => {
            modalDatosCliente.classList.add('hidden');
        });
    }



    if (btnAplicarCliente) {
        btnAplicarCliente.addEventListener('click', () => {


            let lead_id_guardado = null;
            const dataPrevia = localStorage.getItem('liderman_cliente_temp');
            if (dataPrevia) {
                const jsonPrevio = JSON.parse(dataPrevia);
                lead_id_guardado = jsonPrevio.lead_id_origen || null;
            }

            const clienteBorrador = {
                razon_social: document.getElementById('cliente-razon').value.trim(),
                rut: document.getElementById('cliente-rut').value.trim(),
                rubro: document.getElementById('cliente-rubro').value.trim(),
                direccion: document.getElementById('cliente-direccion').value.trim(),
                nombre_contacto: document.getElementById('contacto-nombre').value.trim(),
                cargo_contacto: document.getElementById('contacto-cargo').value.trim(),
                telefono_contacto: document.getElementById('contacto-telefono').value.trim(),
                email_contacto: document.getElementById('contacto-email').value.trim(),
                notas: document.getElementById('cotizacion-notas').value.trim(),
                lead_id_origen: lead_id_guardado
            };

            localStorage.setItem('liderman_cliente_temp', JSON.stringify(clienteBorrador));
            restaurarClienteBorrador();
            modalDatosCliente.classList.add('hidden');

        });
    }





    const parametrosURL = new URLSearchParams(window.location.search);
    const cotizacionAEditar = parametrosURL.get('editar');
    const leadIdDesdeURL = parametrosURL.get('lead_id');

    if (leadIdDesdeURL && !cotizacionAEditar) {
        const forzarNueva = parametrosURL.get('nuevo') === '1';


        if (forzarNueva) {
            localStorage.removeItem('liderman_cotizacion');
            localStorage.removeItem('liderman_cliente_temp');
            sessionStorage.removeItem('editando_cot');
            sessionStorage.removeItem('linea_activa_id');
            sessionStorage.removeItem('cotizacion_state');
            sessionStorage.removeItem('cotizacion_state_label');

            if (window.LidermanAutoguardado && typeof window.LidermanAutoguardado.resetNumero === 'function') {
                window.LidermanAutoguardado.resetNumero();
            }
            console.log('[nuevo=1] localStorage + sessionStorage limpios.');
        } else {

            const dataPrevia = localStorage.getItem('liderman_cliente_temp');
            if (dataPrevia) {
                try {
                    const jsonPrevio = JSON.parse(dataPrevia);
                    const idPrevio = jsonPrevio.lead_id_origen ? jsonPrevio.lead_id_origen.toString() : null;
                    if (idPrevio && idPrevio !== leadIdDesdeURL) {
                        localStorage.removeItem('liderman_cotizacion');
                        localStorage.removeItem('liderman_cliente_temp');
                        sessionStorage.removeItem('editando_cot');
                        sessionStorage.removeItem('linea_activa_id');
                        sessionStorage.removeItem('cotizacion_state');
                        sessionStorage.removeItem('cotizacion_state_label');
                        console.log(`Borrador previo del lead ${idPrevio} descartado.`);
                    }
                } catch (e) { console.error("Error limpiando borrador previo", e); }
            }
        }


        (async () => {
            try {
                const resp = await fetch(`/cotizador/api/lead-data/${leadIdDesdeURL}`);
                const data = await resp.json();
                if (data.exito) {
                    const borradorOdoo = {
                        razon_social: data.cliente.razon_social || '',
                        rut: data.cliente.rut || '',
                        rubro: data.cliente.rubro || '',
                        direccion: data.cliente.direccion || '',
                        nombre_contacto: data.contacto.nombre || '',
                        cargo_contacto: data.contacto.cargo || '',
                        telefono_contacto: data.contacto.telefono || '',
                        email_contacto: data.contacto.email || '',
                        notas: data.notas_cotizacion || '',
                        lead_id_origen: parseInt(leadIdDesdeURL)
                    };
                    localStorage.setItem('liderman_cliente_temp', JSON.stringify(borradorOdoo));
                    restaurarClienteBorrador();
                    if (typeof window.renderizarLineas === 'function') window.renderizarLineas();
                    window.history.replaceState({}, document.title, "/cotizador");
                }
            } catch (e) { console.error('Error conexion Odoo:', e); }
        })();
    }




    async function activarModoEdicion(numeroCotizacion) {
        console.log("🔥 Entrando en modo edición para la cotización:", numeroCotizacion);

        const btnGuardar = document.getElementById('btn-guardar-cotizacion');
        if (btnGuardar) {
            btnGuardar.innerHTML = `💾 Actualizar Cotización`;
            btnGuardar.style.backgroundColor = '#16a34a';
            btnGuardar.style.color = 'white';
        }

        const tituloPagina = document.getElementById('titulo-pagina');
        if (tituloPagina) {

            tituloPagina.textContent = `Editar Cotización ${numeroCotizacion}`; 
        }
  

        if (sessionStorage.getItem('editando_cot') === numeroCotizacion) {
            console.log("Los datos ya están en memoria, listo para editar.");
            restaurarClienteBorrador();
            return;
        }

        try {
            const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);


            const rawText = await respuesta.text();
            let data = null;
            let parseError = null;
            try {
                data = JSON.parse(rawText);
            } catch (e) {
                parseError = e;
            }

            if (!respuesta.ok) {
                const detalle = (data && (data.mensaje || data.error_tipo))
                    ? `${data.error_tipo || 'Error'}: ${data.mensaje}`
                    : `HTTP ${respuesta.status} ${respuesta.statusText}\n\n` +
                      `Respuesta del servidor (primeros 800 chars):\n${rawText.slice(0, 800)}`;
                console.error("❌ Error HTTP cargando cotizacion:", respuesta.status, data || rawText);
                if (data && data.traceback) {
                    console.error("Traceback servidor:\n" + data.traceback);
                }
                alert(`No se pudo cargar la cotizacion ${numeroCotizacion}.\n\n${detalle}`);
                return;
            }


            if (parseError) {
                console.error("❌ Respuesta no es JSON valido:", parseError, rawText);
                alert(
                    `No se pudo interpretar la respuesta del servidor.\n\n` +
                    `Error JSON: ${parseError.message}\n\n` +
                    `Respuesta cruda (primeros 800 chars):\n${rawText.slice(0, 800)}`
                );
                return;
            }


            if (!data.exito) {
                const detalle = data.mensaje || 'El servidor reporto un fallo sin mensaje.';
                console.error("❌ Backend reporto exito=false:", data);
                if (data.traceback) {
                    console.error("Traceback servidor:\n" + data.traceback);
                }
                alert(
                    `No se pudo cargar la cotizacion ${numeroCotizacion}.\n\n` +
                    `${data.error_tipo ? data.error_tipo + ': ' : ''}${detalle}`
                );
                return;
            }


            const cot = data.cotizacion;


            sessionStorage.setItem('cotizacion_state', cot.state || 'borrador');
            sessionStorage.setItem('cotizacion_state_label', cot.state_label || 'Borrador');

            const clienteBorrador = {
                razon_social: cot.cliente.razon_social,
                rut: cot.cliente.rut,
                rubro: cot.cliente.rubro,
                direccion: cot.cliente.direccion,
                nombre_contacto: cot.contacto.nombre,
                cargo_contacto: cot.contacto.cargo,
                telefono_contacto: cot.contacto.telefono,
                email_contacto: cot.contacto.email,
                notas: cot.notas_cotizacion,
                lead_id_origen: cot.lead_id
            };
            localStorage.setItem('liderman_cliente_temp', JSON.stringify(clienteBorrador));
            localStorage.setItem('liderman_cotizacion', JSON.stringify(cot.lineas_servicio));
            sessionStorage.setItem('editando_cot', numeroCotizacion);

            window.location.reload();
        } catch (error) {
            console.error("❌ Excepcion JS descargando datos para edicion:", error);
            alert(
                `Hubo un problema al cargar los datos de la cotizacion ${numeroCotizacion}.\n\n` +
                `${error.name}: ${error.message}\n\n` +
                `Revisa la consola del navegador (F12) para mas detalle.`
            );
        }
    }



    if (cotizacionAEditar) {
        activarModoEdicion(cotizacionAEditar);
    }


    restaurarClienteBorrador();
    if (typeof window.renderizarLineas === 'function') {
        window.renderizarLineas();
    }

    const abrirModalSolicitado = parametrosURL.get('abrir_modal');
    if (abrirModalSolicitado && cotizacionAEditar) {

        sessionStorage.setItem('auto_abrir_modal', abrirModalSolicitado);
    }


    (async function configurarBotonEliminar() {
        const btnEliminar = document.getElementById('btn-eliminar-cotizacion');
        if (!btnEliminar) return;
        const numeroActual = sessionStorage.getItem('editando_cot');
        if (!numeroActual) return;

        let esAdmin = false;
        try {
            const r = await fetch('/cotizador/api/whoami');
            const data = await r.json();
            esAdmin = !!(data && data.usuario && data.usuario.es_admin);
        } catch (e) {
            console.warn('[btn-eliminar] whoami fallo:', e);
            return;
        }
        if (!esAdmin) return;

        btnEliminar.style.display = '';
        btnEliminar.onclick = async () => {
            const numero = sessionStorage.getItem('editando_cot');
            if (!numero) return;

            const confirm = await Swal.fire({
                title: '¿Eliminar cotización?',
                html: `La cotizacion <strong>${numero}</strong> y todo su contenido (lineas, costos, adjuntos) seran <strong>eliminados permanentemente</strong> en Odoo.<br/><br/>Esta accion no se puede deshacer.`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#475569',
                confirmButtonText: 'Si, eliminar',
                cancelButtonText: 'Cancelar',
                reverseButtons: true,
            });
            if (!confirm.isConfirmed) return;

            btnEliminar.disabled = true;
            const textoOrig = btnEliminar.innerHTML;
            btnEliminar.innerHTML = '⏳ Eliminando...';

            try {
                const resp = await fetch(`/cotizador/api/eliminar-cotizacion/${encodeURIComponent(numero)}`, {
                    method: 'DELETE',
                });
                const data = await resp.json();
                if (!resp.ok || !data.exito) {
                    Swal.fire({
                        icon: 'error',
                        title: 'No se pudo eliminar',
                        text: data.error || `HTTP ${resp.status}`,
                    });
                    btnEliminar.disabled = false;
                    btnEliminar.innerHTML = textoOrig;
                    return;
                }

                localStorage.removeItem('liderman_cotizacion');
                localStorage.removeItem('liderman_cliente_temp');
                sessionStorage.removeItem('editando_cot');
                sessionStorage.removeItem('cotizacion_state');
                sessionStorage.removeItem('cotizacion_state_label');
                sessionStorage.removeItem('auto_abrir_modal');

                await Swal.fire({
                    icon: 'success',
                    title: 'Cotización eliminada',
                    text: data.mensaje || `La cotizacion ${numero} fue eliminada.`,
                    confirmButtonColor: '#10b981',
                });
                window.location.href = '/cotizador/cotizaciones';
            } catch (e) {
                console.error('[btn-eliminar] excepcion:', e);
                Swal.fire({
                    icon: 'error',
                    title: 'Error de conexion',
                    text: e.message || 'No se pudo conectar con el servidor.',
                });
                btnEliminar.disabled = false;
                btnEliminar.innerHTML = textoOrig;
            }
        };
    })();


    const modalPendiente = sessionStorage.getItem('auto_abrir_modal');
    if (modalPendiente) {
        let intentos = 0;
        const intentarAbrir = setInterval(() => {
            intentos++;
            const numero = sessionStorage.getItem('editando_cot');
            if (!numero) {

                if (intentos > 60) {
                    clearInterval(intentarAbrir);
                    sessionStorage.removeItem('auto_abrir_modal');
                    console.warn('[auto_abrir_modal] No se cargo la cotizacion a tiempo.');
                }
                return;
            }
            let funcionTarget = null;
            if (modalPendiente === 'enviar_cliente' || modalPendiente === 'reenviar_cliente') {
                funcionTarget = window.abrirModalRedactarCorreo;
            } else if (modalPendiente === 'enviar_planilla') {
                funcionTarget = window.abrirModalEnviarPlanilla;
            } else if (modalPendiente === 'reenviar_aprobacion') {
                funcionTarget = window.reenviarAprobacion;
            }
            if (typeof funcionTarget === 'function') {
                clearInterval(intentarAbrir);
                sessionStorage.removeItem('auto_abrir_modal');
                console.log(`[auto_abrir_modal=${modalPendiente}] Disparando modal para cotizacion ${numero}`);
                setTimeout(() => funcionTarget(numero), 300);
            } else if (intentos > 60) {
                clearInterval(intentarAbrir);
                sessionStorage.removeItem('auto_abrir_modal');
                console.error(`[auto_abrir_modal=${modalPendiente}] api.js no cargo tras 15s.`);
            }
        }, 250);
    }


    function aplicarModoReadOnlySiCorresponde() {
        const state = sessionStorage.getItem('cotizacion_state');
        if (!state || state === 'borrador') return;

        const stateLabel = sessionStorage.getItem('cotizacion_state_label') || state;
        const numero = sessionStorage.getItem('editando_cot') || '';
        console.log(`[ReadOnly] Cotizacion ${numero} en estado "${stateLabel}" — modo solo lectura.`);


        const vistaResumen = document.getElementById('vista-resumen');
        if (vistaResumen && !document.getElementById('banner-readonly')) {
            const banner = document.createElement('div');
            banner.id = 'banner-readonly';
            banner.style.cssText = 'background:#fef3c7; border:1px solid #f59e0b; color:#78350f; padding:12px 20px; border-radius:8px; margin-bottom:15px; font-size:14px; display:flex; align-items:center; gap:10px;';
            banner.innerHTML = `<span style="font-size:18px;">🔒</span> <strong>Cotización en estado "${stateLabel}"</strong> — solo lectura. Si necesitas hacer cambios, usa el botón <em>🔄 Duplicar</em> desde Odoo.`;
            vistaResumen.insertBefore(banner, vistaResumen.firstChild);
        }

  
        ['btn-enviar-gerencia', 'btn-abrir-datos-cliente', 'btn-nueva-instalacion'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });

   
        configurarBotonAccionSegunEstado(state, numero);


        const origActivarLinea = window.activarLinea;
        if (typeof origActivarLinea === 'function' && !window._activarLineaWrapped) {
            window.activarLinea = function (id) {
                origActivarLinea.apply(this, arguments);

                setTimeout(deshabilitarInputsEditor, 200);
            };
            window._activarLineaWrapped = true;
        }

        deshabilitarInputsEditor();
        montarObserverReadOnly();


        const vistaEditorEl = document.getElementById('vista-editor');
        if (vistaEditorEl) {
            vistaEditorEl.addEventListener('click', (ev) => {
                const t = ev.target;
                if (!t) return;

                if (t.id === 'btn-volver-resumen' || t.closest('#btn-volver-resumen')) return;
                if (t.classList && t.classList.contains('modal-tab')) return;
                if (t.closest('.modal-tab')) return;

                ev.stopImmediatePropagation();
                ev.preventDefault();
            }, true);


            ['change', 'input', 'keydown', 'keypress', 'mousedown'].forEach(evt => {
                vistaEditorEl.addEventListener(evt, (ev) => {
                    const t = ev.target;
                    if (!t) return;
                    const tag = (t.tagName || '').toLowerCase();
                    if (['input', 'select', 'textarea'].includes(tag)) {
                        ev.stopImmediatePropagation();
                        ev.preventDefault();
                    }
                }, true);
            });
        }


        document.querySelectorAll('#vista-editor .modal-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                setTimeout(deshabilitarInputsEditor, 100);
            });
        });


        if (window.LidermanAutoguardado) {
            window.LidermanAutoguardado.marcarDirty = function () { /* no-op */ };
            window.LidermanAutoguardado.forzarAhora = function () { return Promise.resolve(); };
        }
    }


    async function configurarBotonAccionSegunEstado(state, numero) {
        const btnCliente = document.getElementById('btn-enviar-cliente');
        const btnReenviar = document.getElementById('btn-reenviar-cliente');
        const btnPlanilla = document.getElementById('btn-enviar-planilla');

        if (state === 'aprobada') {
            if (btnCliente) {
                btnCliente.style.display = '';
                btnCliente.onclick = () => {
                    if (typeof window.abrirModalRedactarCorreo === 'function') {
                        window.abrirModalRedactarCorreo(numero);
                    } else {
                        alert('Error: modal de envio no disponible. Refresca la pagina.');
                    }
                };
            }
        } else if (state === 'enviada_cliente') {
            if (btnReenviar) {
                btnReenviar.style.display = '';
                btnReenviar.onclick = () => {
                    if (typeof window.abrirModalRedactarCorreo === 'function') {
                        window.abrirModalRedactarCorreo(numero);
                    } else {
                        alert('Error: modal de envio no disponible. Refresca la pagina.');
                    }
                };
            }
        } else if (state === 'cliente_acepto') {

            try {
                const r = await fetch(`/cotizador/api/cotizacion-edicion/${numero}`);
                const data = await r.json();
                const yaTienePlanilla = data?.cotizacion?.tiene_planilla === true;
                if (!yaTienePlanilla && btnPlanilla) {
                    btnPlanilla.style.display = '';
                    btnPlanilla.onclick = () => {
                        if (typeof window.abrirModalEnviarPlanilla === 'function') {
                            window.abrirModalEnviarPlanilla(numero);
                        } else {
                            alert('Error: modal de planilla no disponible. Refresca la pagina.');
                        }
                    };
                }
            } catch (e) {
                console.error('Error chequeando si tiene planilla:', e);
            }
        }

    }

    function deshabilitarInputsEditor() {
        const vistaEditor = document.getElementById('vista-editor');
        if (!vistaEditor) return;


        vistaEditor.querySelectorAll('input, select, textarea').forEach(el => {
            el.disabled = true;
            el.readOnly = true;
            el.style.pointerEvents = 'none';
            el.style.cursor = 'not-allowed';

            el.tabIndex = -1;
        });


        vistaEditor.querySelectorAll('button').forEach(el => {
            if (el.id === 'btn-volver-resumen') return;
            if (el.classList && el.classList.contains('modal-tab')) return;
            el.disabled = true;
            el.style.pointerEvents = 'none';
            el.style.opacity = '0.5';
            el.style.cursor = 'not-allowed';
        });

        vistaEditor.querySelectorAll('label.checkbox-container, label.toggle-label').forEach(el => {
            el.style.pointerEvents = 'none';
            el.style.opacity = '0.6';
            el.style.cursor = 'not-allowed';
        });
    }


    let _readOnlyObserver = null;
    function montarObserverReadOnly() {
        if (_readOnlyObserver) return;
        const vistaEditor = document.getElementById('vista-editor');
        if (!vistaEditor) return;
        _readOnlyObserver = new MutationObserver(() => {

            clearTimeout(_readOnlyObserver._t);
            _readOnlyObserver._t = setTimeout(deshabilitarInputsEditor, 50);
        });
        _readOnlyObserver.observe(vistaEditor, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['disabled', 'readonly'],
        });
    }

    aplicarModoReadOnlySiCorresponde();

    cargarCatalogos();

});