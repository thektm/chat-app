'use client';

import { useEffect, useState } from 'react';
import AppContainer from '../AppContainer';
import { NavigationProvider } from '../contexts/NavigationContext';
import { AuthProvider } from '../contexts/AuthContext';
import { ChatProvider } from '../contexts/ChatContext';

export default function Home() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-gray-900 flex items-center justify-center">
      <div className="text-white">Loading...</div>
    </div>;
  }

  return (
    <AuthProvider>
      <NavigationProvider>
        <ChatProvider>
          <AppContainer />
        </ChatProvider>
      </NavigationProvider>
    </AuthProvider>
  );
}
