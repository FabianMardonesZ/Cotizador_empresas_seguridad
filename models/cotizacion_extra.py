from odoo import fields, models


class LidermanCotizacionExtra(models.Model):
    _name = 'liderman.cotizacion.extra'
    _description = 'Extras de Línea de Cotización'

    linea_id = fields.Many2one(
        'liderman.cotizacion.linea', required=True, ondelete='cascade'
    )
    nombre_item = fields.Char('Ítem', required=True)

    tipo = fields.Selection(
        [('extra', 'Extra'), ('alimentacion', 'Alimentación'), ('transporte', 'Transporte')],
        string='Tipo',
        default='extra',
        required=True,
    )

    nota = fields.Text('Nota')

    origen = fields.Char('Origen')
    destino = fields.Char('Destino')
    km = fields.Float('Kms', digits=(16, 2))
    dias = fields.Integer('Dias')
    vueltas = fields.Integer('Vueltas')
    pasajeros = fields.Integer('Pasajeros')
    valor_km = fields.Float('Valor KM', digits=(16, 0))
    vehiculo = fields.Char('Vehiculo')

    precio = fields.Float('Precio', digits=(16, 0))
    meses = fields.Integer('Meses')
    cantidad = fields.Integer('Cantidad')
    subtotal_mensual = fields.Float('Subtotal Mensual', digits=(16, 0))
