import { useAuth } from '@/contexts/auth-context';
import { database } from '@/config/firebaseConfig';
import { onValue, ref, serverTimestamp, update } from 'firebase/database';
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

type BookmarkContextValue = {
    muralIds: ReadonlySet<string>;
    savedAtById: Readonly<Record<string, number>>;
    pendingIds: ReadonlySet<string>;
    loading: boolean;
    error: string | null;
    savedAtError: string | null;
    toggleBookmark: (muralId: string) => Promise<void>;
};

const BookmarkContext = createContext<BookmarkContextValue | null>(null);

export function BookmarkProvider({ children }: { children: ReactNode }) {
    const { user, initializing: authInitializing } = useAuth();
    const uid = user?.uid;
    const [muralIds, setMuralIds] = useState<ReadonlySet<string>>(new Set());
    const [savedAtById, setSavedAtById] = useState<Readonly<Record<string, number>>>({});
    const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
    const pendingIdsRef = useRef(new Set<string>());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [savedAtError, setSavedAtError] = useState<string | null>(null);

    useEffect(() => {
        if (authInitializing) {
            return;
        }

        setMuralIds(new Set());
        setSavedAtById({});
        setError(null);
        setSavedAtError(null);
        if (!uid) {
            setLoading(false);
            return;
        }

        setLoading(true);
        let bookmarksLoaded = false;
        let timesLoaded = false;
        const updateLoading = () => {
            if (bookmarksLoaded && timesLoaded) {
                setLoading(false);
            }
        };
        const bookmarksUnsubscribe = onValue(
            ref(database, `users/${uid}/bookmarks`),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const ids = data
                    ? Object.entries(data)
                        .filter(([, value]) => value === true)
                        .map(([muralId]) => muralId)
                    : [];
                setMuralIds(new Set(ids));
                setError(null);
                bookmarksLoaded = true;
                updateLoading();
            },
            loadError => {
                console.error('Gagal membaca bookmark pengguna:', loadError);
                setError('Bookmark tidak dapat dimuat. Periksa koneksi atau akses Firebase.');
                bookmarksLoaded = true;
                updateLoading();
            }
        );
        const timesUnsubscribe = onValue(
            ref(database, `users/${uid}/bookmarkTimes`),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const times: Record<string, number> = {};
                Object.entries(data || {}).forEach(([muralId, value]) => {
                    if (typeof value === 'number' && Number.isFinite(value)) {
                        times[muralId] = value;
                    }
                });
                setSavedAtById(times);
                setSavedAtError(null);
                timesLoaded = true;
                updateLoading();
            },
            loadError => {
                console.error('Gagal membaca waktu simpan bookmark:', loadError);
                setSavedAtById({});
                setSavedAtError('Waktu simpan bookmark tidak tersedia; urutan memakai tanggal mural.');
                timesLoaded = true;
                updateLoading();
            }
        );

        return () => {
            bookmarksUnsubscribe();
            timesUnsubscribe();
        };
    }, [authInitializing, uid]);

    const toggleBookmark = useCallback(async (muralId: string) => {
        if (!uid) {
            throw new Error('Masuk ke akun terlebih dahulu untuk mengelola bookmark.');
        }
        if (pendingIdsRef.current.has(muralId)) {
            return;
        }

        pendingIdsRef.current.add(muralId);
        setPendingIds(new Set(pendingIdsRef.current));
        try {
            const shouldSave = !muralIds.has(muralId);
            await update(ref(database), {
                [`users/${uid}/bookmarks/${muralId}`]: shouldSave ? true : null,
                [`users/${uid}/bookmarkTimes/${muralId}`]: shouldSave
                    ? serverTimestamp()
                    : null,
            });
        } finally {
            pendingIdsRef.current.delete(muralId);
            setPendingIds(new Set(pendingIdsRef.current));
        }
    }, [muralIds, uid]);

    const value = useMemo(() => ({
        muralIds,
        savedAtById,
        pendingIds,
        loading,
        error,
        savedAtError,
        toggleBookmark,
    }), [error, loading, muralIds, pendingIds, savedAtById, savedAtError, toggleBookmark]);

    return <BookmarkContext.Provider value={value}>{children}</BookmarkContext.Provider>;
}

export function useBookmarks() {
    const value = useContext(BookmarkContext);
    if (!value) {
        throw new Error('useBookmarks harus digunakan di dalam BookmarkProvider.');
    }
    return value;
}
