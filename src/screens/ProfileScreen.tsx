import React, { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useAuth } from '../contexts/AuthContext';
import { useNavigation } from '../contexts/NavigationContext';
import ImagePreviewModal from '../components/ImagePreviewModal';
import ImageWithPlaceholder from '../components/ImageWithPlaceholder';
import ConfirmDialog from '../components/ConfirmDialog';

interface ProfileImage {
  id: number;
  image: string;
  uploaded_at: string;
}

const ProfileScreen: React.FC = () => {
  const { user, updateProfile, fetchProfile, authenticatedFetch } = useAuth();
  const { navigate, setHideNavbar } = useNavigation();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [error, setError] = useState('');
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [imageToDelete, setImageToDelete] = useState<number | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    bio: user?.bio || '',
    profileImages: [] as File[],
    existingImages: user?.profile_images || [],
    profileId: user?.profile_id || '',
    email: user?.email || ''
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Update form data when user data changes
  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        bio: user.bio || '',
        profileImages: [],
        existingImages: user.profile_images || [],
        profileId: user.profile_id || '',
        email: user.email || ''
      });
    }
  }, [user]);

  // Handle navbar visibility based on edit mode
  useEffect(() => {
    setHideNavbar(isEditing);
    
    // Cleanup: show navbar when component unmounts
    return () => {
      setHideNavbar(false);
    };
  }, [isEditing, setHideNavbar]);

  // Animation effect
  useEffect(() => {
    if (containerRef.current && profileRef.current) {
      const tl = gsap.timeline();

      gsap.set(profileRef.current, { y: 30, opacity: 0 });
      tl.to(profileRef.current, {
        y: 0,
        opacity: 1,
        duration: 0.8,
        ease: 'power2.out'
      });
    }
  }, [isEditing]);

  // Load fresh profile data
  const loadProfile = async () => {
    setIsLoadingProfile(true);
    try {
      await fetchProfile();
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  // Handle image change
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const totalImages = formData.existingImages.length + formData.profileImages.length + files.length;

    if (totalImages > 3) {
      setError('Maximum 3 profile images allowed');
      return;
    }

    setFormData(prev => ({
      ...prev,
      profileImages: [...prev.profileImages, ...files]
    }));
    setError('');
  };

  // Remove new image
  const removeNewImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      profileImages: prev.profileImages.filter((_, i) => i !== index)
    }));
  };

  // Remove existing image (this would need backend support)
  const removeExistingImage = (imageId: number) => {
    setImageToDelete(imageId);
    setIsDeleteDialogOpen(true);
  };

  // Handle actual image deletion
  const handleDeleteImage = async (imageId?: number) => {
    const targetImageId = imageId || imageToDelete;
    if (!targetImageId) return;

    setIsLoading(true);
    try {
      const response = await authenticatedFetch(`https://api-chat-app.liara.run/api/profile/images/${targetImageId}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Successfully deleted, refresh profile data
        await loadProfile();
        setIsDeleteDialogOpen(false);
        setImageToDelete(null);
      } else {
        setError('Failed to delete image');
      }
    } catch (error) {
      console.error('Error deleting image:', error);
      setError('Failed to delete image');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    // Validation
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError('First name and last name are required');
      setIsLoading(false);
      return;
    }

    if (formData.firstName.length > 40 || formData.lastName.length > 40) {
      setError('First name and last name must be 40 characters or less');
      setIsLoading(false);
      return;
    }

    if (!formData.email.trim()) {
      setError('Email is required');
      setIsLoading(false);
      return;
    }

    if (!formData.profileId.trim()) {
      setError('Profile ID is required');
      setIsLoading(false);
      return;
    }

    if (formData.profileId.length > 40) {
      setError('Profile ID must be 40 characters or less');
      setIsLoading(false);
      return;
    }

    const submitFormData = new FormData();
    submitFormData.append('first_name', formData.firstName.trim());
    submitFormData.append('last_name', formData.lastName.trim());
    if (formData.bio.trim()) {
      submitFormData.append('bio', formData.bio.trim());
    }
    submitFormData.append('email', formData.email.trim());
    submitFormData.append('profile_id', formData.profileId.trim());

    // Add new images
    formData.profileImages.forEach((image, index) => {
      submitFormData.append('profile_images', image);
    });

    // Note: Removing existing images would require additional API calls
    // For now, we're only adding new images

    const result = await updateProfile(submitFormData);
    setIsLoading(false);

    if (result.success) {
      setIsEditing(false);
      // Reload profile to get updated data
      await loadProfile();
    } else {
      setError(result.error || 'Failed to update profile');
    }
  };

  // Handle cancel editing
  const handleCancel = () => {
    setFormData({
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      bio: user?.bio || '',
      profileImages: [],
      existingImages: user?.profile_images || [],
      profileId: user?.profile_id || '',
      email: user?.email || ''
    });
    setIsEditing(false);
    setError('');
  };

  // Get complete image URL
  const getImageUrl = (imagePath: string) => {
    if (imagePath.startsWith('http')) {
      return imagePath;
    }
    return `https://api-chat-app.liara.run${imagePath}`;
  };

  // Get user display name
  const getDisplayName = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    return user?.username || 'User';
  };

  // Get user initials
  const getInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`;
    }
    return user?.username?.charAt(0).toUpperCase() || 'U';
  };

  if (isLoadingProfile) {
    return (
      <div className="h-full flex flex-col gradient-bg force-gpu">
        {/* Premium Header Skeleton */}
        <header className="flex items-center justify-between p-6 border-b border-gray-700/30 header-blur bg-gray-900/80 force-gpu">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 bg-gray-700/50 rounded-full animate-pulse"></div>
            <div>
              <div className="h-6 bg-gray-700/50 rounded w-24 animate-pulse mb-1"></div>
              <div className="h-4 bg-gray-700/30 rounded w-16 animate-pulse"></div>
            </div>
          </div>
        </header>

        {/* Profile Content Skeleton */}
        <div className="flex-1 p-6">
          <div className="max-w-2xl mx-auto">
            <div className="bg-gray-800/30 backdrop-blur-sm rounded-2xl p-6 border border-gray-700/30">
              {/* Avatar skeleton */}
              <div className="text-center mb-6">
                <div className="w-24 h-24 bg-gray-700/50 rounded-full mx-auto mb-4 animate-pulse"></div>
                <div className="h-6 bg-gray-700/50 rounded w-32 mx-auto mb-2 animate-pulse"></div>
                <div className="h-4 bg-gray-700/30 rounded w-24 mx-auto animate-pulse"></div>
              </div>

              {/* Form fields skeleton */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="h-12 bg-gray-700/30 rounded-xl animate-pulse"></div>
                  <div className="h-12 bg-gray-700/30 rounded-xl animate-pulse"></div>
                </div>
                <div className="h-24 bg-gray-700/30 rounded-xl animate-pulse"></div>
                <div className="h-32 bg-gray-700/30 rounded-xl animate-pulse"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full flex flex-col gradient-bg force-gpu">
      {/* Premium Header */}
      <header className="flex items-center justify-between p-6 border-b border-gray-700/30 header-blur bg-gray-900/80 force-gpu">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => isEditing ? setIsEditing(false) : navigate('chats')}
            className="p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 chat-button-hover"
            aria-label={isEditing ? "Cancel edit" : "Go back"}
          >
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div>
            <h1 className="text-2xl font-bold text-white">
              {isEditing ? 'Edit Profile' : 'Profile'}
            </h1>
            <p className="text-sm text-gray-400">
              {isEditing ? 'Update your information' : 'Manage your profile'}
            </p>
          </div>
        </div>

        {!isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="p-3 rounded-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transition-all duration-300 hover:scale-105"
            aria-label="Edit profile"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
        )}
      </header>

      {/* Profile Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto">
          <div
            ref={profileRef}
            className="bg-gray-800/30 backdrop-blur-sm rounded-2xl border border-gray-700/30 shadow-xl overflow-hidden"
          >
            {!isEditing ? (
              /* View Mode */
              <div className="p-6">
                {/* Profile Header */}
                <div className="text-center mb-8">
                  <div className="relative mb-6">
                    {/* Profile Images Display */}
                    {formData.existingImages.length > 0 ? (
                      <div className="flex flex-col items-center space-y-4">
                        {/* Main profile image (latest) */}
                        <div
                          className="w-32 h-32 rounded-full overflow-hidden border-4 border-gray-700/50 shadow-2xl cursor-pointer hover:border-blue-500/50 transition-all duration-300 hover:scale-105"
                          onClick={() => {
                            setCurrentImageIndex(0);
                            setIsImageModalOpen(true);
                          }}
                        >
                          <ImageWithPlaceholder
                            src={getImageUrl(formData.existingImages[0].image)}
                            alt="Profile"
                            className="w-full h-full object-cover"
                            placeholderText={getInitials()}
                            size="xl"
                          />
                        </div>

                        {/* Animated dots indicator */}
                        {formData.existingImages.length > 1 && (
                          <div className="flex space-x-2">
                            {formData.existingImages.map((_, index) => (
                              <div
                                key={index}
                                className={`w-2 h-2 rounded-full ${
                                  index === 0
                                    ? 'bg-blue-500'
                                    : index === 2
                                    ? 'bg-white'
                                    : 'bg-gray-600'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-32 h-32 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center mx-auto shadow-2xl">
                        <span className="text-3xl font-bold text-white">
                          {getInitials()}
                        </span>
                      </div>
                    )}
                  </div>

                  <h2 className="text-2xl font-bold text-white mb-2">
                    {getDisplayName()}
                  </h2>
                  <p className="text-gray-400 font-light text-lg mb-1">
                    @{user?.username}
                  </p>
                  {user?.bio && (
                    <p className="text-gray-300 font-light max-w-md mx-auto">
                      {user.bio}
                    </p>
                  )}
                </div>

                {/* Profile Details */}
                <div className="space-y-4">
                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <label className="text-sm font-medium text-gray-300 block mb-1">Email</label>
                    <p className="text-white font-light">{user?.email || 'Not provided'}</p>
                  </div>

                  <div className="bg-gray-700/30 rounded-xl p-4">
                    <label className="text-sm font-medium text-gray-300 block mb-1">Profile ID</label>
                    <p className="text-white font-light font-mono text-sm">{user?.profile_id || 'Not available'}</p>
                  </div>

                  {user?.last_seen && (
                    <div className="bg-gray-700/30 rounded-xl p-4">
                      <label className="text-sm font-medium text-gray-300 block mb-1">Last Seen</label>
                      <p className="text-white font-light">
                        {new Date(user.last_seen).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Edit Mode */
              <form ref={formRef} onSubmit={handleSubmit} className="p-6">
                <div className="space-y-6">
                  {/* Profile Images */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-3">
                      Profile Images (Max 3)
                    </label>

                    {/* Existing Images */}
                    {formData.existingImages.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs text-gray-400 mb-2">Current images:</p>
                        <div className="flex gap-3">
                          {formData.existingImages.map((image) => (
                            <div key={image.id} className="relative group">
                              <div className="w-16 h-16 rounded-lg overflow-hidden border border-gray-600/50">
                                <ImageWithPlaceholder
                                  src={getImageUrl(image.image)}
                                  alt="Profile"
                                  className="w-full h-full object-cover"
                                  placeholderText={getInitials()}
                                  size="sm"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => removeExistingImage(image.id)}
                                className="absolute bottom-1 right-1 w-5 h-5 bg-red-500/90 hover:bg-red-500 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-110"
                              >
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* New Images */}
                    {formData.profileImages.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs text-gray-400 mb-2">New images to upload:</p>
                        <div className="flex gap-3">
                          {formData.profileImages.map((image, index) => (
                            <div key={index} className="relative group">
                              <div className="w-16 h-16 rounded-lg overflow-hidden border border-blue-500/50">
                                <ImageWithPlaceholder
                                  src={URL.createObjectURL(image)}
                                  alt={`New ${index + 1}`}
                                  className="w-full h-full object-cover"
                                  placeholderText={getInitials()}
                                  size="sm"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => removeNewImage(index)}
                                className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                              >
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Upload Button */}
                    {(formData.existingImages.length + formData.profileImages.length) < 3 && (
                      <div>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageChange}
                          className="hidden"
                          id="profile-images"
                        />
                        <label
                          htmlFor="profile-images"
                          className="inline-flex items-center px-4 py-2 bg-gray-700/50 hover:bg-gray-600/50 border border-gray-600/50 rounded-xl cursor-pointer transition-all duration-200 hover:border-gray-500/50"
                        >
                          <svg className="w-4 h-4 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                          <span className="text-sm text-gray-300">Add Images</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* First Name & Last Name */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="firstName" className="block text-sm font-medium text-gray-300 mb-2">
                        First Name *
                      </label>
                      <input
                        type="text"
                        id="firstName"
                        value={formData.firstName}
                        onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                        maxLength={40}
                        className="w-full bg-gray-700/50 border border-gray-600/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                        placeholder="Enter first name"
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="lastName" className="block text-sm font-medium text-gray-300 mb-2">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        id="lastName"
                        value={formData.lastName}
                        onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                        maxLength={40}
                        className="w-full bg-gray-700/50 border border-gray-600/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                        placeholder="Enter last name"
                        required
                      />
                    </div>
                  </div>

                  {/* Profile ID */}
                  <div>
                    <label htmlFor="profileId" className="block text-sm font-medium text-gray-300 mb-2">
                      Profile ID *
                    </label>
                    <input
                      type="text"
                      id="profileId"
                      value={formData.profileId}
                      onChange={(e) => setFormData(prev => ({ ...prev, profileId: e.target.value }))}
                      maxLength={40}
                      className="w-full bg-gray-700/50 border border-gray-600/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                      placeholder="Enter profile ID"
                      required
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                      Email *
                    </label>
                    <input
                      type="email"
                      id="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full bg-gray-700/50 border border-gray-600/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                      placeholder="Enter email address"
                      required
                    />
                  </div>

                  {/* Bio */}
                  <div>
                    <label htmlFor="bio" className="block text-sm font-medium text-gray-300 mb-2">
                      Bio
                    </label>
                    <textarea
                      id="bio"
                      value={formData.bio}
                      onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                      rows={4}
                      className="w-full bg-gray-700/50 border border-gray-600/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 resize-none"
                      placeholder="Tell us about yourself..."
                    />
                  </div>

                  {/* Error Message */}
                  {error && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
                      <p className="text-red-400 text-sm font-light">{error}</p>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={isLoading}
                      className="flex-1 px-4 py-3 bg-gray-700/50 hover:bg-gray-600/50 text-gray-300 hover:text-white rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isLoading || !formData.firstName.trim() || !formData.lastName.trim()}
                      className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 flex items-center justify-center space-x-2"
                    >
                      {isLoading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Updating...</span>
                        </>
                      ) : (
                        <span>Update Profile</span>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      <ImagePreviewModal
        isOpen={isImageModalOpen}
        onClose={() => setIsImageModalOpen(false)}
        images={formData.existingImages}
        currentIndex={currentImageIndex}
        onIndexChange={setCurrentImageIndex}
        getImageUrl={getImageUrl}
        onDeleteImage={handleDeleteImage}
        isDeleting={isLoading}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setImageToDelete(null);
        }}
        onConfirm={handleDeleteImage}
        title="Delete Profile Image"
        message="Are you sure you want to delete this profile image? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isLoading}
      />
    </div>
  );
};

export default ProfileScreen;