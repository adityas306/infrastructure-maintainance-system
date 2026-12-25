const nodemailer = require("nodemailer");

let transporter = null;

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[char];
  });
}

// Validate email
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Create SMTP transporter
function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);

  if (!host || !process.env.SMTP_EMAIL ||
      !process.env.SMTP_PASSWORD) {
    return null;
  }

  if (![465, 587].includes(port)) {
    throw new Error("Invalid SMTP port.");
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,

    auth: {
      user: process.env.SMTP_EMAIL,
      pass: process.env.SMTP_PASSWORD
    },

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });

  return transporter;
}

// Professional email template
function createEmailTemplate({ title, message, ticket }) {
  return `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif">

    <div style="max-width:600px;margin:30px auto;background:white;
    border-radius:12px;overflow:hidden">

      <div style="background:#2563eb;padding:25px;text-align:center">
        <h1 style="color:white;margin:0">InfraCare</h1>
        <p style="color:#dbeafe;margin:8px 0 0">
          Infrastructure Maintenance System
        </p>
      </div>

      <div style="padding:30px">

        <h2 style="color:#1e293b">
          ${escapeHTML(title)}
        </h2>

        <p style="color:#475569;line-height:1.7">
          ${escapeHTML(message)}
        </p>

        ${
          ticket
            ? `
            <div style="background:#f8fafc;padding:18px;
            border-radius:8px;margin-top:20px">

              <p><b>Ticket:</b>
              ${escapeHTML(ticket.title)}</p>

              <p><b>Ticket ID:</b>
              ${escapeHTML(ticket._id)}</p>

              <p><b>Priority:</b>
              ${escapeHTML(ticket.priority || "N/A")}</p>

            </div>
            `
            : ""
        }

        <p style="color:#64748b;margin-top:25px">
          Please login to InfraCare to view further details.
        </p>

      </div>

      <div style="background:#f8fafc;padding:18px;text-align:center">
        <p style="color:#94a3b8;font-size:12px">
          © ${new Date().getFullYear()} InfraCare. All rights reserved.
        </p>
      </div>

    </div>

  </body>
  </html>
  `;
}

// Send email
async function sendEmail({ to, subject, html, title, message, ticket }) {
  try {
    if (!to || !isValidEmail(to)) {
      console.warn("Invalid recipient email.");
      return false;
    }

    const mailer = getTransporter();

    if (!mailer) {
      console.warn("SMTP configuration missing. Email skipped.");
      return false;
    }

    const emailHTML = html || createEmailTemplate({
      title: title || subject,
      message: message || "",
      ticket
    });

    await mailer.sendMail({
      from: `"InfraCare" <${process.env.SMTP_FROM || process.env.SMTP_EMAIL}>`,
      to,
      subject: escapeHTML(subject || "InfraCare Notification"),
      html: emailHTML
    });

    console.log("InfraCare email sent successfully.");
    return true;

  } catch (error) {
    console.error("Email sending failed:", error.message);
    return false;
  }
}

module.exports = {
  sendEmail,
  createEmailTemplate
};