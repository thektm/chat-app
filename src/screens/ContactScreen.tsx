import React, { useEffect, useRef, useState, useCallback } from 'react';
import { gsap } from 'gsap';
import { useNavigation } from '../contexts/NavigationContext';
import { useAuth } from '../contexts/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';

interface ContactProfile {
  profile_id: string;
  user_id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  bio: string | null;
  profile_images: { id: number; image: string; uploaded_at: string; }[];
  last_seen: string;
  online_status: boolean;
}

interface Contact {
  id: number;
  target_user_profile: ContactProfile;
  tag_name: string;
  created_at: string;
}

interface ContactsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Contact[];
}

interface SearchProfile {
  id: number | null;
  target_user_profile: ContactProfile;
  tag_name: string;
  created_at: string | null;
}

// Add Contact Modal Component
const AddContactModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onContactAdded: () => void;
}> = ({ isOpen, onClose, onContactAdded }) => {
  const { authenticatedFetch } = useAuth();
  const [profileSearch, setProfileSearch] = useState('');
  const [searchResults, setSearchResults] = useState<SearchProfile[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<ContactProfile | null>(null);
  const [tagName, setTagName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');
  
  const modalRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setProfileSearch('');
      setSearchResults([]);
      setSelectedProfile(null);
      setTagName('');
      setError('');
      
      // Focus management and keyboard support
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  // Modal animations
  useEffect(() => {
    if (!modalRef.current || !overlayRef.current) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReducedMotion ? 0.1 : 0.3;

    if (isOpen) {
      // Entrance animation
      gsap.set(overlayRef.current, { opacity: 0 });
      gsap.set(modalRef.current, { opacity: 0, scale: prefersReducedMotion ? 1 : 0.8, y: prefersReducedMotion ? 0 : 50 });
      
      gsap.to(overlayRef.current, { opacity: 1, duration, ease: 'power2.out' });
      gsap.to(modalRef.current, { 
        opacity: 1, 
        scale: 1, 
        y: 0, 
        duration: prefersReducedMotion ? duration : 0.4, 
        ease: prefersReducedMotion ? 'power2.out' : 'back.out(1.7)', 
        delay: prefersReducedMotion ? 0 : 0.1 
      });
    } else {
      // Exit animation
      gsap.to(modalRef.current, { 
        opacity: 0, 
        scale: prefersReducedMotion ? 1 : 0.8, 
        y: prefersReducedMotion ? 0 : 50, 
        duration, 
        ease: 'power2.in' 
      });
      gsap.to(overlayRef.current, { 
        opacity: 0, 
        duration, 
        ease: 'power2.in',
        delay: prefersReducedMotion ? 0 : 0.1
      });
    }
  }, [isOpen]);

  // Debounced profile search
  const handleProfileSearch = useCallback(
    (term: string) => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      if (!term.trim()) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      // Remove @ if it's at the beginning
      const cleanTerm = term.startsWith('@') ? term.slice(1) : term;
      
      if (!cleanTerm.trim()) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const response = await authenticatedFetch(
            `https://api-chat-app.liara.run/api/contacts/search/?profile_id=${encodeURIComponent(cleanTerm)}`
          );
          if (response.ok) {
            const data: SearchProfile[] = await response.json();
            setSearchResults(data);
          } else {
            setSearchResults([]);
          }
        } catch (error) {
          console.error('Error searching profiles:', error);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      }, 300);
    },
    [authenticatedFetch]
  );

  useEffect(() => {
    handleProfileSearch(profileSearch);
  }, [profileSearch, handleProfileSearch]);

  const handleAddContact = async () => {
    if (!selectedProfile || !tagName.trim()) return;

    setIsAdding(true);
    setError('');

    try {
      const response = await authenticatedFetch('https://api-chat-app.liara.run/api/contacts/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          target_profile_id: selectedProfile.profile_id,
          tag_name: tagName.trim()
        })
      });

      if (response.ok) {
        // Success - close modal and refresh contacts
        onClose();
        onContactAdded();
      } else {
        const errorData = await response.json();
        setError(errorData.detail || 'Failed to add contact');
      }
    } catch (error) {
      setError('Network error occurred');
    } finally {
      setIsAdding(false);
    }
  };

  const getProfileInitials = (profile: ContactProfile) => {
    if (profile.first_name && profile.last_name) {
      return `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`;
    }
    return profile.username.charAt(0).toUpperCase();
  };

  const getProfileDisplayName = (profile: ContactProfile) => {
    if (profile.first_name && profile.last_name) {
      return `${profile.first_name} ${profile.last_name}`;
    }
    return profile.username;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Overlay */}
      <div 
        ref={overlayRef}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[60]"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div 
        ref={modalRef}
        className="relative w-full max-w-md bg-gray-800 rounded-2xl shadow-2xl border border-gray-700/50 overflow-hidden z-[61]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-gray-700/50">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Add Contact</h2>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-gray-700/50 transition-colors duration-200"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-gray-400 text-sm mt-2">Search for users by their profile ID</p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Profile Search Input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <span className="text-gray-400 font-mono">@</span>
            </div>
            <input
              type="text"
              placeholder="Enter profile ID (e.g., john_doe)"
              value={profileSearch}
              onChange={(e) => setProfileSearch(e.target.value)}
              className="w-full pl-8 pr-4 py-3 bg-gray-700/50 border border-gray-600/50 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
              aria-label="Search profile by ID"
              autoComplete="off"
            />
            {isSearching && (
              <div className="absolute inset-y-0 right-0 pr-4 flex items-center">
                <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
              </div>
            )}
          </div>

          {/* Content Area */}
          {selectedProfile ? (
            /* Add Contact Form */
            <div className="space-y-4">
              <div className="flex items-center space-x-3 p-3 rounded-xl bg-gray-700/30 border border-gray-600/30">
                {/* Selected Profile Avatar */}
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center overflow-hidden">
                  {selectedProfile.profile_images && selectedProfile.profile_images.length > 0 ? (
                    <img
                      src={`https://api-chat-app.liara.run${selectedProfile.profile_images[0].image}`}
                      alt={selectedProfile.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-white font-semibold text-sm">
                      {getProfileInitials(selectedProfile)}
                    </span>
                  )}
                </div>

                {/* Selected Profile Info */}
                <div className="flex-1 min-w-0">
                  <h4 className="text-white font-medium text-sm truncate">
                    {getProfileDisplayName(selectedProfile)}
                  </h4>
                  <p className="text-gray-400 text-xs truncate">@{selectedProfile.username}</p>
                </div>

                {/* Change Selection Button */}
                <button
                  onClick={() => {
                    setSelectedProfile(null);
                    setTagName('');
                    setError('');
                  }}
                  className="p-2 rounded-full hover:bg-gray-600/50 transition-colors duration-200"
                  aria-label="Change selection"
                >
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
                  </svg>
                </button>
              </div>

              {/* Tag Name Input */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Contact Tag *</label>
                <input
                  type="text"
                  placeholder="e.g., Friend, Colleague, Family"
                  value={tagName}
                  onChange={(e) => setTagName(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-600/50 border border-gray-500/50 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200"
                  aria-label="Contact tag name"
                  autoComplete="off"
                  required
                />
              </div>

              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-3">
                <button
                  onClick={() => {
                    setSelectedProfile(null);
                    setTagName('');
                    setError('');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-600/50 hover:bg-gray-600/70 text-gray-300 rounded-lg transition-all duration-200"
                  disabled={isAdding}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddContact}
                  disabled={!tagName.trim() || isAdding}
                  className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {isAdding ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                      Adding...
                    </>
                  ) : (
                    'Add Contact'
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Search Results */
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {searchResults.map((result, index) => {
                const profile = result.target_user_profile;
                return (
                  <div
                    key={profile.profile_id}
                    className="p-3 rounded-xl bg-gray-700/30 hover:bg-gray-700/50 transition-all duration-200 border border-gray-600/30"
                  >
                    <div className="flex items-center space-x-3">
                      {/* Avatar */}
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center overflow-hidden">
                        {profile.profile_images && profile.profile_images.length > 0 ? (
                          <img
                            src={`https://api-chat-app.liara.run${profile.profile_images[0].image}`}
                            alt={profile.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-white font-semibold text-sm">
                            {getProfileInitials(profile)}
                          </span>
                        )}
                      </div>

                      {/* Profile Info */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-white font-medium text-sm truncate">
                          {getProfileDisplayName(profile)}
                        </h4>
                        <p className="text-gray-400 text-xs truncate">@{profile.username}</p>
                        {profile.bio && (
                          <p className="text-gray-500 text-xs truncate mt-1">{profile.bio}</p>
                        )}
                      </div>

                      {/* Add Button */}
                      <button
                        onClick={() => {
                          setSelectedProfile(profile);
                          setTagName(''); // Reset tag name when selecting a new profile
                          setError(''); // Clear any previous errors
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white text-sm font-medium rounded-lg transition-all duration-200 hover:scale-105 shadow-lg shadow-blue-500/30"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
              
              {profileSearch.trim() && !isSearching && searchResults.length === 0 && (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-gray-700/50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <p className="text-gray-400 text-sm">No profiles found</p>
                  <p className="text-gray-500 text-xs mt-1">Try a different profile ID</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Skeleton component for loading state
const ContactSkeleton: React.FC<{ index: number; skeletonRef: (el: HTMLDivElement | null) => void }> = ({ index, skeletonRef }) => (
  <div
    ref={skeletonRef}
    className="group relative p-4 rounded-2xl bg-gray-800/30 border border-gray-700/30 backdrop-blur-sm overflow-hidden"
  >
    <div className="absolute inset-0 shimmer"></div>
    
    <div className="flex items-center space-x-4">
      {/* Avatar skeleton */}
      <div className="relative">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-gray-700 to-gray-800 ring-2 ring-gray-700/50 overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-gray-600 via-gray-500 to-gray-600 animate-pulse"></div>
        </div>
        <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gray-600/80"></div>
      </div>

      {/* Content skeleton */}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center justify-between">
          <div className="h-5 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded animate-pulse w-32"></div>
          <div className="h-3 bg-gray-700 rounded animate-pulse w-16"></div>
        </div>
        <div className="h-4 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded animate-pulse w-24"></div>
        <div className="h-3 bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 rounded animate-pulse w-40"></div>
      </div>
    </div>
  </div>
);

const ContactScreen: React.FC = () => {
  const { navigate, setHideNavbar } = useNavigation();
  const { authenticatedFetch } = useAuth();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searchResults, setSearchResults] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSkeletons, setShowSkeletons] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [contactToDelete, setContactToDelete] = useState<Contact | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [startingChatContactId, setStartingChatContactId] = useState<number | null>(null);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const contactRefs = useRef<(HTMLDivElement | null)[]>([]);
  const skeletonRefs = useRef<(HTMLDivElement | null)[]>([]);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch contacts on mount
  useEffect(() => {
    fetchContacts();
  }, []);

  // Hide/show navbar when modal is open/closed
  useEffect(() => {
    setHideNavbar(showAddModal);
  }, [showAddModal, setHideNavbar]);

  // Reset navbar visibility when component unmounts
  useEffect(() => {
    return () => {
      setHideNavbar(false);
    };
  }, [setHideNavbar]);

  const fetchContacts = async () => {
    try {
      setIsLoading(true);
      setShowSkeletons(true);
      setShowContacts(false);
      
      const response = await authenticatedFetch('https://api-chat-app.liara.run/api/contacts/');
      
      if (response.ok) {
        const data: ContactsResponse = await response.json();
        
        // Animate skeleton fade-out and show contacts after delay
        const timer = setTimeout(() => {
          setContacts(data.results);
          setShowContacts(true);
          setShowSkeletons(false);
        }, 800);

        // Simultaneously fade out skeletons
        const skeletonElements = skeletonRefs.current.filter(ref => ref !== null);
        if (skeletonElements.length > 0) {
          gsap.to(skeletonElements, {
            opacity: 0,
            duration: 0.8,
            ease: 'power2.out'
          });
        }

        return () => clearTimeout(timer);
      }
    } catch (error) {
      console.error('Error fetching contacts:', error);
      setTimeout(() => {
        setShowSkeletons(false);
        setShowContacts(true);
      }, 800);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteContact = async (contactId: number) => {
    setIsDeleting(true);
    try {
      const response = await authenticatedFetch(
        `https://api-chat-app.liara.run/api/contacts/${contactId}/`,
        {
          method: 'DELETE',
        }
      );

      if (response.status >= 200 && response.status < 300) {
        // Success - refresh contacts
        fetchContacts();
        setShowDeleteDialog(false);
        setContactToDelete(null);
      } else {
        console.error('Failed to delete contact:', response.status);
      }
    } catch (error) {
      console.error('Error deleting contact:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  // Debounced search
  const handleSearch = useCallback(
    (term: string) => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      if (!term.trim()) {
        setSearchResults([]);
        setIsSearching(false);
        return;
      }

      setIsSearching(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const response = await authenticatedFetch(
            `https://api-chat-app.liara.run/api/contacts/search/?q=${encodeURIComponent(term)}`
          );
          if (response.ok) {
            const data: ContactsResponse = await response.json();
            setSearchResults(data.results);
          }
        } catch (error) {
          console.error('Error searching contacts:', error);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      }, 300);
    },
    [authenticatedFetch]
  );

  useEffect(() => {
    handleSearch(searchTerm);
  }, [searchTerm, handleSearch]);

  // Animation effect for skeletons
  useEffect(() => {
    if (showSkeletons && skeletonRefs.current.length > 0) {
      const validRefs = skeletonRefs.current.filter(ref => ref !== null);
      
      if (validRefs.length > 0) {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        
        gsap.set(validRefs, { opacity: 0 });
        gsap.to(validRefs, {
          opacity: 1,
          duration: prefersReducedMotion ? 0.1 : 0.4,
          stagger: prefersReducedMotion ? 0 : 0.04,
          ease: 'power2.out'
        });
      }
    }
  }, [showSkeletons]);

  // Animation effect for contacts
  useEffect(() => {
    if (showContacts && contactRefs.current.length > 0) {
      const validRefs = contactRefs.current.filter(ref => ref !== null);

      if (validRefs.length > 0) {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        
        gsap.set(validRefs, { y: prefersReducedMotion ? 0 : 30, opacity: 0 });
        gsap.to(validRefs, {
          y: 0,
          opacity: 1,
          duration: prefersReducedMotion ? 0.1 : 0.6,
          stagger: prefersReducedMotion ? 0 : 0.04,
          ease: 'power2.out'
        });
      }
    }
  }, [showContacts, contacts, searchResults]);

  const formatLastSeen = (lastSeenString: string) => {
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
  };

  const getContactDisplayName = (profile: ContactProfile) => {
    if (profile.first_name && profile.last_name) {
      return `${profile.first_name} ${profile.last_name}`;
    }
    return profile.username;
  };

  const getContactInitials = (profile: ContactProfile) => {
    if (profile.first_name && profile.last_name) {
      return `${profile.first_name.charAt(0)}${profile.last_name.charAt(0)}`;
    }
    return profile.username.charAt(0).toUpperCase();
  };

  const getDisplayContacts = () => {
    return searchTerm.trim() ? searchResults : contacts;
  };

  const handleStartChat = async (contact: Contact) => {
    setIsStartingChat(true);
    setStartingChatContactId(contact.id);

    try {
      console.log('Starting chat with contact:', contact.target_user_profile.profile_id);
      
      const response = await authenticatedFetch('https://api-chat-app.liara.run/api/check-chat-room/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          other_profile_id: contact.target_user_profile.profile_id
        })
      });

      console.log('API response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('API response data:', data);
        
        if (data.chat_room_id) {
          const chatRoomId = data.chat_room_id;
          
          console.log('Navigating to chat with room ID:', chatRoomId);
          
          // Navigate to chat screen with chat room ID and contact info
          navigate('chat', { 
            chatId: chatRoomId.toString(),
            otherParticipant: JSON.stringify(contact.target_user_profile)
          });
        } else {
          console.error('No chat_room_id in response:', data);
          alert('Failed to create chat room. Please try again.');
        }
      } else {
        const errorData = await response.text();
        console.error('API error response:', errorData);
        alert(`Failed to create chat room: ${response.status}. Please try again.`);
      }
    } catch (error) {
      console.error('Network error starting chat:', error);
      alert('Network error occurred. Please check your connection and try again.');
    } finally {
      setIsStartingChat(false);
      setStartingChatContactId(null);
    }
  };

  return (
    <div ref={containerRef} className={`h-full flex flex-col bg-gradient-to-br from-gray-900 via-gray-800 to-black ${showAddModal ? 'relative z-0' : ''}`}>
      {/* Premium Header */}
      <header className={`flex items-center justify-between p-6 border-b border-gray-700/30 backdrop-blur-sm bg-gray-900/80 ${showAddModal ? 'pointer-events-none' : ''}`}>
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('chats')}
            className="p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 transition-all duration-200"
            aria-label="Go back"
            disabled={showAddModal}
          >
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div>
            <h1 className="text-2xl font-bold text-white">Contacts</h1>
            <p className="text-sm text-gray-400">{getDisplayContacts().length} contacts</p>
          </div>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          disabled={showAddModal}
          className="p-3 rounded-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          aria-label="Add contact"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </header>

      {/* Premium Search Bar */}
      <div className={`p-4 border-b border-gray-700/30 ${showAddModal ? 'pointer-events-none' : ''}`}>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search contacts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            disabled={showAddModal}
            className="w-full pl-12 pr-4 py-3 bg-gray-800/50 border border-gray-700/50 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Search contacts"
            autoComplete="off"
          />
          {isSearching && (
            <div className="absolute inset-y-0 right-0 pr-4 flex items-center">
              <div className="w-4 h-4 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
            </div>
          )}
        </div>
      </div>

      {/* Contacts List */}
      <div className={`flex-1 overflow-y-auto p-4 ${showAddModal ? 'pointer-events-none' : ''}`}>
        {showSkeletons ? (
          // Loading State - Skeleton Placeholders
          <div className="space-y-3">
            {Array.from({ length: 8 }, (_, index) => (
              <ContactSkeleton
                key={`skeleton-${index}`}
                index={index}
                skeletonRef={el => { skeletonRefs.current[index] = el; }}
              />
            ))}
          </div>
        ) : getDisplayContacts().length === 0 ? (
          // Empty State
          <div className="flex flex-col items-center justify-center h-full text-center px-6">
            <div className="w-24 h-24 bg-gradient-to-br from-gray-800/50 to-gray-900/50 rounded-full flex items-center justify-center mb-6 ring-1 ring-gray-700/30">
              <svg className="w-12 h-12 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
              </svg>
            </div>
            <h3 className="text-xl font-light text-gray-300 mb-3">
              {searchTerm.trim() ? 'No contacts found' : 'No contacts yet'}
            </h3>
            <p className="text-gray-500 font-light mb-8 max-w-sm leading-relaxed">
              {searchTerm.trim() 
                ? `No contacts match "${searchTerm.trim()}". Try a different search term.`
                : 'Add your first contact to start connecting with others'
              }
            </p>
            {!searchTerm.trim() && (
              <button
                onClick={() => setShowAddModal(true)}
                className="group relative px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white font-medium rounded-xl transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-blue-500/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:ring-offset-2 focus:ring-offset-gray-900"
              >
                <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-400/20 to-purple-400/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="relative flex items-center space-x-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                  </svg>
                  <span>Add Contact</span>
                </div>
              </button>
            )}
          </div>
        ) : (
          // Loaded State - Contact List
          <div className="space-y-3">
            {getDisplayContacts().map((contact, index) => {
              const profile = contact.target_user_profile;
              return (
                <div
                  key={contact.id}
                  ref={el => { contactRefs.current[index] = el; }}
                  className={`group relative p-4 rounded-2xl bg-gray-800/30 hover:bg-gray-700/40 transition-all duration-300 cursor-pointer hover:scale-[1.02] hover:shadow-xl hover:shadow-blue-500/10 border border-gray-700/30 hover:border-gray-600/50 backdrop-blur-sm ${
                    isStartingChat && startingChatContactId === contact.id ? 'opacity-75 pointer-events-none' : ''
                  } ${showAddModal ? 'pointer-events-none opacity-50' : ''}`}
                  onClick={() => !showAddModal && handleStartChat(contact)}
                >
                  {/* Loading overlay */}
                  {isStartingChat && startingChatContactId === contact.id && (
                    <div className="absolute inset-0 rounded-2xl bg-gray-900/50 backdrop-blur-sm flex items-center justify-center z-10">
                      <div className="flex flex-col items-center space-y-2">
                        <div className="w-6 h-6 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                        <span className="text-xs text-blue-400 font-medium">Starting chat...</span>
                      </div>
                    </div>
                  )}
                  
                  {/* Subtle gradient overlay on hover */}
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                  <div className="relative flex items-center space-x-4">
                    {/* Avatar with premium styling */}
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-gray-600 to-gray-800 flex items-center justify-center overflow-hidden ring-2 ring-gray-700/50 group-hover:ring-blue-500/30 transition-all duration-300 shadow-lg">
                        {profile.profile_images && profile.profile_images.length > 0 ? (
                          <img
                            src={`https://api-chat-app.liara.run${profile.profile_images[0].image}`}
                            alt={profile.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-white font-semibold text-lg">
                            {getContactInitials(profile)}
                          </span>
                        )}
                      </div>
                      {/* Online status indicator */}
                      <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-gray-900 transition-all duration-300 ${
                        profile.online_status
                          ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)]'
                          : 'bg-gray-500 shadow-sm'
                      }`}></div>
                    </div>

                    {/* Contact info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="text-white font-semibold text-lg truncate group-hover:text-blue-300 transition-colors duration-300">
                          {getContactDisplayName(profile)}
                        </h3>
                        <span className="text-xs text-gray-500 font-light ml-2 flex-shrink-0">
                          {profile.online_status ? 'Online' : formatLastSeen(profile.last_seen)}
                        </span>
                      </div>

                      <div className="flex items-center space-x-3 mb-1">
                        <p className="text-gray-400 text-sm font-light truncate">
                          @{profile.username}
                        </p>
                        {contact.tag_name && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {contact.tag_name}
                          </span>
                        )}
                      </div>

                      {profile.bio && (
                        <p className="text-gray-500 text-sm font-light truncate">
                          {profile.bio}
                        </p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-col space-y-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!showAddModal) {
                            handleStartChat(contact);
                          }
                        }}
                        disabled={(isStartingChat && startingChatContactId === contact.id) || showAddModal}
                        className="p-2 rounded-full bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 hover:text-blue-300 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Message contact"
                      >
                        {isStartingChat && startingChatContactId === contact.id ? (
                          <div className="w-4 h-4 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                        )}
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!showAddModal) {
                            setContactToDelete(contact);
                            setShowDeleteDialog(true);
                          }
                        }}
                        disabled={showAddModal}
                        className="p-2 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-400 hover:text-red-300 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Delete contact"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Bottom accent line */}
                  <div className="absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-gray-600/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Contact Modal */}
      <AddContactModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onContactAdded={() => {
          fetchContacts(); // Refresh the contact list
        }}
      />

      {/* Delete Contact Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => {
          setShowDeleteDialog(false);
          setContactToDelete(null);
        }}
        onConfirm={() => {
          if (contactToDelete) {
            deleteContact(contactToDelete.id);
          }
        }}
        title="Delete Contact"
        message={`Are you sure you want to delete ${contactToDelete ? getContactDisplayName(contactToDelete.target_user_profile) : 'this contact'}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default ContactScreen;