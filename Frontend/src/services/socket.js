import { io } from "socket.io-client";

let socket;

const URL =
  import.meta.env.VITE_ENVIRONMENT === "PRODUCTION"
    ? import.meta.env.VITE_PROD_URL
    : import.meta.env.VITE_DEV_URL;

export const getSocket = () => {
  if (!socket) {
    socket = io(URL, {
      autoConnect: false,
      withCredentials: true,
    });
  }

  return socket;
};
