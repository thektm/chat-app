import React from 'react';
import { createRoot } from 'react-dom/client';
import AppContainer from './AppContainer';
import { NavigationProvider } from './contexts/NavigationContext';
import { AuthProvider } from './contexts/AuthContext';
import { ChatProvider } from './contexts/ChatContext';
import './styles/tailwind.css';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <AuthProvider>
        <NavigationProvider>
          <ChatProvider>
            <AppContainer />
          </ChatProvider>
        </NavigationProvider>
      </AuthProvider>
    </React.StrictMode>
  );
}