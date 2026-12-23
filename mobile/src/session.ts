// Jeton d'accès courant, lu par l'API au moment de chaque appel.
let accessToken = '';

export const getAccessToken = () => accessToken;
export const setAccessToken = (token: string) => {
  accessToken = token;
};
