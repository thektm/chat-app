import React, { useRef, useEffect, useState } from 'react';
import { gsap } from 'gsap';
import { useNavigation, Screen } from './contexts/NavigationContext';
import { useAuth } from './contexts/AuthContext';
import LoginScreen from './screens/LoginScreen';
import ChatsScreen from './screens/ChatsScreen';
import ChatScreen from './screens/ChatScreen';
import ProfileScreen from './screens/ProfileScreen';
import SettingsScreen from './screens/SettingsScreen';
import CompleteProfileScreen from './screens/CompleteProfileScreen';
import ContactScreen from './screens/ContactScreen';
import LuxuryMobileNavbar from './components/LuxuryMobileNavbar';

const AppContainer: React.FC = () => {
  const { currentScreen, params, direction, navigate, setInitialScreen, hideNavbar } = useNavigation();
  const { isAuthenticated, isLoading, user, profileLoaded } = useAuth();
  const screenRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [previousScreen, setPreviousScreen] = useState<React.ReactNode | null>(null);
  const [previousScreenKey, setPreviousScreenKey] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const hasAnimatedRef = useRef(false);
  const prevScreenRef = useRef(currentScreen);
  const prevParamsRef = useRef(params);

  useEffect(() => {
    setLoaded(true);
  }, []);

  // Dynamic viewport height fix for mobile browsers
  useEffect(() => {
    // Add class to enable JS viewport fix
    document.body.classList.add('js-viewport-fix');
    
    const setVh = () => {
      // Use visualViewport if available (more accurate for mobile)
      const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const vh = height * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };

    // Set initial value
    setVh();

    // Listen for changes
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', setVh);
      return () => window.visualViewport?.removeEventListener('resize', setVh);
    } else {
      window.addEventListener('resize', setVh);
      window.addEventListener('orientationchange', setVh);
      return () => {
        window.removeEventListener('resize', setVh);
        window.removeEventListener('orientationchange', setVh);
      };
    }
  }, []);

  // Determine initial screen based on auth state
  useEffect(() => {
    if (!isLoading && isFirstLoad) {
      let targetScreen: Screen = 'login';
      
      if (isAuthenticated && user) {
        if (profileLoaded) {
          const needsProfileCompletion = !user.firstName?.trim() || !user.lastName?.trim();
          targetScreen = needsProfileCompletion ? 'complete-profile' : 'chats';
        } else {
          // If profile not loaded yet, assume they need to complete profile to be safe
          targetScreen = 'complete-profile';
        }
      }
      
      // Use setInitialScreen for first load to avoid animation
      if (currentScreen !== targetScreen) {
        setInitialScreen(targetScreen);
      }
    }
  }, [isAuthenticated, user, profileLoaded, isLoading, isFirstLoad, currentScreen, setInitialScreen]);

  useEffect(() => {
    // Store the previous screen before updating
    if (prevScreenRef.current !== currentScreen || JSON.stringify(prevParamsRef.current) !== JSON.stringify(params)) {
      // Don't set previous screen on first load
      if (!isFirstLoad) {
        setPreviousScreen(renderScreen(prevScreenRef.current, prevParamsRef.current));
        setPreviousScreenKey(`${prevScreenRef.current}-${JSON.stringify(prevParamsRef.current)}`);
      }
      prevScreenRef.current = currentScreen;
      prevParamsRef.current = params;
      hasAnimatedRef.current = false; // Reset for new screen
      
      // Mark first load as complete after first navigation
      if (isFirstLoad) {
        setIsFirstLoad(false);
      }
    }
  }, [currentScreen, params, isFirstLoad]);

  const renderScreen = (screen: string, screenParams = params) => {
    if (!isAuthenticated && screen !== 'login' && screen !== 'complete-profile') {
      return <LoginScreen />;
    }

    switch (screen) {
      case 'login':
        return <LoginScreen />;
      case 'chats':
        return <ChatsScreen />;
      case 'chat':
        return <ChatScreen chatId={screenParams.chatId} otherParticipant={screenParams.otherParticipant} />;
      case 'profile':
        return <ProfileScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'complete-profile':
        return <CompleteProfileScreen />;
      case 'contact':
        return <ContactScreen />;
      default:
        return <ChatsScreen />;
    }
  };

  useEffect(() => {
    console.log('Animation useEffect triggered:', { currentScreen, animating, direction, loaded, isFirstLoad });
    // Skip animation on first load
    if (isFirstLoad) {
      hasAnimatedRef.current = true;
      return;
    }
    
    if (screenRef.current && !animating && loaded && !hasAnimatedRef.current) {
      hasAnimatedRef.current = true;
      console.log('Animating for direction:', direction);
      setAnimating(true);
      const tl = gsap.timeline({
        onComplete: () => {
          // Reset styles applied during animation so next navigation starts clean
          if (prevRef.current) {
            gsap.set(prevRef.current, { scale: 1, clearProps: 'transform' });
          }
          if (overlayRef.current) {
            gsap.set(overlayRef.current, { backgroundColor: 'rgba(0,0,0,0)', clearProps: 'backgroundColor' });
          }
          if (screenRef.current) {
            // remove heavy shadow after animation completes
            gsap.set(screenRef.current, { boxShadow: 'none', clearProps: 'boxShadow' });
          }
          // Don't clear previous screen immediately - keep it for layering effect
          setAnimating(false);
        }
      });

      const startX = direction === 'forward' ? '100%' : '-100%';
      // For forward navigation, shadow should be on left side of new screen
      // For back navigation, shadow should be on right side of new screen
      // Make the incoming screen shadow noticeably larger and darker
      const shadow = direction === 'forward'
        ? '-30px 0 60px rgba(0,0,0,0.7)'
        : '30px 0 60px rgba(0,0,0,0.7)';

      // Kill any ongoing animations
      if (screenRef.current) {
        gsap.killTweensOf(screenRef.current);
      }

      // Prepare previous screen and overlay for parallel animation
      if (prevRef.current) {
        // Ensure previous is behind
        gsap.set(prevRef.current, { transformOrigin: 'center center', zIndex: 5 });
      }
      if (overlayRef.current) {
        gsap.set(overlayRef.current, { backgroundColor: 'rgba(0,0,0,0)', zIndex: 8 });
      }

      // Set initial position for new screen with a stronger shadow
      gsap.set(screenRef.current, {
        x: startX,
        boxShadow: shadow,
        zIndex: 10 // Ensure new screen is above previous
      });

      // Parallel animation: slide in new screen; scale previous up 10%; fade overlay to 0.5
      tl.to(screenRef.current, {
        x: '0%',
        duration: 0.8,
        ease: 'power2.out'
      }, 0);

      // Scale previous screen up slightly to create depth (10% => scale 1.1)
      if (prevRef.current) {
        tl.to(prevRef.current, {
          scale: 1.1,
          duration: 0.8,
          ease: 'power2.out'
        }, 0);
      }

      // Fade overlay from 0 to 0.5 opacity in parallel
      if (overlayRef.current) {
        tl.to(overlayRef.current, {
          backgroundColor: 'rgba(0,0,0,0.5)',
          duration: 0.8,
          ease: 'power2.out'
        }, 0);
      }
    }
  }, [currentScreen, direction, loaded, isFirstLoad]);

  // Clear previous screen after animation is completely done and we're stable
  useEffect(() => {
    if (!animating && previousScreen) {
      const timer = setTimeout(() => {
        // Only clear if we're not animating and have been stable for a bit
        if (!animating) {
          setPreviousScreen(null);
          setPreviousScreenKey(null);
        }
      }, 100); // Small delay to ensure animation completion
      
      return () => clearTimeout(timer);
    }
  }, [animating, previousScreen]);

  // Show navbar for main authenticated screens (not login, not individual chat)
  const showNavbar = isAuthenticated && ['chats', 'profile', 'settings', 'contact'].includes(currentScreen) && !hideNavbar;

  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-black">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <h2 className="text-xl font-light text-white mb-2">Loading...</h2>
          <p className="text-gray-400 font-light">Checking authentication</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container overflow-hidden bg-gray-100 dark:bg-gray-900 relative" style={{
      paddingTop: 'env(safe-area-inset-top)',
      paddingBottom: 'env(safe-area-inset-bottom)',
      paddingLeft: 'env(safe-area-inset-left)',
      paddingRight: 'env(safe-area-inset-right)'
    }}>
      {/* Previous screen - stays visible behind the new screen */}
      {previousScreen && previousScreenKey && (
        <div 
          key={previousScreenKey}
          className="screen-previous absolute inset-0"
          style={{ zIndex: 5 }}
          ref={prevRef}
        >
          {previousScreen}
        </div>
      )}
      {/* overlay sits between previous and current screens to darken behind */}
      {previousScreen && (
        <div
          ref={overlayRef}
          className="screen-overlay absolute inset-0 pointer-events-none"
          style={{ zIndex: 8, backgroundColor: 'rgba(0,0,0,0)' }}
        />
      )}
      {/* Current screen - slides over the previous screen with shadow */}
      <div 
        ref={screenRef} 
        className="screen-current absolute inset-0 bg-white dark:bg-gray-800"
        style={{ 
          zIndex: 10,
          transform: isFirstLoad ? 'translateX(0%)' : undefined, // Ensure first screen is positioned correctly
          boxShadow: previousScreen && animating 
            ? (direction === 'forward' ? '-10px 0 30px rgba(0,0,0,0.4)' : '10px 0 30px rgba(0,0,0,0.4)')
            : 'none'
        }}
      >
        {renderScreen(currentScreen)}
      </div>

      {/* Luxury Mobile Navbar */}
      {showNavbar && <LuxuryMobileNavbar />}
    </div>
  );
};

export default AppContainer;