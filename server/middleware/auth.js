const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const OrganizationMember = require("../models/OrganizationMember");

const ALLOWED_ROLES = [
  "admin",
  "user",
  "technician"
];

/* =========================================================
   AUTHENTICATION MIDDLEWARE
   ========================================================= */

async function auth(req, res, next) {
  try {
    // Check JWT secret configuration
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing.");

      return res.status(500).json({
        message: "Authentication service configuration error."
      });
    }

    // Get authorization header
    const header = req.headers.authorization;

    if (
      typeof header !== "string" ||
      !header.startsWith("Bearer ")
    ) {
      return res.status(401).json({
        message: "Authentication required."
      });
    }

    const token = header.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        message: "Authentication token is missing."
      });
    }

    // Verify JWT
    let decoded;

    try {
      decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        {
          algorithms: ["HS256"]
        }
      );
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(401).json({
          message: "Session expired. Please login again."
        });
      }

      return res.status(401).json({
        message: "Invalid authentication token."
      });
    }

    // Validate token payload
    if (
      !decoded ||
      typeof decoded !== "object" ||
      !decoded.id ||
      !ALLOWED_ROLES.includes(decoded.role)
    ) {
      return res.status(401).json({
        message: "Invalid authentication token payload."
      });
    }

    // Validate MongoDB user ID
    if (!mongoose.isValidObjectId(decoded.id)) {
      return res.status(401).json({
        message: "Invalid user identity."
      });
    }

    // Attach authenticated user
    req.user = {
      id: decoded.id,
      name: decoded.name,
      role: decoded.role,
      organizationId: decoded.organizationId || null
    };

    // Organization membership verification
    if (req.user.organizationId) {

      if (
        !mongoose.isValidObjectId(req.user.organizationId)
      ) {
        return res.status(403).json({
          message: "Invalid organisation."
        });
      }

      const membership = await OrganizationMember.findOne({
        user: req.user.id,
        organization: req.user.organizationId,
        role: req.user.role,
        status: "ACTIVE"
      });

      if (!membership) {
        return res.status(403).json({
          message: "Your organisation access is inactive."
        });
      }

      req.membership = membership;
    }

    next();

  } catch (error) {
    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      message: "Authentication service unavailable."
    });
  }
}


/* =========================================================
   ROLE AUTHORIZATION MIDDLEWARE
   ========================================================= */

function allowRoles(...roles) {

  return (req, res, next) => {

    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required."
      });
    }

    if (!roles.length || !roles.every(role =>
      ALLOWED_ROLES.includes(role)
    )) {
      return res.status(500).json({
        message: "Invalid authorization configuration."
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You are not authorized to perform this action."
      });
    }

    next();
  };
}


module.exports = {
  auth,
  allowRoles
};