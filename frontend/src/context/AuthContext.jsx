import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi, clearToken, getToken, mapUser, saveToken } from '../services/auth.js';
import { AuthContext, ROLE_HOME_VIEW, VALID_VIEWS } from './contextRefs';
import { useNavigation, useToastActions } from './useApp';

export function AuthProvider({ children }) {
  const { setCurrentView, setSelectedOrderId, navigateTo } = useNavigation();
  const { addToast } = useToastActions();

  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionVersion, setSessionVersion] = useState(0);
  const currentRole = currentUser?.role || 'CLIENTE';

  useEffect(() => {
    let active = true;
    Object.keys(localStorage).filter((key) => key.startsWith('printpro_'))
      .forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('printpro_session');

    const restore = async () => {
      try {
        if (getToken()) {
          const user = mapUser(await authApi.me());
          if (active) {
            setCurrentUser(user);
            const currentHash = window.location.hash.replace(/^#/, '');
            if (!VALID_VIEWS.includes(currentHash) || currentHash === 'login' || currentHash === 'cadastro') {
              const homeView = ROLE_HOME_VIEW[user.role];
              setCurrentView(homeView);
              window.location.hash = homeView;
            }
          }
        }
      } catch {
        clearToken();
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    restore();

    const expired = () => {
      Object.keys(localStorage).filter((key) => key.startsWith('printpro_')).forEach((key) => localStorage.removeItem(key));
      setCurrentUser(null);
      setSessionVersion(v => v + 1);
      setSelectedOrderId(null);
      setCurrentView('login');
      window.location.hash = 'login';
    };

    window.addEventListener('auth:expired', expired);
    return () => {
      active = false;
      window.removeEventListener('auth:expired', expired);
    };
  }, [setCurrentView, setSelectedOrderId]);

  useEffect(() => {
    if (!currentUser || typeof document === 'undefined') return undefined;
    let active = true;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      authApi.me()
        .then((rawUser) => {
          if (!active) return;
          try {
            setCurrentUser(mapUser(rawUser));
          } catch {
            clearToken();
            window.dispatchEvent(new Event('auth:expired'));
          }
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentUser]);

  const startSession = useCallback((result) => {
    const user = mapUser(result.user);
    saveToken(result.csrf_token, result.expires_in);
    setCurrentUser(user);
    setSessionVersion(v => v + 1);
    navigateTo(ROLE_HOME_VIEW[user.role]);
  }, [navigateTo]);

  const login = useCallback(async (email, password) => {
    try {
      startSession(await authApi.login({ email: email.trim().toLowerCase(), password }));
      addToast('Login realizado com sucesso!');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }, [startSession, addToast]);

  const register = useCallback(async (data) => {
    try {
      startSession(await authApi.register({ ...data, birthDate: data.birthDate || null }));
      addToast('Conta criada com sucesso!');
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error.message };
    }
  }, [startSession, addToast]);

  const logout = useCallback(() => {
    authApi.logout().catch(() => {});
    clearToken();
    setCurrentUser(null);
    setSessionVersion(v => v + 1);
    setSelectedOrderId(null);
    navigateTo('login');
    addToast('Você saiu da sua conta.', 'info');
  }, [navigateTo, setSelectedOrderId, addToast]);

  const value = useMemo(
    () => ({
      currentUser,
      currentRole,
      authLoading,
      sessionVersion,
      ROLE_HOME_VIEW,
      login,
      register,
      logout
    }),
    [currentUser, currentRole, authLoading, sessionVersion, login, register, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
