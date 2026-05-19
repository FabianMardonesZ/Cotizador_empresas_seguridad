from odoo import fields, models


class LidermanPuesto(models.Model):
    _name = 'liderman.puesto'
    _description = 'Catálogo de Puestos de Seguridad'
    _order = 'name'

    name = fields.Char('Nombre Puesto', required=True)
    descripcion = fields.Text('Descripción')
    active = fields.Boolean(default=True)
