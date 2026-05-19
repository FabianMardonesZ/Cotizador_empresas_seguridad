
function toggleMenu(menuId) {

    document.querySelectorAll('.dropdown-menu').forEach(menu => {
        if (menu.id !== menuId) menu.classList.remove('active');
    });


    const menu = document.getElementById(menuId);
    if (menu) {
        menu.classList.toggle('active');
    }
}


document.addEventListener('click', (event) => {
    if (!event.target.closest('.action-cell')) {
        document.querySelectorAll('.dropdown-menu').forEach(menu => {
            menu.classList.remove('active');
        });
    }
});


function abrirModalResumen() {
    document.getElementById('modal-resumen').classList.add('active');

    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
}

function abrirModalCorreo() {
    document.getElementById('modal-correo').classList.add('active');
    document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('active'));
}

function cerrarModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}


function enviarCorreo() {
    const input = document.querySelector('.input-correo');
    if (input.value.trim() === '') {
        alert("Por favor, ingresa un correo electrónico.");
        return;
    }

    const btn = document.querySelector('.btn-enviar-correo');
    const textoOriginal = btn.innerHTML;


    btn.innerHTML = "Enviando...";
    btn.style.opacity = "0.7";
    btn.disabled = true;


    setTimeout(() => {
        alert(`✅ Cotización enviada exitosamente a: ${input.value}`);
        cerrarModal('modal-correo');
        input.value = '';


        btn.innerHTML = textoOriginal;
        btn.style.opacity = "1";
        btn.disabled = false;
    }, 1500);
}



document.addEventListener('DOMContentLoaded', () => {

    const urlParams = new URLSearchParams(window.location.search);
    const tabSeleccionada = urlParams.get('tab');


    if (tabSeleccionada === 'historial') {
        mostrarSeccion('historial');
        

        if (typeof cargarHistorial === 'function') {
            cargarHistorial();
        }
    } else {

        mostrarSeccion('cotizaciones');
    }
});