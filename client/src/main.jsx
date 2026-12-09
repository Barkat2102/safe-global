import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/base.css';
import './styles/user.css';
import './styles/admin.css';
import './styles/landing.css';
import App from './App.jsx';
import { ToastProvider } from './context/Toast.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><ToastProvider><App /></ToastProvider></BrowserRouter></StrictMode>,
);
