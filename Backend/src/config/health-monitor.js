const mongoose = require("mongoose");
const path = require("path");
const { pingPinecone } = require("../services/vector.service");

const healthSecret = process.env.HEALTH_SECRET?.trim();

const healthMonitorOptions = {
  prefix: "/health",
  app: {
    name: "nuvix-ai-backend",
    version: require("../../package.json").version,
    environment: process.env.ENVIRONMENT || "development",
  },
  api: {
    framework: "express",
    logFilePath: path.join(__dirname, "../../logs/api-performance.log"),
    maxLogSizeMB: 50,
    logRetentionDays: 7,
    windowSizeLines: 5000,
    pollIntervalMs: 1000,
    excludePaths: ["/health"],
  },
  readiness: {
    criticalChecks: ["mongodb", "pinecone"],
  },
  prometheus: {
    enabled: true,
    labels: {
      app: "nuvix-ai-backend",
      environment: process.env.ENVIRONMENT || "development",
    },
  },
  rateLimit: {
    maxRequestsPerMinute: 60,
    maxSseConnectionsTotal: 100,
  },
  aggregate: {
    includeMetadata: true,
  },
  custom: [
    {
      name: "pinecone",
      type: "external",
      pollIntervalMs: 30000,
      timeout: 5000,
      critical: true,
      check: async () => {
        const result = await pingPinecone();
        return {
          status: result.status,
          latencyMs: result.latencyMs,
          message: result.message,
        };
      },
    },
  ],
  alerts: {
    cooldownMs: 60000, // minimum ms between repeated alerts
    maxRetries: 3,
    retryDelayMs: 5000,
    onStatusChange: async (name, prev, next) => {
      console.log(`[Health Alert] ${name}: ${prev} → ${next}`);
    },
  },
};

// The Express integration accepts application-provided snapshots for services
// such as MongoDB. The app already owns the Mongoose connection, so reusing it
// avoids creating another database client solely for monitoring.
async function getExternalHealthSnapshots() {
  const checkedAt = new Date().toISOString();
  const connection = mongoose.connection;

  if (connection.readyState !== 1 || !connection.db) {
    return [
      {
        name: "mongodb",
        type: "database",
        status: "down",
        latencyMs: null,
        critical: true,
        checkedAt,
        message: "MongoDB is not connected",
      },
    ];
  }

  const startedAt = Date.now();
  try {
    await connection.db.admin().ping();
    return [
      {
        name: "mongodb",
        type: "database",
        status: "up",
        latencyMs: Date.now() - startedAt,
        critical: true,
        checkedAt,
      },
    ];
  } catch (error) {
    return [
      {
        name: "mongodb",
        type: "database",
        status: "down",
        latencyMs: Date.now() - startedAt,
        critical: true,
        checkedAt,
        message: error.message || "MongoDB ping failed",
      },
    ];
  }
}

// Omit auth entirely unless a real secret is supplied. The package rejects an
// empty auth secret at startup; set HEALTH_SECRET in production to protect the
// dashboard, aggregate endpoint, and metrics endpoint.
if (healthSecret) {
  healthMonitorOptions.auth = {
    secret: healthSecret,
    publicPaths: ["/health/live", "/health/ready"],
  };
}

module.exports = {
  healthMonitorOptions,
  getExternalHealthSnapshots,
};
