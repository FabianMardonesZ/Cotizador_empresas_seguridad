from odoo import fields, models


class LidermanCotizacionLogistica(models.Model):
    _name = 'liderman.cotizacion.logistica'
    _description = 'Ítems de Logística de Línea de Cotización'

    linea_id = fields.Many2one(
        'liderman.cotizacion.linea', required=True, ondelete='cascade'
    )
    tipo_calculo = fields.Char('Tipo Cálculo')
    nombre_item = fields.Char('Ítem', required=True)
    modelo = fields.Char('Modelo')
    precio = fields.Float('Precio', digits=(16, 0))
    meses = fields.Integer('Meses')
    cantidad = fields.Integer('Cantidad')
    subtotal_mensual = fields.Float('Subtotal Mensual', digits=(16, 0))
