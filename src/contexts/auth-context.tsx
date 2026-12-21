import { auth } from '@/config/firebaseAuth';
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut,
    updateProfile,
    User,
} from 'firebase/auth';
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';

type AuthContextValue = {
    user: User | null;
    initializing: boolean;
    error: string | null;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (name: string, email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [initializing, setInitializing] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => onAuthStateChanged(
        auth,
        nextUser => {
            setUser(nextUser);
            setError(null);
            setInitializing(false);
        },
        authError => {
            console.error('Gagal membaca status autentikasi:', authError);
            setError('Status akun tidak dapat dimuat. Periksa koneksi lalu coba lagi.');
            setInitializing(false);
        }
    ), []);

    const signIn = useCallback(async (email: string, password: string) => {
        await signInWithEmailAndPassword(auth, email, password);
    }, []);

    const signUp = useCallback(async (
        name: string,
        email: string,
        password: string
    ) => {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: name });
        setUser(credential.user);
    }, []);

    const signOut = useCallback(async () => {
        await firebaseSignOut(auth);
    }, []);

    const value = useMemo(() => ({
        user,
        initializing,
        error,
        signIn,
        signUp,
        signOut,
    }), [error, initializing, signIn, signOut, signUp, user]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const value = useContext(AuthContext);
    if (!value) {
        throw new Error('useAuth harus digunakan di dalam AuthProvider.');
    }
    return value;
}
