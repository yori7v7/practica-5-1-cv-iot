# IoT Vision Control

**Laboratorio de visión por computadora — Actividad 5.1**

**Aplicación pública** · [yori7v7.github.io/practica-5-1-cv-iot/](https://yori7v7.github.io/practica-5-1-cv-iot/)

Tecnológico Nacional de México, Campus Pachuca · Implementación de Soluciones IoT

Reconoce dos manos y convierte gestos en intenciones de control. La cámara, la inferencia, el cálculo geométrico y el dibujo de los landmarks se ejecutan en el navegador. La práctica empieza en modo local. El transporte remoto se reserva para un ensayo autorizado desde GitHub Pages, con el hardware desconectado.

## Integración final con CONTROL 5.4

La revisión funcional [`faa762e`](https://github.com/yori7v7/practica-5-1-cv-iot/commit/faa762e) incorpora el visor Three.js compartido de RC-IOT-001. En la aplicación independiente puedes activar la cámara, calibrar la lateralidad y simular las ocho direcciones y los auxiliares. El ensayo remoto de 5.1 registra órdenes autorizadas con despacho seguro; DEMO_ORIGINAL se ejecuta aquí en simulación.

Para operar físicamente, abre **CONTROL → Gestos**, selecciona la unidad 1 como comprador, calibra y arma el control físico con el operador presente. La mano derecha dirige, la izquierda acciona auxiliares y ambos puños solicitan DETENER. MONITOREO puede observar la misma unidad desde otra ventana. El usuario confirmó simulación y operación física en CONTROL `d3af3a1` con backend `aac24df`. [CONTROL universal](https://yori7v7.github.io/control-iot-u4/) · [Guía final de uso](https://github.com/yori7v7/control-iot-u4#usar-el-producto)

En CONTROL, DEMO_ORIGINAL es uno de los trece comandos físicos. Usa un pulso Q6 de 300 ms. El visor compartido representa tres ciclos estimados en 15 s. La pose es estimada y la parada mecánica de DEMO_ORIGINAL ante pérdida del enlace sigue sin confirmarse.

## Evidencia histórica de la práctica 5.1

La revisión independiente anterior `b55417a` documentó el ensayo original. La publicación HTTPS en GitHub Pages fue autorizada por el docente según confirmó el operador. Las cifras de este apartado corresponden a aquella revisión. [Despliegue histórico](https://github.com/yori7v7/practica-5-1-cv-iot/actions/runs/46197496630)

- **Pruebas automatizadas.** 115 de Node y 25 de Playwright. **140 aprobadas**, 0 fallos y 0 omisiones en la versión estable. El cierre documental registra esos resultados previos.
- **Validación humana en laptop y computadora de escritorio.** El operador comprobó en la aplicación pública la cámara, la calibración, el joystick y el seguimiento de 21 landmarks por mano, 42 en total. Los 13 gestos reconocidos comprenden ocho direcciones con el índice derecho, LUCES, VELOCIDAD, CLAXON y DEMO_ORIGINAL con la mano izquierda, y DETENER con ambos puños.
- **Teléfono físico.** En modo local se verificaron ambas manos, DETENER y la vista previa direccional. El control remoto desde el teléfono quedó fuera del ensayo.
- **Integración real con AWS.** Durante el ensayo estuvieron disponibles FastAPI y Amazon RDS para MySQL. Se comprobó el acceso de comprador a la unidad `RC-IOT-001`, la conexión WSS, el armado remoto y el envío de solicitudes HTTP POST. Quedaron documentados HTTP aceptado y evento WSS compatible para AVANZAR, AVANZAR_DERECHA y DETENER, incluido un DETENER tras pérdida de seguimiento.
- **Observación independiente.** Postman Desktop recibió eventos WSS de desplazamientos, LUCES, VELOCIDAD y DETENER desde otra computadora. La reconexión se realizó con un ticket nuevo de un solo uso. Se observó la interfaz de pausa por ambigüedad. El ciclo completo de recuperación remota mediante ambos puños quedó sin documentar.
- **Alcance del ensayo.** El hardware permaneció físicamente desconectado. DEMO_ORIGINAL se reconoció localmente y quedó bloqueado para envío remoto. Las respuestas HTTP y los eventos WSS documentan el flujo lógico de los comandos, con la actuación mecánica fuera del alcance. [Matriz final de pruebas](docs/pruebas.md#matriz-consolidada-de-resultados-finales) · [Guía de integración y observador WSS](docs/integracion-control.md)

### Limitaciones observadas

Las transiciones bruscas pueden interrumpir temporalmente el seguimiento. Algunas posturas laterales e inferiores requieren mayor precisión de muñeca. La computadora de escritorio mostró mejor rendimiento que la laptop. La carga de procesamiento puede afectar la continuidad de la inferencia, sin evidencia para atribuir las dificultades a una sola causa de hardware.

La validación no cuantificó la tasa de falsos positivos ni midió exhaustivamente la latencia. La correlación individual HTTP y WSS se documentó para los tres comandos indicados. La actuación mecánica y el control remoto desde el teléfono quedaron fuera del ensayo.

### Entrega académica

El informe reúne la portada institucional, el desarrollo, la arquitectura, la tabla de gestos, las evidencias reales, las pruebas móviles, los resultados, las limitaciones, las conclusiones y las referencias. El operador preparó también las conclusiones para su publicación en Classroom. [Documento académico en PDF](https://drive.google.com/file/d/1Akl9dIQbCfOU58UkNSDzdThYaFl-vPP9/view?usp=sharing)

## Inicio local en Windows PowerShell 5.1

Requiere Node.js 22 o posterior para el servidor estático y las pruebas. Ejecuta desde una ventana de PowerShell.

```powershell
Set-Location -LiteralPath 'C:\Users\alf13\Documents\practica-5-1-cv-iot'
npm.cmd start
```

Abre **http://localhost:4173/practica-5-1-cv-iot/**. La carpeta ya incluye Bootstrap, el módulo JavaScript de MediaPipe, WASM y el modelo. Puedes iniciar el servidor con Node sin instalar dependencias npm. El navegador debe permitir cámara en localhost.

1. Pulsa **Iniciar cámara**. Activa **Vista espejo** si prefieres una vista de selfie.
2. Pulsa **Calibrar**. Muestra por separado el puño derecho y el izquierdo, con el pulgar relajado. Con la izquierda fuera del cuadro, apunta con el índice derecho hacia arriba y luego hacia el lado de tu mano derecha. Si la vista está sin espejo, tu derecha física aparece a la izquierda del video. La calibración avisa al apuntar al lado opuesto.
3. Coloca ambas manos en el cuadro. Comprueba 21 landmarks por mano y la correspondencia entre anatomía, ángulo y comando.
4. Prueba las direcciones con la izquierda cerrada y las funciones con la derecha cerrada. Pulsa **DETENER**, **Esc** o cierra ambos puños.
5. Si una postura no se reconoce, abre **Diagnóstico de gestos** y pulsa **Capturar gesto** en modo local. Tienes tres segundos para colocar ambas manos y luego dos segundos de muestreo. Pulsa **Copiar captura** al terminar. **Copiar diagnóstico** sigue disponible para copiar el estado del último cuadro. Pulsa **Cerrar cámara** para liberar los tracks y el detector.

En localhost, la sesión remota y el envío están deshabilitados. Los indicadores de API y RDS aparecen **Sin verificar**. La prueba real de cámara sigue el procedimiento A de la [matriz de pruebas](docs/pruebas.md).

Para instalar las dependencias de desarrollo y ejecutar las pruebas:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run test:browser -- --retries=0
```

Playwright usa Chrome instalado en la ruta habitual de Windows. Si usas otra ruta, configura `$env:CV_CHROME`. Si Chrome no está instalado, ejecuta `npx.cmd playwright install chromium` y la configuración usará Chromium de Playwright. Si el puerto 4173 está ocupado por tu servidor, ejecuta `$env:CV_TEST_PORT = '4174'` antes de Playwright. La suite levanta y cierra su propio servidor estático.

## Arquitectura y archivos

```text
Video → HandTracker → analyzeHands → CommandController → adaptador → ApiClient
                   ↘ Canvas                    ↘ estado local        ↓
                                                  interfaz ← Correlation ← WsClient
```

```text
practica-5-1-cv-iot/
├── index.html
├── css/styles.css
├── js/
│   ├── app.js, config.js, ui.js, diagnostics.js
│   ├── camera.js, hand-tracker.js, calibration.js, gesture-engine.js, directional-pose.js
│   └── command-controller.js, api-client.js, lab-session.js, ws-client.js, correlation.js
├── assets/
│   ├── favicon.svg
│   └── vendor/  (Bootstrap, MediaPipe, WASM y modelo)
├── scripts/serve.mjs
├── tests/  (geometría, captura, control, transporte, observador y Chrome)
├── docs/integracion-control.md, docs/pruebas.md
├── auditoria-contratos-5.1.md, README.md
├── package.json, package-lock.json, playwright.config.js
└── .gitignore, .nojekyll
```

| Componente | Responsabilidad |
| --- | --- |
| `index.html`, `css/styles.css`, `assets/favicon.svg` | Interfaz responsiva, indicador de seguridad, control por teclado y guía SVG original. |
| `js/app.js`, `js/config.js` | Conexión de eventos entre visión, interfaz y acceso remoto. Constantes, códigos y URL. |
| `js/camera.js` | Clase `Camera`. Permiso, metadatos, reproducción, liberación de tracks e invalidación de capturas tardías. |
| `js/hand-tracker.js` | Clase `HandTracker`. Carga MediaPipe, ejecuta `detectForVideo` en `requestAnimationFrame`, limita a 30 FPS y omite fotogramas con tiempo de video repetido. Al cerrar, cancela el ciclo y libera el detector. |
| `js/gesture-engine.js` | Función pura `analyzeHands`. Clasifica las manos y produce una intención o un diagnóstico de seguimiento. |
| `js/calibration.js` | Clase `Calibration`. Cuatro poses guiadas, lateralidad, signo del eje horizontal, ajuste de cero angular y tamaño de referencia. |
| `js/command-controller.js` | Clase `CommandController`. Filtrado temporal, prioridad de parada, exclusión de solicitudes, invalidación tardía y rearme. |
| `js/api-client.js`, `js/lab-session.js` | Clases `ApiClient` y `LabSession`. Contrato 4.3, identidad en memoria, catálogo, despacho y estado de servicios. |
| `js/ws-client.js`, `js/correlation.js` | Clases `WsClient` y `Correlation`. Canal de recepción, deduplicación y posible coincidencia entre REST y eventos. |
| `js/ui.js`, `js/diagnostics.js` | Dibujo por mano, guía, consola limitada a 50 entradas y diagnóstico de postura, estabilidad y calibración. |
| `scripts/serve.mjs` | Servidor estático en loopback con MIME de JavaScript, WASM y modelo. |
| `tests/`, `playwright.config.js` | Node, Chrome, manos sintéticas y dobles de comunicación. |
| `assets/vendor/`, `package.json`, `package-lock.json` | Recursos del navegador y versiones de desarrollo fijadas. |
| `docs/`, `auditoria-contratos-5.1.md`, `README.md` | Evidencia de contrato, integración futura, pruebas y publicación. |
| `.gitignore`, `.nojekyll` | Exclusión de artefactos locales y preparación para publicación estática. |

## Dependencias fijadas y procedencia

| Dependencia | Versión y licencia | Origen |
| --- | --- | --- |
| Bootstrap CSS | **5.3.8**, MIT. Sólo se usa el CSS. | [Distribución npm](https://registry.npmjs.org/bootstrap/-/bootstrap-5.3.8.tgz) · [Licencia](https://github.com/twbs/bootstrap/blob/v5.3.8/LICENSE) |
| `@mediapipe/tasks-vision` JS + WASM | **0.10.21**, Apache-2.0. El módulo y las variantes SIMD y sin SIMD proceden del mismo paquete. | [Distribución npm](https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz) · [Licencia](https://github.com/google-ai-edge/mediapipe/blob/v0.10.21/LICENSE) |
| Hand Landmarker Full | **Float16, versión 1**, Apache-2.0. SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`. | [Binario de Google versionado](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) · [Ficha del modelo y hash](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full) |
| `@playwright/test` | **1.58.2**, Apache-2.0, desarrollo. | [Release](https://github.com/microsoft/playwright/releases/tag/v1.58.2) |
| `ws` | **8.23.1**, MIT, para probar el observador externo. | [Cliente y parámetros de conexión](https://github.com/websockets/ws/blob/8.23.1/doc/ws.md#new-websocketaddress-protocols-options) |

El detector usa `FilesetResolver.forVisionTasks` y `HandLandmarker.createFromOptions` con `runningMode: 'VIDEO'`, `numHands: 2` y delegado CPU. Las opciones de detección, presencia y seguimiento se fijaron en 0.55. Chrome cargó los artefactos locales e inició el procesamiento de video sintético. [Guía oficial de MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)

## Landmarks, geometría y lateralidad

| Índices | Región |
| --- | --- |
| 0 | Muñeca |
| 1–4 | Pulgar |
| 5–8 | Índice |
| 9–12 | Medio |
| 13–16 | Anular |
| 17–20 | Meñique |

- Se usa el vector `0→9` como eje de referencia de la palma. Su norma escala las distancias y permite comparar el tamaño aparente con la calibración. La geometría articular usa coordenadas mundiales cuando están completas. Si se necesitan coordenadas de imagen, `x` y `z` se corrigen con el aspecto del video.
- Dos ángulos articulares, la relación entre cuerda y longitud de la cadena, y el retorno de la punta hacia la palma distinguen flexión, extensión y posturas intermedias. Para el pulgar se calcula un eje radial a partir de la palma. La salida del pulgar por ese lado, su curvatura y su proximidad a los nudillos del índice distinguen un pulgar extendido, recogido o apoyado sobre el puño. La letra L y la V usan separación angular. OK exige proximidad `4–8 / |0–9|`, curvatura de índice y pulgar, y los otros tres dedos extendidos.
- La dirección del índice derecho combina las cuerdas `5→8`, `5→7` y `6→8` en la imagen, si al menos dos son coherentes. En una cámara normal se invierte X una vez para la perspectiva del operador. Después se aplica el ajuste angular a `atan2(x, -y)`. El video y Canvas comparten su transformación de presentación. Cambiar **Vista espejo** conserva la dirección y la lateralidad anatómica.
- La postura direccional tiene un clasificador propio. Usa ejes de palma construidos con los puntos 0, 5, 9 y 17 para medir flexión del nudillo, avance, profundidad y compactación. Prefiere coordenadas mundiales por dedo y usa los puntos de imagen con límites más estrictos si un segmento mundial pierde calidad. Una extensión clara en imagen veta el repliegue de los dedos largos inactivos. Para el pulgar, conserva la comprobación anatómica 3D de que está recogido o apoyado sobre el puño. [Postura direccional](js/directional-pose.js)
- Los 21 landmarks de cada mano se dibujan sobre el rectángulo visible del video. Una mano sin lateralidad confiable se dibuja en gris y queda fuera de la clasificación. Los colores de manos válidas son turquesa para izquierda y rosa para derecha. La puntuación de MediaPipe se usa para descartar lateralidad dudosa y describe esa clasificación, con umbral 0.65.
- Se descartan landmarks incompletos, coordenadas no finitas, segmentos degenerados, diferencias de escala excesivas, posturas indefinidas y proyección insuficiente del índice. La amplitud real de rotación, vista frontal, iluminación y distancia se validarán con manos humanas.

**Adaptación acordada.** La propuesta original asignaba desplazamiento a la izquierda y funciones a la derecha. La implementación usa **derecha para desplazamiento**, **izquierda para funciones auxiliares** y **ambos puños para detener**. Cuando una mano opera, la otra debe estar cerrada. La ausencia de seguimiento genera pérdida o ambigüedad, y dos intenciones válidas simultáneas generan conflicto.

## Catálogo definitivo

| Mano y gesto | Centro | Comando | Código físico |
| --- | ---: | --- | ---: |
| Ambas, puño cerrado | — | DETENER | 0 |
| Derecha, índice arriba | 0° | AVANZAR | 1 |
| Derecha, índice superior derecho | 45° | AVANZAR_DERECHA | 9 |
| Derecha, índice a la derecha | 90° | DERECHA | 8 |
| Derecha, índice inferior derecho | 135° | RETROCEDER_DERECHA | 10 |
| Derecha, índice abajo | 180° | RETROCEDER | 2 |
| Derecha, índice inferior izquierdo | 225° | RETROCEDER_IZQUIERDA | 6 |
| Derecha, índice a la izquierda | 270° | IZQUIERDA | 4 |
| Derecha, índice superior izquierdo | 315° | AVANZAR_IZQUIERDA | 5 |
| Izquierda, L con pulgar e índice extendidos | — | LUCES | 16 |
| Izquierda, V con índice y medio extendidos | — | VELOCIDAD | 32 |
| Izquierda, palma abierta inequívoca | — | DEMO_ORIGINAL | 64 |
| Izquierda, OK con puntas de índice y pulgar unidas | — | CLAXON | 128 |

Cada sector cubre 45°, con límites nominales de ±22.5°. La histéresis amplía **5°** el sector previamente estable. La proyección del índice exige al menos **0.24** longitudes de palma y un **42 %** de la norma 3D de su vector en el plano visual. L entra en **38–142°** y tolera **34–146°** durante un máximo de **90 ms** desde la última lectura estricta. V admite **11–85°**. La palma abierta exige al menos **24°** entre pulgar e índice, además de separar sus puntas. OK combina hasta **0.22** palmas en 3D, hasta **0.25** palmas proyectadas, curva y convergencia de ambos dedos. La extensión general de los dedos largos exige ángulos internos ≥ **137°** y cuerda/cadena ≥ **0.86**. El gesto direccional admite una flexión compacta confirmada de los dedos inactivos. [Configuración geométrica](js/config.js) · [Motor de gestos](js/gesture-engine.js)

La L admite pequeñas variaciones del pulgar y de los dedos recogidos. Una muestra compatible pausa el cómputo de los **250 ms** de confirmación y empieza a consumir el plazo de seguridad de **200 ms**. LUCES se activa una sola vez y exige neutral válido para repetirse. El índice derecho admite curvatura moderada cuando su longitud y avance todavía demuestran extensión. Ambos puños toleran un pulgar junto a los nudillos cuando la geometría demuestra que sigue recogido y los cuatro dedos largos están flexionados. [Umbrales y pruebas del pulido](docs/pruebas.md#pulido-de-gestos-y-estabilidad-visual)

La calibración comprueba la calidad y el encuadre de los landmarks, la lateralidad y métricas propias de puño e índice. Cada postura acumula **350 ms** de muestras válidas y requiere al menos cuatro. Una interrupción de hasta **220 ms** conserva el progreso sin sumar tiempo por el hueco. El paso lateral acepta la derecha física a **90° ±20°** después de corregir el cero vertical, con el ajuste limitado a **12°**. Si, con **Vista espejo** desactivada, la mano se mueve hacia la derecha de la imagen al desplazarla hacia tu derecha física, comprueba el ajuste **El video de origen de mi cámara ya viene espejado**. Cambiarlo reinicia la calibración y mantiene el envío deshabilitado. Durante la calibración se pueden ver candidatos preliminares en local. El envío remoto exige una calibración completa y una postura válida con ambas manos.

El panel **Diagnóstico de gestos** empieza plegado. Muestra ángulo, sector, postura, fuente anatómica y candidato de la derecha por separado. En **Capturar gesto** puedes mostrar sólo la derecha para obtener la distribución individual y las medidas de compactación. La brújula ilumina la vista previa con un borde discontinuo desde el primer cuadro válido. El borde continuo indica que ambas manos confirmaron esa dirección. Si la derecha desaparece o la postura deja de ser válida, la flecha se apaga. Si sólo falta la izquierda, la operación se bloquea y la flecha sigue como vista previa. Si el navegador bloquea el portapapeles, el texto queda seleccionado para copiarlo manualmente. El reporte se mantiene en memoria. Excluye landmarks crudos, imágenes, video y datos de conexión.

Los cambios frente a la versión inicial, sus regresiones y el procedimiento para repetir la prueba con manos humanas están en la [matriz de pruebas](docs/pruebas.md#corrección-de-calibración-y-gestos).

## Estados y parada

| Estado | Comportamiento |
| --- | --- |
| **DESARMADO** | Estado inicial y estado tras cerrar la cámara voluntariamente. |
| **LOCAL** | Captura y reconocimiento con representación de intenciones en la interfaz. |
| **ARMADO** | Usuario autorizó el envío tras superar todas las comprobaciones. |
| **ENVIANDO** | Petición operativa en curso. Sólo DETENER puede quedar pendiente y tiene prioridad. |
| **PAUSADO** | Ambigüedad con ambas manos seguidas. DETENER tiene prioridad y las demás órdenes permanecen bloqueadas. |
| **ERROR** | Se retiró el permiso operativo. Corregir la causa y habilitar manualmente para volver a enviar. |

Un gesto necesita **250 ms** de estabilidad. Las funciones necesitan una transición de la mano izquierda a puño neutral durante 250 ms antes de repetirse. El desplazamiento sólo se emite en transiciones estables y requiere seguimiento de ambas manos. El límite lógico de **200 ms** activa la decisión de parada ante pérdida de seguimiento, conflicto o ambigüedad. La pérdida y el conflicto desarman. La ambigüedad puede activar una pausa recuperable bajo las condiciones descritas abajo y desarma cuando esas condiciones no se cumplen. Ambos puños, el botón y **Esc** solicitan DETENER inmediatamente. La parada manual bloquea la reactivación con el mismo gesto sostenido. Se agrupan pulsaciones repetidas de STOP dentro de 350 ms cuando no hubo otra orden.

El controlador serializa los POST y descarta nuevas intenciones mientras existe otro envío. Si DETENER llega durante un POST, invalida su resultado visual, retiene sólo una parada y espera el término de la petición anterior o su timeout. Un aborto local o un timeout deja incertidumbre sobre lo que recibió el servidor. El navegador no puede garantizar el orden de llegada tras un timeout. WSS conectado, HTTP aceptado y evento compatible son observaciones diferentes. El cierre de la página puede interrumpir el intento de parada.

El modo remoto exige comprador, unidad 1 autorizada y activa, catálogo efectivo con DETENER, API disponible, WSS abierto, cámara calibrada, confirmación de hardware desconectado, habilitación manual y diagnóstico reciente en `sin_dispositivo` o `inhibido`. El despacho se consulta cada **3 s** y vence a los **8 s**. La pérdida de red, revocación, expiración, cambio de revisión o despacho, WSS caído, página oculta o error de transporte desarman. El intento REST de DETENER requiere sesión y catálogo válidos, API y red disponibles y una condición de despacho segura y vigente. La interfaz indica si la parada quedó sin envío, sin confirmación o aceptada. **Desconectar el hardware sigue siendo una condición física del ensayo.**

En modo remoto `DEMO_ORIGINAL` se reconoce y se muestra como no disponible. Si hay un desplazamiento previo, se solicita DETENER por el canal permitido. El código 64 queda bloqueado en el controlador y en el cliente HTTP, incluso si aparece en un catálogo. Las DEMOS programadas quedan fuera de esta actividad.

En el laboratorio con hardware desconectado, una ambigüedad de **200 ms** puede causar una pausa recuperable si el envío estaba armado, ambas manos siguen verificadas en fotogramas recientes, las órdenes anteriores ya se resolvieron y el canal permite solicitar DETENER. Para reanudar, el DETENER de la pausa necesita aceptación HTTP y un único evento WSS compatible al cerrar la ventana de correlación. A partir de ese momento, mantén ambos puños **1 s** continuo en cuadros recientes. La pausa vence a los **10 s** desde su inicio. Pérdida real de una mano, conflicto, fallos o vencimiento exigen armado manual. La aceptación y el evento acreditan recepción lógica. La prueba física queda fuera de este laboratorio.

Un aviso breve sin cuadro nuevo deja únicamente la última vista previa discontinua hasta los **100 ms** desde la muestra. El hueco no agrega tiempo de confirmación. Si un cuadro nuevo pierde el seguimiento, la vista previa se retira.

El panel fijo muestra el estado remoto y reúne **Habilitar envío**, **Cancelar** y **Deshabilitar envío**. Cuando los requisitos operativos están satisfechos, pulsa **Habilitar envío** y coloca ambos puños durante la cuenta de **5 s**. Si falta evidencia al terminar, mantén la postura cuando el panel indique **Confirmando ambos puños**. La confirmación adicional dura hasta **2 s**. El envío permanece deshabilitado hasta verificar los requisitos y **250 ms** de ambos puños en fotogramas nuevos y recientes. Mantener la misma postura después de armar conserva el neutral. El primer desplazamiento exige una transición nueva de 250 ms. Mostrar ambos puños de nuevo después de un desplazamiento solicita DETENER. **Esc** y **DETENER** conservan su función de parada y también cancelan la preparación.

## REST y WSS de 4.3

Base `https://100-30-4-62.nip.io`. La [auditoría original](auditoria-contratos-5.1.md) describe los commits y las fuentes del contrato. La documentación del servicio incluye [Swagger](https://100-30-4-62.nip.io/docs) y [OpenAPI](https://100-30-4-62.nip.io/openapi.json).

| Operación | Método y ruta | Contrato |
| --- | --- | --- |
| Salud de proceso | `GET /` | `200`, `status`, `service`, `environment` |
| Salud de RDS | `GET /health/database` | `200` con `database: "available"`, `503` si el servicio declara fallo de diagnóstico |
| Inicio | `POST /plataforma/sesion` | JSON `email` y `password`. Respuesta `200` con `token`, `id`, `rol`, `nombre`, `vehiculo` y `vence`. Sesión opaca de 30 minutos, por contrato. |
| Vehículos | `GET /plataforma/vehiculos` y `GET /plataforma/vehiculos/1` | Lista autorizada y ficha de unidad. |
| Catálogo | `GET /plataforma/vehiculos/1/comandos` | `id_comando`, `id_vehiculo`, `nombre`, `codigo`, `descripcion` y `activo`. |
| Despacho | `GET /plataforma/vehiculos/1/despacho` | `estado`, indicadores de DEMO original y `revision_comandos` para detectar cambios en catálogo. |
| Envío y parada | `POST /plataforma/vehiculos/1/movimientos` | `Authorization: Bearer …` y JSON exacto `{"id_comando": 2}`, donde 2 es ficticio. `200` con `resultado`, `id_vehiculo`, `id_comando`, `comando`, `codigo`, `fecha_actualizacion`, `conectado` y `origen`. |
| Ticket | `POST /plataforma/vehiculos/1/ticket` | Bearer, cuerpo ausente, `201` con `ticket` opaco. Dura 20 segundos y es de un uso. |
| Cierre explícito | `DELETE /plataforma/sesion` | Bearer y `204` sin cuerpo. |

Los POST de comandos y parada comparten la misma ruta. El ID se resuelve a partir del código físico en el catálogo autorizado de la unidad. Se usa GET para inicialización y diagnóstico a intervalos, fuera del ciclo de fotogramas. El perfil devuelto por el inicio ya contiene los campos necesarios. Si posteriormente se exige eliminar todos los GET, los contratos actuales no permiten consultar catálogo, unidad y salud mediante POST equivalentes. Resolver el cambio con el docente antes de modificar la arquitectura.

WSS de navegador `wss://100-30-4-62.nip.io/plataforma/ws/vehiculos/1` con `new WebSocket(url, ['iot43', ticket])`. Tras la negociación, `estado_actual` da una instantánea. `movimiento` incluye `id_evento`, unidad, ID de comando, texto, código, `timestamp`, `conectado` y `origen`. DETENER es un evento `movimiento` con código 0. Este canal sólo recibe eventos. Cada intento de reconexión obtiene un ticket nuevo, con espera creciente y hasta cinco reintentos.

La comparación conserva el timestamp exacto entre HTTP y WSS, además de unidad, ID, código, nombre, origen y conectado. Se acumulan candidatos antes del HTTP y hasta 5 s después. `id_evento` deduplica publicaciones y no se comparte con el POST. Una coincidencia única se muestra como **compatible**. Dos coincidencias distintas o un exceso de candidatos se muestran como **ambiguas**. Los eventos pueden proceder de otro cliente de la unidad. Ningún campo acredita movimiento mecánico.

## Privacidad y alcance de verificación

La cámara solicita video sin audio. Los cuadros permanecen en memoria del navegador y la página carga el modelo localmente. Los textos remotos se insertan con `textContent`. Contraseña, token y ticket se usan transitoriamente. El navegador aplica sus controles normales de cámara, TLS y CORS. El programa mantiene la sesión en memoria y separa la salud de FastAPI del diagnóstico RDS. Una API inaccesible deja RDS **Sin verificar**.

La matriz separa los ensayos automatizados con fixtures, la validación humana y las observaciones de la integración real con AWS. Las secciones históricas conservan los resultados de revisiones anteriores como antecedentes. [Matriz consolidada](docs/pruebas.md#matriz-consolidada-de-resultados-finales)

## Configuración de GitHub Pages

El repositorio independiente `yori7v7/practica-5-1-cv-iot` publica por HTTPS desde `main` y `/(root)` mediante **Deploy from a branch**. `.nojekyll` y las rutas relativas permiten servir JavaScript, CSS, WASM y el modelo desde el subdirectorio del proyecto. La URL comparte con CONTROL el origen `https://yori7v7.github.io` autorizado por 4.3. El acceso remoto en localhost queda fuera del contrato CORS productivo. [Publicación desde rama](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Créditos académicos

- Diego Yorel Castelán Silva · Ingeniería en Sistemas Computacionales
- Tecnológico Nacional de México, Campus Pachuca · Implementación de Soluciones IoT
- Docente: M.C. Víctor Manuel Pinedo Fernández
- Actividad 5.1 — Visión por computadora para IoT
