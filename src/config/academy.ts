/**
 * Public details of the academy, shown on the contact page, the footer and the map.
 * TODO (before going live): replace every value marked "to confirm" with the real details of the center.
 */
export const ACADEMY = {
  name: 'Hadouch Academy',
  /** to confirm */
  address: 'Adresse du centre (à compléter)',
  /** to confirm */
  city: 'Maroc',
  /** to confirm: shown as typed */
  phone: '+212 6 00 00 00 00',
  /** to confirm: international format without "+" or spaces, used for the wa.me link */
  whatsapp: '212600000000',
  /** to confirm */
  email: 'contact@hadouchacademy.ma',
  instagramUrl: 'https://www.instagram.com/hadouchacademy/',
  instagramHandle: '@hadouchacademy',
  /** to confirm: what Google Maps searches to place the pin (the address, or the place name) */
  mapQuery: 'Hadouch Academy, Maroc',
} as const;
