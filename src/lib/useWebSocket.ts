import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';

export interface WebSocketMessage {
  type: 'chat_message' | 'typing' | 'read_receipt' | 'pong' | 'new_message' | 'chat_room_created';
  message?: {
    id: string | number;
    sender: string;
    content: string;
    voice_message?: string | null;
    timestamp: string;
    is_read: boolean;
  };
  user?: string;
  is_typing?: boolean;
  message_id?: string | number;
  status?: string;
  // New notification fields
  chat_room_id?: number;
  sender?: {
    username: string;
    first_name: string;
    last_name: string;
    profile_id: string;
  };
  content?: string;
  is_voice?: boolean;
  timestamp?: string;
  other_user?: {
    username: string;
    first_name: string;
    last_name: string;
    profile_id: string;
  };
}

export interface SendMessageData {
  type: 'chat_message' | 'typing' | 'read_receipt';
  content?: string;
  voice_url?: string;
  is_typing?: boolean;
  message_id?: number;
}

interface UseWebSocketOptions {
  onMessage?: (message: WebSocketMessage) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Event) => void;
  autoReconnect?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

export const useWebSocket = (chatId: string | null | undefined, options: UseWebSocketOptions = {}) => {
  const { jwt } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isManuallyClosedRef = useRef(false);
  
  const {
    onMessage,
    onConnect,
    onDisconnect,
    onError,
    autoReconnect = true,
    reconnectInterval = 3000,
    maxReconnectAttempts = 5
  } = options;

  const cleanup = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onclose = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    // Don't connect if no chatId or jwt
    if (!chatId || !jwt) {
      return;
    }

    // Don't create multiple connections
    if (wsRef.current && wsRef.current.readyState === WebSocket.CONNECTING) {
      return;
    }

    cleanup();
    
    try {
      const wsUrl = `wss://api-chat-app.liara.run/ws/chat/${chatId}/?token=${jwt}`;
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        console.log(`WebSocket connected to chat ${chatId}`);
        setIsConnected(true);
        setConnectionError(null);
        setReconnectAttempts(0);
        onConnect?.();
      };

      wsRef.current.onclose = (event) => {
        console.log(`WebSocket disconnected from chat ${chatId}:`, event.code, event.reason);
        setIsConnected(false);
        
        if (!isManuallyClosedRef.current && autoReconnect && reconnectAttempts < maxReconnectAttempts) {
          console.log(`Attempting to reconnect (${reconnectAttempts + 1}/${maxReconnectAttempts})...`);
          
          reconnectTimeoutRef.current = setTimeout(() => {
            setReconnectAttempts(prev => prev + 1);
            connect();
          }, reconnectInterval);
        }
        
        onDisconnect?.();
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onMessage?.(data);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error(`WebSocket error for chat ${chatId}:`, error);
        setConnectionError('Connection failed');
        onError?.(error);
      };
      
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setConnectionError('Failed to create connection');
    }
  }, [chatId, jwt, onMessage, onConnect, onDisconnect, onError, autoReconnect, reconnectInterval, maxReconnectAttempts, reconnectAttempts, cleanup]);

  const disconnect = useCallback(() => {
    isManuallyClosedRef.current = true;
    cleanup();
    setIsConnected(false);
    setConnectionError(null);
    setReconnectAttempts(0);
  }, [cleanup]);

  const sendMessage = useCallback((message: SendMessageData) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  // Helper functions for common message types
  const sendChatMessage = useCallback((content: string, voiceUrl?: string) => {
    return sendMessage({
      type: 'chat_message',
      content,
      voice_url: voiceUrl || ""
    });
  }, [sendMessage]);

  const sendTypingIndicator = useCallback((isTyping: boolean) => {
    return sendMessage({
      type: 'typing',
      is_typing: isTyping
    });
  }, [sendMessage]);

  const sendReadReceipt = useCallback((messageId: string | number) => {
    return sendMessage({
      type: 'read_receipt',
      message_id: typeof messageId === 'string' ? parseInt(messageId) : messageId
    });
  }, [sendMessage]);

  // Connect when chatId or jwt changes
  useEffect(() => {
    isManuallyClosedRef.current = false;
    
    if (chatId && jwt) {
      connect();
    } else {
      disconnect();
    }

    // Cleanup on unmount or when chatId/jwt changes
    return () => {
      disconnect();
    };
  }, [chatId, jwt]); // Only depend on chatId and jwt

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isManuallyClosedRef.current = true;
      cleanup();
    };
  }, [cleanup]);

  return {
    isConnected,
    connectionError,
    reconnectAttempts,
    connect,
    disconnect,
    sendMessage,
    sendChatMessage,
    sendTypingIndicator,
    sendReadReceipt
  };
};

// Notification WebSocket hook for global notifications
export const useNotificationWebSocket = (options: UseWebSocketOptions = {}) => {
  const { jwt } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isManuallyClosedRef = useRef(false);
  
  const {
    onMessage,
    onConnect,
    onDisconnect,
    onError,
    autoReconnect = true,
    reconnectInterval = 3000,
    maxReconnectAttempts = 5
  } = options;

  const cleanup = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onclose = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    // Don't connect if no jwt
    if (!jwt) {
      return;
    }

    // Don't create multiple connections
    if (wsRef.current && wsRef.current.readyState === WebSocket.CONNECTING) {
      return;
    }

    cleanup();
    
    try {
      const wsUrl = `wss://api-chat-app.liara.run/ws/notifications/?token=${jwt}`;
      wsRef.current = new WebSocket(wsUrl);
      
      wsRef.current.onopen = () => {
        console.log('Notification WebSocket connected');
        setIsConnected(true);
        setConnectionError(null);
        setReconnectAttempts(0);
        onConnect?.();
      };

      wsRef.current.onclose = (event) => {
        console.log('Notification WebSocket disconnected:', event.code, event.reason);
        setIsConnected(false);
        
        if (!isManuallyClosedRef.current && autoReconnect && reconnectAttempts < maxReconnectAttempts) {
          console.log(`Attempting to reconnect notifications (${reconnectAttempts + 1}/${maxReconnectAttempts})...`);
          
          reconnectTimeoutRef.current = setTimeout(() => {
            setReconnectAttempts(prev => prev + 1);
            connect();
          }, reconnectInterval);
        }
        
        onDisconnect?.();
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onMessage?.(data);
        } catch (error) {
          console.error('Failed to parse notification WebSocket message:', error);
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('Notification WebSocket error:', error);
        setConnectionError('Connection failed');
        onError?.(error);
      };
      
    } catch (error) {
      console.error('Failed to create notification WebSocket connection:', error);
      setConnectionError('Failed to create connection');
    }
  }, [jwt, onMessage, onConnect, onDisconnect, onError, autoReconnect, reconnectInterval, maxReconnectAttempts, reconnectAttempts, cleanup]);

  const disconnect = useCallback(() => {
    isManuallyClosedRef.current = true;
    cleanup();
    setIsConnected(false);
    setConnectionError(null);
    setReconnectAttempts(0);
  }, [cleanup]);

  // Connect when jwt changes
  useEffect(() => {
    isManuallyClosedRef.current = false;
    
    if (jwt) {
      connect();
    } else {
      disconnect();
    }

    // Cleanup on unmount or when jwt changes
    return () => {
      disconnect();
    };
  }, [jwt]); // Only depend on jwt

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isManuallyClosedRef.current = true;
      cleanup();
    };
  }, [cleanup]);

  return {
    isConnected,
    connectionError,
    reconnectAttempts,
    connect,
    disconnect
  };
};