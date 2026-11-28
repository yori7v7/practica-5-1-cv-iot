import { COMMANDS, CONFIG } from './config.js';

function transportFailure(code, error) {
  const command = COMMANDS[code].replaceAll('_', ' ');
  if (error.kind === 'timeout') return 'Timeout HTTP al enviar ' + command + '.';
  if (error.kind === 'network') return 'Error de comunicación al enviar ' + command + '.';
  if (error.kind === 'format') return 'Respuesta incompatible al enviar ' + command + '.';
  if (error.status) return 'Error HTTP ' + error.status + ' al enviar ' + command + '.';
  return 'Error al enviar ' + command + '.';
}

export class CommandController {
  constructor({ adapter, onChange = () => {}, onNotice = () => {}, config = CONFIG }) {
    Object.assign(this, { adapter, onChange, onNotice, config });
    this.state = 'DESARMADO';
    this.generation = 0;
    this.candidate = null;
    this.stable = null;
    this.remote = false;
    this.disarmReason = '';
    this.resetGestures();
  }

  resetGestures() {
    this.candidate = this.stable = this.issueKey = this.invalidSince = this.invalidKind = null;
    this.blocked = this.neutralSince = null;
    this.auxiliaryReady = true;
    this.fists = false;
  }

  start() {
    if (this.remote) return false;
    this.resetGestures();
    this.state = 'LOCAL';
    this.emit();
    return true;
  }

  arm({ fistsAlreadyObserved = false } = {}) {
    if (this.state === 'DESARMADO' || this.remote || this.flight || this.stopPending || !this.adapter.eligible()) return false;
    this.resetGestures();
    this.disarmReason = '';
    // Los puños que confirmaron el armado son la postura neutral en curso.
    if (fistsAlreadyObserved) {
      this.fists = true;
      this.stable = 0;
    }
    this.remote = true;
    this.state = 'ARMADO';
    this.emit();
    return true;
  }

  emit() { this.onChange({ state: this.state, remote: this.remote, candidate: this.candidate?.code ?? null,
    stable: this.stable, busy: !!(this.flight || this.stopPending), disarmReason: this.disarmReason }); }

  gestureStatus() {
    return {
      candidate: this.candidate?.code ?? null,
      stable: this.stable,
      elapsedMs: this.candidate?.elapsedMs ?? 0,
    };
  }

  fail(reason) {
    if (!this.remote) return false;
    this.halt(reason, 'ERROR');
    return true;
  }

  disable(reason = 'Envío deshabilitado manualmente.') {
    if (this.remote) this.halt(reason, 'LOCAL');
  }

  close(reason = 'Cámara cerrada.', error = false) {
    const state = error ? 'ERROR' : 'DESARMADO';
    if (this.remote) this.halt(reason, state);
    else {
      this.state = state;
      this.resetGestures();
      this.emit();
    }
  }

  stop(reason = 'DETENER manual.') {
    if (this.state === 'DESARMADO') {
      this.onNotice({ phase: 'local', code: 0, message: 'DETENER local. Cámara inactiva.' });
      return;
    }
    this.latchTransition();
    if (this.remote && this.lastStopAt !== undefined &&
        performance.now() - this.lastStopAt < this.config.stopDebounceMs) {
      this.emit();
      return;
    }
    this.requestStop(reason);
  }

  latchTransition() {
    this.blocked = this.candidate?.key ?? this.issueKey ?? this.blocked;
    this.candidate = null;
    this.stable = 0;
  }

  halt(reason, state) {
    this.latchTransition();
    this.disarmReason = reason;
    this.remote = false;
    this.state = state;
    this.requestStop(reason, true);
    this.emit();
  }

  stopForInvalid(now) {
    if (this.invalidSince === null) return false;
    const delay = this.invalidKind === 'lost' ? this.config.lossMs : this.config.ambiguityMs;
    if (now - this.invalidSince < delay) return false;
    const reason = { lost: 'Pérdida de seguimiento.', ambiguous: 'Gesto ambiguo.', conflict: 'Conflicto entre manos.' };
    this.candidate = null;
    const shouldStopLocally = this.stable !== 0 && (this.stable !== null || this.invalidKind === 'conflict');
    if (!this.fail(reason[this.invalidKind]) && shouldStopLocally) this.stop(reason[this.invalidKind]);
    return true;
  }

  update(gesture, now) {
    if (this.state === 'DESARMADO') return;
    if (this.remote && !this.adapter.eligible()) {
      this.fail(this.adapter.blockReason?.() || 'Se perdió una condición de habilitación.');
      return;
    }
    if (gesture.kind === 'stop') {
      this.invalidSince = this.invalidKind = null;
      if (!this.fists) {
        this.fists = true;
        this.stop('Ambos puños.');
      }
      this.observeNeutral(now);
      return;
    }
    const key = gesture.kind + '/' + gesture.code;
    const compatible = gesture.evidence === 'compatible';
    if (compatible || ['lost', 'ambiguous', 'conflict'].includes(gesture.kind)) {
      if (compatible && this.candidate?.key === key) this.candidate.lastStrictAt = null;
      else this.candidate = null;
      this.neutralSince = null;
      if (this.invalidSince === null) this.invalidSince = Math.min(now, gesture.since ?? now);
      const kind = compatible ? 'ambiguous' : gesture.kind;
      if (this.invalidKind !== 'lost') {
        if (kind === 'lost' || this.invalidKind !== 'conflict') this.invalidKind = kind;
      }
      this.stopForInvalid(now);
      this.emit();
      return;
    }

    // Una lectura nueva no puede recuperar evidencia después del plazo de seguridad.
    const remoteBeforeRecovery = this.remote;
    if (this.stopForInvalid(now) && remoteBeforeRecovery) return;
    this.fists = false;
    this.invalidSince = this.invalidKind = null;
    if (gesture.leftNeutral) this.observeNeutral(now);
    else this.neutralSince = null;
    if (this.blocked && this.blocked !== key) this.blocked = null;
    if (this.candidate?.key !== key) {
      this.candidate = { key, code: gesture.code, elapsedMs: 0, lastStrictAt: now };
      this.emit();
    } else {
      if (this.candidate.lastStrictAt !== null) this.candidate.elapsedMs += now - this.candidate.lastStrictAt;
      this.candidate.lastStrictAt = now;
    }
    if (this.candidate.elapsedMs < this.config.stableMs || this.blocked === key ||
        this.issueKey === key || (gesture.kind === 'auxiliary' && !this.auxiliaryReady)) return;
    this.stable = gesture.code;
    this.issueKey = key;
    if (gesture.kind === 'auxiliary') this.auxiliaryReady = false;
    if (this.remote) this.requestOperation(gesture);
    else this.onNotice({ phase: 'local', code: gesture.code, message: 'Reconocido en modo local.' });
    this.emit();
  }

  observeNeutral(now) {
    this.neutralSince ??= now;
    if (now - this.neutralSince < this.config.stableMs) return;
    this.auxiliaryReady = true;
    if (this.fists) {
      this.issueKey = this.blocked = null;
    } else if (this.issueKey?.startsWith('auxiliary')) this.issueKey = null;
  }

  requestOperation(gesture) {
    const code = gesture.code;
    if (code === 64 || !this.adapter.resolve(code)) {
      this.onNotice({ phase: 'unavailable', code,
        message: COMMANDS[code] + ' reconocido. Comando no disponible en esta modalidad de prueba.' });
      if (this.motionPossible || this.flight) this.stop('Se retiró la intención de desplazamiento.');
      return;
    }
    if (gesture.kind === 'auxiliary' && this.motionPossible) {
      this.stop('Desplazamiento previo. Repite la función después de una transición neutral.');
      return;
    }
    if (this.flight || this.stopPending) {
      this.onNotice({ phase: 'ignored', code, message: 'Petición en curso. Repite con una nueva transición.' });
      return;
    }
    if (gesture.kind === 'direction') this.motionPossible = true;
    this.dispatch(code);
  }

  requestStop(reason, remote = this.remote) {
    if (this.stopPending || this.flight?.code === 0) return;
    if (!remote) {
      this.onNotice({ phase: 'local', code: 0, message: reason + ' DETENER local.' });
      this.emit();
      return;
    }
    this.generation++;
    this.stopPending = { reason };
    this.onNotice({ phase: 'stopRequested', code: 0, message: reason + ' DETENER solicitado.' });
    this.emit();
    this.flushStop();
  }

  flushStop() {
    if (this.flight || !this.stopPending) return;
    this.stopPending = null;
    if (!this.adapter.canStop() || !this.adapter.resolve(0)) {
      this.onNotice({ phase: 'stopUnavailable', code: 0, message: 'DETENER no pudo enviarse. Canal REST seguro sin verificar.' });
      this.motionPossible = false;
      this.emit();
      return;
    }
    this.dispatch(0);
  }

  dispatch(code) {
    this.lastStopAt = code === 0 ? performance.now() : undefined;
    const flight = { code, generation: this.generation };
    this.flight = flight;
    if (this.remote) this.state = 'ENVIANDO';
    this.onNotice({ phase: 'sending', code, message: 'Enviando ' + COMMANDS[code] + '.' });
    this.emit();
    this.completing = this.complete(flight);
  }

  async settled() {
    while (this.flight && this.completing) await this.completing;
  }

  async complete(flight) {
    const { code, generation } = flight;
    try {
      const response = await this.adapter.send(code, () => this.generation === generation);
      if (generation !== this.generation) return;
      if (code === 0) this.motionPossible = false;
      this.onNotice({ phase: 'accepted', code, response,
        message: code === 0 ? 'DETENER aceptado por HTTP. Recepción WSS por confirmar.' : 'Aceptado por HTTP.' });
    } catch (error) {
      if (generation !== this.generation) return;
      this.onNotice({ phase: code === 0 ? 'stopUnconfirmed' : 'error', code,
        message: code === 0 ? 'DETENER sin confirmación HTTP. ' + error.message : error.message });
      if (code !== 0) this.fail(transportFailure(code, error));
      else if (this.remote) {
        this.disarmReason = transportFailure(code, error);
        this.remote = false;
        this.state = 'ERROR';
      }
    } finally {
      this.flight = null;
      if (this.remote) this.state = 'ARMADO';
      this.flushStop();
      this.emit();
    }
  }
}
