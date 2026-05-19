import json
import logging
import os
import subprocess
import time
import traceback
import pytz
from markupsafe import Markup

from odoo import fields, http
from odoo.http import request
from odoo.tools import consteq
from datetime import datetime
from werkzeug.exceptions import NotFound

_logger = logging.getLogger(__name__)

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                          'static', 'src', 'cotizador')


def _json_response(data, status=200):
    return request.make_response(
        json.dumps(data, ensure_ascii=False, default=str),
        headers=[('Content-Type', 'application/json; charset=utf-8')],
        status=status,
    )


def _limpiar_num(valor):

    if not valor:
        return 0.0
    if isinstance(valor, (int, float)):
        v = float(valor)

        if v > 0 and (v % 1 != 0) and v < 1000:
            v = round(v * 1000)
        return float(v)
    return float(str(valor).replace('$', '').replace('.', '').replace(',', '.').strip() or 0)


def _parse_decimal(valor):

    if valor in (None, '', False):
        return 0.0
    if isinstance(valor, (int, float)):
        return float(valor)
    try:

        s = str(valor).replace('$', '').replace(',', '.').strip()
        return float(s or 0)
    except (ValueError, TypeError):
        return 0.0


def _formatear_clp(monto):

    try:
        return '${:,.0f}'.format(float(monto or 0)).replace(',', '.')
    except Exception:
        return '$0'


def _es_admin():

    try:
        return request.env.user.has_group('base.group_system')
    except Exception:
        return False


def _firma_usuario_html():

    try:
        firma = request.env.user.signature or ''
    except Exception:
        firma = ''
    if not firma.strip():
        return ''
    return (
        '<div style="margin-top: 30px; padding-top: 20px; '
        'border-top: 1px solid #e2e8f0; font-family: Arial, sans-serif; '
        'color: #334155; font-size: 13px; line-height: 1.5;">'
        f'{firma}'
        '</div>'
    )


class CotizadorFrontend(http.Controller):

    @http.route('/cotizador', type='http', auth='user', website=False)
    def cotizador_index(self, **kwargs):
        html_path = os.path.join(STATIC_DIR, 'index.html')
        with open(html_path, 'r', encoding='utf-8') as f:
            content = f.read()
        return request.make_response(content, headers=[('Content-Type', 'text/html; charset=utf-8')])

    @http.route('/cotizador/cotizaciones', type='http', auth='user', website=False)
    def cotizador_cotizaciones(self, **kwargs):
        html_path = os.path.join(STATIC_DIR, 'cotizaciones.html')
        with open(html_path, 'r', encoding='utf-8') as f:
            content = f.read()
        return request.make_response(content, headers=[('Content-Type', 'text/html; charset=utf-8')])


class CotizadorAPI(http.Controller):



    @http.route('/cotizador/api/puestos', type='http', auth='user', methods=['GET'], csrf=False)
    def get_puestos(self, **kwargs):
        puestos = request.env['liderman.puesto'].sudo().search_read(
            [('active', '=', True)], ['id', 'name', 'descripcion']
        )
        result = [{'id_puesto': p['id'], 'nombre_puesto': p['name']} for p in puestos]
        return _json_response(result)

    @http.route('/cotizador/api/pautas', type='http', auth='user', methods=['GET'], csrf=False)
    def get_pautas(self, **kwargs):
        pautas = request.env['liderman.pauta.turno'].sudo().search_read(
            [('active', '=', True)], ['id', 'name']
        )
        result = [{'id_pauta': p['id'], 'nombre_formato': p['name']} for p in pautas]
        return _json_response(result)




    @http.route('/cotizador/api/buscar-cliente/<string:rut>', type='http', auth='user',
                methods=['GET'], csrf=False)
    def buscar_cliente_por_rut(self, rut, **kwargs):
        partner = request.env['res.partner'].sudo().search(
            [('vat', '=', rut), ('is_company', '=', True)], limit=1
        )
        if partner:
            return _json_response({
                'encontrado': True,
                'cliente': {
                    'razon_social': partner.name,
                    'rubro': getattr(partner, 'x_studio_sector_econmico', '') or partner.x_rubro or '',
                    'direccion': partner.street or '',
                }
            })
        return _json_response({'encontrado': False})
    



    @http.route('/cotizador/api/lead-data/<int:lead_id>', type='http', auth='user', methods=['GET'], csrf=False)
    def get_lead_data(self, lead_id, **kwargs):
        try:
            lead = request.env['crm.lead'].sudo().browse(lead_id)

            if not lead.exists():
                return request.make_response(json.dumps({'exito': False, 'error': 'Lead no existe'}), headers=[('Content-Type', 'application/json')])

            def get_str(record, field_name):
                if record and hasattr(record, field_name):
                    val = getattr(record, field_name)
                    if val:
                        if hasattr(val, 'name') and val.name:
                            return str(val.name)
                        return str(val)
                return ''


            empresa = False
            if hasattr(lead, 'x_studio_empresa'):
                empresa = lead.x_studio_empresa
            if not empresa:
                empresa = lead.partner_id.parent_id or (lead.partner_id if lead.partner_id.is_company else False)

            nombre_empresa = get_str(empresa, 'name') or get_str(lead, 'partner_name')


            direccion_partes = []
            if empresa:
                if get_str(empresa, 'street'):
                    direccion_partes.append(get_str(empresa, 'street'))
                if get_str(empresa, 'city'):
                    direccion_partes.append(get_str(empresa, 'city'))
                if get_str(empresa, 'state_id'):
                    direccion_partes.append(get_str(empresa, 'state_id'))
            direccion_completa = ', '.join(direccion_partes)

            rubro_str = (
                get_str(empresa, 'x_studio_sector_econmico')
                or get_str(empresa, 'x_rubro')
            )


            contacto = lead.partner_id
            datos = {
                'exito': True,
                'cliente': {
                    'razon_social': nombre_empresa,
                    'rut': get_str(empresa, 'vat'),
                    'rubro': rubro_str,
                    'direccion': direccion_completa,
                },
                'contacto': {
                    'nombre': get_str(contacto, 'name') or get_str(lead, 'contact_name'),
                    'cargo': get_str(contacto, 'function') or get_str(lead, 'function'),
                    'telefono': get_str(contacto, 'phone') or get_str(lead, 'phone'),
                    'email': get_str(contacto, 'email') or get_str(lead, 'email_from'),
                },
                'notas_cotizacion': get_str(lead, 'description')
            }

            return request.make_response(json.dumps(datos), headers=[('Content-Type', 'application/json')])

        except Exception as e:
            _logger.exception("Error al extraer Lead")
            return request.make_response(json.dumps({'exito': False, 'error': str(e)}), headers=[('Content-Type', 'application/json')])



    @http.route('/cotizador/api/puestos', type='http', auth='user', methods=['GET'], csrf=False)
    def get_puestos(self, **kwargs):
        try:

            puestos_rec = request.env['liderman.puesto'].sudo().search([])
            
            data = [{
                'id_puesto': p.id, 
                'nombre_puesto': p.name
            } for p in puestos_rec]
            
            return request.make_response(
                json.dumps(data), 
                headers=[('Content-Type', 'application/json')]
            )
        except Exception as e:
            _logger.error(f"Error en API Puestos: {str(e)}")
            return request.make_response(json.dumps([]), headers=[('Content-Type', 'application/json')])


    @http.route('/cotizador/api/pautas', type='http', auth='user', methods=['GET'], csrf=False)
    def get_pautas(self, **kwargs):
        try:

            pautas_rec = request.env['liderman.pauta.turno'].sudo().search([])
            

            data = [{
                'id_pauta': p.id, 
                'nombre_formato': p.name
            } for p in pautas_rec]
            
            return request.make_response(
                json.dumps(data), 
                headers=[('Content-Type', 'application/json')]
            )
        except Exception as e:
            _logger.error(f"Error en API Pautas: {str(e)}")
            return request.make_response(json.dumps([]), headers=[('Content-Type', 'application/json')])



    @http.route('/cotizador/api/uniformes', type='http', auth='user', methods=['GET'], csrf=False)
    def get_uniformes(self, **kwargs):
        try:

            productos = request.env['product.template'].sudo().search([('default_code', '=like', 'UNIF-%')])
            
            data = [{
                'id_producto': p.id,
                'codigo': p.default_code,
                'nombre': p.name,
                'precio': p.standard_price
            } for p in productos]
            
            return request.make_response(json.dumps(data), headers=[('Content-Type', 'application/json')])
        except Exception as e:
            _logger.error(f"Error en API Uniformes: {str(e)}")
            return request.make_response(json.dumps([]), headers=[('Content-Type', 'application/json')])
        

    

    @http.route('/cotizador/api/logistica', type='http', auth='user', methods=['GET'], csrf=False)
    def get_logistica(self, **kwargs):
        try:
            productos = request.env['product.template'].sudo().search([('default_code', '=like', 'LOG-%')])
            
            data = [{
                'codigo': p.default_code,
                'nombre': p.name,
                'precio': p.standard_price
            } for p in productos]
            
            return request.make_response(json.dumps(data), headers=[('Content-Type', 'application/json')])
        except Exception as e:
            return request.make_response(json.dumps([]), headers=[('Content-Type', 'application/json')])



    @http.route('/cotizador/api/autoguardar', type='http', auth='user',
                methods=['POST'], csrf=False)
    def autoguardar(self, **kwargs):

        try:
            data = json.loads(request.httprequest.data)
            return self._do_autoguardar(data)
        except Exception as e:
            _logger.exception('Error en autoguardar')
            return _json_response({
                'exito': False,
                'error': str(e),
                'error_tipo': type(e).__name__,
                'traceback': traceback.format_exc(),
            }, status=500)

    def _do_autoguardar(self, data):

        env = request.env

        id_recibido = (data.get('id_cotizacion') or data.get('numero_cotizacion') or '').strip()
        es_nueva = (not id_recibido) or id_recibido in ('NUEVA', 'Nuevo', 'NUEVO')

        partner, contacto = self._resolver_partner_y_contacto(env, data)

        vals_cabecera = {
            'partner_id': partner.id if partner else False,
            'contacto_id': contacto.id if contacto else False,
            'costo_real_total': _limpiar_num((data.get('totales_generales') or {}).get('costo_real_total')),
            'facturacion_neta_total': _limpiar_num((data.get('totales_generales') or {}).get('facturacion_neta_total')),
            'notas': data.get('notas_cotizacion') or '',
        }
        if data.get('lead_id'):
            vals_cabecera['lead_id'] = data['lead_id']

            try:
                visita = env['visita.tecnica'].sudo().search(
                    [('lead_id', '=', data['lead_id'])],
                    order='fecha_visita_tecnica desc, id desc',
                    limit=1,
                )
                if visita:
                    vals_cabecera['visita_id'] = visita.id
            except Exception as e:
                _logger.warning(f"No se pudo enganchar visita tecnica al lead {data.get('lead_id')}: {e}")

        if es_nueva:
            vals_cabecera['state'] = 'borrador'
            cotizacion = env['liderman.cotizacion'].sudo().create(vals_cabecera)
        else:
            cotizacion = env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', id_recibido)], limit=1
            )
            if not cotizacion:
                vals_cabecera['numero_cotizacion'] = id_recibido
                vals_cabecera['state'] = 'borrador'
                cotizacion = env['liderman.cotizacion'].sudo().create(vals_cabecera)
            else:
                if cotizacion.state != 'borrador':
                    return _json_response({
                        'exito': False,
                        'mensaje': f'La cotizacion {id_recibido} ya no esta en borrador (estado: {cotizacion.state}). No se puede modificar.',
                        'numero_cotizacion': cotizacion.numero_cotizacion,
                        'state': cotizacion.state,
                    }, status=409)
                cotizacion.sudo().write(vals_cabecera)

        cotizacion.linea_ids.sudo().unlink()
        _crear_lineas(env, cotizacion.id, data.get('lineas_servicio', []))


        if cotizacion.lead_id:
            total_personas = sum(linea.dotacion for linea in cotizacion.linea_ids)
            total_puestos = sum(linea.cantidad_puestos for linea in cotizacion.linea_ids)
            fact = cotizacion.facturacion_neta_total
            costo = cotizacion.costo_real_total
            margen_decimal = ((fact - costo) / fact) if fact > 0 else 0.0
            cotizacion.lead_id.sudo().write({
                'expected_revenue': fact,
                'x_studio_nmero_de_guardias': total_personas,
                'x_studio_nmero_de_posiciones': total_puestos,
                'x_studio_margen': margen_decimal,
            })


        if not cotizacion.access_token:
            cotizacion.sudo()._portal_ensure_token()

        return _json_response({
            'exito': True,
            'mensaje': 'Autoguardado',
            'numero_cotizacion': cotizacion.numero_cotizacion,
            'state': cotizacion.state,
            'guardado_at': int(time.time()),
        })

    def _resolver_partner_y_contacto(self, env, data):

        cliente = data.get('cliente') or {}
        contacto_data = data.get('contacto') or {}

        partner = False
        rut = (cliente.get('rut') or '').strip()
        razon = (cliente.get('razon_social') or '').strip()

        if rut:
            partner = env['res.partner'].sudo().search([('vat', '=', rut)], limit=1)
            if not partner and razon:
                partner = env['res.partner'].sudo().create({
                    'name': razon,
                    'vat': rut,
                    'x_rubro': cliente.get('rubro') or '',
                    'street': cliente.get('direccion') or '',
                    'is_company': True,
                    'country_id': env.ref('base.cl').id,
                })
            elif partner:
                update_vals = {}
                if razon and partner.name != razon:
                    update_vals['name'] = razon
                if cliente.get('rubro'):
                    update_vals['x_rubro'] = cliente['rubro']
                if cliente.get('direccion'):
                    update_vals['street'] = cliente['direccion']
                if update_vals:
                    partner.sudo().write(update_vals)

        contacto = False
        if partner and contacto_data.get('email'):
            contacto = env['res.partner'].sudo().search([
                ('parent_id', '=', partner.id),
                ('email', '=', contacto_data['email']),
            ], limit=1)
        if not contacto and partner and contacto_data.get('nombre'):
            contacto = env['res.partner'].sudo().create({
                'name': contacto_data.get('nombre', ''),
                'parent_id': partner.id,
                'function': contacto_data.get('cargo', ''),
                'phone': contacto_data.get('telefono', ''),
                'email': contacto_data.get('email', ''),
                'is_company': False,
            })
        elif contacto:
            update_c = {}
            if contacto_data.get('nombre'):
                update_c['name'] = contacto_data['nombre']
            if contacto_data.get('cargo'):
                update_c['function'] = contacto_data['cargo']
            if contacto_data.get('telefono'):
                update_c['phone'] = contacto_data['telefono']
            if update_c:
                contacto.sudo().write(update_c)

        return partner, contacto


    @http.route('/cotizador/api/enviar-gerencia/<string:numero>', type='http',
                auth='user', methods=['POST'], csrf=False)
    def enviar_a_gerencia(self, numero, **kwargs):

        try:
            data = json.loads(request.httprequest.data) if request.httprequest.data else {}
            correo_gerente = data.get('correo_gerente')

            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            if not cot:
                return _json_response({'exito': False, 'error': f'Cotizacion {numero} no encontrada'}, status=404)


            errores = cot._validar_para_envio_gerencia()
            if errores:
                return _json_response({
                    'exito': False,
                    'error': 'Faltan datos obligatorios:\n- ' + '\n- '.join(errores),
                    'errores': errores,
                }, status=400)


            if correo_gerente:
                self._enviar_email_aprobacion(cot, correo_gerente)


            cot.action_enviar_a_gerencia()

            return _json_response({
                'exito': True,
                'mensaje': 'Cotizacion enviada a gerencia',
                'numero_cotizacion': cot.numero_cotizacion,
                'state': cot.state,
            })

        except Exception as e:
            _logger.exception('Error enviando a gerencia')
            return _json_response({
                'exito': False,
                'error': str(e),
                'error_tipo': type(e).__name__,
            }, status=500)

    @http.route('/cotizador/api/reenviar-gerencia/<string:numero>', type='http',
                auth='user', methods=['POST'], csrf=False)
    def reenviar_a_gerencia(self, numero, **kwargs):

        try:
            data = json.loads(request.httprequest.data) if request.httprequest.data else {}
            correo_gerente = (data.get('correo_gerente') or '').strip()
            if not correo_gerente:
                return _json_response({
                    'exito': False,
                    'error': 'Falta el correo del aprobador.',
                }, status=400)

            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            if not cot:
                return _json_response({'exito': False, 'error': f'Cotizacion {numero} no encontrada'}, status=404)

            if cot.state != 'enviada':
                return _json_response({
                    'exito': False,
                    'error': "Solo se puede reenviar una cotizacion en estado 'Enviada a Aprobación'. Estado actual: %s" % cot.state,
                }, status=400)

            self._enviar_email_aprobacion(cot, correo_gerente)
            cot.sudo().message_post(
                body=Markup(f"🔄 Correo de aprobacion <b>reenviado</b> a <b>{correo_gerente}</b>."),
                message_type='comment', subtype_xmlid='mail.mt_note',
            )

            return _json_response({
                'exito': True,
                'mensaje': 'Correo de aprobacion reenviado',
                'numero_cotizacion': cot.numero_cotizacion,
            })

        except Exception as e:
            _logger.exception('Error reenviando a gerencia')
            return _json_response({
                'exito': False,
                'error': str(e),
                'error_tipo': type(e).__name__,
            }, status=500)

    def _enviar_email_aprobacion(self, cot, correo_gerente):

        fact = cot.facturacion_neta_total or 0
        total_dotacion = sum(linea.dotacion for linea in cot.linea_ids)
        total_horas_mes = sum(linea.total_horas_mes or 0 for linea in cot.linea_ids)
        num_lineas = len(cot.linea_ids)
        margen = ((fact - cot.costo_real_total) / fact * 100) if fact > 0 else 0

        vhh_promedio = (fact / total_horas_mes) if total_horas_mes > 0 else 0
        facturacion_por_guardia = (fact / total_dotacion) if total_dotacion > 0 else 0

        filas = ""
        for linea in cot.linea_ids:
            puesto_nombre = linea.puesto_id.name if linea.puesto_id else 'Guardia de Seguridad'
            turno_nombre = linea.pauta_id.name if linea.pauta_id else '-'
            renta_formateada = _formatear_clp(linea.renta_liquida)
            filas += f"""
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">{linea.nombre_instalacion or 'N/A'}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px;">{puesto_nombre}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: center;">{turno_nombre}</td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: center;"><strong>{int(linea.dotacion)}</strong></td>
                <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; font-size: 13px; text-align: right;"><strong>{renta_formateada}</strong></td>
            </tr>
            """

        nombre_cliente = cot.partner_id.name.upper() if cot.partner_id else 'CLIENTE SIN NOMBRE'
        url_aprobar = cot.get_url_publica('aprobar')
        url_rechazar = cot.get_url_publica('rechazar')

        html_body = f"""
        <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background-color: #ffffff;">
            <div style="background-color: #0f172a; padding: 20px; color: white; text-align: center;">
                <h2 style="margin: 0; font-size: 18px; color: #f8fafc;">COTIZACION SERVICIOS DE SEGURIDAD PARA {nombre_cliente}</h2>
                <p style="color:#94a3b8; margin-top: 5px; margin-bottom: 0; font-size: 13px;">ID Propuesta: {cot.numero_cotizacion}</p>
            </div>
            <div style="padding: 25px;">
                <p style="color: #334155; font-size: 15px; line-height: 1.5; margin-top: 0;">Estimada Gerencia,<br><br>Presentamos la siguiente propuesta comercial para su revision:</p>
                <div style="background-color: #f8fafc; padding: 18px; border-radius: 6px; border: 1px solid #cbd5e1; margin-bottom: 20px;">
                    <h3 style="margin-top: 0; font-size: 13px; color: #475569; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; text-transform: uppercase;">Parametros Globales</h3>
                    <ul style="list-style: none; padding: 0; margin: 8px 0 0 0; color: #0f172a; font-size: 14px; line-height: 1.8;">
                        <li><span style="display:inline-block; width: 200px; color: #64748b;">Facturacion Neta:</span> <strong style="color: #0f172a;">{_formatear_clp(fact)}</strong></li>
                        <li><span style="display:inline-block; width: 200px; color: #64748b;">Margen Promedio:</span> <strong style="color: #0f172a;">{margen:.1f}%</strong></li>
                        <li><span style="display:inline-block; width: 200px; color: #64748b;">VHH Promedio:</span> <strong style="color: #0f172a;">{_formatear_clp(vhh_promedio)}</strong></li>
                        <li><span style="display:inline-block; width: 200px; color: #64748b;">Dotacion Total:</span> <strong style="color: #0f172a;">{total_dotacion} Personas</strong></li>
                        <li><span style="display:inline-block; width: 200px; color: #64748b;">Facturacion por Guardia:</span> <strong style="color: #0f172a;">{_formatear_clp(facturacion_por_guardia)}</strong></li>
                    </ul>
                </div>
                <div style="margin-top: 25px;">
                    <h3 style="font-size: 13px; color: #475569; text-transform: uppercase; margin-bottom: 10px;">Detalle Operativo</h3>
                    <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0;">
                        <thead>
                            <tr style="background-color: #f1f5f9;">
                                <th style="padding: 10px; text-align: left; font-size: 12px; color: #64748b;">INSTALACION</th>
                                <th style="padding: 10px; text-align: left; font-size: 12px; color: #64748b;">PUESTO</th>
                                <th style="padding: 10px; text-align: center; font-size: 12px; color: #64748b;">TURNO</th>
                                <th style="padding: 10px; text-align: center; font-size: 12px; color: #64748b;">DOT.</th>
                                <th style="padding: 10px; text-align: right; font-size: 12px; color: #64748b;">LIQUIDO</th>
                            </tr>
                        </thead>
                        <tbody>{filas}</tbody>
                    </table>
                </div>
                <div style="margin-top: 35px; text-align: center;">
                    <a href="{url_aprobar}" style="background-color: #16a34a; color: white; padding: 12px 25px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-right: 10px; display: inline-block;">Aprobar</a>
                    <a href="{url_rechazar}" style="background-color: #ef4444; color: white; padding: 12px 25px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Rechazar</a>
                </div>
                <p style="margin-top: 35px; color: #64748b; font-size: 14px;">Atentamente,<br><strong>Equipo Comercial Liderman Chile</strong></p>
            </div>
        </div>
        """

        mail = request.env['mail.mail'].sudo().create({
            'subject': f'Solicitud de Aprobacion: Cotizacion {cot.numero_cotizacion} - {nombre_cliente}',
            'email_to': correo_gerente,
            'body_html': html_body + _firma_usuario_html(),
            'auto_delete': True,
        })
        mail.send()


    @http.route('/cotizador/api/guardar-cotizacion', type='http', auth='user',
                methods=['POST'], csrf=False)
    def guardar_cotizacion(self, **kwargs):
        """DEPRECATED: alias de /api/autoguardar."""
        try:
            data = json.loads(request.httprequest.data)
            return self._do_autoguardar(data)
        except Exception as e:
            _logger.exception('Error en guardar_cotizacion (alias)')
            return _json_response({'exito': False, 'error': str(e)}, status=500)



    @http.route('/cotizador/api/actualizar-cotizacion/<string:numero>', type='http',
                auth='user', methods=['PUT', 'POST'], csrf=False)
    def actualizar_cotizacion(self, numero, **kwargs):
        """DEPRECATED: alias de /api/autoguardar."""
        try:
            data = json.loads(request.httprequest.data)
            data['id_cotizacion'] = numero
            return self._do_autoguardar(data)
        except Exception as e:
            _logger.exception('Error en actualizar_cotizacion (alias)')
            return _json_response({'exito': False, 'error': str(e)}, status=500)
        



    @http.route('/cotizador/api/whoami', type='http', auth='user', methods=['GET'], csrf=False)
    def whoami(self, **kwargs):

        u = request.env.user
        return _json_response({
            'exito': True,
            'usuario': {
                'id': u.id,
                'nombre': u.name or '',
                'login': u.login or '',
                'es_admin': _es_admin(),
            },
        })

    @http.route('/cotizador/api/eliminar-cotizacion/<string:numero>', type='http', auth='user', methods=['DELETE', 'POST'], csrf=False)
    def eliminar_cotizacion(self, numero, **kwargs):

        if not _es_admin():
            return _json_response({
                'exito': False,
                'error': 'Solo el administrador puede eliminar cotizaciones.',
            }, status=403)
        try:

            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            
            if not cot:
                return _json_response({'exito': False, 'error': 'Cotización no encontrada'}, status=404)


            cot.linea_ids.sudo().unlink()
            

            cot.sudo().unlink()

            return _json_response({
                'exito': True,
                'mensaje': f'Cotización {numero} y todo su contenido asociado fueron eliminados permanentemente.'
            })

        except Exception as e:
            _logger.exception('Error eliminando cotización')
            return _json_response({'exito': False, 'error': str(e)}, status=500)

    



    @http.route('/cotizador/api/cotizaciones-dashboard', type='http', auth='user',
                methods=['GET'], csrf=False)
    def cotizaciones_dashboard(self, **kwargs):
        cotizaciones = request.env['liderman.cotizacion'].sudo().search_read(
            [],
            ['numero_cotizacion', 'fecha_emision', 'state', 'facturacion_neta_total',
             'costo_real_total', 'partner_id', 'count_lineas', 'margen'],
            order='fecha_emision desc, id desc'
        )


        result = []
        for c in cotizaciones:
            fact = c['facturacion_neta_total'] or 0
            costo = c['costo_real_total'] or 0
            rentabilidad = ((fact - costo) / fact * 100) if fact > 0 else 0
            result.append({
                'numero_cotizacion': c['numero_cotizacion'],
                'fecha': c['fecha_emision'].isoformat() if c['fecha_emision'] else None,
                'cliente': c['partner_id'][1] if c['partner_id'] else 'Sin Cliente',
                'lineas': c['count_lineas'],
                'estado': _state_label(c['state']),
                'facturacion_neta': fact,
                'margen_servicio': '{:.1f}'.format(c['margen'] or 0),
                'rentabilidad_real': '{:.1f}'.format(rentabilidad),
            })
        return _json_response(result)


    @http.route('/cotizador/api/cotizacion-detalle/<string:numero>', type='http',
                auth='user', methods=['GET'], csrf=False)
    def cotizacion_detalle(self, numero, **kwargs):
        cot = request.env['liderman.cotizacion'].sudo().search(
            [('numero_cotizacion', '=', numero)], limit=1
        )
        if not cot:
            return _json_response({'exito': False, 'mensaje': 'Cotización no encontrada'}, status=404)

        lineas = []
        for linea in cot.linea_ids:
            fin = linea.financiero_ids[:1]
            rem = linea.remuneracion_ids[:1]
            log_total = sum(linea.logistica_ids.mapped('subtotal_mensual'))
            ext_total = sum(linea.extra_ids.mapped('subtotal_mensual'))
            lineas.append({
                'nombre_instalacion': linea.nombre_instalacion,
                'nombre_puesto': linea.puesto_id.name if linea.puesto_id else '',
                'facturacion_neta': linea.facturacion_neta,
                'costo_base_total': fin.costo_base_total if fin else 0,
                'monto_multas': fin.monto_multas if fin else 0,
                'monto_gasto_financiero': fin.monto_gasto_financiero if fin else 0,
                'pct_multas': fin.pct_multas if fin else 0,
                'pct_gasto_financiero': fin.pct_gasto_financiero if fin else 0,
                'rrhh_total': rem.costo_total if rem else 0,
                'logistica_total': log_total,
                'extras_total': ext_total,
            })

        return _json_response({
            'exito': True,
            'cabecera': {
                'numero_cotizacion': cot.numero_cotizacion,
                'cliente': cot.partner_id.name if cot.partner_id else '',
                'fecha': cot.fecha_emision.isoformat() if cot.fecha_emision else None,
                'facturacion_neta_total': cot.facturacion_neta_total,
                'costo_real_total': cot.costo_real_total,
            },
            'lineas': lineas,
        })


    @http.route('/cotizador/api/cotizacion-edicion/<string:numero>', type='http',
                auth='user', methods=['GET'], csrf=False)
    def cotizacion_edicion(self, numero, **kwargs):
        try:
            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            if not cot:
                return _json_response({
                    'exito': False,
                    'mensaje': 'Cotizacion %s no encontrada en la base de datos.' % numero,
                }, status=404)

            contacto = cot.contacto_id
            partner = cot.partner_id

            lineas_servicio = []
            for linea in cot.linea_ids:
                try:
                    fin = linea.financiero_ids[:1]
                    rem = linea.remuneracion_ids[:1]

                    logistica_items = [{
                        'tipo_calculo': l.tipo_calculo or '',
                        'nombre': l.nombre_item,
                        'modelo': l.modelo or '',
                        'precio': l.precio,
                        'meses': l.meses,
                        'cantidad': l.cantidad,
                        'subtotal_mensual': _formatear_clp(l.subtotal_mensual),
                    } for l in linea.logistica_ids]


                    extra_items = [{
                        'nombre': e.nombre_item,
                        'precio': e.precio,
                        'meses': e.meses,
                        'cantidad': e.cantidad,
                        'subtotal_mensual': _formatear_clp(e.subtotal_mensual),
                    } for e in linea.extra_ids]


                    extras_genericos = []
                    extras_alimentacion = []
                    extras_transporte = []
                    for e in linea.extra_ids:
                        base = {
                            'nombre': e.nombre_item,
                            'precio': e.precio,
                            'cantidad': e.cantidad,
                            'subtotal': _formatear_clp(e.subtotal_mensual),
                            'subtotal_mensual': _formatear_clp(e.subtotal_mensual),
                        }
                        tipo = e.tipo or 'extra'
                        if tipo == 'transporte':
                            base.update({
                                'origen': e.origen or '',
                                'destino': e.destino or '',
                                'km': e.km or 0,
                                'dias': e.dias or 0,
                                'vueltas': e.vueltas or 0,
                                'pasajeros': e.pasajeros or 0,
                                'valor_km': e.valor_km or 0,
                                'vehiculo': e.vehiculo or '',
                            })
                            extras_transporte.append(base)
                        elif tipo == 'alimentacion':
                            base['nota'] = e.nota or ''
                            extras_alimentacion.append(base)
                        else:
                            base['meses'] = e.meses
                            extras_genericos.append(base)

                    log_total = sum(linea.logistica_ids.mapped('subtotal_mensual'))
                    ext_total = sum(linea.extra_ids.mapped('subtotal_mensual'))

                    lineas_servicio.append({
                        'id': str(linea.id),
                        'instalacion': linea.nombre_instalacion,
                        'tipoServicio': linea.puesto_id.name if linea.puesto_id else 'Servicio',
                        'dotacion': linea.dotacion,
                        'facturacionNeta': _formatear_clp(linea.facturacion_neta),
                        'costoRealTotal': _formatear_clp(linea.costo_real),
                        'desglose': {
                            'rrhh': {
                                'instalacion': linea.nombre_instalacion,
                                'id_tipo_servicio': linea.puesto_id.id if linea.puesto_id else None,
                                'tipo_servicio_texto': linea.puesto_id.name if linea.puesto_id else '',
                                'id_turno': linea.pauta_id.id if linea.pauta_id else None,
                                'turno_texto': linea.pauta_id.name if linea.pauta_id else '',
                                'horas': linea.horario_sugerido or '',
                                'horas_cant': linea.horas_cant or '12',
                                'total_horas_mes': linea.total_horas_mes or 0.0,
                                'vhh': linea.vhh or 0.0,
                                'cantidad_puestos': linea.cantidad_puestos,
                                'dotacion': linea.dotacion,
                                'remuneracion': {
                                    'sueldo_base': rem.sueldo_base if rem else 0,
                                    'factor_carga': rem.factor_carga if rem else 0,
                                    'asignacion': rem.asignacion if rem else 0,
                                    'horas_extras': rem.horas_extras if rem else 0,
                                    'bono_jefe_cant': rem.bono_jefe_cant if rem else 0,
                                    'bono_jefe_monto': rem.bono_jefe_monto if rem else 0,
                                    'turnos_extras_cant': rem.turnos_extras_cant if rem else 0,
                                    'turnos_extras_monto': rem.turnos_extras_monto if rem else 0,
                                    'liquido': _formatear_clp(rem.liquido if rem else 0),
                                    'costo_remuneracion': _formatear_clp(rem.costo_remuneracion if rem else 0),
                                    'costo_total': _formatear_clp(rem.costo_total if rem else 0),
                                } if rem else {},
                            },
                            'logistica': {
                                'items': logistica_items,
                                'total_mensual': _formatear_clp(log_total),
                            },
                            'extras': {

                                'extras': extras_genericos,
                                'alimentacion': extras_alimentacion,
                                'transporte': extras_transporte,

                                'items': extra_items,
                                'total_mensual': _formatear_clp(ext_total),
                            },
                            'financiero': {
                                'parametros': {
                                    'pct_margen': fin.pct_margen if fin else 0,
                                    'pct_multas': fin.pct_multas if fin else 0,
                                    'pct_boleta': fin.pct_boleta if fin else 0,
                                    'pct_gasto_fin': fin.pct_gasto_financiero if fin else 0,
                                },
                                'resumen': {
                                    'costo_base_total': _formatear_clp(fin.costo_base_total if fin else 0),
                                    'monto_multas': _formatear_clp(fin.monto_multas if fin else 0),
                                    'monto_gasto_financiero': _formatear_clp(fin.monto_gasto_financiero if fin else 0),
                                    'costo_real_total': _formatear_clp(fin.costo_real_total if fin else 0),
                                    'facturacion_final_neta': _formatear_clp(fin.facturacion_final_neta if fin else 0),
                                },
                            } if fin else {},
                        },
                    })
                except Exception as e_linea:
                    _logger.exception(
                        "Error serializando linea id=%s de cotizacion %s",
                        getattr(linea, 'id', '?'), numero,
                    )
                    return _json_response({
                        'exito': False,
                        'mensaje': 'Error procesando la linea "%s" (id=%s): %s' % (
                            getattr(linea, 'nombre_instalacion', '') or '?',
                            getattr(linea, 'id', '?'),
                            str(e_linea),
                        ),
                        'error_tipo': type(e_linea).__name__,
                        'traceback': traceback.format_exc(),
                    }, status=500)


            u = request.env.user
            tel_movil = getattr(u, 'mobile_phone', False)
            tel_fijo = getattr(u, 'phone', False)
            v_fono = tel_movil or tel_fijo or "+56 9 9818 5925"

            email_user = getattr(u, 'email', False)
            login_user = getattr(u, 'login', False)
            v_email = email_user or login_user or "contacto@liderman.cl"
            v_nombre = getattr(u, 'name', "Representante Comercial Liderman Chile")


            formulario_cliente = None
            if cot.formulario_inicio:
                try:
                    formulario_cliente = json.loads(cot.formulario_inicio)
                except (ValueError, TypeError) as e_json:
                    _logger.warning(
                        "Cotizacion %s tiene formulario_inicio invalido: %s",
                        numero, e_json,
                    )
                    formulario_cliente = None

            return _json_response({
                'exito': True,
                'usuario_actual': {
                    'nombre': str(v_nombre),
                    'telefono': str(v_fono),
                    'email': str(v_email),
                    'es_admin': _es_admin(),
                },
                'cotizacion': {
                    'numero_cotizacion': cot.numero_cotizacion,
                    'state': cot.state,
                    'state_label': dict(cot._fields['state'].selection).get(cot.state, cot.state),
                    'editable': cot.state == 'borrador',
                    'tiene_propuesta': bool(request.env['ir.attachment'].sudo().search_count([
                        ('res_model', '=', 'liderman.cotizacion'),
                        ('res_id', '=', cot.id),
                        ('mimetype', '=', 'application/pdf'),
                        ('name', '=ilike', 'propuesta%'),
                    ])),
                    'tiene_planilla': bool(request.env['ir.attachment'].sudo().search_count([
                        ('res_model', '=', 'liderman.cotizacion'),
                        ('res_id', '=', cot.id),
                        ('mimetype', '=', 'application/pdf'),
                        ('name', '=ilike', 'planilla%'),
                    ])),
                    'notas_cotizacion': cot.notas or '',
                    'formulario_cliente': formulario_cliente,
                    'lead_id': cot.lead_id.id if cot.lead_id else None,
                    'cliente': {
                        'razon_social': partner.name if partner else '',
                        'rut': partner.vat if partner else '',
                        'rubro': getattr(partner, 'x_studio_sector_econmico', '') or getattr(partner, 'x_rubro', '') or '',
                        'direccion': partner.street if partner else '' or '',
                    },
                    'contacto': {
                        'nombre': contacto.name if contacto else '',
                        'cargo': contacto.function if contacto else '',
                        'telefono': contacto.phone if contacto else '',
                        'email': contacto.email if contacto else '',
                    },
                    'lineas_servicio': lineas_servicio,
                },
            })

        except Exception as e:
            _logger.exception(
                "Error cargando cotizacion %s para edicion", numero,
            )
            return _json_response({
                'exito': False,
                'mensaje': 'Error inesperado cargando la cotizacion %s: %s' % (numero, str(e)),
                'error_tipo': type(e).__name__,
                'traceback': traceback.format_exc(),
            }, status=500)



    @http.route('/cotizador/api/cotizaciones-historial', type='http', auth='user',
                methods=['GET'], csrf=False)
    def cotizaciones_historial(self, **kwargs):
        cotizaciones = request.env['liderman.cotizacion'].sudo().search_read(
            [('state', 'in', ['cliente_acepto', 'cliente_rechazo'])],
            ['numero_cotizacion', 'fecha_emision', 'state', 'facturacion_neta_total',
             'costo_real_total', 'partner_id', 'count_lineas', 'margen', 'notas'],
            order='fecha_emision desc'
        )
        result = []
        for c in cotizaciones:
            fact = c['facturacion_neta_total'] or 0
            costo = c['costo_real_total'] or 0
            rentabilidad = ((fact - costo) / fact * 100) if fact > 0 else 0
            result.append({
                'numero_cotizacion': c['numero_cotizacion'],
                'fecha': c['fecha_emision'].isoformat() if c['fecha_emision'] else None,
                'cliente': c['partner_id'][1] if c['partner_id'] else 'Sin Cliente',
                'lineas': c['count_lineas'],
                'estado': _state_label(c['state']),
                'facturacion_neta': fact,
                'margen_servicio': '{:.1f}'.format(c['margen'] or 0),
                'rentabilidad_real': '{:.1f}'.format(rentabilidad),
                'notas': c['notas'] or '',
            })
        return _json_response(result)



    @http.route('/cotizador/api/enviar-aprobacion', type='http', auth='user',
                methods=['POST'], csrf=False)
    def enviar_aprobacion(self, **kwargs):
   
        try:
            data = json.loads(request.httprequest.data)
            numero = data.get('numero_cotizacion')
            correo_gerente = data.get('correo_gerente')

            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            if not cot:
                return _json_response({'exito': False, 'error': 'Cotizacion no encontrada'}, status=404)

            errores = cot._validar_para_envio_gerencia()
            if errores:
                return _json_response({
                    'exito': False,
                    'error': 'Faltan datos obligatorios:\n- ' + '\n- '.join(errores),
                }, status=400)

            if correo_gerente:
                self._enviar_email_aprobacion(cot, correo_gerente)
            cot.action_enviar_a_gerencia()

            return _json_response({'exito': True, 'mensaje': 'Enviado con detalle operativo.'})

        except Exception as e:
            _logger.exception('Error enviando aprobacion (legacy)')
            return _json_response({'exito': False, 'error': str(e)}, status=500)



    @http.route('/cotizador/aprobar/<string:numero>', type='http', auth='public', website=False)
    def aprobar_cotizacion_legacy(self, numero, **kwargs):

        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro',
                           '#ef4444', 'Este enlace expiro o no es seguro. Solicita un nuevo correo con el link actualizado.'),
            headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/c/<string:access_token>/aprobar', type='http',
                auth='public', website=False)
    def aprobar_cotizacion(self, access_token, **kwargs):

        cot = _resolver_cotizacion_por_token(access_token)
        if not cot:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace invalido', '#fbbf24', 'El enlace no es valido o expiro.'),
                headers=[('Content-Type', 'text/html')]
            )

        estados_finales = ['aprobada', 'rechazada', 'cliente_acepto', 'cliente_rechazo']
        if cot.state in estados_finales:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace expirado',
                               '#fbbf24', f'La cotizacion {cot.numero_cotizacion} ya fue procesada (estado: {_state_label(cot.state)}).'),
                headers=[('Content-Type', 'text/html')]
            )

        cot.write({'state': 'aprobada'})
        cot.message_post(body='✅ Cotizacion aprobada por gerencia desde enlace de correo.')
        if cot.lead_id:
            cot.lead_id.message_post(body=f"✅ La cotizacion {cot.numero_cotizacion} fue aprobada por gerencia y esta lista para enviarse al cliente.")

        return request.make_response(
            _pagina_simple('✓', '¡Aprobacion Exitosa!', '#22c55e',
                           f'La cotizacion <strong>{cot.numero_cotizacion}</strong> ha sido aprobada. El equipo comercial ha sido notificado.'),
            headers=[('Content-Type', 'text/html')]
        )


    @http.route('/cotizador/rechazar/<string:numero>', type='http', auth='public', website=False)
    def vista_rechazar_legacy(self, numero, **kwargs):

        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro',
                           '#ef4444', 'Este enlace expiro. Solicita un nuevo correo con el link actualizado.'),
            headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/procesar-rechazo/<string:numero>', type='http', auth='public',
                methods=['POST'], csrf=False, website=False)
    def procesar_rechazo_legacy(self, numero, **kwargs):

        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro', '#ef4444', 'Use el enlace actualizado del correo.'),
            headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/c/<string:access_token>/rechazar', type='http',
                auth='public', methods=['GET'], website=False)
    def vista_rechazar_cotizacion(self, access_token, **kwargs):
        cot = _resolver_cotizacion_por_token(access_token)
        if not cot or cot.state in ['aprobada', 'rechazada', 'cliente_acepto', 'cliente_rechazo']:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace expirado', '#fbbf24'),
                headers=[('Content-Type', 'text/html')]
            )
        return request.make_response(
            _formulario_rechazo_con_token(cot.numero_cotizacion, access_token),
            headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/c/<string:access_token>/rechazar', type='http',
                auth='public', methods=['POST'], csrf=False, website=False)
    def procesar_rechazo(self, access_token, **kwargs):
        cot = _resolver_cotizacion_por_token(access_token)
        if not cot:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace invalido', '#fbbf24'),
                headers=[('Content-Type', 'text/html')]
            )
        motivo = request.httprequest.form.get('motivo', '')
        if cot.state not in ['aprobada', 'rechazada', 'cliente_acepto', 'cliente_rechazo']:
            nueva_nota = '🚨 MOTIVO DE RECHAZO: %s\n\n====================\n%s' % (motivo, cot.notas or '')
            cot.write({'state': 'rechazada', 'notas': nueva_nota})
            cot.message_post(body='❌ Cotizacion rechazada por gerencia. Motivo: %s' % motivo)
            if cot.lead_id:
                cot.lead_id.message_post(body=f"❌ La cotizacion {cot.numero_cotizacion} fue rechazada por gerencia.\nMotivo: {motivo}")

        return request.make_response(
            _pagina_simple('✕', 'Propuesta Rechazada', '#f87171',
                           'Se ha registrado el motivo. La cotizacion volvera a estado borrador para su correccion.'),
            headers=[('Content-Type', 'text/html')]
        )



    @http.route('/cotizador/api/enviar-cotizacion-cliente', type='http', auth='user', methods=['POST'], csrf=False)
    def enviar_cotizacion_cliente(self, **kwargs):

        try:
            data = json.loads(request.httprequest.data)
            numero = str(data.get('numeroCotizacion') or '').strip()
            email_cliente = data.get('emailCliente')
            pdf_base64 = data.get('pdfBase64')
            nombre_archivo = data.get('nombreArchivo', f'Propuesta_{numero}.pdf')
            asunto_custom = data.get('asuntoCustom', f"Propuesta Liderman - {numero}")
            cuerpo_usuario = data.get('cuerpoCustom', 'Adjunto enviamos la propuesta solicitada.')

            cot = request.env['liderman.cotizacion'].sudo().search([('numero_cotizacion', '=', numero)], limit=1)
            if not cot:
                cot = request.env['liderman.cotizacion'].sudo().search([('numero_cotizacion', 'ilike', numero)], limit=1)
            if not cot:
                return _json_response({'exito': False, 'error': f'Cotización {numero} no encontrada'}, status=404)


            pdf_content = pdf_base64.split(',')[1] if ',' in pdf_base64 else pdf_base64
            Attachment = request.env['ir.attachment'].sudo()
            adjunto = Attachment.search([
                ('res_model', '=', 'liderman.cotizacion'),
                ('res_id', '=', cot.id),
                ('mimetype', '=', 'application/pdf'),
                ('name', '=ilike', 'propuesta%'),
            ], order='create_date desc', limit=1)

            if adjunto:
                _logger.info(
                    'Reutilizando PDF Propuesta existente #%s (%s) para cotizacion %s',
                    adjunto.id, adjunto.name, numero
                )
            else:
                adjunto = Attachment.create({
                    'name': nombre_archivo,
                    'type': 'binary',
                    'datas': pdf_content,
                    'res_model': 'liderman.cotizacion',
                    'res_id': cot.id,
                    'mimetype': 'application/pdf',
                })
                _logger.info('Creado PDF Propuesta #%s para cotizacion %s', adjunto.id, numero)

            mensaje_html = cuerpo_usuario.replace('\n', '<br>')
            url_aceptar = cot.get_url_publica('cliente/aceptar')
            url_rechazar = cot.get_url_publica('cliente/rechazar')

            cuerpo_email_cliente = Markup(f"""
                <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                    {mensaje_html}
                    <div style="margin: 30px 0; text-align: center;">
                        <a href="{url_aceptar}"
                           style="background: #16a34a; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                           ✅ Aceptar Propuesta
                        </a>
                        <a href="{url_rechazar}"
                           style="background: #ef4444; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block; margin-left: 10px;">
                           ❌ Rechazar / Ajustar
                        </a>
                    </div>
                    <p style="font-size: 12px; color: #777; margin-top: 20px;">Este es un envío oficial de Liderman SpA.</p>
                </div>
            """)

            mail_values = {
                'subject': asunto_custom,
                'email_to': email_cliente,
                'body_html': Markup(str(cuerpo_email_cliente) + _firma_usuario_html()),
                'attachment_ids': [(6, 0, [adjunto.id])],
                'res_id': cot.id,
                'model': 'liderman.cotizacion',

                'auto_delete': False,
            }
        except Exception as e:
            _logger.exception('Pre-validacion enviar_cotizacion_cliente fallo')
            return _json_response({'exito': False, 'error': str(e)}, status=400)


        try:
            request.env['mail.mail'].sudo().create(mail_values).send()
        except Exception as e:
            _logger.exception('Error enviando mail.mail al cliente')
            return _json_response({'exito': False, 'error': f'Error al enviar el correo: {e}'}, status=500)


        try:
            cot.sudo().message_post(
                body=Markup(f"<b>Propuesta Comercial Enviada:</b><br/>{mensaje_html}"),
                subject=asunto_custom,
                attachment_ids=[adjunto.id],
                message_type='comment',
                subtype_xmlid='mail.mt_note',
            )
        except Exception as e:
            _logger.warning('No se pudo registrar el envio en el chatter de la cotizacion %s: %s', cot.numero_cotizacion, e)

        try:
            cot.sudo().write({'state': 'enviada_cliente'})
        except Exception as e:
            _logger.warning('No se pudo actualizar el estado a enviada_cliente para %s: %s', cot.numero_cotizacion, e)

        if cot.lead_id:
            try:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"<b>Propuesta Comercial Enviada:</b><br/><br/>{mensaje_html}"),
                    subject=asunto_custom,
                    attachment_ids=[adjunto.id],
                    message_type='comment',
                    subtype_xmlid='mail.mt_note',
                )
            except Exception as e:
                _logger.warning('No se pudo registrar el envio en el chatter del lead %s: %s', cot.lead_id.id, e)

        return _json_response({'exito': True, 'mensaje': 'Enviado y registrado correctamente'})



    @http.route('/cotizador/decision-cliente/<string:numero>/<string:decision>',
                type='http', auth='public', website=False)
    def decision_cliente_legacy(self, numero, decision, **kwargs):

        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro', '#ef4444',
                           'Este enlace ya no es valido. Solicite uno nuevo al equipo comercial.'),
            headers=[('Content-Type', 'text/html; charset=utf-8')]
        )

    @http.route('/cotizador/c/<string:access_token>/cliente/<string:decision>',
                type='http', auth='public', website=False)
    def decision_cliente(self, access_token, decision, **kwargs):
        cot = _resolver_cotizacion_por_token(access_token)
        if not cot:
            return request.make_response(
                _pagina_simple('⚠️', 'Propuesta no encontrada', '#fbbf24', 'El enlace podria ser incorrecto.'),
                headers=[('Content-Type', 'text/html; charset=utf-8')]
            )

        if cot.state in ['cliente_acepto', 'cliente_rechazo']:
            return request.make_response(
                _pagina_simple('⌛', 'Propuesta ya Procesada', '#94a3b8',
                               f'La cotizacion {cot.numero_cotizacion} ya fue gestionada anteriormente.'),
                headers=[('Content-Type', 'text/html; charset=utf-8')]
            )

        partner = cot.partner_id
        contacto = cot.contacto_id
        numero = cot.numero_cotizacion


        ahora = fields.Datetime.now()

        if decision == 'aceptar' and cot.state != 'cliente_acepto':
            cot.sudo().write({
                'state': 'cliente_acepto',
                'fecha_decision_cliente': ahora,
            })
            cot.sudo().message_post(
                body=Markup(f"✅ <b>Cliente aprobo</b> la cotizacion {numero}. Pendiente: completar planilla de inicio de servicios.")
            )
            if cot.lead_id:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"✅ <b>Cliente aprobo</b> la cotizacion <b>{numero}</b>. Pendiente: completar planilla de inicio."),
                    message_type='comment', subtype_xmlid='mail.mt_note'
                )
                try:
                    cot.lead_id.sudo().activity_schedule(
                        'mail.mail_activity_data_todo',
                        summary=f'Cliente aprobo {numero} - Confirmar planilla',
                        note='El cliente aprobo la propuesta. Si en 48h no completo la planilla de inicio, contactalo.',
                        user_id=cot.lead_id.user_id.id if cot.lead_id.user_id else None,
                    )
                except Exception as e:
                    _logger.warning(f'No se pudo crear activity aprobacion cliente: {e}')

        elif decision == 'rechazar' and cot.state != 'cliente_rechazo':
            cot.sudo().write({
                'state': 'cliente_rechazo',
                'fecha_decision_cliente': ahora,
                'motivo_rechazo': '',
            })
            cot.sudo().message_post(
                body=Markup(f"❌ <b>Cliente rechazo</b> la cotizacion {numero}. Pendiente: motivo de rechazo.")
            )
            if cot.lead_id:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"❌ <b>Cliente rechazo</b> la cotizacion <b>{numero}</b>. Pendiente: motivo de rechazo."),
                    message_type='comment', subtype_xmlid='mail.mt_note'
                )
                try:
                    cot.lead_id.sudo().activity_schedule(
                        'mail.mail_activity_data_todo',
                        summary=f'Cliente rechazo {numero} - Indagar motivo',
                        note='El cliente rechazo la propuesta. Contactalo para conocer el motivo y posibles ajustes.',
                        user_id=cot.lead_id.user_id.id if cot.lead_id.user_id else None,
                    )
                except Exception as e:
                    _logger.warning(f'No se pudo crear activity rechazo cliente: {e}')

        if decision == 'rechazar':
            html = f"""
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <style>
                    body {{ margin: 0; padding: 0; font-family: 'Segoe UI', Arial; background-color: #f1f5f9; display: flex; justify-content: center; align-items: center; height: 100vh; }}
                    .card {{ background-color: #ffffff; padding: 40px; border-radius: 16px; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08); max-width: 500px; width: 90%; border: 1px solid #e2e8f0; text-align: center; }}
                    h2 {{ color: #0f172a; margin: 0 0 15px 0; }}
                    p {{ color: #475569; line-height: 1.6; margin-bottom: 25px; }}
                    textarea {{ width: 100%; height: 120px; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; background: #ffffff; color: #1e293b; resize: none; font-family: inherit; box-sizing: border-box; font-size: 15px; margin-bottom: 20px; }}
                    textarea:focus {{ outline: none; border-color: #ef4444; box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1); }}
                    button {{ width: 100%; background: #ef4444; color: white; border: none; padding: 16px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 16px; transition: 0.2s; }}
                    button:hover {{ background: #dc2626; }}
                </style>
            </head>
            <body>
                <div class="card">
                    <div style="font-size: 50px; margin-bottom: 20px;">✉️</div>
                    <h2>Como podemos mejorar?</h2>
                    <p>Estimado cliente, lamentamos que la propuesta no se ajuste a sus necesidades. Su feedback es vital para nosotros.</p>
                    <form action="/cotizador/c/{access_token}/cliente-rechaza" method="POST">
                        <textarea name="motivo" required placeholder="Por favor, cuentenos el motivo (presupuesto, alcance, plazos...)"></textarea>
                        <button type="submit">Enviar Comentarios y Finalizar</button>
                    </form>
                </div>
            </body>
            </html>
            """
            return request.make_response(html, headers=[('Content-Type', 'text/html; charset=utf-8')])

        if decision == 'aceptar':
            rut = partner.vat if partner else ''
            rs = partner.name if partner else ''
            giro = partner.x_rubro if partner else ''
            dir_c = partner.street if partner else ''
            c_nombre = contacto.name if contacto else ''
            c_email = contacto.email if contacto else ''
            c_fono = contacto.phone if contacto else ''

            html = f"""
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <style>
                    body {{ background-color: #f1f5f9; font-family: 'Segoe UI', sans-serif; color: #334155; margin: 0; padding: 40px 20px; }}
                    .container {{ max-width: 900px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); overflow: hidden; }}
                    .header {{ background: #0f172a; padding: 30px; color: white; text-align: center; }}
                    .content {{ padding: 40px; }}
                    .section-title {{ background: #f8fafc; padding: 12px 20px; border-left: 4px solid #ef4444; font-weight: bold; margin: 30px 0 20px 0; font-size: 14px; text-transform: uppercase; color: #475569; }}
                    .grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }}
                    .full {{ grid-column: span 2; }}
                    .field {{ margin-bottom: 15px; }}
                    label {{ display: block; font-size: 12px; font-weight: 700; color: #64748b; margin-bottom: 6px; }}
                    input {{ width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 6px; box-sizing: border-box; font-size: 14px; color: #1e293b; background: #fcfcfc; }}
                    input:focus {{ outline: none; border-color: #3b82f6; background: #fff; }}
                    .btn-submit {{ width: 100%; background: #16a34a; color: white; border: none; padding: 18px; border-radius: 8px; font-weight: bold; font-size: 16px; cursor: pointer; margin-top: 40px; box-shadow: 0 4px 6px rgba(22, 163, 74, 0.2); transition: 0.2s; }}
                    .btn-submit:hover {{ background: #15803d; transform: translateY(-1px); }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin:0; font-size: 20px;">PLANILLA DE INICIO DE SERVICIOS</h1>
                        <p style="margin: 10px 0 0 0; opacity: 0.8; font-size: 14px;">Cotizacion N {numero}</p>
                    </div>
                    <div class="content">
                        <p style="margin-top:0;">Bienvenido a <strong>Liderman</strong>. Para formalizar el inicio de nuestra alianza, por favor confirme y complete los datos maestros de su empresa.</p>
                        <form action="/cotizador/c/{access_token}/cliente-acepta" method="POST">
                            <div class="section-title" style="border-left-color: #10b981;">🚀 Arranque Operativo</div>
                            <div class="grid" style="margin-bottom: 30px;">
                                <div class="field full">
                                    <label style="color: #15803d; font-size: 13px;">FECHA SOLICITADA PARA EL INICIO DEL SERVICIO <span style="color: #ef4444;">*</span></label>
                                    <input type="date" name="fecha_inicio_servicio" required style="border: 2px solid #bbf7d0; background-color: #f0fdf4; padding: 12px; font-size: 15px; font-weight: bold; color: #166534; cursor: pointer;">
                                </div>
                            </div>
                            <div class="section-title">Datos de Facturacion y Casa Matriz</div>
                            <div class="grid">
                                <div class="field"><label>RUT EMPRESA</label><input type="text" name="rut" value="{rut}" required></div>
                                <div class="field"><label>RAZON SOCIAL</label><input type="text" name="razon_social" value="{rs}" required></div>
                                <div class="field"><label>GIRO / ACTIVIDAD</label><input type="text" name="giro" value="{giro}" required placeholder="Ej: Servicios de Mineria"></div>
                                <div class="field"><label>DIRECCION COMERCIAL</label><input type="text" name="dir_comercial" value="{dir_c}" required></div>
                                <div class="field full"><label>DIRECCION ESPECIFICA DEL SERVICIO</label><input type="text" name="dir_servicio" required placeholder="Calle, Numero, Comuna"></div>
                            </div>
                            <div class="section-title">Representacion Legal</div>
                            <div class="grid" style="grid-template-columns: 1fr 1fr 1fr;">
                                <div class="field"><label>NOMBRE COMPLETO</label><input type="text" name="rep_nombre" required></div>
                                <div class="field"><label>RUT REPRESENTANTE</label><input type="text" name="rep_rut" required></div>
                                <div class="field"><label>EMAIL CORPORATIVO</label><input type="email" name="rep_mail" required></div>
                            </div>
                            <div class="section-title">Matriz de Contactos Operativos</div>
                            <div class="grid" style="grid-template-columns: 1fr 1fr 1fr;">
                                <div class="field"><label>CONTACTO COMERCIAL</label><input type="text" name="com_nombre" value="{c_nombre}" required></div>
                                <div class="field"><label>EMAIL</label><input type="email" name="com_mail" value="{c_email}"></div>
                                <div class="field"><label>TELEFONO</label><input type="text" name="com_fono" value="{c_fono}"></div>
                                <div class="field"><label>CONTACTO OPERACIONES</label><input type="text" name="op_nombre" required></div>
                                <div class="field"><label>EMAIL</label><input type="email" name="op_mail"></div>
                                <div class="field"><label>TELEFONO</label><input type="text" name="op_fono"></div>
                                <div class="field"><label>CONTACTO FINANZAS</label><input type="text" name="fin_nombre" required></div>
                                <div class="field"><label>EMAIL</label><input type="email" name="fin_mail"></div>
                                <div class="field"><label>TELEFONO</label><input type="text" name="fin_fono"></div>
                            </div>
                            <button type="submit" class="btn-submit">CONFIRMAR Y FINALIZAR ONBOARDING</button>
                        </form>
                    </div>
                </div>
            </body>
            </html>
            """
            return request.make_response(html, headers=[('Content-Type', 'text/html; charset=utf-8')])

        return request.make_response(
            _pagina_simple('⚠️', 'Accion invalida', '#fbbf24', 'No se ha detectado una accion valida.'),
            headers=[('Content-Type', 'text/html; charset=utf-8')]
        )



    @http.route('/cotizador/cliente-rechaza/<string:numero>', type='http', auth='public',
                methods=['POST'], csrf=False, website=False)
    def cliente_rechaza_legacy(self, numero, **kwargs):
        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro', '#ef4444'), headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/c/<string:access_token>/cliente-rechaza', type='http',
                auth='public', methods=['POST'], csrf=False, website=False)
    def cliente_rechaza(self, access_token, **kwargs):
        cot = _resolver_cotizacion_por_token(access_token)
        if not cot:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace invalido', '#fbbf24'), headers=[('Content-Type', 'text/html')]
            )
        motivo = request.httprequest.form.get('motivo', '').strip()

        if cot.state == 'cliente_rechazo' and motivo:
            cot.sudo().write({'motivo_rechazo': motivo})
            cot.sudo().message_post(
                body=Markup(f"💬 <b>Motivo del rechazo recibido:</b><br/><br/>{motivo}")
            )
            if cot.lead_id:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"💬 Motivo del rechazo de la cotizacion <b>{cot.numero_cotizacion}</b>:<br/><br/>{motivo}"),
                    message_type='comment', subtype_xmlid='mail.mt_note'
                )

        return request.make_response(
            _pagina_simple('✔️', 'Gracias por tu feedback.',
                           '#94a3b8', 'Nuestro equipo lo revisara a la brevedad. Puedes cerrar esta ventana.'),
            headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/cliente-acepta/<string:numero>', type='http', auth='public',
                methods=['POST'], csrf=False, website=False)
    def cliente_acepta_legacy(self, numero, **kwargs):
        return request.make_response(
            _pagina_simple('🔒', 'Enlace inseguro', '#ef4444'), headers=[('Content-Type', 'text/html')]
        )

    @http.route('/cotizador/c/<string:access_token>/cliente-acepta', type='http',
                auth='public', methods=['POST'], csrf=False, website=False)
    def cliente_acepta(self, access_token, **kwargs):
        cot = _resolver_cotizacion_por_token(access_token)
        if not cot:
            return request.make_response(
                _pagina_simple('⚠️', 'Enlace invalido', '#fbbf24'), headers=[('Content-Type', 'text/html')]
            )
        formulario = dict(request.httprequest.form)

        if cot.state == 'cliente_acepto':
            cot.sudo().write({
                'formulario_inicio': json.dumps(formulario, ensure_ascii=False),
            })
            cot.sudo().message_post(
                body=Markup("🎉 Cliente completo la planilla de inicio de servicios.")
            )
            if cot.lead_id:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"🎉 NEGOCIO CERRADO. El cliente completo la planilla de inicio de la cotizacion <b>{cot.numero_cotizacion}</b>."),
                    message_type='comment', subtype_xmlid='mail.mt_note'
                )

        return request.make_response(
            _pagina_simple('🎉', '¡Bienvenidos a Liderman!',
                           '#4ade80',
                           'Hemos recibido sus datos operativos con exito. Nuestro equipo se pondra en contacto pronto.'),
            headers=[('Content-Type', 'text/html')]
        )
    
    @http.route('/cotizador/api/enviar-planilla-inicio', type='http', auth='user', methods=['POST'], csrf=False)
    def enviar_planilla_inicio(self, **kwargs):
        try:
            data = json.loads(request.httprequest.data)
            numero = data.get('numeroCotizacion')
            emails = data.get('emails')
            asunto = data.get('asunto')
            mensaje = data.get('mensaje', '').replace('\n', '<br>')
            pdf_base64 = data.get('pdfBase64')

            cot = request.env['liderman.cotizacion'].sudo().search([('numero_cotizacion', '=', numero)], limit=1)


            pdf_content = pdf_base64.split(',')[1] if ',' in pdf_base64 else pdf_base64
            Attachment = request.env['ir.attachment'].sudo()
            adjunto = Attachment.search([
                ('res_model', '=', 'liderman.cotizacion'),
                ('res_id', '=', cot.id),
                ('mimetype', '=', 'application/pdf'),
                ('name', '=ilike', 'planilla%'),
            ], order='create_date desc', limit=1)

            if adjunto:
                _logger.info(
                    'Reutilizando PDF Planilla existente #%s (%s) para cotizacion %s',
                    adjunto.id, adjunto.name, numero
                )
            else:
                adjunto = Attachment.create({
                    'name': data.get('nombreArchivo'),
                    'type': 'binary',
                    'datas': pdf_content,
                    'res_model': 'liderman.cotizacion',
                    'res_id': cot.id,
                    'mimetype': 'application/pdf',
                })
                _logger.info('Creado PDF Planilla #%s para cotizacion %s', adjunto.id, numero)


            mail_values = {
                'subject': asunto,
                'email_to': emails,
                'body_html': f'<div style="font-family: Arial;">{mensaje}</div>' + _firma_usuario_html(),
                'attachment_ids': [(6, 0, [adjunto.id])],
            }
            request.env['mail.mail'].sudo().create(mail_values).send()


            cot.sudo().message_post(
                body=Markup(f"<b>Planilla de Inicio Enviada:</b><br/><br/>{mensaje}"),
                subject=asunto,
                attachment_ids=[adjunto.id],
                message_type='comment',
                subtype_xmlid='mail.mt_note'
            )


            if cot.lead_id:
                cot.lead_id.sudo().message_post(
                    body=Markup(f"<b>Planilla de Inicio Enviada:</b><br/><br/>{mensaje}"),
                    subject=asunto,
                    attachment_ids=[adjunto.id],
                    message_type='comment',
                    subtype_xmlid='mail.mt_note'
                )


            return _json_response({'exito': True})
        except Exception as e:
            return _json_response({'exito': False, 'error': str(e)}, status=400)



    @http.route('/cotizador/api/get-pdf-existente/<string:numero>/<string:tipo>',
                type='http', auth='user', methods=['GET'], csrf=False)
    def get_pdf_existente(self, numero, tipo, **kwargs):

        try:
            cot = request.env['liderman.cotizacion'].sudo().search(
                [('numero_cotizacion', '=', numero)], limit=1
            )
            if not cot:
                return request.make_response(
                    json.dumps({'exito': False, 'motivo': 'Cotizacion no encontrada'}),
                    headers=[('Content-Type', 'application/json')]
                )

            if tipo not in ('propuesta', 'planilla'):
                return request.make_response(
                    json.dumps({'exito': False, 'motivo': 'Tipo invalido'}),
                    headers=[('Content-Type', 'application/json')]
                )

            adj = request.env['ir.attachment'].sudo().search([
                ('res_model', '=', 'liderman.cotizacion'),
                ('res_id', '=', cot.id),
                ('mimetype', '=', 'application/pdf'),
                ('name', '=ilike', '%s%%' % tipo),
            ], order='create_date desc', limit=1)

            if not adj:
                return request.make_response(
                    json.dumps({'exito': False, 'motivo': 'No existe PDF previo'}),
                    headers=[('Content-Type', 'application/json')]
                )


            pdf_b64 = adj.datas.decode('ascii') if isinstance(adj.datas, bytes) else adj.datas

            return request.make_response(
                json.dumps({
                    'exito': True,
                    'pdf_base64': pdf_b64,
                    'nombre_archivo': adj.name,
                }),
                headers=[('Content-Type', 'application/json')]
            )

        except Exception as e:
            _logger.exception("Error obteniendo PDF existente")
            return request.make_response(
                json.dumps({'exito': False, 'motivo': str(e)}),
                headers=[('Content-Type', 'application/json')]
            )

    @http.route('/cotizador/api/generar-pdf', type='http', auth='user',
                methods=['POST'], csrf=False)
    def generar_pdf(self, **kwargs):
        try:
            data = json.loads(request.httprequest.data)
            html_content = data.get('html', '')


            from odoo.tools import config
            wkhtmltopdf_bin = config.get('wkhtmltopdf_path') or 'wkhtmltopdf'

            cmd = [
                wkhtmltopdf_bin,
                '--quiet',
                '--page-size', 'A4',
                '--margin-top', '15mm',
                '--margin-right', '10mm',
                '--margin-bottom', '15mm',
                '--margin-left', '10mm',
                '--encoding', 'utf-8',
                '-', '-',
            ]
            result = subprocess.run(
                cmd,
                input=html_content.encode('utf-8'),
                capture_output=True,
                timeout=30,
            )

            if result.returncode != 0:
                raise Exception('wkhtmltopdf error: ' + result.stderr.decode('utf-8', errors='replace'))

            return request.make_response(
                result.stdout,
                headers=[
                    ('Content-Type', 'application/pdf'),
                    ('Content-Disposition', 'inline; filename="cotizacion.pdf"'),
                ]
            )
        except Exception as e:
            _logger.exception('Error generando PDF')
            return _json_response({'error': str(e)}, status=500)
        



    @http.route('/cotizador/api/adjuntar-pdf-crm', type='http', auth='user', methods=['POST'], csrf=False)
    def adjuntar_pdf_crm(self, **kwargs):
        try:
            data = json.loads(request.httprequest.data)
            numero = data.get('numeroCotizacion')
            pdf_base64 = data.get('pdfBase64', '')

            cot = request.env['liderman.cotizacion'].sudo().search([('numero_cotizacion', '=', numero)], limit=1)
            

            if cot and cot.lead_id and pdf_base64:
                from odoo import fields
                

                pdf_limpio = pdf_base64.split('base64,')[1] if 'base64,' in pdf_base64 else pdf_base64
                

                cot.lead_id.sudo().write({
                    'x_studio_propuesta_comercial': pdf_limpio,

                    'x_studio_propuesta_comercial_filename': f"Propuesta_Liderman_{numero}.pdf", 
                    'x_studio_fecha_envo_propuesta': fields.Datetime.now()
                })
                

                cot.lead_id.message_post(body=f"📎 Se generó y adjuntó automáticamente la propuesta comercial ({numero}) en los archivos de la Oportunidad.")
                
                return _json_response({'exito': True})
                
            return _json_response({'exito': False, 'error': 'No se pudo adjuntar al Lead.'})
        except Exception as e:
            _logger.exception('Error adjuntando PDF silencioso')
            return _json_response({'exito': False, 'error': str(e)}, status=500)
        




    @http.route('/cotizador/api/calcular-distancia', type='http', auth='user', methods=['POST'], csrf=False)
    def calcular_distancia(self, **kwargs):
        try:
            data = json.loads(request.httprequest.data)
            origen = data.get('origen')
            destino = data.get('destino')

            if not origen or not destino:
                return _json_response({'exito': False, 'error': 'Faltan datos de origen o destino'})


            GOOGLE_MAPS_API_KEY = "AIzaSyD27s7_SCaM-u3wQuWfkc6BMGpMJ4ju3PY"

            import requests


            origen_cl = f"{origen}, Chile"
            destino_cl = f"{destino}, Chile"


            url = "https://maps.googleapis.com/maps/api/distancematrix/json"
            params = {
                'origins': origen_cl,
                'destinations': destino_cl,
                'key': GOOGLE_MAPS_API_KEY,
                'region': 'cl'
            }

            response = requests.get(url, params=params)
            res_json = response.json()


            if res_json.get('status') != 'OK':
                return _json_response({'exito': False, 'error': f"Error en Google Maps: {res_json.get('status')}"})


            elementos = res_json['rows'][0]['elements'][0]
            estado_ruta = elementos.get('status')

            if estado_ruta != 'OK':
                return _json_response({'exito': False, 'error': f"No se encontró una ruta terrestre entre esos puntos."})


            distance_meters = elementos['distance']['value']
            distancia_km = round(distance_meters / 1000.0, 1)

            import urllib.parse
            origen_enc = urllib.parse.quote(origen_cl)
            destino_enc = urllib.parse.quote(destino_cl)

            mapa_url = f"https://maps.googleapis.com/maps/api/staticmap?size=600x250&scale=2&markers=color:red%7Clabel:A%7C{origen_enc}&markers=color:blue%7Clabel:B%7C{destino_enc}&path=color:0x3b82f680%7Cweight:4%7C{origen_enc}%7C{destino_enc}&key={GOOGLE_MAPS_API_KEY}"

            return _json_response({
                'exito': True,
                'distanciaKm': distancia_km,
                'mapaUrl': mapa_url
            })

        except Exception as e:
            _logger.error(f"Error calculando distancia: {str(e)}")
            return _json_response({'exito': False, 'error': str(e)})



    @http.route('/cotizador/api/buscar-direccion', type='http', auth='user', methods=['POST'], csrf=False)
    def buscar_direccion(self, **kwargs):
        try:
            data = json.loads(request.httprequest.data)
            texto = data.get('texto', '')

            if not texto or len(texto) < 3:
                return _json_response({'exito': True, 'resultados': []})

  
            GOOGLE_MAPS_API_KEY = "AIzaSyD27s7_SCaM-u3wQuWfkc6BMGpMJ4ju3PY"
            
            import requests
            

            url = "https://maps.googleapis.com/maps/api/place/autocomplete/json"
            params = {
                'input': texto,
                'key': GOOGLE_MAPS_API_KEY,
                'components': 'country:cl',
                'language': 'es'
            }
            
            response = requests.get(url, params=params)
            res_json = response.json()
            
            resultados = []
            if res_json.get('status') == 'OK':

                for prediccion in res_json.get('predictions', []):
                    resultados.append({
                        'texto': prediccion.get('description', '')
                    })
                    
            return _json_response({'exito': True, 'resultados': resultados})

        except Exception as e:
            _logger.error(f"Error en autocompletado Google: {str(e)}")
            return _json_response({'exito': True, 'resultados': []})
        
        


def _crear_lineas(env, cotizacion_id, lineas_servicio):

    for linea in lineas_servicio:
        d = linea.get('desglose', {})
        rrhh = d.get('rrhh', {})
        rem = rrhh.get('remuneracion', {})
        financiero = d.get('financiero', {})
        params_fin = financiero.get('parametros', {})
        resumen_fin = financiero.get('resumen', {})


        puesto_id = False
        if rrhh.get('id_tipo_servicio'):
            puesto = env['liderman.puesto'].sudo().browse(int(rrhh['id_tipo_servicio']))
            puesto_id = puesto.id if puesto.exists() else False

        pauta_id = False
        if rrhh.get('id_turno'):
            pauta = env['liderman.pauta.turno'].sudo().browse(int(rrhh['id_turno']))
            pauta_id = pauta.id if pauta.exists() else False


        linea_rec = env['liderman.cotizacion.linea'].sudo().create({
            'cotizacion_id': cotizacion_id,
            'nombre_instalacion': linea.get('instalacion', ''),
            'cantidad_puestos': float(rrhh.get('cantidad_puestos') or 1),
            'puesto_id': puesto_id,
            'pauta_id': pauta_id,
            'horario_sugerido': rrhh.get('horas', ''),


            'horas_cant': str(rrhh.get('horas_cant', '12')),
            'total_horas_mes': float(rrhh.get('total_horas_mes') or 0.0),
            'vhh': float(rrhh.get('vhh') or 0.0),

            'dotacion': int(linea.get('dotacion') or rrhh.get('dotacion') or 1),
            'renta_liquida': _limpiar_num(rem.get('liquido')),
            'facturacion_neta': _limpiar_num(linea.get('facturacionNeta')),
            'costo_real': _limpiar_num(linea.get('costoRealTotal')),
        })


        if rem:
            env['liderman.cotizacion.remuneracion'].sudo().create({
                'linea_id': linea_rec.id,
                'sueldo_base': _limpiar_num(rem.get('sueldo_base')),
                'factor_carga': float(rem.get('factor_carga') or 0),
                'asignacion': _limpiar_num(rem.get('asignacion')),
                'horas_extras': _limpiar_num(rem.get('horas_extras')),
                'bono_jefe_cant': int(rem.get('bono_jefe_cant') or 0),
                'bono_jefe_monto': _limpiar_num(rem.get('bono_jefe_monto')),
                'turnos_extras_cant': int(rem.get('turnos_extras_cant') or 0),
                'turnos_extras_monto': _limpiar_num(rem.get('turnos_extras_monto')),
                'liquido': _limpiar_num(rem.get('liquido')),
                'costo_remuneracion': _limpiar_num(rem.get('costo_remuneracion')),
                'costo_total': _limpiar_num(rem.get('costo_total')),
            })


        for item in d.get('logistica', {}).get('items', []):
            env['liderman.cotizacion.logistica'].sudo().create({
                'linea_id': linea_rec.id,
                'tipo_calculo': item.get('tipo_calculo', ''),
                'nombre_item': item.get('nombre', ''),
                'modelo': item.get('modelo', ''),
                'precio': _limpiar_num(item.get('precio')),
                'meses': int(item.get('meses') or 0),
                'cantidad': int(item.get('cantidad') or 0),
                'subtotal_mensual': _limpiar_num(item.get('subtotal_mensual')),
            })


        ExtraModel = env['liderman.cotizacion.extra'].sudo()
        extras_d = d.get('extras', {}) or {}

        for extra in (extras_d.get('extras') or []):
            ExtraModel.create({
                'linea_id': linea_rec.id,
                'tipo': 'extra',
                'nombre_item': extra.get('nombre', ''),
                'precio': _limpiar_num(extra.get('precio')),
                'meses': int(extra.get('meses') or 0),
                'cantidad': int(extra.get('cantidad') or 0),
                'subtotal_mensual': _limpiar_num(extra.get('subtotal_mensual')),
            })

        for alim in (extras_d.get('alimentacion') or []):
            ExtraModel.create({
                'linea_id': linea_rec.id,
                'tipo': 'alimentacion',
                'nombre_item': alim.get('nombre', ''),
                'precio': _limpiar_num(alim.get('precio')),
                'meses': 1,
                'cantidad': int(alim.get('cantidad') or 0),
                'subtotal_mensual': _limpiar_num(alim.get('subtotal')),
                'nota': alim.get('nota') or '',
            })

        for trans in (extras_d.get('transporte') or []):
            ExtraModel.create({
                'linea_id': linea_rec.id,
                'tipo': 'transporte',
                'nombre_item': trans.get('nombre', ''),
                'precio': _limpiar_num(trans.get('precio')),
                'meses': 1,
                'cantidad': 1,
                'subtotal_mensual': _limpiar_num(trans.get('subtotal')),
                'origen': trans.get('origen') or '',
                'destino': trans.get('destino') or '',

                'km': _parse_decimal(trans.get('km')),
                'dias': int(trans.get('dias') or 0),
                'vueltas': int(trans.get('vueltas') or 0),
                'pasajeros': int(trans.get('pasajeros') or 0),
                'valor_km': _limpiar_num(trans.get('valor_km')),
                'vehiculo': trans.get('vehiculo') or '',
            })

        for extra in (extras_d.get('items') or []):
            ExtraModel.create({
                'linea_id': linea_rec.id,
                'tipo': 'extra',
                'nombre_item': extra.get('nombre', ''),
                'precio': _limpiar_num(extra.get('precio')),
                'meses': int(extra.get('meses') or 0),
                'cantidad': int(extra.get('cantidad') or 0),
                'subtotal_mensual': _limpiar_num(extra.get('subtotal_mensual')),
            })

 
        if financiero:

            pct_gasto_fin = (
                params_fin.get('pct_gasto_fin')
                if params_fin.get('pct_gasto_fin') is not None
                else params_fin.get('pct_gasto_financiero', 0)
            )
            env['liderman.cotizacion.financiero'].sudo().create({
                'linea_id': linea_rec.id,
                'pct_margen': float(params_fin.get('pct_margen') or 0),
                'pct_multas': float(params_fin.get('pct_multas') or 0),
                'pct_boleta': float(params_fin.get('pct_boleta') or 0),
                'pct_gasto_financiero': float(pct_gasto_fin or 0),
                'costo_base_total': _limpiar_num(resumen_fin.get('costo_base_total')),
                'monto_multas': _limpiar_num(resumen_fin.get('monto_multas')),
                'monto_gasto_financiero': _limpiar_num(resumen_fin.get('monto_gasto_financiero')),
                'costo_real_total': _limpiar_num(resumen_fin.get('costo_real_total')),
                'facturacion_final_neta': _limpiar_num(resumen_fin.get('facturacion_final_neta')),
            })


def _state_label(state):

    labels = {
        'borrador': 'Borrador',
        'enviada': 'Enviada',
        'aprobada': 'Aprobada',
        'rechazada': 'Rechazada',
        'enviada_cliente': 'Enviada al Cliente',
        'cliente_acepto': 'Cliente Aceptó',
        'cliente_rechazo': 'Cliente Rechazó',
    }
    return labels.get(state, state)


def _pagina_simple(icono, titulo, color, mensaje=''):
    return f"""
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            body {{ margin: 0; padding: 0; font-family: 'Segoe UI', Arial, sans-serif; background-color: #f1f5f9; display: flex; justify-content: center; align-items: center; height: 100vh; color: #1e293b; }}
            .card {{ text-align: center; background-color: #ffffff; padding: 40px; border-radius: 16px; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08); max-width: 450px; width: 90%; border: 1px solid #e2e8f0; }}
            .icon-circle {{ width: 80px; height: 80px; background-color: {color}20; border-radius: 50%; display: flex; justify-content: center; align-items: center; margin: 0 auto 20px; font-size: 40px; color: {color}; }}
            h1 {{ font-size: 24px; margin: 0 0 15px 0; color: #0f172a; }}
            p {{ color: #475569; line-height: 1.6; font-size: 16px; margin-bottom: 0; }}
            .footer {{ margin-top: 30px; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 2px; }}
        </style>
    </head>
    <body>
        <div class="card">
            <div class="icon-circle">{icono}</div>
            <h1>{titulo}</h1>
            <p>{mensaje}</p>
            <div class="footer">Liderman Chile - Control Comercial</div>
        </div>
    </body>
    </html>
    """

def _resolver_cotizacion_por_token(access_token):

    if not access_token or len(access_token) < 16:
        return False
    cot = request.env['liderman.cotizacion'].sudo().search(
        [('access_token', '=', access_token)], limit=1
    )
    if not cot:
        return False
    if not cot.access_token or not consteq(cot.access_token, access_token):
        return False
    return cot


def _formulario_rechazo_con_token(numero, access_token):

    return f"""
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            body {{ margin: 0; padding: 0; font-family: 'Segoe UI', Arial, sans-serif; background-color: #f1f5f9; display: flex; justify-content: center; align-items: center; height: 100vh; }}
            .card {{ background-color: #ffffff; padding: 40px; border-radius: 16px; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08); max-width: 450px; width: 90%; border: 1px solid #e2e8f0; }}
            h2 {{ color: #0f172a; font-size: 22px; margin: 0 0 10px 0; text-align: center; }}
            .sub {{ color: #64748b; text-align: center; font-size: 14px; margin-bottom: 25px; }}
            label {{ color: #475569; font-size: 13px; display: block; margin-bottom: 8px; text-transform: uppercase; font-weight: bold; }}
            textarea {{ width: 100%; height: 120px; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; background: #ffffff; color: #1e293b; resize: none; font-family: inherit; box-sizing: border-box; font-size: 15px; }}
            textarea:focus {{ outline: none; border-color: #ef4444; box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1); }}
            button {{ width: 100%; background: #ef4444; color: white; border: none; padding: 15px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 16px; margin-top: 20px; }}
            button:hover {{ background: #dc2626; }}
        </style>
    </head>
    <body>
        <div class="card">
            <div style="text-align: center; font-size: 40px; margin-bottom: 15px;">✍️</div>
            <h2>Retroalimentacion de Rechazo</h2>
            <p class="sub">Cotizacion: <strong>{numero}</strong></p>
            <form action="/cotizador/c/{access_token}/rechazar" method="POST">
                <label>Indique el motivo o correcciones:</label>
                <textarea name="motivo" required placeholder="Ej: Ajustar margen o corregir dotacion..."></textarea>
                <button type="submit">Confirmar Rechazo Comercial</button>
            </form>
        </div>
    </body>
    </html>
    """
