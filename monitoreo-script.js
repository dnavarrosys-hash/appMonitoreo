// --- CONFIGURACIÓN DE API ---
// (Conservamos tu IP de AWS)
const API_URL = "http://54.88.143.116:5500/api"; 
// --- CAMBIO ---
// Esta es tu nueva URL de WebSocket nativo
const WEBSOCKET_URL = "ws://54.88.143.116:5500/ws"; 
const DISPOSITIVO_ID = 1; 

// --- TABLAS DE MAPEO ---
// (Sin cambios, siguen siendo útiles para el PULL inicial)
const tablaObstaculos = {
    1: "Adelante", 2: "Adelante-Izquierda", 3: "Adelante-Derecha",
    4: "Adelante-Izquierda-Derecha", 5: "Retrocede",
};

// Ejecutar cuando el contenido del DOM esté cargado
document.addEventListener('DOMContentLoaded', () => {

    // --- REFERENCIAS A ELEMENTOS DEL DOM ---
    // (Sin cambios)
    const statusMovimiento = document.getElementById('status-movimiento');
    const statusObstaculo = document.getElementById('status-obstaculo');
    
    const listaSecuencias = document.getElementById('lista-secuencias');
    const listaMovimientos = document.getElementById('lista-movimientos');
    const listaObstaculos = document.getElementById('lista-obstaculos');

    // --- FUNCIÓN GENÉRICA PARA POBLAR LISTAS ---
    // (Sin cambios)
    function populateList(listElement, data, primaryKey, fallbackKey = null, emptyText = 'No hay datos') {
        if (!listElement) return;
        listElement.innerHTML = ''; 

        if (!data || data.length === 0) {
            const li = document.createElement('li');
            li.textContent = emptyText;
            li.classList.add('loading-placeholder');
            listElement.appendChild(li);
            return;
        }

        data.forEach(item => {
            const li = document.createElement('li');
            const texto = item[primaryKey] || item[fallbackKey] || 'Dato inválido';
            li.textContent = texto;
            listElement.appendChild(li);
        });
    }

    // --- FUNCIÓN PARA AÑADIR ITEMS EN TIEMPO REAL ---
    // (Sin cambios)
    function addRealTimeItem(listElement, text) {
        const placeholder = listElement.querySelector('.loading-placeholder');
        if (placeholder) placeholder.remove();

        const li = document.createElement('li');
        li.textContent = text;
        
        listElement.prepend(li); 

        while (listElement.children.length > 10) {
            listElement.removeChild(listElement.lastChild);
        }
    }
    
    // --- FUNCIONES DE FETCH (PULL) ---
    // (Sin cambios, las rutas API no cambiaron)

    // 1.2. Obtener Último Estatus Movimiento
    async function fetchUltimoMovimiento() {
        try {
            const response = await fetch(`${API_URL}/movimiento/ultimo/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            const textoMovimiento = data.status_texto || data.descripcion || 'Sin datos';
            statusMovimiento.textContent = textoMovimiento;
        } catch (error) {
            console.error("Error fetchUltimoMovimiento:", error);
            statusMovimiento.textContent = 'Error';
        }
    }

    // 3.2. Obtener Último Estatus Obstáculo
    async function fetchUltimoObstaculo() {
        try {
            const response = await fetch(`${API_URL}/obstaculo/ultimo/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            const textoObstaculo = data.status_texto || tablaObstaculos[data.status_clave] || 'Sin datos';
            statusObstaculo.textContent = textoObstaculo;
        } catch (error) {
            console.error("Error fetchUltimoObstaculo:", error);
            statusObstaculo.textContent = 'Error';
        }
    }

    // 2.2. Obtener Historial de Secuencias
    async function fetchHistorialSecuencias() {
        try {
            const response = await fetch(`${API_URL}/secuencia/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            populateList(listaSecuencias, data, 'nombre_secuencia', null, 'No hay secuencias');
        } catch (error) {
            console.error("Error fetchHistorialSecuencias:", error);
            populateList(listaSecuencias, [], 'nombre_secuencia', null, 'Error al cargar');
        }
    }

    // 1.3. Obtener Historial de Movimientos
    async function fetchHistorialMovimientos() {
        try {
            const response = await fetch(`${API_URL}/movimiento/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            populateList(listaMovimientos, data, 'status_texto', 'descripcion', 'No hay movimientos');
        } catch (error) {
            console.error("Error fetchHistorialMovimientos:", error);
            populateList(listaMovimientos, [], 'status_texto', 'descripcion', 'Error al cargar');
        }
    }

    // 3.3. Obtener Historial de Obstáculos
    async function fetchHistorialObstaculos() {
        try {
            const response = await fetch(`${API_URL}/obstaculo/historial/${DISPOSITIVO_ID}`);
            if (!response.ok) throw new Error(`Error ${response.status}`);
            const data = await response.json();
            data.forEach(item => {
                if (!item.status_texto && item.status_clave) {
                    item.status_texto = tablaObstaculos[item.status_clave] || "Obstáculo desconocido";
                }
            });
            populateList(listaObstaculos, data, 'status_texto', null, 'No hay obstáculos');
        } catch (error) {
            console.error("Error fetchHistorialObstaculos:", error);
            populateList(listaObstaculos, [], 'status_texto', null, 'Error al cargar');
        }
    }
    
    // --- ¡¡INICIO DE CAMBIOS!! ---
    // --- LÓGICA DE WEBSOCKET NATIVO (PUSH) ---
    
    function connectWebSocket() {
        console.log("Intentando conectar a WebSocket Nativo en:", WEBSOCKET_URL);
        const ws = new WebSocket(WEBSOCKET_URL);

        // 1. Qué hacer cuando la conexión es exitosa
        ws.onopen = () => {
            console.log("¡Conectado a WebSocket Nativo!");
        };

        // 2. Qué hacer cuando la conexión se cierra
        ws.onclose = (event) => {
            console.warn("Desconectado de WebSocket. Razón:", event.code, event.reason);
            // Intentar reconectar después de 3 segundos
            setTimeout(connectWebSocket, 3000);
        };

        // 3. Qué hacer si hay un error
        ws.onerror = (error) => {
            console.error("Error de WebSocket:", error);
            // onclose se llamará automáticamente después de esto.
        };

        // 4. ¡El manejador principal! Qué hacer cuando llega un mensaje PUSH
        ws.onmessage = (evento) => {
            
            // a. Convertir el string JSON de vuelta a un objeto
            let data;
            try {
                data = JSON.parse(evento.data);
            } catch (error) {
                console.error("Error al parsear JSON de WebSocket:", error);
                return;
            }

            console.log("PUSH Recibido:", data);

            // b. Revisar el campo "type" para decidir qué hacer
            // Esto reemplaza todos los "socket.on('evento_nombre', ...)"
            switch (data.type) {
                
                // Lo emite: enviar_movimiento() Y liberar_obstaculo() (por cada paso)
                case "nuevo_movimiento": {
                    const textoMovimiento = data.status_texto || data.descripcion;
                    if (textoMovimiento) {
                        statusMovimiento.textContent = textoMovimiento;
                        addRealTimeItem(listaMovimientos, textoMovimiento);
                    }
                    break;
                }
                
                // Lo emite: repetir_secuencia_paso()
                case "paso_secuencia": {
                    const textoMovimiento = data.descripcion || data.status_texto;
                    if (textoMovimiento) {
                        statusMovimiento.textContent = textoMovimiento;
                        addRealTimeItem(listaMovimientos, textoMovimiento);
                    }
                    break;
                }

                // Lo emite: agregar_obstaculo()
                case "nuevo_obstaculo": {
                    if (data.status_texto) {
                        statusObstaculo.textContent = data.status_texto;
                        addRealTimeItem(listaObstaculos, data.status_texto);
                    }
                    break;
                }
                
                // Lo emite: crear_secuencia()
                case "nueva_secuencia": {
                    if (data.nombre_secuencia) {
                        addRealTimeItem(listaSecuencias, data.nombre_secuencia);
                    }
                    break;
                }

                // Lo emite: liberar_obstaculo() (solo el fallback)
                case "inicio_maniobra": {
                    if (data.status_texto) {
                        statusObstaculo.textContent = data.status_texto;
                        addRealTimeItem(listaObstaculos, data.status_texto);
                    }
                    break;
                }

                default:
                    console.warn("Tipo de mensaje PUSH desconocido:", data.type);
            }
        };
    }
    // --- ¡¡FIN DE CAMBIOS!! ---


    // --- EJECUTAR AL INICIAR ---
    
    // 1. Cargar el estado inicial de la app (PULL)
    // (Esto no cambia)
    fetchUltimoMovimiento();
    fetchUltimoObstaculo();
    fetchHistorialSecuencias();
    fetchHistorialMovimientos();
    fetchHistorialObstaculos();
    
    // 2. Iniciar la conexión WebSocket para actualizaciones en tiempo real (PUSH)
    // (Llamamos a nuestra nueva función)
    connectWebSocket();
});