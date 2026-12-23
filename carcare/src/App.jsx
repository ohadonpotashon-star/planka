import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { TripTrackerProvider } from './context/TripTrackerContext.jsx';
import { VehiclesProvider } from './context/VehiclesContext.jsx';
import Appointments from './pages/Appointments.jsx';
import Benefits from './pages/Benefits.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Garages from './pages/Garages.jsx';
import History from './pages/History.jsx';
import Login from './pages/Login.jsx';
import Tips from './pages/Tips.jsx';
import Trips from './pages/Trips.jsx';
import VehiclePage from './pages/VehiclePage.jsx';

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <span className="spinner" />
      <p>טוען את CarLog…</p>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route
        element={
          user ? (
            <VehiclesProvider>
              <TripTrackerProvider>
                <Layout />
              </TripTrackerProvider>
            </VehiclesProvider>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="history" element={<History />} />
        <Route path="appointments" element={<Appointments />} />
        <Route path="garages" element={<Garages />} />
        <Route path="benefits" element={<Benefits />} />
        <Route path="trips" element={<Trips />} />
        <Route path="tips" element={<Tips />} />
        <Route path="vehicle" element={<VehiclePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
