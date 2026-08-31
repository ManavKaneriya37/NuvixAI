const app = require("./src/app");
const port = process.env.PORT || 3000;

const initSocketServer = require("./src/sockets/socket.server");
const httpServer = require("http").createServer(app);

initSocketServer(httpServer);

httpServer.listen(port, () => {
  console.log(
    `Server is running on ${process.env.ENVIRONMENT === "DEVELOPMENT" ? "http://localhost:" : "https://nuvixai.onredner.com/"}${port}`,
  );
});
