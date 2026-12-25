export const LANGS = {
  'en-IN': { name: 'English', own: 'English' },
  'hi-IN': { name: 'Hindi', own: 'हिन्दी' },
  'bn-IN': { name: 'Bengali', own: 'বাংলা' },
  'gu-IN': { name: 'Gujarati', own: 'ગુજરાતી' },
  'kn-IN': { name: 'Kannada', own: 'ಕನ್ನಡ' },
  'ml-IN': { name: 'Malayalam', own: 'മലയാളം' },
  'mr-IN': { name: 'Marathi', own: 'मराठी' },
  'od-IN': { name: 'Odia', own: 'ଓଡ଼ିଆ' },
  'pa-IN': { name: 'Punjabi', own: 'ਪੰਜਾਬੀ' },
  'ta-IN': { name: 'Tamil', own: 'தமிழ்' },
  'te-IN': { name: 'Telugu', own: 'తెలుగు' },
} as const;
export type Lang = keyof typeof LANGS;
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && Object.hasOwn(LANGS, v);
export const langOr = (v: unknown): Lang => (isLang(v) ? v : 'en-IN');
