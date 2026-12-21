
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator, Alert, RefreshControl, SectionList,
    ScrollView, StyleSheet, TextInput, TouchableOpacity, View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
    data: Mural[];
};

const normalizeFilterValue = (value: string) => value.trim().toLowerCase();

function getFilterOptions(murals: Mural[], field: 'category' | 'condition') {
    const options = new Map<string, string>();
    murals.forEach(mural => {
        const value = mural[field].trim();
        const normalized = normalizeFilterValue(value);
        if (normalized && !options.has(normalized)) {
            options.set(normalized, value);
        }
    });
    return Array.from(options.entries()).map(([value, label]) => ({ value, label }));
}

export default function LokasiScreen() {
    const [murals, setMurals] = useState<Mural[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [searchText, setSearchText] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedCondition, setSelectedCondition] = useState<string | null>(null);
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

                setMurals(murals);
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

    const categoryOptions = useMemo(
        () => getFilterOptions(murals, 'category'),
        [murals]
    );
    const conditionOptions = useMemo(
        () => getFilterOptions(murals, 'condition'),
        [murals]
    );
    const filteredMurals = useMemo(() => {
        const query = normalizeFilterValue(searchText);
        return murals.filter(mural =>
            mural.name.toLowerCase().includes(query)
            && (!selectedCategory || normalizeFilterValue(mural.category) === selectedCategory)
            && (!selectedCondition || normalizeFilterValue(mural.condition) === selectedCondition)
        );
    }, [murals, searchText, selectedCategory, selectedCondition]);
    const sections: MuralSection[] = filteredMurals.length > 0
        ? [{ data: filteredMurals }]
        : [];
    const hasActiveFilters = Boolean(
        searchText.trim() || selectedCategory || selectedCondition
    );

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
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <ThemedView style={styles.loadingContainer}>
                    <ActivityIndicator size="large" />
                </ThemedView>
            </SafeAreaView>
        );
    }

    if (loadError) {
        return (
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>{loadError}</ThemedText>
                </ThemedView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <ThemedText style={styles.pageTitle}>Daftar Mural</ThemedText>
            <View style={styles.filterPanel}>
                <View style={styles.searchField}>
                    <FontAwesome6
                        name="magnifying-glass"
                        size={15}
                        iconStyle="solid"
                        color="#64748b"
                    />
                    <TextInput
                        accessibilityLabel="Cari nama mural"
                        style={styles.searchInput}
                        placeholder="Cari nama mural"
                        placeholderTextColor="#8491a3"
                        value={searchText}
                        onChangeText={setSearchText}
                        autoCapitalize="none"
                        returnKeyType="search"
                    />
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Hapus semua filter"
                        accessibilityState={{ disabled: !hasActiveFilters }}
                        disabled={!hasActiveFilters}
                        onPress={() => {
                            setSearchText('');
                            setSelectedCategory(null);
                            setSelectedCondition(null);
                        }}
                        style={[
                            styles.resetButton,
                            !hasActiveFilters && styles.resetButtonDisabled,
                        ]}
                    >
                        <FontAwesome6
                            name="rotate-left"
                            size={15}
                            iconStyle="solid"
                            color={hasActiveFilters ? '#0275d8' : '#9aa5b1'}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.filterRow}>
                    <View style={styles.filterGroup}>
                        <ThemedText style={styles.filterLabel}>Kategori</ThemedText>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipRow}
                        >
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityState={{ selected: selectedCategory === null }}
                                onPress={() => setSelectedCategory(null)}
                                style={[
                                    styles.filterChip,
                                    selectedCategory === null && styles.filterChipSelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.filterChipText,
                                        selectedCategory === null && styles.filterChipTextSelected,
                                    ]}
                                >
                                    Semua
                                </ThemedText>
                            </TouchableOpacity>
                            {categoryOptions.map(option => {
                                const selected = selectedCategory === option.value;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                        onPress={() => setSelectedCategory(option.value)}
                                        style={[
                                            styles.filterChip,
                                            selected && styles.filterChipSelected,
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.filterChipText,
                                                selected && styles.filterChipTextSelected,
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {option.label}
                                        </ThemedText>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                    <View style={styles.filterGroup}>
                        <ThemedText style={styles.filterLabel}>Kondisi</ThemedText>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipRow}
                        >
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityState={{ selected: selectedCondition === null }}
                                onPress={() => setSelectedCondition(null)}
                                style={[
                                    styles.filterChip,
                                    selectedCondition === null && styles.filterChipSelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.filterChipText,
                                        selectedCondition === null && styles.filterChipTextSelected,
                                    ]}
                                >
                                    Semua
                                </ThemedText>
                            </TouchableOpacity>
                            {conditionOptions.map(option => {
                                const selected = selectedCondition === option.value;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                        onPress={() => setSelectedCondition(option.value)}
                                        style={[
                                            styles.filterChip,
                                            selected && styles.filterChipSelected,
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.filterChipText,
                                                selected && styles.filterChipTextSelected,
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {option.label}
                                        </ThemedText>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>

                <View style={styles.filterActions}>
                    <ThemedText style={styles.resultCount}>
                        {filteredMurals.length} mural
                    </ThemedText>
                </View>
            </View>

            {murals.length === 0 ? (
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>Belum ada data mural tersimpan.</ThemedText>
                </ThemedView>
            ) : sections.length > 0 ? (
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
                        Tidak ada mural yang cocok dengan pencarian atau filter.
                    </ThemedText>
                </ThemedView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgb(227, 232, 238)'
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pageTitle: {
        marginHorizontal: 15,
        marginTop: 12,
        marginBottom: 8,
        fontSize: 24,
        fontWeight: '700',
        color: '#263445',
    },
    filterPanel: {
        paddingHorizontal: 15,
        paddingBottom: 8,
    },
    searchField: {
        height: 46,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 13,
        paddingRight: 5,
        borderWidth: 1,
        borderColor: '#b8c5d6',
        borderRadius: 9,
        backgroundColor: '#fff',
    },
    searchInput: {
        flex: 1,
        height: '100%',
        paddingHorizontal: 10,
        paddingVertical: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
        color: '#111827',
        fontSize: 15,
    },
    resetButton: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17,
        backgroundColor: '#eef5fc',
    },
    resetButtonDisabled: {
        backgroundColor: 'transparent',
    },
    filterRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    filterGroup: {
        flex: 1,
        minWidth: 0,
    },
    filterLabel: {
        marginBottom: 4,
        fontSize: 12,
        fontWeight: '600',
        color: '#465568',
    },
    chipRow: {
        alignItems: 'center',
    },
    filterChip: {
        minHeight: 30,
        justifyContent: 'center',
        paddingHorizontal: 9,
        marginRight: 5,
        borderWidth: 1,
        borderColor: '#aebbd0',
        borderRadius: 15,
        backgroundColor: '#fff',
    },
    filterChipSelected: {
        borderColor: '#0275d8',
        backgroundColor: '#0275d8',
    },
    filterChipText: {
        fontSize: 12,
        color: '#263445',
    },
    filterChipTextSelected: {
        color: '#fff',
        fontWeight: '600',
    },
    filterActions: {
        minHeight: 18,
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    resultCount: {
        color: '#374151',
        fontSize: 12,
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
