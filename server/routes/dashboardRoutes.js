const express = require("express");
const Asset = require("../models/Asset");
const Ticket = require("../models/Ticket");
const OrganizationMember = require("../models/OrganizationMember");
const User = require("../models/User");
const { auth } = require("../middleware/auth");

const router = express.Router();

// =====================================================
// DASHBOARD STATS
// =====================================================

router.get("/stats", auth, async (req, res) => {
  try {
    if (!req.user.organizationId) {
      return res.json({
        role: req.user.role,
        organizationRequired: true
      });
    }

    const org = req.user.organizationId;
    const now = new Date();

    // =====================================================
    // ADMIN DASHBOARD
    // =====================================================

    if (req.user.role === "admin") {

      const [
        assets,
        workingAssets,
        faultyAssets,
        maintenanceAssets,

        open,
        assigned,
        inProgress,
        resolved,
        closed,

        technicians,
        admins,
        users,

        priorityIssues,
        recentTickets,
        recentAssets,

        totalRatings,
        ratingStats
      ] = await Promise.all([

        // ASSETS

        Asset.countDocuments({ organization: org }),

        Asset.countDocuments({
          organization: org,
          status: "WORKING"
        }),

        Asset.countDocuments({
          organization: org,
          status: "FAULT"
        }),

        Asset.countDocuments({
          organization: org,
          status: "MAINTENANCE"
        }),

        // TICKETS

        Ticket.countDocuments({
          organization: org,
          status: "OPEN"
        }),

        Ticket.countDocuments({
          organization: org,
          status: "ASSIGNED"
        }),

        Ticket.countDocuments({
          organization: org,
          status: "IN_PROGRESS"
        }),

        Ticket.countDocuments({
          organization: org,
          status: "RESOLVED"
        }),

        Ticket.countDocuments({
          organization: org,
          status: "CLOSED"
        }),

        // MEMBERS

        OrganizationMember.countDocuments({
          organization: org,
          role: "technician",
          status: "ACTIVE"
        }),

        OrganizationMember.countDocuments({
          organization: org,
          role: "admin",
          status: "ACTIVE"
        }),

        OrganizationMember.countDocuments({
          organization: org,
          role: "user",
          status: "ACTIVE"
        }),

        // PRIORITY ISSUES

        Ticket.find({
          organization: org,
          status: {
            $in: ["OPEN", "ASSIGNED", "IN_PROGRESS"]
          },
          priority: {
            $in: ["CRITICAL", "HIGH"]
          }
        })
          .sort({ priority: 1, createdAt: -1 })
          .limit(5)
          .populate("asset", "name assetCode locationName")
          .populate("technician", "name email"),

        // RECENT TICKETS

        Ticket.find({
          organization: org
        })
          .sort({ createdAt: -1 })
          .limit(6)
          .populate("asset", "name assetCode locationName")
          .populate("technician", "name email"),

        // RECENT ASSETS

        Asset.find({
          organization: org
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .select(
            "name assetCode category locationName status createdAt"
          ),

        // TOTAL RATINGS

        Ticket.countDocuments({
          organization: org,
          "rating.stars": { $gte: 1 }
        }),

        // OVERALL RATING

        Ticket.aggregate([
          {
            $match: {
              organization: org,
              "rating.stars": { $gte: 1 }
            }
          },
          {
            $group: {
              _id: null,
              averageRating: {
                $avg: "$rating.stars"
              }
            }
          }
        ])
      ]);

      // =====================================================
      // SLA INFORMATION
      // =====================================================

      const activeStatuses = [
        "OPEN",
        "ASSIGNED",
        "IN_PROGRESS"
      ];

      const overdue = await Ticket.countDocuments({
        organization: org,
        status: { $in: activeStatuses },
        slaDeadline: { $lt: now }
      });

      const oneHourFromNow = new Date(
        now.getTime() + 60 * 60 * 1000
      );

      const dueSoon = await Ticket.countDocuments({
        organization: org,
        status: { $in: activeStatuses },
        slaDeadline: {
          $gte: now,
          $lte: oneHourFromNow
        }
      });

      const activeTickets = open + assigned + inProgress;

      const onTrack = Math.max(
        0,
        activeTickets - overdue - dueSoon
      );

      // =====================================================
      // TECHNICIAN WORKLOAD
      // =====================================================

      const technicianWorkload = await Ticket.aggregate([
        {
          $match: {
            organization: org,
            technician: { $ne: null },
            status: {
              $in: ["ASSIGNED", "IN_PROGRESS"]
            }
          }
        },
        {
          $group: {
            _id: "$technician",
            activeTickets: { $sum: 1 }
          }
        },
        {
          $sort: { activeTickets: -1 }
        },
        {
          $limit: 10
        }
      ]);

      // =====================================================
      // TECHNICIAN RATING PERFORMANCE
      // =====================================================

      const technicianRatings = await Ticket.aggregate([
        {
          $match: {
            organization: org,
            "rating.stars": { $gte: 1 }
          }
        },
        {
          $addFields: {
            ratingTechnician: {
              $ifNull: [
                "$rating.technician",
                "$technician"
              ]
            }
          }
        },
        {
          $match: {
            ratingTechnician: { $ne: null }
          }
        },
        {
          $group: {
            _id: "$ratingTechnician",

            averageRating: {
              $avg: "$rating.stars"
            },

            totalRatings: {
              $sum: 1
            },

            totalFeedback: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$rating.feedback", null] },
                      { $ne: ["$rating.feedback", ""] }
                    ]
                  },
                  1,
                  0
                ]
              }
            }
          }
        },
        {
          $sort: {
            averageRating: -1
          }
        }
      ]);

      // Technician names

      const technicianIds = [
        ...new Set([
          ...technicianWorkload.map(item =>
            item._id.toString()
          ),
          ...technicianRatings.map(item =>
            item._id.toString()
          )
        ])
      ];

      const technicianUsers = technicianIds.length
        ? await User.find({
            _id: { $in: technicianIds }
          }).select("name email")
        : [];

      const technicianMap = new Map(
        technicianUsers.map(tech => [
          tech._id.toString(),
          tech
        ])
      );

      const formattedTechnicianWorkload =
        technicianWorkload.map(item => {
          const technician = technicianMap.get(
            item._id.toString()
          );

          return {
            technicianId: item._id,
            name: technician?.name || "Unknown Technician",
            email: technician?.email || "",
            activeTickets: item.activeTickets
          };
        });

      const formattedTechnicianRatings =
        technicianRatings.map(item => {
          const technician = technicianMap.get(
            item._id.toString()
          );

          return {
            technicianId: item._id,
            name: technician?.name || "Unknown Technician",
            email: technician?.email || "",

            averageRating: Number(
              item.averageRating.toFixed(2)
            ),

            totalRatings: item.totalRatings,
            totalFeedback: item.totalFeedback
          };
        });

      // =====================================================
      // ADMIN RESPONSE
      // =====================================================

      return res.json({
        role: "admin",

        // ASSETS

        assets,
        workingAssets,
        faultyAssets,
        maintenanceAssets,

        // TICKETS

        open,
        assigned,
        inProgress,
        resolved,
        closed,

        // MEMBERS

        technicians,
        admins,
        users,

        // PRIORITY

        priorityIssues,

        // RECENT DATA

        recentTickets,
        recentAssets,

        // SLA

        sla: {
          overdue,
          dueSoon,
          onTrack
        },

        // WORKLOAD

        technicianWorkload: formattedTechnicianWorkload,

        // RATING ANALYTICS

        ratingAnalytics: {
          totalRatings,

          averageRating: Number(
            (ratingStats[0]?.averageRating || 0).toFixed(2)
          ),

          technicianPerformance:
            formattedTechnicianRatings
        }
      });
    }

    // =====================================================
    // USER DASHBOARD
    // =====================================================

    if (req.user.role === "user") {

      const [
        contributions,
        openReports,
        resolvedReports,
        pendingRatings,
        submittedRatings
      ] = await Promise.all([

        Ticket.countDocuments({
          organization: org,
          reportedBy: req.user.id
        }),

        Ticket.countDocuments({
          organization: org,
          reportedBy: req.user.id,
          status: {
            $in: ["OPEN", "ASSIGNED", "IN_PROGRESS"]
          }
        }),

        Ticket.countDocuments({
          organization: org,
          reportedBy: req.user.id,
          status: {
            $in: ["RESOLVED", "CLOSED"]
          }
        }),

        // PENDING RATINGS

        Ticket.countDocuments({
          organization: org,
          reportedBy: req.user.id,
          status: "RESOLVED",
          "rating.stars": { $exists: false }
        }),

        // SUBMITTED RATINGS

        Ticket.countDocuments({
          organization: org,
          reportedBy: req.user.id,
          "rating.stars": { $gte: 1 }
        })
      ]);

      const userRating = await Ticket.aggregate([
        {
          $match: {
            organization: org,
            reportedBy: req.user._id || req.user.id,
            "rating.stars": { $gte: 1 }
          }
        },
        {
          $group: {
            _id: null,
            averageRating: {
              $avg: "$rating.stars"
            }
          }
        }
      ]);

      return res.json({
        role: "user",

        contributions,
        openReports,
        resolvedReports,

        pendingRatings,
        submittedRatings,

        averageSubmittedRating: Number(
          (userRating[0]?.averageRating || 0).toFixed(2)
        )
      });
    }

    // =====================================================
    // TECHNICIAN DASHBOARD
    // =====================================================

    if (req.user.role === "technician") {

      const [
        assignedProblems,
        pendingProblems,
        inProgress,
        resolvedProblems
      ] = await Promise.all([

        Ticket.countDocuments({
          organization: org,
          technician: req.user.id
        }),

        Ticket.countDocuments({
          organization: org,
          technician: req.user.id,
          status: "ASSIGNED"
        }),

        Ticket.countDocuments({
          organization: org,
          technician: req.user.id,
          status: "IN_PROGRESS"
        }),

        Ticket.countDocuments({
          organization: org,
          technician: req.user.id,
          status: {
            $in: ["RESOLVED", "CLOSED"]
          }
        })
      ]);

      // TECHNICIAN RATING

      const technicianRating = await Ticket.aggregate([
        {
          $match: {
            organization: org,
            "rating.stars": { $gte: 1 }
          }
        },
        {
          $addFields: {
            ratingTechnician: {
              $ifNull: [
                "$rating.technician",
                "$technician"
              ]
            }
          }
        },
        {
          $match: {
            ratingTechnician: req.user._id
              ? req.user._id
              : require("mongoose").Types.ObjectId.createFromHexString(
                  req.user.id
                )
          }
        },
        {
          $group: {
            _id: null,

            averageRating: {
              $avg: "$rating.stars"
            },

            totalRatings: {
              $sum: 1
            }
          }
        }
      ]);

      const rating = technicianRating[0] || {
        averageRating: 0,
        totalRatings: 0
      };

      // RECENT FEEDBACK

      const recentFeedback = await Ticket.find({
        organization: org,
        "rating.stars": { $gte: 1 },
        $or: [
          { "rating.technician": req.user.id },
          {
            "rating.technician": { $exists: false },
            technician: req.user.id
          }
        ],
        "rating.feedback": {
          $nin: [null, ""]
        }
      })
        .sort({ "rating.ratedAt": -1 })
        .limit(5)
        .select(
          "title rating reportedBy"
        )
        .populate("reportedBy", "name");

      return res.json({
        role: "technician",

        assignedProblems,
        pendingProblems,
        inProgress,
        resolvedProblems,

        averageRating: Number(
          rating.averageRating.toFixed(2)
        ),

        totalRatings: rating.totalRatings,

        recentFeedback
      });
    }

    return res.status(403).json({
      message: "Invalid user role"
    });

  } catch (error) {

    console.error(
      "Dashboard stats error:",
      error
    );

    return res.status(500).json({
      message: error.message
    });
  }
});

module.exports = router;