# Matriz de pruebas y evidencias

## Resultados de las pruebas automatizadas

Entorno de esta ejecución: Windows, Node v24.22.0, Playwright 1.58.2 y Chrome 158.0.8127.89. Los fixtures usan landmarks sintéticos y credenciales ficticias. El ensayo de navegador con la URL prevista interceptó la página y sustituyó los transportes. La prueba de cámara con MediaPipe usó la señal sintética de Chrome y modelos reales servidos en localhost. El observador Node negoció WebSocket con un doble en loopback.

| Prueba | Procedimiento | Resultado esperado | Resultado observado | Estado | Evidencia |
| --- | --- | --- | --- | --- | --- |
| Geometría | `npm.cmd test`, suite de geometría | Rechazo de 20 puntos/NaN/degeneración. Invariancia a escala y aspecto. Ocho sectores con frontera e histéresis. | Las aserciones comprobaron 21 puntos, cuatro aspectos, rotación, proyección casi axial y dedo adicional. | Aprobada con sintéticos | [Geometría](../tests/geometry.test.js) |
| Gestos y lateralidad | Fixtures de ambas manos con combinaciones de extensión y flexión. | 13 comandos, L/V/OK/palma, neutros, conflicto y ausencia. Calibración detecta inversión. | Los 13 códigos coincidieron. Con etiqueta y eje invertidos, señalar a la derecha devolvió 8 después de calibrar. | Aprobada con sintéticos | [Landmarks de prueba](../tests/hands.js) · [Casos](../tests/geometry.test.js) |
| Control de transiciones | Tiempos explícitos 249/250 ms y 199/200 ms. Parar durante POST diferido. | Un POST por transición, STOP prioritario, descarte de respuesta tardía y rearme manual. | Los contadores verificaron duración, ausencia de ráfagas, auxiliares únicas, neutral, invalidación de respuesta y parada bloqueada si el canal quedó inutilizable. | Aprobada con dobles | [Control](../tests/control.test.js) |
| REST y correlación | Fetch doble con JSON exacto, errores, timeout y evento previo al HTTP. | Se resuelve ID desde catálogo. 64 bloqueado. Coincidencia única o ambigua según campos. | Pasaron las validaciones de todos los campos del movimiento y los casos de timeout, 401, JSON inválido, ID inválido y catálogo incompleto. | Aprobada con dobles | [Transporte](../tests/transport.test.js) |
| Observador externo | Servidor WebSocket de prueba en loopback con dos tickets. | El cliente ofrece Origin y `iot43` más ticket. Ticket consumido sólo una vez. | Dos clientes negociaron `iot43` y recibieron la instantánea. Origen ajeno y ticket utilizado se rechazaron. | Aprobada en loopback | [Observador](../tests/observer.test.js) |
| Captura y recursos | Node verifica cierre en etapas asíncronas. Chrome prueba carga real de WASM y modelo. | Liberar recursos al cerrar, video y canvas alineados, permiso denegado visible. | La cámara sintética inició y se cerró, los cuadros avanzaron, las cajas de video y canvas coincidieron, y la denegación permitió reintentar. | Aprobada con cámara sintética | [Ciclo de captura](../tests/camera.test.js) · [Chrome](../tests/browser.spec.js) |
| Flujo navegador | Chrome con detector de prueba, Fetch y WebSocket dobles. | Calibración, 42 landmarks sintéticos, modo local, sesión, habilitación, parada y supervisión ante fallos. | Hubo 42 landmarks sintéticos, correlación compatible, tickets nuevos y rearme manual. Se verificó el desarme al cambiar revisión, detectar despacho inseguro, ocultar la página o perder red. | Aprobada con dobles | [Prueba integral aislada](../tests/browser.spec.js) |
| Interfaz | Chrome 1440×950, 390×844, 844×390 y 320×640. | Sin desbordamiento. Acceso por Tab, foco visible y Esc con aviso de parada. | Los cuatro tamaños conservaron el ancho. El foco se encontró en el botón y Esc produjo el aviso de DETENER local. | Aprobada en Chrome | [Pruebas responsivas](../tests/browser.spec.js) |
| Privacidad y secretos | Revisar fuentes propias y observar red/almacenamiento durante la prueba. | Cámara en memoria, recursos locales, sesión fuera de almacenamiento persistente. | La prueba de cámara en localhost no hizo solicitudes externas. Sesión y clave ficticias no quedaron en almacenamiento de la página. Se revisaron los archivos para detectar secretos. | Aprobada en el alcance local | [Pruebas Chrome](../tests/browser.spec.js) · [Aplicación](../js/app.js) |
| A · Cámara humana y lateralidad | Ejecutar el procedimiento A. | 21 puntos por mano visible en escritorio y confirmación de espejo. | Pendiente de operador. | Pendiente | Ficha A y capturas reales |
| B · Catálogo efectivo y WSS independiente | Ejecutar B con comprador, unidad 1 y observador autorizado. | Un POST por transición permitida y evento correlacionable. 64 local. | Pendiente de AWS y fase autorizada. | Pendiente | Tabla B y eventos redactados |
| C · Prioridad y parada | Ejecutar C con cambios de postura. | STOP oportuno, un envío por transición y estado claro. | Con cobertura sintética. Pendiente de manos humanas y ensayo remoto autorizado. | Pendiente | Cronología de C |
| D · Errores reales observables | Ejecutar D con fallos aislados o navegador autorizado. | Desarme y rearme manual con alcance de STOP visible. | Dobles aprobados. Pendiente de operador. | Pendiente | Cronología de D |
| E · HTTPS y dispositivos | Ejecutar E después de autorizar publicación. | Página estática HTTPS, permisos y ajuste de video en dispositivos reales. | Chrome local verificado. Pendiente de GitHub Pages y dispositivos reales. | Pendiente | Capturas y versiones de E |

La corrida final registró **41 pruebas Node aprobadas** y **7 pruebas Playwright aprobadas**, sin fallos ni omisiones. Para reproducir, usar `npm.cmd ci`, `npm.cmd test` y `npm.cmd run test:browser -- --retries=0`. Detener el servidor local antes de la suite de Chrome.

## Procedimientos académicos A–E

### A · Ambas manos y encuadre

1. Ejecuta el servidor local e inicia la cámara. Modo **LOCAL**, sin ingresar credenciales.
2. Completa las cuatro poses guiadas. Registra cuál color corresponde a cada mano anatómica.
3. Muestra ambas manos enteras. Verifica `42 / 42 landmarks`, cruza las manos y comprueba que los colores siguen a cada mano. Saca una mano para observar el conteo de una sola.
4. Activa y desactiva **Vista espejo**. Comprueba que el canvas coincide con la imagen. Señala hacia tu derecha en ambos modos y verifica DERECHA.
5. Repite con luz uniforme y luego con otras condiciones. Anota resolución, posición, iluminación, ejemplos ambiguos y umbrales que necesiten ajuste.

### B · Gestos, POST y WSS

1. Espera autorización, publicación HTTPS y disponibilidad de AWS. Mantén todo el hardware desconectado. Entra como comprador titular de unidad 1, `RC-IOT-001`, Mini RC Forklift HJ2025-1D.
2. Verifica diagnóstico reciente `sin_dispositivo` o `inhibido` y catálogo efectivo con DETENER. Si una capacidad falta, déjala pendiente sin cambiar permisos. Conecta el observador con ticket propio usando la [guía WSS](integracion-control.md#observador-wss-independiente).
3. Calibra, confirma hardware desconectado y habilita envío manualmente. Usa CV como único emisor. Por cada dirección y mecanismo permitido mantén el gesto al menos 250 ms y vuelve al neutral apropiado. Tras un desplazamiento, pide DETENER antes de probar una auxiliar.
4. En DevTools, identifica el POST a `/plataforma/vehiculos/1/movimientos`. Registra el ID del catálogo, HTTP, código, fecha y evento del observador. Comprueba DETENER mediante ambos puños y mediante el botón.
5. Prueba palma izquierda abierta localmente. Anota que la modalidad remota reconoce `DEMO_ORIGINAL` sin emitir un POST con 64. Conserva por separado aceptación y evento compatible.

Usa esta ficha para cada intento. Los campos pendientes se completan con observaciones reales.

| Gesto | Comando y código | ID real | POST y aceptación HTTP | Evento WSS independiente | Estado |
| --- | --- | --- | --- | --- | --- |
| Según la tabla del README | Según catálogo | Pendiente | Pendiente | Pendiente | Pendiente |
| Palma izquierda abierta | DEMO_ORIGINAL · 64 | Fuera del flujo remoto | Validación local pendiente | Fuera del flujo remoto | Pendiente |

### C · Cambios de intención y STOP

1. En modo local, alterna dos direcciones con ambas manos visibles. Mantén una dirección varios segundos y comprueba que el registro no genera ráfagas. Confirma la salida angular mientras cruzas límites.
2. Saca una mano durante más de 200 ms. Repite con conflicto entre dos manos que formen intenciones válidas y luego con postura ambigua. Comprueba el registro de la causa y DETENER.
3. Cierra ambos puños de forma inequívoca. Conserva la postura y verifica una parada inmediata. Repite con botón y Esc.
4. Cierra cámara en medio de una intención y comprueba que se liberó la captura. Durante un futuro ensayo remoto autorizado, confirma el desarme y, si REST sigue utilizable bajo condiciones seguras, observa el evento de DETENER. Ante una parada voluntaria, sostén el antiguo gesto y verifica que exige una transición nueva.

### D · Fallos y recuperación

1. Usa las suites automatizadas para simular error HTTP, demora, carrera de STOP y fallo de dos canales sin alterar producción.
2. Durante el ensayo autorizado, usa las herramientas de red del navegador para provocar pérdida del canal WSS o modo sin conexión. Observa la transición a **ERROR**, los indicadores independientes y la ausencia de nuevas órdenes.
3. Si REST y las condiciones de prueba siguen vigentes, verifica el intento de DETENER. Con desconexión, despacho inseguro o sesión revocada, verifica el aviso de imposibilidad. Ante timeout de una orden previa conserva la incertidumbre de aceptación.
4. Restablece la red. Verifica ticket nuevo en reconexión, ausencia de reproducción y permanencia en modo desarmado. Habilita manualmente tras recuperar todas las condiciones. Registra causa, acción observable y recuperación.

### E · Escritorio, móvil y GitHub Pages

1. En escritorio verifica Tab, foco, Esc, contraste, scroll y permiso de cámara concedido o denegado.
2. En un móvil real, usa el sitio HTTPS después de su publicación autorizada. Prueba retrato y paisaje, encuadre, video inline, espejo y parada visible. La emulación de viewport es evidencia distinta de una prueba física de teléfono.
3. En la URL del proyecto prueba carga de recursos relativos, modelo, WASM y cámara. Con autorización posterior, verifica GET de salud, RDS, catálogo, POST y WSS desde GitHub Pages. Guarda navegador, fecha, orientación y condiciones del ensayo.

## Siete categorías de evidencia institucional

| Categoría | Qué capturar cuando exista evidencia |
| --- | --- |
| 1. Estructura | Explorador de VS Code con módulos, tests y docs. README abierto en arquitectura e inicio local. |
| 2. Seguimiento | Dos manos reales con 21 puntos por mano, etiquetas anatómicas y alineación. Capturas de escritorio y móvil con consentimiento. |
| 3. Correspondencia | Una captura por gesto con candidato, estable y código. Relacionar con el catálogo de B. Marcar 64 como local. |
| 4. REST y WSS | POST, resultado HTTP y evento independiente de una dirección y DETENER. Recortar Authorization, tickets y credenciales. |
| 5. Seguridad | Secuencia de pérdida, conflicto, desarme, desconexión y rearme. Mostrar el estado real de STOP. |
| 6. Servicios | API AWS, WSS, RDS y cámara en pantalla. Adjuntar la tabla de resultados reales con fecha y entorno. |
| 7. Publicación e integración | Repositorio y sitio cuando estén autorizados y visibles. Incluir el enlace a la guía de integración. |

Reservar el Word editable y el PDF institucional para cuando se hayan obtenido las evidencias reales. Las capturas de prueba sintética identifican su origen y no sirven como evidencia humana, productiva ni mecánica.
