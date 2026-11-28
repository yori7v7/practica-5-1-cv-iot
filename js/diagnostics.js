import { COMMANDS, DIRECTIONS } from './config.js';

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
      (i === 0 ? thumbDetails[hand?.thumbState] ?? '' : '')]),
    ['Gesto candidato', actual === null && hand?.fist ? 'Puño' : commandLabel(actual)],
    ['Gesto estable', commandLabel(stable)],
    ['Motivo de rechazo', rejection],
    ['Estabilidad acumulada', analysis?.kind === 'stop' ? '0 ms · DETENER inmediato' :
      hasAction ? fixed(control.elapsedMs, 0, ' ms') : '—'],
  ];
  if (side === 'Right') {
    const index = DIRECTIONS.findIndex(([code]) => code === actual);
    rows.push(['Ángulo del índice', fixed(analysis?.degrees, 1, '°')],
      ['Sector direccional', index >= 0 ? DIRECTIONS[index][1] + ' · ' + index * 45 + '°' : '—'],
      ['Longitud proyectada / palma', fixed(hand?.projected)]);
  } else {
    rows.push(['Separación pulgar–índice', fixed(hand?.lSpread, 1, '°')],
      ['Separación índice–medio', fixed(hand?.vSpread, 1, '°')],
      ['Distancia pulgar–índice / palma', fixed(hand?.pinch)]);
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
        ui.get('diag-copy-fallback').hidden = true;
        ui.get('diag-copy-fallback').value = '';
        ui.text('diag-copy-status', '');
      }
    });
    ui.get('copy-diagnostic').addEventListener('click', () => void this.copy());
  }

  update(analysis, control, calibration, now, force = false) {
    this.latest = { analysis, control, calibration };
    if (!this.ui.get('diagnostics').open) return;
    if (!force && now - this.lastRender < 150) return;
    this.lastRender = now;
    this.render();
  }

  snapshot() {
    const { analysis, control, calibration } = this.latest ?? {};
    const summary = analysis?.reason || 'Inicia la cámara para ver el diagnóstico.';
    const left = handRows(analysis, 'Left', control);
    const right = handRows(analysis, 'Right', control);
    return { summary, left, right, calibration: summarizeCalibration(calibration) };
  }

  render() {
    const { summary, left, right, calibration } = this.snapshot();
    this.ui.text('diag-summary', summary);
    this.ui.text('diag-calibration', calibration);
    for (const [side, rows] of [['Left', left], ['Right', right]]) {
      rows.forEach(([, text], i) => {
        const field = this.fields[side][i];
        if (field.textContent !== text) field.textContent = text;
      });
    }
  }

  async copy() {
    const { summary, left, right, calibration } = this.snapshot();
    // El reporte contiene sólo indicadores geométricos y mensajes de la interfaz.
    const describe = rows => rows.map(([name, value]) => name + ' = ' + value).join('\n');
    const report = ['IoT Vision Control · Diagnóstico de gestos', summary, calibration,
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
