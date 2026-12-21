import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import type { GeoPoint } from '@/utils/geo';

const toGeoPoint = (location: Location.LocationObject): GeoPoint | null => {
    const { latitude, longitude } = location.coords;
    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        return null;
    }
    return { latitude, longitude };
};

export function useForegroundLocation() {
    const [location, setLocation] = useState<GeoPoint | null>(null);
    const [permissionGranted, setPermissionGranted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [watchVersion, setWatchVersion] = useState(0);

    useFocusEffect(
        useCallback(() => {
            let isActive = true;
            let subscription: Location.LocationSubscription | null = null;

            const startForegroundWatch = async () => {
                try {
                    const permission = await Location.getForegroundPermissionsAsync();
                    if (!isActive) {
                        return;
                    }
                    if (permission.status !== 'granted') {
                        setPermissionGranted(false);
                        setLocation(null);
                        return;
                    }

                    setPermissionGranted(true);
                    const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
                    if (!isActive) {
                        return;
                    }
                    if (lastKnown && isActive) {
                        const point = toGeoPoint(lastKnown);
                        if (point) {
                            setLocation(point);
                            setError('');
                        } else {
                            setLocation(null);
                        }
                    } else {
                        setLocation(null);
                    }

                    const nextSubscription = await Location.watchPositionAsync(
                        {
                            accuracy: Location.Accuracy.Balanced,
                            timeInterval: 10_000,
                            distanceInterval: 20,
                        },
                        position => {
                            if (!isActive) {
                                return;
                            }
                            const point = toGeoPoint(position);
                            if (point) {
                                setLocation(point);
                                setError('');
                            }
                        },
                        watchError => {
                            console.warn('Pembaruan lokasi foreground gagal:', watchError);
                            if (isActive) {
                                setLocation(null);
                                setError('Pembaruan lokasi gagal. Periksa layanan GPS.');
                            }
                        }
                    );
                    if (isActive) {
                        subscription = nextSubscription;
                    } else {
                        nextSubscription.remove();
                    }
                } catch (watchError) {
                    console.warn('Gagal memulai pembaruan lokasi foreground:', watchError);
                    if (isActive) {
                        setLocation(null);
                        setError('Lokasi tidak dapat diperbarui. Coba gunakan tombol lokasi.');
                    }
                }
            };

            void startForegroundWatch();
            return () => {
                isActive = false;
                subscription?.remove();
            };
        }, [watchVersion])
    );

    const requestLocation = useCallback(async (): Promise<GeoPoint | null> => {
        setLoading(true);
        setError('');
        try {
            const servicesEnabled = await Location.hasServicesEnabledAsync();
            if (!servicesEnabled) {
                if (Platform.OS === 'android') {
                    try {
                        await Location.enableNetworkProviderAsync();
                    } catch {
                        setLocation(null);
                        setError('GPS tidak aktif. Aktifkan layanan lokasi untuk melanjutkan.');
                        return null;
                    }
                } else {
                    setLocation(null);
                    setError('GPS tidak aktif. Aktifkan layanan lokasi untuk melanjutkan.');
                    return null;
                }
            }

            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                setPermissionGranted(false);
                setLocation(null);
                setError('Izin lokasi ditolak. Izinkan akses lokasi saat aplikasi digunakan.');
                return null;
            }
            setPermissionGranted(true);

            let position: Location.LocationObject | null = null;
            try {
                position = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                    mayShowUserSettingsDialog: true,
                });
            } catch (currentError) {
                console.warn('Mencoba menggunakan lokasi terakhir:', currentError);
                position = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
            }

            const point = position ? toGeoPoint(position) : null;
            if (!point) {
                setLocation(null);
                setError('Lokasi belum tersedia. Pastikan GPS aktif lalu coba kembali.');
                return null;
            }

            setLocation(point);
            setWatchVersion(version => version + 1);
            return point;
        } catch (locationError) {
            console.error('Gagal mendapatkan lokasi pengguna:', locationError);
            setLocation(null);
            setError(
                locationError instanceof Error
                    ? locationError.message
                    : 'Gagal mendapatkan lokasi. Coba kembali.'
            );
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    return {
        location,
        permissionGranted,
        loading,
        error,
        requestLocation,
    };
}
