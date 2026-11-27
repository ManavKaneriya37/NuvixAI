const BASE_URL = import.meta.env.DEV
  ? import.meta.env.VITE_DEV_URL || "http://localhost:3000"
  : typeof window !== "undefined"
    ? window.location.origin
    : import.meta.env.VITE_PROD_URL || "";

export default BASE_URL;

