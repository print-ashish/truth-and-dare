import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import PublicProfile from './pages/PublicProfile';
import DuoPlay from './pages/DuoPlay';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/u/:userId" element={<PublicProfile />} />
        <Route path="/play/:roomId" element={<DuoPlay />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
