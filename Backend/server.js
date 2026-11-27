const app = require("./src/app");
const port = process.env.PORT || 3000;
const { shutdownHealthMonitor } = require("@one_piece_is_real/health-monitor");

const initSocketServer = require("./src/sockets/socket.server");
const httpServer = require("http").createServer(app);

initSocketServer(httpServer);

httpServer.listen(port, () => {
  console.log(
    `Server is running on ${process.env.ENVIRONMENT === "DEVELOPMENT" ? "http://localhost:" : "https://nuvixai.onredner.com/"}${port}`,
  );
});

let isShuttingDown = false;

async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  try {
    await shutdownHealthMonitor();
  } catch (error) {
    console.error("Unable to flush health-monitor logs:", error.message);
  }

  httpServer.close((error) => {
    if (error) {
      console.error("Error while closing HTTP server:", error.message);
      process.exit(1);
    }
    process.exit(0);
  });

  // Do not leave a deployment waiting indefinitely for open connections.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
