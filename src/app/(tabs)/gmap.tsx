import { database as db } from '@/config/firebaseConfig';
import { FontAwesome6 } from "@react-native-vector-icons/fontawesome6";
import { router } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

type MapMarker = {
    id: string;
    name: string;
    description: string;
    latitude: number;
    longitude: number;
};

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

const parseCoordinates = (value: unknown) => {
    if (typeof value !== 'string') {
        return null;
    }

    const parts = value.split(',');
    if (parts.length !== 2 || parts.some(part => !part.trim())) {
        return null;
    }

    const latitude = Number(parts[0]);
    const longitude = Number(parts[1]);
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

export default function MapScreen() {
    const [markers, setMarkers] = useState<MapMarker[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        const muralsRef = ref(db, 'murals/');

        const unsubscribe = onValue(muralsRef, (snapshot) => {
            const data = snapshot.val() as Record<string, unknown> | null;
            const parsedMarkers = data
                ? Object.entries(data).flatMap(([id, value]) => {
                    if (!value || typeof value !== 'object') {
                        return [];
                    }

                    const mural = value as Record<string, unknown>;
                    const coordinates = parseCoordinates(mural.coordinates);
                    if (!coordinates) {
                        return [];
                    }

                    const description = [
                        asText(mural.artist) && `Seniman: ${asText(mural.artist)}`,
                        asText(mural.category) && `Kategori: ${asText(mural.category)}`,
                        asText(mural.condition) && `Kondisi: ${asText(mural.condition)}`,
                        asText(mural.address) && `Alamat: ${asText(mural.address)}`,
                    ].filter(Boolean).join('\n');

                    return [{
                        id,
                        name: asText(mural.name) || 'Mural',
                        description,
                        ...coordinates,
                    }];
                })
                : [];

            setMarkers(parsedMarkers);
            setLoadError('');
            setLoading(false);
        }, (error) => {
            console.error('Gagal mengambil data mural untuk peta:', error);
            setLoadError('Gagal memuat data mural. Periksa koneksi atau akses Firebase.');
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    if (loading) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" />
                <Text>Loading map data...</Text>
            </View>
        );
    }

    if (loadError) {
        return (
            <View style={styles.container}>
                <Text>{loadError}</Text>
            </View>
        );
    }

    // Render the map on native platforms
    return (
        <View style={styles.container}>
            <MapView
                style={styles.map}
                initialRegion={{
                    latitude: -7.7956, // Initial center (e.g., Yogyakarta)
                    longitude: 110.3695,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.01,
                }}
                zoomControlEnabled={true}
            >
                {markers.map(marker => (
                    <Marker
                        key={marker.id}
                        coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
                        title={marker.name}
                        description={marker.description}
                    />
                ))}
            </MapView>
            <TouchableOpacity style={styles.fab} onPress={() => router.push('/forminputlocation')}>
                <FontAwesome6 name="plus" size={24} iconStyle="solid" color="#fff" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    map: {
        // ...StyleSheet.absoluteFillObject,
        width: '100%',
        height: '100%',
    },
    fab: {
        position: 'absolute',
        width: 56,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        left: 20,
        bottom: 20,
        backgroundColor: '#0275d8',
        borderRadius: 30,
        elevation: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
});
