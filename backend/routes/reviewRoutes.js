const express = require("express");
const router = express.Router();

const {
  reviewCode,
  streamReviewCode,
  deleteReview,
  getReviewHistory,
  healthCheck,
} = require("../controllers/reviewController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/health", healthCheck);
router.post("/review", authMiddleware, reviewCode);
router.post("/review/stream", authMiddleware, streamReviewCode);
router.get("/reviews", authMiddleware, getReviewHistory);
router.delete("/reviews/:id", authMiddleware, deleteReview);
router.get("/test", authMiddleware, (req, res) => {
  res.json({
    message: "Protected route accessed",
    user: req.user,
  });
});

module.exports = router;
