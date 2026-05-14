const express = require("express");
const router = express.Router();

const {
  adminLogin,
  getAdminDashboard,
} = require("../controllers/adminController");
const adminMiddleware = require("../middleware/adminMiddleware");

router.post("/login", adminLogin);
router.get("/dashboard", adminMiddleware, getAdminDashboard);

module.exports = router;
