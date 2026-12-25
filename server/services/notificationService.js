const Notification = require("../models/Notification");
const OrganizationMember = require("../models/OrganizationMember");
const User = require("../models/User");
const { sendEmail } = require("./emailService");

async function safeSendEmail(options) {
  try {
    if (!options.to) return;

    await sendEmail(options);
  } catch (error) {
    console.error("InfraCare Email Error:", error.message);
  }
}

async function notifyAdmins({
  organizationId,
  ticket,
  type,
  title,
  message
}) {
  const admins = await OrganizationMember.find({
    organization: organizationId,
    role: "admin",
    status: "ACTIVE"
  }).select("user");

  const adminIds = admins.map(item => item.user);

  const adminUsers = await User.find({
    _id: { $in: adminIds }
  }).select("name email");

  for (const admin of adminUsers) {
    await Notification.create({
      recipient: admin._id,
      organization: organizationId,
      ticket: ticket._id,
      type,
      title,
      message
    });

    await safeSendEmail({
      to: admin.email,
      subject: `InfraCare: ${title}`,
      html: `
        <div style="font-family:Arial;padding:20px">
          <h2 style="color:#2563eb">InfraCare</h2>
          <h3>${title}</h3>
          <p>Hello ${admin.name || "Admin"},</p>
          <p>${message}</p>
          <p><b>Ticket ID:</b> ${ticket._id}</p>
          <p><b>Ticket:</b> ${ticket.title}</p>
          <br/>
          <p>Regards,<br/>InfraCare Team</p>
        </div>
      `
    });
  }
}

async function notifyUser({
  userId,
  organizationId,
  ticket,
  type,
  title,
  message
}) {
  const user = await User.findById(userId);

  if (!user) return;

  await Notification.create({
    recipient: userId,
    organization: organizationId,
    ticket: ticket._id,
    type,
    title,
    message
  });

  await safeSendEmail({
    to: user.email,
    subject: `InfraCare: ${title}`,
    html: `
      <div style="font-family:Arial;padding:20px">
        <h2 style="color:#2563eb">InfraCare</h2>
        <h3>${title}</h3>
        <p>Hello ${user.name || "User"},</p>
        <p>${message}</p>
        <p><b>Ticket:</b> ${ticket.title}</p>
        <p>Please login to InfraCare to submit your feedback.</p>
        <br/>
        <p>Regards,<br/>InfraCare Team</p>
      </div>
    `
  });
}

module.exports = {
  notifyAdmins,
  notifyUser
};