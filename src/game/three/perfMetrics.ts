/**
 * Unclamped Wall-Clock Frame & WebGL Performance Telemetry Tracker
 *
 * Separates real wall-clock frame intervals (`realDeltaTime`) from clamped
 * simulation/animation deltas so FPS, average frame time, 1% low FPS, P95,
 * and peak frame times remain exact even at 5, 10, 15, or 20 FPS (frame times
 * > 50 ms) with zero artificial floor or cap.
 */

export interface FrameDeltaSplit {
  /** Exact wall-clock delta in seconds (unclamped; supports 1..1000+ FPS). */
  realDeltaTime: number;
  /** Safe capped simulation delta in seconds (max 0.05s = 20Hz floor for physics). */
  simulationDeltaTime: number;
  /** Safe capped animation delta in seconds (max 0.05s for smooth damping/IK). */
  animationDeltaTime: number;
}

export interface SubstepSchedule {
  /** Total frame delta to advance (capped at maxFrameDt so 15 FPS = 0.0667s runs at 100% real-time). */
  frameDeltaTime: number;
  /** Number of safe bounded substeps (each <= maxSubstepDt). */
  substeps: number;
  /** Exact delta per substep (frameDeltaTime / substeps). */
  substepDt: number;
}

export function splitFrameDelta(
  nowMs: number,
  lastTimeMs: number,
  maxSimDt = 0.05,
): FrameDeltaSplit {
  const realMs = Math.max(0.1, nowMs - lastTimeMs);
  const realDeltaTime = realMs / 1000;
  const capped = Math.min(maxSimDt, Math.max(0.001, realDeltaTime));
  return {
    realDeltaTime,
    simulationDeltaTime: capped,
    animationDeltaTime: capped,
  };
}

/**
 * Splits real wall-clock frame time into safe substeps (<= maxSubstepDt) while preserving
 * exact 100% real-time speed down to 15 FPS (66.7ms/frame) and safely capping tab-switch stalls.
 */
export function computeFixedSubsteps(
  realDeltaTime: number,
  maxSubstepDt = 0.025,
  maxFrameDt = 0.125,
): SubstepSchedule {
  const safeMaxStep = Math.max(0.002, maxSubstepDt);
  const frameDeltaTime = Math.min(maxFrameDt, Math.max(0.0005, realDeltaTime));
  const substeps = Math.max(1, Math.ceil(frameDeltaTime / safeMaxStep));
  return {
    frameDeltaTime,
    substeps,
    substepDt: frameDeltaTime / substeps,
  };
}

export interface PerfSnapshot {
  missionId: string;
  quality: string;
  preset: string;
  softwareGl: boolean;
  /** Truthful GPU vs software WebGL classification ('hardware-gpu' | 'software-swiftshader' | 'unknown'). */
  rendererType: 'hardware-gpu' | 'software-swiftshader' | 'unknown';
  /** Raw WebGL UNMASKED_RENDERER_WEBGL string (never disguises SwiftShader as a real GPU). */
  rendererString: string;
  rendererVendor: string;
  debugColliders: boolean;
  /** True wall-clock FPS over the rolling sample window (accurate at 5/10/15/20/60+ FPS). */
  fps: number;
  /** Mean real frame time in ms. */
  avgFrameMs: number;
  /** Legacy alias for avgFrameMs for backwards compatibility. */
  frameMs: number;
  /** 1% low FPS computed from the slowest 1% (min 1) frames in the rolling window. */
  onePercentLowFps: number;
  /** 95th percentile real frame time in ms. */
  p95FrameMs: number;
  /** Maximum (peak) real frame time observed in the rolling window in ms. */
  peakFrameMs: number;
  sampleCount: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pixelRatio: number;
  effectiveRenderScale?: number;
  resolution?: string;
  jsHeapUsedMB?: number | null;
}

export class FramePerfTracker {
  private readonly maxSamples: number;
  private readonly samplesMs: number[] = [];
  private accumRealSec = 0;

  constructor(maxSamples = 120) {
    this.maxSamples = Math.max(10, maxSamples);
  }

  /** Records one rendered frame using the unclamped real wall-clock delta in seconds. */
  recordFrame(realDeltaTimeSec: number): void {
    const ms = Math.max(0.1, realDeltaTimeSec * 1000);
    this.samplesMs.push(ms);
    if (this.samplesMs.length > this.maxSamples) {
      this.samplesMs.shift();
    }
    this.accumRealSec += ms / 1000;
  }

  /** Returns true when at least `intervalSec` of real wall-clock time has elapsed since last flush. */
  shouldPublish(intervalSec = 0.5): boolean {
    return this.accumRealSec >= intervalSec && this.samplesMs.length > 0;
  }

  /** Resets the publish interval timer without discarding the rolling percentile window. */
  markPublished(): void {
    this.accumRealSec = 0;
  }

  /** Clears all rolling frame samples (e.g., on mission switch or pause resume). */
  reset(): void {
    this.samplesMs.length = 0;
    this.accumRealSec = 0;
  }

  /** Computes exact real FPS, avgFrameMs, 1% low FPS, P95, and peak frame ms. */
  computeStats(): {
    fps: number;
    avgFrameMs: number;
    onePercentLowFps: number;
    p95FrameMs: number;
    peakFrameMs: number;
    sampleCount: number;
  } {
    const n = this.samplesMs.length;
    if (n === 0) {
      return {
        fps: 0,
        avgFrameMs: 0,
        onePercentLowFps: 0,
        p95FrameMs: 0,
        peakFrameMs: 0,
        sampleCount: 0,
      };
    }

    let sumMs = 0;
    let peakMs = 0;
    for (let i = 0; i < n; i++) {
      const v = this.samplesMs[i];
      sumMs += v;
      if (v > peakMs) peakMs = v;
    }

    const avgMs = sumMs / n;
    const fps = avgMs > 0 ? 1000 / avgMs : 0;

    const sorted = [...this.samplesMs].sort((a, b) => a - b);
    const p95Idx = Math.min(n - 1, Math.floor((n - 1) * 0.95));
    const p95Ms = sorted[p95Idx];

    // Slowest 1% of frames (at least 1 frame)
    const slowCount = Math.max(1, Math.ceil(n * 0.01));
    let slowSumMs = 0;
    for (let i = n - slowCount; i < n; i++) {
      slowSumMs += sorted[i];
    }
    const slowAvgMs = slowSumMs / slowCount;
    const onePercentLowFps = slowAvgMs > 0 ? 1000 / slowAvgMs : 0;

    return {
      fps: Number(fps.toFixed(1)),
      avgFrameMs: Number(avgMs.toFixed(1)),
      onePercentLowFps: Number(onePercentLowFps.toFixed(1)),
      p95FrameMs: Number(p95Ms.toFixed(1)),
      peakFrameMs: Number(peakMs.toFixed(1)),
      sampleCount: n,
    };
  }
}
