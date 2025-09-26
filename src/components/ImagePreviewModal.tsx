import React, { useEffect, useRef, useCallback, useState } from 'react';
import { gsap } from 'gsap';
import ImageWithPlaceholder from './ImageWithPlaceholder';
import ConfirmDialog from './ConfirmDialog';

interface ProfileImage {
  id: number;
  image: string;
  uploaded_at: string;
}

interface ImagePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  images: ProfileImage[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
  getImageUrl: (imagePath: string) => string;
  onDeleteImage?: (imageId: number) => void;
  isDeleting?: boolean;
}

const ImagePreviewModal: React.FC<ImagePreviewModalProps> = React.memo(({
  isOpen,
  onClose,
  images,
  currentIndex,
  onIndexChange,
  getImageUrl,
  onDeleteImage,
  isDeleting = false
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  useEffect(() => {
    if (isOpen && modalRef.current && overlayRef.current && imageRef.current) {
      const tl = gsap.timeline();

      // Set initial states
      gsap.set(overlayRef.current, { opacity: 0 });
      gsap.set(modalRef.current, { scale: 0.8, opacity: 0 });
      gsap.set(imageRef.current, { scale: 0.9, opacity: 0 });

      // Animate in
      tl.to(overlayRef.current, {
        opacity: 1,
        duration: 0.3,
        ease: 'power2.out'
      })
      .to(modalRef.current, {
        scale: 1,
        opacity: 1,
        duration: 0.4,
        ease: 'power2.out'
      }, '-=0.2')
      .to(imageRef.current, {
        scale: 1,
        opacity: 1,
        duration: 0.3,
        ease: 'power2.out'
      }, '-=0.2');
    }
  }, [isOpen]);

  // Smooth image transition when currentIndex changes
  useEffect(() => {
    if (isOpen && imageRef.current) {
      gsap.fromTo(imageRef.current,
        { opacity: 0.7, scale: 0.98 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.3,
          ease: 'power2.out'
        }
      );
    }
  }, [currentIndex, isOpen]);

  const handleClose = useCallback(() => {
    if (modalRef.current && overlayRef.current && imageRef.current) {
      const tl = gsap.timeline({
        onComplete: onClose
      });

      tl.to(imageRef.current, {
        scale: 0.9,
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in'
      })
      .to(modalRef.current, {
        scale: 0.8,
        opacity: 0,
        duration: 0.3,
        ease: 'power2.in'
      }, '-=0.1')
      .to(overlayRef.current, {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.in'
      }, '-=0.2');
    }
  }, [onClose]);

  const handlePrev = useCallback(() => {
    const newIndex = currentIndex > 0 ? currentIndex - 1 : images.length - 1;
    onIndexChange(newIndex);
  }, [currentIndex, images.length, onIndexChange]);

  const handleNext = useCallback(() => {
    const newIndex = currentIndex < images.length - 1 ? currentIndex + 1 : 0;
    onIndexChange(newIndex);
  }, [currentIndex, images.length, onIndexChange]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') handleClose();
    if (e.key === 'ArrowLeft') handlePrev();
    if (e.key === 'ArrowRight') handleNext();
  }, [handlePrev, handleNext]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        ref={modalRef}
        className="relative max-w-2xl max-h-[90vh] mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute -top-12 right-0 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all duration-200 backdrop-blur-sm"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Delete button */}
        {onDeleteImage && (
          <button
            onClick={() => setIsDeleteDialogOpen(true)}
            className="absolute -top-12 right-12 z-10 p-2 rounded-full bg-red-500/90 hover:bg-red-500 text-white transition-all duration-200 backdrop-blur-sm"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}

        {/* Main image */}
        <div className="relative overflow-hidden rounded-2xl bg-gray-900/50 backdrop-blur-sm border border-white/10">
          <div ref={imageRef} key={currentIndex} className="w-full h-full min-h-[200px] max-h-[70vh] flex items-center justify-center">
            <ImageWithPlaceholder
              src={getImageUrl(images[currentIndex].image)}
              alt={`Profile ${currentIndex + 1}`}
              className="w-full h-full object-contain"
              placeholderText="U"
              size="xl"
            />
          </div>

          {/* Navigation arrows */}
          {images.length > 1 && (
            <>
              <button
                onClick={handlePrev}
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all duration-200 backdrop-blur-sm"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={handleNext}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all duration-200 backdrop-blur-sm"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}
        </div>

        {/* Dots indicator */}
        {images.length > 1 && (
          <div className="flex justify-center space-x-2 mt-6">
            {images.map((_, index) => (
              <button
                key={index}
                onClick={() => onIndexChange(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentIndex
                    ? 'bg-white scale-125'
                    : 'bg-white/40 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        )}

        {/* Image counter */}
        <div className="text-center mt-4">
          <span className="text-white/60 text-sm font-light">
            {currentIndex + 1} of {images.length}
          </span>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={async () => {
          if (onDeleteImage) {
            await onDeleteImage(images[currentIndex].id);
            setIsDeleteDialogOpen(false);
            onClose(); // Close the modal after successful deletion
          }
        }}
        title="Delete Profile Image"
        message="Are you sure you want to delete this profile image? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
      />
    </div>
  );
});

ImagePreviewModal.displayName = 'ImagePreviewModal';

export default ImagePreviewModal;