import * as Location from 'expo-location';
import type { GeoPoint } from '@/utils/geo';

export type ProvinceMetadata = {
    province: string;
};

const provinceAliases: Record<string, string> = {
    aceh: 'Aceh',
    nad: 'Aceh',
    'nanggroe aceh darussalam': 'Aceh',
    'daerah istimewa aceh': 'Aceh',
    sumut: 'Sumatera Utara',
    'north sumatra': 'Sumatera Utara',
    'north sumatera': 'Sumatera Utara',
    sumbar: 'Sumatera Barat',
    'west sumatra': 'Sumatera Barat',
    'west sumatera': 'Sumatera Barat',
    sumsel: 'Sumatera Selatan',
    'south sumatra': 'Sumatera Selatan',
    'south sumatera': 'Sumatera Selatan',
    'bangka belitung': 'Kepulauan Bangka Belitung',
    'bangka-belitung': 'Kepulauan Bangka Belitung',
    'kepulauan bangka belitung': 'Kepulauan Bangka Belitung',
    'bangka belitung islands': 'Kepulauan Bangka Belitung',
    dki: 'DKI Jakarta',
    'dki jakarta': 'DKI Jakarta',
    'd k i jakarta': 'DKI Jakarta',
    'daerah khusus ibukota jakarta': 'DKI Jakarta',
    'daerah khusus jakarta': 'DKI Jakarta',
    'special capital region of jakarta': 'DKI Jakarta',
    jakarta: 'DKI Jakarta',
    'jakarta raya': 'DKI Jakarta',
    jabar: 'Jawa Barat',
    'west java': 'Jawa Barat',
    jateng: 'Jawa Tengah',
    'central java': 'Jawa Tengah',
    jatim: 'Jawa Timur',
    'east java': 'Jawa Timur',
    diy: 'DI Yogyakarta',
    'di yogyakarta': 'DI Yogyakarta',
    'd i yogyakarta': 'DI Yogyakarta',
    yogyakarta: 'DI Yogyakarta',
    'daerah istimewa yogyakarta': 'DI Yogyakarta',
    'special region of yogyakarta': 'DI Yogyakarta',
    ntb: 'Nusa Tenggara Barat',
    'west nusa tenggara': 'Nusa Tenggara Barat',
    ntt: 'Nusa Tenggara Timur',
    'east nusa tenggara': 'Nusa Tenggara Timur',
    kalbar: 'Kalimantan Barat',
    'west kalimantan': 'Kalimantan Barat',
    kalteng: 'Kalimantan Tengah',
    'central kalimantan': 'Kalimantan Tengah',
    kalsel: 'Kalimantan Selatan',
    'south kalimantan': 'Kalimantan Selatan',
    kaltim: 'Kalimantan Timur',
    'east kalimantan': 'Kalimantan Timur',
    kaltara: 'Kalimantan Utara',
    'north kalimantan': 'Kalimantan Utara',
    sulut: 'Sulawesi Utara',
    'north sulawesi': 'Sulawesi Utara',
    sulteng: 'Sulawesi Tengah',
    'central sulawesi': 'Sulawesi Tengah',
    sulsel: 'Sulawesi Selatan',
    'south sulawesi': 'Sulawesi Selatan',
    sultra: 'Sulawesi Tenggara',
    'southeast sulawesi': 'Sulawesi Tenggara',
    sulbar: 'Sulawesi Barat',
    'west sulawesi': 'Sulawesi Barat',
    kepri: 'Kepulauan Riau',
    'kepulauan riau': 'Kepulauan Riau',
    'riau islands': 'Kepulauan Riau',
    malut: 'Maluku Utara',
    'north maluku': 'Maluku Utara',
};

export function normalizeProvinceName(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }

    const key = value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[.,_-]/g, ' ')
        .replace(/\b(provinsi|propinsi|province)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!key) {
        return '';
    }

    return provinceAliases[key] || key
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

export async function reverseGeocodeProvince(
    point: GeoPoint
): Promise<ProvinceMetadata | null> {
    const addresses = await Location.reverseGeocodeAsync(point);
    const province = normalizeProvinceName(addresses[0]?.region);

    return province ? { province } : null;
}
