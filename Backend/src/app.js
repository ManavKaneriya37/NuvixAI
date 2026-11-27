const express = require("express");
const app = express();
const dotenv = require("dotenv").config();
const connectDB = require("./db/db");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const path = require("path");
const {
  createHealthMiddleware,
  createHealthRouter,
} = require("@one_piece_is_real/health-monitor");
const {
  healthMonitorOptions,
  getExternalHealthSnapshots,
} = require("./config/health-monitor");
const { corsOriginValidator } = require("./config/cors");

//import routes
const authRouter = require("./routes/auth.routes");
const chatRouter = require("./routes/chat.routes");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  next();
});
app.use(
  cors({
    origin: corsOriginValidator,
    credentials: true,
  }),
);

// Record API timings before the routes run. Health endpoints are excluded so
// dashboard polling does not affect the API analytics it displays.
app.use(
  createHealthMiddleware({
    logFilePath: healthMonitorOptions.api.logFilePath,
    maxLogSizeMB: healthMonitorOptions.api.maxLogSizeMB,
    logRetentionDays: healthMonitorOptions.api.logRetentionDays,
    excludePaths: healthMonitorOptions.api.excludePaths,
  }),
);

app.use(
  "/health",
  createHealthRouter(healthMonitorOptions, {
    getExternalSnapshots: getExternalHealthSnapshots,
  }),
);
app.use(express.static(path.join(__dirname, "../public")));

//MongoDB connection
connectDB();

//Routes
app.use("/api/auth", authRouter);
app.use("/api/chat", chatRouter);

app.get("*name", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

module.exports = app;
