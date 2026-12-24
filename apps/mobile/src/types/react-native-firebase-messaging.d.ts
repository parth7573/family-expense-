declare module '@react-native-firebase/messaging' {
  export interface FirebaseMessagingTypes {
    notification?: {
      title?: string;
      body?: string;
    };
    data?: Record<string, string>;
  }

  export interface FirebaseMessagingModule {
    getToken(): Promise<string>;
    onTokenRefresh(listener: (token: string) => void): () => void;
    onNotificationOpenedApp(listener: (message: FirebaseMessagingTypes) => void): () => void;
    onMessage(listener: (message: FirebaseMessagingTypes) => Promise<void> | void): () => void;
    getInitialNotification(): Promise<FirebaseMessagingTypes | null>;
  }

  export default function messaging(): FirebaseMessagingModule;
}
