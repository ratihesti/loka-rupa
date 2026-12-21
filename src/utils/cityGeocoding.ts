import * as Location from 'expo-location';
import type { GeoPoint } from '@/utils/geo';

export type CityMetadata = {
    cityName: string;
    cityRegion: string;
    cityKey: string;
};

export async function reverseGeocodeCity(point: GeoPoint): Promise<CityMetadata | null> {
    const addresses = await Location.reverseGeocodeAsync(point);
    const address = addresses[0];
    const cityName = address?.city?.trim()
        || address?.subregion?.trim()
        || address?.district?.trim()
        || '';

    if (!cityName) {
        return null;
    }

    const cityRegion = address?.region?.trim() || '';
    const cityKey = `${cityName}|${cityRegion}`.toLowerCase();

    return { cityName, cityRegion, cityKey };
}
