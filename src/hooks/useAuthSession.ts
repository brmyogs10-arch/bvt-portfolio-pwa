import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_TOKEN_KEY = 'bvt_pwa_session_token';
const STORAGE_LAST_ACTIVE_KEY = 'bvt_pwa_last_active';
const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 menit auto-lock

function readStoredToken(): string | null {
  try {
    const token = sessionStorage.getItem(STORAGE_TOKEN_KEY);
    const lastActive = Number(sessionStorage.getItem(STORAGE_LAST_ACTIVE_KEY) || '0');
    if (!token) return null;
    if (lastActive > 0 && Date.now() - lastActive > INACTIVITY_TIMEOUT_MS) {
      sessionStorage.removeItem(STORAGE_TOKEN_KEY);
      sessionStorage.removeItem(STORAGE_LAST_ACTIVE_KEY);
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function useAuthSession() {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [autoLockedMessage, setAutoLockedMessage] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const lockNow = useCallback((reason?: string) => {
    try {
      sessionStorage.removeItem(STORAGE_TOKEN_KEY);
      sessionStorage.removeItem(STORAGE_LAST_ACTIVE_KEY);
    } catch {
      // Abaikan
    }
    setToken(null);
    if (reason) {
      setAutoLockedMessage(reason);
    }
  }, []);

  const unlockWithToken = useCallback((verifiedToken: string) => {
    try {
      sessionStorage.setItem(STORAGE_TOKEN_KEY, verifiedToken);
      sessionStorage.setItem(STORAGE_LAST_ACTIVE_KEY, String(Date.now()));
    } catch {
      // Abaikan
    }
    setAutoLockedMessage(null);
    setToken(verifiedToken);
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (!token) return;
    try {
      sessionStorage.setItem(STORAGE_LAST_ACTIVE_KEY, String(Date.now()));
    } catch {
      // Abaikan
    }

    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      lockNow('Sesi dikunci otomatis setelah 15 menit tidak aktif.');
    }, INACTIVITY_TIMEOUT_MS);
  }, [token, lockNow]);

  useEffect(() => {
    if (!token) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    resetInactivityTimer();

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];

    const handleActivity = () => {
      resetInactivityTimer();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const lastActive = Number(sessionStorage.getItem(STORAGE_LAST_ACTIVE_KEY) || '0');
        if (lastActive > 0 && Date.now() - lastActive > INACTIVITY_TIMEOUT_MS) {
          lockNow('Sesi dikunci otomatis setelah 15 menit tidak aktif.');
        } else {
          resetInactivityTimer();
        }
      }
    };

    for (const evt of events) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, handleActivity);
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [token, resetInactivityTimer, lockNow]);

  return {
    token,
    isUnlocked: Boolean(token),
    autoLockedMessage,
    unlockWithToken,
    lockNow,
  };
}
