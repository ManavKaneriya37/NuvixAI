const PRODUCTION_ORIGINS = ["https://nuvixai.onrender.com"];
const DEVELOPMENT_ORIGINS = ["http://localhost:5173", "http://localhost:3000"];

function getAllowedOrigins() {
  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const origins = new Set([...PRODUCTION_ORIGINS, ...configuredOrigins]);

  if (process.env.ENVIRONMENT === "DEVELOPMENT") {
    DEVELOPMENT_ORIGINS.forEach((origin) => origins.add(origin));
  }

  return origins;
}

function corsOriginValidator(origin, callback) {
  if (!origin || getAllowedOrigins().has(origin)) {
    return callback(null, true);
  }

  return callback(new Error(`Origin ${origin} not allowed by CORS`));
}

module.exports = {
  corsOriginValidator,
};

