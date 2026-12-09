import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { TemaProvider } from './tema.jsx';
import '@fontsource-variable/inter';
import './styles.css';
import './temas.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <TemaProvider>
        <App />
      </TemaProvider>
    </BrowserRouter>
  </React.StrictMode>
);
