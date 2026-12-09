
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { Capacitor } from '@capacitor/core';
import { keepFieldsAboveKeyboard } from './lib/androidKeyboard';

// O app Android desenha atrás da barra de navegação (ver --safe-bottom em index.css).
if (Capacitor.getPlatform() === 'android') {
    document.documentElement.classList.add('android-app');
    keepFieldsAboveKeyboard();
}

// Registra o Service Worker para funcionalidades PWA (offline)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
            .then(registration => {
                console.log('Service Worker registrado com sucesso:', registration.scope);
            })
            .catch(error => {
                console.log('Falha ao registrar o Service Worker:', error);
            });
    });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);