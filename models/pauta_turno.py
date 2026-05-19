from odoo import fields, models


class LidermanPautaTurno(models.Model):
    _name = 'liderman.pauta.turno'
    _description = 'Pautas de Turno'
    _order = 'name'

    name = fields.Char('Nombre Formato', required=True)
    descripcion = fields.Text('Descripción')
    active = fields.Boolean(default=True)
