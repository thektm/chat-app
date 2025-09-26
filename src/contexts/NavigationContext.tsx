import React, { createContext, useContext, useState, ReactNode } from 'react';
import { gsap } from 'gsap';

export type Screen = 'login' | 'chats' | 'chat' | 'profile' | 'settings' | 'complete-profile' | 'contact';

export interface NavigationParams {
  chatId?: string;
  profileId?: string;
  otherParticipant?: string; // JSON stringified participant profile
  // add more as needed
}

export interface NavigationOptions {
  transition?: 'slide-left' | 'slide-right' | 'fade' | 'depth' | 'none';
  keepAlive?: boolean;
  customTimeline?: gsap.core.Timeline;
}

interface NavigationContextType {
  currentScreen: Screen;
  params: NavigationParams;
  direction: 'forward' | 'back';
  hideNavbar: boolean;
  setHideNavbar: (hide: boolean) => void;
  navigate: (screen: Screen, params?: NavigationParams, options?: NavigationOptions) => void;
  goBack: () => void;
  setInitialScreen: (screen: Screen, params?: NavigationParams) => void;
  history: { screen: Screen; params: NavigationParams }[];
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within NavigationProvider');
  }
  return context;
};

interface NavigationProviderProps {
  children: ReactNode;
}

export const NavigationProvider: React.FC<NavigationProviderProps> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<Screen>('login');
  const [params, setParams] = useState<NavigationParams>({});
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [history, setHistory] = useState<{ screen: Screen; params: NavigationParams }[]>([]);
  const [hideNavbar, setHideNavbar] = useState<boolean>(false);

  const navigate = (screen: Screen, params: NavigationParams = {}, options: NavigationOptions = {}) => {
    console.log('Navigate to:', screen, 'direction: forward');
    // Save current to history
    setHistory(prev => [...prev, { screen: currentScreen, params }]);

    // Update state
    setCurrentScreen(screen);
    setParams(params);
    setDirection('forward');

    // ... rest of the code, but since AppContainer handles animation, remove GSAP here
  };

  const goBack = () => {
    console.log('Go back, direction: back');
    if (history.length > 0) {
      const last = history[history.length - 1];
      setHistory(prev => prev.slice(0, -1));
      setCurrentScreen(last.screen);
      setParams(last.params);
      setDirection('back');
    }
  };

  const setInitialScreen = (screen: Screen, params: NavigationParams = {}) => {
    console.log('Setting initial screen to:', screen);
    // Set initial screen without adding to history or triggering navigation animation
    setCurrentScreen(screen);
    setParams(params);
    // Don't set direction or add to history for initial screen
  };

  return (
    <NavigationContext.Provider value={{ currentScreen, params, direction, hideNavbar, setHideNavbar, navigate, goBack, setInitialScreen, history }}>
      {children}
    </NavigationContext.Provider>
  );
};