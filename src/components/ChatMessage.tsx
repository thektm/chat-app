import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Message } from '../contexts/ChatContext';

interface ChatMessageProps {
  message: Message;
  isMe: boolean;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showAvatar?: boolean;
  animate?: boolean;
  animationDelay?: number;
  isNewMessage?: boolean;
}

const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isMe,
  isFirstInGroup,
  isLastInGroup,
  showAvatar = true,
  animate = true,
  animationDelay = 0,
  isNewMessage = false
}) => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [hasAnimated, setHasAnimated] = useState(!isNewMessage);
  const animationCompleteRef = useRef(false);

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const getInitials = (profile: any) => {
    if (profile.first_name && profile.last_name) {
      return `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`.toUpperCase();
    }
    return profile.username?.charAt(0).toUpperCase() || '?';
  };

  const getAvatarImage = (profile: any) => {
    if (profile.profile_images && profile.profile_images.length > 0) {
      return profile.profile_images[0].image;
    }
    return null;
  };

  // Determine if we should show animation
  const shouldAnimate = animate && !prefersReducedMotion && isNewMessage && !hasAnimated;

  return (
    <motion.div
      data-message-id={message.id}
      className={`flex ${isMe ? 'justify-end' : 'justify-start'} message-group-hover rounded-lg p-2 -m-2`}
      initial={shouldAnimate ? {
        opacity: 0,
        y: 20,
        scale: 0.8,
        rotateX: -15
      } : false}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        rotateX: 0
      }}
      transition={shouldAnimate ? {
        duration: 0.65,
        delay: animationDelay,
        ease: [0.34, 1.56, 0.64, 1],
        type: "tween"
      } : { duration: 0 }}
      style={{
        willChange: shouldAnimate ? 'transform, opacity' : 'auto',
        backfaceVisibility: 'hidden',
        perspective: 1000,
        transformStyle: 'preserve-3d'
      }}
      onAnimationComplete={() => {
        if (shouldAnimate && !animationCompleteRef.current) {
          animationCompleteRef.current = true;
          // Use requestAnimationFrame to prevent infinite re-renders
          requestAnimationFrame(() => {
            setHasAnimated(true);
          });
        }
      }}
      layout={false}
    >
      <div className={`flex max-w-xs lg:max-w-md xl:max-w-lg ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Avatar */}
        {!isMe && showAvatar && isFirstInGroup && (
          <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center mr-3 flex-shrink-0 shadow-md border border-gray-600/30">
            {getAvatarImage(message.sender_profile) ? (
              <img 
                src={getAvatarImage(message.sender_profile)} 
                alt={message.sender_profile.username} 
                className="w-full h-full rounded-full object-cover"
                onError={(e) => {
                  // Fallback to initials if image fails to load
                  e.currentTarget.style.display = 'none';
                  const nextElement = e.currentTarget.nextElementSibling as HTMLElement;
                  if (nextElement) {
                    nextElement.style.display = 'flex';
                  }
                }}
              />
            ) : (
              <span className="text-xs font-semibold text-gray-300">
                {getInitials(message.sender_profile)}
              </span>
            )}
            {/* Online status indicator for avatar */}
            {message.sender_profile.online_status && (
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-900 shadow-sm"></div>
            )}
          </div>
        )}
        {!isMe && showAvatar && !isFirstInGroup && <div className="w-8 h-8 mr-3 flex-shrink-0" />}

        {/* Message Content */}
        <div className={`relative ${isMe ? 'ml-12' : 'mr-12'}`}>
          {/* Sender name for group chats */}
          {!isMe && isFirstInGroup && (
            <div className="mb-1 ml-1">
              <span className="text-xs font-medium text-gray-400">
                {message.sender_profile.first_name && message.sender_profile.last_name 
                  ? `${message.sender_profile.first_name} ${message.sender_profile.last_name}`
                  : message.sender_profile.username
                }
              </span>
            </div>
          )}

          {/* Message Bubble */}
          <div
            className={`px-4 py-3 rounded-2xl shadow-lg backdrop-blur-sm border message-bubble-hover ${
              isMe
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white border-blue-400/30 shadow-blue-500/20'
                : 'bg-gray-800/80 text-gray-100 border-gray-700/50'
            } ${
              isFirstInGroup ? (isMe ? 'rounded-br-md' : 'rounded-bl-md') : ''
            } ${
              isLastInGroup ? (isMe ? 'rounded-tr-md' : 'rounded-tl-md') : ''
            }`}
          >
            {/* Voice message */}
            {message.voice_message && (
              <div className="flex items-center space-x-3 mb-2">
                <button className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors duration-200">
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                  </svg>
                </button>
                <div className="flex-1">
                  <div className="w-full bg-white/10 rounded-full h-2">
                    <div className="bg-white/30 h-2 rounded-full w-1/3"></div>
                  </div>
                  <span className="text-xs opacity-75 mt-1 block">Voice message • 0:15</span>
                </div>
              </div>
            )}

            {/* Text content */}
            {message.content && (
              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                {message.content}
              </p>
            )}
          </div>

          {/* Message metadata */}
          <div className={`flex items-center mt-1 space-x-1 message-metadata ${
            isMe ? 'justify-end' : 'justify-start'
          }`}>
            <span className="text-xs text-gray-500 font-light">
              {formatTime(message.timestamp)}
            </span>
            {/* Read receipt for sent messages */}
            {isMe && (
              <div className="flex items-center">
                {message.is_read ? (
                  <svg className="w-3 h-3 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-3 h-3 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ChatMessage;