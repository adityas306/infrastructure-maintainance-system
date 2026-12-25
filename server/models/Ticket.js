const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true
    },

    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Asset",
      required: true
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    technician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },

    // Admin who assigned the ticket
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    title: {
      type: String,
      required: true
    },

    description: {
      type: String,
      required: true
    },

    // Original fault image
    proofImage: {
      type: String,
      required: true
    },

    // Image before repair
    beforeRepairImage: {
      type: String
    },

    // Image after repair
    afterRepairImage: {
      type: String
    },

    repairDate: {
      type: Date
    },

    repairNote: {
      type: String
    },

    priority: {
      type: String,
      enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      default: "MEDIUM"
    },

    status: {
      type: String,
      enum: [
        "OPEN",
        "ASSIGNED",
        "IN_PROGRESS",
        "RESOLVED",
        "CLOSED"
      ],
      default: "OPEN"
    },

    assignmentStatus: {
      type: String,
      enum: [
        "PENDING",
        "ACCEPTED",
        "REFUSED",
        "REASSIGNED"
      ],
      default: "PENDING"
    },

    refusalReason: {
      type: String
    },

    slaHours: {
      type: Number,
      default: 4
    },

    slaDeadline: {
      type: Date
    },

    resolvedAt: {
      type: Date
    },

    resolutionNote: {
      type: String
    },

    // =========================================
    // CUSTOMER RATING
    // =========================================

    rating: {
      stars: {
        type: Number,
        min: 1,
        max: 5
      },

      feedback: {
        type: String,
        maxlength: 1000,
        default: ""
      },

      // Actual technician who completed repair
      technician: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
      },

      ratedAt: {
        type: Date
      }
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Ticket", ticketSchema);