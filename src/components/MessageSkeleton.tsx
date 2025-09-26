import React from 'react';

interface MessageSkeletonProps {
  isMe?: boolean;
  showAvatar?: boolean;
  messageCount?: number;
}

const MessageSkeleton: React.FC<MessageSkeletonProps> = ({ 
  isMe = false, 
  showAvatar = true,
  messageCount = 1 
}) => {
  // Predefined consistent widths and heights for stable skeleton
  const messageConfigs = [
    { width: 0.65, height: 48 },
    { width: 0.45, height: 44 },
    { width: 0.75, height: 52 },
    { width: 0.55, height: 46 },
    { width: 0.70, height: 50 }
  ];

  return (
    <div className="space-y-4">
      {Array.from({ length: messageCount }).map((_, index) => {
        const config = messageConfigs[index % messageConfigs.length];
        
        return (
          <div
            key={index}
            className={`flex ${isMe ? 'justify-end' : 'justify-start'} animate-pulse`}
          >
            <div className={`flex max-w-xs lg:max-w-md xl:max-w-lg ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
              {/* Avatar skeleton */}
              {!isMe && showAvatar && (
                <div className="w-8 h-8 bg-gradient-to-br from-gray-700 to-gray-800 rounded-full mr-3 flex-shrink-0 shimmer"></div>
              )}

              {/* Message content skeleton */}
              <div className={`relative ${isMe ? 'ml-12' : 'mr-12'}`} style={{ width: `${config.width * 100}%` }}>
                {/* Sender name skeleton for non-me messages */}
                {!isMe && index === 0 && (
                  <div className="mb-1 ml-1">
                    <div className="h-3 bg-gradient-to-r from-gray-700 to-gray-800 rounded-full w-20 shimmer"></div>
                  </div>
                )}

                {/* Message bubble skeleton */}
                <div
                  className={`rounded-2xl shadow-lg backdrop-blur-sm border shimmer ${
                    isMe
                      ? 'bg-gradient-to-r from-blue-700/50 to-blue-800/50 border-blue-600/30'
                      : 'bg-gradient-to-r from-gray-700 to-gray-800 border-gray-600/50'
                  }`}
                  style={{ height: `${config.height}px` }}
                >
                  <div className="p-4 space-y-2">
                    {/* Message lines */}
                    <div className="space-y-2">
                      <div className={`h-3 rounded-full shimmer ${
                        isMe ? 'bg-blue-600/30' : 'bg-gray-600/50'
                      }`} style={{ width: '100%' }}></div>
                      {config.height > 50 && (
                        <div className={`h-3 rounded-full shimmer ${
                          isMe ? 'bg-blue-600/30' : 'bg-gray-600/50'
                        }`} style={{ width: '70%' }}></div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Timestamp skeleton */}
                <div className={`flex items-center mt-1 space-x-1 ${
                  isMe ? 'justify-end' : 'justify-start'
                }`}>
                  <div className="h-2 bg-gradient-to-r from-gray-700 to-gray-800 rounded-full w-8 shimmer"></div>
                  {isMe && (
                    <div className="w-3 h-3 bg-gradient-to-r from-gray-700 to-gray-800 rounded shimmer"></div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// Skeleton for date separator
export const DateSeparatorSkeleton: React.FC = () => (
  <div className="flex items-center justify-center mb-6 animate-pulse">
    <div className="bg-gradient-to-r from-gray-700 to-gray-800 px-4 py-2 rounded-full border border-gray-600/50 shimmer">
      <div className="h-3 w-16 bg-gray-600/50 rounded-full"></div>
    </div>
  </div>
);

// Complete loading skeleton that mimics the chat layout
export const ChatLoadingSkeleton: React.FC = () => (
  <div className="space-y-6">
    {/* Date separator */}
    <DateSeparatorSkeleton />
    
    {/* Conversation flow skeleton */}
    <div className="space-y-4">
      <MessageSkeleton isMe={false} showAvatar={true} messageCount={2} />
      <MessageSkeleton isMe={true} showAvatar={false} messageCount={1} />
      <MessageSkeleton isMe={false} showAvatar={false} messageCount={1} />
      <MessageSkeleton isMe={true} showAvatar={false} messageCount={3} />
      <MessageSkeleton isMe={false} showAvatar={false} messageCount={1} />
    </div>
  </div>
);

export default MessageSkeleton;