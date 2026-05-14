const {
  generateReview,
  streamReview,
  checkAiHealth,
} = require("../services/aiService");
const ReviewSubmission = require("../models/ReviewSubmission");

const createTitle = (code) => {
  const firstLine = code
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);

  return (firstLine || "Untitled review").slice(0, 120);
};

const formatReview = (review) => ({
  id: review._id,
  title: review.title,
  code: review.code,
  result: review.result,
  durationMs: review.durationMs,
  createdAt: review.createdAt,
});

exports.reviewCode = async (req, res) => {
  try {
    const { code } = req.body;
    const cleanedCode = code?.trim();

    if (!cleanedCode) {
      return res.status(400).json({ message: "Code is required" });
    }

    const startedAt = Date.now();
    const result = await generateReview(cleanedCode);
    const durationMs = Date.now() - startedAt;
    const review = await ReviewSubmission.create({
      user: req.user.id,
      title: createTitle(cleanedCode),
      code: cleanedCode,
      result,
      durationMs,
    });

    res.json({ result, review: formatReview(review) });
  } catch (error) {
    console.error(error);

    res.status(500).json({ message: error.message || "AI inference failed" });
  }
};

exports.streamReviewCode = async (req, res) => {
  const { code } = req.body;
  const cleanedCode = code?.trim();

  if (!cleanedCode) {
    return res.status(400).json({ message: "Code is required" });
  }

  const startedAt = Date.now();
  const chunks = [];

  try {
    const aiStream = await streamReview(cleanedCode);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    for await (const chunk of aiStream) {
      const text = Buffer.from(chunk).toString("utf8");

      chunks.push(text);
      res.write(text);
    }

    const result = chunks.join("").trim();
    const durationMs = Date.now() - startedAt;

    if (result) {
      await ReviewSubmission.create({
        user: req.user.id,
        title: createTitle(cleanedCode),
        code: cleanedCode,
        result,
        durationMs,
      });
    }

    res.end();
  } catch (error) {
    console.error(error);

    if (!res.headersSent) {
      return res.status(500).json({
        message: error.message || "AI streaming inference failed",
      });
    }

    res.write(
      `\n\n[Streaming stopped: ${
        error.message || "AI streaming inference failed"
      }]`,
    );
    res.end();
  }
};

exports.getReviewHistory = async (req, res) => {
  try {
    const reviews = await ReviewSubmission.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(30);

    res.json({ reviews: reviews.map(formatReview) });
  } catch (error) {
    console.error(error);

    res.status(500).json({ message: error.message || "Failed to fetch history" });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    const review = await ReviewSubmission.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    res.json({ message: "Review deleted successfully" });
  } catch (error) {
    console.error(error);

    res.status(500).json({ message: error.message || "Failed to delete review" });
  }
};

exports.healthCheck = async (_req, res) => {
  const ai = await checkAiHealth();

  res.status(ai.ok ? 200 : 503).json({
    ok: ai.ok,
    backend: {
      ok: true,
      message: "Backend reachable",
    },
    ai,
  });
};
