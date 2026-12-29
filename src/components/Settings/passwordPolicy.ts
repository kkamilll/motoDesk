/** Musi odpowiadać validatePasswordStrength() w server/auth.ts (produkcja: 10, lokalnie: 8 znaków). */
export const PASSWORD_MIN = import.meta.env.PROD ? 10 : 8;
