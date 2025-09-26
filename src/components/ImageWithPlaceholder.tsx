import React from 'react';

interface ImageWithPlaceholderProps {
  src: string;
  alt: string;
  className?: string;
  placeholderText?: string;
  containerClassName?: string;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const ImageWithPlaceholder: React.FC<ImageWithPlaceholderProps> = ({
  src,
  alt,
  className = '',
  placeholderText,
  containerClassName = '',
  onClick,
  size = 'md'
}) => {
  const [hasError, setHasError] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  const handleError = () => {
    setHasError(true);
    setIsLoading(false);
  };

  const handleLoad = () => {
    setIsLoading(false);
  };

  const getPlaceholderText = () => {
    if (placeholderText) return placeholderText;
    // Extract initials from alt text or use default
    const words = alt.split(' ');
    if (words.length >= 2) {
      return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
    }
    return alt.charAt(0).toUpperCase() || 'U';
  };

  const getTextSizeClass = () => {
    switch (size) {
      case 'sm': return 'text-sm';
      case 'lg': return 'text-2xl';
      case 'xl': return 'text-4xl';
      default: return 'text-lg';
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${containerClassName}`}
      onClick={onClick}
    >
      {hasError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-600 to-gray-800 text-white font-bold">
          <span className={getTextSizeClass()}>
            {getPlaceholderText()}
          </span>
        </div>
      ) : (
        <>
          <img
            src={src}
            alt={alt}
            className={`${className} ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
            onError={handleError}
            onLoad={handleLoad}
          />
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-600 to-gray-800 text-white font-bold animate-pulse">
              <span className={getTextSizeClass()}>
                {getPlaceholderText()}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ImageWithPlaceholder;