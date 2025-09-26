import React, { useState, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useNavigation } from '../contexts/NavigationContext';
import { useAuth } from '../contexts/AuthContext';

interface NavItem {
  id: string;
  label: string;
  icon: string;
  screen: 'chats' | 'profile' | 'settings' | 'contact';
}

const navItems: NavItem[] = [
  {
    id: 'chats',
    label: 'Messages',
    icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
    screen: 'chats'
  },
  {
    id: 'contact',
    label: 'Contacts',
    icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
    screen: 'contact'
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
    screen: 'profile'
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    screen: 'settings'
  }
];

const LuxuryMobileNavbar: React.FC = () => {
  const { currentScreen, navigate, hideNavbar } = useNavigation();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const navbarRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        closeMenu();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node) &&
          hamburgerRef.current && !hamburgerRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };

    document.addEventListener('keydown', handleEscape);
    document.addEventListener('click', handleClickOutside);

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('click', handleClickOutside);
    };
  }, [isOpen]);

  // Handle navbar hide/show animations
  useEffect(() => {
    if (navbarRef.current) {
      if (hideNavbar) {
        // Fade out animation
        gsap.to(navbarRef.current, {
          opacity: 0,
          y: 20,
          duration: 0.4,
          ease: 'power2.out'
        });
      } else {
        // Fade in animation
        gsap.to(navbarRef.current, {
          opacity: 1,
          y: 0,
          duration: 0.4,
          ease: 'power2.out'
        });
      }
    }
  }, [hideNavbar]);

  const openMenu = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setIsOpen(true);

    const tl = gsap.timeline({
      onComplete: () => setIsAnimating(false)
    });

    // Animate hamburger to X
    if (hamburgerRef.current) {
      const lines = hamburgerRef.current.querySelectorAll('.hamburger-line');
      tl.to(lines[0], { rotation: 45, y: 6, duration: 0.3, ease: 'power2.out' }, 0)
        .to(lines[1], { opacity: 0, duration: 0.3 }, 0)
        .to(lines[2], { rotation: -45, y: -6, duration: 0.3, ease: 'power2.out' }, 0);
    }

    // Show overlay
    if (overlayRef.current) {
      gsap.set(overlayRef.current, { display: 'block' });
      tl.to(overlayRef.current, {
        backgroundColor: 'rgba(0,0,0,0.7)',
        backdropFilter: 'blur(20px)',
        duration: 0.4,
        ease: 'power2.out'
      }, 0);
    }

    // Animate menu entrance
    if (menuRef.current) {
      gsap.set(menuRef.current, { display: 'flex', scale: 0.8, opacity: 0 });
      tl.to(menuRef.current, {
        scale: 1,
        opacity: 1,
        duration: 0.4,
        ease: 'back.out(1.7)'
      }, 0.1);
    }

    // Stagger item animations
    itemRefs.current.forEach((item, index) => {
      if (item) {
        gsap.set(item, { y: 20, opacity: 0 });
        tl.to(item, {
          y: 0,
          opacity: 1,
          duration: 0.3,
          ease: 'power2.out'
        }, 0.2 + index * 0.1);
      }
    });
  };

  const closeMenu = () => {
    if (isAnimating) return;
    setIsAnimating(true);

    const tl = gsap.timeline({
      onComplete: () => {
        setIsAnimating(false);
        setIsOpen(false);
      }
    });

    // Reverse item animations
    itemRefs.current.slice().reverse().forEach((item, index) => {
      if (item) {
        tl.to(item, {
          y: 20,
          opacity: 0,
          duration: 0.2,
          ease: 'power2.in'
        }, index * 0.05);
      }
    });

    // Hide menu
    if (menuRef.current) {
      tl.to(menuRef.current, {
        scale: 0.8,
        opacity: 0,
        duration: 0.3,
        ease: 'power2.in'
      }, 0.1);
    }

    // Hide overlay
    if (overlayRef.current) {
      tl.to(overlayRef.current, {
        backgroundColor: 'rgba(0,0,0,0)',
        backdropFilter: 'blur(0px)',
        duration: 0.3,
        ease: 'power2.in'
      }, 0)
      .call(() => {
        if (overlayRef.current) gsap.set(overlayRef.current, { display: 'none' });
      });
    }

    // Animate hamburger back
    if (hamburgerRef.current) {
      const lines = hamburgerRef.current.querySelectorAll('.hamburger-line');
      tl.to(lines[0], { rotation: 0, y: 0, duration: 0.3, ease: 'power2.out' }, 0.2)
        .to(lines[1], { opacity: 1, duration: 0.3 }, 0.2)
        .to(lines[2], { rotation: 0, y: 0, duration: 0.3, ease: 'power2.out' }, 0.2);
    }
  };

  const handleNavClick = (screen: 'chats' | 'profile' | 'settings' | 'contact') => {
    navigate(screen);
    closeMenu();
  };

  const toggleMenu = () => {
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  return (
    <>
      {/* Floating Navbar */}
      <div
        ref={navbarRef}
        className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50"
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="bg-gray-800/90 backdrop-blur-xl rounded-2xl border border-gray-700/50 shadow-2xl shadow-black/50 px-6 py-3">
          <div className="flex items-center space-x-8">
            {/* Active Screen Indicator */}
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={navItems.find(item => item.screen === currentScreen)?.icon || navItems[0].icon} />
                </svg>
              </div>
              <span className="text-white font-medium text-sm">
                {navItems.find(item => item.screen === currentScreen)?.label || 'Messages'}
              </span>
            </div>

            {/* Hamburger Menu Button */}
            <button
              ref={hamburgerRef}
              onClick={toggleMenu}
              className="w-10 h-10 bg-gray-700/50 hover:bg-gray-600/50 rounded-xl flex flex-col justify-center items-center transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              aria-label={isOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isOpen}
            >
              <div className="hamburger-line w-5 h-0.5 bg-white mb-1 transition-all duration-300"></div>
              <div className="hamburger-line w-5 h-0.5 bg-white mb-1 transition-all duration-300"></div>
              <div className="hamburger-line w-5 h-0.5 bg-white transition-all duration-300"></div>
            </button>
          </div>
        </div>
      </div>

      {/* Overlay */}
      <div
        ref={overlayRef}
        className="fixed inset-0 z-40 hidden"
        style={{ display: 'none' }}
        aria-hidden="true"
      />

      {/* Expanded Menu */}
      <div
        ref={menuRef}
        className="fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50 hidden"
        style={{ display: 'none' }}
        role="menu"
        aria-label="Navigation menu"
      >
        <div className="bg-gray-800/95 backdrop-blur-xl rounded-2xl border border-gray-700/50 shadow-2xl shadow-black/50 p-6 min-w-[280px]">
          {/* User Info */}
          <div className="flex items-center space-x-3 mb-6 pb-4 border-b border-gray-700/50">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {user?.firstName?.charAt(0) || user?.username?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>
            <div>
              <p className="text-white font-medium text-sm">
                {user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.username || 'User'}
              </p>
              <p className="text-gray-400 text-xs">Online</p>
            </div>
          </div>

          {/* Navigation Items */}
          <div className="space-y-2" role="none">
            {navItems.map((item, index) => (
              <button
                key={item.id}
                ref={el => { itemRefs.current[index] = el; }}
                onClick={() => handleNavClick(item.screen)}
                className={`w-full flex items-center space-x-4 p-4 rounded-xl transition-all duration-300 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
                  currentScreen === item.screen
                    ? 'bg-blue-500/20 border border-blue-500/30 text-blue-300'
                    : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'
                }`}
                role="menuitem"
                aria-current={currentScreen === item.screen ? 'page' : undefined}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300 ${
                  currentScreen === item.screen
                    ? 'bg-blue-500/30'
                    : 'bg-gray-700/50 group-hover:bg-gray-600/50'
                }`}>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={item.icon} />
                  </svg>
                </div>
                <div className="flex-1 text-left">
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="text-xs opacity-70">
                    {currentScreen === item.screen ? 'Current' : 'Navigate'}
                  </p>
                </div>
                {currentScreen === item.screen && (
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default LuxuryMobileNavbar;