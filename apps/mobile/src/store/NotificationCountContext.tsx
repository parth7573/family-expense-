import axios from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type PropsWithChildren,
  type SetStateAction,
} from 'react';
import { AppState } from 'react-native';
import { getUnreadNotificationCount } from '../services/api/notifications';

const POLL_INTERVAL_MS = 60_000;
const MIN_REQUEST_INTERVAL_MS = 30_000;
const INITIAL_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 15 * 60_000;

interface NotificationCountContextValue {
  unreadCount: number;
  setUnreadCount: Dispatch<SetStateAction<number>>;
}

interface Props extends PropsWithChildren {
  screenFocused: boolean;
}

const NotificationCountContext = createContext<NotificationCountContextValue | null>(null);

export function NotificationCountProvider({ children, screenFocused }: Props) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [appIsActive, setAppIsActive] = useState(AppState.currentState === 'active');
  const inFlight = useRef<Promise<void> | null>(null);
  const lastRequestAt = useRef(0);
  const retryAt = useRef(0);
  const consecutiveRateLimits = useRef(0);

  const refreshCount = useCallback(async () => {
    if (!screenFocused || !appIsActive) return;
    if (inFlight.current) return inFlight.current;

    const now = Date.now();
    if (now < retryAt.current || now - lastRequestAt.current < MIN_REQUEST_INTERVAL_MS) return;
    lastRequestAt.current = now;

    const request = getUnreadNotificationCount()
      .then((count) => {
        setUnreadCount(count);
        consecutiveRateLimits.current = 0;
        retryAt.current = 0;
      })
      .catch((error: unknown) => {
        if (axios.isAxiosError(error) && error.response?.status === 429) {
          consecutiveRateLimits.current += 1;
          const backoff = Math.min(
            INITIAL_BACKOFF_MS * 2 ** (consecutiveRateLimits.current - 1),
            MAX_BACKOFF_MS,
          );
          retryAt.current = Date.now() + Math.max(backoff, getRetryAfterMs(error));
        }
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = request;
    return request;
  }, [appIsActive, screenFocused]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppIsActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!screenFocused || !appIsActive) return;
    void refreshCount();
    const interval = setInterval(() => void refreshCount(), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [appIsActive, refreshCount, screenFocused]);

  const value = useMemo(() => ({ unreadCount, setUnreadCount }), [unreadCount]);
  return (
    <NotificationCountContext.Provider value={value}>
      {children}
    </NotificationCountContext.Provider>
  );
}

export function useNotificationCount(): NotificationCountContextValue {
  const context = useContext(NotificationCountContext);
  if (!context) {
    throw new Error('useNotificationCount must be used within NotificationCountProvider.');
  }
  return context;
}

function getRetryAfterMs(error: unknown): number {
  if (!axios.isAxiosError(error)) return 0;
  const value = error.response?.headers?.['retry-after'];
  if (typeof value !== 'string') return 0;

  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? 0 : Math.max(0, date - Date.now());
}
