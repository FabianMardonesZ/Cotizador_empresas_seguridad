from odoo import api, fields, models, _


class VisitaTecnica(models.Model):
    _inherit = 'visita.tecnica'


    cotizacion_ids = fields.One2many(
        'liderman.cotizacion', 'visita_id', string='Cotizaciones'
    )
    cotizacion_count = fields.Integer(
        string='N° Cotizaciones',
        compute='_compute_cotizacion_count',
    )

    @api.depends('cotizacion_ids')
    def _compute_cotizacion_count(self):
        for rec in self:
            rec.cotizacion_count = len(rec.cotizacion_ids)

    def action_ver_cotizaciones(self):
        """Smart button: abre lista de cotizaciones asociadas a esta visita."""
        self.ensure_one()
        action = self.env['ir.actions.act_window']._for_xml_id(
            'liderman_cotizador.action_liderman_cotizacion'
        )
        action['domain'] = [('visita_id', '=', self.id)]
        action['context'] = {'default_visita_id': self.id}
        return action
