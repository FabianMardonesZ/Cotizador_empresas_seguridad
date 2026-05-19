from odoo import fields, models


class LidermanCotizacionFinanciero(models.Model):
    _name = 'liderman.cotizacion.financiero'
    _description = 'Parámetros Financieros de Línea de Cotización'

    linea_id = fields.Many2one(
        'liderman.cotizacion.linea', required=True, ondelete='cascade'
    )
    pct_margen = fields.Float('% Margen')
    pct_multas = fields.Float('% Multas')
    pct_boleta = fields.Float('% Boleta Garantía')
    pct_gasto_financiero = fields.Float('% Gasto Financiero')
    costo_base_total = fields.Float('Costo Base Total', digits=(16, 0))
    monto_multas = fields.Float('Monto Multas', digits=(16, 0))
    monto_gasto_financiero = fields.Float('Monto Gasto Financiero', digits=(16, 0))
    costo_real_total = fields.Float('Costo Real Total', digits=(16, 0))
    facturacion_final_neta = fields.Float('Facturación Final Neta', digits=(16, 0))
