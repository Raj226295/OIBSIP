import nodemailer from 'nodemailer'

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])

function mailer() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_PORT } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) throw new Error('Email delivery is not configured.')
  return nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT || 587) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } })
}

export async function sendAccountEmail({ to, subject, heading, message, actionLabel, actionUrl, expiry }) {
  const configuredSender = String(process.env.SMTP_FROM || '').trim()
  const sender = configuredSender && !/example\.com/i.test(configuredSender) ? configuredSender : process.env.SMTP_USER
  const safeUrl = actionUrl.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  const safeHeading = escapeHtml(heading)
  const safeMessage = escapeHtml(message)
  const safeAction = escapeHtml(actionLabel)
  const safeExpiry = escapeHtml(expiry)
  await mailer().sendMail({
    from: sender, to, subject,
    text: `${heading}\n\n${message}\n\n${actionLabel}: ${actionUrl}\n\n${expiry}`,
    html: `<div style="margin:0;background:#fffaf5;padding:36px 16px;font-family:Arial,sans-serif;color:#202633"><div style="max-width:520px;margin:auto;padding:34px;border:1px solid #f1e5dc;border-radius:20px;background:#fff"><div style="color:#f05a14;font-size:13px;font-weight:700;letter-spacing:1.2px">TASTY BITES PIZZA</div><h1 style="margin:22px 0 10px;font-size:26px">${safeHeading}</h1><p style="font-size:15px;line-height:1.6;color:#606978">${safeMessage}</p><a href="${safeUrl}" style="display:inline-block;margin:14px 0;padding:14px 24px;border-radius:10px;background:#ff6500;color:#fff;text-decoration:none;font-weight:700">${safeAction}</a><p style="font-size:13px;color:#717987">${safeExpiry}</p><p style="margin-top:28px;font-size:12px;color:#9299a3">If you did not request this, you can ignore this email.</p></div></div>`,
  })
}
