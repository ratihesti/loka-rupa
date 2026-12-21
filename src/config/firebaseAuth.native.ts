import AsyncStorage from '@react-native-async-storage/async-storage';
import firebaseApp from '@/config/firebaseConfig';
import {
    getAuth,
    getReactNativePersistence,
    initializeAuth,
} from 'firebase/auth';

function isAlreadyInitialized(error: unknown): boolean {
    return typeof error === 'object'
        && error !== null
        && 'code' in error
        && error.code === 'auth/already-initialized';
}

function createAuth() {
    try {
        return initializeAuth(firebaseApp, {
            persistence: getReactNativePersistence(AsyncStorage),
        });
    } catch (error) {
        if (isAlreadyInitialized(error)) {
            return getAuth(firebaseApp);
        }
        throw error;
    }
}

export const auth = createAuth();
