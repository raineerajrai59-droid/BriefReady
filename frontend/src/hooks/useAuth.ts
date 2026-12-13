import { useCallback, useEffect, useState } from 'react';
import {
  changePassword,
  createWorkspace,
  fetchCurrentUser,
  forgotPassword,
  listWorkspaces,
  loginAccount,
  logoutAccount,
  registerAccount,
} from '../services/api';
import {
  AuthSessionResponse,
  ForgotPasswordResponse,
  UserProfile,
  WorkspaceRecord,
} from '../types/analysis';

const TOKEN_KEY = 'briefready_auth_token_v1';
const GUEST_MODE_KEY = 'briefready_guest_mode_v1';

export type AccessMode = 'welcome' | 'guest' | 'authenticated';

function readStoredToken(): string | null {
  try {
    return (
      window.localStorage.getItem(TOKEN_KEY) ||
      window.sessionStorage.getItem(TOKEN_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null, rememberMe: boolean) {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    if (!token) return;
    if (rememberMe) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.sessionStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // ignore storage errors
  }
}

function readGuestFlag(): boolean {
  try {
    return window.localStorage.getItem(GUEST_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeGuestFlag(enabled: boolean) {
  try {
    if (enabled) {
      window.localStorage.setItem(GUEST_MODE_KEY, 'true');
    } else {
      window.localStorage.removeItem(GUEST_MODE_KEY);
    }
  } catch {
    // ignore
  }
}

export function useAuth() {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [accessMode, setAccessMode] = useState<AccessMode>(() => {
    if (readStoredToken()) return 'authenticated';
    if (readGuestFlag()) return 'guest';
    return 'welcome';
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [restoring, setRestoring] = useState<boolean>(() => Boolean(readStoredToken()));

  // Validate stored token on startup cleanly
  useEffect(() => {
    const existing = readStoredToken();
    if (!existing) {
      setRestoring(false);
      return;
    }
    let mounted = true;
    fetchCurrentUser(existing)
      .then((res) => {
        if (!mounted) return;
        setUser(res.user);
        setWorkspaces(res.workspaces);
        setActiveWorkspaceId((prev) => prev || res.workspaces[0]?.id || null);
        setAccessMode('authenticated');
      })
      .catch(() => {
        if (!mounted) return;
        writeStoredToken(null, false);
        setToken(null);
        setUser(null);
        setWorkspaces([]);
        setAccessMode(readGuestFlag() ? 'guest' : 'welcome');
      })
      .finally(() => {
        if (mounted) setRestoring(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const applySession = useCallback((sess: AuthSessionResponse) => {
    writeStoredToken(sess.access_token, sess.remember_me);
    setToken(sess.access_token);
    setUser(sess.user);
    setWorkspaces(sess.workspaces);
    setActiveWorkspaceId(sess.workspaces[0]?.id ?? null);
    setAccessMode('authenticated');
    setAuthModalOpen(false);
  }, []);

  const continueAsGuest = useCallback(() => {
    writeGuestFlag(true);
    setAccessMode('guest');
    setAuthModalOpen(false);
  }, []);

  const signIn = useCallback(
    async (params: { email: string; password: string; remember_me: boolean }) => {
      const sess = await loginAccount(params);
      applySession(sess);
      return sess;
    },
    [applySession],
  );

  const register = useCallback(
    async (params: {
      full_name: string;
      email: string;
      password: string;
      confirm_password: string;
      accept_terms: boolean;
    }) => {
      const sess = await registerAccount(params);
      applySession(sess);
      return sess;
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    if (token) {
      try {
        await logoutAccount(token);
      } catch {
        // Always clear local session even if server unreachable
      }
    }
    writeStoredToken(null, false);
    writeGuestFlag(false);
    setToken(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceId(null);
    setAccessMode('welcome');
  }, [token]);

  const requestReset = useCallback(async (email: string): Promise<ForgotPasswordResponse> => {
    return forgotPassword(email);
  }, []);

  const updatePassword = useCallback(
    async (params: { current_password: string; new_password: string; confirm_password: string }) => {
      if (!token) throw new Error('You must be signed in to change your password.');
      await changePassword(token, params);
    },
    [token],
  );

  const refreshWorkspaces = useCallback(async () => {
    if (!token) return;
    const list = await listWorkspaces(token);
    setWorkspaces(list);
    if (!activeWorkspaceId && list[0]) {
      setActiveWorkspaceId(list[0].id);
    }
  }, [token, activeWorkspaceId]);

  const addWorkspace = useCallback(
    async (name: string, description: string) => {
      if (!token) throw new Error('Sign in required to create cloud workspaces.');
      const ws = await createWorkspace(token, name, description);
      setWorkspaces((prev) => [...prev, ws]);
      setActiveWorkspaceId(ws.id);
      return ws;
    },
    [token],
  );

  return {
    token,
    user,
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    accessMode,
    authModalOpen,
    setAuthModalOpen,
    restoring,
    isAuthenticated: accessMode === 'authenticated' && Boolean(user && token),
    isGuest: accessMode === 'guest',
    continueAsGuest,
    signIn,
    register,
    signOut,
    requestReset,
    updatePassword,
    refreshWorkspaces,
    addWorkspace,
  };
}
