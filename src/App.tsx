import { BrowserRouter, Routes, Route } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import { ProductProvider } from "./context/ProductContext";
import { AppSettingsProvider } from "./context/AppSettingsContext";
import { AuthProvider } from "./context/AuthProvider";
import { useAuth } from "./context/useAuth";
import AuthScreen from "./Pages/Auth/AuthScreen";
import { lazy, Suspense, useEffect, useState } from "react";
import { getStorageSyncError, subscribeStorageSync } from "./utils/storage";

const Dashboard = lazy(() => import("./Pages/Dashboard/Dashboard"));
const Products = lazy(() => import("./Pages/Products/Products"));
const Inventory = lazy(() => import("./Pages/Inventory/Inventory"));
const Sales = lazy(() => import("./Pages/Sales/Sales"));
const Purchases = lazy(() => import("./Pages/Purchases/Purchases"));
const Customers = lazy(() => import("./Pages/Customers/Customers"));
const Suppliers = lazy(() => import("./Pages/Suppliers/Suppliers"));
const Reports = lazy(() => import("./Pages/Reports/Reports"));
const Intelligence = lazy(() => import("./Pages/Intelligence/Intelligence"));
const Settings = lazy(() => import("./Pages/Settings/Settings"));
const Help = lazy(() => import("./Pages/Help/Help"));

function AuthenticatedApp() {
  const { user, ready, error, setError } = useAuth();
  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm font-medium text-teal-100">Chargement de l’espace sécurisé…</div>;
  if (!user) return <AuthScreen />;
  return (
    <AppSettingsProvider>
      <ProductProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="p-8 text-sm text-slate-500">Chargement de la page…</div>}>
            <Routes>
              <Route element={<MainLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/products" element={<Products />} />
                <Route path="/inventory" element={<Inventory />} />
                <Route path="/sales" element={<Sales />} />
                <Route path="/purchases" element={<Purchases />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/suppliers" element={<Suppliers />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/ai" element={<Intelligence />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/help" element={<Help />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
        {error && <div className="fixed bottom-4 right-4 z-[100] flex max-w-lg items-start gap-3 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950 shadow-lg" role="alert"><span>{error}</span><button type="button" onClick={() => setError("")} className="font-bold" aria-label="Fermer">×</button></div>}
      </ProductProvider>
    </AppSettingsProvider>
  );
}

function App() {
  const [syncError, setSyncError] = useState("");
  useEffect(() => {
    const update = () => setSyncError(getStorageSyncError());
    update();
    return subscribeStorageSync(update);
  }, []);
  return (
    <AuthProvider>
      <AuthenticatedApp />
      {syncError && <p className="fixed bottom-3 left-3 z-[100] max-w-lg rounded-xl bg-amber-100 px-4 py-3 text-xs font-medium text-amber-950 shadow-lg" role="alert">Synchronisation : {syncError}</p>}
    </AuthProvider>
  );
}

export default App;
