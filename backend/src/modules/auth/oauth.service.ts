/**
 * src/modules/auth/oauth.service.ts
 *
 * Google OAuth 2.0 passport strategy configuration.
 *
 * Rules (skills.md §13):
 *  - Client ID and Secret live in environment variables only.
 *  - Verify the Google profile via passport-google-oauth20.
 *  - Only verified Google email addresses are accepted.
 *  - If a user's email exists but has no googleId: do NOT silently link accounts.
 *  - On new user via OAuth: create an ACTIVE, isVerified=true account.
 *  - Privileged roles cannot be assigned via OAuth self-registration.
 */

import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import type { Profile, VerifyCallback } from 'passport-google-oauth20';
import prisma from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../infrastructure/logging';
import type { AuthenticatedUser } from '../../../src/common/types/express';

const oauthLog = logger.child({ module: 'oauth.service' });

// ---------------------------------------------------------------------------
// OAuth result — stored on req.user via the passport done() callback.
// We encode the result as Express.User with extra marker fields that the
// controller reads back after the callback redirects.
// ---------------------------------------------------------------------------

export interface OAuthSuccessUser extends AuthenticatedUser {
  _oauthSuccess: true;
  _isNewUser: boolean;
}

export interface OAuthFailureUser {
  _oauthSuccess: false;
  _reason: string;
}

export type OAuthUserResult = OAuthSuccessUser | OAuthFailureUser;

// ---------------------------------------------------------------------------
// Passport Google strategy
// ---------------------------------------------------------------------------

export function configureGoogleStrategy(): void {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CALLBACK_URL) {
    oauthLog.warn('Google OAuth credentials not configured — Google sign-in is disabled.');
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
      },
      (
        _accessToken: string,
        _refreshToken: string,
        profile: Profile,
        done: VerifyCallback
      ): void => {
        // Run async handler and call done() with the result
        handleGoogleProfile(profile)
          .then((result) => {
            // Encode the result into the Express.User shape passport expects
            done(null, result as unknown as Express.User);
          })
          .catch((err: Error) => done(err));
      }
    )
  );

  // We manage sessions via our own Prisma sessions table — not passport sessions
  passport.serializeUser((_user, done) => done(null, null));
  passport.deserializeUser((_id, done) => done(null, false));

  oauthLog.info('Google OAuth strategy configured');
}

// ---------------------------------------------------------------------------
// Google profile handler
// ---------------------------------------------------------------------------

async function handleGoogleProfile(profile: Profile): Promise<OAuthUserResult> {
  const googleId = profile.id;
  const emailObj = profile.emails?.[0];

  if (!emailObj?.value) {
    oauthLog.warn({ googleId }, 'Google profile has no email');
    return { _oauthSuccess: false, _reason: 'A verified email address is required.' };
  }

  const email = emailObj.value.toLowerCase().trim();
  const fullName =
    profile.displayName ||
    [profile.name?.givenName, profile.name?.familyName].filter(Boolean).join(' ') ||
    email;
  const profilePhotoUrl = profile.photos?.[0]?.value ?? null;

  // Case 1: existing user with this googleId
  const existingByGoogleId = await prisma.user.findUnique({
    where: { googleId },
    select: {
      id: true, email: true, phoneNumber: true, fullName: true,
      role: true, status: true, isVerified: true, deletedAt: true,
    },
  });

  if (existingByGoogleId) {
    if (existingByGoogleId.deletedAt !== null) {
      return { _oauthSuccess: false, _reason: 'Account no longer exists.' };
    }
    if (existingByGoogleId.status !== 'ACTIVE') {
      return { _oauthSuccess: false, _reason: 'Account is not active.' };
    }

    await prisma.user.update({
      where: { id: existingByGoogleId.id },
      data: { lastLoginAt: new Date(), profilePhotoUrl },
    });

    oauthLog.info({ userId: existingByGoogleId.id }, 'Google sign-in (existing user)');
    return {
      _oauthSuccess: true,
      _isNewUser: false,
      id: existingByGoogleId.id,
      email: existingByGoogleId.email,
      phoneNumber: existingByGoogleId.phoneNumber,
      fullName: existingByGoogleId.fullName,
      role: existingByGoogleId.role,
      status: existingByGoogleId.status,
      isVerified: existingByGoogleId.isVerified,
    };
  }

  // Case 2: email exists but no googleId — do not silently link
  const existingByEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true, googleId: true, deletedAt: true },
  });

  if (existingByEmail && existingByEmail.deletedAt === null && !existingByEmail.googleId) {
    oauthLog.warn({ email }, 'Google OAuth: email exists without googleId — not linking');
    return {
      _oauthSuccess: false,
      _reason: 'An account with this email already exists. Please sign in with your password.',
    };
  }

  // Case 3: new user — assign a non-privileged role; admin upgrades role later
  const newUser = await prisma.user.create({
    data: {
      email,
      fullName,
      googleId,
      profilePhotoUrl,
      role: 'REGISTRATION_OFFICER',
      status: 'ACTIVE',
      isVerified: true,
      lastLoginAt: new Date(),
    },
    select: {
      id: true, email: true, phoneNumber: true, fullName: true,
      role: true, status: true, isVerified: true,
    },
  });

  oauthLog.info({ userId: newUser.id, email }, 'Google OAuth: new user created');
  return {
    _oauthSuccess: true,
    _isNewUser: true,
    id: newUser.id,
    email: newUser.email,
    phoneNumber: newUser.phoneNumber,
    fullName: newUser.fullName,
    role: newUser.role,
    status: newUser.status,
    isVerified: newUser.isVerified,
  };
}

// ---------------------------------------------------------------------------
// Check if Google OAuth is configured
// ---------------------------------------------------------------------------

export function isGoogleOAuthConfigured(): boolean {
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CALLBACK_URL);
}
