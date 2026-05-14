const axios = require("axios");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";
const AI_REVIEW_TIMEOUT_MS = Number(process.env.AI_REVIEW_TIMEOUT_MS || 900000);

const aiClient = axios.create({
  baseURL: AI_SERVICE_URL,
});

const checkAiHealth = async () => {
  try {
    const response = await aiClient.get("/", { timeout: 5000 });

    return {
      ok: true,
      message: response.data?.message || "AI service reachable",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message,
    };
  }
};

const generateReview = async (code) => {
  try {
    const response = await aiClient.post(
      "/review",
      { code },
      { timeout: AI_REVIEW_TIMEOUT_MS },
    );

    return response.data.result;
  } catch (error) {
    const serviceMessage =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message;

    throw new Error(`AI service request failed: ${serviceMessage}`);
  }
};

const streamReview = async (code) => {
  const response = await fetch(`${AI_SERVICE_URL}/review/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code }),
  });

  if (!response.ok || !response.body) {
    const message = await response.text();
    throw new Error(`AI stream request failed: ${message || response.statusText}`);
  }

  return response.body;
};

module.exports = {
  generateReview,
  streamReview,
  checkAiHealth,
};
