/**
 * src/modules/notifications/email.renderer.ts
 *
 * Maps templateId strings to template functions.
 * Called by the email worker to render HTML/text before sending.
 */

import {
  emailVerificationTemplate,
  passwordResetTemplate,
  welcomeTemplate,
  accountSecurityTemplate,
  farmerVerificationApprovedTemplate,
  farmerVerificationRejectedTemplate,
  extensionVisitAssignmentTemplate,
  extensionVisitRescheduledTemplate,
  followUpReminderTemplate,
  enquiryAssignedTemplate,
  enquiryRespondedTemplate,
  enquiryResolvedTemplate,
  advisoryPublishedTemplate,
  programmeApprovedTemplate,
  programmeRejectedTemplate,
  applicationConfirmationTemplate,
  applicationApprovedTemplate,
  applicationRejectedTemplate,
  additionalInfoRequestTemplate,
  beneficiaryVerificationTemplate,
  programmeActivityTemplate,
  generalAdminTemplate,
  type EmailTemplate,
} from './email.templates';

// Template registry
const TEMPLATE_MAP: Record<string, (data: Record<string, unknown>) => EmailTemplate> = {
  email_verification:              (d) => emailVerificationTemplate(d as never),
  password_reset:                  (d) => passwordResetTemplate(d as never),
  welcome:                         (d) => welcomeTemplate(d as never),
  account_security:                (d) => accountSecurityTemplate(d as never),
  farmer_verification_approved:    (d) => farmerVerificationApprovedTemplate(d as never),
  farmer_verification_rejected:    (d) => farmerVerificationRejectedTemplate(d as never),
  extension_visit_assignment:      (d) => extensionVisitAssignmentTemplate(d as never),
  extension_visit_rescheduled:     (d) => extensionVisitRescheduledTemplate(d as never),
  follow_up_reminder:              (d) => followUpReminderTemplate(d as never),
  enquiry_assigned:                (d) => enquiryAssignedTemplate(d as never),
  enquiry_responded:               (d) => enquiryRespondedTemplate(d as never),
  enquiry_resolved:                (d) => enquiryResolvedTemplate(d as never),
  advisory_published:              (d) => advisoryPublishedTemplate(d as never),
  programme_approved:              (d) => programmeApprovedTemplate(d as never),
  programme_rejected:              (d) => programmeRejectedTemplate(d as never),
  application_confirmation:        (d) => applicationConfirmationTemplate(d as never),
  application_approved:            (d) => applicationApprovedTemplate(d as never),
  application_rejected:            (d) => applicationRejectedTemplate(d as never),
  additional_info_request:         (d) => additionalInfoRequestTemplate(d as never),
  beneficiary_verification:        (d) => beneficiaryVerificationTemplate(d as never),
  programme_activity:              (d) => programmeActivityTemplate(d as never),
  general_admin:                   (d) => generalAdminTemplate(d as never),
};

export function renderTemplate(templateId: string, data: Record<string, unknown>): EmailTemplate {
  const fn = TEMPLATE_MAP[templateId];
  if (!fn) {
    throw new Error(`Unknown email template: "${templateId}"`);
  }
  return fn(data);
}

export const KNOWN_TEMPLATE_IDS = Object.keys(TEMPLATE_MAP);
