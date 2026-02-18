import React from 'react';
import { HashRouter } from 'react-router-dom';
import AppRoutes from './routes';
import { useAppStore } from './store/app.store';

declare global {
  interface Window {
    api: any;
  }
}

const App: React.FC = () => {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
};

export default App;
