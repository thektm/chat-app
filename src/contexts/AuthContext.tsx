import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  firstName?: string;
  lastName?: string;
  bio?: string;
  profile_id?: string;
  profile_images?: ProfileImage[];
  last_seen?: string;
  online_status?: boolean;
  // add more fields as per backend
}

export interface ProfileImage {
  id: number;
  image: string;
  uploaded_at: string;
}

interface AuthContextType {
  user: User | null;
  jwt: string | null;
  refresh: string | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string; needsProfileCompletion?: boolean }>;
  register: (username: string, password: string, password2: string, email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  profileLoaded: boolean;
  authenticatedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  fetchProfile: () => Promise<User | null>;
  updateProfile: (data: FormData) => Promise<{ success: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [jwt, setJwt] = useState<string | null>(null);
  const [refresh, setRefresh] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const decodeJWT = (token: string) => {
    try {
      const payload = token.split('.')[1];
      const decoded = JSON.parse(atob(payload));
      return decoded;
    } catch (error) {
      return null;
    }
  };

  const login = async (username: string, password: string): Promise<{ success: boolean; error?: string; needsProfileCompletion?: boolean }> => {
    try {
      const response = await fetch('https://api-chat-app.liara.run/api/auth/login/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });
      if (response.ok) {
        const data = await response.json();
        const decoded = decodeJWT(data.access);
        if (!decoded) {
          return { success: false, error: 'Invalid token' };
        }
        const userData: User = {
          id: decoded.user_id.toString(),
          username: decoded.username,
          email: '',
          avatar: '',
        };
        setUser(userData);
        setJwt(data.access);
        setRefresh(data.refresh);
        localStorage.setItem('userofchatter', JSON.stringify(userData));
        localStorage.setItem('access_tokenofchatter', data.access);
        localStorage.setItem('refresh_tokenofchatter', data.refresh);
        
        // Fetch complete profile data to determine if profile completion is needed
        try {
          const profileResponse = await fetch('https://api-chat-app.liara.run/api/profile/', {
            headers: {
              'Authorization': `Bearer ${data.access}`,
            },
          });

          if (profileResponse.ok) {
            const profileData = await profileResponse.json();
            const completeUserData: User = {
              id: profileData.user_id.toString(),
              username: profileData.username,
              email: profileData.email,
              firstName: profileData.first_name,
              lastName: profileData.last_name,
              bio: profileData.bio,
              profile_id: profileData.profile_id,
              profile_images: profileData.profile_images,
              last_seen: profileData.last_seen,
              online_status: profileData.online_status,
            };

            // Update user state with complete profile data
            setUser(completeUserData);
            setProfileLoaded(true);
            localStorage.setItem('userofchatter', JSON.stringify(completeUserData));

            // Check if profile completion is needed
            const needsProfileCompletion = !completeUserData.firstName?.trim() || !completeUserData.lastName?.trim();
            return { success: true, needsProfileCompletion };
          } else {
            // Profile fetch failed, but user is still authenticated
            console.log('Profile fetch failed after login, but user is authenticated');
            return { success: true, needsProfileCompletion: true };
          }
        } catch (error) {
          console.log('Network error during profile fetch after login, but user is authenticated');
          return { success: true, needsProfileCompletion: true };
        }
      } else {
        let error = 'Login failed';
        try {
          const errorData = await response.json();
          if (errorData.detail) {
            error = errorData.detail;
          } else if (errorData.non_field_errors) {
            error = errorData.non_field_errors.join(', ');
          } else {
            error = 'Invalid credentials';
          }
        } catch {
          // ignore
        }
        return { success: false, error };
      }
    } catch (error) {
      return { success: false, error: 'Network error' };
    }
  };

  const register = async (username: string, password: string, password2: string, email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch('https://api-chat-app.liara.run/api/auth/register/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password, password2, email }),
      });
      if (response.ok) {
        return { success: true };
      } else {
        let error = 'Registration failed';
        try {
          const errorData = await response.json();
          if (errorData.username) {
            error = `Username: ${errorData.username.join(', ')}`;
          } else if (errorData.email) {
            error = `Email: ${errorData.email.join(', ')}`;
          } else if (errorData.password) {
            error = `Password: ${errorData.password.join(', ')}`;
          } else if (errorData.password2) {
            error = `Confirm Password: ${errorData.password2.join(', ')}`;
          } else if (errorData.non_field_errors) {
            error = errorData.non_field_errors.join(', ');
          } else {
            error = 'Registration failed';
          }
        } catch {
          // ignore
        }
        return { success: false, error };
      }
    } catch (error) {
      return { success: false, error: 'Network error' };
    }
  };

  const logout = () => {
    setUser(null);
    setJwt(null);
    setRefresh(null);
    setProfileLoaded(false);
    localStorage.removeItem('userofchatter');
    localStorage.removeItem('access_tokenofchatter');
    localStorage.removeItem('refresh_tokenofchatter');
  };

  const authenticatedFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const makeRequest = (token: string) => {
      return fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          'Authorization': `Bearer ${token}`,
        },
      });
    };

    let response = await makeRequest(jwt!);

    if (response.status === 401 && refresh) {
      // Token expired, try to refresh
      try {
        const refreshResponse = await fetch('https://api-chat-app.liara.run/api/auth/token/refresh/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh }),
        });

        if (refreshResponse.ok) {
          const refreshData = await refreshResponse.json();
          const newAccess = refreshData.access;
          const newRefresh = refreshData.refresh;

          // Update state and localStorage
          setJwt(newAccess);
          setRefresh(newRefresh);
          localStorage.setItem('access_tokenofchatter', newAccess);
          localStorage.setItem('refresh_tokenofchatter', newRefresh);

          // Retry the original request with new token
          response = await makeRequest(newAccess);
        } else {
          // Refresh failed, logout
          logout();
          throw new Error('Session expired');
        }
      } catch (error) {
        logout();
        throw error;
      }
    }

    return response;
  };

  const fetchProfile = async (): Promise<User | null> => {
    try {
      const response = await authenticatedFetch('https://api-chat-app.liara.run/api/profile/');
      if (response.ok) {
        const profileData = await response.json();
        const userData: User = {
          id: profileData.user_id.toString(),
          username: profileData.username,
          email: profileData.email,
          firstName: profileData.first_name,
          lastName: profileData.last_name,
          bio: profileData.bio,
          profile_id: profileData.profile_id,
          profile_images: profileData.profile_images,
          last_seen: profileData.last_seen,
          online_status: profileData.online_status,
        };
        setUser(userData);
        setProfileLoaded(true);
        localStorage.setItem('userofchatter', JSON.stringify(userData));
        return userData;
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    }
    return null;
  };

  const updateProfile = async (data: FormData): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await authenticatedFetch('https://api-chat-app.liara.run/api/profile/', {
        method: 'PUT',
        body: data,
      });
      if (response.ok) {
        const profileData = await response.json();
        const userData: User = {
          id: profileData.user_id.toString(),
          username: profileData.username,
          email: profileData.email,
          firstName: profileData.first_name,
          lastName: profileData.last_name,
          bio: profileData.bio,
          profile_id: profileData.profile_id,
          profile_images: profileData.profile_images,
          last_seen: profileData.last_seen,
          online_status: profileData.online_status,
        };
        setUser(userData);
        localStorage.setItem('userofchatter', JSON.stringify(userData));
        return { success: true };
      } else {
        let error = 'Profile update failed';
        try {
          const errorData = await response.json();
          if (errorData.detail) {
            error = errorData.detail;
          } else {
            error = 'Failed to update profile';
          }
        } catch {
          // ignore
        }
        return { success: false, error };
      }
    } catch (error) {
      return { success: false, error: 'Network error' };
    }
  };

  // On mount, check localStorage and fetch profile if authenticated
  React.useEffect(() => {
    const checkAuthAndProfile = async () => {
      const storedUser = localStorage.getItem('userofchatter');
      const storedAccess = localStorage.getItem('access_tokenofchatter');
      const storedRefresh = localStorage.getItem('refresh_tokenofchatter');

      if (storedAccess && storedRefresh && storedUser) {
        // Set tokens and user data immediately to keep user authenticated
        setJwt(storedAccess);
        setRefresh(storedRefresh);
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);

        // Check if stored user has complete profile data
        if (parsedUser.firstName && parsedUser.lastName) {
          setProfileLoaded(true);
        }

        // Try to fetch fresh profile data in background
        try {
          const response = await fetch('https://api-chat-app.liara.run/api/profile/', {
            headers: {
              'Authorization': `Bearer ${storedAccess}`,
            },
          });

          if (response.ok) {
            const profileData = await response.json();
            const userData: User = {
              id: profileData.user_id.toString(),
              username: profileData.username,
              email: profileData.email,
              firstName: profileData.first_name,
              lastName: profileData.last_name,
              bio: profileData.bio,
              profile_id: profileData.profile_id,
              profile_images: profileData.profile_images,
              last_seen: profileData.last_seen,
              online_status: profileData.online_status,
            };
            setUser(userData);
            setProfileLoaded(true);
            localStorage.setItem('userofchatter', JSON.stringify(userData));
          } else if (response.status === 401) {
            // Token expired, try refresh
            try {
              const refreshResponse = await fetch('https://api-chat-app.liara.run/api/auth/token/refresh/', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ refresh: storedRefresh }),
              });

              if (refreshResponse.ok) {
                const refreshData = await refreshResponse.json();
                const newAccess = refreshData.access;
                const newRefresh = refreshData.refresh;

                setJwt(newAccess);
                setRefresh(newRefresh);
                localStorage.setItem('access_tokenofchatter', newAccess);
                localStorage.setItem('refresh_tokenofchatter', newRefresh);

                // Retry profile fetch with new token
                const retryResponse = await fetch('https://api-chat-app.liara.run/api/profile/', {
                  headers: {
                    'Authorization': `Bearer ${newAccess}`,
                  },
                });

                if (retryResponse.ok) {
                  const profileData = await retryResponse.json();
                  const userData: User = {
                    id: profileData.user_id.toString(),
                    username: profileData.username,
                    email: profileData.email,
                    firstName: profileData.first_name,
                    lastName: profileData.last_name,
                    bio: profileData.bio,
                    profile_id: profileData.profile_id,
                    profile_images: profileData.profile_images,
                    last_seen: profileData.last_seen,
                    online_status: profileData.online_status,
                  };
                  setUser(userData);
                  setProfileLoaded(true);
                  localStorage.setItem('userofchatter', JSON.stringify(userData));
                }
              } else {
                // Refresh failed, clear tokens and logout
                setUser(null);
                setJwt(null);
                setRefresh(null);
                setProfileLoaded(false);
                localStorage.removeItem('userofchatter');
                localStorage.removeItem('access_tokenofchatter');
                localStorage.removeItem('refresh_tokenofchatter');
              }
            } catch (error) {
              // Refresh failed, clear tokens and logout
              setUser(null);
              setJwt(null);
              setRefresh(null);
              setProfileLoaded(false);
              localStorage.removeItem('userofchatter');
              localStorage.removeItem('access_tokenofchatter');
              localStorage.removeItem('refresh_tokenofchatter');
            }
          }
          // If profile fetch failed but we have stored data, keep user authenticated
        } catch (error) {
          // Network error, keep stored user data (user stays authenticated)
          console.log('Network error during profile fetch, keeping stored authentication');
        }
      }

      setIsLoading(false);
    };

    checkAuthAndProfile();
  }, []);

  const isAuthenticated = !!user && !!jwt;

  return (
    <AuthContext.Provider value={{ user, jwt, refresh, login, register, logout, isAuthenticated, isLoading, profileLoaded, authenticatedFetch, fetchProfile, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};