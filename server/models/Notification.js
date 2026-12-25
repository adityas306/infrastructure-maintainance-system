const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true
    },

    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket"
    },

    type: {
      type: String,
      enum: [
        "NEW_TICKET",
        "TICKET_ASSIGNED",
        "ASSIGNMENT_REFUSED",
        "TICKET_COMPLETED",
        "TICKET_RESOLVED",
        "RATING_REQUEST"
      ],
      required: true
    },

    title: {
      type: String,
      required: true
    },

    message: {
      type: String,
      required: true
    },

    isRead: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);