
document.addEventListener('DOMContentLoaded', () => {

    const enDashboard = !!document.getElementById('tabla-cotizaciones')
                     || !!document.getElementById('container-cotizaciones')
                     || /\/cotizador\/cotizaciones/.test(window.location.pathname);

    if (enDashboard) {
        cargarDashboardCotizaciones();
    }


    if (document.getElementById('modal-redactar-correo')) {

    } else {

    const modalHTML = `
    <div id="modal-redactar-correo" class="modal-overlay mail-modal-overlay" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; z-index:2000; align-items:center; justify-content:center;">
        <div class="modal-content mail-modal-content" style="width:90%; max-width:600px; padding:25px; border-radius:12px;">
            <div class="mail-modal-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; padding-bottom:15px;">
                <h3 class="mail-modal-title" style="margin:0; font-size:18px;">📧 Redactar Propuesta para Cliente</h3>
                <button onclick="document.getElementById('modal-redactar-correo').style.display='none'" class="mail-modal-close" style="background:none; border:none; cursor:pointer; font-size:20px;">&times;</button>
            </div>

            <div class="input-group" style="margin-bottom:15px;">
                <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">DESTINATARIO</label>
                <input type="email" id="correo-cliente" class="mail-modal-input" style="width:100%; padding:10px; border-radius:6px; box-sizing:border-box;">
            </div>

            <div class="input-group" style="margin-bottom:15px;">
                <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">ASUNTO</label>
                <input type="text" id="correo-asunto" class="mail-modal-input" style="width:100%; padding:10px; border-radius:6px; box-sizing:border-box;">
            </div>

            <div class="input-group" style="margin-bottom:20px;">
                <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">CUERPO DEL MENSAJE</label>
                <textarea id="correo-cuerpo" class="mail-modal-textarea" style="width:100%; height:180px; padding:10px; border-radius:6px; resize:none; font-family:inherit; box-sizing:border-box;"></textarea>
            </div>

            <div class="mail-modal-attachment" style="padding:10px; border-radius:6px; margin-bottom:20px; display:flex; align-items:center; gap:10px;">
                <span style="font-size:18px;">📄</span>
                <span id="nombre-adjunto-pdf" style="font-size:13px;">Generando PDF adjunto...</span>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:12px;">
                <button onclick="document.getElementById('modal-redactar-correo').style.display='none'" class="mail-modal-btn-cancel" style="padding:10px 20px; border:none; border-radius:6px; cursor:pointer;">Cancelar</button>
                <button id="btn-enviar-personalizado" onclick="enviarCorreoPersonalizado()" style="padding:10px 20px; background:#10b981; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Enviar Propuesta</button>
            </div>
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    }
});


const formatearDinero = (monto) => {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(monto || 0);
};

const formatearFecha = (fechaISO) => {
    if (!fechaISO) return '-';

    const opciones = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(fechaISO).toLocaleDateString('es-CL', opciones);
};


async function cargarDashboardCotizaciones() {
    try {

        const respuesta = await fetch('/cotizador/api/cotizaciones-dashboard');

        if (!respuesta.ok) throw new Error('Error al conectar con el servidor');

        const cotizaciones = await respuesta.json();

        actualizarMetricas(cotizaciones);
        pintarTabla(cotizaciones);

    } catch (error) {
        console.error('❌ Error cargando el dashboard:', error);
        const tbody = document.getElementById('tabla-cotizaciones-body');
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#ef4444; padding: 20px;">No se pudieron cargar las cotizaciones. Verifica que el servidor esté corriendo.</td></tr>`;
        }
    }
}


function actualizarMetricas(cotizaciones) {
    const total = cotizaciones.length;
    const borradores = cotizaciones.filter(c => c.estado && c.estado.toLowerCase() === 'borrador').length;
    const aprobadas = cotizaciones.filter(c => c.estado && c.estado.toLowerCase() === 'aprobada').length;


    const valorTotal = cotizaciones.reduce((suma, c) => suma + (parseFloat(c.facturacion_neta) || 0), 0);

    const metricasValues = document.querySelectorAll('.metric-value');
    if (metricasValues.length >= 4) {
        metricasValues[0].innerText = total;
        metricasValues[1].innerText = borradores;
        metricasValues[2].innerText = aprobadas;
        metricasValues[3].innerText = formatearDinero(valorTotal);
    }
}


function pintarTabla(cotizaciones) {
    const tbody = document.getElementById('tabla-cotizaciones-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (cotizaciones.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 30px; color:#64748b;">No hay cotizaciones registradas aún.</td></tr>';
        return;
    }

    cotizaciones.forEach((cot) => {

        const estadoLabel = cot.estado ? cot.estado.toLowerCase() : 'borrador';
        let claseEstado = 'badge-borrador';

        if (estadoLabel === 'aprobada') claseEstado = 'badge-aprobada';
        else if (estadoLabel === 'enviada') claseEstado = 'badge-enviada';
        else if (estadoLabel === 'rechazada') claseEstado = 'badge-rechazada';


        let botonesAccion = `
            <button class="dropdown-item" onclick="abrirModalResumen('${cot.numero_cotizacion}')">👁️ Ver / Editar</button>
        `;

        if (cot.estado === 'Aprobada' || cot.estado === 'Enviada') {
            botonesAccion += `
                <button class="dropdown-item" onclick="generarPDFCliente('${cot.numero_cotizacion}')">📥 Descargar PDF Comercial</button>
                <button class="dropdown-item" onclick="enviarAlCliente('${cot.numero_cotizacion}')">✉️ Enviar Directo</button>
                <button class="dropdown-item" onclick="abrirModalRedactarCorreo('${cot.numero_cotizacion}')">📧 Editar correo y enviar</button>
            `;
        } else if (cot.estado === 'Cliente Aceptó') {


        } else if (cot.estado === 'Cliente Rechazó') {

            botonesAccion += `
                <button class="dropdown-item" onclick="abrirModalCorreo('${cot.numero_cotizacion}')">📧 Re-enviar a aprobación interna</button>
                <button class="dropdown-item danger" onclick="eliminarCotizacionDashboard('${cot.numero_cotizacion}')">🗑️ Eliminar</button>
            `;
        } else {

            botonesAccion += `
                <button class="dropdown-item" onclick="abrirModalCorreo('${cot.numero_cotizacion}')">📧 Enviar para aprobación interna</button>
                <button class="dropdown-item danger" onclick="eliminarCotizacionDashboard('${cot.numero_cotizacion}')">🗑️ Eliminar</button>
            `;
        }


        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="text-align: center;">${formatearFecha(cot.fecha)}</td>
            <td class="cliente-bold" style="text-align: center;">${cot.cliente}</td>
            <td style="text-align: center;">${cot.lineas}</td>
            <td style="text-align: center;">
                <span class="badge ${claseEstado}">${cot.estado}</span>
            </td>
            <td class="venta-final" style="text-align: center;">${formatearDinero(cot.facturacion_neta)}</td>
            <td style="text-align: center; font-weight: bold; color: #10b981;">${cot.margen_servicio}%</td>
            <td style="text-align: center; font-weight: bold; color: #64748b;">${cot.rentabilidad_real}%</td>
            <td class="action-cell">
                <button class="btn-dots" onclick="toggleMenu('menu-${cot.numero_cotizacion}')">⋮</button>
                <div class="dropdown-menu" id="menu-${cot.numero_cotizacion}">
                    ${botonesAccion}
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}






async function abrirModalResumen(numeroCotizacion) {

    document.getElementById('modal-resumen').classList.add('active');
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));


    document.getElementById('modal-cliente').innerText = 'Cargando datos...';
    document.getElementById('modal-lineas-container').innerHTML = '';



    const btnEditar = document.querySelectorAll('.toggle-btn')[1];
    if (btnEditar) {
        btnEditar.onclick = () => {

            window.location.href = `/cotizador?editar=${numeroCotizacion}`;
        };
    }


    const btnExportar = document.querySelector('.btn-exportar');
    if (btnExportar) {

        btnExportar.onclick = () => generarPDFCliente(numeroCotizacion);
    }

    try {

        const respuesta = await fetch(`/cotizador/api/cotizacion-detalle/${numeroCotizacion}`);
        if (!respuesta.ok) throw new Error('Error al obtener el detalle');

        const datos = await respuesta.json();

        if (datos.exito) {
            const cabecera = datos.cabecera;
            const lineas = datos.lineas;


            document.getElementById('modal-cliente').innerText = cabecera.cliente || 'Cliente sin nombre';
            document.getElementById('modal-fecha').innerText = formatearFecha(cabecera.fecha);


            const contenedorLineas = document.getElementById('modal-lineas-container');

            let sumaRRHH = 0;
            let sumaLogistica = 0;
            let sumaExtras = 0;
            let sumaCostoBase = 0;
            let sumaMultas = 0;
            let sumaGastoFin = 0;

            let pctMultas = 0;
            let pctGastoFin = 0;
            if (lineas.length > 0) {
                pctMultas = parseFloat(lineas[0].pct_multas) || 0;
                pctGastoFin = parseFloat(lineas[0].pct_gasto_financiero) || 0;
            }

            document.getElementById('label-multas').innerText = `Monto Multas (${pctMultas}%)`;
            document.getElementById('label-gasto-fin').innerText = `Gasto Financiero (${pctGastoFin}%)`;

            lineas.forEach((linea, index) => {
                sumaRRHH += parseFloat(linea.rrhh_total) || 0;
                sumaLogistica += parseFloat(linea.logistica_total) || 0;
                sumaExtras += parseFloat(linea.extras_total) || 0;
                sumaCostoBase += parseFloat(linea.costo_base_total) || 0;
                sumaMultas += parseFloat(linea.monto_multas) || 0;
                sumaGastoFin += parseFloat(linea.monto_gasto_financiero) || 0;

                const divLinea = document.createElement('div');
                divLinea.className = 'linea-resumen-dark';
                divLinea.innerHTML = `
                    <span>#${index + 1} ${linea.nombre_puesto || 'Servicio'} - ${linea.nombre_instalacion}</span>
                    <span class="monto-destacado">${formatearDinero(linea.facturacion_neta)}</span>
                `;
                contenedorLineas.appendChild(divLinea);
            });


            document.getElementById('modal-rrhh').innerText = formatearDinero(sumaRRHH);
            document.getElementById('modal-logistica').innerText = formatearDinero(sumaLogistica);
            document.getElementById('modal-extras').innerText = formatearDinero(sumaExtras);
            document.getElementById('modal-costo-base').innerText = formatearDinero(sumaCostoBase);
            document.getElementById('modal-multas').innerText = formatearDinero(sumaMultas);
            document.getElementById('modal-gasto-fin').innerText = formatearDinero(sumaGastoFin);
            document.getElementById('modal-costo-real').innerText = formatearDinero(cabecera.costo_real_total);
            document.getElementById('modal-facturacion').innerText = formatearDinero(cabecera.facturacion_neta_total);


            let margenTotal = 0;
            if (cabecera.facturacion_neta_total > 0) {
                margenTotal = ((cabecera.facturacion_neta_total - cabecera.costo_real_total) / cabecera.facturacion_neta_total) * 100;
            }
            document.getElementById('modal-margen').innerText = `Margen: ${margenTotal.toFixed(1)}%`;
        }

    } catch (error) {
        console.error("❌ Error cargando detalle de cotización:", error);
        document.getElementById('modal-cliente').innerText = 'Error al cargar los datos';
    }
}



let cotizacionAEnviar = null;

function abrirModalCorreo(numeroCotizacion) {
    cotizacionAEnviar = numeroCotizacion;
    document.getElementById('modal-correo').classList.add('active');
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
}

async function enviarCorreo() {
    const input = document.querySelector('.input-correo');
    const correoDestino = input.value.trim();

    if (correoDestino === '') {
        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: 'warning',
                title: 'Falta el correo',
                text: 'Por favor, ingresa el correo de la jefatura.',
                background: '#1e293b',
                color: '#fff',
                confirmButtonColor: '#f59e0b'
            });
        } else {
            alert("Por favor, ingresa el correo del gerente.");
        }
        return;
    }

    const btn = document.querySelector('.btn-enviar-correo');
    const textoOriginal = btn.innerHTML;


    btn.innerHTML = "Enviando correo... ⏳";
    btn.style.opacity = "0.7";
    btn.disabled = true;

    try {

        const respuesta = await fetch('/cotizador/api/enviar-aprobacion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                numero_cotizacion: cotizacionAEnviar,
                correo_gerente: correoDestino
            })
        });

        const resultado = await respuesta.json();

        if (respuesta.ok) {

            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'success',
                    title: '¡Enviado a Revisión!',
                    text: resultado.mensaje,
                    confirmButtonColor: '#10b981',
                    background: '#1e293b',        
                    color: '#f8fafc',
                    allowOutsideClick: false     
                }).then(() => {

                    if (typeof cerrarModal === 'function') cerrarModal('modal-correo');
                    input.value = '';
                    window.location.reload();
                });
            } else {
                alert("✅ " + resultado.mensaje);
                if (typeof cerrarModal === 'function') cerrarModal('modal-correo');
                input.value = '';
                window.location.reload();
            }
        } else {

            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Error al enviar',
                    text: resultado.error || 'Ocurrió un problema inesperado.',
                    confirmButtonColor: '#ef4444',
                    background: '#1e293b',
                    color: '#f8fafc'
                });
            } else {
                alert("❌ Error: " + resultado.error);
            }
        }
    } catch (error) {
        console.error("Error al enviar:", error);

        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: 'error',
                title: 'Error de Conexión',
                text: 'No se pudo conectar con el servidor para enviar el correo.',
                confirmButtonColor: '#ef4444',
                background: '#1e293b',
                color: '#f8fafc'
            });
        } else {
            alert("❌ Error de conexión al intentar enviar el correo.");
        }
    } finally {

        btn.innerHTML = textoOriginal;
        btn.style.opacity = "1";
        btn.disabled = false;
    }
}


async function generarPDFCliente(numeroCotizacion) {
    const btn = event ? event.target : null;
    const textoOriginal = btn ? btn.innerText : "📥 Descargar PDF Comercial";


    if (btn && btn.classList.contains('dropdown-item')) {
        btn.innerText = "⏳ Generando PDF...";
    } else if (btn && btn.classList.contains('btn-exportar')) {
        btn.innerText = "⏳ Exportando...";
    }

    try {
        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();

        if (!data.exito) throw new Error("No se pudo cargar los detalles.");
        const cot = data.cotizacion;


        const vendedor = data.usuario_actual || {};
        const firmaNombre = vendedor.nombre || 'Representante Liderman';
        const firmaFono = vendedor.telefono || '+56 9 9818 5925';
        const firmaEmail = vendedor.email || 'contacto@liderman.cl';

        let listadoExtrasPDF = "";
        const nombresVistos = new Set();

        if (data.cotizacion && data.cotizacion.lineas_servicio) {
            data.cotizacion.lineas_servicio.forEach(linea => {
                if (linea.desglose && linea.desglose.extras && linea.desglose.extras.items) {
                    linea.desglose.extras.items.forEach(extra => {

                        let nombreLimpio = extra.nombre.split(' (')[0].split(' - ')[0].trim();

                        if (!nombresVistos.has(nombreLimpio)) {

                            nombreLimpio = nombreLimpio.replace(/\.$/, '');
                            listadoExtrasPDF += `<li style="margin-bottom: 8px;">Se incluye ${nombreLimpio}.</li>`;
                            nombresVistos.add(nombreLimpio);
                        }
                    });
                }
            });
        }

        const mesesNombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const hoy = new Date();
        const año = hoy.getFullYear();
        const mesCeros = String(hoy.getMonth() + 1).padStart(2, '0');
        const diaCeros = String(hoy.getDate()).padStart(2, '0');

        const numCotizacionCliente = `${año}${mesCeros}${diaCeros}`;
        const fechaTexto = `${mesesNombres[hoy.getMonth()]} ${diaCeros}, de ${año}`;

        const razonSocial = cot.cliente?.razon_social || 'Cliente Sin Nombre';
        const nombreContacto = cot.contacto?.nombre || 'A quien corresponda';

        let filasTablaHTML = '';
        if (cot.lineas_servicio && cot.lineas_servicio.length > 0) {
            cot.lineas_servicio.forEach(linea => {
                const rrhh = linea.desglose?.rrhh || {};

   
                let cargoCompleto = `${rrhh.cantidad_puestos || 1} Puestos de ${linea.tipoServicio || 'Guardias'} ${rrhh.horas_cant || 12} Hrs`;

                let horarioFijo = rrhh.horas || "A convenir";


                let sueldoLiquido = rrhh.remuneracion?.liquido || '$0';
                let facturacionNeta = linea.facturacionNeta || '$0';

                filasTablaHTML += `
                    <tr style="background-color: #ffffff; color: #000000; font-size: 13px;">
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${linea.instalacion || 'Instalación'}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${cargoCompleto}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${horarioFijo}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${rrhh.turno_texto || '-'}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${linea.dotacion || 0}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc;">
                            <div style="float: left;">$</div><div style="text-align: right;">${sueldoLiquido.replace('$', '').trim()}</div>
                        </td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc;">
                            <div style="float: left;">$</div><div style="text-align: right;">${facturacionNeta.replace('$', '').trim()}</div>
                        </td>
                    </tr>
                `;
            });
        }


        const logoUrl = window.location.origin + "/web/binary/company_logo";

        const plantillaHTML = `
            <div style="font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 15px; line-height: 1.5; padding: 0 45px;">
                <div style="margin-bottom: 40px;">
                    <img src="${logoUrl}" alt="Liderman" style="height: 90px;">
                </div>
                
                <h2 style="text-align: center; text-decoration: underline; font-size: 22px; font-weight: bold; margin-bottom: 40px;">COTIZACIÓN</h2>
                
                <table style="width: 100%; margin-bottom: 40px; border-collapse: collapse; font-size: 16px;">
                    <tr><td style="width: 200px; padding: 5px 0; font-weight: bold;">Número Cotización</td><td style="padding: 5px 0;">: ${numCotizacionCliente}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Fecha</td><td style="padding: 5px 0;">: ${fechaTexto}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Cliente</td><td style="padding: 5px 0;">: ${razonSocial}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Atención</td><td style="padding: 5px 0;">: ${nombreContacto}</td></tr>
                </table>
                
                <p style="font-size: 16px; margin-bottom: 20px;">En atención a vuestra solicitud, tenemos el agrado de cotizar el servicio según se indica.</p>
                <p style="font-size: 16px; margin-bottom: 30px;">La solicitud a cotizar es la siguiente:</p>
                
                <p style="font-size: 16px; font-weight: bold; margin-bottom: 5px;">1.- Propuesta Solicitada:</p>
                <p style="font-size: 16px; margin-bottom: 25px;">Servicio de Seguridad Preventiva y Disuasiva.</p>
                
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; border: 1px solid #cccccc;">
                    <thead>
                        <tr style="background-color: #b30000; color: #ffffff; font-size: 14px;">
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Instalación</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Cargo</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Horario</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Rol</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Dotación</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Sueldo Líquido</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Facturación Neta Mensual</th>
                        </tr>
                    </thead>
                    <tbody>${filasTablaHTML}</tbody>
                </table>
                
                <div style="font-size: 15px; text-align: justify;">
                    <p style="font-weight: bold; margin-bottom: 15px;">El servicio contempla lo siguiente:</p>
                    <ul style="padding-left: 25px; margin-bottom: 40px;">
                        ${listadoExtrasPDF}
                        <li style="margin-bottom: 8px;">Servicio por un mínimo de 12 meses de contrato.</li>
                        <li style="margin-bottom: 8px;">Supervisión operativa, que tiene como objetivo programar Rol de Servicio, controlar su cumplimiento, mantener a día las acreditaciones del personal que presta servicios de seguridad, autorizar permisos, vacaciones y relevos y especialmente mantener al cliente informado de las novedades del servicio.</li>
                        <li style="margin-bottom: 8px;">Confección de Ordenes del Puesto, para cada uno de los guardias, detallando en ellas todas sus obligaciones, atribuciones y prohibiciones.</li>
                        <li style="margin-bottom: 8px;">Visita mensual del área de Prevención de Riesgos para resolver todos los aspectos que puedan comprometer potencialmente la vida y la salud de personal, a través del control de las condiciones y acciones inseguras.</li>
                        <li style="margin-bottom: 8px;">Cambio de personal previa evaluación de desempeño.</li>
                        <li style="margin-bottom: 8px;">Acreditación de este servicio ante la autoridad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Ante cualquier novedad de relevancia procederemos a dar cuenta por e-mail de las novedades o bien la concurrencia de un supervisor.</li>
                        <li style="margin-bottom: 8px;">Reunión mensual para revisar el desempeño del servicio, para establecer procedimientos en forma conjunta que contribuyan al mejoramiento de los servicios.</li>
                        <li style="margin-bottom: 8px;">Registro de asistencia por georreferenciación de acuerdo al software que mantiene Liderman.</li>
                        <li style="margin-bottom: 8px;">Mensualmente se entrega el certificado emitido por Previred que respalda el pago de todas las imposiciones del personal destinado a la instalación.</li>
                        <li style="margin-bottom: 8px;">Pago de remuneración a nuestros colaboradores los días 05 de cada mes y su anticipo los días 15 de cada mes.</li>
                        <li style="margin-bottom: 8px;">Personal de Relevo o apresto en caso de imponderables.</li>
                        <li style="margin-bottom: 8px;">Las labores del guardia se encuentran enmarcadas en la Ley de seguridad Privada (21.659).</li>
                        <li style="margin-bottom: 8px;">El cliente deberá aportar las condiciones mínimas de higiene y seguridad exigida por las disposiciones laborales vigentes, llámese baños, vestidores, casilleros, garita, suministros básicos, (luz y agua potable) entre otros.</li>
                        <li style="margin-bottom: 8px;">El Uniforme propuesto en el proyecto de Seguridad es el autorizado por la entidad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Reajustabilidad: Para este contrato se considera un IPC anual y con un incremento de IMM cuando el gobierno indica que existirá algún costo asociado a remuneraciones, este monto será traspasado 100% a la tarifa.</li>
                        <li style="margin-bottom: 8px;">Las partes vienen a convenir que Liderman Spa, no se hará responsable por perdidas, hurtos o robos y/o falta de materiales, equipos o herramientas de la empresa mandante o de las empresas de subcontrato, a menos que el tribunal competente indique sentencia ejecutoriada en alguno de estos casos.</li>
                    </ul>
                    
                    <p style="margin-bottom: 20px;">La presente propuesta está basada en la información proporcionada por el cliente cualquier condición o requerimiento que nazca de la falta de alguna de estas condiciones será evaluada e informada oportunamente.</p>
                    
                    <p style="margin-bottom: 10px;">La presente cotización tiene una vigencia de 30 días.</p>
                    <p style="margin-bottom: 10px;">Ante cualquier duda, le rogamos contactarnos al n° teléfono ${firmaFono}.</p>
                    <p style="margin-bottom: 10px;">En caso de ser aceptada la presente cotización, rogamos a usted enviarla aceptada al correo señalado en pie de firma.</p>
                    <p style="margin-bottom: 50px;">Quedo a vuestra disposición, le saluda atentamente,</p>
                    
                    <div style="page-break-inside: avoid; margin-top: 40px;">
                        <p style="font-weight: bold; font-size: 16px; margin-bottom: 60px;">Liderman SpA</p>
                        
                        <div style="text-align: center;">
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">${firmaNombre}</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Representante Comercial</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Liderman Chile</p>
                            <p style="margin: 0; font-size: 15px;">Cel.: ${firmaFono}</p>
                            <p style="margin: 0; font-size: 15px;">Email: ${firmaEmail}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;


        const respuestaPDF = await fetch('/cotizador/api/generar-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: plantillaHTML })
        });


        if (!respuestaPDF.ok) {
            let errorBackend = "Error desconocido al generar PDF";
            try {
                const errorData = await respuestaPDF.json();
                errorBackend = errorData.error || errorBackend;
            } catch (e) { }
            throw new Error(errorBackend);
        }

        const blob = await respuestaPDF.blob();


        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
            const base64data = reader.result;
            try {
                await fetch('/cotizador/api/adjuntar-pdf-crm', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        numeroCotizacion: numeroCotizacion,
                        pdfBase64: base64data
                    })
                });


                if (typeof Swal !== 'undefined') {
                    Swal.fire({
                        toast: true,
                        position: 'bottom-end',
                        icon: 'success',
                        title: 'PDF respaldado en el CRM',
                        showConfirmButton: false,
                        timer: 3000,
                        background: '#1e293b',
                        color: '#fff'
                    });
                }
            } catch (e) { console.error("Error adjuntando al CRM:", e); }
        };


        const urlObj = window.URL.createObjectURL(blob);
        window.open(urlObj, '_blank');

    } catch (error) {
        console.error("❌ Error generando PDF:", error);

        if (typeof Swal !== 'undefined') {
            Swal.fire({
                icon: 'error',
                title: 'Fallo al Generar PDF',
                html: `Ocurrió un problema en el servidor:<br><br><span style="color:#ef4444; font-size:12px;">${error.message}</span>`,
                background: '#1e293b',
                color: '#fff',
                confirmButtonColor: '#ef4444'
            });
        } else {
            alert("Ocurrió un error al generar el PDF:\n" + error.message);
        }
    } finally {
        if (btn) btn.innerText = textoOriginal;
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
    }
}


async function enviarAlCliente(numeroCotizacion) {
    const btn = event ? event.target : null;
    const textoOriginal = btn ? btn.innerText : "✉️ Enviar al Cliente";

    if (btn) {
        btn.innerText = "⏳ Preparando envío...";
        btn.disabled = true;
    }

    try {
        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();

        if (!data.exito) throw new Error("No se pudo obtener la información de la cotización.");
        const cot = data.cotizacion;


        const vendedor = data.usuario_actual || {};
        const firmaNombre = vendedor.nombre || 'Representante Liderman';
        const firmaFono = vendedor.telefono || '+56 9 9818 5925';
        const firmaEmail = vendedor.email || 'contacto@liderman.cl';


        let listadoExtrasPDF = "";
        const nombresVistos = new Set();

        if (data.cotizacion && data.cotizacion.lineas_servicio) {
            data.cotizacion.lineas_servicio.forEach(linea => {
                if (linea.desglose && linea.desglose.extras && linea.desglose.extras.items) {
                    linea.desglose.extras.items.forEach(extra => {
   
                        let nombreLimpio = extra.nombre.split(' (')[0].split(' - ')[0].trim();

                        if (!nombresVistos.has(nombreLimpio)) {

                            nombreLimpio = nombreLimpio.replace(/\.$/, '');
                            listadoExtrasPDF += `<li style="margin-bottom: 8px;">Se incluye ${nombreLimpio}.</li>`;
                            nombresVistos.add(nombreLimpio);
                        }
                    });
                }
            });
        }


        const emailDestino = cot.contacto?.email;
        if (!emailDestino) {
            alert("⚠️ Error: El contacto no tiene un correo electrónico registrado.");
            return;
        }

        const mesesNombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const hoy = new Date();
        const año = hoy.getFullYear();
        const mesCeros = String(hoy.getMonth() + 1).padStart(2, '0');
        const diaCeros = String(hoy.getDate()).padStart(2, '0');
        const numCotizacionCliente = `${año}${mesCeros}${diaCeros}`;
        const fechaTexto = `${mesesNombres[hoy.getMonth()]} ${diaCeros}, de ${año}`;

        const razonSocial = cot.cliente?.razon_social || 'Cliente Sin Nombre';
        const nombreContacto = cot.contacto?.nombre || 'A quien corresponda';

        let filasTablaHTML = '';
        if (cot.lineas_servicio && cot.lineas_servicio.length > 0) {
            cot.lineas_servicio.forEach(linea => {
                const rrhh = linea.desglose?.rrhh || {};


                let cargoCompleto = `${rrhh.cantidad_puestos || 1} Puestos de ${linea.tipoServicio || 'Guardias'} ${rrhh.horas_cant || 12} Hrs`;

                let horarioFijo = rrhh.horas || "A convenir";

                filasTablaHTML += `
                    <tr style="background-color: #ffffff !important; color: #000000 !important;">
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${linea.instalacion || 'Instalación'}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${cargoCompleto}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${horarioFijo}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${rrhh.turno_texto || '-'}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${linea.dotacion || 0}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${rrhh.remuneracion?.liquido || '$0'}</td>
                        <td style="padding: 8px; border: 1px solid #aaaaaa;">${linea.facturacionNeta || '$0'}</td>
                    </tr>
                `;
            });
        }

        const logoUrl = window.location.origin + "/web/binary/company_logo";

        const plantillaHTML = `
            <div style="font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 15px; line-height: 1.5; padding: 0 45px;">
                <div style="margin-bottom: 40px;">
                    <img src="${logoUrl}" alt="Liderman" style="height: 90px;">
                </div>
                
                <h2 style="text-align: center; text-decoration: underline; font-size: 22px; font-weight: bold; margin-bottom: 40px;">COTIZACIÓN</h2>
                
                <table style="width: 100%; margin-bottom: 40px; border-collapse: collapse; font-size: 16px;">
                    <tr><td style="width: 200px; padding: 5px 0; font-weight: bold;">Número Cotización</td><td style="padding: 5px 0;">: ${numCotizacionCliente}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Fecha</td><td style="padding: 5px 0;">: ${fechaTexto}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Cliente</td><td style="padding: 5px 0;">: ${razonSocial}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Atención</td><td style="padding: 5px 0;">: ${nombreContacto}</td></tr>
                </table>
                
                <p style="font-size: 16px; margin-bottom: 20px;">En atención a vuestra solicitud, tenemos el agrado de cotizar el servicio según se indica.</p>
                <p style="font-size: 16px; margin-bottom: 30px;">La solicitud a cotizar es la siguiente:</p>
                
                <p style="font-size: 16px; font-weight: bold; margin-bottom: 5px;">1.- Propuesta Solicitada:</p>
                <p style="font-size: 16px; margin-bottom: 25px;">Servicio de Seguridad Preventiva y Disuasiva.</p>
                
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; text-align: center; border: 1px solid #aaaaaa;">
                    <thead>
                        <tr style="background-color: #d32f2f; color: #ffffff; font-size: 15px;">
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Instalación</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Cargo</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Horario</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Rol</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Dotación</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Sueldo Liquido</th>
                            <th style="padding: 12px 8px; border: 1px solid #aaaaaa;">Facturación Neta Mensual</th>
                        </tr>
                    </thead>
                    <tbody>${filasTablaHTML}</tbody>
                </table>
                
                <div style="font-size: 15px; text-align: justify;">
                    <p style="font-weight: bold; margin-bottom: 15px;">El servicio contempla lo siguiente:</p>
                    <ul style="padding-left: 25px; margin-bottom: 40px;">
                        ${listadoExtrasPDF}
                        <li style="margin-bottom: 8px;">Servicio por un mínimo de 12 meses de contrato.</li>
                        <li style="margin-bottom: 8px;">Supervisión operativa, que tiene como objetivo programar Rol de Servicio, controlar su cumplimiento, mantener a día las acreditaciones del personal que presta servicios de seguridad, autorizar permisos, vacaciones y relevos y especialmente mantener al cliente informado de las novedades del servicio.</li>
                        <li style="margin-bottom: 8px;">Confección de Ordenes del Puesto, para cada uno de los guardias, detallando en ellas todas sus obligaciones, atribuciones y prohibiciones.</li>
                        <li style="margin-bottom: 8px;">Visita mensual del área de Prevención de Riesgos para resolver todos los aspectos que puedan comprometer potencialmente la vida y la salud de personal, a través del control de las condiciones y acciones inseguras.</li>
                        <li style="margin-bottom: 8px;">Cambio de personal previa evaluación de desempeño.</li>
                        <li style="margin-bottom: 8px;">Acreditación de este servicio ante la autoridad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Ante cualquier novedad de relevancia procederemos a dar cuenta por e-mail de las novedades o bien la concurrencia de un supervisor.</li>
                        <li style="margin-bottom: 8px;">Reunión mensual para revisar el desempeño del servicio, para establecer procedimientos en forma conjunta que contribuyan al mejoramiento de los servicios.</li>
                        <li style="margin-bottom: 8px;">Registro de asistencia por georreferenciación de acuerdo al software que mantiene Liderman.</li>
                        <li style="margin-bottom: 8px;">Mensualmente se entrega el certificado emitido por Previred que respalda el pago de todas las imposiciones del personal destinado a la instalación.</li>
                        <li style="margin-bottom: 8px;">Pago de remuneración a nuestros colaboradores los días 05 de cada mes y su anticipo los días 15 de cada mes.</li>
                        <li style="margin-bottom: 8px;">Personal de Relevo o apresto en caso de imponderables.</li>
                        <li style="margin-bottom: 8px;">Las labores del guardia se encuentran enmarcadas en la Ley de seguridad Privada (21.659).</li>
                        <li style="margin-bottom: 8px;">El cliente deberá aportar las condiciones mínimas de higiene y seguridad exigida por las disposiciones laborales vigentes, llámese baños, vestidores, casilleros, garita, suministros básicos, (luz y agua potable) entre otros.</li>
                        <li style="margin-bottom: 8px;">El Uniforme propuesto en el proyecto de Seguridad es el autorizado por la entidad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Reajustabilidad: Para este contrato se considera un IPC anual y con un incremento de IMM cuando el gobierno indica que existirá algún costo asociado a remuneraciones, este monto será traspasado 100% a la tarifa.</li>
                        <li style="margin-bottom: 8px;">Las partes vienen a convenir que Liderman Spa, no se hará responsable por perdidas, hurtos o robos y/o falta de materiales, equipos o herramientas de la empresa mandante o de las empresas de subcontrato, a menos que el tribunal competente indique sentencia ejecutoriada en alguno de estos casos.</li>
                    </ul>
                    
                    <p style="margin-bottom: 20px;">La presente propuesta está basada en la información proporcionada por el cliente cualquier condición o requerimiento que nazca de la falta de alguna de estas condiciones será evaluada e informada oportunamente.</p>
                    
                    <p style="margin-bottom: 10px;">La presente cotización tiene una vigencia de 30 días.</p>
                    <p style="margin-bottom: 10px;">Ante cualquier duda, le rogamos contactarnos al n° teléfono ${firmaFono}.</p>
                    <p style="margin-bottom: 10px;">En caso de ser aceptada la presente cotización, rogamos a usted enviarla aceptada al correo señalado en pie de firma.</p>
                    <p style="margin-bottom: 50px;">Quedo a vuestra disposición, le saluda atentamente,</p>
                    
                    <div style="page-break-inside: avoid; margin-top: 40px;">
                        <p style="font-weight: bold; font-size: 16px; margin-bottom: 60px;">Liderman SpA</p>
                        
                        <div style="text-align: center;">
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">${firmaNombre}</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Representante Comercial</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Liderman Chile</p>
                            <p style="margin: 0; font-size: 15px;">Cel.: ${firmaFono}</p>
                            <p style="margin: 0; font-size: 15px;">Email: ${firmaEmail}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;


        const respuestaPDF = await fetch('/cotizador/api/generar-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: plantillaHTML })
        });

        if (!respuestaPDF.ok) throw new Error("Error en el servidor al generar PDF");


        const blob = await respuestaPDF.blob();


        const blobToBase64 = (blob) => {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(blob);
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
            });
        };
        const pdfBase64 = await blobToBase64(blob);

 
        const respuestaEnvio = await fetch('/cotizador/api/enviar-cotizacion-cliente', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                emailCliente: emailDestino,
                nombreCliente: cot.contacto.nombre,
                numeroCotizacion: numeroCotizacion,
                pdfBase64: pdfBase64,
                nombreArchivo: `Propuesta Económica ${cot.cliente.razon_social} - ${numCotizacionCliente}.pdf`
            })
        });

        const resultado = await respuestaEnvio.json();

        if (resultado.exito) {
            alert(`✅ ¡Éxito! La propuesta ha sido enviada al correo: ${emailDestino}`);
        } else {
            throw new Error(resultado.error);
        }

    } catch (error) {
        console.error("❌ Error en envío al cliente:", error);
        alert("No se pudo enviar la cotización por correo. Revisa la consola para más detalles.");
    } finally {
        if (btn) {
            btn.innerText = textoOriginal;
            btn.disabled = false;
        }
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
    }
}




async function cargarHistorial() {
    try {
        const respuesta = await fetch('/cotizador/api/cotizaciones-historial');
        const cotizaciones = await respuesta.json();
        pintarTablaHistorial(cotizaciones);
    } catch (error) {
        console.error("Error cargando historial:", error);
    }
}

function pintarTablaHistorial(cotizaciones) {

    actualizarMetricasHistorial(cotizaciones);

    const tbody = document.getElementById('tabla-historial-body');
    if (!tbody) return;

    tbody.innerHTML = '';

    if (cotizaciones.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 30px; color:#64748b;">No hay cotizaciones respondidas aún.</td></tr>';
        return;
    }

    cotizaciones.forEach((cot) => {

        let claseEstado = cot.estado === 'Cliente Aceptó' ? 'badge-aprobada' : 'badge-rechazada';


        let botonesAccion = '';
        if (cot.estado === 'Cliente Aceptó') {
            botonesAccion = `
                <button class="dropdown-item" style="color: #16a34a; font-weight: bold;" onclick="generarPlanillaWord('${cot.numero_cotizacion}')">
                    📄 Generar Planilla de Inicio
                </button>
                <button class="dropdown-item" onclick="abrirModalEnviarPlanilla('${cot.numero_cotizacion}')">📧 Enviar Planilla de Inicio</button>
            `;
        } else if (cot.estado === 'Cliente Rechazó') {

            const notasLimpias = cot.notas ? cot.notas.replace(/'/g, "\\'").replace(/"/g, "&quot;").replace(/\n/g, "\\n") : 'Sin motivo especificado';
            botonesAccion = `
                <button class="dropdown-item" style="color: #ef4444;" onclick="alert('Motivo de rechazo:\\n\\n${notasLimpias}')">
                    👁️ Ver Motivo de Rechazo
                </button>
            `;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="text-align: left;">${formatearFecha(cot.fecha)}</td>
            <td class="cliente-bold" style="text-align: left;">${cot.cliente}</td>
            <td style="text-align: center;">${cot.lineas}</td>
            <td style="text-align: center;">
                <span class="badge ${claseEstado}">${cot.estado}</span>
            </td>
            <td class="venta-final" style="text-align: right;">${formatearDinero(cot.facturacion_neta)}</td>
            <td style="text-align: center; font-weight: bold; color: #10b981;">${cot.margen_servicio}%</td>
            <td style="text-align: center; font-weight: bold; color: #64748b;">${cot.rentabilidad_real}%</td>
            <td class="action-cell">
                <button class="btn-dots" onclick="toggleMenu('menu-hist-${cot.numero_cotizacion}')">⋮</button>
                <div class="dropdown-menu" id="menu-hist-${cot.numero_cotizacion}">
                    ${botonesAccion}
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}





function mostrarSeccion(seccionId) {
    const seccionCotizaciones = document.getElementById('seccion-cotizaciones');
    const seccionHistorial = document.getElementById('seccion-historial');


    document.querySelectorAll('.nav-tabs button').forEach(btn => btn.classList.remove('active'));

    if (seccionId === 'historial') {
        seccionCotizaciones.style.display = 'none';
        seccionHistorial.style.display = 'block';
 
        document.querySelectorAll('.nav-tabs button')[0].classList.add('active');
    } else {
        seccionHistorial.style.display = 'none';
        seccionCotizaciones.style.display = 'block';

        document.querySelectorAll('.nav-tabs button')[1].classList.add('active');
    }
}





async function generarPlanillaWord(numeroCotizacion) {
    const btn = event ? event.target : null;
    const textoOriginal = btn ? btn.innerHTML : "📄 Generar Planilla de Inicio";

    if (btn) {
        btn.innerText = "⏳ Creando en servidor...";
        btn.disabled = true;
    }

    try {

        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();
        const cot = data.cotizacion;
        const form = cot.formulario_cliente || {};


        let catalogoUniformes = [];
        try {
            const resUnif = await fetch('/cotizador/api/uniformes');
            if (resUnif.ok) catalogoUniformes = await resUnif.json();
        } catch (e) { console.warn("No se pudo cargar catálogo de uniformes"); }


        const fDinero = (m) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(m || 0);


        let fechaInicioFmt = 'Pendiente';
        if (form.fecha_inicio_servicio) {
            const fArr = form.fecha_inicio_servicio.split('-');
            if (fArr.length === 3) {
                const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
                fechaInicioFmt = `${fArr[2]} de ${meses[parseInt(fArr[1]) - 1]} ${fArr[0]}`;
            }
        }


        let arrRemuneraciones = [];
        let arrEquipamiento = [];
        let arrUniforme = [];
        let arrExamen = [];
        let arrCapacitacion = [];
        let arrAlimentacion = [];
        let arrTransporte = [];
        let arrOtrosExtras = [];

        cot.lineas_servicio.forEach(linea => {
            const rrhh = linea.desglose?.rrhh || {};

            arrRemuneraciones.push({
                site: linea.instalacion,
                puesto: `${rrhh.cantidad_puestos || 1} Puestos de ${linea.tipoServicio}`,
                horario: rrhh.horas || '12',
                rol: rrhh.turno_texto || '-',
                dotacion: linea.dotacion || 1,
                renta: rrhh.remuneracion?.liquido || '$0',
                costoRem: rrhh.remuneracion?.costo_remuneracion || '$0'
            });

            (linea.desglose?.logistica?.items || []).forEach(eq => {
                let nombreL = eq.nombre.toLowerCase();
                if (nombreL.startsWith('uniforme')) {
                    arrUniforme.push({ ...eq, site: linea.instalacion });
                } else {
   
                    let costoMensual = (eq.precio * eq.cantidad) / (eq.meses || 1);
                    if (Math.round(costoMensual) > 0) {
                        arrEquipamiento.push({ ...eq, site: linea.instalacion });
                    }
                }
            });

            (linea.desglose?.extras?.items || []).forEach(ex => {
                let nombreL = ex.nombre.toLowerCase();
                if (nombreL.startsWith('exam') || nombreL.startsWith('exám')) arrExamen.push({ ...ex, site: linea.instalacion });
                else if (nombreL.startsWith('capacitaci') || nombreL.startsWith('curso')) arrCapacitacion.push({ ...ex, site: linea.instalacion });
                else if (nombreL.startsWith('transporte')) arrTransporte.push({ ...ex, site: linea.instalacion });
                else if (nombreL.includes('porciones a $')) arrAlimentacion.push({ ...ex, site: linea.instalacion });
                else arrOtrosExtras.push({ ...ex, site: linea.instalacion });
            });
        });


        const thStyle = "background-color: #b30000; color: #ffffff; border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;";
        const tdStyle = "border: 1px solid #000; padding: 6px;";

        let htmlRemuneraciones = '';
        arrRemuneraciones.forEach(r => {
            htmlRemuneraciones += `<tr>
                <td style="${tdStyle}">${r.site}</td>
                <td style="${tdStyle}">${r.puesto}</td>
                <td style="${tdStyle} text-align:center;">${r.horario}</td>
                <td style="${tdStyle} text-align:center;">${r.rol}</td>
                <td style="${tdStyle} text-align:center;">${r.dotacion}</td>
                <td style="${tdStyle} text-align:right;">${r.renta}</td>
                <td style="${tdStyle} text-align:right;">${r.costoRem}</td>
            </tr>`;
        });


        let htmlEquipamiento = '';
        arrEquipamiento.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlEquipamiento += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad || 1}</td>
                <td style="${tdStyle} text-align:center;">${e.meses || 12}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });

        let htmlUniforme = '';
        arrUniforme.forEach(u => {
            const match = u.nombre.match(/\((.*)\)/);
            if (match && match[1]) {
                const prendas = match[1].split(',').map(x => x.trim());


                const costoDeUnKit = u.precio;

                prendas.forEach((prendaInfo, pIdx) => {
                    let cantPrenda = 1;
                    let nombrePrenda = prendaInfo;
                    if (prendaInfo.includes('x ')) {
                        const partes = prendaInfo.split('x ');
                        cantPrenda = parseInt(partes[0].trim()) || 1;
                        nombrePrenda = partes.slice(1).join('x ').trim();
                    }

                    let cantTotal = cantPrenda * u.cantidad;
                    let precioUnitario = 0;

                    const found = catalogoUniformes.find(c => c.nombre.toUpperCase().includes(nombrePrenda.toUpperCase()));
                    if (found) precioUnitario = found.precio;

                    let totalFila = precioUnitario * cantTotal;

                    htmlUniforme += `<tr>
                        <td style="${tdStyle}">${nombrePrenda.toUpperCase()}</td>
                        <td style="${tdStyle} text-align:center;">${cantTotal}</td>
                        <td style="${tdStyle} text-align:center;">${u.meses || 12}</td>
                        <td style="${tdStyle} text-align:right;">${fDinero(precioUnitario)}</td>
                        <td style="${tdStyle} text-align:right;">${fDinero(totalFila)}</td>
                        ${pIdx === 0 ? `<td rowspan="${prendas.length}" style="${tdStyle} text-align:center; vertical-align:middle; font-weight:bold;">${fDinero(costoDeUnKit)}</td>` : ''}
                    </tr>`;
                });
            } else {
                let totalFila = u.precio * u.cantidad;
                htmlUniforme += `<tr>
                    <td style="${tdStyle}">${u.nombre.toUpperCase()}</td>
                    <td style="${tdStyle} text-align:center;">${u.cantidad}</td>
                    <td style="${tdStyle} text-align:center;">${u.meses || 12}</td>
                    <td style="${tdStyle} text-align:right;">${fDinero(u.precio)}</td>
                    <td style="${tdStyle} text-align:right;">${fDinero(totalFila)}</td>
                    <td style="${tdStyle} text-align:center; font-weight:bold;">${fDinero(u.precio)}</td>
                </tr>`;
            }
        });


        let htmlExtras = '';
        arrOtrosExtras.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlExtras += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad || 1}</td>
                <td style="${tdStyle} text-align:center;">${e.meses || 1}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });


        let htmlAlimentacion = '';
        arrAlimentacion.forEach(a => {
            let tipo = a.nombre.split('(')[0].trim();
            let porciones = "1", valorUnit = 0;
            let match = a.nombre.match(/\((.*?)\)/);
            if (match) {
                let partes = match[1].split(' porciones a $');
                if (partes.length === 2) {
                    porciones = partes[0].trim();
                    valorUnit = parseFloat(partes[1].trim());
                }
            }
            htmlAlimentacion += `<tr>
                <td style="${tdStyle}">${tipo}</td>
                <td style="${tdStyle} text-align:center;">${porciones}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(valorUnit)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(a.precio)}</td>
            </tr>`;
        });


        let htmlTransporte = '';
        arrTransporte.forEach(t => {
            let kms = 0, dias = 0, vueltas = 0;
            let matchKm = t.nombre.match(/\((.*?)[kK]m/);
            if (matchKm) kms = parseFloat(matchKm[1].trim().replace(',', '.'));

            let splitGuion = t.nombre.split(' - ');
            if (splitGuion.length > 1) {
                let stats = splitGuion[splitGuion.length - 1];
                let parts = stats.split(',');
                if (parts.length >= 2) {
                    dias = parseFloat(parts[0].replace(/Dias/gi, '').trim());
                    vueltas = parseFloat(parts[1].replace(/Vueltas/gi, '').trim());
                }
            }
            let kmsMensuales = kms * vueltas * dias;
            let valorKm = kmsMensuales > 0 ? (t.precio / kmsMensuales) : 0;
            let nombreLimpio = t.nombre.split('(')[0].trim();

            htmlTransporte += `<tr>
                <td style="${tdStyle}">${nombreLimpio}</td>
                <td style="${tdStyle} text-align:center;">${kms}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(valorKm)}</td>
                <td style="${tdStyle} text-align:center;">${vueltas}</td>
                <td style="${tdStyle} text-align:center;">${dias}</td>
                <td style="${tdStyle} text-align:center;">${kmsMensuales.toFixed(1)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(t.precio)}</td>
            </tr>`;
        });


        let htmlExamenes = '';
        arrExamen.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlExamenes += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad}</td>
                <td style="${tdStyle} text-align:center;">${e.meses}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });


        let htmlCapacitacion = '';
        arrCapacitacion.forEach(c => {
            let costoMensual = (c.precio * c.cantidad) / (c.meses || 1);
            htmlCapacitacion += `<tr>
                <td style="${tdStyle}">${c.nombre}</td>
                <td style="${tdStyle} text-align:center;">${c.cantidad}</td>
                <td style="${tdStyle} text-align:center;">${c.meses}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(c.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });


        const logoUrl = window.location.origin + "/web/binary/company_logo";

        const plantillaHTML = `
            <div style="font-family: Arial, sans-serif; color: #000; font-size: 13px; padding: 20px;">
                
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; border: 1px solid #000;">
                    <tr>
                        <td rowspan="3" style="width: 25%; text-align: center; border: 1px solid #000; padding: 15px;">
                            <img src="${logoUrl}" alt="Liderman" style="height: 65px;">
                        </td>
                        <td colspan="3" style="text-align: center; font-weight: bold; border: 1px solid #000; padding: 10px; font-size: 14px;">FORMULARIO DATOS DEL CLIENTE</td>
                    </tr>
                    <tr style="text-align: center; font-weight: bold; font-size: 11px;">
                        <td style="border: 1px solid #000; padding: 6px;">IDENTIFICACIÓN</td>
                        <td style="border: 1px solid #000; padding: 6px;">VERSIÓN</td>
                        <td style="border: 1px solid #000; padding: 6px;">FECHA DE REVISIÓN</td>
                    </tr>
                    <tr style="text-align: center; font-weight: bold; font-size: 11px;">
                        <td style="border: 1px solid #000; padding: 6px;">SGI-GC-REG-02</td>
                        <td style="border: 1px solid #000; padding: 6px;">02</td>
                        <td style="border: 1px solid #000; padding: 6px;">13-01-2026</td>
                    </tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                    <tr><th colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px; text-align: center; font-weight: bold;">ANTECEDENTES GENERALES</th></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Cliente</td><td style="border: 1px solid #000; padding: 6px;">${form.razon_social || cot.cliente.razon_social}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Rut Cliente</td><td style="border: 1px solid #000; padding: 6px;">${form.rut || cot.cliente.rut}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Razón Social</td><td style="border: 1px solid #000; padding: 6px;">${form.razon_social || cot.cliente.razon_social}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Giro</td><td style="border: 1px solid #000; padding: 6px;">${form.giro || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Dirección Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.dir_comercial || cot.cliente.direccion}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Dirección del Servicio</td><td style="border: 1px solid #000; padding: 6px;">${form.dir_servicio || 'Pendiente'}</td></tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                    <tr><th colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px; text-align: center; font-weight: bold;">DATOS REPRESENTANTE LEGAL</th></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Nombre Completo</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Rut. Representante legal</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_rut || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_mail || 'Pendiente'}</td></tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Nombre Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_nombre || cot.contacto.nombre}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_mail || cot.contacto.email}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_fono || cot.contacto.telefono}</td></tr>
                    
                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_mail || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_fono || 'Pendiente'}</td></tr>

                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_mail || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_fono || 'Pendiente'}</td></tr>
                    
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">${form.prev_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">E-mail Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">Pendiente</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">Pendiente</td></tr>
                </table>

                <div style="page-break-before: always;"></div>
                
                <p style="font-size: 16px; font-weight: bold; margin-bottom: 25px;">Fecha de inicio: <span style="background-color: yellow; padding: 2px 6px;">${fechaInicioFmt.toUpperCase()}</span></p>
                
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Remuneraciones:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Site</th>
                        <th style="${thStyle}">Puesto</th>
                        <th style="${thStyle}">Horario</th>
                        <th style="${thStyle}">Rol</th>
                        <th style="${thStyle}">Dotación</th>
                        <th style="${thStyle}">Renta liquida</th>
                        <th style="${thStyle}">Costo Rem</th>
                    </tr></thead>
                    <tbody>${htmlRemuneraciones}</tbody>
                </table>

                ${arrEquipamiento.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Equipamiento:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Equipamiento</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlEquipamiento}</tbody>
                </table>` : ''}

                ${arrUniforme.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Uniforme:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Uniforme</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Total</th>
                        <th style="${thStyle}">Total costeado</th>
                    </tr></thead>
                    <tbody>${htmlUniforme}</tbody>
                </table>` : ''}

                ${arrOtrosExtras.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Extras Logísticos (Sin Margen):</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlExtras}</tbody>
                </table>` : ''}

                ${arrTransporte.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Transporte:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Transporte</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">KMs</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Valor KM</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Viajes diarios</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Viajes mensuales</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">KMs Mensuales</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Facturación Neta</th>
                    </tr></thead>
                    <tbody>${htmlTransporte}</tbody>
                </table>` : ''}

                ${arrAlimentacion.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Alimentación:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Tipo de comida</th>
                        <th style="${thStyle}">Porciones</th>
                        <th style="${thStyle}">Valor de porciones</th>
                        <th style="${thStyle}">Costo Total</th>
                    </tr></thead>
                    <tbody>${htmlAlimentacion}</tbody>
                </table>` : ''}

                ${arrExamen.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Exámenes Preocupacionales:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlExamenes}</tbody>
                </table>` : ''}

                ${arrCapacitacion.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Capacitación:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlCapacitacion}</tbody>
                </table>` : ''}
            </div>
        `;


        const respuestaPDF = await fetch('/cotizador/api/generar-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: plantillaHTML })
        });

        if (!respuestaPDF.ok) throw new Error("Error en el servidor al generar PDF");

        const blob = await respuestaPDF.blob();
        const urlObj = window.URL.createObjectURL(blob);
        window.open(urlObj, '_blank');

    } catch (error) {
        console.error("❌ Error:", error);
        alert("Ocurrió un error al generar la Planilla de Inicio.");
    } finally {
        if (btn) {
            btn.innerHTML = textoOriginal;
            btn.disabled = false;
        }
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
    }
}





function actualizarMetricasHistorial(cotizaciones) {
    let totalAprobado = 0;
    let totalRechazado = 0;
    const rechazos = [];

    cotizaciones.forEach(cot => {
        const monto = parseFloat(cot.facturacion_neta) || 0;
        const estado = cot.estado ? cot.estado.trim() : '';

        if (estado === 'Cliente Aceptó') {
            totalAprobado += monto;
        }

        else if (estado === 'Cliente Rechazó' || estado === 'Rechazada') {
            totalRechazado += monto;


            let motivoLimpiado = "Sin motivo especificado";
            if (cot.notas) {
                const lineas = cot.notas.split('\n');


                motivoLimpiado = lineas[0]
                    .replace(/🚨 RECHAZADO POR CLIENTE:/gi, '')
                    .replace(/🚨 MOTIVO DE RECHAZO:/gi, '')
                    .replace(/🚨/g, '')
                    .trim();
            }

            rechazos.push({
                cotizacion: cot.numero_cotizacion,
                cliente: cot.cliente,
                motivo: motivoLimpiado
            });
        }
    });


    const lblAprobado = document.getElementById('hist-total-aprobado');
    const lblRechazado = document.getElementById('hist-total-rechazado');
    if (lblAprobado) lblAprobado.innerText = formatearDinero(totalAprobado);
    if (lblRechazado) lblRechazado.innerText = formatearDinero(totalRechazado);


    const contenedorRechazos = document.getElementById('hist-ranking-rechazos');
    if (contenedorRechazos) {
        if (rechazos.length === 0) {
            contenedorRechazos.innerHTML = '<span style="color: #64748b; font-style: italic; margin-top: 10px;">No hay cotizaciones rechazadas en este listado.</span>';
        } else {
            let htmlRechazos = '';
            rechazos.forEach(r => {
                htmlRechazos += `
                    <div style="background: rgba(255,255,255,0.05); padding: 8px 10px; border-radius: 6px; border-left: 3px solid #ef4444;">
                        <strong style="color: #f8fafc;">${r.cliente}</strong> <span style="color: #94a3b8; font-size: 10px;">(${r.cotizacion})</span><br>
                        <span style="color: #cbd5e1; font-style: italic;">"${r.motivo}"</span>
                    </div>
                `;
            });
            contenedorRechazos.innerHTML = htmlRechazos;
        }
    }
}






window.eliminarCotizacionDashboard = async function (numeroCotizacion) {


    const confirmacion = await Swal.fire({
        title: '¿Estás completamente seguro?',
        text: `Vas a eliminar la cotización ${numeroCotizacion}. Esto borrará permanentemente sus líneas, costos y datos asociados en Odoo. ¡No se puede deshacer!`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#334155', 
        confirmButtonText: 'Sí, eliminar para siempre',
        cancelButtonText: 'Cancelar',
        background: '#1e293b',
        color: '#fff',
        reverseButtons: true
    });


    if (!confirmacion.isConfirmed) {
        return;
    }


    try {
        Swal.fire({
            title: 'Eliminando...',
            text: 'Borrando registros en Odoo',
            background: '#1e293b',
            color: '#fff',
            allowOutsideClick: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        const respuesta = await fetch(`/cotizador/api/eliminar-cotizacion/${numeroCotizacion}`, {
            method: 'DELETE'
        });

        const data = await respuesta.json();


        if (data.exito) {
            Swal.fire({
                icon: 'success',
                title: '¡Eliminada!',
                text: data.mensaje,
                confirmButtonColor: '#10b981',
                background: '#1e293b',
                color: '#fff'
            }).then(() => {

                window.location.reload();
            });
        } else {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: data.error,
                confirmButtonColor: '#ef4444',
                background: '#1e293b',
                color: '#fff'
            });
        }
    } catch (error) {
        console.error('Error al intentar eliminar:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error de conexión',
            text: 'No se pudo contactar al servidor de Odoo.',
            confirmButtonColor: '#ef4444',
            background: '#1e293b',
            color: '#fff'
        });
    }
};




let pdfAdjuntoBase64 = null;
let cotIDActualEnvio = null;

async function abrirModalRedactarCorreo(numeroCotizacion) {
    cotIDActualEnvio = numeroCotizacion;
    const modal = document.getElementById('modal-redactar-correo');
    const btnEnviar = document.getElementById('btn-enviar-personalizado');
    const labelAdjunto = document.getElementById('nombre-adjunto-pdf');

    modal.style.display = 'flex';
    btnEnviar.disabled = true;
    btnEnviar.style.opacity = "0.5";
    labelAdjunto.innerText = "⏳ Procesando propuesta económica...";

    try {
        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();
        const cot = data.cotizacion;

        document.getElementById('correo-cliente').value = cot.contacto?.email || "";
        document.getElementById('correo-asunto').value = `Propuesta Económica Liderman - ${cot.cliente.razon_social}`;
        document.getElementById('correo-cuerpo').value = `Estimado(a) ${cot.contacto.nombre},\n\nAdjunto enviamos la propuesta económica para los servicios de seguridad solicitados.\n\nQuedamos atentos a sus comentarios.\n\nAtentamente,\n${data.usuario_actual?.nombre || 'Liderman Chile'}`;

        pdfAdjuntoBase64 = await obtenerBase64Propuesta(numeroCotizacion);

        if (pdfAdjuntoBase64) {
            btnEnviar.disabled = false;
            btnEnviar.style.opacity = "1";
            labelAdjunto.innerText = `✅ Propuesta_${numeroCotizacion}.pdf listo para enviar.`;
        } else {
            labelAdjunto.innerText = "❌ Error al generar el PDF adjunto.";
        }
    } catch (e) {
        console.error("Error cargando ventana:", e);
    }
}

async function obtenerBase64Propuesta(numeroCotizacion) {
    try {

        try {
            const resExistente = await fetch(`/cotizador/api/get-pdf-existente/${numeroCotizacion}/propuesta`);
            const dataExistente = await resExistente.json();
            if (dataExistente.exito && dataExistente.pdf_base64) {
                console.log(`[obtenerBase64Propuesta] Reusando PDF existente: ${dataExistente.nombre_archivo}`);
                return `data:application/pdf;base64,${dataExistente.pdf_base64}`;
            }
        } catch (e) {
            console.warn('[obtenerBase64Propuesta] get-pdf-existente fallo, regenerando:', e);
        }


        
        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();
        if (!data.exito) return null;

        const cot = data.cotizacion;
        const vendedor = data.usuario_actual || {};
        const firmaNombre = vendedor.nombre || 'Representante Liderman';
        const firmaFono = vendedor.telefono || '+56 9 9818 5925';
        const firmaEmail = vendedor.email || 'contacto@liderman.cl';

        let listadoExtrasPDF = "";
        const nombresVistos = new Set();
        if (cot.lineas_servicio) {
            cot.lineas_servicio.forEach(linea => {
                if (linea.desglose?.extras?.items) {
                    linea.desglose.extras.items.forEach(extra => {
                        let nombreLimpio = extra.nombre.split(' (')[0].split(' - ')[0].trim().replace(/\.$/, '');
                        if (!nombresVistos.has(nombreLimpio)) {
                            listadoExtrasPDF += `<li style="margin-bottom: 8px;">Se incluye ${nombreLimpio}.</li>`;
                            nombresVistos.add(nombreLimpio);
                        }
                    });
                }
            });
        }

        const mesesNombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
        const hoy = new Date();
        const año = hoy.getFullYear();
        const mesCeros = String(hoy.getMonth() + 1).padStart(2, '0');
        const diaCeros = String(hoy.getDate()).padStart(2, '0');
        const numCotizacionCliente = `${año}${mesCeros}${diaCeros}`;
        const fechaTexto = `${mesesNombres[hoy.getMonth()]} ${diaCeros}, de ${año}`;

        const razonSocial = cot.cliente?.razon_social || 'Cliente Sin Nombre';
        const nombreContacto = cot.contacto?.nombre || 'A quien corresponda';

        let filasTablaHTML = '';
        if (cot.lineas_servicio) {
            cot.lineas_servicio.forEach(linea => {
                const rrhh = linea.desglose?.rrhh || {};
                let cargoCompleto = `${rrhh.cantidad_puestos || 1} Puestos de ${linea.tipoServicio || 'Guardias'} ${rrhh.horas_cant || 12} Hrs`;
                let horarioFijo = rrhh.horas || "A convenir";
                let sueldoLiquido = rrhh.remuneracion?.liquido || '$0';
                let facturacionNeta = linea.facturacionNeta || '$0';

                filasTablaHTML += `
                    <tr style="background-color: #ffffff; color: #000000; font-size: 13px;">
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${linea.instalacion || 'Instalación'}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${cargoCompleto}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${horarioFijo}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${rrhh.turno_texto || '-'}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center;">${linea.dotacion || 0}</td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc;">
                            <div style="float: left;">$</div><div style="text-align: right;">${sueldoLiquido.replace('$', '').trim()}</div>
                        </td>
                        <td style="padding: 12px 8px; border: 1px solid #cccccc;">
                            <div style="float: left;">$</div><div style="text-align: right;">${facturacionNeta.replace('$', '').trim()}</div>
                        </td>
                    </tr>
                `;
            });
        }

        const logoUrl = window.location.origin + "/web/binary/company_logo";


        const plantillaHTML = `
            <div style="font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 15px; line-height: 1.5; padding: 0 45px;">
                <div style="margin-bottom: 40px;">
                    <img src="${logoUrl}" alt="Liderman" style="height: 90px;">
                </div>
                
                <h2 style="text-align: center; text-decoration: underline; font-size: 22px; font-weight: bold; margin-bottom: 40px;">COTIZACIÓN</h2>
                
                <table style="width: 100%; margin-bottom: 40px; border-collapse: collapse; font-size: 16px;">
                    <tr><td style="width: 200px; padding: 5px 0; font-weight: bold;">Número Cotización</td><td style="padding: 5px 0;">: ${numCotizacionCliente}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Fecha</td><td style="padding: 5px 0;">: ${fechaTexto}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Cliente</td><td style="padding: 5px 0;">: ${razonSocial}</td></tr>
                    <tr><td style="padding: 5px 0; font-weight: bold;">Atención</td><td style="padding: 5px 0;">: ${nombreContacto}</td></tr>
                </table>
                
                <p style="font-size: 16px; margin-bottom: 20px;">En atención a vuestra solicitud, tenemos el agrado de cotizar el servicio según se indica.</p>
                <p style="font-size: 16px; margin-bottom: 30px;">La solicitud a cotizar es la siguiente:</p>
                
                <p style="font-size: 16px; font-weight: bold; margin-bottom: 5px;">1.- Propuesta Solicitada:</p>
                <p style="font-size: 16px; margin-bottom: 25px;">Servicio de Seguridad Preventiva y Disuasiva.</p>
                
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; border: 1px solid #cccccc;">
                    <thead>
                        <tr style="background-color: #b30000; color: #ffffff; font-size: 14px;">
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Instalación</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Cargo</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Horario</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Rol</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Dotación</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Sueldo Líquido</th>
                            <th style="padding: 12px 8px; border: 1px solid #cccccc; text-align: center; font-weight: bold;">Facturación Neta Mensual</th>
                        </tr>
                    </thead>
                    <tbody>${filasTablaHTML}</tbody>
                </table>
                
                <div style="font-size: 15px; text-align: justify;">
                    <p style="font-weight: bold; margin-bottom: 15px;">El servicio contempla lo siguiente:</p>
                    <ul style="padding-left: 25px; margin-bottom: 40px;">
                        ${listadoExtrasPDF}
                        <li style="margin-bottom: 8px;">Servicio por un mínimo de 12 meses de contrato.</li>
                        <li style="margin-bottom: 8px;">Supervisión operativa, que tiene como objetivo programar Rol de Servicio, controlar su cumplimiento, mantener a día las acreditaciones del personal que presta servicios de seguridad, autorizar permisos, vacaciones y relevos y especialmente mantener al cliente informado de las novedades del servicio.</li>
                        <li style="margin-bottom: 8px;">Confección de Ordenes del Puesto, para cada uno de los guardias, detallando en ellas todas sus obligaciones, atribuciones y prohibiciones.</li>
                        <li style="margin-bottom: 8px;">Visita mensual del área de Prevención de Riesgos para resolver todos los aspectos que puedan comprometer potencialmente la vida y la salud de personal, a través del control de las condiciones y acciones inseguras.</li>
                        <li style="margin-bottom: 8px;">Cambio de personal previa evaluación de desempeño.</li>
                        <li style="margin-bottom: 8px;">Acreditación de este servicio ante la autoridad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Ante cualquier novedad de relevancia procederemos a dar cuenta por e-mail de las novedades o bien la concurrencia de un supervisor.</li>
                        <li style="margin-bottom: 8px;">Reunión mensual para revisar el desempeño del servicio, para establecer procedimientos en forma conjunta que contribuyan al mejoramiento de los servicios.</li>
                        <li style="margin-bottom: 8px;">Registro de asistencia por georreferenciación de acuerdo al software que mantiene Liderman.</li>
                        <li style="margin-bottom: 8px;">Mensualmente se entrega el certificado emitido por Previred que respalda el pago de todas las imposiciones del personal destinado a la instalación.</li>
                        <li style="margin-bottom: 8px;">Pago de remuneración a nuestros colaboradores los días 05 de cada mes y su anticipo los días 15 de cada mes.</li>
                        <li style="margin-bottom: 8px;">Personal de Relevo o apresto en caso de imponderables.</li>
                        <li style="margin-bottom: 8px;">Las labores del guardia se encuentran enmarcadas en la Ley de seguridad Privada (21.659).</li>
                        <li style="margin-bottom: 8px;">El cliente deberá aportar las condiciones mínimas de higiene y seguridad exigida por las disposiciones laborales vigentes, llámese baños, vestidores, casilleros, garita, suministros básicos, (luz y agua potable) entre otros.</li>
                        <li style="margin-bottom: 8px;">El Uniforme propuesto en el proyecto de Seguridad es el autorizado por la entidad fiscalizadora.</li>
                        <li style="margin-bottom: 8px;">Reajustabilidad: Para este contrato se considera un IPC anual y con un incremento de IMM cuando el gobierno indica que existirá algún costo asociado a remuneraciones, este monto será traspasado 100% a la tarifa.</li>
                        <li style="margin-bottom: 8px;">Las partes vienen a convenir que Liderman Spa, no se hará responsable por perdidas, hurtos o robos y/o falta de materiales, equipos o herramientas de la empresa mandante o de las empresas de subcontrato, a menos que el tribunal competente indique sentencia ejecutoriada en alguno de estos casos.</li>
                    </ul>
                    
                    <p style="margin-bottom: 20px;">La presente propuesta está basada en la información proporcionada por el cliente cualquier condición o requerimiento que nazca de la falta de alguna de estas condiciones será evaluada e informada oportunamente.</p>
                    
                    <p style="margin-bottom: 10px;">La presente cotización tiene una vigencia de 30 días.</p>
                    <p style="margin-bottom: 10px;">Ante cualquier duda, le rogamos contactarnos al n° teléfono ${firmaFono}.</p>
                    <p style="margin-bottom: 10px;">En caso de ser aceptada la presente cotización, rogamos a usted enviarla aceptada al correo señalado en pie de firma.</p>
                    <p style="margin-bottom: 50px;">Quedo a vuestra disposición, le saluda atentamente,</p>
                    
                    <div style="page-break-inside: avoid; margin-top: 40px;">
                        <p style="font-weight: bold; font-size: 16px; margin-bottom: 60px;">Liderman SpA</p>
                        
                        <div style="text-align: center;">
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">${firmaNombre}</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Representante Comercial</p>
                            <p style="margin: 0; font-weight: bold; font-size: 15px;">Liderman Chile</p>
                            <p style="margin: 0; font-size: 15px;">Cel.: ${firmaFono}</p>
                            <p style="margin: 0; font-size: 15px;">Email: ${firmaEmail}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const resPDF = await fetch('/cotizador/api/generar-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: plantillaHTML })
        });

        if (!resPDF.ok) return null;

        const blob = await resPDF.blob();
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(blob);
        });
    } catch (err) {
        return null;
    }
}

async function enviarCorreoPersonalizado() {
    const btn = document.getElementById('btn-enviar-personalizado');
    const dataEnvio = {
        emailCliente: document.getElementById('correo-cliente').value,
        asuntoCustom: document.getElementById('correo-asunto').value,
        cuerpoCustom: document.getElementById('correo-cuerpo').value,
        numeroCotizacion: cotIDActualEnvio,
        pdfBase64: pdfAdjuntoBase64,
        nombreArchivo: `Propuesta_Liderman_${cotIDActualEnvio}.pdf`
    };

    if (!dataEnvio.pdfBase64) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({ icon: 'warning', title: 'PDF no listo', text: 'Espera a que termine de generarse el PDF adjunto.' });
        } else { alert("PDF no listo, espera un momento."); }
        return;
    }

    btn.innerText = "Enviando... ⏳";
    btn.disabled = true;

    try {
        const res = await fetch('/cotizador/api/enviar-cotizacion-cliente', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataEnvio)
        });

        const result = await res.json();
        if (result.exito) {

            document.getElementById('modal-redactar-correo').style.display = 'none';


            const cleanURL = new URL(window.location.href);
            cleanURL.searchParams.delete('abrir_modal');
            cleanURL.searchParams.delete('_t');
            sessionStorage.removeItem('auto_abrir_modal');


            sessionStorage.setItem('cotizacion_state', 'enviada_cliente');
            sessionStorage.setItem('cotizacion_state_label', 'Enviada al Cliente');

            if (typeof Swal !== 'undefined') {
                Swal.fire({ icon: 'success', title: '¡Enviado!', text: 'La propuesta fue enviada y registrada en el historial.' })
                    .then(() => {
                        window.location.href = cleanURL.toString();
                    });
            } else {
                alert("Enviado con éxito");
                window.location.href = cleanURL.toString();
            }
        } else {
            throw new Error(result.error || "Ocurrió un error en el servidor");
        }
    } catch (e) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({ icon: 'error', title: 'Error al Enviar', text: e.message });
        } else { alert("Error al enviar: " + e.message); }
    } finally {
        btn.innerText = "Enviar Propuesta";
        btn.disabled = false;
    }
}





const modalEnviarPlanillaHTML = `
<div id="modal-enviar-planilla" class="modal-overlay mail-modal-overlay" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; z-index:2100; align-items:center; justify-content:center;">
    <div class="modal-content mail-modal-content" style="width:90%; max-width:650px; padding:25px; border-radius:12px;">
        <div class="mail-modal-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; padding-bottom:15px;">
            <h3 class="mail-modal-title" style="margin:0; font-size:18px;">📧 Enviar Planilla de Inicio de Servicios</h3>
            <button onclick="document.getElementById('modal-enviar-planilla').style.display='none'" class="mail-modal-close" style="background:none; border:none; cursor:pointer; font-size:20px;">&times;</button>
        </div>

        <div style="margin-bottom:15px;">
            <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">DESTINATARIOS (Separar por coma para varios)</label>
            <input type="text" id="planilla-emails" placeholder="ejemplo1@liderman.cl, ejemplo2@cliente.cl" class="mail-modal-input" style="width:100%; padding:10px; border-radius:6px; box-sizing:border-box;">
        </div>

        <div style="margin-bottom:15px;">
            <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">ASUNTO</label>
            <input type="text" id="planilla-asunto" class="mail-modal-input" style="width:100%; padding:10px; border-radius:6px; box-sizing:border-box;">
        </div>

        <div style="margin-bottom:15px;">
            <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">OPCIONES DE PLANILLA</label>
            <select id="planilla-tipo-envio" class="mail-modal-select" style="width:100%; padding:10px; border-radius:6px;">
                <option value="sin_facturacion">Enviar SIN cuadro de facturación</option>
                <option value="con_facturacion">Enviar CON cuadro de facturación</option>
            </select>
        </div>

        <div style="margin-bottom:20px;">
            <label class="mail-modal-label" style="display:block; font-size:12px; margin-bottom:5px;">MENSAJE</label>
            <textarea id="planilla-cuerpo" class="mail-modal-textarea" style="width:100%; height:120px; padding:10px; border-radius:6px; resize:none; font-family:inherit; box-sizing:border-box;"></textarea>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:12px;">
            <button onclick="document.getElementById('modal-enviar-planilla').style.display='none'" class="mail-modal-btn-cancel" style="padding:10px 20px; border:none; border-radius:6px; cursor:pointer;">Cancelar</button>
            <button id="btn-confirmar-envio-planilla" style="padding:10px 20px; background:#ef4444; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Enviar Planilla</button>
        </div>
    </div>
</div>`;
if (!document.getElementById('modal-enviar-planilla')) {
    document.body.insertAdjacentHTML('beforeend', modalEnviarPlanillaHTML);
}

let cotIDGlobalPlanilla = null;

async function abrirModalEnviarPlanilla(numeroCotizacion) {
    cotIDGlobalPlanilla = numeroCotizacion;
    const modal = document.getElementById('modal-enviar-planilla');
    modal.style.display = 'flex';

    try {
        const res = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const d = await res.json();
        const cot = d.cotizacion;

        document.getElementById('planilla-emails').value = ""; 
        document.getElementById('planilla-asunto').value = `Planilla de Inicio de Servicio - ${cot.cliente.razon_social}`;
        

        document.getElementById('planilla-cuerpo').value = `Estimado Equipo,\n\nAdjuntamos la planilla de inicio para el nuevo servicio de seguridad de ${cot.cliente.razon_social}.\n\nSaludos cordiales.`;

        document.getElementById('btn-confirmar-envio-planilla').onclick = () => procesarEnvioPlanilla(numeroCotizacion);
    } catch (e) { console.error(e); }
}

/**
 * Reenvia el correo de aprobacion a un aprobador, sin cambiar el estado de
 * la cotizacion. Se dispara desde el boton "Reenviar a Aprobación" de la
 * vista form de la cotizacion (action_reenviar_a_aprobacion) cuando el
 * estado es 'enviada'.
 */
async function reenviarAprobacion(numeroCotizacion) {
    if (typeof Swal === 'undefined') {
        alert('Falta la libreria de dialogos. Recarga la pagina.');
        return;
    }

    const r = await Swal.fire({
        title: '¿Reenviar a Aprobación?',
        html: 'El correo de aprobacion sera reenviado al aprobador indicado. El estado de la cotizacion no cambia.<br/><br/>Ingresa el correo del aprobador:',
        input: 'email',
        inputPlaceholder: 'aprobador@liderman.cl',
        showCancelButton: true,
        confirmButtonColor: '#16a34a',
        cancelButtonColor: '#475569',
        confirmButtonText: 'Si, reenviar',
        cancelButtonText: 'Cancelar',
        reverseButtons: true,
        inputValidator: (val) => !val ? 'Debes ingresar el correo del aprobador' : null,
    });
    if (!r.isConfirmed) return;
    const correoGerente = r.value;

    try {
        const resp = await fetch(`/cotizador/api/reenviar-gerencia/${encodeURIComponent(numeroCotizacion)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correo_gerente: correoGerente }),
        });
        const data = await resp.json();

        if (!resp.ok || !data.exito) {
            const msg = data.error || data.mensaje || `HTTP ${resp.status}`;
            console.error('[ReenviarAprobacion] Error:', data);
            Swal.fire({
                icon: 'error',
                title: 'No se pudo reenviar',
                text: msg,
                confirmButtonColor: '#3b82f6',
            });
            return;
        }

        await Swal.fire({
            icon: 'success',
            title: '¡Correo reenviado!',
            text: `El correo de aprobacion fue reenviado a ${correoGerente}.`,
            confirmButtonColor: '#10b981',
        });
    } catch (e) {
        console.error('[ReenviarAprobacion] Excepcion:', e);
        Swal.fire({
            icon: 'error',
            title: 'Error de conexion',
            text: e.message || 'No se pudo conectar con el servidor.',
            confirmButtonColor: '#3b82f6',
        });
    }
}

async function procesarEnvioPlanilla(numero) {
    const btn = document.getElementById('btn-confirmar-envio-planilla');
    const tipo = document.getElementById('planilla-tipo-envio').value;

    btn.innerText = "⏳ Generando y Enviando...";
    btn.disabled = true;

    try {

        const includeFacturacion = (tipo === 'con_facturacion');
        const pdfBase64 = await obtenerBase64Planilla(numero, includeFacturacion);

        const payload = {
            numeroCotizacion: numero,
            emails: document.getElementById('planilla-emails').value,
            asunto: document.getElementById('planilla-asunto').value,
            mensaje: document.getElementById('planilla-cuerpo').value,
            pdfBase64: pdfBase64,
            nombreArchivo: `Planilla_Inicio_${numero}.pdf`
        };

        const res = await fetch('/cotizador/api/enviar-planilla-inicio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const r = await res.json();
        if (r.exito) {
            document.getElementById('modal-enviar-planilla').style.display = 'none';


            const cleanURL = new URL(window.location.href);
            cleanURL.searchParams.delete('abrir_modal');
            cleanURL.searchParams.delete('_t');
            sessionStorage.removeItem('auto_abrir_modal');

            Swal.fire({ icon: 'success', title: '¡Enviado!', text: 'La planilla ha sido enviada a los destinatarios.' })
                .then(() => {
                    window.location.href = cleanURL.toString();
                });
        } else {
            throw new Error(r.error || 'Ocurrio un error en el servidor');
        }
    } catch (e) {
        if (typeof Swal !== 'undefined') {
            Swal.fire({ icon: 'error', title: 'Error al enviar planilla', text: e.message || String(e) });
        } else {
            alert("Error al enviar planilla: " + e);
        }
    } finally {
        btn.innerText = "Enviar Planilla";
        btn.disabled = false;
    }
}



async function obtenerBase64Planilla(numeroCotizacion, conFacturacion) {
    try {

        try {
            const resExistente = await fetch(`/cotizador/api/get-pdf-existente/${numeroCotizacion}/planilla`);
            const dataExistente = await resExistente.json();
            if (dataExistente.exito && dataExistente.pdf_base64) {
                console.log(`[obtenerBase64Planilla] Reusando PDF existente: ${dataExistente.nombre_archivo}`);
                return `data:application/pdf;base64,${dataExistente.pdf_base64}`;
            }
        } catch (e) {
            console.warn('[obtenerBase64Planilla] get-pdf-existente fallo, regenerando:', e);
        }


        const respuesta = await fetch(`/cotizador/api/cotizacion-edicion/${numeroCotizacion}`);
        const data = await respuesta.json();
        const cot = data.cotizacion;
        const form = cot.formulario_cliente || {};


        let catalogoUniformes = [];
        try {
            const resUnif = await fetch('/cotizador/api/uniformes');
            if (resUnif.ok) catalogoUniformes = await resUnif.json();
        } catch(e) { console.warn("No se pudo cargar catálogo de uniformes"); }

        const fDinero = (m) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(m || 0);


        let fechaInicioFmt = 'Pendiente';
        if (form.fecha_inicio_servicio) {
            const fArr = form.fecha_inicio_servicio.split('-');
            if (fArr.length === 3) {
                const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
                fechaInicioFmt = `${fArr[2]} de ${meses[parseInt(fArr[1]) - 1]} ${fArr[0]}`;
            }
        }


        let arrRemuneraciones = [];
        let arrEquipamiento = [];
        let arrUniforme = [];
        let arrExamen = [];
        let arrCapacitacion = [];
        let arrAlimentacion = [];
        let arrTransporte = [];
        let arrOtrosExtras = [];


        let totalNetaMensual = 0;
        let totalHorasGlobal = 0;

        cot.lineas_servicio.forEach(linea => {
            const rrhh = linea.desglose?.rrhh || {};
            

            totalNetaMensual += parseFloat((linea.facturacionNeta || '0').toString().replace(/\D/g, '')) || 0;
            totalHorasGlobal += parseFloat(rrhh.total_horas_mes) || 0;

            arrRemuneraciones.push({
                site: linea.instalacion,
                puesto: `${rrhh.cantidad_puestos || 1} Puestos de ${linea.tipoServicio}`,
                horario: rrhh.horas || '12',
                rol: rrhh.turno_texto || '-',
                dotacion: linea.dotacion || 1,
                renta: rrhh.remuneracion?.liquido || '$0',
                costoRem: rrhh.remuneracion?.costo_remuneracion || '$0'
            });

            (linea.desglose?.logistica?.items || []).forEach(eq => {
                let nombreL = eq.nombre.toLowerCase();
                if (nombreL.startsWith('uniforme')) {
                    arrUniforme.push({ ...eq, site: linea.instalacion });
                } else {
                    let costoMensual = (eq.precio * eq.cantidad) / (eq.meses || 1);
                    if (Math.round(costoMensual) > 0) arrEquipamiento.push({ ...eq, site: linea.instalacion });
                }
            });

            (linea.desglose?.extras?.items || []).forEach(ex => {
                let nombreL = ex.nombre.toLowerCase();
                if (nombreL.startsWith('exam') || nombreL.startsWith('exám')) arrExamen.push({ ...ex, site: linea.instalacion });
                else if (nombreL.startsWith('capacitaci') || nombreL.startsWith('curso')) arrCapacitacion.push({ ...ex, site: linea.instalacion });
                else if (nombreL.startsWith('transporte')) arrTransporte.push({ ...ex, site: linea.instalacion });
                else if (nombreL.includes('porciones a $')) arrAlimentacion.push({ ...ex, site: linea.instalacion });
                else arrOtrosExtras.push({ ...ex, site: linea.instalacion });
            });
        });


        const thStyle = "background-color: #b30000; color: #ffffff; border: 1px solid #000; padding: 8px; text-align: center; font-weight: bold;";
        const tdStyle = "border: 1px solid #000; padding: 6px;";

        let htmlRemuneraciones = '';
        arrRemuneraciones.forEach(r => {
            htmlRemuneraciones += `<tr>
                <td style="${tdStyle}">${r.site}</td>
                <td style="${tdStyle}">${r.puesto}</td>
                <td style="${tdStyle} text-align:center;">${r.horario}</td>
                <td style="${tdStyle} text-align:center;">${r.rol}</td>
                <td style="${tdStyle} text-align:center;">${r.dotacion}</td>
                <td style="${tdStyle} text-align:right;">${r.renta}</td>
                <td style="${tdStyle} text-align:right;">${r.costoRem}</td>
            </tr>`;
        });

        let htmlEquipamiento = '';
        arrEquipamiento.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlEquipamiento += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad || 1}</td>
                <td style="${tdStyle} text-align:center;">${e.meses || 12}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });

        let htmlUniforme = '';
        arrUniforme.forEach(u => {
            const match = u.nombre.match(/\((.*)\)/);
            if (match && match[1]) {
                const prendas = match[1].split(',').map(x => x.trim());
                const costoDeUnKit = u.precio; 

                prendas.forEach((prendaInfo, pIdx) => {
                    let cantPrenda = 1;
                    let nombrePrenda = prendaInfo;
                    if (prendaInfo.includes('x ')) {
                        const partes = prendaInfo.split('x ');
                        cantPrenda = parseInt(partes[0].trim()) || 1;
                        nombrePrenda = partes.slice(1).join('x ').trim();
                    }
                    let cantTotal = cantPrenda * u.cantidad;
                    let precioUnitario = 0;
                    
                    const found = catalogoUniformes.find(c => c.nombre.toUpperCase().includes(nombrePrenda.toUpperCase()));
                    if (found) precioUnitario = found.precio;

                    let totalFila = precioUnitario * cantTotal;

                    htmlUniforme += `<tr>
                        <td style="${tdStyle}">${nombrePrenda.toUpperCase()}</td>
                        <td style="${tdStyle} text-align:center;">${cantTotal}</td>
                        <td style="${tdStyle} text-align:center;">${u.meses || 12}</td>
                        <td style="${tdStyle} text-align:right;">${fDinero(precioUnitario)}</td>
                        <td style="${tdStyle} text-align:right;">${fDinero(totalFila)}</td>
                        ${pIdx === 0 ? `<td rowspan="${prendas.length}" style="${tdStyle} text-align:center; vertical-align:middle; font-weight:bold;">${fDinero(costoDeUnKit)}</td>` : ''}
                    </tr>`;
                });
            } else {
                let totalFila = u.precio * u.cantidad;
                htmlUniforme += `<tr>
                    <td style="${tdStyle}">${u.nombre.toUpperCase()}</td>
                    <td style="${tdStyle} text-align:center;">${u.cantidad}</td>
                    <td style="${tdStyle} text-align:center;">${u.meses || 12}</td>
                    <td style="${tdStyle} text-align:right;">${fDinero(u.precio)}</td>
                    <td style="${tdStyle} text-align:right;">${fDinero(totalFila)}</td>
                    <td style="${tdStyle} text-align:center; font-weight:bold;">${fDinero(u.precio)}</td>
                </tr>`;
            }
        });

        let htmlExtras = '';
        arrOtrosExtras.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlExtras += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad || 1}</td>
                <td style="${tdStyle} text-align:center;">${e.meses || 1}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });

        let htmlAlimentacion = '';
        arrAlimentacion.forEach(a => {
            let tipo = a.nombre.split('(')[0].trim();
            let porciones = "1", valorUnit = 0;
            let match = a.nombre.match(/\((.*?)\)/);
            if(match) {
                let partes = match[1].split(' porciones a $');
                if(partes.length === 2) {
                    porciones = partes[0].trim();
                    valorUnit = parseFloat(partes[1].trim());
                }
            }
            htmlAlimentacion += `<tr>
                <td style="${tdStyle}">${tipo}</td>
                <td style="${tdStyle} text-align:center;">${porciones}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(valorUnit)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(a.precio)}</td>
            </tr>`;
        });

        let htmlTransporte = '';
        arrTransporte.forEach(t => {
            let kms=0, dias=0, vueltas=0;
            let matchKm = t.nombre.match(/\((.*?)[kK]m/);
            if(matchKm) kms = parseFloat(matchKm[1].trim().replace(',', '.'));

            let splitGuion = t.nombre.split(' - ');
            if(splitGuion.length > 1) {
                let stats = splitGuion[splitGuion.length-1];
                let parts = stats.split(',');
                if(parts.length >= 2) {
                    dias = parseFloat(parts[0].replace(/Dias/gi,'').trim());
                    vueltas = parseFloat(parts[1].replace(/Vueltas/gi,'').trim());
                }
            }
            let kmsMensuales = kms * vueltas * dias;
            let valorKm = kmsMensuales > 0 ? (t.precio / kmsMensuales) : 0;
            let nombreLimpio = t.nombre.split('(')[0].trim();

            htmlTransporte += `<tr>
                <td style="${tdStyle}">${nombreLimpio}</td>
                <td style="${tdStyle} text-align:center;">${kms}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(valorKm)}</td>
                <td style="${tdStyle} text-align:center;">${vueltas}</td>
                <td style="${tdStyle} text-align:center;">${dias}</td>
                <td style="${tdStyle} text-align:center;">${kmsMensuales.toFixed(1)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(t.precio)}</td>
            </tr>`;
        });

        let htmlExamenes = '';
        arrExamen.forEach(e => {
            let costoMensual = (e.precio * e.cantidad) / (e.meses || 1);
            htmlExamenes += `<tr>
                <td style="${tdStyle}">${e.nombre}</td>
                <td style="${tdStyle} text-align:center;">${e.cantidad}</td>
                <td style="${tdStyle} text-align:center;">${e.meses}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(e.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });

        let htmlCapacitacion = '';
        arrCapacitacion.forEach(c => {
            let costoMensual = (c.precio * c.cantidad) / (c.meses || 1);
            htmlCapacitacion += `<tr>
                <td style="${tdStyle}">${c.nombre}</td>
                <td style="${tdStyle} text-align:center;">${c.cantidad}</td>
                <td style="${tdStyle} text-align:center;">${c.meses}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(c.precio)}</td>
                <td style="${tdStyle} text-align:right;">${fDinero(costoMensual)}</td>
            </tr>`;
        });


        let cuadroFacturacionHTML = "";
        if (conFacturacion) {
            const valorHH = totalHorasGlobal > 0 ? (totalNetaMensual / totalHorasGlobal) : 0;
            cuadroFacturacionHTML = `
                <h3 style="font-size: 15px; text-decoration: underline; margin-top: 30px; margin-bottom: 10px;">Cuadro de Facturación:</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                    <tr>
                        <td style="border: 1px solid #000; padding: 8px; background-color: #cccccc; width: 50%; font-weight: bold;">Facturación neta mensual</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: right;">${fDinero(totalNetaMensual)}</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #000; padding: 8px; background-color: #cccccc; font-weight: bold;">Cantidad HH</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: right;">${totalHorasGlobal.toLocaleString('es-CL')} Hrs</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid #000; padding: 8px; background-color: #cccccc; font-weight: bold;">Valor HH</td>
                        <td style="border: 1px solid #000; padding: 8px; text-align: right;">${fDinero(valorHH)}</td>
                    </tr>
                </table>
            `;
        }

        const logoUrl = window.location.origin + "/web/binary/company_logo";


        const plantillaHTML = `
            <div style="font-family: Arial, sans-serif; color: #000; font-size: 13px; padding: 20px;">
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; border: 1px solid #000;">
                    <tr>
                        <td rowspan="3" style="width: 25%; text-align: center; border: 1px solid #000; padding: 15px;">
                            <img src="${logoUrl}" alt="Liderman" style="height: 65px;">
                        </td>
                        <td colspan="3" style="text-align: center; font-weight: bold; border: 1px solid #000; padding: 10px; font-size: 14px;">FORMULARIO DATOS DEL CLIENTE</td>
                    </tr>
                    <tr style="text-align: center; font-weight: bold; font-size: 11px;">
                        <td style="border: 1px solid #000; padding: 6px;">IDENTIFICACIÓN</td>
                        <td style="border: 1px solid #000; padding: 6px;">VERSIÓN</td>
                        <td style="border: 1px solid #000; padding: 6px;">FECHA DE REVISIÓN</td>
                    </tr>
                    <tr style="text-align: center; font-weight: bold; font-size: 11px;">
                        <td style="border: 1px solid #000; padding: 6px;">SGI-GC-REG-02</td>
                        <td style="border: 1px solid #000; padding: 6px;">02</td>
                        <td style="border: 1px solid #000; padding: 6px;">13-01-2026</td>
                    </tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                    <tr><th colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px; text-align: center; font-weight: bold;">ANTECEDENTES GENERALES</th></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Cliente</td><td style="border: 1px solid #000; padding: 6px;">${form.razon_social || cot.cliente.razon_social}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Rut Cliente</td><td style="border: 1px solid #000; padding: 6px;">${form.rut || cot.cliente.rut}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Razón Social</td><td style="border: 1px solid #000; padding: 6px;">${form.razon_social || cot.cliente.razon_social}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Giro</td><td style="border: 1px solid #000; padding: 6px;">${form.giro || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Dirección Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.dir_comercial || cot.cliente.direccion}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Dirección del Servicio</td><td style="border: 1px solid #000; padding: 6px;">${form.dir_servicio || 'Pendiente'}</td></tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px;">
                    <tr><th colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px; text-align: center; font-weight: bold;">DATOS REPRESENTANTE LEGAL</th></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Nombre Completo</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Rut. Representante legal</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_rut || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail</td><td style="border: 1px solid #000; padding: 6px;">${form.rep_mail || 'Pendiente'}</td></tr>
                </table>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px; width: 35%;">Nombre Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_nombre || cot.contacto.nombre}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_mail || cot.contacto.email}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto Comercial</td><td style="border: 1px solid #000; padding: 6px;">${form.com_fono || cot.contacto.telefono}</td></tr>
                    
                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_mail || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto Operativo</td><td style="border: 1px solid #000; padding: 6px;">${form.op_fono || 'Pendiente'}</td></tr>

                    <tr><td colspan="2" style="background-color: #cccccc; border: 1px solid #000; padding: 6px;"></td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Mail Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_mail || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto de Finanzas</td><td style="border: 1px solid #000; padding: 6px;">${form.fin_fono || 'Pendiente'}</td></tr>
                    
                    <tr><td style="border: 1px solid #000; padding: 6px;">Nombre Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">${form.prev_nombre || 'Pendiente'}</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">E-mail Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">Pendiente</td></tr>
                    <tr><td style="border: 1px solid #000; padding: 6px;">Fono Contacto de Prevención de Riesgos</td><td style="border: 1px solid #000; padding: 6px;">Pendiente</td></tr>
                </table>

                <div style="page-break-before: always;"></div>
                
                <p style="font-size: 16px; font-weight: bold; margin-bottom: 25px;">Fecha de inicio: <span style="background-color: yellow; padding: 2px 6px;">${fechaInicioFmt.toUpperCase()}</span></p>
                
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Remuneraciones:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Site</th>
                        <th style="${thStyle}">Puesto</th>
                        <th style="${thStyle}">Horario</th>
                        <th style="${thStyle}">Rol</th>
                        <th style="${thStyle}">Dotación</th>
                        <th style="${thStyle}">Renta liquida</th>
                        <th style="${thStyle}">Costo Rem</th>
                    </tr></thead>
                    <tbody>${htmlRemuneraciones}</tbody>
                </table>

                ${arrEquipamiento.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Equipamiento:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Equipamiento</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlEquipamiento}</tbody>
                </table>` : ''}

                ${arrUniforme.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Uniforme:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Uniforme</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Total</th>
                        <th style="${thStyle}">Total costeado</th>
                    </tr></thead>
                    <tbody>${htmlUniforme}</tbody>
                </table>` : ''}

                ${arrOtrosExtras.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Extras Logísticos (Sin Margen):</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlExtras}</tbody>
                </table>` : ''}

                ${arrTransporte.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Transporte:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Transporte</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">KMs</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Valor KM</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Viajes diarios</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Viajes mensuales</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">KMs Mensuales</th>
                        <th style="background-color: #9ca3af; border: 1px solid #000; padding: 8px; text-align: center; color: black; font-weight: bold;">Facturación Neta</th>
                    </tr></thead>
                    <tbody>${htmlTransporte}</tbody>
                </table>` : ''}

                ${arrAlimentacion.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Alimentación:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Tipo de comida</th>
                        <th style="${thStyle}">Porciones</th>
                        <th style="${thStyle}">Valor de porciones</th>
                        <th style="${thStyle}">Costo Total</th>
                    </tr></thead>
                    <tbody>${htmlAlimentacion}</tbody>
                </table>` : ''}

                ${arrExamen.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Exámenes Preocupacionales:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlExamenes}</tbody>
                </table>` : ''}

                ${arrCapacitacion.length > 0 ? `
                <h3 style="font-size: 15px; text-decoration: underline; margin-bottom: 10px;">Capacitación:</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 35px; font-size: 12px;">
                    <thead><tr>
                        <th style="${thStyle}">Detalle</th>
                        <th style="${thStyle}">Cantidad</th>
                        <th style="${thStyle}">Pr (mes)</th>
                        <th style="${thStyle}">Costo</th>
                        <th style="${thStyle}">Mes</th>
                    </tr></thead>
                    <tbody>${htmlCapacitacion}</tbody>
                </table>` : ''}

                ${cuadroFacturacionHTML}
                
            </div>
        `;

        const respuestaPDF = await fetch('/cotizador/api/generar-pdf', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: plantillaHTML })
        });

        if (!respuestaPDF.ok) throw new Error("Error en el servidor al generar el PDF base64");

        const blob = await respuestaPDF.blob();
        

        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(blob);
        });

    } catch (error) {
        console.error("Error al obtener base64 de planilla:", error);
        return null;
    }
}







