export const apiUrl = (import.meta.env.VITE_API_URL || (import.meta.env.DEV
  ? "http://localhost:3017" : "https://api.mytalentforge.ai")).replace(/\/$/, "");
export const homeUrl = import.meta.env.VITE_HOME_URL || (import.meta.env.DEV ? "http://localhost:3002/" : "https://mytalentforge.ai/");
