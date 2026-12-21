
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator, Alert, RefreshControl, SectionList,
    StyleSheet, TouchableOpacity, View
} from 'react-native';

import { database as db } from '@/config/firebaseConfig';
import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { onValue, ref, update } from 'firebase/database';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

type Mural = {
    id: string;
    name: string;
    artist: string;
    category: string;
    condition: string;
    address: string;
    imageUrl: string;
};

type MuralSection = {
    title: string;
    data: Mural[];
};

export default function LokasiScreen() {
    const [sections, setSections] = useState<MuralSection[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const router = useRouter();

    useEffect(() => {
        const muralsRef = ref(db, 'murals/');
        const unsubscribe = onValue(
            muralsRef,
            (snapshot) => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const murals = data
                    ? Object.entries(data).map(([id, value]): Mural => {
                        const mural = value && typeof value === 'object'
                            ? value as Record<string, unknown>
                            : {};
                        const asText = (field: unknown) =>
                            typeof field === 'string' ? field : '';

                        return {
                            id,
                            name: asText(mural.name),
                            artist: asText(mural.artist),
                            category: asText(mural.category),
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                        };
                    })
                    : [];

                setSections(
                    murals.length > 0
                        ? [{ title: 'Daftar Mural', data: murals }]
                        : []
                );
                setLoadError('');
                setLoading(false);
            },
            (error) => {
                console.error('Gagal mengambil data mural:', error);
                setLoadError('Gagal memuat daftar mural. Periksa koneksi atau akses Firebase.');
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, []);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1000);
    }, []);

    const handleDelete = (id: string) => {
        Alert.alert('Hapus Mural', 'Apakah Anda yakin ingin menghapus mural ini?', [
            { text: 'Batal', style: 'cancel' },
            {
                text: 'Hapus',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await update(ref(db), {
                            [`murals/${id}`]: null,
                            [`photos/${id}`]: null,
                            [`photoData/${id}`]: null,
                            [`photoCovers/${id}`]: null,
                        });
                    } catch (error) {
                        console.error('Gagal menghapus mural:', error);
                        Alert.alert('Error', 'Gagal menghapus data mural.');
                    }
                }
            }
        ]);
    };

    const handleEdit = (id: string) => {
        router.push({
            pathname: '/formeditlocation',
            params: { id },
        });
    };

    const handleDetail = (id: string) => {
        router.push({
            pathname: '/muraldetail',
            params: { id },
        });
    };

    if (loading) {
        return (
            <ThemedView style={styles.container}>
                <ActivityIndicator size="large" />
            </ThemedView>
        );
    }

    if (loadError) {
        return (
            <ThemedView style={styles.emptyContainer}>
                <ThemedText>{loadError}</ThemedText>
            </ThemedView>
        );
    }

    return (
        <View style={styles.container}>
            {sections.length > 0 ? (
                <SectionList
                    sections={sections}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <View style={styles.viewItem}>
                            <View style={styles.item}>
                                <MuralCoverThumbnail
                                    muralId={item.id}
                                    imageUrl={item.imageUrl}
                                    style={styles.thumbnail}
                                />
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={`Lihat detail mural ${item.name}`}
                                    onPress={() => handleDetail(item.id)}
                                    style={styles.itemContent}
                                >
                                    <ThemedText style={styles.itemName}>
                                        {item.name}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Seniman: {item.artist || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Kategori: {item.category || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Kondisi: {item.condition || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Alamat: {item.address || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.detailLink}>
                                        Lihat detail
                                    </ThemedText>
                                </TouchableOpacity>

                                <View style={styles.viewButton}>
                                    <TouchableOpacity
                                        onPress={() => handleDelete(item.id)}
                                        style={styles.deleteButton}
                                    >
                                        <FontAwesome6
                                            name="trash"
                                            size={24}
                                            iconStyle="solid"
                                            color="#f00"
                                        />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => handleEdit(item.id)}
                                        style={styles.deleteButton}
                                    >
                                        <FontAwesome6
                                            name="pencil"
                                            size={24}
                                            iconStyle="solid"
                                            color="#ffa500ff"
                                        />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    )}
                    renderSectionHeader={({ section }) => (
                        <ThemedText style={styles.header}>
                            {section.title}
                        </ThemedText>
                    )}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                        />
                    }
                />
            ) : (
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>
                        Belum ada data mural tersimpan.
                    </ThemedText>
                </ThemedView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        marginTop: 30,
        paddingTop: 22,
        backgroundColor: 'rgb(227, 232, 238)'
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgb(227, 232, 238)'
    },
    viewItem: {
        width: '100%'
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgb(177, 200, 248)',
        padding: 15,
        marginVertical: 8,
        marginHorizontal: 15,
        borderRadius: 12
    },
    itemContent: {
        flex: 1,
        marginRight: 10
    },
    thumbnail: {
        width: 76,
        height: 76,
        marginRight: 12,
    },
    itemName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#000'
    },
    itemData: {
        fontSize: 14,
        color: '#000'
    },
    detailLink: {
        marginTop: 5,
        fontSize: 13,
        fontWeight: '600',
        color: '#0275d8',
    },
    header: {
        fontSize: 24,
        fontWeight: 'bold',
        backgroundColor: '#676767',
        color: '#fff',
        padding: 16
    },
    deleteButton: {
        width: 45,
        height: 45,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 8
    },
    viewButton: {
        flexDirection: 'row',
        alignItems: 'center'
    }
});
