import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { ComercioAccesoPage } from './pages/ComercioAccesoPage';
import { ActivacionPage } from './pages/ActivacionPage';
import { TarjetaPage } from './pages/TarjetaPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/c/:slug" element={<ComercioAccesoPage />} />
        <Route path="/a/:slug" element={<ActivacionPage />} />
        <Route path="/t/:token" element={<TarjetaPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
