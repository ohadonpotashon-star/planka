import { metersBetween } from '../utils.js';

// Automatic trip detection, kept free of React so it can be reasoned about and
// tested on its own.
export const MIN_STEP_METERS = 12; // ignore GPS jitter so standing still adds nothing
export const MOVING_STEPS_TO_START = 2; // two moving fixes open a trip, one bad fix cannot
export const IDLE_END_MS = 3 * 60 * 1000; // a trip closes by itself after this long without movement
export const MIN_SAVED_KM = 0.3; // shorter trips are ignored

export function emptyTripState() {
  return { active: false, startedAt: null, km: 0, lastPoint: null, lastMoveAt: 0, movingSteps: 0 };
}

// Feeds one GPS fix into the state machine.
// Returns the next state plus whether a trip just started or just ended.
export function applyFix(state, point, now) {
  if (!state.lastPoint) {
    return {
      state: { ...state, lastPoint: point, lastMoveAt: now },
      started: false,
      finished: false,
    };
  }

  const meters = metersBetween(state.lastPoint, point);
  const next = { ...state };
  let started = false;

  if (meters < MIN_STEP_METERS) {
    next.movingSteps = 0;
  } else {
    next.lastPoint = point;
    next.lastMoveAt = now;
    next.movingSteps += 1;

    if (!next.active && next.movingSteps >= MOVING_STEPS_TO_START) {
      next.active = true;
      next.startedAt = new Date(now).toISOString();
      next.km = 0;
      started = true;
    }

    if (next.active) next.km += meters / 1000;
  }

  const finished = next.active && now - next.lastMoveAt > IDLE_END_MS;
  if (finished) {
    return {
      state: { ...emptyTripState(), lastPoint: next.lastPoint, lastMoveAt: now },
      started,
      finished: true,
      distanceKm: Math.round(next.km * 10) / 10,
      startedAt: next.startedAt,
    };
  }

  return { state: next, started, finished: false };
}
