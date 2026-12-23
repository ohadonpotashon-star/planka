import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { applyFix, emptyTripState, MIN_SAVED_KM } from '../utils/tripDetection.js';
import { useAuth } from './AuthContext.jsx';
import { useVehicles } from './VehiclesContext.jsx';

const TripTrackerContext = createContext(null);

// Fixes coarser than this are ignored; they would add fake kilometres.
const MAX_ACCURACY_METERS = 100;

function readEnabled() {
  return window.localStorage.getItem('carlog_tracking') !== 'off';
}

export function TripTrackerProvider({ children }) {
  const { user } = useAuth();
  const { selected, reload } = useVehicles();
  const [enabled, setEnabled] = useState(readEnabled);
  const [status, setStatus] = useState('off'); // off | waiting | driving | blocked
  const [km, setKm] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [lastTrip, setLastTrip] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const tripRef = useRef(emptyTripState());
  const vehicleIdRef = useRef(null);

  useEffect(() => {
    vehicleIdRef.current = selected?.id ?? null;
  }, [selected?.id]);

  const saveTrip = useCallback(
    async (distance, startedAt, endedAt = new Date().toISOString()) => {
      const vehicleId = vehicleIdRef.current;
      if (!vehicleId || !(distance >= MIN_SAVED_KM)) return;

      try {
        const result = await api.post(`/vehicles/${vehicleId}/trips`, {
          distance_km: distance,
          started_at: startedAt,
          ended_at: endedAt,
        });
        setLastTrip(result.trip);
        setSavedCount((count) => count + 1);
        await reload();
      } catch {
        // A failed save must not stop tracking; the next trip starts fresh.
      }
    },
    [reload],
  );

  useEffect(() => {
    if (!user || !selected?.id || !enabled) {
      setStatus('off');
      return undefined;
    }
    if (!navigator.geolocation) {
      setStatus('blocked');
      return undefined;
    }

    setStatus((current) => (current === 'driving' ? current : 'waiting'));

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (accuracy && accuracy > MAX_ACCURACY_METERS) return;

        const result = applyFix(
          tripRef.current,
          { lat: latitude, lng: longitude },
          Date.now(),
        );
        tripRef.current = result.state;

        if (result.started) setStatus('driving');
        if (result.state.active) setKm(Math.round(result.state.km * 10) / 10);

        if (result.finished) {
          setKm(0);
          setSeconds(0);
          setStatus('waiting');
          saveTrip(result.distanceKm, result.startedAt);
        }
      },
      (error) => {
        if (error?.code === 1) setStatus('blocked');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [user, selected?.id, enabled, attempt, saveTrip]);

  useEffect(() => {
    if (status !== 'driving') return undefined;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  // Closing the tab still keeps the kilometres driven so far.
  useEffect(() => {
    function handleUnload() {
      const state = tripRef.current;
      const distance = Math.round(state.km * 10) / 10;
      const vehicleId = vehicleIdRef.current;
      if (!state.active || !vehicleId || distance < MIN_SAVED_KM || !navigator.sendBeacon) return;

      const body = JSON.stringify({
        distance_km: distance,
        started_at: state.startedAt,
        ended_at: new Date().toISOString(),
      });
      navigator.sendBeacon(
        `/api/vehicles/${vehicleId}/trips`,
        new Blob([body], { type: 'application/json' }),
      );
    }

    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  const setTracking = useCallback((next) => {
    window.localStorage.setItem('carlog_tracking', next ? 'on' : 'off');
    setEnabled(next);
  }, []);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const value = useMemo(
    () => ({
      status,
      km,
      seconds,
      savedCount,
      lastTrip,
      enabled,
      setTracking,
      retry,
    }),
    [status, km, seconds, savedCount, lastTrip, enabled, setTracking, retry],
  );

  return <TripTrackerContext.Provider value={value}>{children}</TripTrackerContext.Provider>;
}

export function useTripTracker() {
  const context = useContext(TripTrackerContext);
  if (!context) throw new Error('useTripTracker must be used within TripTrackerProvider');
  return context;
}
