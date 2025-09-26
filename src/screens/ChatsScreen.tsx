import React, { useEffect, useRef, useState } from 'react';
import { useNavigation } from '../contexts/NavigationContext';
import { useAuth } from '../contexts/AuthContext';
import { useChat } from '../contexts/ChatContext';
import { useNotificationWebSocket } from '../lib/useWebSocket';

interface ChatRoom {
  id: string;
  other_participant: ParticipantProfile;
  created_at: string;
  last_message?: Message | null;
  unreadCount?: number;
}

interface ParticipantProfile {
  profile_id: string;
  user_id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  bio: string | null;
  profile_images: ProfileImage[];
  last_seen: string;
  online_status: boolean;
}

interface ProfileImage {
  id: number;
  image: string;
  uploaded_at: string;
}

interface Message {
  id: string;
  sender: number;
  sender_profile: SenderProfile;
  content: string;
  voice_message: string | null;
  timestamp: string;
  is_read: boolean;
}

interface SenderProfile {
  profile_id: string;
  user_id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  bio: string | null;
  profile_images: any[];
  last_seen: string;
  online_status: boolean;
}

// Skeleton component for loading state
const ChatSkeleton: React.FC<{ index: number; skeletonRef: (el: HTMLDivElement | null) => void }> = ({ index, skeletonRef }) => (
  <div
    ref={skeletonRef}
    // Note: skeleton-item class and CSS variable --delay are used for CSS-only staggered animations
    className="group relative p-4 rounded-2xl bg-gray-800/30 border border-gray-700/30 backdrop-blur-sm overflow-hidden skeleton-item"
    style={{ ['--delay' as any]: `${index * 0.04}s` } as React.CSSProperties}
  >
    {/* Shimmer effect */}
    <div className="absolute inset-0 shimmer"></div>
    
    <div className="flex items-center space-x-4">
      {/* Avatar skeleton */}
      <div className="relative">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-gray-700 to-gray-800 ring-2 ring-gray-700/50 overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-gray-600 via-gray-500 to-gray-600 animate-pulse"></div>
        </div>
        <div className="absolute -bottom-1 -right-1 px-2 py-1 rounded-full bg-gray-600/80 text-xs">
          <div className="w-8 h-3 bg-gray-500 rounded animate-pulse"></div>
        </div>
      </div>

      {/* Content skeleton */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center justify-between">
          <div className="h-5 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded animate-pulse w-32"></div>
          <div className="h-3 bg-gray-700 rounded animate-pulse w-12"></div>
        </div>
        <div className="h-4 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded animate-pulse w-48"></div>
      </div>

      {/* Unread indicator skeleton */}
      <div className="flex flex-col items-end space-y-2">
        <div className="w-8 h-6 bg-gradient-to-r from-blue-600/50 via-blue-500/50 to-blue-600/50 rounded-full animate-pulse"></div>
        <div className="w-2 h-2 bg-blue-500/50 rounded-full"></div>
      </div>
    </div>
  </div>
);

const ChatsScreen: React.FC = () => {
  const [showEmptyState, setShowEmptyState] = useState(false);
  const [showChatData, setShowChatData] = useState(false);
  const [showSkeletons, setShowSkeletons] = useState(false);
  const { navigate, currentScreen } = useNavigation();
  const { user } = useAuth();
  const { chats, isRefreshingChats, refreshChatRooms, refreshChatRoomsBackground } = useChat();
  const containerRef = useRef<HTMLDivElement>(null);
  const chatRefs = useRef<(HTMLDivElement | null)[]>([]);
  const skeletonRefs = useRef<(HTMLDivElement | null)[]>([]);
  const emptyStateRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);

  // Check for existing data on mount
  useEffect(() => {
    if (chats.length > 0) {
      setShowChatData(true);
      setShowEmptyState(false);
      setShowSkeletons(false);
    } else if (chats.length === 0 && !isRefreshingChats) {
      setShowEmptyState(true);
      setShowChatData(false);
      setShowSkeletons(false);
    }
  }, []); // Only run on mount

  // Notification WebSocket for real-time updates
  const { isConnected: isNotificationConnected } = useNotificationWebSocket({
    onMessage: (message) => {
      console.log('Received notification:', message);
      
      if (message.type === 'new_message' || message.type === 'chat_room_created') {
        // Trigger background refresh of chat rooms data
        console.log('Triggering background chat rooms refresh due to notification');
        refreshChatRoomsBackground();
      }
    },
    onConnect: () => {
      console.log('Notification WebSocket connected in ChatsScreen');
    },
    onDisconnect: () => {
      console.log('Notification WebSocket disconnected in ChatsScreen');
    },
    onError: (error) => {
      console.error('Notification WebSocket error in ChatsScreen:', error);
    }
  });

  const getOtherUser = (chat: any, currentUserId: string) => {
    // Return the other_participant data directly
    return chat.other_participant;
  };

  // Reset states when refresh starts
  useEffect(() => {
    if (isRefreshingChats) {
      setShowChatData(false);
      setShowEmptyState(false);
      setShowSkeletons(true);
    }
  }, [isRefreshingChats]);

  // Force refresh data when this screen becomes active
  useEffect(() => {
    if (currentScreen !== 'chats') return;
    
    const refreshData = async () => {
      console.log('ChatsScreen: Force refreshing all data...');
      await refreshChatRooms();
    };
    
    refreshData();
  }, [currentScreen, refreshChatRooms]);

  /**
   * CSS-driven animation approach:
   * - On mount/showSkeletons, skeleton items animate in using CSS keyframes with animation-delay via --delay.
   * - On transition to loaded/empty, we add a 'fade-out' class to skeletons and wait the fade-out duration (800ms) before hiding them.
   * - Chat items have similar CSS-driven staggered entrance using --delay.
   */

  // When skeletons are shown, set per-item --delay and ensure fade-out class removed
  useEffect(() => {
    if (showSkeletons && skeletonRefs.current.length > 0) {
      skeletonRefs.current.forEach((el, i) => {
        if (!el) return;
        // set stagger delay for CSS animation
        try {
          (el as HTMLElement).style.setProperty('--delay', `${i * 0.04}s`);
        } catch (e) {
          // ignore in older browsers
        }
        (el as HTMLElement).classList.remove('fade-out');
      });
    }
  }, [showSkeletons]);

  // Handle transition from loading to empty state (CSS fade-out + timed state change)
  useEffect(() => {
    if (!isRefreshingChats && chats.length === 0 && !showEmptyState && showSkeletons) {
      // Add fade-out class to skeletons so CSS handles fade-out
      const skeletonElements = skeletonRefs.current.filter(ref => ref !== null) as HTMLDivElement[];
      skeletonElements.forEach((el) => {
        try { el!.classList.add('fade-out'); } catch (e) { /* ignore */ }
      });

      // Wait for CSS fade-out duration (800ms) then flip states (keeps your original timing logic)
      const timer = setTimeout(() => {
        setShowEmptyState(true);
        setShowSkeletons(false);
      }, 800);

      return () => clearTimeout(timer);
    }
  }, [isRefreshingChats, chats.length, showEmptyState, showSkeletons]);

  // Handle transition from loading to loaded state with chat data (CSS fade-out + timed state change)
  useEffect(() => {
    if (!isRefreshingChats && chats.length > 0 && showSkeletons) {
      const skeletonElements = skeletonRefs.current.filter(ref => ref !== null) as HTMLDivElement[];
      skeletonElements.forEach((el) => {
        try { el!.classList.add('fade-out'); } catch (e) { /* ignore */ }
      });

      const timer = setTimeout(() => {
        setShowChatData(true);
        setShowSkeletons(false);
      }, 800);

      return () => clearTimeout(timer);
    }
  }, [isRefreshingChats, chats.length, showSkeletons]);

  // Handle background updates to chat data (when data changes without loading state)
  useEffect(() => {
    console.log('ChatsScreen: useEffect triggered - chats.length:', chats.length, 'isRefreshingChats:', isRefreshingChats, 'showSkeletons:', showSkeletons, 'showChatData:', showChatData, 'showEmptyState:', showEmptyState);
    if (chats.length > 0) {
      if (showEmptyState) {
        console.log('ChatsScreen: Setting showEmptyState to false');
        setShowEmptyState(false);
      }
      if (!showChatData && !showSkeletons) {
        console.log('ChatsScreen: Setting showChatData to true');
        setShowChatData(true);
      }
    } else if (chats.length === 0 && !isRefreshingChats && !showSkeletons) {
      if (showChatData) {
        console.log('ChatsScreen: Setting showChatData to false');
        setShowChatData(false);
      }
      if (!showEmptyState) {
        console.log('ChatsScreen: Setting showEmptyState to true');
        setShowEmptyState(true);
      }
    }
  }, [chats.length, isRefreshingChats, showSkeletons, showChatData, showEmptyState]);

  // When chat data is shown, set per-item --delay for CSS stagger and ensure no fade-out class
  useEffect(() => {
    if (showChatData && chats.length > 0 && chatRefs.current.length > 0) {
      chatRefs.current.forEach((el, i) => {
        if (!el) return;
        try {
          (el as HTMLElement).style.setProperty('--delay', `${i * 0.04}s`);
        } catch (e) {
          // ignore
        }
        (el as HTMLElement).classList.remove('fade-out');
      });
    }
  }, [showChatData, chats]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return (
    <div ref={containerRef} className="h-full flex flex-col bg-gradient-to-br from-gray-900 via-gray-800 to-black">
      {/* Inline CSS for animations (pure CSS, GPU-friendly) */}
      <style>{`
        :root { --anim-ease: cubic-bezier(0.22, 1, 0.36, 1); }

        /* Skeleton items - fade/translate in with stagger via --delay */
        .skeleton-item {
          opacity: 0;
          transform: translateY(6px);
          will-change: opacity, transform;
          animation: skeleton-fade-in 0.4s var(--delay, 0s) var(--anim-ease) forwards;
        }
        @keyframes skeleton-fade-in {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* Skeleton fade-out when leaving */
        .skeleton-item.fade-out {
          animation: skeleton-fade-out 0.8s var(--anim-ease) forwards;
        }
        @keyframes skeleton-fade-out {
          from { opacity: 1; transform: translateY(0); }
          to   { opacity: 0; transform: translateY(-6px); }
        }

        /* Chat items entrance */
        .chat-item {
          opacity: 0;
          transform: translateY(8px);
          will-change: opacity, transform;
          animation: chat-fade-in 0.6s var(--delay, 0s) var(--anim-ease) forwards;
        }
        @keyframes chat-fade-in {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .chat-item.fade-out {
          animation: chat-fade-out 0.5s var(--anim-ease) forwards;
        }
        @keyframes chat-fade-out {
          from { opacity: 1; transform: translateY(0); }
          to   { opacity: 0; transform: translateY(-8px); }
        }

        /* Empty state entrance */
        .empty-state {
          opacity: 0;
          transform: translateY(6px) scale(0.99);
          will-change: opacity, transform;
          animation: empty-fade-in 0.8s var(--anim-ease) forwards;
        }
        @keyframes empty-fade-in {
          from { opacity: 0; transform: translateY(6px) scale(0.99); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* Subtle shimmer overlay - GPU friendly (uses background-position anim) */
        .shimmer {
          background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.02) 40%, rgba(255,255,255,0.04) 50%, rgba(255,255,255,0.02) 60%, rgba(255,255,255,0) 100%);
          background-size: 200% 100%;
          transform: translateZ(0);
          will-change: background-position;
          animation: shimmer-move 1.6s linear infinite;
          opacity: 0.04;
        }
        @keyframes shimmer-move {
          from { background-position: 200% 0; }
          to   { background-position: -200% 0; }
        }

        /* Respect reduced motion */
        @media (prefers-reduced-motion: reduce) {
          .skeleton-item, .skeleton-item.fade-out, .chat-item, .chat-item.fade-out, .empty-state, .shimmer {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* WebSocket Connection Status (Dev Mode) - Fixed in top-right */}
      <div className="fixed top-4 right-4 z-50">
        <div 
          className="flex items-center space-x-2 px-2 py-1 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700/50"
          title={isNotificationConnected ? 'Notification WebSocket Connected' : 'Notification WebSocket Disconnected'}
        >
          <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${
            isNotificationConnected 
              ? 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.8)]' 
              : 'bg-gray-500'
          }`}></div>
          <span className="text-xs text-gray-400 font-mono">
            {isNotificationConnected ? 'N-WS' : 'N-DC'}
          </span>
        </div>
      </div>

      {/* Chat List with Premium Styling */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {showSkeletons ? (
          // Loading State - Skeleton Placeholders
          <div className="space-y-2">
            {Array.from({ length: 6 }, (_, index) => (
              <ChatSkeleton
                key={`skeleton-${index}`}
                index={index}
                skeletonRef={el => { skeletonRefs.current[index] = el; }}
              />
            ))}
          </div>
        ) : showEmptyState ? (
          // Empty State
          <div ref={emptyStateRef} className="flex flex-col items-center justify-center h-full text-center px-6 empty-state">
            <div className="w-24 h-24 bg-gradient-to-br from-gray-800/50 to-gray-900/50 rounded-full flex items-center justify-center mb-6 ring-1 ring-gray-700/30">
              <svg className="w-12 h-12 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-xl font-light text-gray-300 mb-3">No conversations yet</h3>
            <p className="text-gray-500 font-light mb-8 max-w-sm leading-relaxed">
              Start connecting with others by adding contacts and beginning your first chat
            </p>
            <button
              onClick={() => navigate('contact')}
              className="group relative px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white font-medium rounded-xl transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-blue-500/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-2 focus:ring-offset-gray-900"
            >
              <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-400/20 to-purple-400/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative flex items-center space-x-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                </svg>
                <span>Find Contacts</span>
              </div>
            </button>
          </div>
        ) : showChatData ? (
          // Loaded State - Chat List
          <div className="space-y-2">
            {chats.map((chat, index) => {
              const otherUser = getOtherUser(chat, user?.id || '1');
              return (
                <div
                  key={chat.id}
                  ref={el => { chatRefs.current[index] = el; }}
                  // add chat-item class and per-item delay for CSS stagger
                  className="group relative p-4 rounded-2xl bg-gray-800/30 hover:bg-gray-700/40 transition-all duration-300 cursor-pointer hover:scale-[1.02] hover:shadow-xl hover:shadow-blue-500/10 border border-gray-700/30 hover:border-gray-600/50 backdrop-blur-sm chat-item"
                  style={{ ['--delay' as any]: `${index * 0.04}s` } as React.CSSProperties}
                  onClick={() => navigate('chat', { chatId: chat.id })}
                >
                  {/* Subtle gradient overlay on hover */}
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  
                  <div className="relative flex items-center space-x-4">
                    {/* Avatar with premium styling */}
                    <div className="relative">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center overflow-hidden ring-2 ring-gray-700/50 group-hover:ring-blue-500/30 transition-all duration-300">
                        {otherUser?.profile_images && otherUser.profile_images.length > 0 ? (
                          <img 
                            src={`https://api-chat-app.liara.run${otherUser.profile_images[0].image}`} 
                            alt={otherUser.username} 
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <svg className="w-7 h-7 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                          </svg>
                        )}
                      </div>
                      {/* Online indicator styled like login screen tabs */}
                      <div className="absolute -bottom-1 -right-1 flex items-center">
                        <div className={`px-2 py-1 rounded-full text-xs font-medium transition-all duration-300 ${
                          otherUser?.online_status 
                            ? 'bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg shadow-green-500/30' 
                            : 'bg-gray-600/80 text-gray-300 backdrop-blur-sm'
                        }`}>
                          {otherUser?.online_status ? 'Online' : 'Offline'}
                        </div>
                      </div>
                    </div>

                    {/* Chat content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="text-white font-medium text-lg truncate group-hover:text-blue-300 transition-colors duration-300">
                          {otherUser ? 
                            (otherUser.first_name && otherUser.last_name ? 
                              `${otherUser.first_name} ${otherUser.last_name}`.trim() : 
                              otherUser.username
                            ) : 'Unknown User'
                          }
                        </h3>
                        <span className="text-xs text-gray-500 font-light ml-2">
                          {chat.last_message ? new Date(chat.last_message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                      <p className="text-gray-400 text-sm font-light truncate group-hover:text-gray-300 transition-colors duration-300">
                        {chat.last_message?.content || 'No messages yet'}
                      </p>
                    </div>

                    {/* Unread count with premium styling */}
                    {(chat.unreadCount || 0) > 0 && (
                      <div className="flex flex-col items-end space-y-2">
                        <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white text-xs font-semibold rounded-full px-3 py-1.5 shadow-lg shadow-blue-500/30 group-hover:shadow-blue-500/50 transition-all duration-300">
                          {(chat.unreadCount || 0) > 99 ? '99+' : (chat.unreadCount || 0)}
                        </div>
                        {/* Subtle indicator dot */}
                        <div className="w-2 h-2 bg-blue-500 rounded-full opacity-60"></div>
                      </div>
                    )}
                  </div>

                  {/* Bottom accent line */}
                  <div className="absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-gray-600/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ChatsScreen;
