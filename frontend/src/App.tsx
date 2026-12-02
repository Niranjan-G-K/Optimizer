import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { CataloguePage } from './pages/CataloguePage';
import { ComparePage } from './pages/ComparePage';
import { OptimizerPage } from './pages/OptimizerPage';
import { OrdersPage } from './pages/OrdersPage';

export function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <div className="min-h-screen flex flex-col bg-[#F7F9FB]">
          <Navbar />
          <CartDrawer />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/catalogue" element={<CataloguePage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/compare/:slug" element={<ComparePage />} />
              <Route path="/optimizer" element={<OptimizerPage />} />
              <Route path="/orders" element={<OrdersPage />} />
            </Routes>
          </main>
          <footer className="border-t border-slate-200 bg-white py-6 px-4 text-center text-xs text-slate-500">
            SmartCart — Smart Grocery Price Comparison & Cart Optimizer • Sample pricing data
          </footer>
        </div>
      </CartProvider>
    </BrowserRouter>
  );
}

export default App;
