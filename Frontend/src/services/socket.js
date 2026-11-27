import { io } from "socket.io-client";
import BASE_URL from "./config";

let socket;

export const getSocket = () => {
  if (!socket) {
    socket = io(BASE_URL, {
      autoConnect: false,
      withCredentials: true,
    });
  }

  return socket;
};
