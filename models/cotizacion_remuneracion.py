from odoo import fields, models


class LidermanCotizacionRemuneracion(models.Model):
    _name = 'liderman.cotizacion.remuneracion'
    _description = 'Remuneraciones de Línea de Cotización'

    linea_id = fields.Many2one(
        'liderman.cotizacion.linea', required=True, ondelete='cascade'
    )
    sueldo_base = fields.Float('Sueldo Base', digits=(16, 0))
    factor_carga = fields.Float('Factor Carga')
    asignacion = fields.Float('Asignación', digits=(16, 0))
    horas_extras = fields.Float('Horas Extras', digits=(16, 0))
    bono_jefe_cant = fields.Integer('Bono Jefe (Cant.)')
    bono_jefe_monto = fields.Float('Bono Jefe (Monto)', digits=(16, 0))
    turnos_extras_cant = fields.Integer('Turnos Extras (Cant.)')
    turnos_extras_monto = fields.Float('Turnos Extras (Monto)', digits=(16, 0))
    liquido = fields.Float('Líquido', digits=(16, 0))
    costo_remuneracion = fields.Float('Costo Remuneración', digits=(16, 0))
    costo_total = fields.Float('Costo Total RRHH', digits=(16, 0))
