export const MALAYSIA_STATES = [
  'Johor',
  'Kedah',
  'Kelantan',
  'Kuala Lumpur',
  'Labuan',
  'Melaka',
  'Negeri Sembilan',
  'Pahang',
  'Penang',
  'Perak',
  'Perlis',
  'Putrajaya',
  'Sabah',
  'Sarawak',
  'Selangor',
  'Terengganu',
];

export const MALAYSIA_AREAS = [
  'Shah Alam, Selangor',
  'Petaling Jaya, Selangor',
  'Subang Jaya, Selangor',
  'Klang, Selangor',
  'Puchong, Selangor',
  'Cyberjaya, Selangor',
  'Kajang, Selangor',
  'Bangi, Selangor',
  'Ampang, Selangor',
  'Rawang, Selangor',
  'Seri Kembangan, Selangor',
  'Port Klang, Selangor',
  'Kuala Lumpur',
  'Cheras, Kuala Lumpur',
  'Kepong, Kuala Lumpur',
  'Bangsar, Kuala Lumpur',
  'Bukit Jalil, Kuala Lumpur',
  'Setapak, Kuala Lumpur',
  'George Town, Penang',
  'Bayan Lepas, Penang',
  'Butterworth, Penang',
  'Perai, Penang',
  'Bukit Mertajam, Penang',
  'Batu Kawan, Penang',
  'Johor Bahru, Johor',
  'Pasir Gudang, Johor',
  'Senai, Johor',
  'Skudai, Johor',
  'Iskandar Puteri, Johor',
  'Kulai, Johor',
  'Batu Pahat, Johor',
  'Muar, Johor',
  'Kluang, Johor',
  'Ipoh, Perak',
  'Taiping, Perak',
  'Seri Iskandar, Perak',
  'Teluk Intan, Perak',
  'Manjung, Perak',
  'Melaka City, Melaka',
  'Ayer Keroh, Melaka',
  'Alor Gajah, Melaka',
  'Seremban, Negeri Sembilan',
  'Nilai, Negeri Sembilan',
  'Senawang, Negeri Sembilan',
  'Port Dickson, Negeri Sembilan',
  'Kuantan, Pahang',
  'Gebeng, Pahang',
  'Temerloh, Pahang',
  'Bentong, Pahang',
  'Alor Setar, Kedah',
  'Sungai Petani, Kedah',
  'Kulim, Kedah',
  'Kulim Hi-Tech Park, Kedah',
  'Kuala Terengganu, Terengganu',
  'Kemaman, Terengganu',
  'Kerteh, Terengganu',
  'Kota Bharu, Kelantan',
  'Kangar, Perlis',
  'Putrajaya',
  'Kota Kinabalu, Sabah',
  'Sandakan, Sabah',
  'Tawau, Sabah',
  'Sepanggar, Sabah',
  'Kuching, Sarawak',
  'Miri, Sarawak',
  'Bintulu, Sarawak',
  'Sibu, Sarawak',
  'Samajaya, Sarawak',
  'Labuan',
];

export async function fetchMalaysiaPlaceSuggestions(query) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=my&addressdetails=1&limit=6&accept-language=en&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data
      .map((place) => {
        const addr = place.address || {};
        const area = addr.suburb || addr.city || addr.town || addr.village || addr.municipality || addr.industrial || '';
        const state = addr.state || '';
        if (area && state && area !== state) return `${area}, ${state}`;
        return place.display_name?.split(',').slice(0, 3).join(',').trim() || '';
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}
