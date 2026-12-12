/**
 * src/modules/notifications/notification.service.ts
 *
 * Central notification service — the single entry point for all notification events.
 *
 * Other modules call these functions rather than writing notification logic directly.
 * This service coordinates:
 *  - In-app notification creation (inapp.service.ts)
 *  - Email queuing (email.delivery.service.ts)
 *  - Preference checks (preference.service.ts)
 *
 * Rules:
 *  - Never block a business operation: all failures are logged and swallowed.
 *  - Never send emails inside a business transaction (queue only).
 *  - Never attempt email delivery to addresses that are not present.
 *  - Respect user notification preferences for optional categories.
 *  - Essential security notifications bypass preference checks.
 */

import { logger } from '../../infrastructure/logging';
import { createInAppNotification } from './inapp.service';
import { queueEmail } from './email.delivery.service';
import { shouldSendEmail, shouldSendInApp } from './preference.service';
import type { NotificationCategory, NotificationPriority } from '@prisma/client';

const svcLog = logger.child({ module: 'notification.service' });

// ---------------------------------------------------------------------------
// Core notification event type
// ---------------------------------------------------------------------------

export interface NotificationEvent {
  userId?: string | null;
  recipientEmail?: string | null;
  recipientName?: string | null;
  title: string;
  body: string;
  notificationType: string;
  category: NotificationCategory;
  priority?: NotificationPriority;
  referenceId?: string | null;
  referenceType?: string | null;
  actionUrl?: string | null;
  // Email fields
  emailTemplateId?: string | null;
  emailTemplateData?: Record<string, unknown> | null;
  emailSubject?: string | null;
  idempotencyKey?: string | null;
}

// ---------------------------------------------------------------------------
// notifyUser — creates in-app + queues email based on preferences
// ---------------------------------------------------------------------------

export async function notifyUser(event: NotificationEvent): Promise<void> {
  // In-app notification
  if (event.userId) {
    try {
      const sendInApp = await shouldSendInApp(event.userId, event.category);
      if (sendInApp) {
        await createInAppNotification({
          userId: event.userId,
          title: event.title,
          body: event.body,
          notificationType: event.notificationType,
          category: event.category,
          priority: event.priority ?? 'NORMAL',
          referenceId: event.referenceId,
          referenceType: event.referenceType,
          actionUrl: event.actionUrl,
        });
      }
    } catch (err) {
      svcLog.error({ err, userId: event.userId, type: event.notificationType }, 'In-app notification failed');
    }
  }

  // Email notification
  if (event.emailTemplateId && event.recipientEmail) {
    try {
      const sendEmail = event.userId
        ? await shouldSendEmail(event.userId, event.category)
        : true;

      if (sendEmail) {
        await queueEmail({
          idempotencyKey: event.idempotencyKey ?? undefined,
          userId: event.userId ?? undefined,
          recipientEmail: event.recipientEmail,
          recipientName: event.recipientName,
          subject: event.emailSubject ?? event.title,
          templateId: event.emailTemplateId,
          templateData: event.emailTemplateData ?? {},
          category: event.category,
          referenceId: event.referenceId,
          referenceType: event.referenceType,
        });
      }
    } catch (err) {
      svcLog.error({ err, email: event.recipientEmail, template: event.emailTemplateId }, 'Email queuing failed');
    }
  }
}

// ---------------------------------------------------------------------------
// Convenience event helpers
// (Other modules import and call these instead of calling notifyUser directly)
// ---------------------------------------------------------------------------

/** Account events */
export async function notifyEmailVerification(params: {
  userId: string; email: string; fullName: string; verificationUrl: string;
}): Promise<void> {
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.email,
    recipientName: params.fullName,
    title: 'Verify your email address',
    body: 'Please verify your PADP Digital account email address.',
    notificationType: 'EMAIL_VERIFICATION',
    category: 'ACCOUNT',
    priority: 'HIGH',
    emailTemplateId: 'email_verification',
    emailSubject: 'Verify your PADP Digital account',
    emailTemplateData: { fullName: params.fullName, verificationUrl: params.verificationUrl },
    idempotencyKey: `email_verify_${params.userId}`,
  });
}

export async function notifyPasswordReset(params: {
  userId: string; email: string; fullName: string; resetUrl: string;
}): Promise<void> {
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.email,
    recipientName: params.fullName,
    title: 'Password reset requested',
    body: 'A password reset has been requested for your account.',
    notificationType: 'PASSWORD_RESET',
    category: 'SECURITY',
    priority: 'HIGH',
    emailTemplateId: 'password_reset',
    emailSubject: 'Reset your PADP Digital password',
    emailTemplateData: { fullName: params.fullName, resetUrl: params.resetUrl },
    idempotencyKey: `pwd_reset_${params.userId}_${Date.now()}`,
  });
}

export async function notifyWelcome(params: {
  userId: string; email: string; fullName: string; role: string;
}): Promise<void> {
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.email,
    recipientName: params.fullName,
    title: 'Welcome to PADP Digital',
    body: `Your PADP Digital account has been created. Role: ${params.role}`,
    notificationType: 'WELCOME',
    category: 'ACCOUNT',
    priority: 'NORMAL',
    emailTemplateId: 'welcome',
    emailSubject: 'Welcome to PADP Digital',
    emailTemplateData: { fullName: params.fullName, role: params.role },
    idempotencyKey: `welcome_${params.userId}`,
  });
}

export async function notifyAccountSecurity(params: {
  userId: string; email: string; fullName: string; event: string; timestamp: string; ipAddress?: string | null;
}): Promise<void> {
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.email,
    recipientName: params.fullName,
    title: 'Account security alert',
    body: params.event,
    notificationType: 'ACCOUNT_SECURITY',
    category: 'SECURITY',
    priority: 'URGENT',
    emailTemplateId: 'account_security',
    emailSubject: 'PADP Digital account security alert',
    emailTemplateData: { fullName: params.fullName, event: params.event, timestamp: params.timestamp, ipAddress: params.ipAddress ?? null },
    idempotencyKey: `security_${params.userId}_${params.event}_${params.timestamp}`,
  });
}

/** Farmer events */
export async function notifyFarmerVerificationApproved(params: {
  officerUserId: string; officerEmail: string; officerName: string;
  farmerName: string; farmerCode: string; verifiedAt: string; farmerId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.officerUserId,
    recipientEmail: params.officerEmail,
    recipientName: params.officerName,
    title: `Farmer verification approved — ${params.farmerCode}`,
    body: `Farmer ${params.farmerName} (${params.farmerCode}) has been verified.`,
    notificationType: 'FARMER_VERIFIED',
    category: 'FARMER',
    priority: 'NORMAL',
    referenceId: params.farmerId,
    referenceType: 'Farmer',
    emailTemplateId: 'farmer_verification_approved',
    emailSubject: `Farmer verification approved — ${params.farmerCode}`,
    emailTemplateData: { officerName: params.officerName, farmerName: params.farmerName, farmerCode: params.farmerCode, verifiedAt: params.verifiedAt },
    idempotencyKey: `farmer_verified_${params.farmerId}`,
  });
}

export async function notifyFarmerVerificationRejected(params: {
  officerUserId: string; officerEmail: string; officerName: string;
  farmerName: string; farmerCode: string; reason: string; requiresCorrection: boolean; farmerId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.officerUserId,
    recipientEmail: params.officerEmail,
    recipientName: params.officerName,
    title: `Farmer profile ${params.requiresCorrection ? 'requires correction' : 'rejected'} — ${params.farmerCode}`,
    body: `Farmer ${params.farmerName}: ${params.reason}`,
    notificationType: params.requiresCorrection ? 'FARMER_CORRECTION_REQUIRED' : 'FARMER_VERIFICATION_REJECTED',
    category: 'FARMER',
    priority: 'HIGH',
    referenceId: params.farmerId,
    referenceType: 'Farmer',
    emailTemplateId: 'farmer_verification_rejected',
    emailSubject: `Farmer profile ${params.requiresCorrection ? 'requires correction' : 'rejected'} — ${params.farmerCode}`,
    emailTemplateData: { officerName: params.officerName, farmerName: params.farmerName, farmerCode: params.farmerCode, reason: params.reason, requiresCorrection: params.requiresCorrection },
    idempotencyKey: `farmer_rejected_${params.farmerId}_${Date.now()}`,
  });
}

/** Extension events */
export async function notifyVisitAssigned(params: {
  officerUserId: string; officerEmail: string; officerName: string;
  farmerName: string; visitReference: string; visitDate: string; visitType: string; visitId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.officerUserId,
    recipientEmail: params.officerEmail,
    recipientName: params.officerName,
    title: `Extension visit assigned — ${params.visitReference}`,
    body: `Visit to ${params.farmerName} on ${params.visitDate}`,
    notificationType: 'VISIT_ASSIGNED',
    category: 'EXTENSION',
    priority: 'NORMAL',
    referenceId: params.visitId,
    referenceType: 'ExtensionVisit',
    emailTemplateId: 'extension_visit_assignment',
    emailSubject: `Extension visit assigned — ${params.visitReference}`,
    emailTemplateData: { officerName: params.officerName, farmerName: params.farmerName, visitReference: params.visitReference, visitDate: params.visitDate, visitType: params.visitType },
    idempotencyKey: `visit_assigned_${params.visitId}`,
  });
}

export async function notifyFollowUpReminder(params: {
  officerUserId: string; officerEmail: string; officerName: string;
  farmerName: string; followUpRef: string; scheduledDate: string; purpose?: string | null; followUpId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.officerUserId,
    recipientEmail: params.officerEmail,
    recipientName: params.officerName,
    title: `Follow-up reminder — ${params.followUpRef}`,
    body: `Follow-up with ${params.farmerName} scheduled for ${params.scheduledDate}`,
    notificationType: 'FOLLOW_UP_REMINDER',
    category: 'EXTENSION',
    priority: 'NORMAL',
    referenceId: params.followUpId,
    referenceType: 'ExtensionFollowUp',
    emailTemplateId: 'follow_up_reminder',
    emailSubject: `Follow-up reminder — ${params.followUpRef}`,
    emailTemplateData: { officerName: params.officerName, farmerName: params.farmerName, followUpRef: params.followUpRef, scheduledDate: params.scheduledDate, purpose: params.purpose ?? null },
    idempotencyKey: `followup_reminder_${params.followUpId}`,
  });
}

export async function notifyEnquiryAssigned(params: {
  officerUserId: string; officerEmail: string; officerName: string;
  farmerName: string; enquiryRef: string; subject: string; priority: string; enquiryId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.officerUserId,
    recipientEmail: params.officerEmail,
    recipientName: params.officerName,
    title: `Enquiry assigned — ${params.enquiryRef}`,
    body: `Farmer enquiry "${params.subject}" assigned to you`,
    notificationType: 'ENQUIRY_ASSIGNED',
    category: 'ENQUIRY',
    priority: params.priority === 'URGENT' ? 'URGENT' : 'NORMAL',
    referenceId: params.enquiryId,
    referenceType: 'FarmerEnquiry',
    emailTemplateId: 'enquiry_assigned',
    emailSubject: `Farmer enquiry assigned — ${params.enquiryRef}`,
    emailTemplateData: { officerName: params.officerName, farmerName: params.farmerName, enquiryRef: params.enquiryRef, subject: params.subject, priority: params.priority },
    idempotencyKey: `enquiry_assigned_${params.enquiryId}`,
  });
}

/** Programme events */
export async function notifyProgrammeApproved(params: {
  managerUserId: string; managerEmail: string; managerName: string;
  programmeName: string; programmeRef: string; programmeId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.managerUserId,
    recipientEmail: params.managerEmail,
    recipientName: params.managerName,
    title: `Programme approved — ${params.programmeRef}`,
    body: `${params.programmeName} has been approved and is ready for activation.`,
    notificationType: 'PROGRAMME_APPROVED',
    category: 'PROGRAMME',
    priority: 'HIGH',
    referenceId: params.programmeId,
    referenceType: 'Programme',
    emailTemplateId: 'programme_approved',
    emailSubject: `Programme approved — ${params.programmeRef}`,
    emailTemplateData: { managerName: params.managerName, programmeName: params.programmeName, programmeRef: params.programmeRef },
    idempotencyKey: `prog_approved_${params.programmeId}`,
  });
}

export async function notifyProgrammeRejected(params: {
  managerUserId: string; managerEmail: string; managerName: string;
  programmeName: string; programmeRef: string; rejectionReason: string; programmeId: string;
}): Promise<void> {
  await notifyUser({
    userId: params.managerUserId,
    recipientEmail: params.managerEmail,
    recipientName: params.managerName,
    title: `Programme returned for revision — ${params.programmeRef}`,
    body: `${params.programmeName} was returned for revision: ${params.rejectionReason}`,
    notificationType: 'PROGRAMME_REJECTED',
    category: 'PROGRAMME',
    priority: 'HIGH',
    referenceId: params.programmeId,
    referenceType: 'Programme',
    emailTemplateId: 'programme_rejected',
    emailSubject: `Programme returned for revision — ${params.programmeRef}`,
    emailTemplateData: { managerName: params.managerName, programmeName: params.programmeName, programmeRef: params.programmeRef, rejectionReason: params.rejectionReason },
    idempotencyKey: `prog_rejected_${params.programmeId}_${Date.now()}`,
  });
}

export async function notifyApplicationApproved(params: {
  userId?: string | null; recipientEmail?: string | null; recipientName?: string | null;
  applicationRef: string; programmeName: string; beneficiaryRef?: string | null; applicationId: string;
}): Promise<void> {
  if (!params.recipientEmail) return;
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName,
    title: `Application approved — ${params.applicationRef}`,
    body: `Your application for ${params.programmeName} has been approved.`,
    notificationType: 'APPLICATION_APPROVED',
    category: 'APPLICATION',
    priority: 'HIGH',
    referenceId: params.applicationId,
    referenceType: 'ProgrammeApplication',
    emailTemplateId: 'application_approved',
    emailSubject: `Application approved — ${params.applicationRef}`,
    emailTemplateData: { recipientName: params.recipientName ?? 'Applicant', applicationRef: params.applicationRef, programmeName: params.programmeName, beneficiaryRef: params.beneficiaryRef ?? null },
    idempotencyKey: `app_approved_${params.applicationId}`,
  });
}

export async function notifyApplicationRejected(params: {
  userId?: string | null; recipientEmail?: string | null; recipientName?: string | null;
  applicationRef: string; programmeName: string; reason: string; applicationId: string;
}): Promise<void> {
  if (!params.recipientEmail) return;
  await notifyUser({
    userId: params.userId,
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName,
    title: `Application not approved — ${params.applicationRef}`,
    body: `Application for ${params.programmeName}: ${params.reason}`,
    notificationType: 'APPLICATION_REJECTED',
    category: 'APPLICATION',
    priority: 'HIGH',
    referenceId: params.applicationId,
    referenceType: 'ProgrammeApplication',
    emailTemplateId: 'application_rejected',
    emailSubject: `Application not approved — ${params.applicationRef}`,
    emailTemplateData: { recipientName: params.recipientName ?? 'Applicant', applicationRef: params.applicationRef, programmeName: params.programmeName, reason: params.reason },
    idempotencyKey: `app_rejected_${params.applicationId}`,
  });
}
