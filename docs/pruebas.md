# Matriz de pruebas y evidencias

> Evidencia de la consola independiente 5.1. La validación física posterior corresponde a la modalidad Gestos de CONTROL universal con `d3af3a1` y `aac24df`. [Alcance final](../README.md#integración-final-con-control-54)

## Matriz consolidada de resultados finales

El cierre corresponde a la versión funcional `b55417a`. Los resultados humanos y de AWS proceden de los ensayos confirmados por el operador. «Parcial» indica que sólo se observó una parte del caso. Las cifras de Node y Playwright corresponden a la ejecución previa sobre la versión estable. [Informe académico con evidencias reales](https://drive.google.com/file/d/1Akl9dIQbCfOU58UkNSDzdThYaFl-vPP9/view?usp=sharing)

| Prueba | Entorno y tipo de evidencia | Resultado observado | Estado y alcance | Evidencia |
| --- | --- | --- | --- | --- |
| Suites de la versión estable | Node y Playwright, con fixtures, cámara sintética y dobles según el caso | **115 Node + 25 Playwright = 140 aprobadas**, 0 fallos y 0 omisiones. | Aprobada · cobertura automatizada | [Detalle automatizado](#resultados-de-las-pruebas-automatizadas) |
| A · Cámara, calibración y seguimiento | Validación humana en laptop y computadora de escritorio desde la aplicación pública | Cámara, calibración, joystick y 21 landmarks por mano, 42 con ambas manos. | Validada en los equipos del ensayo | Informe académico |
| A · Catálogo de gestos | Validación humana | Ocho direcciones con el índice derecho. LUCES, VELOCIDAD, CLAXON y DEMO_ORIGINAL con la izquierda. DETENER con ambos puños. | Reconocimiento funcional de los 13 gestos | Informe académico · [Catálogo](../README.md#catálogo-definitivo) |
| B · Acceso y armado remoto | Ensayo real con AWS | FastAPI y Amazon RDS para MySQL disponibles durante el ensayo. Autenticación de comprador para `RC-IOT-001`, conexión WSS, armado remoto y envío HTTP POST. | Validada en el ensayo | Informe académico |
| B · Aceptación HTTP y evento WSS | Ensayo real en la unidad `RC-IOT-001` | AVANZAR (1), AVANZAR_DERECHA (9) y DETENER (0) con aceptación HTTP y un evento WSS compatible documentados. | Parcial respecto al catálogo · tres comandos con evidencia individual | Informe académico |
| B · Observador y reconexión WSS | Postman Desktop independiente en otra computadora | Recibió múltiples eventos reales de desplazamientos, LUCES, VELOCIDAD y DETENER. Reconectó con un ticket nuevo de un solo uso. | Validada la recepción. La observación de eventos por sí sola no completa la correlación individual de todos los comandos. | Informe académico · [Guía WSS](integracion-control.md#observador-wss-independiente) |
| B · DEMO_ORIGINAL | Reconocimiento humano en local y protección del controlador | Palma izquierda abierta reconocida localmente. El código 64 permanece bloqueado para envío remoto. | Validada en el alcance local | Informe académico · [Transporte automatizado](../tests/transport.test.js) |
| C · DETENER y pérdida de seguimiento | Ensayo real con ambas manos obligatorias para operar | Se observó el desarmado al perder el seguimiento y quedó documentado un DETENER aceptado por HTTP con un evento WSS compatible. | Validada la parada lógica | Informe académico |
| C y D · Tiempos, prioridad y rearme | Pruebas automatizadas con tiempos controlados y dobles | Se verificaron 250 ms de confirmación, histéresis de 5°, límite lógico de 200 ms ante pérdida o ambigüedad, prioridad de DETENER y rearme manual cuando corresponde. | Aprobada en cobertura automatizada. El ensayo real carece de una medición exhaustiva de latencia. | [Control](../tests/control.test.js) · [Pausa](../tests/pause-control.test.js) · [Geometría](../tests/geometry.test.js) |
| D · Pausa recuperable por ambigüedad | Interfaz observada en el ensayo real y recuperación ejercitada con dobles | Se observó la interfaz de pausa. El ciclo remoto completo de recuperación mediante ambos puños no quedó documentado en el ensayo real. | Parcial en AWS · cobertura aislada del ciclo | Informe académico · [Playwright](../tests/browser.spec.js) |
| E · GitHub Pages y teléfono físico | Publicación HTTPS y validación humana en modo local | Cámara y reconocimiento desde el sitio público. En el teléfono se verificaron ambas manos, DETENER y la vista previa direccional. | Validada en modo local. El control remoto desde el teléfono no se realizó. | Informe académico · [Despliegue funcional](https://github.com/yori7v7/practica-5-1-cv-iot/actions/runs/46197496630) |
| Actuación mecánica | Ensayo con hardware físicamente desconectado | HTTP y WSS acreditan el flujo lógico observado. | Fuera del alcance · movimiento mecánico sin comprobar | Informe académico |

### Limitaciones del ensayo

- Las transiciones bruscas pueden provocar pérdida temporal de seguimiento. Algunas posturas laterales e inferiores requieren mayor precisión de muñeca.
- Se observó mejor rendimiento en la computadora de escritorio que en la laptop. La carga puede afectar la continuidad de la inferencia. El ensayo no aisló el hardware como causa única.
- El ensayo no produjo una tasa estadística de falsos positivos ni una medición exhaustiva de latencia. La evidencia individual de aceptación HTTP y evento WSS compatible cubre los tres comandos de la matriz. El control remoto móvil y el movimiento mecánico quedaron fuera del ensayo.

## Resultados de las pruebas automatizadas

El entorno registrado fue Windows con Node v24.22.0, Playwright 1.58.2 y Chrome 158.0.8127.89. Los fixtures usan landmarks sintéticos y credenciales ficticias. El ensayo automatizado de navegador interceptó la URL pública y sustituyó los transportes. La prueba de cámara con MediaPipe usó la señal sintética de Chrome y modelos reales servidos en localhost. El observador Node negoció WebSocket con un doble en loopback. Las observaciones con personas, teléfono físico, AWS y Postman se registran arriba.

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

Para reproducir las pruebas, usar `npm.cmd ci`, `npm.cmd test` y `npm.cmd run test:browser -- --retries=0`. Si el servidor local ocupa el puerto 4173, detenerlo o asignar otro puerto de pruebas con `CV_TEST_PORT`.

## Antecedentes técnicos de las correcciones

Estas notas describen revisiones previas. Sus cifras y estados corresponden a cada etapa. El estado al cierre figura en la [matriz consolidada](#matriz-consolidada-de-resultados-finales). La implementación inicial `e277c26` registró **41 pruebas Node** y **7 pruebas Playwright** aprobadas, sin fallos ni omisiones.

### Corrección de calibración y gestos

En esa etapa el operador confirmó cámara, detección de ambas manos, 21 landmarks por mano y seguimiento visual con cambios de posición y rotación. También reportó un bloqueo en el paso del puño izquierdo y dificultad para reconocer los gestos auxiliares. La verificación individual por cámara aún estaba abierta en esa revisión.

- Con el código inicial y un puño izquierdo sintético de 21 puntos con el pulgar al lado de los nudillos, el pulgar se clasificaba como extendido. La calibración requería que los cinco dedos devolvieran flexión exactamente en cada muestra. La versión corregida reconoce esa variante y la prueba sigue rechazando un pulgar claramente abierto.
- Una caída breve de la puntuación de lateralidad eliminaba todas las muestras del paso. Se reprodujo que la versión inicial quedaba en el paso izquierdo después de una interrupción breve. La nueva captura conserva el avance durante interrupciones cortas y excluye el tiempo inválido. También se comprobó que la implementación anterior anclaba la dirección al primer fotograma y borraba la captura al superar 12°.
- En ejemplos articulados, una flexión moderada de un dedo esperado como extendido bastaba para rechazar L, V, OK y palma abierta. Se reprodujo el cambio con sintéticos, sin conocer los fotogramas exactos que causaron el problema al operador.
- Se corrigió la validación de arreglos con huecos. El anterior `Array.every` podía saltarse un índice ausente. También se evita volver a emitir DETENER por un fotograma ambiguo entre muestras consecutivas de ambos puños.
- El ángulo interno anterior se calculaba como 180° menos el ángulo entre segmentos consecutivos. Se conservó esa convención. La inspección encontró que el detector usa el video original y que las transformaciones de espejo de video y canvas son de presentación. Los escenarios sintéticos de etiquetas invertidas, ejes invertidos y manos que cruzan posiciones comprueban que el código trata estas situaciones por separado. [Documentación del detector](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)

| Regla | Inicial | Corregida |
| --- | --- | --- |
| Extensión de dedos largos | Ángulo mínimo de 151° y cuerda/cadena ≥0.86 | 137° y cuerda/cadena ≥0.86 |
| Flexión de dedos largos | Ángulo ≤137° **o** cuerda/cadena <0.77 | Ángulo ≤115° con cuerda/cadena ≤0.89, o cuerda/cadena ≤0.78 con ángulo ≤145°. Admite retorno compacto de la punta hacia la palma y cierre desde la base. |
| Pulgar | Regla de dedo largo y límites de cercanía a dos nudillos | Eje radial de palma, geometría articular y alcance respecto a dedo y nudillos. La extensión propia parte de 125° y cuerda/cadena ≥0.80, con alcance radial mínimo. Distingue recogido, apoyado, extendido, pinza y ambiguo. |
| L, V y palma abierta | 45–135°, 14–85°, mínimo 27° | 38–142°, 11–85°, mínimo 24° |
| Pinza OK | Hasta 0.20 longitudes de palma y postura flexionada del clasificador común | Hasta 0.22 longitudes de palma, curvatura en pulgar e índice y tres dedos largos extendidos |
| Captura de calibración | 350 ms y cuatro muestras. Una válida interrumpida perdía toda la captura | 350 ms y cuatro muestras válidas. Tolera interrupciones de hasta 220 ms sin integrar el hueco. |
| Calibración angular | 32° para arriba, 34° para lateral y deriva de 12° respecto al primer cuadro | 34° para arriba, 38° para lateral y deriva de 22° respecto a la mediana. Corrección de cero limitada a 12°. |
| Control temporal y proyección | 250 ms para gesto, 200 ms para pérdida, conflicto o ambigüedad, histéresis 5°, proyección 0.24 palmas y 42 % | Se conservan los valores. |

| Prueba | Procedimiento | Resultado esperado | Resultado observado | Estado | Evidencia |
| --- | --- | --- | --- | --- | --- |
| Regresiones anatómicas | Fixtures articulados con ruido, inclinación, escalas, proporciones y espejo | Puños, ocho direcciones y cuatro auxiliares. Rechazo de poses vecinas y ambiguas. | 21 casos nuevos de geometría y calibración aprobados. | Aprobada con sintéticos | [Regresiones](../tests/real-hand-regression.test.js) |
| DETENER y muestra ambigua | Introducir un cuadro ambiguo durante ambos puños | Un único DETENER local, inmediato desde el primer reconocimiento. | Un solo DETENER registrado. | Aprobada con sintéticos | [Control](../tests/control.test.js) |
| Diagnóstico | Chrome a 320 px, cámara de prueba y detector doble | Panel plegado al abrir, progreso y errores visibles, candidato preliminar sin envío y reporte textual copiable. | Probado con portapapeles y con selección de texto cuando el permiso se rechaza. | Aprobada con dobles | [Chrome](../tests/browser.spec.js) |
| Revalidación con el operador | Recargar Chrome, repetir las cuatro poses y probar cada gesto en local | Puños naturales aceptados y gestos reproducibles. | Se difirió al cierre de esa etapa. | Antecedente | [Validación final](#matriz-consolidada-de-resultados-finales) |

La corrección se verificó con **63 pruebas Node** y **8 pruebas Playwright**, sin fallos ni omisiones. Las 22 pruebas Node nuevas cubren anatomía, calibración y el filtro de duplicados. La prueba Playwright nueva comprueba el diagnóstico y la previsualización local. La prueba de cámara de Chrome sigue usando video sintético con el detector real. No se ejecutaron ensayos productivos ni pruebas humanas nuevas.

### Segunda corrección direccional y de gestos auxiliares

**Observación del operador.** El seguimiento continuó funcionando. En el segundo ensayo humano se observó inversión izquierda/derecha, dificultades laterales e inferiores, L intermitente y OK ocasionalmente clasificado como palma abierta. V, palma abierta y avance funcionaron. El operador también observó que el centro visual no indicaba DETENER al cerrar ambos puños.

- **Eje horizontal.** Se cargaron los módulos de los commits `e277c26` y `e389d59` directamente con `git show`. Con una fuente sintética sin espejo y una muestra lateral opuesta, ambos aceptaron `axisSign=+1`. Después devolvieron código 4 al indicar derecha física y código 8 al indicar izquierda. El primer cambio había añadido métricas anatómicas, tolerancia de captura y diagnóstico. También había ampliado la ventana lateral de 34° a 38°, pero ambos commits aceptaban las dos referencias horizontales y deducían de ellas el signo. No se determinó qué referencia o qué transformación produjo el video concreto del operador.
- **Corrección de ejes.** Los landmarks de cámara usan X a la derecha e Y hacia abajo. La vista aplica un reflejo efectivo una vez al video y una vez al Canvas para alinearlos entre sí. La dirección del operador usa X opuesta a la cámara normal cuando la persona está de frente. El ajuste avanzado registra explícitamente si el video de origen viene ya espejado. El paso lateral ahora comprueba la derecha física con ese signo fijo y rechaza la opuesta. Se siguen calibrando etiquetas de mano y corrección angular por separado. [Documentación de Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)
- **Laterales e inferiores.** En coordenadas sintéticas se reprodujo una dirección con proyección y sector suficientes que se descartaba porque un anular plegado con flexión moderada resultaba ambiguo. La postura direccional admite únicamente evidencia adicional de repliegue compacto en los dedos inactivos. Sus límites son ángulo mínimo ≤135°, cuerda/cadena ≤0.85, alcance sobre el eje de la palma ≤0.18 y distancia al centro de la palma ≤0.92. Un dedo adicional extendido sigue invalidando la orden. El índice conserva las guardas de proyección de 0.24 palmas y del 42 %, el sector en los 360° y la histéresis de 5°. No se reprodujo un error especial de signo vertical. El encuadre, la oclusión y la forma del puño del operador siguen como posibles factores.
- **CLAXON y palma abierta.** Con las puntas 4 y 8 juntas y las articulaciones parcialmente extendidas, `e389d59` podía descartar OK por su regla de curvatura individual y clasificar 64. La nueva pinza combina distancia, curva total, convergencia distal y extensión suficiente de los otros tres dedos. Con evidencia dudosa de contacto o superposición, el motor deja el resultado ambiguo. La palma abierta exige puntas separadas. Se conservan el reconocimiento local del 64 y su prohibición remota.
- **LUCES.** Se reprodujo la alternancia al oscilar cerca del límite de 38°. El motor conserva momentáneamente una L próxima a la correcta cuando hubo una lectura estricta reciente. La retención expira al perder el gesto real, la otra mano o el arbitraje. Sigue habiendo una sola activación hasta el neutral y los temporizadores de 250/200 ms se conservan.
- **DETENER visible.** El centro anteriormente era un signo fijo y las celdas activas sólo seguían la dirección de la mano derecha. Ahora ambos puños muestran DETENER como candidato, estable y solicitado en local, e iluminan el centro desde el cuadro válido inicial. La indicación del centro desaparece al liberar ambos puños.

| Regla | En `e389d59` | Segunda corrección |
| --- | --- | --- |
| Referencia derecha | Admitía la muestra hacia cualquiera de los dos lados | Valida 90° ±38° en ejes del operador. Conserva 350 ms, cuatro muestras y pausa máxima de 220 ms. |
| Pinza OK | Distancia ≤0.22 palmas. Ángulo individual ≤150° y cuerda/cadena ≤0.95 para cada dedo en pinza | Conserva ≤0.22 en 3D y exige ≤0.25 proyectada, convergencia distal ≥32° y curvatura total ≥44°, con al menos 18° en cada dedo. Los otros tres dedos pueden conservar flexión moderada si alcanzan 124°, cuerda/cadena ≥0.87 y alcance ≥0.33 palmas. |
| Palma abierta | Cinco dedos extendidos y apertura de al menos 24° | Conserva esos requisitos y añade separación de puntas ≥0.30 palmas en 3D y ≥0.26 proyectada. |
| Retención de L | Exigía en cada cuadro los umbrales de entrada | Mantiene entrada en 38–142°. Hasta 90 ms desde una lectura estricta permite 34–146° y pequeñas variaciones de pulgar o índice, con los tres dedos restantes cerrados. |

**Captura del operador.** En local, abre **Diagnóstico de gestos** y pulsa **Capturar gesto**. Coloca ambas manos durante la cuenta de tres segundos y mantén el gesto en los dos siguientes. Pulsa **Copiar captura**. El reporte resume candidatos y su distribución, el gesto estable, estados de los dedos, rangos y rechazos. El panel en vivo muestra por separado vectores y ángulos, espejo, referencia de calibración y condiciones de OK, L y palma abierta. El resumen es texto en memoria, sin imágenes, video, persistencia ni tráfico de diagnóstico.

| Prueba | Resultado observado | Evidencia |
| --- | --- | --- |
| Referencia lateral, doble orientación y ocho sectores con muñeca completa | Regresiones aprobadas con ejes explícitos, escala, postura compacta, aspecto y pulgar variable. | [Node](../tests/gesture-second.test.js) |
| OK, separación de palma abierta, auxiliares y L | Aprobados contacto moderado, exclusión de 64 con evidencia de pinza, proyección ambigua, conservación de V y límite de L. | [Node](../tests/gesture-second.test.js) |
| Centro DETENER, Canvas, espejo y captura 3 + 2 | El centro indica el código 0. El Canvas cambia de lado con el video y mantiene la orden física. El reporte excluye el período de preparación. La L con fluctuaciones se emite una sola vez. | [Chrome aislado](../tests/browser.spec.js) |
| Validación con manos humanas y AWS | Quedó para etapas posteriores. | [Validación final](#matriz-consolidada-de-resultados-finales) |

Resultado de la segunda corrección: **78 pruebas Node** y **10 pruebas Playwright**, sin fallos ni omisiones. Se mantuvieron las 63 pruebas Node y las 8 Playwright anteriores, con la adaptación del caso de origen espejado para usar el ajuste explícito. Se añadieron 15 casos Node y 2 de navegador. Playwright usó el puerto 4174 para dejar disponible el servidor de trabajo del operador en 4173.

### Afinación direccional basada en el reporte humano

El operador confirmó LUCES, VELOCIDAD, CLAXON, DEMO_ORIGINAL, DETENER y las tres direcciones superiores. También confirmó que la inversión horizontal había desaparecido. Las observaciones de las cinco capturas y los seis resúmenes diagnósticos provienen del operador y del análisis visual aportado. No se inspeccionaron los archivos originales ni hubo acceso a coordenadas crudas.

- **Resultados operativos.** Todas las capturas diagnósticas tenían sólo la derecha. Que el control ilumine un sector individual con 21/42 puntos es correcto. El controlador necesita ambas manos para producir un candidato operativo y aplica DETENER después de una pérdida sostenida en una operación activa. La prueba de navegador comprueba que la vista previa sigue visible y el comando de movimiento no se solicita estando sola la derecha.
- **Direcciones inferiores.** Los ángulos y las proyecciones aportados están en los sectores esperados. En RETROCEDER se informaron 15 rechazos por dedos inactivos y 7 por geometría insuficiente. En RETROCEDER_DERECHA hubo 21 rechazos de postura. En RETROCEDER_IZQUIERDA sólo hubo uno, aparte de la falta de mano izquierda. Con formas sintéticas plausibles se reprodujo que `5f835b5` etiquetaba medio y anular como extendidos cuando se recogían desde MCP con articulaciones distales casi rectas. También se reprodujo que un segmento mundial colapsado invalidaba toda la mano. Las posturas y errores exactos del operador no se pueden determinar con agregados. La oclusión, el acortamiento aparente y los errores estimados de profundidad son hipótesis pendientes.
- **Laterales.** IZQUIERDA tuvo un ángulo estrecho, entre 277.1° y 278.7°. DERECHA cruzó el límite de 67.5° entre diagonal superior y lateral. El cálculo anterior sumaba tres segmentos consecutivos, que se cancelan algebraicamente hasta dar `5→8`. Ahora el ángulo pondera cuerdas solapadas coherentes. La histéresis conserva 5° y también actúa sobre el candidato anterior al comparar cuadros consecutivos. La vista previa tiene su historial propio. Una dirección claramente diagonal sigue siendo diagonal, y la pérdida de postura borra la retención.
- **Calibración.** Con signo −1 y un ajuste de −5.6°, el cálculo anterior era `(−ángulo crudo + 5.6) mod 360`. Así, 1.3° y 4.3° intercambian sus resultados y los rangos pueden ser iguales sin que se omita la corrección. La referencia de cámara 300.6° se convierte en 59.4° en ejes del operador y queda en 65° tras corregir el cero. Antes pasaba por la tolerancia lateral de ±38°. Ahora se rechaza por quedar a 25° de la horizontal corregida, fuera de la tolerancia de ±20°. Con una referencia lateral correcta se conserva exactamente el signo y el ajuste vertical. La referencia lateral valida la congruencia y no deforma los sectores.

| Medida | En `5f835b5` | Afinación |
| --- | --- | --- |
| Repliegue de dedos inactivos | Estado genérico flexionado o ambiguo con articulación mínima ≤135°, cuerda/cadena ≤0.85, avance ≤0.18 palmas, distancia a palma ≤0.92. El estado genérico extendido bloqueaba directamente. | Rama de compactación en ejes locales con límites en mundo de 145°, 0.88, 0.23 palmas y 0.92 palmas, respectivamente. En respaldo de imagen se aplican los valores 135°, 0.85, 0.18 y 0.92. |
| Repliegue desde MCP | Sin verificación específica para una etiqueta genérica extendida | En mundo exige inclinación MCP ≥58°, avance ≤0.22, desplazamiento lateral ≤0.38, profundidad ≥0.25 y alcance ≤0.90 palmas. En imagen usa ≥65°, ≤0.15, ≤0.28, ≥0.25 y ≤0.84. Una extensión clara en imagen veta el cierre. |
| Ejes de palma y calidad | Clasificación genérica requiere datos suficientes en todos los dedos de una misma fuente | De 0 a 9 obtiene eje longitudinal, ortogonaliza 5 a 17 y obtiene la normal. Si el ancho relativo es menor de 0.12 o el segmento usable es menor de 0.025 palmas, exige una fuente verificable para ese dato. Prefiere `world landmarks` por dedo. |
| Dirección | Cuerda 5→8 | Cuerdas 5→8, 5→7 y 6→8 con pesos 0.40, 0.30 y 0.30. Exige dos que concuerden dentro de 35° y conserva las guardas de 0.24 palmas y 42 % contra proyección axial. |
| Calibración lateral | ±38° desde 90° antes de corregir el cero | ±20° tras corregir el cero. Conserva 350 ms, cuatro muestras y tolerancia de 220 ms en calibración. |
| Operación | 250 ms de estabilidad, 200 ms de pérdida o ambigüedad y parada inmediata de ambos puños | Mismos tiempos y prioridad. El armado también exige un par válido. |

La dirección se calculó sólo con puntos de imagen corregidos por aspecto. Las coordenadas mundiales se usaron para anatomía, como una estimación que puede fallar si hay oclusión. La captura 3 + 2 conserva únicamente ángulos, distribución de candidatos, sector, compactación, fuente y diagnóstico en memoria. Los gestos auxiliares, el reconocimiento de ambos puños y los contratos REST/WSS se sometieron a sus pruebas anteriores. [Documentación de MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web)

Resultado automatizado de la afinación: **87 pruebas Node y 11 Playwright**, sin fallos ni omisiones. Se sumaron nueve casos Node y uno de Chrome. En el flujo REST/WSS simulado también se comprobó que, incluso con sesión y catálogo válidos en el doble, una sola derecha mantiene deshabilitado el armado y no genera movimientos.

El protocolo de esa etapa consistía en repetir la calibración con el índice casi horizontal en el paso derecho, observar las cinco direcciones con sólo la derecha y repetirlas con el puño izquierdo. También contemplaba comprobar las direcciones superiores, las cuatro auxiliares y DETENER. El segundo paso se difirió en esa etapa.

### Pulido de gestos y estabilidad visual

El operador confirmó los 13 comandos en `b6c31ca`. Informó fluctuaciones breves en LUCES, rigidez en algunos desplazamientos y ajustes ocasionales para cerrar ambos puños. Las regresiones sintéticas verifican tres causas en código. La tolerancia de LUCES seguía exigiendo tres dedos genéricamente flexionados, la brújula usaba el candidato de cada cuadro y el plazo ante ambigüedad comenzaba después de expirar la tolerancia de L. La posición del pulgar también podía impedir un puño, incluso con los cuatro dedos largos recogidos. Esa etapa no midió la frecuencia de cada condición con la cámara del operador.

| Medida | `b6c31ca` | Pulido |
| --- | --- | --- |
| Entrada de LUCES | 38–142° y pulgar genéricamente extendido desde 125°. | Conserva el sector. Admite pulgar intermedio desde 122° con alcance radial ≥0.14 palmas y cuerda/cadena ≥0.80, junto con el índice extendido y los otros tres dedos flexionados. |
| Mantenimiento de LUCES | 34–146° hasta 90 ms. Toleraba variaciones de pulgar e índice y exigía los otros tres dedos inequívocamente flexionados. | Conserva ángulos, plazo y tolerancia de pulgar e índice. Un dedo inactivo intermedio requiere articulación mínima ≤145°, cuerda/cadena ≤0.87, avance ≤0.24 palmas y punta a ≤0.93 palmas del centro. Un dedo extendido invalida la L. |
| Índice derecho | Extensión desde 137°, cuerda/cadena ≥0.86 y envergadura ≥0.30 palmas. | Conserva el criterio anterior. Para un índice intermedio acepta ≥129° en mundo o ≥133° en imagen si cuerda/cadena ≥0.88, envergadura ≥0.40 y avance ≥0.35 palmas. Conserva repliegue de los otros dedos, guardas de proyección, sectores de 45° e histéresis de 5°. |
| Puño neutral y DETENER | Cinco dedos clasificados como flexionados. | Conserva cuatro dedos largos flexionados. Admite pulgar intermedio con salida radial ≤0.21, cercanía a nudillos ≤0.55 y distancia al centro ≤0.88 palmas, con alcance ≤0.66 palmas o una combinación de ángulo ≤135° y cuerda/cadena ≤0.89. |
| Tiempo operativo | Los 90 ms compatibles podían contabilizarse como válidos y diferir el inicio del plazo de 200 ms. | Los intervalos compatibles no acumulan estabilidad ni liberan la función auxiliar. Los 200 ms corren desde la primera lectura débil o inválida, incluso si una lectura estricta regresa justo al vencer el plazo. DETENER por ambos puños inequívocos conserva prioridad inmediata. |

Node conserva los 87 casos de referencia y añade 7. Playwright conserva los 11 de referencia, adapta la secuencia de LUCES para comprobar que la evidencia compatible no acredita los 250 ms y añade 1 caso para la brújula. Resultado **94 Node y 12 Playwright**, 106 en total, con cero fallos y cero omisiones. Las pruebas de transporte y de red usan dobles aislados. El detector real se cargó con la cámara de prueba de Chrome.

**Protocolo de revalidación de esa etapa.** Recarga Chrome en el servidor local, inicia la cámara y calibra. Mantén la L cinco segundos con el puño derecho neutral y verifica una entrada en el registro. Haz neutral y repite. Prueba las ocho direcciones con el índice relajado, mantén las inferiores varios segundos y alterna dos direcciones. Cierra ambos puños sin apretar y comprueba DETENER y el centro de la brújula. Repite V, OK y palma abierta. Durante una dirección, retira una mano y observa la diferencia entre la vista previa y el control operativo al cumplirse el plazo de pérdida.

### Recuperación de la vista previa y de la postura direccional

El operador confirmó que los 13 comandos seguían funcionando en `58b9227` y reportó que algunas direcciones exigían posturas más rígidas. También reportó una lectura individual de AVANZAR a 357° con la izquierda ausente y la brújula apagada. El mismo caso, inyectado con puntos sintéticos en Chrome, encendió la celda en `b6c31ca`, quedó apagado en `58b9227` y volvió a encenderla como vista previa en la corrección. El comando solicitado permaneció vacío en las tres ejecuciones.

La diferencia de anatomía reproducible fue el veto añadido al rescate del pulgar. Cuando la imagen indicaba extensión pero la anatomía en coordenadas mundiales lo identificaba recogido, `58b9227` podía devolver «Pulgar sin cierre verificable». Se recuperó la comprobación 3D de `b6c31ca` para ese caso. Los dedos largos conservan su veto ante extensión en imagen y un pulgar inequívocamente extendido se rechaza. El criterio adicional para un índice moderadamente curvado sólo actuaba sobre un índice ya ambiguo, así que se conservó. La neutralidad, la calibración y la histéresis de 5° se conservaron. El puño relajado de la izquierda también se probó como neutral para un desplazamiento.

| Caso sintético | `b6c31ca` | `58b9227` | Corrección |
| --- | ---: | ---: | ---: |
| Direcciones válidas con rotación y variación de aspecto | 24/24 | 24/24 | 24/24 |
| Direcciones con pulgar recogido en 3D e imagen discrepante | 24/24 | 0/24 | 24/24 |
| Vista previa geométrica con la izquierda ausente y operación bloqueada | 24/24 | 24/24 | 24/24 |
| Direcciones con índice moderadamente curvado | 0/24 | 22/24 | 22/24 |
| Rechazo de V, palma abierta y dedo largo adicional | 21/21 | 21/21 | 21/21 |
| Rechazo de proyección axial | 4/4 | 4/4 | 4/4 |

Los 121 casos se ejecutaron con los mismos landmarks sobre las tres versiones. En una secuencia direccional aparte, las tres confirmaron a **250 ms** y detuvieron a **200 ms** de la primera pérdida. Estos casos identifican la diferencia de código y no reproducen las manos del operador.

**Suites de esa revisión.** 95 pruebas Node y 13 Playwright, 108 aprobadas, 0 fallos y 0 omisiones. La nueva prueba de navegador verifica las ocho flechas con sólo la mano derecha, el primer cuadro válido, la desaparición de la indicación, el centro de DETENER y la ausencia de solicitudes a partir de la vista previa.

**Protocolo de revalidación de esa etapa.** Prueba las ocho flechas con sólo la derecha y comprueba que el borde discontinuo acompaña la vista previa. Repite con el puño izquierdo relajado y comprueba la confirmación. Retira cada mano por separado. Verifica el centro con ambos puños y repite LUCES, V, OK y palma abierta.

## Procedimientos académicos A–E

Los siguientes pasos sirven para reproducir la actividad. El alcance observado de cada ensayo se registra en la [matriz consolidada](#matriz-consolidada-de-resultados-finales).

### A · Ambas manos y encuadre

1. Ejecuta el servidor local e inicia la cámara. Modo **LOCAL**, sin ingresar credenciales.
2. Completa las cuatro poses guiadas. Registra cuál color corresponde a cada mano anatómica.
3. Muestra ambas manos enteras. Verifica `42 / 42 landmarks`, cruza las manos y comprueba que los colores siguen a cada mano. Saca una mano para observar el conteo de una sola.
4. Activa y desactiva **Vista espejo**. Comprueba que el canvas coincide con la imagen. Señala hacia tu derecha en ambos modos y verifica DERECHA.
5. Repite con luz uniforme y luego con otras condiciones. Anota resolución, posición, iluminación, ejemplos ambiguos y umbrales que necesiten ajuste.

### B · Gestos, POST y WSS

En el ensayo controlado, una cadencia de 80 ms con avisos de espera a los 70 ms reiniciaba la confirmación anterior aunque los cuadros nuevos fueran válidos. La preparación actual conserva la evidencia entre cuadros válidos separados por hasta 100 ms y espera el siguiente cuadro si llega un aviso. Un cuadro nuevo con postura inválida rompe la secuencia. Los tiempos de muestreo y fin de inferencia se usan por separado. La antigüedad se calcula desde el muestreo. Los resultados de esta simulación no miden el rendimiento de la cámara del operador.

1. Usa el sitio HTTPS publicado durante un ensayo autorizado con AWS disponible. Mantén todo el hardware desconectado. Entra como comprador titular de unidad 1, `RC-IOT-001`, Mini RC Forklift HJ2025-1D.
2. Verifica diagnóstico reciente `sin_dispositivo` o `inhibido` y catálogo efectivo con DETENER. Si falta una capacidad, regístralo y conserva los permisos existentes. Conecta el observador con ticket propio usando la [guía WSS](integracion-control.md#observador-wss-independiente).
3. Calibra y confirma que el hardware está desconectado. Pulsa **Habilitar envío** y mantén ambos puños durante el tramo final de los 5 s y, si aparece, durante la confirmación adicional de hasta 2 s. Comprueba que la preparación y el mantenimiento de esos mismos puños no generan un POST. Cambia a AVANZAR, mantenlo al menos 250 ms y vuelve a cerrar el puño derecho para comprobar DETENER. Usa CV como único emisor en el ensayo autorizado. Si se deshabilita el envío, registra el motivo del panel fijo.
4. En DevTools, identifica el POST a `/plataforma/vehiculos/1/movimientos`. Registra el ID del catálogo, HTTP, código, fecha y evento del observador. Comprueba DETENER mediante ambos puños y mediante el botón.
5. Prueba palma izquierda abierta localmente. Anota que la modalidad remota reconoce `DEMO_ORIGINAL` sin emitir un POST con 64. Conserva por separado aceptación y evento compatible.

Para documentar un intento, registra el gesto, el código, el ID del catálogo, la aceptación HTTP y el evento WSS compatible. En DEMO_ORIGINAL registra únicamente el resultado local. Consulta los tres casos documentados en la [matriz consolidada](#matriz-consolidada-de-resultados-finales).

Para el último pulido, prueba primero en **LOCAL** DERECHA, RETROCEDER y ambas diagonales inferiores. Mantén cada gesto con la muñeca relajada y repite con un giro pequeño. Si alguno se interrumpe, usa **Diagnóstico de gestos → Capturar gesto → Copiar captura**. El ángulo corregido, el sector, la proyección del índice por longitud de palma y el motivo anatómico permiten distinguir un cambio de sector de un rechazo de postura o seguimiento.

La comparación sintética de `b6c31ca`, `5bd63cb` y `19fd234` dio el mismo resultado en las tres versiones. De 120 posturas con giro longitudinal, 112 conservaron el sector nominal. Las otras ocho conservaron anatomía válida y cruzaron el límite visible de 22.5°. Se rechazaron las 72 variantes de V, palma abierta o dedo adicional y los cuatro casos de proyección axial. Las posturas reales del operador se comprueban aparte.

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
2. En un móvil real, usa el sitio HTTPS en modo local. Prueba retrato y paisaje, encuadre, video inline, espejo y parada visible. La emulación de viewport es evidencia distinta de una prueba física de teléfono.
3. Verifica la carga de recursos relativos, modelo, WASM y cámara en la URL del proyecto. Para reproducir el ensayo remoto autorizado, comprueba GET de salud, RDS, catálogo, POST y WSS desde GitHub Pages con el hardware desconectado. Guarda navegador, fecha, orientación y condiciones del ensayo.

## Siete categorías de evidencia institucional

| Categoría | Qué capturar cuando exista evidencia |
| --- | --- |
| 1. Estructura | Explorador de VS Code con módulos, tests y docs. README abierto en arquitectura e inicio local. |
| 2. Seguimiento | Dos manos reales con 21 puntos por mano, etiquetas anatómicas y alineación. Capturas de escritorio y móvil con consentimiento. |
| 3. Correspondencia | Una captura por gesto con candidato, estable y código. Relacionar con el catálogo de B. Marcar 64 como local. |
| 4. REST y WSS | POST, resultado HTTP y evento independiente de una dirección y DETENER. Recortar Authorization, tickets y credenciales. |
| 5. Seguridad | Secuencia de pérdida, conflicto, desarme, desconexión y rearme. Mostrar el estado real de STOP. |
| 6. Servicios | API AWS, WSS, RDS y cámara en pantalla. Adjuntar la tabla de resultados reales con fecha y entorno. |
| 7. Publicación e integración | Repositorio, sitio publicado en GitHub Pages y enlace a la guía de integración futura. |

El PDF institucional reúne las evidencias académicas reales. Los resultados sintéticos de la matriz se identifican como cobertura automatizada. [Documento académico](https://drive.google.com/file/d/1Akl9dIQbCfOU58UkNSDzdThYaFl-vPP9/view?usp=sharing)
