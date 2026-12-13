/**
 * src/modules/ussd/ussd.handler.ts
 *
 * Core USSD request handler — Phase 12.
 * Processes incoming USSD callbacks and returns formatted responses.
 * Provider-independent: uses parsed USSDInboundRequest.
 */
import type { USSDInboundRequest, USSDOutboundResponse } from './ussd.provider';
import { getOrCreateSession, updateSession, terminateSession, isDuplicateCallback, checkRateLimit, logRequest } from './ussd.session.service';
import { getMenuText, buildResponse, parseInput, truncate, LANG_MAP } from './ussd.menu.service';
import { createRegistrationRequest } from './ussd.registration.service';
import { lookupFarmerByPhone, findOfficersByArea, listZonesShort, getLatestAdvisories, getAdvisoryContent } from './ussd.lookup.service';
import { logger } from '../../infrastructure/logging';

const handlerLog = logger.child({ module: 'ussd.handler' });

// ---------------------------------------------------------------------------
// handleUSSDRequest — entry point called by the controller
// ---------------------------------------------------------------------------
export async function handleUSSDRequest(request: USSDInboundRequest): Promise<USSDOutboundResponse> {
  const start = Date.now();
  let sessionId: string | undefined;

  try {
    // 1. Get or create session
    const { session, isNew } = await getOrCreateSession(request.sessionId, request.phoneNumber);
    sessionId = session.id;

    // 2. Check rate limit
    const withinLimit = await checkRateLimit(session.id);
    if (!withinLimit) {
      await terminateSession(session.id);
      return buildResponse('Session limit reached.\n\nThank you for using PADP Digital.', false);
    }

    // 3. Parse current input (last segment in accumulated text)
    const input = parseInput(request.text);

    // 4. Idempotency check (duplicate callback)
    if (!isNew && input && await isDuplicateCallback(session.id, input)) {
      handlerLog.info({ sessionId: session.id }, 'Duplicate USSD callback — returning cached state');
      return buildResponse(getMenuText(session.menuState, session.selectedLanguage), true);
    }

    // 5. Handle "0" / empty / "EXIT" universally
    if (input === '0') {
      if (session.menuState === 'MAIN' || session.menuState === '') {
        await terminateSession(session.id);
        return buildResponse('Thank you for using PADP Digital. Goodbye!', false);
      }
      // Go back to MAIN
      await updateSession(session.id, { menuState: 'MAIN', lastInput: input, requestCount: session.requestCount + 1 });
      return buildResponse(getMenuText('MAIN', session.selectedLanguage), true);
    }

    // 6. Route by current menu state
    const response = await routeMenuState(session, input, request.phoneNumber);

    // 7. Update session state
    await updateSession(session.id, {
      menuState: response.nextState ?? session.menuState,
      selectedLanguage: response.nextLang ?? session.selectedLanguage,
      sessionData: response.nextData !== undefined ? response.nextData : (session.sessionData as Record<string, unknown> | null),
      lastInput: input,
      requestCount: session.requestCount + 1,
      ...(response.terminate ? { status: 'TERMINATED' } : {}),
    });

    await logRequest({ sessionId: session.id, providerSessionId: request.sessionId, requestType: session.menuState, menuState: response.nextState, processingStatus: 'SUCCESS', durationMs: Date.now() - start });

    return buildResponse(response.text, !response.terminate);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    handlerLog.error({ sessionId, err: msg }, 'USSD handler error');
    if (sessionId) await logRequest({ sessionId, requestType: 'ERROR', processingStatus: 'FAILED', errorCategory: 'HANDLER_ERROR', durationMs: Date.now() - start });
    return buildResponse('Service error. Please try again later.', false);
  }
}

// ---------------------------------------------------------------------------
// Menu routing
// ---------------------------------------------------------------------------
interface RouteResult {
  text: string;
  nextState?: string;
  nextLang?: string;
  nextData?: Record<string, unknown> | null;
  terminate?: boolean;
}

async function routeMenuState(
  session: { id: string; menuState: string; selectedLanguage: string; requestCount: number; sessionData: unknown },
  input: string,
  callerPhone: string
): Promise<RouteResult> {
  const lang = session.selectedLanguage;
  const data = (session.sessionData ?? {}) as Record<string, unknown>;

  switch (session.menuState) {
    // ---- Main menu ----
    case 'MAIN': {
      if (!input) return { text: getMenuText('MAIN', lang), nextState: 'MAIN' };
      switch (input) {
        case '1': return { text: getMenuText('REGISTER_NAME', lang), nextState: 'REGISTER_NAME' };
        case '2': return { text: getMenuText('FARMER_SERVICES', lang), nextState: 'FARMER_SERVICES' };
        case '3': return { text: getMenuText('FIND_OFFICER_ZONE', lang), nextState: 'FIND_OFFICER_ZONE' };
        case '4': return { text: getMenuText('AGRICULTURAL_INFO', lang), nextState: 'AGRICULTURAL_INFO' };
        case '5': return { text: getMenuText('LANGUAGE', lang), nextState: 'LANGUAGE' };
        default:  return { text: 'Invalid choice.\n\n' + getMenuText('MAIN', lang), nextState: 'MAIN' };
      }
    }

    // ---- Language selection ----
    case 'LANGUAGE': {
      const selectedLang = LANG_MAP[input];
      if (!selectedLang) return { text: 'Invalid choice.\n\n' + getMenuText('LANGUAGE', lang), nextState: 'LANGUAGE' };
      return { text: getMenuText('MAIN', selectedLang), nextState: 'MAIN', nextLang: selectedLang };
    }

    // ---- Farmer services ----
    case 'FARMER_SERVICES': {
      switch (input) {
        case '1':
        case '2': {
          const lookup = await lookupFarmerByPhone(callerPhone);
          if (!lookup.found) return { text: 'No farmer record found for this number.\n\nContact your extension officer.\n\n0. Back', nextState: 'MAIN' };
          if (lookup.count > 1) return { text: 'Multiple records found.\n\nContact your PADP extension officer for assistance.\n\n0. Back', nextState: 'MAIN' };
          const f = lookup.farmer!;
          const statusText = `${f.firstName} ${f.lastName}\nCode: ${f.farmerCode}\nStatus: ${f.verificationStatus}\n\n0. Back`;
          return { text: truncate(statusText), nextState: 'MAIN' };
        }
        case '3': return { text: getMenuText('FIND_OFFICER_ZONE', lang), nextState: 'FIND_OFFICER_ZONE' };
        case '4': return { text: getMenuText('AGRICULTURAL_INFO', lang), nextState: 'AGRICULTURAL_INFO' };
        default:  return { text: 'Invalid.\n\n' + getMenuText('FARMER_SERVICES', lang), nextState: 'FARMER_SERVICES' };
      }
    }

    // ---- Registration ----
    case 'REGISTER_NAME': {
      if (!input || input.trim().length < 2) return { text: 'Name too short. Please enter your full name:', nextState: 'REGISTER_NAME' };
      return { text: 'Enter your zone (or type zone name):\n\n' + (await listZonesShort()).items + '\n\n0. Back', nextState: 'REGISTER_ZONE', nextData: { ...data, fullName: input.trim() } };
    }

    case 'REGISTER_ZONE': {
      if (!input) return { text: 'Enter zone number or name:\n\n0. Back', nextState: 'REGISTER_ZONE' };
      // Try numeric selection
      const idx = parseInt(input, 10);
      let zoneId: string | null = null;
      if (!isNaN(idx)) {
        const allZones = await import('../../config/database').then((m) => m.default.zone.findMany({ where: { isActive: true }, select: { id: true }, orderBy: { name: 'asc' }, skip: idx - 1, take: 1 }));
        zoneId = allZones[0]?.id ?? null;
      }
      return { text: getMenuText('REGISTER_CROP', lang), nextState: 'REGISTER_CROP', nextData: { ...data, zoneId } };
    }

    case 'REGISTER_CROP': {
      return { text: getMenuText('REGISTER_CONFIRM', lang), nextState: 'REGISTER_CONFIRM', nextData: { ...data, mainCrop: input.trim().slice(0, 100) } };
    }

    case 'REGISTER_CONFIRM': {
      if (input === '1') {
        try {
          const result = await createRegistrationRequest({
            sessionId: session.id,
            callerPhone,
            fullName: String(data.fullName ?? ''),
            zoneId: data.zoneId as string | undefined,
            mainCrop: data.mainCrop as string | undefined,
          });
          return {
            text: `Registration received!\n\nRef: ${result.requestRef}\n\nAn officer will review your request.\n\nThank you.`,
            nextState: 'MAIN', nextData: null, terminate: false,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error';
          return { text: `Registration failed.\n${msg.slice(0, 80)}\n\n0. Back`, nextState: 'MAIN', nextData: null };
        }
      }
      if (input === '2') return { text: getMenuText('REGISTER_NAME', lang), nextState: 'REGISTER_NAME', nextData: null };
      return { text: 'Registration cancelled.\n\n' + getMenuText('MAIN', lang), nextState: 'MAIN', nextData: null };
    }

    // ---- Find officer ----
    case 'FIND_OFFICER_ZONE': {
      if (!input) return { text: getMenuText('FIND_OFFICER_ZONE', lang), nextState: 'FIND_OFFICER_ZONE' };
      // Show officers for entered zone name (fuzzy)
      const zone = await import('../../config/database').then((m) => m.default.zone.findFirst({ where: { name: { contains: input, mode: 'insensitive' }, isActive: true }, select: { id: true, name: true } }));
      const text = zone
        ? await findOfficersByArea({ zoneId: zone.id })
        : 'Zone not found. Try a different name.\n\n0. Back';
      return { text: truncate(text + '\n\n0. Back'), nextState: 'MAIN' };
    }

    // ---- Agricultural info ----
    case 'AGRICULTURAL_INFO': {
      switch (input) {
        case '5': {
          const list = await getLatestAdvisories(3);
          return { text: list + '\n\n0. Back', nextState: 'ADVISORY_LIST', nextData: { ...data, advisoryPage: 1 } };
        }
        case '0': return { text: getMenuText('MAIN', lang), nextState: 'MAIN' };
        default:
          return { text: 'Info on this topic:\nConsult your extension officer for detailed guidance.\n\n0. Back', nextState: 'MAIN' };
      }
    }

    case 'ADVISORY_LIST': {
      const idx = parseInt(input, 10);
      if (!isNaN(idx) && idx >= 1 && idx <= 5) {
        const content = await getAdvisoryContent(idx);
        return { text: truncate(content) + '\n\n0. Back', nextState: 'MAIN' };
      }
      return { text: getMenuText('MAIN', lang), nextState: 'MAIN' };
    }

    default:
      return { text: getMenuText('MAIN', lang), nextState: 'MAIN' };
  }
}
