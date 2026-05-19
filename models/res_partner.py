from odoo import fields, models


class ResPartner(models.Model):
    _inherit = 'res.partner'

    x_rubro = fields.Char('Rubro / Giro', help='Rubro o giro comercial del cliente (Liderman Cotizador)')
