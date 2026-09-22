import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./Pages/Dashboard/Dashboard";
import MainLayout from "./components/layout/MainLayout";
import Products from "./Pages/Products/Products";
import { ProductProvider } from "./context/ProductContext";

function App() {
  return (
    <ProductProvider>
        <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/products" element={<Products/>} />
            <Route path="/inventory" element={<div>Inventaire</div>} />
            <Route path="/sales" element={<div>Ventes</div>} />
            <Route path="/purchases" element={<div>Achats</div>} />
            <Route path="/customers" element={<div>Clients</div>} />
            <Route path="/suppliers" element={<div>Fournisseurs</div>} />
            <Route path="/reports" element={<div>Rapports</div>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ProductProvider>
  );
}

export default App;
