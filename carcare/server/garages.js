// Demo catalogue of garages. The names describe the type of garage and its
// area rather than a real business; wire a places API here when the app needs
// live listings. Coordinates are the area centres used for the distance
// estimate.
export const GARAGES = [
  {
    id: 'tlv-subaru',
    name: 'מוסך מורשה סובארו — צפון תל אביב',
    city: 'תל אביב',
    address: 'אזור תעשייה צפון',
    lat: 32.1093,
    lng: 34.8044,
    authorized: true,
    subaru: true,
    rating: 4.8,
    services: ['טיפול שגרתי', 'מצבר', 'חשמל', 'החלפת בלמים'],
  },
  {
    id: 'ramat-gan-general',
    name: 'מוסך כללי — רמת גן',
    city: 'רמת גן',
    address: 'אזור הבורסה',
    lat: 32.0684,
    lng: 34.8248,
    authorized: false,
    subaru: false,
    rating: 4.4,
    services: ['פנצר', 'מצבר', 'בדיקה כללית'],
  },
  {
    id: 'herzliya-subaru',
    name: 'מוסך מורשה סובארו — הרצליה',
    city: 'הרצליה',
    address: 'אזור תעשייה הרצליה פיתוח',
    lat: 32.1624,
    lng: 34.8447,
    authorized: true,
    subaru: true,
    rating: 4.7,
    services: ['טיפול שגרתי', 'סוללה', 'החלפת בלמים'],
  },
  {
    id: 'petah-tikva-authorized',
    name: 'מוסך מורשה — פתח תקווה',
    city: 'פתח תקווה',
    address: 'אזור תעשייה קריית אריה',
    lat: 32.1046,
    lng: 34.8878,
    authorized: true,
    subaru: false,
    rating: 4.5,
    services: ['טיפול שגרתי', 'חשמל', 'בדיקה כללית'],
  },
  {
    id: 'ramla-general',
    name: 'מוסך כללי — רמלה',
    city: 'רמלה',
    address: 'אזור תעשייה מערבי',
    lat: 31.9292,
    lng: 34.8667,
    authorized: false,
    subaru: false,
    rating: 4.2,
    services: ['פנצר', 'החלפת בלמים', 'מצבר'],
  },
  {
    id: 'jerusalem-subaru',
    name: 'מוסך מורשה סובארו — ירושלים',
    city: 'ירושלים',
    address: 'אזור תעשייה תלפיות',
    lat: 31.7506,
    lng: 35.2216,
    authorized: true,
    subaru: true,
    rating: 4.6,
    services: ['טיפול שגרתי', 'סוללה', 'חשמל'],
  },
  {
    id: 'haifa-authorized',
    name: 'מוסך מורשה — חיפה',
    city: 'חיפה',
    address: 'אזור תעשייה מפרץ חיפה',
    lat: 32.794,
    lng: 34.9896,
    authorized: true,
    subaru: false,
    rating: 4.3,
    services: ['טיפול שגרתי', 'מצבר', 'החלפת בלמים'],
  },
  {
    id: 'beer-sheva-general',
    name: 'מוסך כללי — באר שבע',
    city: 'באר שבע',
    address: 'אזור תעשייה צפוני',
    lat: 31.253,
    lng: 34.7915,
    authorized: false,
    subaru: false,
    rating: 4.1,
    services: ['פנצר', 'בדיקה כללית', 'מצבר'],
  },
];

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function distanceKm(fromLat, fromLng, toLat, toLng) {
  const dLat = toRadians(toLat - fromLat);
  const dLng = toRadians(toLng - fromLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(fromLat)) * Math.cos(toRadians(toLat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a)) * 10) / 10;
}
