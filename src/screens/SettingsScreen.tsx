import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigation } from '../contexts/NavigationContext';

const SettingsScreen: React.FC = () => {
  const { logout } = useAuth();
  const { navigate } = useNavigation();

  const handleLogout = () => {
    logout();
    navigate('login');
  };

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-gray-900 via-gray-800 to-black p-6">
      <div className="max-w-md mx-auto w-full">
        <h1 className="text-3xl font-light text-white tracking-wide mb-8">Settings</h1>
        
        <div className="space-y-4">
          <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl p-6 border border-gray-700/30">
            <h2 className="text-xl font-light text-white mb-4">Account</h2>
            <p className="text-gray-400 text-sm mb-6">Manage your account settings and preferences.</p>
            
            <button
              onClick={handleLogout}
              className="w-full bg-gradient-to-r from-red-500 to-red-600 text-white p-4 rounded-xl hover:from-red-600 hover:to-red-700 transition-all duration-300 font-medium shadow-lg shadow-red-500/30 hover:shadow-red-500/50 hover:scale-[1.02] transform"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsScreen;