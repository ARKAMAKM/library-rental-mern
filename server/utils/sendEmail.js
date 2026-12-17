const nodemailer = require('nodemailer');
const { escapeHtml, formatDate } = require('./helpers');

let transporterPromise = null;

// Uses real SMTP settings from .env when present; otherwise creates a free Ethereal
// test inbox so the email can still be viewed (preview link is printed in the console).
function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = (async () => {
      if (process.env.SMTP_HOST) {
        const port = Number(process.env.SMTP_PORT || 587);
        return nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port,
          secure: port === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
      }
      const testAccount = await nodemailer.createTestAccount();
      console.log('No SMTP_HOST set - using Ethereal test inbox:', testAccount.user);
      return nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        auth: { user: testAccount.user, pass: testAccount.pass },
      });
    })().catch((err) => {
      transporterPromise = null; // allow a retry next time
      throw err;
    });
  }
  return transporterPromise;
}

function buildEmail(order, user) {
  const money = (n) => `${order.currency} ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const orderId = order._id.toString();

  const rows = order.items
    .map(
      (i) => `<tr>
        <td style="padding:8px;border:1px solid #ddd">${escapeHtml(i.title)}<br><small style="color:#666">${escapeHtml(i.author)}</small></td>
        <td style="padding:8px;border:1px solid #ddd">${escapeHtml(i.format)}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:center">${i.quantity}</td>
        <td style="padding:8px;border:1px solid #ddd;text-align:right">${money(i.subtotal)}</td>
      </tr>`
    )
    .join('');

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#222">
    <h2 style="color:#1f4e79">Your rental is confirmed</h2>
    <p>Hi ${escapeHtml(user.name)},</p>
    <p>Thank you for renting with us. Here is your rental summary.</p>
    <table style="margin-bottom:12px">
      <tr><td><strong>Order ID:</strong></td><td>${orderId}</td></tr>
      <tr><td><strong>Rental date:</strong></td><td>${formatDate(order.orderDate)}</td></tr>
      <tr><td><strong>Due date:</strong></td><td>${formatDate(order.dueDate)}</td></tr>
    </table>
    <table style="border-collapse:collapse;width:100%">
      <thead style="background:#f0f4f8">
        <tr>
          <th style="padding:8px;border:1px solid #ddd;text-align:left">Book</th>
          <th style="padding:8px;border:1px solid #ddd;text-align:left">Format</th>
          <th style="padding:8px;border:1px solid #ddd">Qty</th>
          <th style="padding:8px;border:1px solid #ddd;text-align:right">Fee</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="3" style="padding:8px;border:1px solid #ddd;text-align:right"><strong>Total rental fee</strong></td>
          <td style="padding:8px;border:1px solid #ddd;text-align:right"><strong>${money(order.totalFee)}</strong></td>
        </tr>
      </tfoot>
    </table>
    <p>Please return the books on or before <strong>${formatDate(order.dueDate)}</strong>.</p>
    <p style="color:#666;font-size:12px">This is an automated message from the Library Rental System.</p>
  </div>`;

  const text = [
    `Hi ${user.name},`,
    '',
    'Your rental is confirmed.',
    `Order ID: ${orderId}`,
    `Rental date: ${formatDate(order.orderDate)}`,
    `Due date: ${formatDate(order.dueDate)}`,
    '',
    ...order.items.map((i) => `- ${i.title} (${i.format}) x${i.quantity} = ${money(i.subtotal)}`),
    '',
    `Total rental fee: ${money(order.totalFee)}`,
  ].join('\n');

  return { subject: `Rental confirmed - Order #${orderId}`, html, text };
}

async function sendRentalConfirmation(order, user) {
  const transporter = await getTransporter();
  const { subject, html, text } = buildEmail(order, user);

  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM || 'Library Rental <no-reply@library.com>',
    to: user.email,
    subject,
    html,
    text,
  });

  const preview = nodemailer.getTestMessageUrl(info);
  if (preview) console.log(`Rental email preview: ${preview}`);
  else console.log(`Rental email sent to ${user.email} (${info.messageId})`);
  return info;
}

module.exports = { sendRentalConfirmation, buildEmail };
