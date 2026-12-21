import 'firebase/auth';

// Firebase's React Native runtime exports this API, but the facade types omit it.
declare module 'firebase/auth' {
    export function getReactNativePersistence(storage: {
        getItem(key: string): Promise<string | null>;
        setItem(key: string, value: string): Promise<void>;
        removeItem(key: string): Promise<void>;
    }): Persistence;
}
