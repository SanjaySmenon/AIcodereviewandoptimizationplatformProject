const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ReviewSubmission = require("../models/ReviewSubmission");
const { checkAiHealth } = require("../services/aiService");

const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "1234";

const formatDuration = (seconds) => {
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  return `${hours}h ${minutes}m ${secs}s`;
};

exports.adminLogin = (req, res) => {
  const { username, password } = req.body;

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ message: "Invalid admin credentials" });
  }

  const token = jwt.sign(
    {
      role: "admin",
      username: ADMIN_USERNAME,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" },
  );

  res.json({ token, username: ADMIN_USERNAME });
};

exports.getAdminDashboard = async (_req, res) => {
  try {
    const [users, usage, ai] = await Promise.all([
      User.find().select("name email createdAt").sort({ createdAt: -1 }),
      ReviewSubmission.aggregate([
        {
          $group: {
            _id: "$user",
            reviewCount: { $sum: 1 },
            totalDurationMs: { $sum: "$durationMs" },
            lastUsedAt: { $max: "$createdAt" },
          },
        },
      ]),
      checkAiHealth(),
    ]);

    const usageByUser = new Map(
      usage.map((item) => [
        String(item._id),
        {
          reviewCount: item.reviewCount,
          totalDurationMs: item.totalDurationMs || 0,
          lastUsedAt: item.lastUsedAt,
        },
      ]),
    );

    const userRows = users.map((user) => {
      const userUsage = usageByUser.get(String(user._id)) || {
        reviewCount: 0,
        totalDurationMs: 0,
        lastUsedAt: null,
      };

      return {
        id: user._id,
        name: user.name,
        email: user.email,
        joinedAt: user.createdAt,
        ...userUsage,
      };
    });

    const totalReviews = userRows.reduce(
      (total, user) => total + user.reviewCount,
      0,
    );
    const totalDurationMs = userRows.reduce(
      (total, user) => total + user.totalDurationMs,
      0,
    );
    const uptimeSeconds = process.uptime();

    res.json({
      service: {
        backend: {
          ok: true,
          uptimeSeconds,
          uptimeText: formatDuration(uptimeSeconds),
        },
        ai,
      },
      stats: {
        userCount: users.length,
        totalReviews,
        totalDurationMs,
      },
      users: userRows,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({ message: error.message || "Failed to load dashboard" });
  }
};
