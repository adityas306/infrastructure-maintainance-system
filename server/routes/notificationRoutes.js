const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { auth } = require("../middleware/auth");

const router = express.Router();

// Get notifications
router.get("/", auth, async (req, res) => {
  try {
    const notifications = await Notification.find({
      recipient: req.user.id,
      organization: req.user.organizationId
    })
      .populate("ticket", "title status")
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(notifications);
  } catch (error) {
    console.error("Get notifications error:", error);

    res.status(500).json({
      message: "Unable to load notifications."
    });
  }
});

// Get unread count
router.get("/unread-count", auth, async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user.id,
      organization: req.user.organizationId,
      isRead: false
    });

    res.json({ count });
  } catch (error) {
    console.error("Unread count error:", error);

    res.status(500).json({
      message: "Unable to get unread count."
    });
  }
});

// Mark notification as read
router.put("/:id/read", auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        recipient: req.user.id,
        organization: req.user.organizationId
      },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found."
      });
    }

    res.json(notification);
  } catch (error) {
    console.error("Mark notification read error:", error);

    res.status(500).json({
      message: "Unable to update notification."
    });
  }
});

// Delete one notification
router.delete("/:id", auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user.id,
      organization: req.user.organizationId
    });

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found."
      });
    }

    res.json({
      success: true,
      message: "Notification deleted successfully."
    });
  } catch (error) {
    console.error("Delete notification error:", error);

    res.status(500).json({
      message: "Unable to delete notification."
    });
  }
});

// Clear all notifications of logged-in user
router.delete("/", auth, async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user.id,
      organization: req.user.organizationId
    });

    res.json({
      success: true,
      message: "All notifications cleared successfully.",
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error("Clear all notifications error:", error);

    res.status(500).json({
      message: "Unable to clear notifications."
    });
  }
});

module.exports = router;