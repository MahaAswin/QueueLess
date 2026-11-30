/**
 * QueueLess Geocoding & Address Resolution Utility
 * Provides multi-tier reverse geocoding to resolve GPS coordinates into live street address & city.
 * Tier 1: OpenStreetMap Nominatim (High detail)
 * Tier 2: BigDataCloud Client-Side Reverse API (Fast fallback, zero auth)
 * Tier 3: Photon / Komoot OSM Reverse API (Lightweight fallback)
 */

export interface ReverseGeocodeResult {
  city: string;
  streetAddress: string;
  formattedAddress: string;
  postalCode?: string;
  state?: string;
  country?: string;
}

const TIMEOUT_MS = 6000;

/**
 * Fetch with timeout helper
 */
const fetchWithTimeout = async (url: string, timeout = TIMEOUT_MS): Promise<Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
};

/**
 * Reverse geocode coordinates using Tier 1: OpenStreetMap Nominatim
 */
const reverseWithNominatim = async (
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;

    const data = await res.json();
    if (!data || !data.address) return null;

    const addr = data.address;

    // Determine City / Town / District
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.suburb ||
      addr.county ||
      addr.state_district ||
      '';

    // Construct Street Address
    const parts: string[] = [];
    const place = addr.amenity || addr.shop || addr.building || addr.office || '';
    if (place) parts.push(place);

    const houseNumber = addr.house_number || '';
    const road = addr.road || addr.pedestrian || addr.street || addr.footway || addr.path || '';
    if (houseNumber && road) {
      parts.push(`${houseNumber}, ${road}`);
    } else if (road) {
      parts.push(road);
    } else if (houseNumber) {
      parts.push(houseNumber);
    }

    const area =
      addr.neighbourhood ||
      addr.suburb ||
      addr.residential ||
      addr.commercial ||
      addr.hamlet ||
      '';
    if (area && !parts.includes(area)) {
      parts.push(area);
    }

    let streetAddress = parts.join(', ').trim();
    if (!streetAddress || streetAddress.length < 4) {
      if (data.display_name) {
        const segs = String(data.display_name)
          .split(',')
          .map((s: string) => s.trim());
        streetAddress = segs.slice(0, Math.min(3, segs.length)).join(', ');
      }
    }

    return {
      city: city || 'Unknown City',
      streetAddress: streetAddress || city || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      formattedAddress: data.display_name || streetAddress,
      postalCode: addr.postcode,
      state: addr.state,
      country: addr.country,
    };
  } catch {
    return null;
  }
};

/**
 * Reverse geocode coordinates using Tier 2: BigDataCloud Client Reverse Geocode
 */
const reverseWithBigDataCloud = async (
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> => {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;

    const data = await res.json();
    if (!data) return null;

    const city = data.city || data.locality || data.principalSubdivision || '';
    const locality = data.locality || '';
    const parts: string[] = [];

    if (data.localityInfo?.informative) {
      for (const item of data.localityInfo.informative) {
        if (item.name && typeof item.description === 'string' && item.description.toLowerCase().includes('road')) {
          parts.push(item.name);
          break;
        }
      }
    }

    if (locality && !parts.includes(locality)) {
      parts.push(locality);
    }

    const streetAddress =
      parts.length > 0 ? parts.join(', ') : [locality, city].filter(Boolean).join(', ');

    return {
      city: city || locality || 'Unknown City',
      streetAddress: streetAddress || city || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      formattedAddress: [streetAddress, city, data.principalSubdivision, data.countryName]
        .filter(Boolean)
        .join(', '),
      postalCode: data.postcode,
      state: data.principalSubdivision,
      country: data.countryName,
    };
  } catch {
    return null;
  }
};

/**
 * Reverse geocode coordinates using Tier 3: Photon / Komoot
 */
const reverseWithPhoton = async (
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> => {
  try {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;

    const data = await res.json();
    const feature = data?.features?.[0];
    if (!feature || !feature.properties) return null;

    const p = feature.properties;
    const city = p.city || p.town || p.district || p.county || '';
    const parts: string[] = [];

    if (p.housenumber && p.street) {
      parts.push(`${p.housenumber}, ${p.street}`);
    } else if (p.street) {
      parts.push(p.street);
    } else if (p.name) {
      parts.push(p.name);
    }

    if (p.district && !parts.includes(p.district)) {
      parts.push(p.district);
    }

    const streetAddress = parts.join(', ') || p.name || city;

    return {
      city: city || 'Unknown City',
      streetAddress: streetAddress || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      formattedAddress: [streetAddress, city, p.state, p.country].filter(Boolean).join(', '),
      postalCode: p.postcode,
      state: p.state,
      country: p.country,
    };
  } catch {
    return null;
  }
};

/**
 * Main reverse geocoding function with 3-tier fallback.
 */
export const reverseGeocodeAddress = async (
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> => {
  // 1. Try OpenStreetMap Nominatim
  const nominatimResult = await reverseWithNominatim(lat, lng);
  if (nominatimResult && nominatimResult.streetAddress) {
    return nominatimResult;
  }

  // 2. Fallback to BigDataCloud
  const bdcResult = await reverseWithBigDataCloud(lat, lng);
  if (bdcResult && bdcResult.city) {
    return bdcResult;
  }

  // 3. Fallback to Photon
  const photonResult = await reverseWithPhoton(lat, lng);
  if (photonResult && photonResult.city) {
    return photonResult;
  }

  return null;
};
