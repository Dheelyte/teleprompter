/** Build-time flags. EXPO_PUBLIC_* values are inlined at bundle time, so dead branches are removed. */
export const LAB_ENABLED = process.env.EXPO_PUBLIC_LAB === '1';
