import { CONFIG, PAGES_ORIGIN, TEST_VEHICLE } from './config.js';
import { Camera } from './camera.js';
import { HandTracker } from './hand-tracker.js';
import { analyzeHands, displayFlipsCamera } from './gesture-engine.js';
import { Calibration, STEPS } from './calibration.js';
import { CommandController } from './command-controller.js';
import { Correlation } from './correlation.js';
import { Diagnostics } from './diagnostics.js';
import { LabSession } from './lab-session.js';
import { ArmingWindow } from './arming-window.js';
import { safeDispatch } from './api-client.js';
import { Ui, label } from './ui.js';

const twinHost = document.querySelector('[data-shared-twin]');
const twin = (name, detail) => twinHost?.dispatchEvent(new CustomEvent('gemelo:' + name, { detail }));


const ui = new Ui();
const diagnostics = new Diagnostics(ui);
const video = ui.get('video');
const camera = new Camera(video);
const calibrator = new Calibration();
const pageAllowed = location.origin === PAGES_ORIGIN;
let calibration = null;
let calibrating = false;
let cameraState = 'Desconectado';
let hardwareOff = false;
let cameraGeneration = 0;
let lastFrame = [];
let lastAnalysis;
let lastControl;
let lastCaptureRender = -Infinity;
let lastCaptureMessage;
let strictLightAt = null;
let previousDirection = null;
let previousRightPreview = null;
let rightPreviewFrame = null;
let reading = null;
let armWindow = null;
let armTimer;
let armFeedback = '';

const lab = new LabSession({
  enabled: pageAllowed,
  onChange: refreshUi,
  onFault: reason => {
    twin('detener');
    cancelArming(reason);
    if (!lab.session) {
      hardwareOff = false;
      ui.get('hardware').checked = false;
    }
    if (!controller.fail(reason)) ui.log(reason);
  },
  onEvent: receive,
  onLog: message => ui.log(message),
});

const access = () => lab.gates({ hardwareOff, camera: cameraState === 'Disponible' && !document.hidden,
  calibration: Boolean(calibration) && !calibrating });
const adapter = {
  eligible: () => access().operate,
  blockReason: operationBlocker,
  canStop: () => access().stop,
  resolve: code => lab.catalog?.get(code),
  async send(code, isCurrent, generation) {
    const command = this.resolve(code);
    if (!command || code === 64 || !(code === 0 ? this.canStop() : this.eligible())) {
      throw new Error('Se perdió la autorización de envío.');
    }
    const observation = { correlation: new Correlation(command, TEST_VEHICLE), isCurrent, code, generation, outcome: 'pending' };
    reading = observation;
    ui.text('correlation', 'En espera de REST y WSS.');
    try {
      const result = await lab.apiClient.sendCommand(lab.session.token, TEST_VEHICLE, command);
      if (isCurrent()) {
        observation.outcome = 'accepted';
        observation.correlation.accept(result, performance.now());
        showCorrelation(observation);
        setTimeout(() => showCorrelation(observation, true), 5000);
      }
      return result;
    } catch (error) {
      if (isCurrent()) {
        observation.outcome = 'uncertain';
        ui.text('correlation', 'Recepción correlacionada sin confirmar.');
      }
      if (error.status === 404 && code === 0) lab.catalogReady = false;
      throw error;
    }
  },
};

const controller = new CommandController({
  adapter,
  onChange: state => { lastControl = state; refreshUi(); },
  onNotice: ({ code, phase, message }) => {
    if (phase === 'local') twin('simular', { code });
    if (['sending','stopRequested'].includes(phase)) ui.text('requested', label(code));
    if (phase === 'local' || phase === 'unavailable' || phase === 'ignored') {
      ui.text('requested', label(code) + ' · ' + (phase === 'local' ? 'Local' : 'Sin envío'));
    }
    if (['sending','accepted','error','stopRequested','stopUnconfirmed','stopUnavailable'].includes(phase)) {
      ui.text('http-result', message);
      if (phase === 'accepted' && reading) showCorrelation(reading);
    } else if (phase === 'local' || phase === 'unavailable') {
      ui.text('http-result', 'Sin solicitud HTTP.');
      ui.text('correlation', '—');
      reading = null;
    }
    const detail = phase === 'unavailable' && code === 64
      ? 'Para ejecutar DEMO original en el vehículo, usa Abrir control físico.' : message;
    ui.log(label(code) + ' · ' + detail, phase !== 'local' || code === 0);
  },
});

const tracker = new HandTracker({
  video,
  onFrame(hands, aspect, now, stalledSince, frameTiming) {
    const sourceMirrored = ui.get('source-mirror').checked;
    const retainLights = strictLightAt !== null && now - strictLightAt <= CONFIG.lightsHoldMs;
    let result = analyzeHands(hands, { aspect, calibration, sourceMirrored,
      previous: previousDirection, previousPreview: previousRightPreview, retainLights });
    if (result.code !== 16) strictLightAt = null;
    else if (result.evidence !== 'compatible') strictLightAt = now;
    if (stalledSince !== undefined) {
      result.since = stalledSince;
      armWindow?.noteMissingFrame();
    } else {
      rightPreviewFrame = result.rightCode !== null && frameTiming
        ? { code:result.rightCode, sampledAt:frameTiming.sampledAt } : null;
      armWindow?.record(result.kind, frameTiming);
    }
    lastFrame = hands;
    lastAnalysis = result;
    if (calibrating) {
      calibration = calibrator.update(hands, aspect, now);
      if (calibration) {
        calibrating = false;
        ui.text('calibration-hint', 'Calibración válida. Mantén ambas manos dentro del cuadro.');
        ui.log('Calibración anatómica y direccional completada.');
        result = analyzeHands(hands, { aspect, calibration, sourceMirrored });
        lastAnalysis = result;
        refreshUi();
      } else renderCalibration(now);
    } else {
      controller.update(result, now, { frame:frameTiming, stalled:stalledSince !== undefined });
    }
    previousDirection = result.kind === 'direction' ? result.code : null;
    previousRightPreview = result.rightCode;
    renderCandidate();
    const operation = renderOperation();
    ui.frame(result, hands, video, displayFlip());
    updateDiagnostics(now, false, operation);
    if (armWindow && frameTiming && stalledSince === undefined && performance.now() >= armWindow.deadline) tickArming();
  },
  onError() { closeCamera('Error durante la inferencia.', true); },
});

function renderCalibration(now) {
  const { step, total, validSamples, requiredSamples, progress, message } = calibrator.status;
  const instruction = (step + 1) + ' de ' + total + ' · ' + STEPS[step] + ' ' + message;
  if (now - lastCaptureRender < 150 && instruction === lastCaptureMessage) return;
  lastCaptureRender = now;
  lastCaptureMessage = instruction;
  ui.text('calibration-hint', instruction);
  const percent = Math.floor(progress * 100);
  ui.get('calibration-progress').value = percent;
  ui.text('calibration-samples', validSamples + ' muestras válidas · mínimo ' + requiredSamples + ' · ' + percent + ' %');
}

function renderCandidate() {
  if (calibrating && lastAnalysis) {
    if (lastAnalysis.kind === 'stop') {
      ui.text('candidate', 'DETENER (previsualización)');
      return;
    }
    const codes = [lastAnalysis.rightCode, lastAnalysis.auxiliary].filter(code => code != null);
    const suggestions = codes.map(label);
    if (lastAnalysis.bySide.Right?.fist || lastAnalysis.bySide.Left?.fist) suggestions.push('Puño');
    ui.text('candidate', suggestions.length ? suggestions.join(' · ') + ' (previsualización)' : '—');
    return;
  }
  const code = lastAnalysis?.code ?? null;
  const pending = { lost: 'Seguimiento incompleto', ambiguous: 'Indefinido', conflict: 'Conflicto entre manos' };
  const candidate = code === null ? pending[lastAnalysis?.kind] ?? '—' : label(code);
  ui.text('candidate', lastAnalysis?.evidence === 'compatible' ? candidate + ' · compatible' : candidate);
}

function renderOperation() {
  const result = lastAnalysis;
  const code = result?.rightCode ?? null;
  const previewAge = rightPreviewFrame ? performance.now() - rightPreviewFrame.sampledAt : Infinity;
  const pendingPreview = result?.since !== undefined && previewAge >= 0 &&
    previewAge <= CONFIG.armingFrameAgeMs ? rightPreviewFrame.code : null;
  const right = result?.bySide.Right;
  const { state, stable, candidate } = lastControl ?? {};
  const running = ['LOCAL','ARMADO','ENVIANDO'].includes(state);
  const confirmedDirection = running && !calibrating && result?.kind === 'direction' && stable === code;
  ui.text('right-preview', code !== null ? label(code) + ' · postura válida' :
    pendingPreview !== null ? label(pendingPreview) + ' · última vista previa, esperando fotograma' :
    right?.fist ? 'Puño neutral' : right?.reason ?? '—');
  let status = '—';
  if (result) {
    if (calibrating) status = 'Calibración · vista previa';
    else if (state === 'PAUSADO') status = 'Bloqueada · pausa por gesto ambiguo';
    else if (!running) status = 'Bloqueada · ' + (state === 'ERROR' ? 'error' : 'desarmada');
    else if (result.kind === 'lost') status = (stable === 0 ? 'DETENER' : 'Bloqueada') +
      ' · seguimiento incompleto';
    else if (result.evidence === 'compatible') status = 'LUCES · lectura compatible en pausa';
    else if (stable === 0 && candidate == null && result.code !== null && result.code !== 0) {
      status = 'DETENER · operación en pausa';
    }
    else if (result.code !== null) status = label(result.code) +
      (stable === result.code ? ' · confirmado' : ' · candidato sin confirmar');
    else status = 'Bloqueada · ' + (result.kind === 'conflict' ? 'conflicto' : 'gesto ambiguo');
  }
  ui.renderCompass(code ?? pendingPreview, confirmedDirection, result?.kind === 'stop');
  ui.text('combined-state', status);
  return status;
}

function operationBlocker() {
  if (!pageAllowed) return 'Abre la aplicación en GitHub Pages.';
  if (access().operate) return '';
  if (document.hidden) return 'La página dejó de estar visible.';
  if (!navigator.onLine) return 'Se perdió la conexión de red.';
  if (lab.closing || (lab.session && Date.parse(lab.session.vence) <= Date.now())) {
    return 'La sesión se está cerrando o caducó.';
  }
  if (lab.session?.rol !== 'usuario' || lab.busy) return 'Se requiere una sesión de comprador válida.';
  if (lab.api !== 'Disponible') return 'API no disponible.';
  if (lab.ws !== 'Disponible') return 'Canal WSS desconectado.';
  if (cameraState !== 'Disponible') return 'La cámara dejó de estar disponible.';
  if (!calibration || calibrating) return 'Se requiere una calibración válida.';
  if (!hardwareOff) return 'Confirma que todo el hardware está desconectado.';
  if (lab.unit?.id_vehiculo !== TEST_VEHICLE || !lab.unit.activo) return 'La unidad 1 debe estar activa y autorizada.';
  if (!safeDispatch(lab.dispatch, lab.checkedAt, Date.now())) {
    return !lab.checkedAt || Date.now() - lab.checkedAt > CONFIG.dispatchFreshMs
      ? 'El despacho está desactualizado.' : 'El despacho dejó de ser seguro.';
  }
  return 'El catálogo de comandos debe estar vigente e incluir DETENER.';
}

function armingBlocker() {
  return lastControl?.remote || lastControl?.pause || lastControl?.busy
    ? 'Hay una operación remota en curso.' : operationBlocker();
}

function renderRemoteControls(blocker = armingBlocker()) {
  const remote = !!lastControl?.remote;
  const pause = lastControl?.pause;
  const preparing = armWindow !== null;
  const feedback = armFeedback || (!preparing && lastControl?.disarmReason) || '';
  const connectionError = pageAllowed && (lab.api === 'No disponible' || !navigator.onLine ||
    (lab.unit?.activo && ['Desconectado','Reconectando','Error'].includes(lab.ws)));
  ui.text('mode', preparing ? 'Preparando envío' : pause ? 'Control en pausa por gesto ambiguo' :
    remote ? 'Envío remoto habilitado' :
    connectionError ? 'Error de conexión' : feedback || lastControl?.state === 'ERROR'
      ? 'Envío deshabilitado' : 'Modo local');
  ui.text('arm-feedback', feedback);
  ui.get('enable').hidden = preparing || remote || !!pause;
  ui.get('enable').disabled = preparing || remote || !!pause || !!blocker;
  ui.get('disable').hidden = !remote && !pause;
  ui.get('disable').disabled = !remote && !pause;
  ui.get('cancel-arm').hidden = !preparing;
  ui.get('arm-countdown').hidden = !preparing;
  ui.get('pause-countdown').hidden = !pause;
  if (pause) {
    ui.text('pause-instruction',pause.awaitingStop
      ? 'Esperando confirmación HTTP/WSS de DETENER. Después, mantén ambos puños durante 1 segundo.'
      : 'DETENER aceptado por HTTP con evento WSS compatible. Mantén ambos puños durante 1 segundo para reanudar.');
    ui.text('pause-time',Math.ceil(pause.remainingMs/1000) + ' s');
    const progress = ui.get('pause-progress');
    progress.max = CONFIG.resumeFistsMs;
    progress.value = Math.min(pause.elapsedMs,CONFIG.resumeFistsMs);
  }
}

function clearArming() {
  clearTimeout(armTimer);
  armWindow = null;
  return document.activeElement === ui.get('cancel-arm');
}

function restoreArmingFocus() {
  const target = lastControl?.remote ? 'disable' : ui.get('enable').disabled ? 'mode' : 'enable';
  ui.get(target).focus({ preventScroll:true });
}

function cancelArming(reason) {
  if (!armWindow) return;
  const restoreFocus = clearArming();
  armFeedback = 'Preparación cancelada. ' + reason;
  renderRemoteControls();
  if (restoreFocus) restoreArmingFocus();
}

function tickArming() {
  clearTimeout(armTimer);
  if (!armWindow) return;
  const blocker = armingBlocker();
  if (blocker) { cancelArming(blocker); return; }
  const now = performance.now();
  if (now >= armWindow.expiresAt) {
    cancelArming(armWindow.failureReason());
    return;
  }
  if (!armWindow.hasRecentFists(now)) {
    const confirming = now >= armWindow.deadline;
    const remaining = confirming ? armWindow.expiresAt - now : armWindow.remaining(now);
    const duration = confirming ? CONFIG.armingConfirmMs : CONFIG.armingMs;
    ui.text('arm-instruction', confirming
      ? 'Confirmando ambos puños. Mantén la posición.' : 'Coloca ambos puños frente a la cámara.');
    ui.text('arm-time', Math.ceil(remaining / 1000) + ' s');
    const progress = ui.get('arm-progress');
    progress.max = duration;
    progress.value = duration - remaining;
    armTimer = setTimeout(tickArming, Math.min(50, remaining));
    return;
  }
  const restoreFocus = clearArming();
  if (controller.arm({ fistsAlreadyObserved:true })) ui.log('Envío remoto habilitado manualmente.', true);
  else armFeedback = 'Preparación cancelada. Cambió una condición de habilitación.';
  renderRemoteControls();
  if (restoreFocus) restoreArmingFocus();
}

function refreshUi() {
  const { state = 'DESARMADO', remote, stable, busy } = lastControl ?? {};
  ui.text('security-state', state);
  renderCandidate();
  ui.text('stable', label(stable));
  ui.service('camera-state', cameraState);
  ui.service('api-state', lab.api);
  ui.text('api-detail', lab.apiDetail);
  ui.service('rds-state', lab.database);
  ui.text('rds-detail', lab.databaseDetail);
  ui.service('wss-state', lab.ws);
  const dispatch = lab.dispatch;
  const since = lab.checkedAt == null ? Infinity : Date.now() - lab.checkedAt;
  ui.text('dispatch', since > CONFIG.dispatchFreshMs || !dispatch
    ? 'Despacho sin verificar o desactualizado.' : 'Despacho · ' + dispatch.estado.replaceAll('_', ' ') + '.');
  ui.text('session', lab.session ? 'Comprador · ' + lab.session.nombre : 'Sesión sin iniciar.');
  ui.text('auth-status', lab.authMessage);
  ui.text('unit', lab.unit ? 'Unidad ' + lab.unit.id_vehiculo + ' · RC-IOT-001 · ' + lab.unit.nombre +
    (lab.unit.modelo ? ' · ' + lab.unit.modelo : '') : 'Unidad autorizada pendiente.');
  ui.get('hardware').disabled = !pageAllowed || !lab.session;
  ui.get('sign-in').disabled = !pageAllowed || !!lab.session || !!lab.busy;
  ui.get('sign-out').disabled = !lab.session || !!lab.closing;
  renderOperation();
  const blocker = armingBlocker();
  if (armWindow && blocker) cancelArming(blocker);
  else renderRemoteControls(blocker);
  ui.get('close-camera').disabled = !['Disponible','Iniciando'].includes(cameraState);
  ui.get('start-camera').disabled = ['Disponible','Iniciando'].includes(cameraState);
  ui.get('calibrate').disabled = cameraState !== 'Disponible';
  ui.get('calibration-capture').hidden = !calibrating;
  ui.text('calibrate', calibration || calibrating ? 'Repetir calibración' : 'Calibrar');
  diagnostics.allowCapture(cameraState === 'Disponible' && state === 'LOCAL' && !remote && !busy && !calibrating);
  ui.text('remote-hint', !pageAllowed ? 'El envío remoto requiere el origen autorizado de GitHub Pages.' :
    'Requiere sesión, cámara calibrada, catálogo con DETENER, WSS y despacho seguro reciente.');
}

function showCorrelation(observation, end = false) {
  if (reading !== observation || !observation.isCurrent()) return;
  const { status, event } = observation.correlation.result();
  const descriptions = {
    compatible: 'Evento compatible · ' + (event?.id_evento.slice(0, 8) ?? ''),
    ambiguous: 'Coincidencia ambigua. Origen de la orden sin confirmar.',
    pending: end ? 'Sin evento compatible en 5 s.' : 'En espera de evento compatible.',
  };
  if (observation.outcome === 'accepted') {
    ui.text('correlation', descriptions[status]);
    if (observation.code === 0 && status === 'compatible') {
      ui.text('http-result', 'DETENER aceptado por HTTP. Evento WSS compatible.');
    } else if (observation.code === 0 && (status === 'ambiguous' || end)) {
      ui.text('http-result', 'DETENER aceptado por HTTP. Evento WSS sin confirmar.');
    }
    if (observation.code === 0) controller.observePauseStop(observation.generation,status,end);
  }
}

function receive(event) {
  twin('evento', event);
  if (event.tipo_evento === 'ack_dispositivo' || event.tipo_evento === 'despachado') return;
  const name = event.tipo_evento === 'estado_actual' ? 'Estado inicial' : event.comando;
  const details = event.tipo_evento === 'movimiento'
    ? name + ' · código ' + event.codigo + ' · ID ' + event.id_comando : name;
  ui.text('ws-event', details);
  ui.log('WSS · ' + details + '.');
  if (reading?.isCurrent()) {
    reading.correlation.observe(event, performance.now());
    showCorrelation(reading);
  }
}

async function startCamera() {
  const generation = ++cameraGeneration;
  cameraState = 'Iniciando';
  refreshUi();
  try {
    if (!await camera.start(() => closeCamera('La cámara perdió la señal.', true)) || generation !== cameraGeneration) return;
    if (!await tracker.start() || generation !== cameraGeneration) return;
    cameraState = 'Disponible';
    video.dataset.live = '';
    ui.get('standby').hidden = true;
    controller.start();
    ui.log('Cámara y detector disponibles. Modo local.');
  } catch (error) {
    if (generation !== cameraGeneration) return;
    const message = error.name === 'NotAllowedError' ? 'Permiso de cámara denegado.' :
      error.name === 'NotFoundError' ? 'No se encontró una cámara.' : 'No se pudo iniciar la cámara o MediaPipe.';
    closeCamera(message, true);
  }
}

function closeCamera(reason = 'Cámara cerrada.', error = false) {
  cameraGeneration++;
  tracker.stop();
  camera.stop();
  delete video.dataset.live;
  ui.get('standby').hidden = false;
  cameraState = error ? 'Error' : 'Desconectado';
  cancelArming(reason);
  calibration = null;
  calibrating = false;
  lastFrame = [];
  lastAnalysis = null;
  strictLightAt = null;
  previousDirection = previousRightPreview = rightPreviewFrame = null;
  controller.close(reason, error);
  ui.frame(analyzeHands([]), lastFrame, video, false);
  updateDiagnostics(performance.now(), true);
  ui.text('calibration-hint', reason + ' Calibra después de iniciar la cámara.');
  ui.log(reason, true);
  refreshUi();
}

ui.get('start-camera').addEventListener('click', startCamera);
ui.get('close-camera').addEventListener('click', () => closeCamera());
function startCalibration() {
  cancelArming('Se invalidó la calibración.');
  controller.disable('Se invalidó la calibración.');
  controller.start();
  calibration = null;
  calibrating = true;
  strictLightAt = null;
  previousDirection = previousRightPreview = rightPreviewFrame = null;
  lastAnalysis = null;
  calibrator.reset({ sourceMirrored: ui.get('source-mirror').checked });
  lastCaptureRender = -Infinity;
  lastCaptureMessage = null;
  const now = performance.now();
  renderCalibration(now);
  updateDiagnostics(now, true);
  refreshUi();
}

function displayFlip() {
  return displayFlipsCamera(ui.get('mirror').checked, ui.get('source-mirror').checked);
}

function updateDiagnostics(now, force = false, operation) {
  diagnostics.update(lastAnalysis, calibrating || !lastAnalysis ? null : controller.gestureStatus(),
    calibrating || calibration ? calibrator.status : null, now, force, {
      mirror: ui.get('mirror').checked, sourceMirrored: ui.get('source-mirror').checked, calibration, operation,
    });
}

function applyMirror() {
  const flip = displayFlip();
  ui.get('viewport').classList.toggle('mirrored', flip);
  if (lastAnalysis) ui.frame(lastAnalysis, lastFrame, video, flip);
  updateDiagnostics(performance.now(), true);
}

ui.get('calibrate').addEventListener('click', startCalibration);
ui.get('mirror').addEventListener('change', applyMirror);
ui.get('source-mirror').addEventListener('change', () => {
  if (cameraState === 'Disponible') startCalibration();
  else calibration = null;
  applyMirror();
});
ui.get('stop').addEventListener('click', () => {
  cancelArming('Se pulsó DETENER.');
  controller.stop();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.repeat) {
    event.preventDefault();
    cancelArming('Se pulsó Esc.');
    controller.stop('DETENER por teclado.');
  }
});
ui.get('enable').addEventListener('click', () => {
  if (armWindow || armingBlocker()) return;
  armFeedback = '';
  armWindow = new ArmingWindow(performance.now());
  renderRemoteControls();
  ui.get('cancel-arm').focus({ preventScroll:true });
  tickArming();
});
ui.get('cancel-arm').addEventListener('click', () => cancelArming('El operador canceló la cuenta regresiva.'));
ui.get('disable').addEventListener('click', () => {
  controller.disable();
  restoreArmingFocus();
});
ui.get('hardware').addEventListener('change', event => {
  hardwareOff = event.target.checked;
  if (!hardwareOff) {
    cancelArming('Confirmación de hardware retirada.');
    controller.fail('Confirmación de hardware retirada.');
  }
  refreshUi();
});
ui.get('login').addEventListener('submit', async event => {
  event.preventDefault();
  if (!pageAllowed || lab.busy || lab.session || !event.currentTarget.reportValidity()) return;
  const password = ui.get('password');
  const operation = lab.login(ui.get('email').value.trim(), password.value);
  password.value = '';
  await operation;
});
ui.get('sign-out').addEventListener('click', async () => {
  cancelArming('Se cerró la sesión.');
  try {
    await lab.logout(async () => { controller.disable('Se cerró la sesión.'); await controller.settled(); });
  } catch { ui.log('Revocación HTTP sin confirmar. La sesión local se retiró.', true); }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelArming('La página dejó de estar visible.');
    diagnostics.cancelCapture();
    controller.fail('Página oculta.');
  } else { lab.expiry(); void lab.refreshDispatch(); }
});
window.addEventListener('pagehide', () => {
  if (cameraState === 'Disponible' || cameraState === 'Iniciando') closeCamera('Página cerrada.');
});
window.addEventListener('offline', () => lab.offline());
window.addEventListener('online', () => { void lab.checkHealth(); void lab.refreshDispatch(); });
if (pageAllowed) {
  void lab.checkHealth();
  setInterval(() => void lab.checkHealth(), CONFIG.healthPollMs);
  setInterval(() => { if (!document.hidden) void lab.refreshDispatch(); }, CONFIG.dispatchPollMs);
  setInterval(() => {
    lab.expiry();
    if (controller.pause) controller.tickPause();
    if (lastControl?.remote && !access().operate) controller.fail(operationBlocker() || 'Se perdió una condición de habilitación.');
    refreshUi();
  }, 250);
}
refreshUi();
