export type GeoPoint = {
    latitude: number;
    longitude: number;
};

const isValidPoint = (point: GeoPoint) =>
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180;

export function parseCoordinateString(value: unknown): GeoPoint | null {
    if (typeof value !== 'string') {
        return null;
    }

    const parts = value.split(',');
    if (parts.length !== 2 || parts.some(part => !part.trim())) {
        return null;
    }

    const point = {
        latitude: Number(parts[0]),
        longitude: Number(parts[1]),
    };
    return isValidPoint(point) ? point : null;
}

export function calculateDistanceMeters(
    origin: GeoPoint,
    destination: GeoPoint
): number | null {
    if (!isValidPoint(origin) || !isValidPoint(destination)) {
        return null;
    }

    const radians = (degrees: number) => degrees * Math.PI / 180;
    const latitudeDelta = radians(destination.latitude - origin.latitude);
    const longitudeDelta = radians(destination.longitude - origin.longitude);
    const originLatitude = radians(origin.latitude);
    const destinationLatitude = radians(destination.latitude);
    const haversine =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(originLatitude) *
        Math.cos(destinationLatitude) *
        Math.sin(longitudeDelta / 2) ** 2;
    const boundedHaversine = Math.min(1, Math.max(0, haversine));

    return 6_371_000 * 2 * Math.atan2(
        Math.sqrt(boundedHaversine),
        Math.sqrt(1 - boundedHaversine)
    );
}

export function formatDistance(distanceMeters: number | null): string {
    if (distanceMeters === null || !Number.isFinite(distanceMeters) || distanceMeters < 0) {
        return '';
    }
    return distanceMeters < 1000
        ? `${Math.round(distanceMeters)} m`
        : `${(distanceMeters / 1000).toFixed(1)} km`;
}
