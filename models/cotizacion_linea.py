from odoo import fields, models


class LidermanCotizacionLinea(models.Model):
    _name = 'liderman.cotizacion.linea'
    _description = 'Línea de Servicio de Cotización'
    _order = 'id'

    cotizacion_id = fields.Many2one(
        'liderman.cotizacion', string='Cotización', required=True, ondelete='cascade'
    )
    nombre_instalacion = fields.Char('Instalación', required=True)
    cantidad_puestos = fields.Float('Cantidad Puestos', default=1.0, digits=(16, 2))
    puesto_id = fields.Many2one('liderman.puesto', string='Tipo de Puesto')
    pauta_id = fields.Many2one('liderman.pauta.turno', string='Turno / Pauta')
    horario_sugerido = fields.Char('Horario Sugerido')


    horas_cant = fields.Char('Cantidad Horas') 
    total_horas_mes = fields.Float('Total Horas Mes', digits=(16, 2))
    vhh = fields.Float('Valor Hora Hombre (VHH)', digits=(16, 0))


    dotacion = fields.Integer('Dotación')
    renta_liquida = fields.Float('Renta Líquida', digits=(16, 0))
    facturacion_neta = fields.Float('Facturación Neta', digits=(16, 0))
    costo_real = fields.Float('Costo Real', digits=(16, 0))

    remuneracion_ids = fields.One2many(
        'liderman.cotizacion.remuneracion', 'linea_id', string='Remuneraciones',
        copy=True
    )
    logistica_ids = fields.One2many(
        'liderman.cotizacion.logistica', 'linea_id', string='Logística',
        copy=True
    )
    extra_ids = fields.One2many(
        'liderman.cotizacion.extra', 'linea_id', string='Extras',
        copy=True
    )
    financiero_ids = fields.One2many(
        'liderman.cotizacion.financiero', 'linea_id', string='Financiero',
        copy=True
    )
