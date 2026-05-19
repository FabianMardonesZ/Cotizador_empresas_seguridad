/** @odoo-module **/

import { registry } from "@web/core/registry";
import { Component, useState, useRef, onMounted, onWillUnmount, onWillUpdateProps } from "@odoo/owl";
import { ControlPanel } from "@web/search/control_panel/control_panel";


class LidermanCotizadorAction extends Component {
    static template = "liderman_cotizador.CotizadorClientAction";
    static components = { ControlPanel };
    static props = ["*"];

    setup() {
        const action = this.props.action || {};
        const params = action.params || {};
        const url = params.url || "/cotizador";

        this.iframeRef = useRef("iframe");
        this.state = useState({
            url: url,
        });


        onWillUpdateProps((nextProps) => {
            const nextUrl = (nextProps.action && nextProps.action.params && nextProps.action.params.url) || "/cotizador";
            if (nextUrl !== this.state.url) {
                this.state.url = nextUrl;
            }
        });

        this._onMessage = (ev) => {
            const data = ev.data || {};
            if (data && data.source === "liderman_cotizador") {

            }
        };
        onMounted(() => window.addEventListener("message", this._onMessage));
        onWillUnmount(() => window.removeEventListener("message", this._onMessage));
    }
}

registry.category("actions").add("liderman_cotizador_iframe", LidermanCotizadorAction);
