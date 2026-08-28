import axios from "axios";

const URL =
  import.meta.env.VITE_ENVIRONMENT === "PRODUCTION"
    ? import.meta.env.VITE_PROD_URL
    : import.meta.env.VITE_DEV_URL;

const api = axios.create({
  baseURL: `${URL}/api`,
  withCredentials: true,
});

export default api;
