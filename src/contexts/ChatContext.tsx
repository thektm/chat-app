import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';

export interface ChatRoom {
  id: string;
  other_participant: ParticipantProfile;
  created_at: string;
  last_message?: Message | null;
  unreadCount?: number;
}

export interface ParticipantProfile {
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

export interface ProfileImage {
  id: number;
  image: string;
  uploaded_at: string;
}

export interface Message {
  id: string;
  sender: number;
  sender_profile: SenderProfile;
  content: string;
  voice_message: string | null;
  timestamp: string;
  is_read: boolean;
}

export interface SenderProfile {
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

interface ChatContextType {
  // Data
  chats: ChatRoom[];
  messages: { [chatId: string]: Message[] };
  loadingMessages: { [chatId: string]: boolean };
  isRefreshingChats: boolean;

  // Pagination data
  messagePages: { [chatId: string]: { currentPage: number; hasMore: boolean; loadingMore: boolean } };

  // Actions
  sendMessage: (chatId: string, content: string, voiceUrl?: string) => void;
  markAsRead: (chatId: string) => void;
  getChat: (chatId: string) => ChatRoom | undefined;
  fetchMessages: (chatId: string, forceRefresh?: boolean) => Promise<void>;
  loadMoreMessages: (chatId: string) => Promise<void>;
  refreshChatRooms: () => Promise<void>;
  refreshChatRoomsBackground: () => Promise<void>;
  forceRefreshAll: () => Promise<void>;
  addChatRoom: (chatId: string, otherParticipant: ParticipantProfile) => void;

  // WebSocket handlers
  addMessageFromWebSocket: (chatId: string, message: Message) => void;
  updateMessageStatus: (chatId: string, messageId: string, isRead: boolean) => void;
  setTypingStatus: (chatId: string, username: string, isTyping: boolean) => void;
  getTypingUsers: (chatId: string) => string[];

  // Pending message management
  addPendingMessage: (chatId: string, message: Message, tempId: string) => void;
  confirmMessageSent: (chatId: string, tempId: string, realId: string) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within ChatProvider');
  }
  return context;
};

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const { user, authenticatedFetch } = useAuth();

  // Core data - always fresh, no caching
  const [chats, setChats] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<{ [chatId: string]: Message[] }>({});
  const [loadingMessages, setLoadingMessages] = useState<{ [chatId: string]: boolean }>({});
  const [isRefreshingChats, setIsRefreshingChats] = useState(false);

  // Pagination state
  const [messagePages, setMessagePages] = useState<{ [chatId: string]: { currentPage: number; hasMore: boolean; loadingMore: boolean } }>({});

  // Real-time features
  const [typingUsers, setTypingUsers] = useState<{ [chatId: string]: Set<string> }>({});
  const [pendingMessages, setPendingMessages] = useState<{ [tempId: string]: { chatId: string; message: Message } }>({});

  // ALWAYS fetch fresh chat rooms from server
  const loadChatRooms = useCallback(async (showLoading = false) => {
    if (!user || !authenticatedFetch) return;

    if (showLoading) setIsRefreshingChats(true);

    try {
      console.log('🔄 Fetching fresh chat rooms from server...');
      const response = await authenticatedFetch(`https://api-chat-app.liara.run/api/chat-rooms/?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();

        const transformedChats: ChatRoom[] = data.results.map((chat: any) => ({
          id: chat.id.toString(),
          other_participant: chat.other_participant,
          created_at: chat.created_at,
          last_message: chat.last_message,
          unreadCount: 0,
        }));

        // Clear old data and set fresh data
        setChats(transformedChats);

        // Initialize messages with last_message if available (but don't cache)
        const initialMessages: { [chatId: string]: Message[] } = {};
        data.results.forEach((chat: any) => {
          if (chat.last_message) {
            initialMessages[chat.id.toString()] = [chat.last_message];
          }
        });
        setMessages(initialMessages);

        console.log('✅ Fresh chat rooms loaded:', transformedChats.length);
      }
    } catch (error) {
      console.error('❌ Failed to load fresh chat rooms:', error);
    } finally {
      if (showLoading) setIsRefreshingChats(false);
    }
  }, [user, authenticatedFetch]);

  // ALWAYS fetch fresh messages from server with pagination support
  const fetchMessages = useCallback(async (chatId: string, forceRefresh = false) => {
    if (!authenticatedFetch) return;

    console.log(`🔄 Fetching messages for chat ${chatId} (page 1)...`);

    if (forceRefresh) {
      setLoadingMessages(prev => ({ ...prev, [chatId]: true }));
    } else {
      const currentMessages = messages[chatId] || [];
      if (currentMessages.length <= 1) {
        setLoadingMessages(prev => ({ ...prev, [chatId]: true }));
      }
    }

    try {
      const messagesUrl = `https://api-chat-app.liara.run/api/chat-rooms/${chatId}/messages/?t=${Date.now()}`;
      console.log('Fetching messages from:', messagesUrl);
      
      const response = await authenticatedFetch(messagesUrl);
      console.log('Messages API response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('Messages data received:', { chatId, messageCount: data.results?.length || 0 });

        const transformedMessages: Message[] = data.results.map((msg: any) => ({
          id: msg.id.toString(),
          sender: msg.sender,
          sender_profile: {
            profile_id: msg.sender_profile.profile_id,
            user_id: msg.sender_profile.user_id,
            username: msg.sender_profile.username,
            email: msg.sender_profile.email,
            first_name: msg.sender_profile.first_name,
            last_name: msg.sender_profile.last_name,
            bio: msg.sender_profile.bio,
            profile_images: msg.sender_profile.profile_images || [],
            last_seen: msg.sender_profile.last_seen,
            online_status: msg.sender_profile.online_status,
          },
          content: msg.content,
          voice_message: msg.voice_message,
          timestamp: msg.timestamp,
          is_read: msg.is_read,
        }));

        transformedMessages.sort((a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        // ALWAYS replace with fresh data for initial load
        setMessages(prev => ({
          ...prev,
          [chatId]: transformedMessages,
        }));

        // Initialize pagination state
        setMessagePages(prev => ({
          ...prev,
          [chatId]: {
            currentPage: 1,
            hasMore: data.next !== null,
            loadingMore: false
          }
        }));

        // Update chat's last message
        if (transformedMessages.length > 0) {
          const lastMessage = transformedMessages[transformedMessages.length - 1];
          setChats(prev => prev.map(chat =>
            chat.id === chatId
              ? { ...chat, last_message: lastMessage }
              : chat
          ));
        }

        console.log(`✅ Messages loaded for chat ${chatId}:`, transformedMessages.length, data.next ? '(has more)' : '(no more)');
      } else {
        const errorText = await response.text();
        console.error(`❌ Messages API error for chat ${chatId}:`, response.status, errorText);
      }
    } catch (error) {
      console.error(`❌ Failed to fetch messages for chat ${chatId}:`, error);
    } finally {
      setLoadingMessages(prev => ({ ...prev, [chatId]: false }));
    }
  }, [authenticatedFetch]);

  // Load more messages for pagination
  const loadMoreMessages = useCallback(async (chatId: string) => {
    if (!authenticatedFetch) return;

    const currentPageState = messagePages[chatId];
    if (!currentPageState || !currentPageState.hasMore || currentPageState.loadingMore) {
      return;
    }

    const nextPage = currentPageState.currentPage + 1;
    console.log(`🔄 Loading more messages for chat ${chatId} (page ${nextPage})...`);

    setMessagePages(prev => ({
      ...prev,
      [chatId]: { ...prev[chatId], loadingMore: true }
    }));

    try {
      const response = await authenticatedFetch(`https://api-chat-app.liara.run/api/chat-rooms/${chatId}/messages/?page=${nextPage}&t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();

        const newMessages: Message[] = data.results.map((msg: any) => ({
          id: msg.id.toString(),
          sender: msg.sender,
          sender_profile: {
            profile_id: msg.sender_profile.profile_id,
            user_id: msg.sender_profile.user_id,
            username: msg.sender_profile.username,
            email: msg.sender_profile.email,
            first_name: msg.sender_profile.first_name,
            last_name: msg.sender_profile.last_name,
            bio: msg.sender_profile.bio,
            profile_images: msg.sender_profile.profile_images || [],
            last_seen: msg.sender_profile.last_seen,
            online_status: msg.sender_profile.online_status,
          },
          content: msg.content,
          voice_message: msg.voice_message,
          timestamp: msg.timestamp,
          is_read: msg.is_read,
        }));

        // Prepend new messages (older messages) to existing ones
        setMessages(prev => ({
          ...prev,
          [chatId]: [...newMessages, ...(prev[chatId] || [])].sort((a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          ),
        }));

        // Update pagination state
        setMessagePages(prev => ({
          ...prev,
          [chatId]: {
            currentPage: nextPage,
            hasMore: data.next !== null,
            loadingMore: false
          }
        }));

        console.log(`✅ Loaded ${newMessages.length} more messages for chat ${chatId}`, data.next ? '(has more)' : '(no more)');
      }
    } catch (error) {
      console.error(`❌ Failed to load more messages for chat ${chatId}:`, error);
      setMessagePages(prev => ({
        ...prev,
        [chatId]: { ...prev[chatId], loadingMore: false }
      }));
    }
  }, [authenticatedFetch, messagePages]);

  // Refresh chat rooms (always fresh)
  const refreshChatRooms = useCallback(async () => {
    await loadChatRooms(true);
  }, [loadChatRooms]);

  // Refresh chat rooms in background (no loading state)
  const refreshChatRoomsBackground = useCallback(async () => {
    await loadChatRooms(false);
  }, [loadChatRooms]);

  // Force refresh everything (clear all caches and fetch fresh)
  const forceRefreshAll = useCallback(async () => {
    console.log('🔄 Force refreshing ALL data...');

    // Clear all data
    setChats([]);
    setMessages({});
    setTypingUsers({});
    setPendingMessages({});
    setMessagePages({});

    // Fetch fresh data
    await loadChatRooms(true);
  }, [loadChatRooms]);

  // Send message (optimistic update, confirmed by WebSocket pong)
  const sendMessage = useCallback((chatId: string, content: string, voiceUrl?: string) => {
    if (!user) return;

    const tempId = `temp-${Date.now()}`;
    const message: Message = {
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
      content,
      voice_message: voiceUrl || null,
      timestamp: new Date().toISOString(),
      is_read: false,
    };

    // Add as pending message (will be confirmed by pong)
    addPendingMessage(chatId, message, tempId);
  }, [user]);

  // Mark as read (update local state, server will be updated via WebSocket)
  const markAsRead = useCallback((chatId: string) => {
    if (!user) return;

    setChats(prev => prev.map(chat =>
      chat.id === chatId ? { ...chat, unreadCount: 0 } : chat
    ));

    // Mark messages as read locally
    setMessages(prev => ({
      ...prev,
      [chatId]: (prev[chatId] || []).map(msg => ({ ...msg, is_read: true })),
    }));
  }, [user]);

  // Get chat by ID
  const getChat = useCallback((chatId: string) => {
    return chats.find(chat => chat.id === chatId);
  }, [chats]);

  // Add a chat room to the context (for new chats from contacts)
  const addChatRoom = useCallback((chatId: string, otherParticipant: ParticipantProfile) => {
    const existingChat = chats.find(chat => chat.id === chatId);
    if (existingChat) return; // Already exists

    const newChatRoom: ChatRoom = {
      id: chatId,
      other_participant: otherParticipant,
      created_at: new Date().toISOString(),
      last_message: null,
      unreadCount: 0,
    };

    setChats(prev => [newChatRoom, ...prev]);
  }, [chats]);

  // WebSocket message handlers
  const addMessageFromWebSocket = useCallback((chatId: string, message: Message) => {
    console.log('📨 Adding message from WebSocket:', message.id);

    setMessages(prev => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), message].sort((a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ),
    }));

    setChats(prev => prev.map(chat =>
      chat.id === chatId ? { ...chat, last_message: message } : chat
    ));
  }, []);

  const updateMessageStatus = useCallback((chatId: string, messageId: string, isRead: boolean) => {
    setMessages(prev => ({
      ...prev,
      [chatId]: (prev[chatId] || []).map(msg =>
        msg.id === messageId ? { ...msg, is_read: isRead } : msg
      ),
    }));
  }, []);

  const setTypingStatus = useCallback((chatId: string, username: string, isTyping: boolean) => {
    setTypingUsers(prev => {
      const chatTyping = new Set(prev[chatId] || []);

      if (isTyping) {
        chatTyping.add(username);
      } else {
        chatTyping.delete(username);
      }

      return {
        ...prev,
        [chatId]: chatTyping,
      };
    });
  }, []);

  const getTypingUsers = useCallback((chatId: string) => {
    return Array.from(typingUsers[chatId] || []);
  }, [typingUsers]);

  // Pending message management
  const addPendingMessage = useCallback((chatId: string, message: Message, tempId: string) => {
    console.log('⏳ Adding pending message:', tempId);

    setMessages(prev => ({
      ...prev,
      [chatId]: [...(prev[chatId] || []), message].sort((a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ),
    }));

    setPendingMessages(prev => ({
      ...prev,
      [tempId]: { chatId, message }
    }));

    setChats(prev => prev.map(chat =>
      chat.id === chatId ? { ...chat, last_message: message } : chat
    ));
  }, []);

  const confirmMessageSent = useCallback((chatId: string, tempId: string, realId: string) => {
    console.log('✅ Confirming message sent:', tempId, '->', realId);

    setMessages(prev => ({
      ...prev,
      [chatId]: (prev[chatId] || []).map(msg =>
        msg.id === tempId ? { ...msg, id: realId } : msg
      ),
    }));

    setPendingMessages(prev => {
      const newPending = { ...prev };
      delete newPending[tempId];
      return newPending;
    });
  }, []);

  return (
    <ChatContext.Provider value={{
      // Data
      chats,
      messages,
      loadingMessages,
      isRefreshingChats,
      messagePages,

      // Actions
      sendMessage,
      markAsRead,
      getChat,
      fetchMessages,
      loadMoreMessages,
      refreshChatRooms,
      refreshChatRoomsBackground,
      forceRefreshAll,
      addChatRoom,

      // WebSocket handlers
      addMessageFromWebSocket,
      updateMessageStatus,
      setTypingStatus,
      getTypingUsers,

      // Pending message management
      addPendingMessage,
      confirmMessageSent,
    }}>
      {children}
    </ChatContext.Provider>
  );
};