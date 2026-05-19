/** @odoo-module **/

import { registry } from "@web/core/registry";
import { listView } from "@web/views/list/list_view";
import { ListController } from "@web/views/list/list_controller";


export class LidermanCotizacionListController extends ListController {
    setup() {
        super.setup();
        const ctx = this.props.context || {};
        const leadId =
            ctx.default_lead_id ||
            ctx.search_default_lead_id ||
            null;

        if (!leadId) {
            const activeActions = {
                ...(this.archInfo?.activeActions || {}),
                create: false,
            };
            this.archInfo = { ...(this.archInfo || {}), activeActions };
            this.activeActions = activeActions;
        }
    }

    async createRecord() {
        const ctx = this.props.context || {};
        const leadId =
            ctx.default_lead_id ||
            ctx.search_default_lead_id ||
            null;

        if (!leadId) {
            return;
        }

        try {
            const action = await this.orm.call(
                "crm.lead",
                "action_abrir_cotizador",
                [[leadId]]
            );
            return this.actionService.doAction(action);
        } catch (err) {
            return;
        }
    }
}

export const lidermanCotizacionListView = {
    ...listView,
    Controller: LidermanCotizacionListController,
};

registry
    .category("views")
    .add("liderman_cotizacion_list", lidermanCotizacionListView);
