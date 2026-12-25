const express = require("express");

const Ticket = require("../models/Ticket");
const Asset = require("../models/Asset");
const Maintenance = require("../models/Maintenance");
const OrganizationMember = require("../models/OrganizationMember");

const { auth, allowRoles } = require("../middleware/auth");
const upload = require("../middleware/upload");

const {
  notifyAdmins,
  notifyUser
} = require("../services/notificationService");

const router = express.Router();


/* =========================================================
   HELPER FUNCTIONS
   ========================================================= */

async function populateTicket(ticket) {
  return ticket.populate([
    { path: "asset" },
    { path: "reportedBy", select: "name email" },
    { path: "technician", select: "name email" },
    { path: "assignedBy", select: "name email" }
  ]);
}

function isValidObjectId(value) {
  return /^[a-f\d]{24}$/i.test(String(value || ""));
}

function logNotificationErrors(results, label) {
  results.forEach(result => {
    if (result.status === "rejected") {
      console.error(
        `${label}:`,
        result.reason
      );
    }
  });
}


/* =========================================================
   GET ALL TICKETS
   ========================================================= */

router.get("/", auth, async (req, res) => {
  try {
    if (!req.user.organizationId) {
      return res.json([]);
    }

    const filter = {
      organization: req.user.organizationId
    };

    if (req.user.role === "technician") {
      filter.technician = req.user.id;
    } else if (req.user.role === "user") {
      filter.reportedBy = req.user.id;
    }

    const tickets = await Ticket.find(filter)
      .populate("asset")
      .populate("reportedBy", "name email")
      .populate("technician", "name email")
      .populate("assignedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(tickets);

  } catch (e) {
    console.error("Get tickets error:", e);

    res.status(500).json({
      message: "Unable to load tickets."
    });
  }
});


/* =========================================================
   CREATE TICKET / REPORT FAULT
   ========================================================= */

router.post(
  "/",
  auth,
  allowRoles("user", "admin"),
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Select an organisation first."
        });
      }

      const {
        assetId,
        title,
        description,
        priority
      } = req.body;

      if (!isValidObjectId(assetId)) {
        return res.status(400).json({
          message: "Invalid asset ID."
        });
      }

      if (!title?.trim()) {
        return res.status(400).json({
          message: "Ticket title is required."
        });
      }

      if (!description?.trim()) {
        return res.status(400).json({
          message: "Ticket description is required."
        });
      }

      if (
        !["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(priority)
      ) {
        return res.status(400).json({
          message: "Invalid ticket priority."
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Fault image is required."
        });
      }

      const asset = await Asset.findOne({
        _id: assetId,
        organization: req.user.organizationId
      });

      if (!asset) {
        return res.status(404).json({
          message: "Asset not found in your organisation."
        });
      }

      const hours =
        priority === "CRITICAL"
          ? 2
          : priority === "HIGH"
          ? 4
          : priority === "MEDIUM"
          ? 8
          : 24;

      const deadline = new Date(
        Date.now() + hours * 60 * 60 * 1000
      );

      const ticket = await Ticket.create({
        organization: req.user.organizationId,
        asset: assetId,
        reportedBy: req.user.id,

        title: title.trim(),
        description: description.trim(),
        priority,

        proofImage: req.file.path,
        beforeRepairImage: req.file.path,

        slaHours: hours,
        slaDeadline: deadline
      });

      asset.status = "FAULT";
      await asset.save();

      // Notify all organisation admins about new ticket
      const notificationResults = await Promise.allSettled([
        notifyAdmins({
          organizationId: req.user.organizationId,
          ticket,
          type: "NEW_TICKET",
          title: "New Fault Reported",
          message: `A new fault has been reported: ${ticket.title}`
        })
      ]);

      logNotificationErrors(
        notificationResults,
        "New ticket notification error"
      );

      res.status(201).json(
        await populateTicket(ticket)
      );

    } catch (e) {
      console.error("Create ticket error:", e);

      res.status(500).json({
        message: "Internal server error."
      });
    }
  }
);


/* =========================================================
   ASSIGN TECHNICIAN
   ADMIN -> TECHNICIAN NOTIFICATION
   ========================================================= */

router.put(
  "/:id/assign",
  auth,
  allowRoles("admin"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid ticket ID."
        });
      }

      const { technicianId } = req.body;

      if (!isValidObjectId(technicianId)) {
        return res.status(400).json({
          message: "Invalid technician ID."
        });
      }

      const member = await OrganizationMember.findOne({
        organization: req.user.organizationId,
        user: technicianId,
        role: "technician",
        status: "ACTIVE"
      });

      if (!member) {
        return res.status(404).json({
          message:
            "Technician is not an active member of this organisation."
        });
      }

      const ticket = await Ticket.findOne({
        _id: req.params.id,
        organization: req.user.organizationId
      });

      if (!ticket) {
        return res.status(404).json({
          message: "Ticket not found."
        });
      }

      if (
        ticket.status === "RESOLVED" ||
        ticket.status === "CLOSED"
      ) {
        return res.status(400).json({
          message: "This ticket cannot be reassigned."
        });
      }

      ticket.technician = technicianId;

      // Store the admin who performed this assignment
      ticket.assignedBy = req.user.id;

      ticket.assignmentStatus =
        ticket.assignmentStatus === "REFUSED"
          ? "REASSIGNED"
          : "PENDING";

      ticket.refusalReason = "";
      ticket.status = "ASSIGNED";

      await ticket.save();

      // Notify assigned technician
      const notificationResults = await Promise.allSettled([
        notifyUser({
          userId: technicianId,
          organizationId: req.user.organizationId,
          ticket,
          type: "TICKET_ASSIGNED",
          title: "New Ticket Assigned",
          message: `A new maintenance ticket has been assigned to you: ${ticket.title}`
        })
      ]);

      logNotificationErrors(
        notificationResults,
        "Technician assignment notification error"
      );

      res.json(
        await populateTicket(ticket)
      );

    } catch (e) {
      console.error("Assign technician error:", e);

      res.status(500).json({
        message: "Unable to assign technician."
      });
    }
  }
);


/* =========================================================
   TECHNICIAN ACCEPT / REFUSE
   REFUSE -> SAME ASSIGNING ADMIN NOTIFICATION
   ========================================================= */

router.put(
  "/:id/assignment-response",
  auth,
  allowRoles("technician"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid ticket ID."
        });
      }

      const { action, reason } = req.body;

      const ticket = await Ticket.findOne({
        _id: req.params.id,
        organization: req.user.organizationId,
        technician: req.user.id
      });

      if (!ticket) {
        return res.status(404).json({
          message: "Assignment not found."
        });
      }

      if (ticket.status !== "ASSIGNED") {
        return res.status(400).json({
          message: "This assignment is no longer pending."
        });
      }

      // Remember the admin before changing ticket fields
      const assigningAdminId = ticket.assignedBy;

      if (action === "ACCEPT") {
        ticket.assignmentStatus = "ACCEPTED";
        ticket.status = "IN_PROGRESS";
        ticket.refusalReason = "";
      }

      else if (action === "REFUSE") {
        if (!reason?.trim()) {
          return res.status(400).json({
            message:
              "Please provide a reason for refusing the assignment."
          });
        }

        if (reason.trim().length > 1000) {
          return res.status(400).json({
            message: "Refusal reason is too long."
          });
        }

        ticket.assignmentStatus = "REFUSED";
        ticket.status = "OPEN";
        ticket.refusalReason = reason.trim();

        // Remove technician, but preserve assignedBy
        ticket.technician = null;
      }

      else {
        return res.status(400).json({
          message: "Action must be ACCEPT or REFUSE."
        });
      }

      await ticket.save();

      // Notify only the admin who assigned this ticket
      if (
        action === "REFUSE" &&
        assigningAdminId
      ) {
        const notificationResults = await Promise.allSettled([
          notifyUser({
            userId: assigningAdminId,
            organizationId: req.user.organizationId,
            ticket,
            type: "ASSIGNMENT_REFUSED",
            title: "Ticket Assignment Refused",
            message:
              `Technician refused ticket "${ticket.title}". Reason: ${ticket.refusalReason}`
          })
        ]);

        logNotificationErrors(
          notificationResults,
          "Assignment refusal notification error"
        );
      }

      res.json(
        await populateTicket(ticket)
      );

    } catch (e) {
      console.error("Assignment response error:", e);

      res.status(500).json({
        message: "Unable to process assignment response."
      });
    }
  }
);


/* =========================================================
   UPDATE STATUS
   ========================================================= */

router.put(
  "/:id/status",
  auth,
  allowRoles("admin", "technician"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid ticket ID."
        });
      }

      const { status } = req.body;

      if (!["IN_PROGRESS", "CLOSED"].includes(status)) {
        return res.status(400).json({
          message:
            "Invalid status. Use the repair option to resolve a ticket."
        });
      }

      const ticket = await Ticket.findOne({
        _id: req.params.id,
        organization: req.user.organizationId
      });

      if (!ticket) {
        return res.status(404).json({
          message: "Ticket not found."
        });
      }

      // Technician can only update assigned tickets
      if (
        req.user.role === "technician" &&
        String(ticket.technician) !== String(req.user.id)
      ) {
        return res.status(403).json({
          message: "This ticket is not assigned to you."
        });
      }

      // Technician must accept assignment first
      if (
        req.user.role === "technician" &&
        status === "IN_PROGRESS" &&
        ticket.assignmentStatus !== "ACCEPTED"
      ) {
        return res.status(403).json({
          message: "Accept the assignment first."
        });
      }

      if (ticket.status === "RESOLVED") {
        return res.status(400).json({
          message: "Resolved tickets cannot be updated."
        });
      }

      ticket.status = status;

      await ticket.save();

      res.json(
        await populateTicket(ticket)
      );

    } catch (e) {
      console.error("Update status error:", e);

      res.status(500).json({
        message: "Unable to update ticket status."
      });
    }
  }
);


/* =========================================================
   COMPLETE REPAIR
   TECHNICIAN -> ASSIGNING ADMIN + REPORTING USER
   ========================================================= */

router.put(
  "/:id/repair",
  auth,
  allowRoles("technician"),
  upload.single("afterRepairImage"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid ticket ID."
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "After-repair image is required."
        });
      }

      const {
        repairDate,
        repairNote
      } = req.body;

      if (
        repairNote &&
        typeof repairNote !== "string"
      ) {
        return res.status(400).json({
          message: "Invalid repair note."
        });
      }

      if (repairNote && repairNote.length > 1000) {
        return res.status(400).json({
          message: "Repair note cannot exceed 1000 characters."
        });
      }

      if (
        repairDate &&
        Number.isNaN(new Date(repairDate).getTime())
      ) {
        return res.status(400).json({
          message: "Invalid repair date."
        });
      }

      const ticket = await Ticket.findOne({
        _id: req.params.id,
        organization: req.user.organizationId,
        technician: req.user.id
      }).populate("asset");

      if (!ticket) {
        return res.status(404).json({
          message:
            "Ticket not found or this ticket is not assigned to you."
        });
      }

      if (!ticket.asset) {
        return res.status(404).json({
          message: "Associated asset not found."
        });
      }

      if (ticket.assignmentStatus !== "ACCEPTED") {
        return res.status(400).json({
          message:
            "You must accept the assignment before repairing this ticket."
        });
      }

      if (ticket.status !== "IN_PROGRESS") {
        return res.status(400).json({
          message:
            "Only an in-progress ticket can be repaired."
        });
      }

      // Preserve original fault image
      ticket.beforeRepairImage = ticket.proofImage;

      // Save after-repair image
      ticket.afterRepairImage = req.file.path;

      ticket.repairDate = repairDate
        ? new Date(repairDate)
        : new Date();

      ticket.repairNote = repairNote?.trim() || "";

      ticket.resolutionNote =
        ticket.repairNote ||
        "Repair completed successfully.";

      ticket.resolvedAt = new Date();
      ticket.status = "RESOLVED";

      // Update asset status
      ticket.asset.status = "WORKING";
      await ticket.asset.save();

      // Create maintenance history
      await Maintenance.create({
        organization: req.user.organizationId,
        asset: ticket.asset._id,
        ticket: ticket._id,
        technician: req.user.id,
        action: "REPAIR",
        note: ticket.repairNote || "Repair completed"
      });

      await ticket.save();

      // Notify only the admin who assigned this ticket
      const notificationPromises = [];

      if (ticket.assignedBy) {
        notificationPromises.push(
          notifyUser({
            userId: ticket.assignedBy,
            organizationId: req.user.organizationId,
            ticket,
            type: "TICKET_COMPLETED",
            title: "Maintenance Work Completed",
            message:
              `Technician has successfully completed the maintenance work for ticket: ${ticket.title}`
          })
        );
      }

      // Notify original fault reporter for rating
      notificationPromises.push(
        notifyUser({
          userId: ticket.reportedBy,
          organizationId: req.user.organizationId,
          ticket,
          type: "RATING_REQUEST",
          title: "Rate Your Maintenance Service",
          message:
            `Your reported fault "${ticket.title}" has been resolved. Please share your feedback.`
        })
      );

      const notificationResults = await Promise.allSettled(
        notificationPromises
      );

      logNotificationErrors(
        notificationResults,
        "Repair notification error"
      );

      res.json(
        await populateTicket(ticket)
      );

    } catch (e) {
      console.error("Complete repair error:", e);

      res.status(500).json({
        message: "Unable to complete repair."
      });
    }
  }
);


/* =========================================================
   SUBMIT TICKET RATING
   ORIGINAL REPORTER ONLY
   ONE RATING PER TICKET
   ACTUAL TECHNICIAN ATTRIBUTION
   ========================================================= */

router.post(
  "/:id/rating",
  auth,
  allowRoles("user"),
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid ticket ID."
        });
      }

      const { stars, feedback } = req.body;

      // -----------------------------------------
      // VALIDATE STARS
      // -----------------------------------------

      if (
        !Number.isInteger(stars) ||
        stars < 1 ||
        stars > 5
      ) {
        return res.status(400).json({
          message: "Rating must be between 1 and 5."
        });
      }

      // -----------------------------------------
      // VALIDATE FEEDBACK
      // -----------------------------------------

      if (
        feedback !== undefined &&
        typeof feedback !== "string"
      ) {
        return res.status(400).json({
          message: "Invalid feedback."
        });
      }

      const cleanFeedback = (feedback || "").trim();

      if (cleanFeedback.length > 1000) {
        return res.status(400).json({
          message: "Feedback cannot exceed 1000 characters."
        });
      }

      // -----------------------------------------
      // FIND ORIGINAL REPORTER'S TICKET
      // -----------------------------------------

      const ticket = await Ticket.findOne({
        _id: req.params.id,
        organization: req.user.organizationId,
        reportedBy: req.user.id
      });

      if (!ticket) {
        return res.status(404).json({
          message: "Ticket not found."
        });
      }

      // -----------------------------------------
      // ONLY RESOLVED TICKETS CAN BE RATED
      // -----------------------------------------

      if (ticket.status !== "RESOLVED") {
        return res.status(400).json({
          message: "Only resolved tickets can be rated."
        });
      }

      // -----------------------------------------
      // VERIFY ACTUAL TECHNICIAN
      // -----------------------------------------

      if (!ticket.technician) {
        return res.status(400).json({
          message:
            "Technician information is unavailable for this ticket."
        });
      }

      // -----------------------------------------
      // ATOMIC RATING SUBMISSION
      // Prevents duplicate ratings even when
      // multiple requests arrive simultaneously.
      // -----------------------------------------

      const updatedTicket = await Ticket.findOneAndUpdate(
        {
          _id: req.params.id,
          organization: req.user.organizationId,
          reportedBy: req.user.id,
          status: "RESOLVED",

          $or: [
            {
              "rating.stars": {
                $exists: false
              }
            },
            {
              "rating.stars": null
            }
          ]
        },

        {
          $set: {
            "rating.stars": stars,
            "rating.feedback": cleanFeedback,

            // Actual technician who completed repair
            "rating.technician": ticket.technician,

            "rating.ratedAt": new Date()
          }
        },

        {
          new: true,
          runValidators: true
        }
      );

      // -----------------------------------------
      // HANDLE DUPLICATE OR CONCURRENT REQUEST
      // -----------------------------------------

      if (!updatedTicket) {
        return res.status(409).json({
          message:
            "You have already rated this ticket or it is no longer eligible for rating."
        });
      }

      // -----------------------------------------
      // SUCCESS RESPONSE
      // -----------------------------------------

      return res.status(200).json({
        message: "Thank you for your feedback!",

        rating: updatedTicket.rating
      });

    } catch (error) {
      console.error(
        "Rating submission error:",
        error
      );

      return res.status(500).json({
        message: "Unable to submit rating."
      });
    }
  }
);

/* =========================================================
   MAINTENANCE HISTORY
   ========================================================= */

router.get(
  "/maintenance/:assetId",
  auth,
  async (req, res) => {
    try {
      if (!req.user.organizationId) {
        return res.status(400).json({
          message: "Organisation not found."
        });
      }

      if (!isValidObjectId(req.params.assetId)) {
        return res.status(400).json({
          message: "Invalid asset ID."
        });
      }

      const asset = await Asset.findOne({
        _id: req.params.assetId,
        organization: req.user.organizationId
      });

      if (!asset) {
        return res.status(404).json({
          message: "Asset not found."
        });
      }

      const records = await Maintenance.find({
        organization: req.user.organizationId,
        asset: req.params.assetId
      })
        .populate("technician", "name email")
        .sort({ createdAt: -1 });

      res.json(records);

    } catch (e) {
      console.error("Maintenance history error:", e);

      res.status(500).json({
        message: "Unable to load maintenance history."
      });
    }
  }
);


module.exports = router;