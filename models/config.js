export const BASE_URL =
  typeof window !== 'undefined' && window.location.port === '3000'
    ? window.location.origin
    : 'http://localhost:3000';
