import { CONFIG } from './config.js';

export class ArmingWindow {
  constructor(startedAt) {
    this.startedAt = startedAt;
    this.deadline = startedAt + CONFIG.armingMs;
    this.firstFists = this.lastFists = null;
  }

  record(kind, capturedAt, stalledSince) {
    if (!Number.isFinite(capturedAt) || capturedAt < this.startedAt) return;
    if (kind !== 'stop' || stalledSince !== undefined) {
      this.firstFists = this.lastFists = null;
      return;
    }
    if (capturedAt > this.deadline || capturedAt <= (this.lastFists ?? -Infinity)) return;
    if (this.lastFists === null || capturedAt - this.lastFists > CONFIG.armingFrameAgeMs) {
      this.firstFists = capturedAt;
    }
    this.lastFists = capturedAt;
  }

  remaining(now) {
    return Math.max(0, this.deadline - now);
  }

  hasRecentFists(now) {
    return now >= this.deadline && this.lastFists !== null && now - this.lastFists <= CONFIG.armingFrameAgeMs &&
      this.lastFists - this.firstFists >= CONFIG.stableMs;
  }
}
