
(function () {
    'use strict';

    const FORMAT_ATTR = 'data-num-fmt';
    const FORMATTER = new Intl.NumberFormat('es-CL', {
        maximumFractionDigits: 2,
    });


    function isFormattable(input) {
        if (input.tagName !== 'INPUT') return false;
        if (input.type !== 'number' && input.type !== 'text') return false;
        if (input.getAttribute(FORMAT_ATTR) === 'false') return false;
        if (input.readOnly) return false;

        const classList = input.classList;
        const id = input.id || '';


        if (classList.contains('calc-cantidad') ||
            classList.contains('calc-meses') ||
            classList.contains('calc-dias') ||
            classList.contains('calc-vueltas') ||
            classList.contains('calc-pasajeros') ||
            classList.contains('calc-km') ||
            id === 'cant-puestos' ||
            id === 'modal-horas' ||
            id === 'inp-factor' ||
            id === 'input-margen' ||
            id === 'input-multas' ||
            id === 'input-boleta' ||
            id === 'input-gasto-fin'
        ) {
            return false;
        }
        return true;
    }
    

    function stripFormat(value) {
        if (value === null || value === undefined) return '';
        return String(value).replace(/\./g, '');
    }

    function formatValue(rawValue) {
        if (rawValue === '' || rawValue === null || rawValue === undefined) {
            return '';
        }

        const num = Number(rawValue);
        if (Number.isNaN(num)) return rawValue;
        return FORMATTER.format(num);
    }

    function setupInput(input) {
        if (!isFormattable(input)) return;
        if (input.hasAttribute(FORMAT_ATTR)) return; 


        const originalMin = input.getAttribute('min');
        const originalMax = input.getAttribute('max');
        const originalStep = input.getAttribute('step');

        input.setAttribute('type', 'text');
        input.setAttribute('inputmode', 'numeric');
        input.setAttribute(FORMAT_ATTR, '1');

        if (originalMin !== null) input.setAttribute('data-min', originalMin);
        if (originalMax !== null) input.setAttribute('data-max', originalMax);
        if (originalStep !== null) input.setAttribute('data-step', originalStep);


        if (input.value !== '' && input.value !== null) {
            input.value = formatValue(stripFormat(input.value));
        }
    }

    function initAll(root) {
        const scope = root && root.querySelectorAll ? root : document;
        scope.querySelectorAll('input[type="number"]').forEach(setupInput);
    }


    document.addEventListener('focusin', function (e) {
        const el = e.target;
        if (!el || !el.hasAttribute || !el.hasAttribute(FORMAT_ATTR)) return;
        el.value = stripFormat(el.value);
    });


    document.addEventListener('focusout', function (e) {
        const el = e.target;
        if (!el || !el.hasAttribute || !el.hasAttribute(FORMAT_ATTR)) return;
        el.value = formatValue(stripFormat(el.value));
    });


    document.addEventListener('input', function (e) {

        document.querySelectorAll('input[' + FORMAT_ATTR + ']').forEach(function (el) {
            if (el === document.activeElement) return;
            el.value = stripFormat(el.value);
        });
    }, true);
    document.addEventListener('input', function (e) {
        setTimeout(function () {
            document.querySelectorAll('input[' + FORMAT_ATTR + ']').forEach(function (el) {
                if (el === document.activeElement) return;
                el.value = formatValue(stripFormat(el.value));
            });
        }, 0);
    }, false);


    function start() {
        initAll(document);

        const observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (m) {
                m.addedNodes.forEach(function (node) {
                    if (node.nodeType !== 1) return;
                    if (node.tagName === 'INPUT') {
                        setupInput(node);
                    } else if (node.querySelectorAll) {
                        node.querySelectorAll('input[type="number"]').forEach(setupInput);
                    }
                });
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }


    window.LidermanNumberFormat = {
        format: formatValue,
        strip: stripFormat,
        setup: setupInput,
        initAll: initAll,
    };


    window.parseLidermanNum = function (value) {
        if (value === undefined || value === null || value === '') return 0;
        const s = String(value).replace(/\$/g, '').replace(/\./g, '').replace(',', '.').trim();
        const n = parseFloat(s);
        return Number.isFinite(n) ? n : 0;
    };
})();
