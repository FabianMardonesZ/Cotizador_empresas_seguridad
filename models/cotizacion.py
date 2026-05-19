from datetime import datetime
import pytz
import time

from odoo import api, fields, models, _
from odoo.exceptions import UserError, ValidationError


class LidermanCotizacion(models.Model):
    _name = 'liderman.cotizacion'
    _description = 'Cotización de Servicios de Seguridad'
    _inherit = ['mail.thread', 'mail.activity.mixin', 'portal.mixin']
    _rec_name = 'numero_cotizacion'
    _order = 'fecha_emision desc, id desc'

    numero_cotizacion = fields.Char(
        'N° Cotización', required=True, copy=False, index=True,
        default=lambda self: _('Nuevo')
    )
    fecha_emision = fields.Datetime(
        'Fecha Emisión', default=fields.Datetime.now, readonly=True, copy=False
    )
    state = fields.Selection([
        ('borrador', 'Borrador'),
        ('enviada', 'Enviada a Aprobación'),
        ('aprobada', 'Aprobada'),
        ('rechazada', 'Rechazada'),
        ('enviada_cliente', 'Enviada al Cliente'),
        ('cliente_acepto', 'Cliente Aceptó'),
        ('cliente_rechazo', 'Cliente Rechazó'),
    ], string='Estado', default='borrador', tracking=True, index=True, copy=False)

    partner_id = fields.Many2one(
        'res.partner', string='Cliente', domain=[('is_company', '=', True)],
        tracking=True
    )
    contacto_id = fields.Many2one(
        'res.partner', string='Contacto',
        domain="[('parent_id', '=', partner_id), ('is_company', '=', False)]"
    )


    lead_id = fields.Many2one('crm.lead', string='Oportunidad', help='Oportunidad origen')

    costo_real_total = fields.Float('Costo Real Total', digits=(16, 0))
    facturacion_neta_total = fields.Float('Facturación Neta Total', digits=(16, 0))
    notas = fields.Text('Notas', copy=False)
    formulario_inicio = fields.Text('Formulario Inicio de Servicios (JSON)', copy=False)


    visita_id = fields.Many2one(
        'visita.tecnica', string='Visita Técnica',
        help='Visita técnica en terreno previa a la cotización. Se usa como referencia '
             'para datos operativos del cliente y la instalación.',
    )


    fecha_decision_cliente = fields.Datetime(
        'Fecha Decision Cliente', readonly=True, copy=False,
        help='Momento en que el cliente apreto Aceptar o Rechazar desde el correo.'
    )
    motivo_rechazo = fields.Text(
        'Motivo de Rechazo del Cliente', copy=False,
        help='Texto libre que el cliente ingresa al rechazar. Vacio si rechazo sin dejar motivo.'
    )

    linea_ids = fields.One2many(
        'liderman.cotizacion.linea', 'cotizacion_id', string='Líneas de Servicio',
        copy=True
    )
    sale_order_id = fields.Many2one(
        'sale.order', string='Orden de Venta', readonly=True, copy=False
    )


    margen = fields.Float('Margen %', compute='_compute_indicadores', store=True)
    rentabilidad_real = fields.Float('Rentabilidad Real %', compute='_compute_indicadores', store=True)
    count_lineas = fields.Integer('N° Instalaciones', compute='_compute_count_lineas')
    is_editable = fields.Boolean(
        'Editable', compute='_compute_is_editable',
        help='True solo cuando state == borrador'
    )

    @api.depends('state')
    def _compute_is_editable(self):
        for rec in self:
            rec.is_editable = rec.state == 'borrador'


    pdf_propuesta_count = fields.Integer(compute='_compute_pdfs_count')
    pdf_planilla_count = fields.Integer(compute='_compute_pdfs_count')

    def _compute_pdfs_count(self):
        Attachment = self.env['ir.attachment'].sudo()
        for rec in self:
            adjs = Attachment.search([
                ('res_model', '=', 'liderman.cotizacion'),
                ('res_id', '=', rec.id),
                ('mimetype', '=', 'application/pdf'),
            ])
            rec.pdf_propuesta_count = len(adjs.filtered(
                lambda a: (a.name or '').lower().startswith('propuesta')
            ))
            rec.pdf_planilla_count = len(adjs.filtered(
                lambda a: (a.name or '').lower().startswith('planilla')
            ))

    def action_ver_visita_tecnica(self):
        """Smart button: abre el form de la visita tecnica asociada."""
        self.ensure_one()
        if not self.visita_id:
            raise UserError(_("Esta cotizacion no tiene visita tecnica asociada."))
        return {
            'type': 'ir.actions.act_window',
            'res_model': 'visita.tecnica',
            'res_id': self.visita_id.id,
            'view_mode': 'form',
            'target': 'current',
        }

    def action_ver_pdf_propuesta(self):
        """Abre el PDF de la propuesta. Solo hay uno por cotizacion (los
        reenvios reutilizan el archivo existente)."""
        self.ensure_one()
        adj = self.env['ir.attachment'].sudo().search([
            ('res_model', '=', 'liderman.cotizacion'),
            ('res_id', '=', self.id),
            ('mimetype', '=', 'application/pdf'),
            ('name', '=ilike', 'propuesta%'),
        ], limit=1)
        if not adj:
            raise UserError(_("No hay PDF de propuesta adjunto a esta cotizacion."))
        return {
            'type': 'ir.actions.act_url',
            'url': '/web/content/%d?download=false' % adj.id,
            'target': 'new',
        }

    def action_ver_pdf_planilla(self):
        """Abre el PDF de la planilla de inicio. Solo hay uno por cotizacion."""
        self.ensure_one()
        adj = self.env['ir.attachment'].sudo().search([
            ('res_model', '=', 'liderman.cotizacion'),
            ('res_id', '=', self.id),
            ('mimetype', '=', 'application/pdf'),
            ('name', '=ilike', 'planilla%'),
        ], limit=1)
        if not adj:
            raise UserError(_("No hay PDF de planilla de inicio adjunto a esta cotizacion."))
        return {
            'type': 'ir.actions.act_url',
            'url': '/web/content/%d?download=false' % adj.id,
            'target': 'new',
        }


    def _abrir_cotizador_con_modal(self, modal_id):
        self.ensure_one()
        ts = int(time.time() * 1000)
        return {
            'type': 'ir.actions.client',
            'tag': 'liderman_cotizador_iframe',
            'name': 'Cotizador - %s' % (self.numero_cotizacion or 'Edicion'),
            'params': {
                'url': '/cotizador?editar=%s&abrir_modal=%s&_t=%d' % (
                    self.numero_cotizacion, modal_id, ts
                ),
            },
            'target': 'current',
        }

    def action_enviar_al_cliente(self):
        """Solo si state == 'aprobada'."""
        self.ensure_one()
        if self.state != 'aprobada':
            raise UserError(_(
                "Solo se puede enviar al cliente una cotizacion en estado 'Aprobada'."
            ))
        return self._abrir_cotizador_con_modal('enviar_cliente')

    def action_reenviar_al_cliente(self):
        """Solo si state == 'enviada_cliente'."""
        self.ensure_one()
        if self.state != 'enviada_cliente':
            raise UserError(_(
                "Solo se puede reenviar una cotizacion en estado 'Enviada al Cliente'."
            ))
        return self._abrir_cotizador_con_modal('reenviar_cliente')

    def action_reenviar_a_aprobacion(self):
        """Solo si state == 'enviada'. Reenvia el correo al aprobador sin
        cambiar el estado."""
        self.ensure_one()
        if self.state != 'enviada':
            raise UserError(_(
                "Solo se puede reenviar una cotizacion en estado 'Enviada a Aprobación'."
            ))
        return self._abrir_cotizador_con_modal('reenviar_aprobacion')

    def action_enviar_planilla(self):
        """Solo si state == 'cliente_acepto' Y sin planilla previa."""
        self.ensure_one()
        if self.state != 'cliente_acepto':
            raise UserError(_(
                "Solo se puede enviar la planilla en estado 'Cliente Acepto'."
            ))
        ya_tiene = self.env['ir.attachment'].sudo().search_count([
            ('res_model', '=', 'liderman.cotizacion'),
            ('res_id', '=', self.id),
            ('mimetype', '=', 'application/pdf'),
            ('name', '=ilike', 'planilla%'),
        ])
        if ya_tiene:
            raise UserError(_(
                "Esta cotizacion ya tiene una planilla de inicio enviada."
            ))
        return self._abrir_cotizador_con_modal('enviar_planilla')


    @api.depends('facturacion_neta_total', 'costo_real_total')
    def _compute_indicadores(self):
        for rec in self:
            if rec.facturacion_neta_total > 0:
                rec.margen = ((rec.facturacion_neta_total - rec.costo_real_total) / rec.facturacion_neta_total) * 100
                rec.rentabilidad_real = rec.margen
            else:
                rec.margen = 0.0
                rec.rentabilidad_real = 0.0

    @api.depends('linea_ids')
    def _compute_count_lineas(self):
        for rec in self:
            rec.count_lineas = len(rec.linea_ids)



    @api.model_create_multi
    def create(self, vals_list):
        """Genera correlativo diario via sequence si viene 'Nuevo' o 'NUEVA',
        y asegura access_token (portal.mixin lo crea solo si lo pides)."""
        for vals in vals_list:
            num = vals.get('numero_cotizacion')
            if not num or num in (_('Nuevo'), 'Nuevo', 'NUEVA', 'NUEVO'):
                vals['numero_cotizacion'] = self._generar_numero_correlativo()
        records = super().create(vals_list)

        for rec in records:
            if not rec.access_token:
                rec._portal_ensure_token()
        return records

    @api.model
    def _generar_numero_correlativo(self):
        """Correlativo YYYYMMDD-N usando ir.sequence (resuelve race conditions)."""
        tz = pytz.timezone('America/Santiago')
        hoy_cl = datetime.now(tz)
        prefijo = hoy_cl.strftime('%Y%m%d')

        seq = self.env['ir.sequence'].sudo().next_by_code('liderman.cotizacion')
        if seq:

            if not seq.startswith(prefijo):

                numero = seq.split('-')[-1] if '-' in seq else seq
                seq = f'{prefijo}-{numero}'
            return seq

        existentes = self.sudo().search_count([
            ('numero_cotizacion', '=like', f'{prefijo}-%')
        ])
        return f'{prefijo}-{existentes + 1}'



    def _compute_access_url(self):
        """Sobrescribe portal.mixin: la URL pública apunta a nuestra ruta firmada."""
        super()._compute_access_url()
        for rec in self:
            if rec.id and rec.access_token:
                rec.access_url = f'/cotizador/c/{rec.access_token}'

    def get_url_publica(self, accion=''):
        """Devuelve URL absoluta firmada para enviar en correos.
        accion: 'aprobar', 'rechazar', 'cliente-aceptar', 'cliente-rechazar', etc.
        """
        self.ensure_one()
        if not self.access_token:
            self._portal_ensure_token()
        base = self.env['ir.config_parameter'].sudo().get_param('web.base.url', '').rstrip('/')
        ruta = f'/cotizador/c/{self.access_token}'
        if accion:
            ruta += f'/{accion}'
        return f'{base}{ruta}'


    def _validar_para_envio_gerencia(self):
        """Valida que la cotizacion este completa antes de salir de 'borrador'."""
        self.ensure_one()
        errores = []
        if not self.partner_id:
            errores.append('Falta seleccionar el cliente (empresa).')
        if not self.contacto_id:
            errores.append('Falta el contacto comercial.')
        if not self.linea_ids:
            errores.append('La cotización no tiene líneas de servicio.')
        else:
            sin_dotacion = [l for l in self.linea_ids if (l.dotacion or 0) < 1]
            if sin_dotacion:
                nombres = ', '.join(l.nombre_instalacion or '?' for l in sin_dotacion[:3])
                errores.append(f'Hay líneas con dotación 0 o vacía: {nombres}')
        if self.facturacion_neta_total <= 0:
            errores.append('La facturación neta total es 0 o negativa.')
        if self.margen < 0:
            errores.append(f'El margen es negativo ({self.margen:.1f}%). Revisa costos.')
        return errores

    def action_enviar_a_gerencia(self):
        self.ensure_one()
        if self.state != 'borrador':
            raise UserError(_('Solo se pueden enviar cotizaciones en estado Borrador. Estado actual: %s') % dict(self._fields['state'].selection).get(self.state, self.state))
        errores = self._validar_para_envio_gerencia()
        if errores:
            raise ValidationError(_('No se puede enviar a gerencia:\n\n• %s') % '\n• '.join(errores))
        self.write({'state': 'enviada'})
        self.message_post(body=_('⏳ Cotización enviada a gerencia para aprobación.'))
        if self.lead_id:
            self.lead_id.message_post(body=_('⏳ La cotización %s fue enviada a gerencia.') % self.numero_cotizacion)
        return True



    def copy(self, default=None):
        """Duplica la cotizacion: resetea numero (autogenera correlativo nuevo),
        estado, token, sale order, formulario inicio. Las lineas se copian solas
        porque el One2many tiene copy=True por defecto."""
        self.ensure_one()
        default = dict(default or {})
        default.setdefault('numero_cotizacion', _('Nuevo'))
        default.setdefault('state', 'borrador')
        default.setdefault('sale_order_id', False)
        default.setdefault('formulario_inicio', False)
        default.setdefault('access_token', False)
        default.setdefault('fecha_emision', fields.Datetime.now())
        nueva = super().copy(default)
        nueva.message_post(
            body=_('🔄 Duplicada desde la cotización <strong>%s</strong>') % self.numero_cotizacion
        )
        self.message_post(
            body=_('🔄 Se duplicó esta cotización como <strong>%s</strong>') % nueva.numero_cotizacion
        )
        return nueva

    def action_duplicar_y_editar(self):
        """Boton 'Duplicar': crea una copia en borrador y abre el cotizador
        web embebido apuntando a la NUEVA cotizacion."""
        self.ensure_one()
        nueva = self.copy()
        ts = int(time.time() * 1000)
        return {
            'type': 'ir.actions.client',
            'tag': 'liderman_cotizador_iframe',
            'name': 'Cotizador - %s' % nueva.numero_cotizacion,
            'params': {
                'url': '/cotizador?editar=%s&_t=%d' % (nueva.numero_cotizacion, ts),
            },
            'target': 'current',
        }



    def action_crear_sale_order(self):
        """Crea una Sale Order a partir de la cotización aprobada."""
        self.ensure_one()
        if self.sale_order_id:
            raise UserError(_('Ya existe una Orden de Venta para esta cotización: %s') % self.sale_order_id.name)

        product = self.env.ref('liderman_cotizador.product_servicio_seguridad', raise_if_not_found=False)
        if not product:
            product = self.env['product.product'].search([('name', 'ilike', 'Servicio Seguridad')], limit=1)
        if not product:
            raise UserError(_('Configure un producto "Servicio de Seguridad" en el módulo.'))

        order_lines = []
        for linea in self.linea_ids:
            puesto_name = linea.puesto_id.name if linea.puesto_id else 'Guardia'
            order_lines.append((0, 0, {
                'product_id': product.id,
                'name': '[%s] %s — %s (Dotación: %d)' % (
                    self.numero_cotizacion,
                    linea.nombre_instalacion,
                    puesto_name,
                    linea.dotacion or 1,
                ),
                'product_uom_qty': 1,
                'price_unit': linea.facturacion_neta or 0.0,
            }))

        so = self.env['sale.order'].create({
            'partner_id': self.partner_id.id,
            'origin': self.numero_cotizacion,
            'note': 'Cotización Liderman N° %s\nCosto Real: $%s\nFact. Neta: $%s\nMargen: %.1f%%' % (
                self.numero_cotizacion,
                '{:,.0f}'.format(self.costo_real_total),
                '{:,.0f}'.format(self.facturacion_neta_total),
                self.margen,
            ),
            'order_line': order_lines,
        })

        self.sale_order_id = so
        self.message_post(
            body=_('Orden de Venta creada: <a href="/odoo/sales/%d">%s</a>') % (so.id, so.name)
        )

        return {
            'type': 'ir.actions.act_window',
            'res_model': 'sale.order',
            'res_id': so.id,
            'view_mode': 'form',
            'target': 'current',
        }



    def action_open_cotizador_web(self):
        """Abre el cotizador web embebido (client action) en modo edicion."""
        self.ensure_one()
        ts = int(time.time() * 1000)
        return {
            'type': 'ir.actions.client',
            'tag': 'liderman_cotizador_iframe',
            'name': 'Cotizador - %s' % (self.numero_cotizacion or 'Edicion'),
            'params': {
                'url': '/cotizador?editar=%s&_t=%d' % (self.numero_cotizacion, ts),
            },
            'target': 'current',
        }

    def action_open_dashboard_web(self):
        """Abre el dashboard de cotizaciones embebido (client action)."""
        ts = int(time.time() * 1000)
        return {
            'type': 'ir.actions.client',
            'tag': 'liderman_cotizador_iframe',
            'name': 'Dashboard Cotizador',
            'params': {
                'url': '/cotizador/cotizaciones?_t=%d' % ts,
            },
            'target': 'current',
        }
