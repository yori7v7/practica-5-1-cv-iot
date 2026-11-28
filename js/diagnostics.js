import { COMMANDS, CONFIG, DIRECTIONS } from './config.js';

const fingerNames = ['Pulgar', 'Índice', 'Medio', 'Anular', 'Meñique'];
const postures = { ext: 'Extendido', flex: 'Flexionado', '?': 'Ambiguo' };
const thumbDetails = {
  extended: '', tucked: ' · recogido', across: ' · sobre el puño',
  pinch: ' · en contacto con el índice', ambiguous: '',
};
const laterality = { Right: 'Derecha', Left: 'Izquierda' };
const commandOnSide = (code, side) => code === 0 ||
  (side === 'Right' ? DIRECTIONS.some(([direction]) => direction === code) : [16,32,64,128].includes(code));
const commandLabel = code => COMMANDS[code] ?? '—';
const fixed = (value, places = 2, unit = '') => Number.isFinite(value) ? value.toFixed(places) + unit : '—';
const vector = values => values ? '(' + values.map(value => fixed(value)).join(', ') + ')' : '—';
const checked = value => value === true ? 'Sí' : value === false ? 'No' : '—';

function rightGeometry(analysis) {
  const right = analysis?.bySide.Right;
  const detection = analysis?.detections.find(item => item.side === 'Right');
  return { shape: right?.directional ?? detection?.directional, view: right?.view ?? detection?.view };
}

function handRows(analysis, side, control) {
  const hand = analysis?.bySide?.[side];
  const detection = analysis?.detections?.find(item => item.side === side) ??
    analysis?.detections?.find(item => item.side == null && item.label === side);
  const raw = hand?.hand.label ?? detection?.label;
  const score = hand?.hand.score ?? detection?.score;
  const actual = hand?.candidate ?? (side === 'Right' ? analysis?.rightCode : analysis?.auxiliary) ?? null;
  const hasAction = commandOnSide(control?.candidate, side);
  const stable = commandOnSide(control?.stable, side) ? control.stable : null;
  const reason = hand?.reason ?? detection?.reason ?? 'Sin mano válida en este lado.';
  const rejection = actual !== null || hand?.fist ? (analysis?.code === null ? analysis?.reason ?? reason : '—') : reason;
  const rows = [
    ['Lateralidad detectada', laterality[raw] ?? '—'],
    ['Puntuación de lateralidad', fixed(score)],
    ...fingerNames.map((name, i) => [name, (postures[hand?.posture[i]] ?? '—') +
      (i === 0 && hand?.fist && hand.thumbState === 'ambiguous' ? ' · compacto para puño' :
        i === 0 ? thumbDetails[hand?.thumbState] ?? '' : '')]),
    ['Gesto candidato', actual === null && hand?.fist ? 'Puño' : commandLabel(actual)],
    ['Gesto estable', commandLabel(stable)],
    ['Motivo de rechazo', rejection],
    ['Estabilidad acumulada', analysis?.kind === 'stop' ? '0 ms · DETENER inmediato' :
      hasAction ? fixed(control.elapsedMs, 0, ' ms') + (analysis.evidence === 'compatible' ? ' · en pausa' : '') : '—'],
  ];
  if (side === 'Right') {
    const { shape, view } = rightGeometry(analysis);
    const index = DIRECTIONS.findIndex(([code]) => code === analysis?.angularSector);
    rows.push(['Vector original (palmas)', vector(view?.rawIndex)],
      ['Vector del operador (palmas)', vector(view?.operatorIndex)],
      ['Ángulo original (5→8)', fixed(view?.raw, 1, '°')],
      ['Ángulo en ejes del operador', fixed(analysis?.operatorAngle, 1, '°')],
      ['Ángulo corregido', fixed(analysis?.degrees, 1, '°')],
      ['Sector direccional', index >= 0 ? DIRECTIONS[index][1] + ' · ' + index * 45 + '°' : '—'],
      ['Longitud proyectada / palma', fixed(view?.projected)],
      ['Postura direccional', shape?.valid ? 'Válida' : shape?.reason ?? '—'],
      ['Fuente anatómica', shape?.source ?? '—'],
      ...fingerNames.map((name, i) => {
        const finger = shape?.fingers[i];
        return [name + ' · postura direccional', finger ? finger.state + ' · cuerda/cadena ' +
          fixed(finger.ratio) + ' · avance/palma ' + fixed(finger.advance) : '—'];
      }));
  } else {
    const ok = hand?.ok;
    const lights = hand?.lights;
    rows.push(['Separación pulgar–índice', fixed(hand?.lSpread, 1, '°')],
      ['Separación índice–medio', fixed(hand?.vSpread, 1, '°')],
      ['Distancia pulgar–índice / palma', fixed(hand?.pinch)],
      ['Distancia proyectada / palma', fixed(hand?.pinchImage)],
      ['OK · Cercanía 3D', checked(ok?.proximity3D)],
      ['OK · Cercanía en pantalla', checked(ok?.proximity2D)],
      ['OK · Curvatura', checked(ok?.curve)],
      ['OK · Convergencia', checked(ok?.convergence)],
      ['OK · Medio, anular y meñique', ok?.outer.map(checked).join(' / ') ?? '—'],
      ['L · Pulgar / índice extendidos', lights ? [lights.thumb, lights.index].map(checked).join(' / ') : '—'],
      ['L · Medio, anular y meñique cerrados', lights?.folded.map(checked).join(' / ') ?? '—'],
      ['L · Separación angular', checked(lights?.separation)],
      ['L · Retención breve activa', checked(hand ? !!hand.lightsRetained : undefined)],
      ['Palma abierta · Resultado', hand?.openReason ?? '—']);
  }
  return rows;
}

function summarizeCalibration(calibration) {
  if (!calibration) return 'Calibración sin iniciar.';
  if (calibration.complete) return 'Calibración completada.';
  return 'Calibración · Paso ' + (calibration.step + 1) + ' de ' + calibration.total +
    ' · ' + calibration.validSamples + ' muestras válidas · ' + Math.floor(calibration.progress * 100) +
    ' %. ' + calibration.message;
}

function summarizeCoordinates(context) {
  const { mirror = true, sourceMirrored = false, calibration } = context ?? {};
  const sign = calibration?.axisSign ?? (sourceMirrored ? 1 : -1);
  const refs = calibration?.references;
  return 'Vista espejo = ' + checked(mirror) + ' · Origen espejado = ' + checked(sourceMirrored) +
    ' · Signo X del operador = ' + sign + ' · Corrección angular = ' + fixed(calibration?.angleOffset, 1, '°') +
    ' · Referencia arriba/derecha (cámara) = ' + fixed(refs?.rawUp, 1, '°') + ' / ' +
    fixed(refs?.rawRight, 1, '°');
}

const totals = values => {
  const counts = new Map();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};
const distribution = data => data.map(([name, count]) => name + ' (' + count + ')').join(', ') || '—';
const range = (samples, key, digits = 2, unit = '') => {
  const values = samples.map(sample => sample[key]).filter(Number.isFinite);
  return values.length ? fixed(Math.min(...values), digits, unit) + ' a ' + fixed(Math.max(...values), digits, unit) : '—';
};

function circularRange(samples, key) {
  const values = samples.map(sample => sample[key]).filter(Number.isFinite).sort((a, b) => a - b);
  if (values.length < 2) return range(samples, key, 1, '°');
  let longest = -1, end = 0;
  for (let i = 0; i < values.length; i++) {
    const gap = i === values.length - 1 ? values[0] + 360 - values[i] : values[i + 1] - values[i];
    if (gap > longest) { longest = gap; end = i; }
  }
  const start = (end + 1) % values.length;
  return fixed(values[start], 1, '°') + ' a ' + fixed(values[end], 1, '°') + (start > end ? ' pasando por 0°' : '');
}

function measurement(analysis, control, operation) {
  const { Right: right, Left: left } = analysis.bySide;
  const { shape, view } = rightGeometry(analysis);
  const names = { ambiguous: 'AMBIGUO', lost: 'SIN SEGUIMIENTO COMPLETO', conflict: 'CONFLICTO' };
  const candidate = analysis.code === null ? names[analysis.kind] : commandLabel(analysis.code);
  const stable = control?.stable == null ? null : commandLabel(control.stable);
  return {
    candidate, stable,
    rightIndividual: analysis.rightCode === null ? 'SIN CANDIDATO' : commandLabel(analysis.rightCode),
    sector: analysis.angularSector === null ? null : commandLabel(analysis.angularSector),
    outcome: operation,
    source: shape?.source,
    rightMeasures: shape?.fingers.map(finger => finger && ({
      state: finger.state, ratio: finger.ratio, advance: finger.advance, depth: finger.depth,
      mcp: finger.mcp, joint: finger.minimumJoint, palmDistance: finger.palmDistance,
    })),
    left: left?.posture.map((state, i) => postures[state] + (i === 0 ? thumbDetails[left.thumbState] ?? '' : '')),
    right: right?.posture.map((state, i) => postures[state] + (i === 0 ? thumbDetails[right.thumbState] ?? '' : '')),
    rawAngle: view?.raw, operatorAngle: analysis.operatorAngle, degrees: analysis.degrees, projected: view?.projected,
    pinch: left?.pinch, pinchImage: left?.pinchImage, lSpread: left?.lSpread, vSpread: left?.vSpread,
    rightRejection: right?.fist ? null : shape?.reason ?? (analysis.rightCode === null ? view?.reason : null),
    rejections: [...new Set([analysis.reason, left?.reason, right?.reason].filter(text => text && text !== 'Puño neutral.'))],
  };
}

function captureReport(samples, context) {
  const candidates = totals(samples.map(sample => sample.candidate));
  const preview = totals(samples.map(sample => sample.rightIndividual));
  const sectors = totals(samples.map(sample => sample.sector));
  const fingerSummary = key => fingerNames.map((name, i) =>
    name + ' = ' + distribution(totals(samples.map(sample => sample[key]?.[i])))).join('\n');
  const compactness = fingerNames.map((name,i) => {
    const readings = samples.map(sample => sample.rightMeasures?.[i]).filter(Boolean);
    return name + ' = ' + distribution(totals(readings.map(m => m.state))) +
      ' | cuerda/cadena ' + range(readings,'ratio') + ' | avance/palma ' + range(readings,'advance') +
      ' | profundidad/palma ' + range(readings,'depth') + ' | distancia a palma ' + range(readings,'palmDistance') +
      ' | inclinación MCP ' + range(readings,'mcp',1,'°') + ' | articulación mínima ' + range(readings,'joint',1,'°');
  }).join('\n');
  return [
    'IoT Vision Control · Captura local de gesto',
    summarizeCoordinates(context),
    'Muestras = ' + samples.length,
    'Candidato predominante = ' + (candidates[0]?.[0] ?? '—'),
    'Distribución de candidatos = ' + distribution(candidates),
    'Candidato individual derecho predominante = ' + (preview[0]?.[0] ?? '—'),
    'Distribución individual derecha = ' + distribution(preview),
    'Sector angular predominante = ' + (sectors[0]?.[0] ?? '—'),
    'Fuentes anatómicas = ' + distribution(totals(samples.map(sample => sample.source))),
    'Resultado operativo combinado = ' + distribution(totals(samples.map(sample => sample.outcome))),
    'Gesto estable = ' + (samples.at(-1)?.stable ?? '—'),
    'Izquierda\n' + fingerSummary('left'),
    'Derecha\n' + fingerSummary('right'),
    'Compactación direccional derecha\n' + compactness,
    'Ángulo original = ' + circularRange(samples, 'rawAngle'),
    'Ángulo en ejes del operador = ' + circularRange(samples, 'operatorAngle'),
    'Ángulo corregido = ' + circularRange(samples, 'degrees'),
    'Proyección / palma = ' + range(samples, 'projected'),
    'Pinza 3D / palma = ' + range(samples, 'pinch'),
    'Pinza proyectada / palma = ' + range(samples, 'pinchImage'),
    'Separación pulgar–índice = ' + range(samples, 'lSpread', 1, '°'),
    'Separación índice–medio = ' + range(samples, 'vSpread', 1, '°'),
    'Rechazo individual derecho = ' + distribution(totals(samples.map(sample => sample.rightRejection)).slice(0, 5)),
    'Motivos de rechazo = ' + distribution(totals(samples.flatMap(sample => sample.rejections)).slice(0, 5)),
  ].join('\n\n');
}

export class Diagnostics {
  constructor(ui, write = text => navigator.clipboard.writeText(text)) {
    this.ui = ui;
    this.write = write;
    this.lastRender = -Infinity;
    this.fields = {};
    for (const [side, id] of [['Left','diag-left'],['Right','diag-right']]) {
      this.fields[side] = handRows(null, side, null).map(([name]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const value = document.createElement('dd');
        term.textContent = name;
        row.append(term, value);
        ui.get(id).append(row);
        return value;
      });
    }
    ui.get('diagnostics').addEventListener('toggle', () => {
      if (ui.get('diagnostics').open) this.render();
      else {
        this.cancelCapture();
        ui.get('diag-copy-fallback').hidden = true;
        ui.get('diag-copy-fallback').value = '';
        ui.text('diag-copy-status', '');
      }
    });
    ui.get('copy-diagnostic').addEventListener('click', () => void this.copy());
    ui.get('copy-capture').addEventListener('click', () => void this.copy(this.report));
    ui.get('capture-diagnostic').addEventListener('click', () => {
      if (this.capture) this.cancelCapture();
      else this.startCapture();
    });
  }

  update(analysis, control, calibration, now, force = false, context = null) {
    this.latest = { analysis, control, calibration, context };
    if (this.capture && analysis && !force) {
      const { start, end, samples } = this.capture;
      const at = performance.now();
      if (at >= start && at < end && samples.length < 120) {
        samples.push(measurement(analysis, control, context?.operation));
      }
    }
    if (!this.ui.get('diagnostics').open) return;
    if (!force && now - this.lastRender < 150) return;
    this.lastRender = now;
    this.render();
  }

  snapshot() {
    const { analysis, control, calibration, context } = this.latest ?? {};
    const summary = analysis?.reason ?? (analysis?.code != null ? 'Candidato · ' + commandLabel(analysis.code) :
      'Inicia la cámara para ver el diagnóstico.');
    const left = handRows(analysis, 'Left', control);
    const right = handRows(analysis, 'Right', control);
    return { summary, left, right, calibration: summarizeCalibration(calibration),
      coordinates: summarizeCoordinates(context) };
  }

  render() {
    const { summary, left, right, calibration, coordinates } = this.snapshot();
    this.ui.text('diag-summary', summary);
    this.ui.text('diag-calibration', calibration);
    this.ui.text('diag-coordinates', coordinates);
    for (const [side, rows] of [['Left', left], ['Right', right]]) {
      rows.forEach(([, text], i) => {
        const field = this.fields[side][i];
        if (field.textContent !== text) field.textContent = text;
      });
    }
  }

  allowCapture(ready) {
    this.captureAllowed = ready;
    this.ui.get('capture-diagnostic').disabled = !ready;
    if (!ready) this.cancelCapture();
  }

  startCapture() {
    if (!this.captureAllowed) return;
    this.report = null;
    this.ui.get('copy-capture').hidden = true;
    this.ui.get('diag-copy-fallback').hidden = true;
    this.ui.get('diag-copy-fallback').value = '';
    this.ui.text('diag-copy-status', '');
    const start = performance.now() + CONFIG.diagnosticDelayMs;
    this.capture = { start, end: start + CONFIG.diagnosticWindowMs, samples: [], context: this.latest?.context };
    this.ui.text('capture-diagnostic', 'Cancelar captura');
    this.captureTimer = setInterval(() => this.captureTick(), 100);
    this.captureTick();
  }

  captureTick() {
    if (!this.capture) return;
    const { start, end, samples, context } = this.capture;
    const now = performance.now();
    if (now >= end) {
      this.report = captureReport(samples, context);
      this.ui.get('copy-capture').hidden = false;
      this.cancelCapture(samples.length + ' muestras. Usa Copiar captura.');
      return;
    }
    this.ui.text('diag-capture-status', now < start ?
      'Coloca ambas manos, o sólo la derecha para vista previa · ' + Math.ceil((start - now) / 1000) + ' s' :
      'Mantén el gesto · ' + Math.ceil((end - now) / 1000) + ' s');
  }

  cancelCapture(message = 'Captura cancelada.') {
    if (!this.capture) return;
    clearInterval(this.captureTimer);
    this.capture = null;
    this.ui.text('capture-diagnostic', 'Capturar gesto');
    this.ui.text('diag-capture-status', message);
  }

  async copy(capturedReport) {
    const { summary, left, right, calibration, coordinates } = this.snapshot();
    // El reporte contiene sólo indicadores geométricos y mensajes de la interfaz.
    const describe = rows => rows.map(([name, value]) => name + ' = ' + value).join('\n');
    const report = capturedReport ?? ['IoT Vision Control · Diagnóstico de gestos', summary, calibration, coordinates,
      'Mano izquierda', describe(left), 'Mano derecha', describe(right)].join('\n\n');
    const fallback = this.ui.get('diag-copy-fallback');
    try {
      await this.write(report);
      fallback.hidden = true;
      fallback.value = '';
      this.ui.text('diag-copy-status', 'Diagnóstico copiado.');
    } catch {
      fallback.value = report;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      this.ui.text('diag-copy-status', 'Copia el texto seleccionado con Ctrl+C o con el menú del dispositivo.');
    }
  }
}
