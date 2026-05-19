from odoo import models, fields, api, _
from odoo.exceptions import UserError
import time


class CrmLead(models.Model):
    _inherit = 'crm.lead'

    liderman_cotizacion_ids = fields.One2many(
        'liderman.cotizacion', 'lead_id', string='Cotizaciones Liderman'
    )
    liderman_cotizacion_count = fields.Integer(
        string='Cotizaciones',
        compute='_compute_liderman_cotizacion_count',
    )

    @api.depends('liderman_cotizacion_ids')
    def _compute_liderman_cotizacion_count(self):
        for lead in self:
            lead.liderman_cotizacion_count = len(lead.liderman_cotizacion_ids)


    def _validar_datos_para_cotizador(self):
        """Valida que el lead tenga todo lo necesario para abrir el cotizador.

        - CLIENTE: viene de x_studio_empresa (un res.partner empresa).
          Debe tener: VAT (RUT), x_rubro o x_studio_sector_econmico, street (direccion).
        - CONTACTO: viene de partner_id (un res.partner persona).
          Debe tener: name, function (cargo), phone o mobile, email.
        """
        self.ensure_one()
        faltantes = []

        empresa = self.x_studio_empresa if hasattr(self, 'x_studio_empresa') else False
        if not empresa:
            faltantes.append('Falta el campo "Empresa" (x_studio_empresa) en la oportunidad.')
        else:
            if not (empresa.vat or '').strip():
                faltantes.append('RUT (VAT) de la empresa "%s".' % empresa.name)
            rubro = (empresa.x_rubro or '') if hasattr(empresa, 'x_rubro') else ''
            sector = (empresa.x_studio_sector_econmico or '') if hasattr(empresa, 'x_studio_sector_econmico') else ''
            if not (rubro or sector):
                faltantes.append('Rubro / Sector economico de la empresa "%s".' % empresa.name)
            if not (empresa.street or '').strip():
                faltantes.append('Direccion (calle) de la empresa "%s".' % empresa.name)

        contacto = self.partner_id
        if not contacto:
            faltantes.append('Falta el contacto (partner_id) en la oportunidad.')
        else:
            if not (contacto.name or '').strip():
                faltantes.append('Nombre del contacto.')
            if not (contacto.function or '').strip():
                faltantes.append('Cargo del contacto "%s".' % contacto.name)
            if not (contacto.phone or '').strip():
                faltantes.append('Telefono del contacto "%s".' % contacto.name)
            if not (contacto.email or '').strip():
                faltantes.append('Email del contacto "%s".' % contacto.name)

        return faltantes

    def action_abrir_cotizador(self):
        """Boton 'Nueva Cotizacion' desde la oportunidad.
        Siempre crea una NUEVA: nunca reabre una existente.
        Valida campos obligatorios antes de abrir."""
        self.ensure_one()
        faltantes = self._validar_datos_para_cotizador()
        if faltantes:
            raise UserError(_(
                'No se puede crear la cotizacion: faltan los siguientes datos.\n\n• %s\n\n'
                'Completa estos campos en la oportunidad antes de continuar.'
            ) % '\n• '.join(faltantes))

        nombre = self.partner_id.name or self.name or 'Nueva'

        ts = int(time.time() * 1000)
        return {
            'type': 'ir.actions.client',
            'tag': 'liderman_cotizador_iframe',
            'name': 'Cotizador - %s' % nombre,
            'params': {
                'url': '/cotizador?lead_id=%d&nuevo=1&_t=%d' % (self.id, ts),
            },
            'target': 'current',
        }


    def action_sale_quotations_new(self):
        return self.action_abrir_cotizador()


    def action_ver_cotizaciones(self):
        self.ensure_one()
        action = self.env['ir.actions.act_window']._for_xml_id(
            'liderman_cotizador.action_liderman_cotizacion'
        )
        action['domain'] = [('lead_id', '=', self.id)]
        action['context'] = {'default_lead_id': self.id}
        return action
