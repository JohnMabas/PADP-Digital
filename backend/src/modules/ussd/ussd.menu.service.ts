/**
 * src/modules/ussd/ussd.menu.service.ts
 *
 * USSD menu definitions and navigation — Phase 12.
 * Menu text is kept under 182 characters per message (common USSD limit).
 */
import type { USSDOutboundResponse } from './ussd.provider';

export const MENUS: Record<string, (lang: string) => string> = {
  MAIN: (lang) => lang === 'ha'
    ? 'Barka da PADP Digital\n\n1. Rajista\n2. Sabis na manomi\n3. Nemo jami\'i\n4. Bayanin noma\n5. Canza harshe\n0. Fita'
    : 'Welcome to PADP Digital\n\n1. Register as farmer\n2. Farmer services\n3. Find extension officer\n4. Agricultural info\n5. Change language\n0. Exit',

  LANGUAGE: (_) => 'Select language:\n\n1. English\n2. Hausa\n3. Yoruba\n4. Igbo\n5. Nigerian Pidgin\n0. Back',

  FARMER_SERVICES: (lang) => lang === 'ha'
    ? 'Sabis na Manomi\n\n1. Matsayin rajista\n2. Lambar manomi\n3. Nemo jami\'i\n4. Bayanin noma\n0. Baya'
    : 'Farmer Services\n\n1. Registration status\n2. My farmer reference\n3. Find extension officer\n4. Agricultural info\n0. Back',

  AGRICULTURAL_INFO: (_) => 'Agricultural Information\n\n1. Crop cultivation\n2. Pest & disease\n3. Soil management\n4. Post-harvest\n5. Latest advisories\n0. Back',

  REGISTER_NAME:     (_) => 'Farmer Registration\n\nPlease enter your full name:',
  REGISTER_ZONE:     (_) => 'Registration\n\nPlease enter your zone number from list:\n(Reply 0 to go back)',
  REGISTER_CROP:     (_) => 'Registration\n\nEnter your main crop or farming activity\n(e.g. Maize, Tomatoes, Poultry):',
  REGISTER_CONFIRM:  (_) => 'Please confirm:\n\n1. Submit registration\n2. Start over\n0. Cancel',

  FIND_OFFICER_ZONE: (_) => 'Find Extension Officer\n\nEnter zone number or name:',
  ENQUIRY_TEXT:      (_) => 'Submit Enquiry\n\nType your question or issue (max 100 chars):',
  FARMER_VERIFY:     (_) => 'Farmer Services\n\nEnter your registered phone number:',
};

export function getMenuText(state: string, lang = 'en'): string {
  const fn = MENUS[state];
  if (!fn) return 'Invalid selection. Please try again.\n\n0. Back';
  return fn(lang);
}

export function buildResponse(text: string, continueSession: boolean): USSDOutboundResponse {
  return { text: text.slice(0, 182), continueSession };
}

export function parseInput(text: string): string {
  // On Africa's Talking, text accumulates as "1*2*3". The last segment is the current input.
  const parts = text.split('*');
  return parts[parts.length - 1]?.trim() ?? '';
}

export function truncate(text: string, maxLen = 180): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + '...';
}

export const LANG_MAP: Record<string, string> = {
  '1': 'en', '2': 'ha', '3': 'yo', '4': 'ig', '5': 'pcm',
};
