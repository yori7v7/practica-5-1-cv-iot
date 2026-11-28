import { ApiClient, ApiError, eligibility, safeDispatch } from './api-client.js';
import { CONFIG, TEST_VEHICLE } from './config.js';
import { WsClient } from './ws-client.js';

function apiDetail(error) {
  if (!(error instanceof ApiError)) return 'No se pudo completar la consulta.';
  if (error.kind === 'network') {
    return 'API inaccesible. El navegador agrupa CORS y otros fallos de red.';
  }
  return error.status === null ? error.message : 'HTTP ' + error.status + ' · ' + error.message;
}

export class LabSession {
  constructor({ enabled, onChange, onFault, onEvent, onLog }) {
    Object.assign(this, { enabled, onChange, onFault, onEvent, onLog });
    this.apiClient = new ApiClient({ onUnauthorized: token => {
      if (token === this.session?.token) this.clear('La sesión fue revocada o caducó.');
    } });
    this.api = this.database = 'Sin verificar';
    this.apiDetail = this.databaseDetail = this.authFeedback = '';
    this.ws = 'Desconectado';
    this.checkedAt = null;
  }

  gates({ hardwareOff, camera, calibration }) {
    if (!this.enabled) return { stop: false, operate: false };
    return eligibility({ session: this.session, unit: this.unit, catalog: this.catalog,
      dispatch: this.dispatch, checkedAt: this.checkedAt, now: Date.now(), hardwareOff, camera, calibration,
      api: this.api === 'Disponible', online: navigator.onLine, ws: this.ws === 'Disponible',
      catalogReady: this.catalogReady && !this.closing && !this.busy });
  }

  get authMessage() {
    if (this.busy || !this.session) return this.authFeedback;
    if (!this.unit?.activo || !this.catalogReady || this.ws !== 'Disponible') {
      return 'Sesión iniciada. Configuración del vehículo incompleta.';
    }
    return 'Sesión iniciada correctamente.';
  }

  async login(email, password) {
    if (!this.enabled || this.busy || this.session) return;
    this.busy = true;
    this.authFeedback = 'Iniciando sesión…';
    this.onChange();
    let session;
    try {
      session = await this.apiClient.login(email, password);
      if (session.rol !== 'usuario') {
        this.authFeedback = 'Se requiere una cuenta de comprador.';
        this.onChange();
        await this.apiClient.logout(session.token).catch(() => {});
        return;
      }
      this.authFeedback = 'Credenciales aceptadas. Verificando acceso a la unidad 1…';
      this.onChange();
      const vehicles = await this.apiClient.vehicles(session.token);
      if (!vehicles.some(row => row.id_vehiculo === TEST_VEHICLE)) {
        throw new ApiError('access', 'La cuenta carece de acceso a la unidad 1.');
      }
      this.unit = await this.apiClient.vehicle(session.token, TEST_VEHICLE);
      this.session = session;
      await this.refreshDispatch();
      if (this.session !== session) return;
      if (this.unit.activo) {
        this.socket = new WsClient({
          vehicle: TEST_VEHICLE,
          ticket: () => this.apiClient.ticket(session.token, TEST_VEHICLE),
          onState: state => {
            if (this.session !== session) return;
            const changed = this.ws !== state;
            this.ws = state;
            if (changed) this.onLog('WebSocket · ' + state + '.');
            if (state !== 'Disponible') this.onFault('Canal WSS desconectado.');
            this.onChange();
          },
          onEvent: this.onEvent,
          onInvalid: () => this.onLog('Se descartó una trama WSS inválida.'),
        });
        this.socket.start();
      }
    } catch (error) {
      if (session) {
        const message = 'Credenciales aceptadas. No se completó la sesión local. ' + apiDetail(error);
        if (this.session === session) this.clear(message);
        else {
          this.authFeedback = message;
          this.onChange();
        }
        await this.apiClient.logout(session.token).catch(() => {});
      } else {
        this.authFeedback = error instanceof ApiError && error.kind === 'http' && error.status === 401
          ? 'Credenciales incorrectas.' : apiDetail(error);
      }
    } finally {
      this.busy = false;
      this.onChange();
    }
  }

  clear(reason) {
    this.session = this.unit = this.catalog = this.dispatch = null;
    this.authFeedback = reason;
    this.catalogReady = false;
    this.checkedAt = null;
    this.closing = false;
    this.socket?.stop();
    this.socket = null;
    this.ws = 'Desconectado';
    this.onFault(reason);
    this.onChange();
  }

  async logout(before) {
    if (!this.session || this.closing) return;
    this.closing = true;
    this.onChange();
    const session = this.session;
    try {
      await before();
      if (this.session === session) await this.apiClient.logout(session.token);
    } finally {
      if (this.session === session) this.clear('Sesión cerrada en esta aplicación.');
    }
  }

  offline() {
    this.api = 'No disponible';
    this.apiDetail = 'El navegador indica que está sin conexión.';
    this.database = 'Sin verificar';
    this.databaseDetail = 'Pendiente de comprobar la API.';
    this.onFault('Red desconectada.');
    this.onChange();
  }

  async checkHealth() {
    if (!this.enabled || this.checkingHealth || !navigator.onLine || document.hidden) return;
    this.checkingHealth = true;
    try {
      await this.apiClient.health();
      if (!navigator.onLine) return;
      this.api = 'Disponible';
      this.apiDetail = '';
      this.onChange();
      try {
        await this.apiClient.database();
        if (navigator.onLine) {
          this.database = 'Disponible';
          this.databaseDetail = '';
        }
      } catch (error) {
        if (!navigator.onLine) return;
        this.database = error.status === 503 ? 'No disponible' : 'Sin verificar';
        this.databaseDetail = apiDetail(error);
      }
    } catch (error) {
      if (!navigator.onLine) return;
      this.api = 'No disponible';
      this.apiDetail = apiDetail(error);
      this.database = 'Sin verificar';
      this.databaseDetail = 'Pendiente de comprobar la API.';
      this.onFault('API no disponible. ' + this.apiDetail);
    } finally {
      this.checkingHealth = false;
      this.onChange();
    }
  }

  async refreshDispatch() {
    if (!this.session || !this.unit || this.refreshing || !navigator.onLine) return;
    const session = this.session;
    this.refreshing = true;
    try {
      const status = await this.apiClient.dispatch(session.token, TEST_VEHICLE);
      if (this.session !== session) return;
      const revision = this.dispatch?.revision_comandos;
      const changed = revision !== undefined && revision !== status.revision_comandos;
      this.dispatch = status;
      this.checkedAt = Date.now();
      const safe = safeDispatch(status, this.checkedAt, Date.now());
      if (changed) this.catalogReady = false;
      if (!safe) this.onFault('Cambió el estado del despacho.');
      else if (changed) this.onFault('Cambió la revisión del catálogo.');
      if (!this.catalogReady) {
        const catalog = await this.apiClient.commands(session.token, TEST_VEHICLE);
        if (this.session !== session) return;
        const ids = [...catalog.values()].map(command => command.id).join(',');
        this.catalog = catalog;
        this.catalogReady = ids === status.revision_comandos && catalog.has(0);
        if (!this.catalogReady) this.onFault('El catálogo está incompleto o cambió durante la consulta.');
      }
    } catch (error) {
      if (this.session !== session) return;
      this.checkedAt = null;
      this.catalogReady = false;
      this.onFault('Diagnóstico de despacho no disponible. ' + apiDetail(error));
    } finally {
      this.refreshing = false;
      this.onChange();
    }
  }

  expiry() {
    if (this.session && Date.parse(this.session.vence) <= Date.now()) this.clear('Sesión caducada.');
  }
}
