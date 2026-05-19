
(function () {
    'use strict';

    const DEBOUNCE_MS = 2000;
    const RESPALDO_MS = 60000;
    const URL_AUTOGUARDAR = '/cotizador/api/autoguardar';
    const URL_ENVIAR_GERENCIA = '/cotizador/api/enviar-gerencia';


    const estado = {
        timerDebounce: null,
        timerRespaldo: null,
        guardando: false,
        ultimoGuardadoTs: null,
        dirty: false,
        numeroCotizacionActual: null,
        ultimoError: null,
    };


    function actualizarIndicador() {
        const el = document.getElementById('indicador-guardado');
        if (!el) return;

        const lineas = leerLineas();
        const cliente = leerCliente();
        const sinDatos = lineas.length === 0 && !cliente.rut;

        if (sinDatos) {
            el.dataset.estado = 'vacio';
            el.style.color = '#94a3b8';
            el.textContent = 'Sin cambios';
            return;
        }

        if (estado.guardando) {
            el.dataset.estado = 'guardando';
            el.style.color = '#3b82f6';
            el.textContent = '● Guardando...';
            return;
        }

        if (estado.ultimoError) {
            el.dataset.estado = 'error';
            el.style.color = '#ef4444';
            el.textContent = '⚠ Error: ' + estado.ultimoError;
            return;
        }

        if (estado.dirty) {
            el.dataset.estado = 'sucio';
            el.style.color = '#f59e0b';
            el.textContent = '⚠ Cambios sin guardar';
            return;
        }

        if (estado.ultimoGuardadoTs) {
            const segs = Math.floor((Date.now() / 1000) - estado.ultimoGuardadoTs);
            el.dataset.estado = 'guardado';
            el.style.color = '#22c55e';
            el.textContent = segs < 5 ? '✓ Guardado' : `✓ Guardado hace ${formatHace(segs)}`;
        } else {
            el.dataset.estado = 'pendiente';
            el.style.color = '#94a3b8';
            el.textContent = 'Listo para guardar';
        }
    }

    function formatHace(segundos) {
        if (segundos < 60) return `${segundos}s`;
        if (segundos < 3600) return `${Math.floor(segundos / 60)}m`;
        return `${Math.floor(segundos / 3600)}h`;
    }

    function leerLineas() {
        try {
            return JSON.parse(localStorage.getItem('liderman_cotizacion')) || [];
        } catch (e) {
            return [];
        }
    }

    function leerCliente() {
        try {
            return JSON.parse(localStorage.getItem('liderman_cliente_temp')) || {};
        } catch (e) {
            return {};
        }
    }

    function limpiarNum(texto) {
        return parseFloat((texto || '').toString().replace(/\$|\./g, '').trim()) || 0;
    }

    function getNumeroCotizacion() {
        if (estado.numeroCotizacionActual) return estado.numeroCotizacionActual;
        const url = new URLSearchParams(window.location.search);
        const fromUrl = url.get('editar');
        if (fromUrl) {
            estado.numeroCotizacionActual = fromUrl;
            return fromUrl;
        }
        const fromSession = sessionStorage.getItem('editando_cot');
        if (fromSession) {
            estado.numeroCotizacionActual = fromSession;
            return fromSession;
        }
        return null;
    }

    function construirPaquete() {
        const cliente = leerCliente();
        const lineas = leerLineas();

        let granTotalCosto = 0;
        let granTotalFacturacion = 0;
        lineas.forEach(l => {
            granTotalCosto += limpiarNum(l.costoRealTotal);
            granTotalFacturacion += limpiarNum(l.facturacionNeta);
        });

        const numero = getNumeroCotizacion();
        return {
            id_cotizacion: numero || 'NUEVA',
            lead_id: cliente.lead_id_origen || null,
            cliente: {
                razon_social: cliente.razon_social || '',
                rut: cliente.rut || '',
                rubro: cliente.rubro || '',
                direccion: cliente.direccion || '',
            },
            contacto: {
                nombre: cliente.nombre_contacto || '',
                cargo: cliente.cargo_contacto || '',
                telefono: cliente.telefono_contacto || '',
                email: cliente.email_contacto || '',
            },
            notas_cotizacion: cliente.notas || '',
            totales_generales: {
                costo_real_total: granTotalCosto,
                facturacion_neta_total: granTotalFacturacion,
            },
            lineas_servicio: lineas,
        };
    }


    async function ejecutarAutoguardado(forzado) {
        if (estado.guardando) return;

        const lineas = leerLineas();
        const cliente = leerCliente();
        if (lineas.length === 0 && !cliente.rut && !forzado) {

            estado.dirty = false;
            actualizarIndicador();
            return;
        }

        estado.guardando = true;
        estado.ultimoError = null;
        actualizarIndicador();

        try {
            const resp = await fetch(URL_AUTOGUARDAR, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(construirPaquete()),
            });

            const rawText = await resp.text();
            let data = null;
            try { data = JSON.parse(rawText); } catch (e) { }

            if (!resp.ok) {
                const msg = (data && (data.error || data.mensaje)) || `HTTP ${resp.status}`;
                estado.ultimoError = msg;
                console.error('[Autoguardado] Error backend:', resp.status, data || rawText);
                if (data && data.traceback) console.error(data.traceback);
                return;
            }

            if (!data || !data.exito) {
                const msg = (data && data.mensaje) || 'Respuesta sin exito';
                estado.ultimoError = msg;
                console.error('[Autoguardado]', msg, data);
                return;
            }

            if (data.numero_cotizacion && data.numero_cotizacion !== estado.numeroCotizacionActual) {
                estado.numeroCotizacionActual = data.numero_cotizacion;
                sessionStorage.setItem('editando_cot', data.numero_cotizacion);

                const nuevaUrl = `/cotizador?editar=${data.numero_cotizacion}`;
                if (window.location.pathname + window.location.search !== nuevaUrl) {
                    window.history.replaceState({}, document.title, nuevaUrl);
                }
   
                if (typeof window.actualizarHeaderCotizador === 'function') {
                    window.actualizarHeaderCotizador();
                }
            }

            estado.dirty = false;
            estado.ultimoGuardadoTs = data.guardado_at || Math.floor(Date.now() / 1000);
        } catch (e) {
            estado.ultimoError = e.message || 'Conexion';
            console.error('[Autoguardado] Excepcion:', e);
        } finally {
            estado.guardando = false;
            actualizarIndicador();
        }
    }


    window.LidermanAutoguardado = {
        marcarDirty() {
            estado.dirty = true;
            actualizarIndicador();
            if (estado.timerDebounce) clearTimeout(estado.timerDebounce);
            estado.timerDebounce = setTimeout(() => ejecutarAutoguardado(false), DEBOUNCE_MS);
        },
        forzarAhora() {
            if (estado.timerDebounce) {
                clearTimeout(estado.timerDebounce);
                estado.timerDebounce = null;
            }
            return ejecutarAutoguardado(true);
        },
        estaSucio() {
            return estado.dirty;
        },
        estaGuardando() {
            return estado.guardando;
        },
        numeroActual() {
            return estado.numeroCotizacionActual;
        },
        resetNumero() {

            estado.numeroCotizacionActual = null;
            estado.dirty = false;
            estado.ultimoGuardadoTs = null;
            estado.ultimoError = null;
        },
    };


    const _origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
        const ret = _origSetItem.apply(this, arguments);
        if (this === window.localStorage && (k === 'liderman_cotizacion' || k === 'liderman_cliente_temp')) {
            window.LidermanAutoguardado.marcarDirty();
        }
        return ret;
    };


    window.addEventListener('beforeunload', (e) => {
        if (estado.dirty || estado.guardando) {
            e.preventDefault();
            e.returnValue = ''; // Chrome
            return '';
        }
    });


    async function handleEnviarGerencia() {
        const btn = document.getElementById('btn-enviar-gerencia');


        const lineas = leerLineas();
        if (lineas.length === 0) {
            alertaFront('warning', 'Carrito vacio', 'Agrega al menos una linea de servicio antes de enviar a aprobación.');
            return;
        }
        const cliente = leerCliente();
        if (!cliente.rut || !cliente.razon_social || !cliente.nombre_contacto) {
            alertaFront('warning', 'Datos incompletos', 'Faltan datos obligatorios: RUT, Razon Social o Nombre del Contacto. Haz clic en "Editar Datos".');
            return;
        }


        let correoGerente = '';
        if (typeof Swal !== 'undefined') {
            const r = await Swal.fire({
                title: '¿Enviar a Aprobación?',
                html: 'La cotizacion sera enviada para aprobacion. Una vez enviada <strong>no podras editarla</strong> hasta que vuelva.<br/><br/>Ingresa el correo del aprobador:',
                input: 'email',
                inputPlaceholder: 'aprobador@liderman.cl',
                showCancelButton: true,
                confirmButtonColor: '#16a34a',
                cancelButtonColor: '#475569',
                confirmButtonText: 'Si, enviar',
                cancelButtonText: 'Cancelar',
                background: '#1e293b',
                color: '#fff',
                reverseButtons: true,
                inputValidator: (val) => !val ? 'Debes ingresar el correo del aprobador' : null,
            });
            if (!r.isConfirmed) return;
            correoGerente = r.value;
        } else {
            correoGerente = prompt('Correo del gerente a notificar:');
            if (!correoGerente) return;
        }


        btn.disabled = true;
        const textoOrig = btn.innerHTML;
        btn.innerHTML = '⏳ Sincronizando...';
        await window.LidermanAutoguardado.forzarAhora();

        const numero = getNumeroCotizacion();
        if (!numero) {
            btn.disabled = false;
            btn.innerHTML = textoOrig;
            alertaFront('error', 'Error', 'No se pudo asignar numero de cotizacion. Intenta de nuevo.');
            return;
        }

        btn.innerHTML = '📤 Enviando...';
        try {
            const resp = await fetch(`${URL_ENVIAR_GERENCIA}/${encodeURIComponent(numero)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ correo_gerente: correoGerente }),
            });
            const data = await resp.json();

            if (!resp.ok || !data.exito) {
                const msg = data.error || data.mensaje || `HTTP ${resp.status}`;
                console.error('[EnviarGerencia] Error:', data);
                alertaFront('error', 'No se pudo enviar', msg);
                return;
            }


            if (typeof Swal !== 'undefined') {
                await Swal.fire({
                    icon: 'success',
                    title: '¡Enviada a Aprobación!',
                    text: `Cotizacion ${data.numero_cotizacion} enviada. El aprobador recibirá un correo para aprobar o rechazar.`,
                    confirmButtonColor: '#10b981',
                    background: '#1e293b',
                    color: '#fff',
                    allowOutsideClick: false,
                });
            } else {
                alert(`Cotizacion ${data.numero_cotizacion} enviada a gerencia.`);
            }
            localStorage.removeItem('liderman_cotizacion');
            localStorage.removeItem('liderman_cliente_temp');
            sessionStorage.removeItem('editando_cot');
            estado.dirty = false;
            window.location.href = '/cotizador/cotizaciones';
        } catch (e) {
            console.error('[EnviarGerencia] Excepcion:', e);
            alertaFront('error', 'Error de conexion', e.message || 'No se pudo conectar con el servidor.');
        } finally {
            btn.disabled = false;
            btn.innerHTML = textoOrig;
        }
    }

    function alertaFront(icon, titulo, texto) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon, title: titulo, text: texto,
                confirmButtonColor: '#3b82f6',
                background: '#1e293b', color: '#fff',
            });
        } else {
            alert(`${titulo}\n\n${texto}`);
        }
    }


    document.addEventListener('DOMContentLoaded', () => {
        const btn = document.getElementById('btn-enviar-gerencia');
        if (btn) btn.addEventListener('click', handleEnviarGerencia);


        estado.timerRespaldo = setInterval(() => {
            if (estado.dirty && !estado.guardando) {
                ejecutarAutoguardado(false);
            } else {
                actualizarIndicador();
            }
        }, RESPALDO_MS);


        setInterval(actualizarIndicador, 10000);


        getNumeroCotizacion();
        actualizarIndicador();
    });

})();
