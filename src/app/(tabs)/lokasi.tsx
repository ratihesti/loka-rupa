
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator, Alert, RefreshControl, SectionList,
    StyleSheet, TouchableOpacity, View
} from 'react-native';

import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getDatabase, onValue, ref, remove } from 'firebase/database';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useRouter } from 'expo-router';

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyAtep5jNAogLJuKIu90uPHlyyrHjs4G2",
    authDomain: "pgpbl2026-ec10d.firebaseapp.com",
    databaseURL: "https://pgpbl2026-ec10d-default-rtdb.firebaseio.com",
    projectId: "pgpbl2026-ec10d",
    storageBucket: "pgpbl2026-ec10d.firebasestorage.app",
    messagingSenderId: "89873663067",
    appId: "1:89873663067:web:0728f235b7d3653466eb7e",
    measurementId: "G-B569NXW7XK"
};

// Initialize Firebase
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getDatabase(app);

export default function LokasiScreen() {
    const [sections, setSections] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // get route from useRouter
    const router = useRouter();

    // Mengambil data lokasi dari Firebase
    useEffect(() => {
        const pointsRef = ref(db, 'points/');
        const unsubscribe = onValue(pointsRef, (snapshot) => {
            const data = snapshot.val();
            setSections(
                data
                    ? [{
                        title: 'Lokasi Tersimpan',
                        data: Object.keys(data).map(key => ({
                            id: key,
                            ...data[key]
                        }))
                    }]
                    : []
            );
            setLoading(false);
        }, (error) => {
            console.error(error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    // Refresh halaman
    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1000);
    }, []);

    // Menghapus lokasi dari Firebase
    const handleDelete = (id: string) => {
        Alert.alert('Hapus Lokasi', 'Apakah Anda yakin ingin menghapus lokasi ini?', [
            { text: 'Batal', style: 'cancel' },
            {
                text: 'Hapus',
                style: 'destructive',
                onPress: () => remove(ref(db, `points/${id}`))
            }
        ]);
    };

    // Navigate to form edit screen
    const handleEdit = (item: any) => {
        router.push({
            pathname: "/formeditlocation",
            params: {
                id: item.id,
                name: item.name,
                description: item.description,
                coordinates: item.coordinates,
                accuration: item.accuration || ''
            }
        });
    };

    if (loading) {
        return (
            <ThemedView style={styles.container}>
                <ActivityIndicator size="large" />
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
                                <View style={styles.itemContent}>
                                    <ThemedText style={styles.itemName}>
                                        {item.name}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        {item.description}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        {item.coordinates}
                                    </ThemedText>
                                </View>

                                {/* Tombol edit dan delete */}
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
                                        onPress={() => handleEdit(item)}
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
                        Tidak ada data lokasi tersimpan.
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
    itemName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#000'
    },
    itemData: {
        fontSize: 14,
        color: '#000'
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
