import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useChat, Message } from '../contexts/ChatContext';
import { useAuth } from '../contexts/AuthContext';
import { useNavigation } from '../contexts/NavigationContext';
import ChatMessage from '../components/ChatMessage';
import { ChatLoadingSkeleton } from '../components/MessageSkeleton';
import { useWebSocket, WebSocketMessage } from '../lib/useWebSocket';

interface ChatScreenProps {
  chatId?: string;
  otherParticipant?: string; // JSON stringified participant profile
}

const ChatScreen: React.FC<ChatScreenProps> = ({ chatId, otherParticipant: otherParticipantParam }) => {
  const { 
    messages, 
    loadingMessages, 
    messagePages,
    sendMessage, 
    markAsRead, 
    fetchMessages, 
    loadMoreMessages,
    getChat,
    addMessageFromWebSocket,
    updateMessageStatus,
    setTypingStatus,
    getTypingUsers,
    addPendingMessage,
    confirmMessageSent,
    addChatRoom
  } = useChat();
  const { user } = useAuth();
  const { goBack: originalGoBack } = useNavigation();
  const [input, setInput] = useState('');
  const [showSkeleton, setShowSkeleton] = useState(false);
  
  // Typing indicator state
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isCurrentUserTyping, setIsCurrentUserTyping] = useState(false);
  
  // Pending message tracking
  const pendingMessageRef = useRef<string | null>(null);

  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);
  const wasAtBottomRef = useRef(true);
  const lastUpdateTypeRef = useRef<'initial' | 'pagination' | 'new_message' | 'send' | null>(null);
  const scrollPositionBeforeLoadRef = useRef<{ scrollTop: number; scrollHeight: number; clientHeight: number } | null>(null);
  const hasInitialScrollRef = useRef(false);
  const isLoadingMoreRef = useRef(false);
  const firstVisibleMessageIdRef = useRef<string | null>(null);

  // Check for reduced motion preference
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Check if user is near bottom (95% threshold)
  const isNearBottom = useCallback(() => {
    if (!messagesRef.current) return false;
    
    const { scrollTop, scrollHeight, clientHeight } = messagesRef.current;
    const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;
    return scrollPercentage >= 0.95;
  }, []);

  // Auto-scroll to bottom
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesRef.current) {
      messagesRef.current.scrollTo({
        top: messagesRef.current.scrollHeight,
        behavior: smooth && !prefersReducedMotion ? 'smooth' : 'auto'
      });
    }
  }, [prefersReducedMotion]);

  // WebSocket connection
  const { 
    isConnected, 
    connectionError, 
    sendChatMessage, 
    sendTypingIndicator, 
    sendReadReceipt,
    disconnect
  } = useWebSocket(chatId, {
    onMessage: (message: WebSocketMessage) => {
      console.log('Received WebSocket message:', message);
      
      if (!chatId) return;

      switch (message.type) {
        case 'chat_message':
          if (message.message) {
            console.log('Received new message from WebSocket, adding to UI...');
            
            // Determine if message is from current user or other participant
            const isFromCurrentUser = message.message.sender === user?.username;
            const senderId = isFromCurrentUser ? parseInt(user?.id || '0') : (chat?.other_participant.user_id || 0);
            
            // Transform server message to our Message interface
            const newMessage = {
              id: message.message.id.toString(),
              sender: senderId,
              sender_profile: {
                profile_id: isFromCurrentUser ? (user?.id || '') : (chat?.other_participant.profile_id || ''),
                user_id: senderId,
                username: message.message.sender,
                email: isFromCurrentUser ? (user?.email || '') : (chat?.other_participant.email || ''),
                first_name: isFromCurrentUser ? (user?.firstName || '') : (chat?.other_participant.first_name || ''),
                last_name: isFromCurrentUser ? (user?.lastName || '') : (chat?.other_participant.last_name || ''),
                bio: isFromCurrentUser ? (user?.bio || null) : (chat?.other_participant.bio || null),
                profile_images: isFromCurrentUser ? [] : (chat?.other_participant.profile_images || []),
                last_seen: new Date().toISOString(),
                online_status: true,
              },
              content: message.message.content,
              voice_message: message.message.voice_message || null,
              timestamp: message.message.timestamp,
              is_read: message.message.is_read,
            };
            lastUpdateTypeRef.current = 'new_message';
            addMessageFromWebSocket(chatId, newMessage);
          }
          break;

        case 'pong':
          if (message.status === 'ok' && message.message_id && pendingMessageRef.current) {
            console.log('Message sent successfully, confirming...');
            
            // Confirm the message was sent successfully
            confirmMessageSent(chatId, pendingMessageRef.current, message.message_id.toString());
            pendingMessageRef.current = null;
          }
          break;

        case 'typing':
          if (message.user) {
            setTypingStatus(chatId, message.user, message.is_typing || false);
            if (message.is_typing && wasAtBottomRef.current) {
              scrollToBottom(true); // Smooth scroll when typing starts
            }
          }
          break;

        case 'read_receipt':
          if (message.message_id) {
            updateMessageStatus(chatId, message.message_id.toString(), true);
          }
          break;
      }
    },
    onConnect: () => {
      console.log('WebSocket connected for chat:', chatId);
    },
    onDisconnect: () => {
      console.log('WebSocket disconnected for chat:', chatId);
    },
    onError: (error) => {
      console.error('WebSocket error:', error);
    }
  });

  const goBack = useCallback(() => {
    disconnect();
    originalGoBack();
  }, [disconnect, originalGoBack]);

  const chatMessages: Message[] = chatId ? messages[chatId] || [] : [];
  const isLoadingMessages = chatId ? loadingMessages[chatId] || false : false;
  const chat = chatId ? getChat(chatId) : undefined;
  const chatPagination = chatId ? messagePages[chatId] : null;

  // Group messages by date
  const groupMessagesByDate = useCallback((messages: Message[]) => {
    const groups: { [key: string]: Message[] } = {};
    messages.forEach(msg => {
      const date = new Date(msg.timestamp).toDateString();
      if (!groups[date]) groups[date] = [];
      groups[date].push(msg);
    });
    return groups;
  }, []);

  const groupedMessages = groupMessagesByDate(chatMessages);

  // Wheel handler so mouse wheel scrolls the messages container reliably
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!messagesRef.current) return;

    // Prevent the page from scrolling when the mouse is over the messages area
    e.preventDefault();

    // Scroll the container by the wheel delta
    messagesRef.current.scrollBy({ top: e.deltaY, behavior: 'auto' });
  }, []);

  // Touch handlers for mobile scrolling
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (!messagesRef.current) return;
    // Store initial touch position if needed for custom scrolling
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    // Allow native touch scrolling
  }, []);

  // Get the ID of the first visible message in the viewport
  const getFirstVisibleMessageId = useCallback((): string | null => {
    if (!messagesRef.current) return null;

    const container = messagesRef.current;
    const containerRect = container.getBoundingClientRect();
    
    // Find all message elements
    const messageElements = container.querySelectorAll('[data-message-id]');
    
    for (const element of messageElements) {
      const rect = element.getBoundingClientRect();
      // Check if the message is visible in the container (at least partially)
      if (rect.bottom > containerRect.top && rect.top < containerRect.bottom) {
        const messageId = element.getAttribute('data-message-id');
        if (messageId) return messageId;
      }
    }
    
    return null;
  }, []);

  // Scroll to a specific message by ID
  const scrollToMessage = useCallback((messageId: string) => {
    if (!messagesRef.current) return;

    const container = messagesRef.current;
    const messageElement = container.querySelector(`[data-message-id="${messageId}"]`) as HTMLElement;
    
    if (messageElement) {
      const containerRect = container.getBoundingClientRect();
      const messageRect = messageElement.getBoundingClientRect();
      
      // Calculate the scroll position to bring the message to the same relative position
      const currentScrollTop = container.scrollTop;
      const messageTopRelativeToContainer = messageRect.top - containerRect.top;
      const newScrollTop = currentScrollTop + messageTopRelativeToContainer;
      
      container.scrollTo({
        top: newScrollTop,
        behavior: 'auto' // Use auto for instant scroll to avoid smooth scrolling conflicts
      });
    }
  }, []);

  // Scroll handler for loading more messages when scrolling to top
  const handleScroll = useCallback(async () => {
    if (!messagesRef.current || !chatId || !chatPagination || chatPagination.loadingMore || !chatPagination.hasMore || isLoadingMoreRef.current) return;

    const { scrollTop } = messagesRef.current;
    
    // Load more messages when scrolled within 100px of the top
    if (scrollTop <= 100) {
      console.log('Near top of messages, loading more...');
      
      // Prevent multiple simultaneous loads
      isLoadingMoreRef.current = true;
      
      // Store current scroll position before loading
      scrollPositionBeforeLoadRef.current = {
        scrollTop: messagesRef.current.scrollTop,
        scrollHeight: messagesRef.current.scrollHeight,
        clientHeight: messagesRef.current.clientHeight
      };
      
      // Store the first visible message ID for accurate scroll restoration
      firstVisibleMessageIdRef.current = getFirstVisibleMessageId();
      
      lastUpdateTypeRef.current = 'pagination';
      try {
        await loadMoreMessages(chatId);
      } catch (error) {
        console.error('Failed to load more messages:', error);
        scrollPositionBeforeLoadRef.current = null; // reset on error
        firstVisibleMessageIdRef.current = null; // reset on error
      } finally {
        isLoadingMoreRef.current = false;
      }
    }

    // Update if user is near bottom (95% threshold)
    wasAtBottomRef.current = isNearBottom();
  }, [chatId, chatPagination, loadMoreMessages]);

  // Throttled scroll handler to prevent excessive calls
  const throttledScrollHandler = useCallback(
    (() => {
      let timeoutId: NodeJS.Timeout | null = null;
      return () => {
        if (timeoutId) return;
        timeoutId = setTimeout(() => {
          handleScroll();
          timeoutId = null;
        }, 200); // Throttle to 200ms
      };
    })(),
    [handleScroll]
  );

  // Add chat room to context if we have participant data and chat doesn't exist
  useEffect(() => {
    console.log('ChatScreen mounted/updated with:', { chatId, hasOtherParticipant: !!otherParticipantParam });
    
    if (chatId && otherParticipantParam && !getChat(chatId)) {
      try {
        const participantData = JSON.parse(otherParticipantParam);
        console.log('Adding chat room to context:', chatId, participantData);
        addChatRoom(chatId, participantData);
      } catch (error) {
        console.error('Failed to parse participant data:', error);
      }
    }
  }, [chatId, otherParticipantParam, getChat, addChatRoom]);

  // ALWAYS clear cache and fetch fresh messages when chat is selected
  useEffect(() => {
    if (chatId && fetchMessages) {
      console.log(`ChatScreen: Clearing cache and fetching fresh data for chat ${chatId}...`);
      
      // Reset flags for new chat
      hasInitialScrollRef.current = false;
      isLoadingMoreRef.current = false;
      
      lastUpdateTypeRef.current = 'initial';
      // Then fetch fresh messages from server
      setTimeout(() => {
        console.log(`ChatScreen: Starting fetchMessages for chat ${chatId}`);
        fetchMessages(chatId, true);
      }, 50); // Small delay to ensure cache is cleared
    }
  }, [chatId, fetchMessages]); // Remove fetchMessages to prevent loop

  // Control skeleton visibility based on actual loading state
  useEffect(() => {
    const hasMessages = chatMessages.length > 1;
    // Show skeleton when loading and we have few messages
    // Hide skeleton when loading is complete or we have messages
    setShowSkeleton(isLoadingMessages && !hasMessages);
  }, [isLoadingMessages, chatMessages.length]);

  // Mark messages as read - only when chatId changes
  useEffect(() => {
    if (chatId) {
      markAsRead(chatId);
    }
  }, [chatId]); // Remove markAsRead from dependencies to prevent infinite calls

  // Scroll to bottom based on update type
  useEffect(() => {
    const type = lastUpdateTypeRef.current;
    lastUpdateTypeRef.current = null; // reset

    // Handle initial scroll to bottom when messages are first loaded
    if (!hasInitialScrollRef.current && chatMessages.length > 0) {
      hasInitialScrollRef.current = true;
      setTimeout(() => scrollToBottom(), 100);
      return;
    }

    if (type === 'send') {
      scrollToBottom();
    } else if (type === 'new_message' && wasAtBottomRef.current) {
      scrollToBottom();
        } else if (type === 'pagination' && firstVisibleMessageIdRef.current && messagesRef.current) {
      // Scroll to the previously tracked first visible message to maintain user's view
      setTimeout(() => {
        scrollToMessage(firstVisibleMessageIdRef.current!);
        firstVisibleMessageIdRef.current = null; // reset
      }, 0);
    }
    // for other cases, do nothing
  }, [chatMessages, scrollToBottom]);

  // Removed animation code for better performance

  // Cleanup typing indicator on unmount or chatId change
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isCurrentUserTyping && sendTypingIndicator) {
        sendTypingIndicator(false);
        console.log('Cleanup - stopped typing');
      }
    };
  }, [chatId, isCurrentUserTyping, sendTypingIndicator]);

  // Auto-scroll when typing indicator appears (if user is near bottom)
  useEffect(() => {
    if (chatId && getTypingUsers(chatId).length > 0 && wasAtBottomRef.current) {
      // Small delay to ensure typing indicator is rendered
      setTimeout(() => {
        scrollToBottom(true);
      }, 100);
    }
  }, [chatId, getTypingUsers, scrollToBottom]);

  // Get the other participant info from chat data, messages, or navigation params
  const getOtherParticipant = useCallback(() => {
    // First, try to get from chat data (most reliable)
    if (chat?.other_participant) {
      return chat.other_participant;
    }
    
    // Second, try to get from last message if available
    const lastMessage = chatMessages.find(msg => msg.sender !== parseInt(user?.id || '0'));
    if (lastMessage?.sender_profile) {
      return lastMessage.sender_profile;
    }
    
    // Third, fallback to navigation parameter if available
    if (otherParticipantParam) {
      try {
        return JSON.parse(otherParticipantParam);
      } catch (error) {
        console.error('Failed to parse otherParticipant param:', error);
      }
    }
    
    return null;
  }, [chat, chatMessages, user?.id, otherParticipantParam]);

  const otherParticipant = getOtherParticipant();

  // Format last seen time
  const formatLastSeen = useCallback((lastSeenString: string) => {
    const lastSeen = new Date(lastSeenString);
    const now = new Date();
    const diffMs = now.getTime() - lastSeen.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return lastSeen.toLocaleDateString([], { 
      month: 'short', 
      day: 'numeric' 
    });
  }, []);

  const handleSend = async () => {
    if (input.trim() && chatId && user) {
      // Send animation using CSS
      if (sendButtonRef.current) {
        sendButtonRef.current.classList.add('send-button-active');
        setTimeout(() => {
          if (sendButtonRef.current) {
            sendButtonRef.current.classList.remove('send-button-active');
          }
        }, 150);
      }

      const messageContent = input.trim();
      setInput('');

      // Auto-resize input
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
      }

      // Stop typing indicator when sending (input will be cleared)
      if (isCurrentUserTyping && sendTypingIndicator) {
        setIsCurrentUserTyping(false);
        sendTypingIndicator(false);
        console.log('Message sent - stopped typing');
      }
      
      // Clear typing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      // Create temporary message
      const tempId = `temp-${Date.now()}`;
      const tempMessage = {
        id: tempId,
        sender: parseInt(user.id),
        sender_profile: {
          profile_id: user.id,
          user_id: parseInt(user.id),
          username: user.username,
          email: user.email || '',
          first_name: user.firstName || '',
          last_name: user.lastName || '',
          bio: user.bio || null,
          profile_images: [],
          last_seen: new Date().toISOString(),
          online_status: true,
        },
        content: messageContent,
        voice_message: null,
        timestamp: new Date().toISOString(),
        is_read: false,
      };

      // Send via WebSocket if connected, otherwise fallback to context method
      if (isConnected && sendChatMessage) {
        // Add pending message to UI
        lastUpdateTypeRef.current = 'send';
        addPendingMessage(chatId, tempMessage, tempId);
        pendingMessageRef.current = tempId;
        
        const sent = sendChatMessage(messageContent);
        if (!sent) {
          // Fallback to context method if WebSocket fails
          sendMessage(chatId, messageContent);
        }
      } else {
        // Use context method as fallback
        lastUpdateTypeRef.current = 'send';
        sendMessage(chatId, messageContent);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const previousInput = input;
    setInput(value);

    // Auto-grow textarea
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`;
    }

    // Handle typing indicator - only send when state actually changes
    if (isConnected && sendTypingIndicator) {
      const hasContent = value.trim().length > 0;
      const hadContent = previousInput.trim().length > 0;
      
      // Send typing=true only when going from empty to having content
      if (!hadContent && hasContent && !isCurrentUserTyping) {
        setIsCurrentUserTyping(true);
        sendTypingIndicator(true);
        console.log('Started typing - sent typing=true');
      }
      
      // Send typing=false only when going from having content to empty
      if (hadContent && !hasContent && isCurrentUserTyping) {
        setIsCurrentUserTyping(false);
        sendTypingIndicator(false);
        console.log('Stopped typing - sent typing=false');
        
        // Clear any existing timeout since we're explicitly stopping
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = null;
        }
      }
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString([], {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  // Get participant display name
  const getParticipantName = (participant: any) => {
    if (!participant) return 'Unknown User';
    
    if (participant.first_name && participant.last_name) {
      return `${participant.first_name} ${participant.last_name}`;
    }
    
    return participant.username || 'Unknown User';
  };

  // Get participant avatar
  const getParticipantAvatar = (participant: any) => {
    if (!participant?.profile_images || participant.profile_images.length === 0) {
      return null;
    }
    return participant.profile_images[0].image;
  };

  return (
    <>
      <div className="h-full flex flex-col gradient-bg force-gpu" style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)'
      }}>
      {/* Premium Header */}
      <header className="flex items-center justify-between p-6 border-b border-gray-700/30 header-blur bg-gray-900/80 force-gpu">
        <div className="flex items-center space-x-4">
          <button
            onClick={goBack}
            className="p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
            aria-label="Go back"
          >
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="flex items-center space-x-3">
            <div className="relative">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center overflow-hidden shadow-lg">
                {getParticipantAvatar(otherParticipant) ? (
                  <img 
                    src={getParticipantAvatar(otherParticipant)} 
                    alt={otherParticipant?.username || 'User'} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <span className="text-white font-semibold text-sm">
                    {getParticipantName(otherParticipant).charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              {/* Enhanced online status indicator with proper glow effect */}
              <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-2 border-gray-900 transition-all duration-300 ${
                otherParticipant?.online_status 
                  ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)] online-status-pulse' 
                  : 'bg-gray-500 shadow-sm'
              }`}></div>
            </div>
            <div>
              <h1 className="text-lg font-medium text-white">
                {getParticipantName(otherParticipant)}
              </h1>
              <p className="text-xs text-gray-400 transition-colors duration-300">
                {otherParticipant?.online_status 
                  ? (
                    <span className="flex items-center space-x-1">
                      <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                      <span>Online</span>
                    </span>
                  )
                  : otherParticipant?.last_seen 
                    ? `Last seen ${formatLastSeen(otherParticipant.last_seen)}`
                    : 'Last seen recently'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* WebSocket Connection Status (Dev Mode) */}
          <div 
            className="flex items-center space-x-2 px-2 py-1 rounded-full bg-gray-800/50"
            title={isConnected ? 'WebSocket Connected' : connectionError || 'WebSocket Disconnected'}
          >
            <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${
              isConnected 
                ? 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.8)]' 
                : 'bg-gray-500'
            }`}></div>
            <span className="text-xs text-gray-400 font-mono">
              {isConnected ? 'WS' : 'DC'}
            </span>
          </div>
          
          <button
            className="p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
            aria-label="Call"
          >
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          </button>
          <button
            className="p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
            aria-label="More options"
          >
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Messages Container */}
      <div
        ref={messagesRef}
        tabIndex={0}
        className="flex-1 overflow-y-auto p-4 flex flex-col space-y-6 messages-container mobile-scroll force-gpu"
        style={{ 
          minHeight: 0,
          paddingBottom: '120px' // Account for fixed composer height + safe area
        }}
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
        onScroll={throttledScrollHandler}
      >
        {showSkeleton ? (
          // Loading skeleton while fetching messages
          <ChatLoadingSkeleton />
        ) : chatMessages.length === 0 ? (
          // Empty state
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 bg-gray-800/50 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-lg font-light text-gray-300 mb-2">No messages yet</h3>
            <p className="text-gray-500 font-light text-sm">Start the conversation!</p>
          </div>
        ) : (
          <>
            {/* Loading more messages indicator */}
            {chatPagination?.loadingMore && (
              <div className="flex justify-center py-4">
                <div className="flex items-center space-x-2 text-gray-400">
                  <div className="w-4 h-4 border-2 border-gray-600 border-t-gray-400 rounded-full animate-spin"></div>
                  <span className="text-sm">Loading more messages...</span>
                </div>
              </div>
            )}

            {Object.entries(groupedMessages).map(([date, dateMessages]) => (
            <div key={date}>
              {/* Date Separator */}
              <div className="flex items-center justify-center mb-6">
                <div className="bg-gray-800/80 backdrop-blur-sm px-4 py-2 rounded-full border border-gray-700/50">
                  <span className="text-xs font-medium text-gray-400">{formatDate(date)}</span>
                </div>
              </div>

              {/* Messages */}
              <div className="space-y-2">
                {dateMessages.map((msg, index) => {
                  const isMe = msg.sender === parseInt(user?.id || '0');
                  const isFirstInGroup = index === 0 || dateMessages[index - 1].sender !== msg.sender;
                  const isLastInGroup = index === dateMessages.length - 1 || dateMessages[index + 1].sender !== msg.sender;

                  return (
                    <div key={msg.id} data-message-id={msg.id}>
                      <ChatMessage
                        message={msg}
                        isMe={isMe}
                        isFirstInGroup={isFirstInGroup}
                        isLastInGroup={isLastInGroup}
                        showAvatar={!isMe}
                        animate={false}
                        animationDelay={0}
                        isNewMessage={false}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          </>
        )}

        {/* Typing Indicator */}
        {chatId && getTypingUsers(chatId).length > 0 && (
          <div className="flex justify-start">
            <div className="flex items-end space-x-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center">
                {getParticipantAvatar(otherParticipant) ? (
                  <img 
                    src={getParticipantAvatar(otherParticipant)} 
                    alt={otherParticipant?.username || 'User'} 
                    className="w-full h-full object-cover rounded-full" 
                  />
                ) : (
                  <span className="text-xs font-semibold text-gray-300">
                    {getParticipantName(otherParticipant).charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="bg-gray-800/80 px-4 py-3 rounded-2xl rounded-bl-md">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-500 rounded-full typing-dot-1"></div>
                  <div className="w-2 h-2 bg-gray-500 rounded-full typing-dot-2"></div>
                  <div className="w-2 h-2 bg-gray-500 rounded-full typing-dot-3"></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Close main container */}
      </div>

      {/* Premium Message Composer - Fixed at bottom */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-700/30 composer-blur bg-gray-900/80 p-4 force-gpu" style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)'
      }}>
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center space-x-3">
            {/* Quick Actions */}
            <div className="flex space-x-2">
              <button
                className="p-3 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
                aria-label="Attach file"
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              <button
                className="p-3 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
                aria-label="Add emoji"
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </button>
            </div>

            {/* Message Input */}
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onKeyPress={handleKeyPress}
                placeholder="Type a message..."
                className="w-full bg-gray-800/50 border border-gray-600/50 rounded-2xl px-4 py-3 pr-12 text-white placeholder-gray-400 focus:outline-none resize-none chat-input-focus backdrop-blur-sm"
                rows={1}
                style={{ minHeight: '48px', maxHeight: '120px' }}
                aria-label="Type your message"
              />
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/5 to-transparent opacity-0 focus-within:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
            </div>

            {/* Send Button */}
            <button
              ref={sendButtonRef}
              onClick={handleSend}
              disabled={!input.trim()}
              className={`p-3 rounded-2xl button-state ${
                input.trim()
                  ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-105'
                  : 'bg-gray-700/50 text-gray-500 cursor-not-allowed'
              }`}
              aria-label="Send message"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ChatScreen;