# Actividad 5.1 · Auditoría de contratos existentes

**Tecnológico Nacional de México, Campus Pachuca · Implementación de Soluciones IoT**  
**Fase 1 · 27 de noviembre de 2026, hora de Ciudad de México**

La aplicación independiente prevista en `https://yori7v7.github.io/practica-5-1-cv-iot/` comparte el origen que el backend 4.3 autoriza para REST y WSS. El código permite que un comprador registre órdenes autorizadas de la unidad 1 y reciba eventos con el ESP8266 desconectado. `DEMO_ORIGINAL` exige un enlace de dispositivo compatible. Las consultas públicas agotaron el tiempo de conexión, por lo que estas conclusiones describen las revisiones oficiales y queda pendiente el cotejo con los servicios desplegados.

## 1. Versiones oficiales verificadas

| Repositorio | HEAD remoto y punta de `main` | Comparación con el commit indicado |
| --- | --- | --- |
| Backend `yori7v7/vehiculo_iot_api_dev` | [`4561b8aee97587b4eb77c17bb09692e6f1ca861f`](https://github.com/yori7v7/vehiculo_iot_api_dev/commit/4561b8aee97587b4eb77c17bb09692e6f1ca861f) | Idéntico. Cero commits por delante o por detrás. |
| CONTROL `yori7v7/control-iot-u4` | [`bacf2f505e073ca970e1cc9531d9fc6ff265dfb6`](https://github.com/yori7v7/control-iot-u4/commit/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6) | Idéntico. Cero commits por delante o por detrás. |

Se comprobó la referencia simbólica `HEAD` mediante `git ls-remote --symref` y se cotejó `main` con ambas revisiones mediante GitHub. Las copias auxiliares se clonaron en el directorio temporal del sistema, fuera de la actividad 5.1. El backend registra los routers `/plataforma` y declara la versión `4.3.0` al habilitar el modo 4.3. [Punto de entrada de FastAPI](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/main.py#L76-L118)

## 2. Archivos inspeccionados

| Área | Archivos de referencia |
| --- | --- |
| Backend 4.3 | `app/main.py`, `app/config/settings.py`, `app/platform43/{auth,security,models,operations,capabilities,sockets,guests,demos}.py`. [Árbol de la plataforma](https://github.com/yori7v7/vehiculo_iot_api_dev/tree/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43) |
| Modelos, estado y eventos | `app/models/{common,commands,movement,vehicles,state,history,health,demos,demo_execution}.py`, `app/websocket/{events,publisher,manager,demo_events}.py`, `app/execution/manager.py`. [Modelos](https://github.com/yori7v7/vehiculo_iot_api_dev/tree/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/models) · [WebSocket](https://github.com/yori7v7/vehiculo_iot_api_dev/tree/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket) |
| RDS y despliegue | `app/routers/health.py`, `app/services/database_health.py`, `app/errors/handlers.py`, `app/database/connection.py`, `app/repositories/state.py`, `deploy/windows/Caddyfile`. [Salud](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/routers/health.py) · [Transacciones](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/database/connection.py#L72-L109) · [Caddyfile](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/deploy/windows/Caddyfile) |
| Catálogo, pruebas y cierre | `README.md`, `docs/4.3/{README,apis,actualizacion-permisos}.md`, `scripts/catalog43_hj2025.py`, `scripts/migrations/004_capacidad_habilitada.sql`, `tests/test_platform43_mysql.py`, `firmware/Excavadora_IoT_AWS/{README.md,Excavadora_IoT_AWS.ino}`. [Documentación](https://github.com/yori7v7/vehiculo_iot_api_dev/tree/4561b8aee97587b4eb77c17bb09692e6f1ca861f/docs/4.3) · [Pruebas](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/tests/test_platform43_mysql.py) · [Firmware de referencia](https://github.com/yori7v7/vehiculo_iot_api_dev/tree/4561b8aee97587b4eb77c17bb09692e6f1ca861f/firmware/Excavadora_IoT_AWS) |
| CONTROL | `index.html`, `assets/js/{app,config}.js`, `assets/js/platform43/{client,portal}.js`, `assets/js/services/{ApiClient,WebSocketClient}.js`, `assets/js/controllers/{CommandService,JoystickController}.js`, `assets/js/models/Command.js`, `assets/docs/4.3/README.md`. [Módulos JavaScript](https://github.com/yori7v7/control-iot-u4/tree/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js) · [Guía de CONTROL](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/docs/4.3/README.md) |

## 3. Contratos REST relevantes

La URL base pública configurada en CONTROL es `https://100-30-4-62.nip.io`. Las rutas de la tabla son relativas a esa base. Las rutas privadas usan `Authorization: Bearer <token>` y las solicitudes con JSON usan `Content-Type: application/json`. `{vehicle}` es el `id_vehiculo`, un entero positivo hasta `2147483647`. La tabla recoge los éxitos del inventario 4.3 y los errores de dominio o validación que se desprenden del código. [Configuración de CONTROL](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/config.js#L1-L14) · [Inventario HTTP 4.3](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/docs/4.3/apis.md#L38-L87)

| Método y ruta | Acceso y solicitud | Éxito y respuesta | Errores específicos |
| --- | --- | --- | --- |
| `GET /` | Público, sin cuerpo | `200` con `status: "ok"`, `service`, `environment` (`production` o `development`) | `500` documentado |
| `GET /health/database` | Público, sin cuerpo | `200` con `status: "ok"`, `database: "available"` | `503` si falla el diagnóstico, `500` documentado |
| `GET /openapi.json` | Público, sin cuerpo | `200`, documento OpenAPI de las rutas HTTP registradas | Disponibilidad pública pendiente |
| `GET /docs` | Público, sin cuerpo | `200`, HTML de Swagger UI configurado | Disponibilidad pública pendiente |
| `POST /plataforma/sesion` | Público, JSON `email`, `password` | `200` con `token`, `id`, `rol`, `nombre`, `vehiculo`, `vence` | `401`, `422`, `429` |
| `GET /plataforma/perfil` | Bearer, sin cuerpo | `200` con `id`, `rol`, `nombre`, `vehiculo`, `vence` | `401` |
| `DELETE /plataforma/sesion` | Bearer, sin cuerpo | `204`, sin cuerpo | `401` |
| `GET /plataforma/vehiculos` | Bearer, sin cuerpo | `200`, lista de `{id_vehiculo, nombre}`. Para el comprador, unidades vendidas de su titularidad. Para el invitado, su unidad reservada | `401`, `404` si el invitado pierde acceso a la unidad |
| `GET /plataforma/vehiculos/{vehicle}` | Bearer, sin cuerpo | `200`, `VehicleResponse` con `id_vehiculo`, `nombre`, `modelo`, `descripcion`, `microcontrolador`, `fecha_registro`, `activo`. Para el invitado, los cuatro campos de detalle devuelven `null` | `401`, `404`, `422` |
| `GET /plataforma/vehiculos/{vehicle}/comandos` | Bearer, sin cuerpo | `200`, lista de `CommandResponse` con `id_comando`, `id_vehiculo`, `nombre`, `codigo`, `descripcion`, `activo`. Unidad o modelo inactivo devuelve `[]` tras autorizar el acceso | `401`, `404`, `422` |
| `GET /plataforma/vehiculos/{vehicle}/despacho` | Bearer, sin cuerpo | `200` con `estado`, `demo_original`, `demo_original_pendiente`. Para `usuario` agrega `revision_comandos`, cadena con IDs efectivos separados por comas | `401`, `404`, `422` |
| `GET /plataforma/vehiculos/{vehicle}/estado` | Bearer, sin cuerpo | `200`, `StateResponse` o `null`. Para el invitado devuelve `null` | `401`, `404`, `422` |
| `GET /plataforma/vehiculos/{vehicle}/historial` | Bearer, sin cuerpo | `200`, hasta diez `HistoryResponse` del comprador desde su titularidad, con `id_historial`, `id_vehiculo`, `comando`, `codigo`, `fecha_hora`, `origen`. Excluye orígenes `DEMO` e `INVITADO`. Para el invitado devuelve `[]` | `401`, `404`, `422` |
| `POST /plataforma/vehiculos/{vehicle}/movimientos` | Bearer, JSON con el único campo `id_comando`, entero estricto entre `1` y `2147483647` | `200`, `MovementResponse`. Para DETENER se usa esta ruta con el `id_comando` efectivo cuyo `codigo` es `0` | `401`, `404`, `409`, `422` |
| `POST /plataforma/vehiculos/{vehicle}/ticket` | Bearer, sin cuerpo | `201`, `{ "ticket": "…" }` | `401`, `404`, `422` |
| `GET /plataforma/catalogo` | Público, sin cuerpo | `200`, `modelos` y `unidades` públicas de exhibición | Errores transversales de persistencia |
| `POST /plataforma/invitados/{vehicle}` | Público, sin cuerpo | `201`, credencial de invitado y reserva exclusiva | `404`, `409`, `422`, `429` |
| `GET /plataforma/vehiculos/{vehicle}/demos` | Bearer, sin cuerpo | `200`, lista `DemoResponse` de fábrica y privadas disponibles. Para el invitado devuelve `[]` | `401`, `404`, `422` |
| `GET /plataforma/vehiculos/{vehicle}/demos/{demo}/movimientos` | Bearer, sin cuerpo | `200`, lista ordenada de `DemoMovementResponse` | `401`, `404`, `409`, `422` |
| `POST /plataforma/vehiculos/{vehicle}/demos/{demo}/ejecutar` | Bearer, sin cuerpo | `202` con `id_vehiculo`, `id_demo`, `estado: "iniciada"` | `401`, `404`, `409`, `422` |
| `POST /plataforma/vehiculos/{vehicle}/demos/{demo}/cancelar` | Bearer, sin cuerpo | `200` con `id_vehiculo`, `id_demo`, `estado: "cancelada"` | `401`, `404`, `422` |

- En `/plataforma`, `401` indica una sesión inválida o credenciales de inicio incorrectas. `404` cubre unidad fuera del alcance del actor o comando fuera del catálogo efectivo. Para un movimiento, `409` cubre unidad o modelo inactivo, conflicto con una DEMO o condiciones incumplidas de `DEMO_ORIGINAL`. `422` devuelve `detail` como lista con `loc`, `msg` y `type`, y los errores controlados de dominio devuelven `detail` como texto. Los manejadores transversales convierten conflictos de persistencia en `409`, fallas de configuración, disponibilidad o transacción en `503` y fallas internas en `500`. En el contrato 4.3 de movimiento, la denegación por unidad o comando se expresa con `404`. [Rutas de operación](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/operations.py#L21-L156) · [Validación](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/main.py#L123-L131) · [Manejo de errores](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/errors/handlers.py#L16-L53)
- DETENER verifica el permiso del comando con `codigo: 0`. Si hay una DEMO programada activa en la unidad, el servidor solicita su cancelación y espera a que concluya antes de registrar DETENER. La DEMO autónoma del mando tiene su propio comportamiento. La sección 7 detalla esa distinción. [Movimiento y DETENER](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/operations.py#L124-L156)
- El `200` de un movimiento acredita una transacción confirmada que actualizó el estado, insertó el historial y registró auditoría. Después se intenta el despacho y se publica el evento WSS. La respuesta carece de resultado de despacho y `conectado` vale `false` por diseño en el movimiento 4.3, incluso con un enlace presente. `/despacho` informa `inhibido`, `sin_dispositivo` o `disponible_sin_ack`. Este último describe disponibilidad del enlace. Un intento de envío exitoso al socket del dispositivo se rotula internamente `enviado_sin_ack`. La persistencia se conserva si falla la notificación. [Publicador](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/publisher.py#L17-L30) · [Despacho y publicación](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L134-L182)
- `GET /` sólo comprueba el proceso HTTP. `GET /health/database` ejecuta `sp_obtener_vehiculos()` en una transacción de sólo lectura que termina con rollback y descarta las filas. [Rutas de salud](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/routers/health.py#L22-L88)

## 4. Ejemplos JSON con datos ficticios

Todos los IDs, nombres, tiempos y marcadores de esta sección son ilustrativos. Los marcadores de token y ticket son cadenas deliberadamente inválidas. Los ejemplos describen los esquemas del código.

**Inicio de sesión y respuesta `200`**

```json
{"email":"comprador@example.invalid","password":"<contraseña-introducida-en-la-sesión>"}
```

```json
{"token":"<token-opaco>","id":72,"rol":"usuario","nombre":"Comprador de ejemplo","vehiculo":null,"vence":"2026-11-27T18:30:00.000000Z"}
```

**Vehículos y catálogo efectivo de una unidad de ejemplo**

```json
[{"id_vehiculo":51,"nombre":"Unidad de ejemplo"}]
```

```json
[
  {"id_comando":734,"id_vehiculo":51,"nombre":"DETENER","codigo":0,"descripcion":null,"activo":true},
  {"id_comando":735,"id_vehiculo":51,"nombre":"AVANZAR","codigo":1,"descripcion":null,"activo":true}
]
```

**Solicitud de movimiento y respuesta `200`**

```json
{"id_comando":735}
```

```json
{
  "resultado":"ok",
  "id_vehiculo":51,
  "id_comando":735,
  "comando":"AVANZAR",
  "codigo":1,
  "fecha_actualizacion":"2026-11-27T18:05:30.123456",
  "conectado":false,
  "origen":"API"
}
```

**Solicitud DETENER, ticket `201` y despacho `200`**

```json
{"id_comando":734}
```

```json
{"ticket":"<ticket-de-un-uso>"}
```

```json
{"estado":"sin_dispositivo","demo_original":false,"demo_original_pendiente":false,"revision_comandos":"734,735"}
```

El POST del ticket lleva cuerpo ausente. La respuesta de DETENER sigue `MovementResponse`, con el ID del comando de parada, `comando: "DETENER"` y `codigo: 0` en este ejemplo. [Modelo de movimiento](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/models/movement.py#L12-L30) · [Emisión de ticket](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L24-L44)

## 5. Autenticación y vigencia

El inicio de sesión recibe `email` de hasta 254 caracteres con formato de correo y `password` de 1 a 128 caracteres. El servidor normaliza el correo, verifica la contraseña con Argon2 y exige cuenta activa. Un inicio correcto produce una sesión de **1,800 segundos** con `vence` en UTC. El token opaco se genera con `token_urlsafe(32)`, tiene 43 caracteres y su huella SHA-256 se guarda en RDS. El límite de inicio de sesión es 8 intentos por cuenta y 30 por IP por ventana de 10 minutos. Si se excede, responde `429` con `Retry-After: 600`. [Inicio de sesión](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/auth.py#L14-L36) · [Modelo de entrada](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/models.py#L5-L20) · [Identidad y límites](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/security.py#L70-L159)

El comprador usa el rol `usuario` y descubre sus unidades mediante `GET /plataforma/vehiculos`. En su perfil, `vehiculo` normalmente es `null` porque la autorización se resuelve por titularidad en cada petición. El invitado recibe `rol: "invitado"`, `id: null` y el ID de su unidad reservada. Esa sesión dura **120 segundos** y sólo alcanza esa exhibición. El rol `administrador` gestiona la plataforma. La autorización del control de una unidad vendida exige rol `usuario` y coincidencia con su propietario. [Autorización por unidad](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/security.py#L82-L144) · [Reserva de invitado](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/guests.py#L29-L46)

El vencimiento es fijo y el router carece de renovación de token. `DELETE /plataforma/sesion` revoca la sesión actual. El cambio de contraseña revoca las sesiones de la cuenta y la validación exige que la cuenta siga activa. Una sesión ausente, caducada o revocada en una ruta privada devuelve `401` con `WWW-Authenticate: Bearer`. Las respuestas de `/plataforma/` usan `Cache-Control: no-store`. [Perfil y revocación](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/auth.py#L39-L82) · [Política de caché](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/main.py#L92-L104)

## 6. WSS del navegador y eventos

**Conexión.** La URL se construye con el host de la API, esquema `wss:` y ruta `/plataforma/ws/vehiculos/{vehicle}`. Para la unidad 1 es `wss://100-30-4-62.nip.io/plataforma/ws/vehiculos/1`. Primero se solicita `POST /plataforma/vehiculos/1/ticket` con el bearer y sin cuerpo. El ticket se vincula a la sesión y unidad, vence en **20 segundos** y se consume con `SELECT … FOR UPDATE` y borrado dentro de la misma transacción. Cada conexión o reconexión necesita uno nuevo. La URL va sin parámetros. En JavaScript se usa `new WebSocket(url, ['iot43', ticket])`. El servidor exige ambos valores en ese orden, un `Origin` autorizado y un ticket ASCII de 43 caracteres. El protocolo negociado es `iot43`. [Router WSS](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L24-L112) · [Conexión de CONTROL](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L231-L246)

**CV y Postman a la vez.** Para una prueba posterior, obtener dos tickets distintos para la misma unidad autorizada. Pueden emitirse desde un bearer vigente de un mismo comprador o desde dos sesiones de ese mismo titular. CV usa su ticket con la llamada anterior. En Postman, abrir una solicitud **WebSocket** con la misma URL y configurar `Origin: https://yori7v7.github.io` y `Sec-WebSocket-Protocol: iot43, <ticket-propio-de-Postman>` antes de conectar, manteniendo la verificación TLS. Los dos sockets son observadores independientes. Cada uno recibe su propia instantánea y ambos pueden recibir la misma publicación con el mismo `id_evento`. El canal WSS es de recepción de eventos. Enviar un mensaje de aplicación provoca cierre por política. En la prueba correlacionada, dejar un solo emisor de movimientos HTTP. [Grupos por vehículo](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/manager.py#L70-L96) · [Distribución a suscriptores](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/manager.py#L152-L171) · [Encabezados WebSocket en Postman](https://learning.postman.com/latest-v-12/docs/use/send-requests/protocols/websocket/add-details-websocket)

**Canal del dispositivo.** `/plataforma/ws/dispositivos/{vehicle}` es un canal independiente, habilitado en entorno `production`, con credencial bearer propia de la unidad, sin `Origin` y con un solo dispositivo conectado por unidad. La opción de despacho se habilita por separado. Los eventos de despacho incluyen campos seleccionados de la orden. La conexión del navegador y la del dispositivo representan estados distintos. [Validación y despacho del dispositivo](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L115-L229)

| Evento del navegador | Contrato observado en código |
| --- | --- |
| `estado_actual` | Primer evento de cada conexión. Campos `tipo_evento`, `id_vehiculo`, `comando`, `codigo`, `timestamp`, `estado`. `estado` es `StateResponse` con `id_vehiculo`, `vehiculo`, `id_comando`, `comando`, `codigo`, `conectado`, `fecha_actualizacion`. Sin estado persistido, `estado`, `comando`, `codigo` y `timestamp` son `null`. Para el invitado son siempre `null`. |
| `movimiento` | Incluye `id_evento`, `tipo_evento`, `id_vehiculo`, `id_comando`, `comando`, `codigo`, `timestamp`, `conectado`, `origen`. `origen` vale `API` en el evento y la respuesta aunque el historial interno de invitado se guarde con `INVITADO`. |
| DETENER | Evento `movimiento` con `codigo: 0` y el `id_comando` de DETENER. Si se cancela una DEMO programada activa, su evento `demo_cancelada` pertenece al ciclo de esa secuencia y puede preceder al movimiento DETENER. |
| Ciclo de DEMO programada | `demo_inicio`, `demo_movimiento`, `demo_fin`, `demo_cancelada`, `demo_error`. Todos tienen `id_evento`, `tipo_evento`, `id_vehiculo`, `id_demo`, `nombre_demo`, `timestamp`. `demo_movimiento` añade datos del paso, como `id_demo_movimiento`, `id_comando`, `comando`, `codigo`, `orden`, `duracion_ms`, `pausa_ms` y `conectado`. `mensaje` puede informar un error. |

Ejemplos ficticios de la primera instantánea sin estado y del evento correspondiente al ejemplo HTTP de AVANZAR.

```json
{"tipo_evento":"estado_actual","id_vehiculo":51,"comando":null,"codigo":null,"timestamp":null,"estado":null}
```

```json
{"id_evento":"0123456789abcdef0123456789abcdef","tipo_evento":"movimiento","id_vehiculo":51,"id_comando":735,"comando":"AVANZAR","codigo":1,"timestamp":"2026-11-27T18:05:30.123456","conectado":false,"origen":"API"}
```

**Correlación.** `id_evento` es un UUID hexadecimal de la publicación WSS y permite deduplicar y comparar lo que reciben CV y Postman. El POST y su respuesta carecen de ese campo, de un ID de petición y de una clave de idempotencia. CONTROL compara `id_vehiculo`, `id_comando`, `comando`, `codigo`, `conectado`, `origen` y la igualdad de `timestamp` con `fecha_actualizacion`. Guarda candidatos mientras espera el HTTP y hasta cinco segundos después de su aceptación. Varios candidatos compatibles o un desbordamiento se marcan como ambiguos. Un `timestamp` nulo impide esa correlación. El evento puede llegar antes que la respuesta porque el backend publica antes de devolverla. Tras reconectar se recibe la instantánea vigente, con difusión en memoria y sin reproducción de los eventos omitidos. [Esquemas de eventos](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/events.py#L15-L62) · [Eventos DEMO](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/demo_events.py#L13-L31) · [Correlación en CONTROL](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/controllers/CommandService.js#L153-L193)

**Caducidad y revocación.** El backend comprueba sesión, acceso y versión de titularidad al consumir el ticket e iniciar la suscripción, antes de enviar eventos y tras intervalos de dos segundos de espera sin mensajes. La ruta solicita cierre `1008` ante una sesión inválida o una autorización retirada. Antes de aceptar el socket esto se manifiesta como rechazo de la negociación. Si la revalidación falla durante una publicación, el gestor puede cerrar con `1011`. CONTROL también invalida el estado local al llegar `vence` o al recibir `401` en REST. Un ticket nuevo requiere una sesión todavía vigente. [Revalidación de suscripciones](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L35-L112) · [Cierre durante difusión](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/websocket/manager.py#L108-L120) · [Caducidad en el portal](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L39-L87)

## 7. Catálogo de comandos y DEMOS

Cada `id_comando` es la clave de una fila de `comandos` de una unidad. `codigo` es el valor interpretado por el firmware de referencia. El valor que envía REST es `id_comando`. Los 13 códigos siguientes aparecen en la lista permitida de 4.3 y en el firmware de referencia. [Lista de códigos 4.3](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/models.py#L5-L11) · [Mapeo del firmware](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/firmware/Excavadora_IoT_AWS/README.md#L28-L47) · [Selección del código en firmware](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/firmware/Excavadora_IoT_AWS/Excavadora_IoT_AWS.ino#L351-L375)

| Comando | Código físico | Función |
| --- | ---: | --- |
| DETENER | 0 | Libera las salidas del ESP8266 |
| AVANZAR | 1 | Dirección Q0 |
| RETROCEDER | 2 | Dirección Q1 |
| IZQUIERDA | 4 | Dirección Q2 |
| DERECHA | 8 | Dirección Q3 |
| AVANZAR_IZQUIERDA | 5 | Q0 + Q2 |
| AVANZAR_DERECHA | 9 | Q0 + Q3 |
| RETROCEDER_IZQUIERDA | 6 | Q1 + Q2 |
| RETROCEDER_DERECHA | 10 | Q1 + Q3 |
| LUCES | 16 | Función Q4 |
| VELOCIDAD | 32 | Función Q5 |
| DEMO_ORIGINAL | 64 | Secuencia autónoma del mando, Q6 |
| CLAXON | 128 | Función Q7. La documentación registra su uso para solicitar la interrupción de la DEMO original |

La API calcula el catálogo efectivo con `GET /plataforma/vehiculos/{vehicle}/comandos`. Cruza comandos activos de la unidad con las capacidades del modelo por `codigo` y `nombre`. Para el comprador, cada capacidad debe estar habilitada, con excepción de DETENER que se conserva si está registrado y activo. Una diagonal requiere también sus dos cardinales. Para el invitado, aplica el permiso de exhibición por capacidad, incluye DETENER si está activo y excluye expresamente `64` y `128`. La respuesta omite los indicadores internos `habilitada` e `invitado`; el comprador puede usar `revision_comandos` de `/despacho` para detectar cambios y volver a leer el catálogo. [Reglas del catálogo](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/capabilities.py#L4-L30) · [Catálogo y revisión](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/operations.py#L67-L93)

Las DEMOS programadas son secuencias identificadas por `id_demo`, con pasos y tiempos gestionados en el servidor. Se ejecutan y cancelan por sus rutas propias. El servidor revalida el catálogo al iniciar y al ejecutar los pasos. El código `64` queda fuera de los pasos programados. La DEMO original es un comando individual que exige los 13 comandos activos y habilitados, despacho habilitado, dispositivo compatible conectado y ausencia de una DEMO programada activa. En ausencia de enlace, el catálogo omite `64` y una solicitud directa del `id_comando` autorizado para esa función devuelve `409`. DETENER libera las salidas, mientras que la secuencia autónoma puede continuar. El envío de CLAXON tampoco acredita reposo mecánico. [Reglas de DEMOS](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/docs/4.3/README.md#L29-L39) · [Validación de pasos](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/models.py#L70-L91)

## 8. Vehículo recomendado para pruebas sin hardware

| Unidad documentada | Alcance para una prueba posterior |
| --- | --- |
| **ID 1 · `RC-IOT-001`**, comprador titular con rol `usuario` | Recomendada para validar registro HTTP, historial y eventos WSS de direcciones, DETENER y mecanismos efectivos, con el ESP8266 desconectado. El POST guarda los comandos autorizados y difunde al navegador aunque `/despacho` indique `sin_dispositivo` o `inhibido`. `DEMO_ORIGINAL` queda fuera del flujo remoto sin hardware. |
| **ID 4 · `EXH-LOGICA-43`**, rol `invitado` | Adecuada para comprobar reserva, caducidad y recepción WSS de comandos permitidos. La documentación de cierre indica DETENER y AVANZAR. Carece de dispositivo físico. La reserva dura 120 segundos, el historial consultable queda vacío y el estado inicial es nulo. El filtro del invitado excluye `DEMO_ORIGINAL` y `CLAXON`, y el catálogo documentado resulta insuficiente para todas las direcciones y mecanismos de CV. |

La prueba de integración versionada comprueba, en una unidad vendida de laboratorio, que el servidor devuelve `conectado: false`, publica `movimiento` y deja un registro consultable con el despacho inhibido. La ruta de DETENER usa la misma persistencia y publicación. Para el futuro ensayo con la unidad 1, verificar previamente que el ESP8266 permanezca desconectado, confirmar `/despacho` y revisar el catálogo efectivo del titular antes de habilitar envíos. Si falta una capacidad necesaria, conservarla como pendiente de validación. [Unidades y roles documentados](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/README.md#L5-L17) · [Prueba de integración versionada](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/tests/test_platform43_mysql.py#L176-L237)

## 9. CORS y publicación en GitHub Pages

`https://yori7v7.github.io/control-iot-u4/` y `https://yori7v7.github.io/practica-5-1-cv-iot/` tienen el mismo esquema, host y puerto efectivo. Por lo tanto, **la URL prevista de CV reutiliza el origen `https://yori7v7.github.io` para REST y WSS sin cambios al backend**, siempre que el servicio desplegado corresponda a la configuración 4.3 auditada. La ruta de cada proyecto sólo interviene al cargar los archivos del sitio. Conviene usar rutas relativas para módulos y recursos estáticos de CV. [Regla de origen de URL](https://url.spec.whatwg.org/#origin) · [Política del backend](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/main.py#L76-L110)

| Entorno 4.3 o transporte | Regla efectiva en el código |
| --- | --- |
| Producción | Origen permitido `https://yori7v7.github.io`. |
| Desarrollo local | Con `APP_ENV=development` y `PLATFORM43_ENABLED=true`, se agregan `http://127.0.0.1:4173` y `http://localhost:4173`. El laboratorio 4.3 documentado sirve la API en `127.0.0.1:8043`. Los dos orígenes locales quedan fuera del backend público en modo producción. |
| REST | `CORSMiddleware` compara el origen exacto. La configuración 4.3 admite `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`, declara `Content-Type` y `Authorization` y fija `allow_credentials=False`. El bearer se envía como encabezado explícito de Fetch con `credentials: 'omit'`. Los preflight del navegador evalúan esa política. |
| WSS de navegador | El router comprueba `Origin` contra la misma lista antes de aceptar y luego valida los subprotocolos, el ticket y la sesión. |

La lista de orígenes está escrita en `app/main.py`. La configuración disponible activa el modo 4.3 y, en desarrollo, los dos orígenes locales exactos. El código carece de un parámetro de entorno para agregar dominios o puertos arbitrarios a esa lista en producción. Cambiar el puerto local o publicar en otro dominio produciría un origen distinto. [Configuración de FastAPI](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/config/settings.py#L20-L33) · [Orígenes HTTP y WSS](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/main.py#L76-L110) · [Comprobación de origen en WSS](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/app/platform43/sockets.py#L86-L98)

CV conserva su propia sesión en memoria. Para la futura integración, introducir correo y contraseña en un formulario en tiempo de ejecución, enviar por HTTPS y limpiar el campo de contraseña tras el intento. Mantener el bearer sólo en memoria hasta `vence`, `401` o cierre, y el ticket únicamente durante la apertura WSS. Excluir los secretos del repositorio, de los archivos publicados, de URLs, registros, `localStorage`, `sessionStorage` y cachés. Un secreto que se incorpora al JavaScript publicado queda visible al cliente. Compartir el origen con CONTROL facilita CORS, pero el portal mantiene su identidad en una variable privada y la API exige un bearer propio disponible en la aplicación que hace la petición. [Cliente HTTP 4.3](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/client.js#L3-L27) · [Gestión de identidad del portal](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L25-L109)

## 10. Interfaces reutilizables de CONTROL

| Módulo | Interfaz a conservar para integrar CV |
| --- | --- |
| `platform43/client.js` y `portal.js` | `request(path, { method, token, body, signal })` para identidad, vehículos y tickets. Conservar invalidación ante `401` o vencimiento, sesión en memoria y alcance de cancelación al desmontar la unidad. [Cliente](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/client.js) · [Portal](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L231-L246) |
| `services/ApiClient.js` | Construir con `{ baseUrl, vehicleId, session, onUnauthorized }`. La sesión selecciona `/plataforma`. Conservar `getVehicle()`, `getCommands()`, `getDispatch()`, `getVehicleState()`, `getMovementHistory()` y `sendCommand(id)` en un adaptador 4.3. Conservar señales de cancelación, tiempos de espera y validación de respuestas. [ApiClient](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/services/ApiClient.js#L57-L181) |
| `models/Command.js` y `controllers/CommandService.js` | `Command.forVehicle(rows, vehicleId)` valida y normaliza catálogo. `setCatalog`, `getCommand`, `request(nombre)`, `stop()` y `handleEvent(event)` ofrecen la entrada al control, la cola y la correlación. `request()` devuelve un booleano de admisión local. El estado del servicio refleja el resultado HTTP y la posible correlación WSS. [Modelo Command](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/models/Command.js) · [CommandService](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/controllers/CommandService.js#L22-L123) |
| `services/WebSocketClient.js` | Conservar `start()`, `stop()` y las opciones `getProtocols`, `onState`, `onEvent`, `onInvalid`. El cliente valida unidad y esquema, deduplica por `id_evento` y obtiene nuevos protocolos al reconectar con espera creciente. [WebSocketClient](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/services/WebSocketClient.js#L66-L192) |
| `controllers/JoystickController.js` y `app.js` | Conservar el límite entre entrada y órdenes. `canCommand(nombre)` consulta disponibilidad, `onDirection(nombre)` llega a `commands.request(nombre)`, `onRelease()` a `commands.stop()` y `onPreview(nombre)` muestra intención. CV puede implementar esas salidas desde la clasificación de gestos. El joystick depende de puntero, teclado y DOM. [JoystickController](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/controllers/JoystickController.js#L21-L71) · [Enlace en app.js](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/app.js#L43-L75) |

La instancia publicada de CONTROL inyecta el bearer y la URL de navegador `/plataforma/ws/vehiculos/{vehicle}` desde el portal. Al adaptar estos módulos, usar esas opciones explícitas. La URL `CONFIG.wsUrl` y la rama de `ApiClient` sin sesión corresponden al transporte antiguo. CONTROL consulta `/despacho` cada tres segundos y vuelve a leer el catálogo cuando cambia `revision_comandos`. [Arranque del portal](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/platform43/portal.js#L231-L246) · [Revisión del catálogo](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/app.js#L141-L173) · [Intervalo de consulta](https://github.com/yori7v7/control-iot-u4/blob/bacf2f505e073ca970e1cc9531d9fc6ff265dfb6/assets/js/app.js#L288-L303)

## 11. Disponibilidad pública observada

El 27 de noviembre de 2026, alrededor de las 23:09 (UTC−06:00), se repitieron las consultas GET con `Origin: https://yori7v7.github.io`. En todos los casos `curl` devolvió error 28 por tiempo de conexión agotado a los 8 y 10 segundos, con `http_code=000`. Ese valor lo genera el cliente cuando carece de respuesta HTTP. El acceso web tampoco obtuvo un documento de esas URLs. El resultado se limita a los puntos de consulta y al momento observado. No permite determinar el estado de EC2, Caddy o RDS por separado. El cierre anterior documenta que el mismo origen de GitHub Pages pasó la comprobación CORS durante esa instalación. [Validación histórica del despliegue](https://github.com/yori7v7/vehiculo_iot_api_dev/blob/4561b8aee97587b4eb77c17bb09692e6f1ca861f/docs/4.3/actualizacion-permisos.md#L11-L16)

| Consulta | Resultado observado |
| --- | --- |
| `GET https://100-30-4-62.nip.io/` | Tiempo de conexión agotado. Salud de FastAPI pendiente en vivo. |
| `GET https://100-30-4-62.nip.io/health/database` | Tiempo de conexión agotado. Diagnóstico de RDS pendiente en vivo. |
| `GET https://100-30-4-62.nip.io/openapi.json` | Tiempo de conexión agotado. Versión y rutas efectivamente servidas pendientes en vivo. |

Durante el primer sondeo también se intentó `GET /health`. La conexión agotó su tiempo de espera. La revisión de `app/routers/health.py` confirmó que la comprobación del proceso se expone en `/`, y la repetición se limitó a los tres endpoints de la tabla. Swagger y el portal publicado se tomaron como referencias de despliegue. No se verificó su disponibilidad en vivo en este sondeo.

## 12. Bloqueos y datos pendientes

- Cotejar la versión y las rutas de OpenAPI, los diagnósticos HTTPS y los encabezados CORS servidos en vivo cuando el host vuelva a responder.
- En una fase autorizada, comprobar con el titular el catálogo efectivo, `revision_comandos` y el estado de despacho de la unidad 1. La titularidad y los permisos productivos vigentes quedan pendientes de comprobación. Para la unidad 4, los dos comandos indicados corresponden al cierre documentado.
- En una fase autorizada, observar la negociación desde GitHub Pages y Postman con tickets independientes y comparar un evento con su respuesta HTTP. Esta fase permite documentar el contrato por código. `DEMO_ORIGINAL` queda fuera de la validación remota sin hardware por requisito del servidor.

## 13. Recomendación para comenzar la implementación modular

1. **Captura y visualización.** Una aplicación estática independiente con HTML5, CSS3, Bootstrap 5 y módulos ES6+. Capturar en el navegador, usar MediaPipe Tasks Vision Hand Landmarker para dos manos y 21 landmarks por mano, y dibujar el resultado en Canvas.
2. **Interpretación de gestos.** Separar calibración, lateralidad, zona muerta e histéresis del transporte. La mano izquierda produce intenciones de desplazamiento y la derecha de mecanismos. Exigir 250 ms de estabilidad inicial. Al acumular 200 ms de pérdida o ambigüedad, retirar la intención activa y, si el envío está habilitado, priorizar DETENER. Ambos puños tienen prioridad inmediata al reconocer el gesto, sin esperar los 250 ms.
3. **Máquina de estados.** Usar `DESARMADO`, `LOCAL`, `ARMADO`, `ENVIANDO` y `ERROR`. El funcionamiento predeterminado es local. Requerir habilitación explícita para enviar, sesión vigente, unidad seleccionada y catálogo con DETENER efectivo. La detección del gesto de parada puede ser inmediata, pero el POST puede esperar tras una solicitud ya en curso. Mostrar por separado intención, aceptación HTTP y recepción WSS. Los eventos registran comandos y el estado de despacho describe el enlace.
4. **Adaptadores 4.3.** Conectar la salida de gestos a las interfaces de la sección 10. Resolver IDs desde el catálogo, conservar un único emisor, priorizar DETENER sobre nuevas órdenes pendientes y evitar reintentos automáticos de un POST cuyo resultado sea incierto. Mantener deshabilitada `DEMO_ORIGINAL` en la prueba sin hardware. Usar GitHub Pages en la ruta independiente prevista cuando se autorice la publicación.

## 14. Confirmación del alcance

La única escritura de la actividad fue este informe Markdown local, además de las copias auxiliares en el directorio temporal. No se modificaron las copias históricas, CONTROL, el backend, RDS, la configuración ni los datos productivos. No se iniciaron sesiones, crearon tickets ni ejecutaron DEMOS. No se conectó hardware, envió ningún comando, produjo movimiento físico ni habilitó despacho. No se reiniciaron servicios, crearon recursos ni publicaron cambios. La actividad 5.1 permanece en fase de auditoría.

RESULTADO: AUDITORÍA DE CONTRATOS 5.1 COMPLETADA
