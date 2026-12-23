import { useEffect } from 'react';

export function useDeviceRegistration(): void {
  useEffect(() => {
    // TODO: Add expo-notifications token registration for standalone builds.
    // Keep this a no-op in Expo Go until the push build step is implemented.
  }, []);
}
