import { useEffect } from 'react';

export const AuthCallback = () => {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const error = params.get('error');

    if (token) {
      localStorage.setItem('token', token);
      window.location.href = '/';
    } else if (error) {
      console.error('Google OAuth error:', error);
      window.location.href = '/auth?error=' + error;
    } else {
      window.location.href = '/auth?error=unknown';
    }
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
    </div>
  );
};
