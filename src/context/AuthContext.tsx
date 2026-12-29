import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  api,
  checkBackendHealth,
  clearAuthTokens,
  extractApiError,
  getRefreshToken,
  setAuthTokens,
} from '../services/api';
import { DEMO_DOCTORS, DEMO_PATIENTS } from '../data/demoData';
import type { User, UserRole } from '../types/models';

export type ConnectionMode = 'checking' | 'live_api' | 'offline_preview';

interface AuthContextValue {
  user: User | null;
  connectionMode: ConnectionMode;
  backendReachable: boolean;
  databaseConnected: boolean;
  databaseError: string | null;
  healthError: string | null;
  emailConfigured: boolean;
  isPreviewSession: boolean;
  loading: boolean;
  recheckBackend: () => Promise<boolean>;
  loginWithApi: (
    email: string,
    password: string,
    expectedRole: UserRole,
    mfaCode?: string,
  ) => Promise<{ ok: boolean; error?: string; mfaRequired?: boolean; role?: UserRole }>;
  registerPatient: (payload: {
    full_name: string;
    email: string;
    phone?: string;
    password: string;
    age?: number;
    gender?: string;
    reason_for_visit?: string;
  }) => Promise<{ ok: boolean; error?: string; patientId?: string }>;
  enterLocalPreview: (role: UserRole) => void;
  logout: () => Promise<void>;
  togglePreviewMfa: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PREVIEW_USERS: Record<UserRole, User> = {
  patient: DEMO_PATIENTS[0].user,
  doctor: DEMO_DOCTORS[0].user,
  admin: {
    id: 'u-admin-1',
    email: 'admin@medicaresecure.demo',
    full_name: 'Priyadharshini Murugan',
    phone: '+91 44 2628 4100',
    role: 'admin',
    is_active: true,
    is_email_verified: true,
    mfa_enabled: true,
    created_at: new Date().toISOString(),
  },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('checking');
  const [backendReachable, setBackendReachable] = useState(false);
  const [databaseConnected, setDatabaseConnected] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [isPreviewSession, setIsPreviewSession] = useState(false);
  const [loading, setLoading] = useState(false);

  const recheckBackend = useCallback(async () => {
    const status = await checkBackendHealth();
    setBackendReachable(status.reachable);
    setDatabaseConnected(status.databaseConnected);
    setDatabaseError(status.databaseError || null);
    setHealthError(status.error || null);
    setEmailConfigured(status.emailConfigured);
    setConnectionMode(status.reachable && status.databaseConnected ? 'live_api' : 'offline_preview');
    return status.reachable && status.databaseConnected;
  }, []);

  useEffect(() => {
    void recheckBackend();
  }, [recheckBackend]);

  const loginWithApi = useCallback(
    async (email: string, password: string, expectedRole: UserRole, mfaCode?: string) => {
      setLoading(true);
      try {
        const res = await api.post('/auth/login', {
          email,
          password,
          expected_role: expectedRole,
          mfa_code: mfaCode || undefined,
        });
        const loggedUser = res.data.user as User;
        if (loggedUser.role !== expectedRole) {
          clearAuthTokens();
          return {
            ok: false,
            error: `This account is registered as ${loggedUser.role} and cannot sign in through the ${expectedRole} portal.`,
          };
        }
        setAuthTokens(res.data.access_token, res.data.refresh_token);
        setUser(loggedUser);
        setIsPreviewSession(false);
        setBackendReachable(true);
        setDatabaseConnected(true);
        setDatabaseError(null);
        setHealthError(null);
        setConnectionMode('live_api');
        return { ok: true, role: loggedUser.role };
      } catch (err: unknown) {
        const axiosErr = err as { response?: { status?: number; headers?: Record<string, string> } };
        const parsed = extractApiError(err, 'Sign in failed. Please verify your credentials.');
        if (parsed.isNetworkError) {
          setBackendReachable(false);
          setDatabaseConnected(false);
          setHealthError(parsed.message);
          setConnectionMode('offline_preview');
        } else if (axiosErr.response?.status === 503) {
          setBackendReachable(true);
          setDatabaseConnected(false);
          setDatabaseError(parsed.message);
          setHealthError(parsed.message);
        }
        const mfaRequired = axiosErr.response?.headers?.['x-mfa-required'] === 'true';
        return {
          ok: false,
          mfaRequired,
          error: parsed.message,
        };
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const registerPatient = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      phone?: string;
      password: string;
      age?: number;
      gender?: string;
      reason_for_visit?: string;
    }) => {
      setLoading(true);
      try {
        const res = await api.post('/auth/register', payload);
        setBackendReachable(true);
        setDatabaseConnected(true);
        setDatabaseError(null);
        setHealthError(null);
        setConnectionMode('live_api');
        const generatedId =
          (res.data?.patient_id as string | undefined) ||
          (res.data?.medical_record_number as string | undefined);
        return { ok: true, patientId: generatedId };
      } catch (err: unknown) {
        const axiosErr = err as { response?: { status?: number } };
        const parsed = extractApiError(err, 'Registration could not be completed.');
        if (parsed.isNetworkError) {
          setBackendReachable(false);
          setDatabaseConnected(false);
          setHealthError(parsed.message);
          setConnectionMode('offline_preview');
        } else if (axiosErr.response?.status === 503) {
          setBackendReachable(true);
          setDatabaseConnected(false);
          setDatabaseError(parsed.message);
          setHealthError(parsed.message);
        }
        return {
          ok: false,
          error: parsed.message,
        };
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const enterLocalPreview = useCallback((role: UserRole) => {
    clearAuthTokens();
    setUser(PREVIEW_USERS[role]);
    setIsPreviewSession(true);
  }, []);

  const logout = useCallback(async () => {
    if (!isPreviewSession) {
      const refreshToken = getRefreshToken();
      try {
        await api.post('/auth/logout', refreshToken ? { refresh_token: refreshToken } : undefined);
      } catch {
        // Proceed with local token clearance even if backend is unavailable
      }
    }
    clearAuthTokens();
    setUser(null);
    setIsPreviewSession(false);
  }, [isPreviewSession]);

  const togglePreviewMfa = useCallback(() => {
    if (!isPreviewSession || !user) return;
    setUser({ ...user, mfa_enabled: !user.mfa_enabled });
  }, [isPreviewSession, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        connectionMode,
        backendReachable,
        databaseConnected,
        databaseError,
        healthError,
        emailConfigured,
        isPreviewSession,
        loading,
        recheckBackend,
        loginWithApi,
        registerPatient,
        enterLocalPreview,
        logout,
        togglePreviewMfa,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
