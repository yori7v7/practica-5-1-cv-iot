# Integración gestual con CONTROL 5.4

La integración está publicada. El visor compartido se incluye en 5.1 y CONTROL universal. El cliente 5.1 conserva simulación y ensayo lógico autorizado. El comprador usa el turno físico y los trece comandos desde **CONTROL → Gestos**, con MONITOREO en observación. [Uso vigente](https://github.com/yori7v7/control-iot-u4#usar-el-producto)

## Antecedente de la interfaz 4.3

Las propuestas y los ensayos que siguen corresponden a la integración inicial de la aplicación independiente.

IoT Vision Control se validó como aplicación independiente. La integración directa en la interfaz y los servicios de CONTROL sigue siendo una propuesta. El diseño previsto conserva un solo transporte y un solo servicio operativo de CONTROL. Backend y frontend auditados en `4561b8aee97587b4eb77c17bb09692e6f1ca861f` y `bacf2f505e073ca970e1cc9531d9fc6ff265dfb6`. [Auditoría](../auditoria-contratos-5.1.md)

## Interfaces

| Componente | Adaptación prevista |
| --- | --- |
| `Camera` y `HandTracker` | Montar en la vista de Control y desmontar al salir o elegir joystick. Entregan `hands`, aspecto y tiempo monotónico. Las imágenes permanecen en el navegador. |
| `analyzeHands(hands, options)` | Motor puro con lateralidad, geometría, código candidato y diagnóstico. El código físico permanece como clave de intención. La calibración se conserva en memoria durante la captura. |
| `CommandController` | Conserva filtrado, prioridad de STOP, neutral de auxiliares y reglas de rearme. En el montaje integrado, acordar un solo responsable del envío efectivo. Usar el controlador de visión como origen de intenciones aprobadas o unificar reglas con la cola existente de CONTROL. |
| Servicio de comandos de CONTROL | Usar `Command.forVehicle` para cargar el catálogo y `CommandService.request(nombre)` u `.stop()` como puerta común. `request()` indica admisión local. Para distinguir aceptación y error, observar estado y eventos del servicio. |
| REST existente | `ApiClient({ baseUrl, vehicleId, session, onUnauthorized })` conserva los endpoints `/plataforma`. Reutilizar `getCommands()`, `getDispatch()` y `sendCommand(id)`. |
| WSS existente | `WebSocketClient` usa `getProtocols` para un ticket por conexión. Entregar `onEvent` al servicio de comandos y al monitoreo. El portal mantiene la sesión y los avisos por `401`. |

## Selección de fuente

1. La lista de fuentes ofrece **Joystick** o **Visión**, con una sola fuente operativa asociada a cada unidad. Un control independiente de **DETENER** conserva prioridad.
2. Al cambiar, bloquear la admisión en ambas fuentes. Deshabilitar nuevos callbacks de la fuente anterior e invalidar su generación.
3. Solicitar DETENER por el servicio compartido. Esperar el fin del POST en curso y el resultado observable de la parada. Si queda incertidumbre, mantener el envío desarmado hasta intervención del operador.
4. Desmontar listeners, RAF y tracks al abandonar visión. Al abandonar joystick, llamar a su limpieza de entrada sin duplicar una parada ya pedida por el servicio.
5. Cargar la fuente nueva con el catálogo vigente. Exigir rearme manual y una nueva transición. Las reconexiones descartan las intenciones de una generación anterior.
6. Mantener por separado gesto, comando solicitado, aceptación HTTP, evento compatible o ambiguo, y actuación mecánica sin verificar.

En CONTROL, `onDirection` y `onRelease` del joystick llegan a `CommandService`. El montaje futuro puede compartir esa salida sin copiar las reglas del joystick. `onPreview` representa intención y debe conservarse fuera del emisor. Si se reemplaza el responsable de serializar, probar especialmente STOP contra una petición en curso y el cambio de fuente con pérdida WSS. [Montaje de CONTROL](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/app.js#L43-L110) · [Portal 4.3](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L231-L246)

## Observador WSS independiente

Durante el ensayo real con AWS, Postman Desktop se conectó desde otra computadora como observador independiente de la unidad `RC-IOT-001`. Recibió múltiples eventos de desplazamientos, LUCES, VELOCIDAD y DETENER. También se verificó la reconexión con un ticket nuevo de un solo uso. La evidencia individual de aceptación HTTP y evento WSS compatible abarca AVANZAR, AVANZAR_DERECHA y DETENER. [Resultados finales del ensayo](pruebas.md#matriz-consolidada-de-resultados-finales)

Realizar únicamente en el ensayo remoto autorizado. Usar la unidad 1 con una cuenta del comprador titular y hardware físicamente desconectado. CV emite los movimientos. El observador sólo lee eventos.

1. En Postman Desktop, iniciar una sesión de prueba propia mediante `POST /plataforma/sesion`. Usar un espacio de trabajo local y valores temporales, evitando guardar o compartir solicitudes con credenciales. Emplear el bearer para `POST /plataforma/vehiculos/1/ticket`, cuerpo vacío. Solicitarlo justo antes de conectar.
2. Crear una solicitud **WebSocket**. URL `wss://100-30-4-62.nip.io/plataforma/ws/vehiculos/1`. En **Headers**, ofrecer `Origin: https://yori7v7.github.io` y `Sec-WebSocket-Protocol: iot43, <ticket-exclusivo-del-observador>`. Mantener verificación TLS. El socket de CV obtiene su propio ticket.
3. Conectar dentro de los 20 segundos. Verificar protocolo negociado `iot43` y primer mensaje `estado_actual` con unidad 1. Mantener la solicitud como observador. Antes de cada reconexión, solicitar otro ticket de un solo uso para el observador y reemplazar el anterior en `Sec-WebSocket-Protocol`. [Encabezados WebSocket en Postman](https://learning.postman.com/latest-v-12/docs/use/send-requests/protocols/websocket/add-details-websocket)
4. Desde CV, ejecutar una transición permitida. Identificar el POST, verificar que `id_comando` provino del catálogo y comparar código, vehículo, ID y timestamp entre su respuesta y el evento independiente. Los dos observadores deben ver el mismo `id_evento` de la publicación. Repetir con DETENER y código 0.
5. En la evidencia, ocultar o recortar **Authorization**, valores de ticket, contraseña, detalles de sesión y datos ajenos. Mostrar sólo los campos necesarios del evento y de la respuesta. Revocar las sesiones al finalizar.

La suite automatizada también incluye un cliente externo reproducible `ws` que configura `origin` junto con el arreglo de subprotocolos, negocia `iot43` y verifica tickets distintos en dos conexiones simultáneas contra un doble local. Esta cobertura es independiente del ensayo real con Postman Desktop. [Opciones del cliente ws](https://github.com/websockets/ws/blob/8.23.1/doc/ws.md#new-websocketaddress-protocols-options)
