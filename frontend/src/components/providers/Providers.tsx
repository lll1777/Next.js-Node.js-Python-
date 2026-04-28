'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';

export function Providers({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuthStore();
  
  useEffect(() => {
    if (token && typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
    }
    if (user && typeof window !== 'undefined') {
      localStorage.setItem('user', JSON.stringify(user));
    }
  }, [token, user]);
  
  return <>{children}</>;
}
