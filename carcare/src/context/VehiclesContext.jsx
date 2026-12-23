import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const VehiclesContext = createContext(null);

export function VehiclesProvider({ children }) {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!user) {
      setVehicles([]);
      setSelectedId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await api.get('/vehicles');
      setVehicles(list);
      setSelectedId((previous) =>
        list.some((vehicle) => vehicle.id === previous) ? previous : (list[0]?.id ?? null),
      );
    } catch {
      setVehicles([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  const selected = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedId) ?? null,
    [vehicles, selectedId],
  );

  const createVehicle = useCallback(
    async (payload) => {
      const created = await api.post('/vehicles', payload);
      await reload();
      setSelectedId(created.id);
      return created;
    },
    [reload],
  );

  const updateVehicle = useCallback(
    async (id, payload) => {
      const updated = await api.patch(`/vehicles/${id}`, payload);
      await reload();
      return updated;
    },
    [reload],
  );

  const removeVehicle = useCallback(
    async (id) => {
      await api.del(`/vehicles/${id}`);
      await reload();
    },
    [reload],
  );

  const value = useMemo(
    () => ({
      vehicles,
      selected,
      selectedId,
      setSelectedId,
      loading,
      reload,
      createVehicle,
      updateVehicle,
      removeVehicle,
    }),
    [
      vehicles,
      selected,
      selectedId,
      loading,
      reload,
      createVehicle,
      updateVehicle,
      removeVehicle,
    ],
  );

  return <VehiclesContext.Provider value={value}>{children}</VehiclesContext.Provider>;
}

export function useVehicles() {
  const context = useContext(VehiclesContext);
  if (!context) throw new Error('useVehicles must be used within VehiclesProvider');
  return context;
}
