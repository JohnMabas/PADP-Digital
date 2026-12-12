/**
 * src/modules/notifications/email.templates.ts
 *
 * Professional, reusable email templates for PADP Digital.
 *
 * Rules:
 *  - Every template produces both HTML and plain-text versions.
 *  - No sensitive data (passwords, tokens, session IDs) in template data.
 *  - Tokens appear only as part of a full URL — never in isolation.
 *  - Templates are institutional, professional, and mobile-friendly.
 *  - No farmer personal data beyond name and farmer code in emails.
 */

import { env } from '../../config/env';

// ---------------------------------------------------------------------------
// Shared layout
// ---------------------------------------------------------------------------

const BRAND_COLOR = '#2D6A4F'; // PADP institutional green
const BRAND_LIGHT = '#52B788';
const FOOTER_TEXT = 'PADP Digital — Plateau Agricultural Development Programme, Plateau State, Nigeria';

function htmlLayout(content: string, subject: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(subject)}</title>
<style>
  body { margin:0; padding:0; background:#f5f5f5; font-family:Arial,Helvetica,sans-serif; color:#333; }
  .wrapper { max-width:600px; margin:32px auto; background:#fff; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,.08); }
  .header { background:${BRAND_COLOR}; padding:28px 32px; }
  .header h1 { margin:0; color:#fff; font-size:22px; letter-spacing:.5px; }
  .header p { margin:4px 0 0; color:${BRAND_LIGHT}; font-size:13px; }
  .body { padding:32px; }
  .body p { line-height:1.7; margin:0 0 16px; }
  .body h2 { color:${BRAND_COLOR}; font-size:18px; margin:0 0 16px; }
  .cta { display:inline-block; margin:16px 0; padding:12px 28px; background:${BRAND_COLOR}; color:#fff; text-decoration:none; border-radius:5px; font-size:15px; font-weight:bold; }
  .info-box { background:#f0f7f4; border-left:4px solid ${BRAND_COLOR}; padding:14px 18px; margin:16px 0; border-radius:0 4px 4px 0; }
  .info-box p { margin:0 0 6px; }
  .info-box p:last-child { margin:0; }
  .ref { font-family:monospace; background:#e8f5e9; padding:3px 8px; border-radius:3px; font-size:14px; }
  .footer { background:#f5f5f5; padding:20px 32px; border-top:1px solid #e0e0e0; font-size:12px; color:#888; text-align:center; line-height:1.6; }
  .divider { border:none; border-top:1px solid #e0e0e0; margin:24px 0; }
  .warning { background:#fff8e1; border-left:4px solid #f9a825; padding:12px 16px; margin:16px 0; border-radius:0 4px 4px 0; font-size:14px; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1>PADP Digital</h1>
    <p>Plateau Agricultural Development Programme</p>
  </div>
  <div class="body">
    ${content}
  </div>
  <div class="footer">
    <p>${FOOTER_TEXT}</p>
    <p>This is an automated message. Please do not reply to this email.</p>
    <p>If you need help, contact your PADP extension officer or the PADP helpdesk.</p>
  </div>
</div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function eh(text: string | null | undefined): string {
  return escapeHtml(text ?? '');
}

// ---------------------------------------------------------------------------
// Template output type
// ---------------------------------------------------------------------------

export interface EmailTemplate {
  subject: string;
  htmlBody: string;
  textBody: string;
}

// ---------------------------------------------------------------------------
// 1. Email verification
// ---------------------------------------------------------------------------

export function emailVerificationTemplate(data: {
  fullName: string;
  verificationUrl: string;
}): EmailTemplate {
  const subject = 'Verify your PADP Digital account';
  const htmlBody = htmlLayout(`
    <h2>Verify your email address</h2>
    <p>Hello ${eh(data.fullName)},</p>
    <p>Thank you for registering with PADP Digital. Please verify your email address to activate your account.</p>
    <p><a href="${eh(data.verificationUrl)}" class="cta">Verify my account</a></p>
    <div class="info-box">
      <p>This verification link expires in <strong>24 hours</strong>.</p>
      <p>If the button does not work, copy and paste this link into your browser:</p>
      <p style="word-break:break-all;font-size:13px;">${eh(data.verificationUrl)}</p>
    </div>
    <p>If you did not create this account, you can safely ignore this email.</p>
  `, subject);
  const textBody = [
    `Hello ${data.fullName},`,
    '',
    'Thank you for registering with PADP Digital.',
    'Please verify your email address by visiting the link below:',
    '',
    data.verificationUrl,
    '',
    'This link expires in 24 hours.',
    'If you did not create this account, ignore this email.',
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 2. Password reset
// ---------------------------------------------------------------------------

export function passwordResetTemplate(data: {
  fullName: string;
  resetUrl: string;
}): EmailTemplate {
  const subject = 'Reset your PADP Digital password';
  const htmlBody = htmlLayout(`
    <h2>Password reset request</h2>
    <p>Hello ${eh(data.fullName)},</p>
    <p>We received a request to reset the password for your PADP Digital account. Click the button below to set a new password.</p>
    <p><a href="${eh(data.resetUrl)}" class="cta">Reset my password</a></p>
    <div class="info-box">
      <p>This link expires in <strong>1 hour</strong>.</p>
      <p>If the button does not work, copy this link into your browser:</p>
      <p style="word-break:break-all;font-size:13px;">${eh(data.resetUrl)}</p>
    </div>
    <div class="warning">
      If you did not request a password reset, please ignore this email and your password will remain unchanged. Consider reviewing your account security.
    </div>
  `, subject);
  const textBody = [
    `Hello ${data.fullName},`,
    '',
    'We received a request to reset your PADP Digital account password.',
    'Visit the link below to set a new password:',
    '',
    data.resetUrl,
    '',
    'This link expires in 1 hour.',
    'If you did not request this, ignore this email.',
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 3. Welcome / account registration
// ---------------------------------------------------------------------------

export function welcomeTemplate(data: {
  fullName: string;
  role: string;
}): EmailTemplate {
  const subject = 'Welcome to PADP Digital';
  const htmlBody = htmlLayout(`
    <h2>Welcome to PADP Digital</h2>
    <p>Hello ${eh(data.fullName)},</p>
    <p>Your PADP Digital account has been created successfully. You can now sign in and begin using the platform.</p>
    <div class="info-box">
      <p><strong>Role:</strong> ${eh(data.role)}</p>
      <p><strong>Platform:</strong> PADP Digital — Plateau Agricultural Development Programme</p>
    </div>
    <p><a href="${eh(env.FRONTEND_URL)}/login" class="cta">Sign in to PADP Digital</a></p>
    <p>If you have any questions, contact your administrator or the PADP helpdesk.</p>
  `, subject);
  const textBody = [
    `Hello ${data.fullName},`,
    '',
    'Your PADP Digital account has been created successfully.',
    `Role: ${data.role}`,
    '',
    `Sign in at: ${env.FRONTEND_URL}/login`,
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 4. Account security notification
// ---------------------------------------------------------------------------

export function accountSecurityTemplate(data: {
  fullName: string;
  event: string;
  timestamp: string;
  ipAddress?: string | null;
}): EmailTemplate {
  const subject = 'PADP Digital account security alert';
  const htmlBody = htmlLayout(`
    <h2>Account security alert</h2>
    <p>Hello ${eh(data.fullName)},</p>
    <p>We detected the following activity on your PADP Digital account:</p>
    <div class="info-box">
      <p><strong>Event:</strong> ${eh(data.event)}</p>
      <p><strong>Time:</strong> ${eh(data.timestamp)}</p>
      ${data.ipAddress ? `<p><strong>IP address:</strong> ${eh(data.ipAddress)}</p>` : ''}
    </div>
    <div class="warning">
      If you do not recognise this activity, contact your PADP administrator immediately.
    </div>
  `, subject);
  const textBody = [
    `Hello ${data.fullName},`,
    '',
    'Security alert for your PADP Digital account:',
    `Event: ${data.event}`,
    `Time: ${data.timestamp}`,
    data.ipAddress ? `IP address: ${data.ipAddress}` : '',
    '',
    'If you do not recognise this activity, contact your PADP administrator immediately.',
    '',
    'PADP Digital',
  ].filter((l) => l !== undefined).join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 5. Farmer verification approved
// ---------------------------------------------------------------------------

export function farmerVerificationApprovedTemplate(data: {
  officerName: string;
  farmerName: string;
  farmerCode: string;
  verifiedAt: string;
}): EmailTemplate {
  const subject = `Farmer verification approved — ${data.farmerCode}`;
  const htmlBody = htmlLayout(`
    <h2>Farmer verification approved</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <p>The following farmer profile has been verified and approved:</p>
    <div class="info-box">
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Farmer code:</strong> <span class="ref">${eh(data.farmerCode)}</span></p>
      <p><strong>Verified at:</strong> ${eh(data.verifiedAt)}</p>
    </div>
  `, subject);
  const textBody = [
    `Hello ${data.officerName},`,
    '',
    'Farmer verification approved:',
    `Farmer: ${data.farmerName}`,
    `Farmer code: ${data.farmerCode}`,
    `Verified at: ${data.verifiedAt}`,
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 6. Farmer verification rejected / correction required
// ---------------------------------------------------------------------------

export function farmerVerificationRejectedTemplate(data: {
  officerName: string;
  farmerName: string;
  farmerCode: string;
  reason: string;
  requiresCorrection: boolean;
}): EmailTemplate {
  const action = data.requiresCorrection ? 'requires correction' : 'was rejected';
  const subject = `Farmer profile ${action} — ${data.farmerCode}`;
  const htmlBody = htmlLayout(`
    <h2>Farmer profile ${eh(action)}</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <div class="info-box">
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Farmer code:</strong> <span class="ref">${eh(data.farmerCode)}</span></p>
      <p><strong>Reason:</strong> ${eh(data.reason)}</p>
    </div>
    ${data.requiresCorrection ? '<p>Please review the farmer profile and make the necessary corrections.</p>' : ''}
  `, subject);
  const textBody = [
    `Hello ${data.officerName},`,
    '',
    `Farmer profile ${action}:`,
    `Farmer: ${data.farmerName}`,
    `Farmer code: ${data.farmerCode}`,
    `Reason: ${data.reason}`,
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 7. Extension visit assignment
// ---------------------------------------------------------------------------

export function extensionVisitAssignmentTemplate(data: {
  officerName: string;
  farmerName: string;
  visitReference: string;
  visitDate: string;
  visitType: string;
}): EmailTemplate {
  const subject = `Extension visit assigned — ${data.visitReference}`;
  const htmlBody = htmlLayout(`
    <h2>Extension visit assigned to you</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <p>An extension visit has been assigned to you:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.visitReference)}</span></p>
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Visit date:</strong> ${eh(data.visitDate)}</p>
      <p><strong>Visit type:</strong> ${eh(data.visitType)}</p>
    </div>
  `, subject);
  const textBody = [
    `Hello ${data.officerName},`,
    '',
    'An extension visit has been assigned to you:',
    `Reference: ${data.visitReference}`,
    `Farmer: ${data.farmerName}`,
    `Visit date: ${data.visitDate}`,
    `Visit type: ${data.visitType}`,
    '',
    'PADP Digital',
  ].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 8. Extension visit rescheduled
// ---------------------------------------------------------------------------

export function extensionVisitRescheduledTemplate(data: {
  officerName: string;
  visitReference: string;
  oldDate: string;
  newDate: string;
}): EmailTemplate {
  const subject = `Visit rescheduled — ${data.visitReference}`;
  const htmlBody = htmlLayout(`
    <h2>Extension visit rescheduled</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.visitReference)}</span></p>
      <p><strong>Previous date:</strong> ${eh(data.oldDate)}</p>
      <p><strong>New date:</strong> ${eh(data.newDate)}</p>
    </div>
  `, subject);
  const textBody = [`Hello ${data.officerName},`, '', 'Visit rescheduled:', `Reference: ${data.visitReference}`, `Previous date: ${data.oldDate}`, `New date: ${data.newDate}`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 9. Extension follow-up reminder
// ---------------------------------------------------------------------------

export function followUpReminderTemplate(data: {
  officerName: string;
  farmerName: string;
  followUpRef: string;
  scheduledDate: string;
  purpose?: string | null;
}): EmailTemplate {
  const subject = `Follow-up reminder — ${data.followUpRef}`;
  const htmlBody = htmlLayout(`
    <h2>Extension follow-up reminder</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <p>You have an upcoming follow-up visit scheduled:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.followUpRef)}</span></p>
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Scheduled date:</strong> ${eh(data.scheduledDate)}</p>
      ${data.purpose ? `<p><strong>Purpose:</strong> ${eh(data.purpose)}</p>` : ''}
    </div>
  `, subject);
  const textBody = [`Hello ${data.officerName},`, '', 'Follow-up reminder:', `Reference: ${data.followUpRef}`, `Farmer: ${data.farmerName}`, `Scheduled date: ${data.scheduledDate}`, data.purpose ? `Purpose: ${data.purpose}` : '', '', 'PADP Digital'].filter(Boolean).join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 10. Enquiry assigned
// ---------------------------------------------------------------------------

export function enquiryAssignedTemplate(data: {
  officerName: string;
  enquiryRef: string;
  farmerName: string;
  subject: string;
  priority: string;
}): EmailTemplate {
  const emailSubject = `Farmer enquiry assigned — ${data.enquiryRef}`;
  const htmlBody = htmlLayout(`
    <h2>Farmer enquiry assigned to you</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <p>A farmer enquiry has been assigned to you for response:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.enquiryRef)}</span></p>
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Subject:</strong> ${eh(data.subject)}</p>
      <p><strong>Priority:</strong> ${eh(data.priority)}</p>
    </div>
  `, emailSubject);
  const textBody = [`Hello ${data.officerName},`, '', 'Farmer enquiry assigned:', `Reference: ${data.enquiryRef}`, `Farmer: ${data.farmerName}`, `Subject: ${data.subject}`, `Priority: ${data.priority}`, '', 'PADP Digital'].join('\n');
  return { subject: emailSubject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 11. Enquiry responded
// ---------------------------------------------------------------------------

export function enquiryRespondedTemplate(data: {
  recipientName: string;
  enquiryRef: string;
  responseBy: string;
}): EmailTemplate {
  const subject = `Enquiry response received — ${data.enquiryRef}`;
  const htmlBody = htmlLayout(`
    <h2>Response to your enquiry</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>A response has been recorded for your enquiry <span class="ref">${eh(data.enquiryRef)}</span> by ${eh(data.responseBy)}.</p>
    <p>Sign in to PADP Digital to view the full response.</p>
    <p><a href="${eh(env.FRONTEND_URL)}/enquiries/${eh(data.enquiryRef)}" class="cta">View response</a></p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', `A response has been recorded for enquiry ${data.enquiryRef} by ${data.responseBy}.`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 12. Enquiry resolved
// ---------------------------------------------------------------------------

export function enquiryResolvedTemplate(data: {
  recipientName: string;
  enquiryRef: string;
}): EmailTemplate {
  const subject = `Enquiry resolved — ${data.enquiryRef}`;
  const htmlBody = htmlLayout(`
    <h2>Your enquiry has been resolved</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>Enquiry <span class="ref">${eh(data.enquiryRef)}</span> has been marked as resolved.</p>
    <p>Sign in to PADP Digital to view the resolution notes.</p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', `Enquiry ${data.enquiryRef} has been resolved.`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 13. Advisory published
// ---------------------------------------------------------------------------

export function advisoryPublishedTemplate(data: {
  recipientName: string;
  advisoryRef: string;
  title: string;
  category: string;
}): EmailTemplate {
  const subject = `New advisory published — ${data.title}`;
  const htmlBody = htmlLayout(`
    <h2>New agricultural advisory published</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>A new advisory relevant to your area has been published:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.advisoryRef)}</span></p>
      <p><strong>Title:</strong> ${eh(data.title)}</p>
      <p><strong>Category:</strong> ${eh(data.category)}</p>
    </div>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', 'New advisory published:', `Reference: ${data.advisoryRef}`, `Title: ${data.title}`, `Category: ${data.category}`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 14. Programme approved
// ---------------------------------------------------------------------------

export function programmeApprovedTemplate(data: {
  managerName: string;
  programmeName: string;
  programmeRef: string;
}): EmailTemplate {
  const subject = `Programme approved — ${data.programmeRef}`;
  const htmlBody = htmlLayout(`
    <h2>Programme approved</h2>
    <p>Hello ${eh(data.managerName)},</p>
    <p>Your programme has been approved and is ready for activation:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.programmeRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
    </div>
    <p>You may now activate the programme to begin accepting beneficiaries.</p>
  `, subject);
  const textBody = [`Hello ${data.managerName},`, '', 'Programme approved:', `Reference: ${data.programmeRef}`, `Programme: ${data.programmeName}`, '', 'You may now activate the programme.', '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 15. Programme rejected
// ---------------------------------------------------------------------------

export function programmeRejectedTemplate(data: {
  managerName: string;
  programmeName: string;
  programmeRef: string;
  rejectionReason: string;
}): EmailTemplate {
  const subject = `Programme returned for revision — ${data.programmeRef}`;
  const htmlBody = htmlLayout(`
    <h2>Programme returned for revision</h2>
    <p>Hello ${eh(data.managerName)},</p>
    <p>Your programme submission has been reviewed and returned for revision:</p>
    <div class="info-box">
      <p><strong>Reference:</strong> <span class="ref">${eh(data.programmeRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      <p><strong>Reason:</strong> ${eh(data.rejectionReason)}</p>
    </div>
    <p>Please revise the programme and resubmit for approval.</p>
  `, subject);
  const textBody = [`Hello ${data.managerName},`, '', 'Programme returned for revision:', `Reference: ${data.programmeRef}`, `Programme: ${data.programmeName}`, `Reason: ${data.rejectionReason}`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 16. Application confirmation (submitted)
// ---------------------------------------------------------------------------

export function applicationConfirmationTemplate(data: {
  recipientName: string;
  applicationRef: string;
  programmeName: string;
}): EmailTemplate {
  const subject = `Application received — ${data.applicationRef}`;
  const htmlBody = htmlLayout(`
    <h2>Application received</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>Your application to the following programme has been received and is being reviewed:</p>
    <div class="info-box">
      <p><strong>Application reference:</strong> <span class="ref">${eh(data.applicationRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
    </div>
    <p>Please keep your application reference for follow-up enquiries.</p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', 'Application received:', `Reference: ${data.applicationRef}`, `Programme: ${data.programmeName}`, '', 'Keep your reference number for follow-up.', '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 17. Application approved
// ---------------------------------------------------------------------------

export function applicationApprovedTemplate(data: {
  recipientName: string;
  applicationRef: string;
  programmeName: string;
  beneficiaryRef?: string | null;
}): EmailTemplate {
  const subject = `Application approved — ${data.applicationRef}`;
  const htmlBody = htmlLayout(`
    <h2>Your application has been approved</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>Congratulations! Your application to the following programme has been approved:</p>
    <div class="info-box">
      <p><strong>Application reference:</strong> <span class="ref">${eh(data.applicationRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      ${data.beneficiaryRef ? `<p><strong>Beneficiary reference:</strong> <span class="ref">${eh(data.beneficiaryRef)}</span></p>` : ''}
    </div>
    <p>Your PADP extension officer will be in contact with further information.</p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', 'Application approved:', `Reference: ${data.applicationRef}`, `Programme: ${data.programmeName}`, data.beneficiaryRef ? `Beneficiary reference: ${data.beneficiaryRef}` : '', '', 'PADP Digital'].filter(Boolean).join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 18. Application rejected
// ---------------------------------------------------------------------------

export function applicationRejectedTemplate(data: {
  recipientName: string;
  applicationRef: string;
  programmeName: string;
  reason: string;
}): EmailTemplate {
  const subject = `Application not approved — ${data.applicationRef}`;
  const htmlBody = htmlLayout(`
    <h2>Application not approved</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>After review, your application was not approved at this time:</p>
    <div class="info-box">
      <p><strong>Application reference:</strong> <span class="ref">${eh(data.applicationRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      <p><strong>Reason:</strong> ${eh(data.reason)}</p>
    </div>
    <p>If you have questions, contact your PADP extension officer.</p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', 'Application not approved:', `Reference: ${data.applicationRef}`, `Programme: ${data.programmeName}`, `Reason: ${data.reason}`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 19. Additional information request
// ---------------------------------------------------------------------------

export function additionalInfoRequestTemplate(data: {
  recipientName: string;
  applicationRef: string;
  programmeName: string;
  infoRequired: string;
}): EmailTemplate {
  const subject = `Additional information required — ${data.applicationRef}`;
  const htmlBody = htmlLayout(`
    <h2>Additional information required</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>Further information is required to process your application:</p>
    <div class="info-box">
      <p><strong>Application reference:</strong> <span class="ref">${eh(data.applicationRef)}</span></p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      <p><strong>Information required:</strong> ${eh(data.infoRequired)}</p>
    </div>
    <p>Please contact your PADP extension officer to provide the information requested.</p>
  `, subject);
  const textBody = [`Hello ${data.recipientName},`, '', 'Additional information required:', `Reference: ${data.applicationRef}`, `Programme: ${data.programmeName}`, `Information required: ${data.infoRequired}`, '', 'PADP Digital'].join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 20. Beneficiary verification update
// ---------------------------------------------------------------------------

export function beneficiaryVerificationTemplate(data: {
  officerName: string;
  farmerName: string;
  beneficiaryRef: string;
  programmeName: string;
  decision: string;
  notes?: string | null;
}): EmailTemplate {
  const subject = `Beneficiary verification ${data.decision.toLowerCase()} — ${data.beneficiaryRef}`;
  const htmlBody = htmlLayout(`
    <h2>Beneficiary verification update</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <div class="info-box">
      <p><strong>Beneficiary reference:</strong> <span class="ref">${eh(data.beneficiaryRef)}</span></p>
      <p><strong>Farmer:</strong> ${eh(data.farmerName)}</p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      <p><strong>Decision:</strong> ${eh(data.decision)}</p>
      ${data.notes ? `<p><strong>Notes:</strong> ${eh(data.notes)}</p>` : ''}
    </div>
  `, subject);
  const textBody = [`Hello ${data.officerName},`, '', 'Beneficiary verification update:', `Reference: ${data.beneficiaryRef}`, `Farmer: ${data.farmerName}`, `Programme: ${data.programmeName}`, `Decision: ${data.decision}`, data.notes ? `Notes: ${data.notes}` : '', '', 'PADP Digital'].filter(Boolean).join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 21. Programme activity notification
// ---------------------------------------------------------------------------

export function programmeActivityTemplate(data: {
  officerName: string;
  activityTitle: string;
  programmeName: string;
  scheduledDate: string;
  location?: string | null;
}): EmailTemplate {
  const subject = `Programme activity scheduled — ${data.activityTitle}`;
  const htmlBody = htmlLayout(`
    <h2>Programme activity scheduled</h2>
    <p>Hello ${eh(data.officerName)},</p>
    <div class="info-box">
      <p><strong>Activity:</strong> ${eh(data.activityTitle)}</p>
      <p><strong>Programme:</strong> ${eh(data.programmeName)}</p>
      <p><strong>Scheduled date:</strong> ${eh(data.scheduledDate)}</p>
      ${data.location ? `<p><strong>Location:</strong> ${eh(data.location)}</p>` : ''}
    </div>
  `, subject);
  const textBody = [`Hello ${data.officerName},`, '', 'Programme activity scheduled:', `Activity: ${data.activityTitle}`, `Programme: ${data.programmeName}`, `Date: ${data.scheduledDate}`, data.location ? `Location: ${data.location}` : '', '', 'PADP Digital'].filter(Boolean).join('\n');
  return { subject, htmlBody, textBody };
}

// ---------------------------------------------------------------------------
// 22. General administrative notification
// ---------------------------------------------------------------------------

export function generalAdminTemplate(data: {
  recipientName: string;
  subject: string;
  body: string;
  referenceNumber?: string | null;
}): EmailTemplate {
  const htmlBody = htmlLayout(`
    <h2>${eh(data.subject)}</h2>
    <p>Hello ${eh(data.recipientName)},</p>
    <p>${eh(data.body)}</p>
    ${data.referenceNumber ? `<div class="info-box"><p><strong>Reference:</strong> <span class="ref">${eh(data.referenceNumber)}</span></p></div>` : ''}
  `, data.subject);
  const textBody = [`Hello ${data.recipientName},`, '', data.body, data.referenceNumber ? `Reference: ${data.referenceNumber}` : '', '', 'PADP Digital'].filter(Boolean).join('\n');
  return { subject: data.subject, htmlBody, textBody };
}
