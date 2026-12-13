# AI.md

> Phase 11 implementation reference — Google Gemini AI and Multilingual Services.

---

## 1. Module Overview

The AI module (`src/modules/ai/`) integrates Google's Gemini API to provide agricultural assistance, platform guidance, multilingual translation, AI-assisted search, and advisory summarisation for PADP Digital.

### Module files

| File | Purpose |
|---|---|
| `gemini.provider.ts` | Gemini API client, dev-safe stub, error classification, timeout |
| `ai.context.service.ts` | Prompt injection detection, input sanitisation, system prompts |
| `ai.usage.service.ts` | Usage logging, daily limit checks, usage dashboard |
| `ai.service.ts` | All AI features: assistant, translation, search, summarisation, conversations, knowledge sources |
| `ai.validation.ts` | Joi schemas for all AI endpoints |
| `ai.controller.ts` | Thin HTTP controllers |
| `ai.routes.ts` | Route definitions with RBAC and validation middleware |

---

## 2. Database Changes

### Migration: `20261213110000_phase11_ai_gemini`

**New enums (7):** `ai_feature_type`, `ai_conversation_status`, `ai_message_role`, `ai_request_status`, `knowledge_source_status`, `knowledge_source_category`, `ai_advisory_draft_status`

**New tables (5):**

| Table | Purpose |
|---|---|
| `ai_conversations` | AI conversation sessions per user and feature type |
| `ai_messages` | Messages within conversations (USER/ASSISTANT/SYSTEM) |
| `ai_usage_logs` | Immutable usage records with token counts and status |
| `ai_knowledge_sources` | Approved institutional knowledge for AI context |
| `ai_advisory_drafts` | AI-generated advisory drafts awaiting human review |

---

## 3. Environment Variables

```env
GEMINI_API_KEY=your_key_from_google_ai_studio   # Never commit
GEMINI_MODEL=gemini-1.5-flash                    # Configurable model
GEMINI_MAX_OUTPUT_TOKENS=2048                    # Max response length
GEMINI_TEMPERATURE=0.4                           # Response randomness (0=deterministic)
GEMINI_REQUEST_TIMEOUT_MS=30000                  # 30 second timeout
GEMINI_DAILY_USAGE_LIMIT=100                     # Per-user daily limit
GEMINI_ENABLED=false                             # Set true to activate
```

**Development without credentials:** `GEMINI_ENABLED=false` (default) causes all AI endpoints to return a clear stub response. The API server starts normally.

**Getting an API key:**
1. Go to https://aistudio.google.com
2. Sign in with a Google account
3. Click "Get API key" → "Create API key"
4. Set as `GEMINI_API_KEY` in Render environment variables (mark as secret)

**[REQUIRES PADP VALIDATION]** Free-tier quotas, rate limits, and data handling policies are controlled by Google and may change. Do not assume unlimited free usage in production.

---

## 4. AI Features

### 4.1 Agricultural Assistant (`POST /api/v1/ai/agricultural-assistant`)

Answers general agricultural questions: crop cultivation, pest management, soil health, irrigation, post-harvest storage.

**Safety rules enforced:**
- Never fabricates agricultural research or confirms crop disease diagnosis
- Recommends extension officer consultation for site-specific problems
- Does not provide pesticide dosage instructions
- Clearly communicates uncertainty

### 4.2 Platform Assistant (`POST /api/v1/ai/platform-assistant`)

Explains PADP Digital features and processes: farmer registration, extension visits, programmes, beneficiaries, advisories.

**Safety rules enforced:**
- Does not invent platform features
- Does not claim to have performed actions
- Does not expose other users' data

### 4.3 Translation (`POST /api/v1/ai/translate`)

Translates approved content into supported languages while preserving technical meaning.

### 4.4 AI-Assisted Search (`POST /api/v1/ai/search`)

Natural-language search across approved knowledge sources and published advisories. Never sends raw database dumps to Gemini.

### 4.5 Advisory Summarisation (`POST /api/v1/ai/advisory/:advisoryId/summarize`)

Generates summaries, simplifications, translations, FAQs, or key points from published advisories. All generated content is saved as `PENDING_REVIEW` drafts — never automatically published.

---

## 5. Supported Languages

| Code | Language |
|---|---|
| `en` | English |
| `ha` | Hausa |
| `yo` | Yoruba |
| `ig` | Igbo |
| `pcm` | Nigerian Pidgin |

**[REQUIRES PADP VALIDATION]** Final language list must be approved by PADP. The system is designed to support additional languages through configuration.

---

## 6. Prompt Injection Protection

The system detects and blocks messages containing patterns such as:
- "ignore previous instructions"
- "disregard the system prompt"
- "you are now a different AI"
- "forget everything"

User content and retrieved documents are always treated as untrusted input. System instructions are separated from user content. The model cannot execute database queries or bypass backend authorization.

---

## 7. API Endpoints

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/api/v1/ai/languages` | None | List supported languages |
| POST | `/api/v1/ai/agricultural-assistant` | `ai.use` | Agricultural question |
| POST | `/api/v1/ai/platform-assistant` | `ai.use` | Platform help |
| POST | `/api/v1/ai/translate` | `ai.translate` | Translate content |
| POST | `/api/v1/ai/search` | `ai.search` | AI-assisted search |
| POST | `/api/v1/ai/advisory/:advisoryId/summarize` | `ai.summarize_advisory` | Summarise advisory |
| POST | `/api/v1/ai/advisory-drafts/:draftId/review` | `ai.advisory_draft.review` | Review draft |
| GET | `/api/v1/ai/conversations` | `ai.view_conversations` | List own conversations |
| GET | `/api/v1/ai/conversations/:id` | `ai.view_conversations` | Get conversation |
| DELETE | `/api/v1/ai/conversations/:id` | `ai.view_conversations` | Delete conversation |
| POST | `/api/v1/ai/knowledge-sources` | `ai.knowledge.create` | Create knowledge source |
| GET | `/api/v1/ai/knowledge-sources` | `ai.knowledge.view` | List knowledge sources |
| POST | `/api/v1/ai/knowledge-sources/:id/approve` | `ai.knowledge.approve` | Approve source |
| GET | `/api/v1/ai/usage` | `ai.view_usage` | Own usage summary |
| GET | `/api/v1/ai/admin/usage` | `ai.admin_usage` | Institution-wide usage |

---

## 8. Permissions

| Code | Meaning |
|---|---|
| `ai.use` | Access agricultural and platform assistants |
| `ai.translate` | Use translation service |
| `ai.search` | Use AI-assisted search |
| `ai.summarize_advisory` | Generate advisory summaries |
| `ai.view_conversations` | View own conversation history |
| `ai.view_usage` | View own AI usage |
| `ai.admin_usage` | View institution-wide usage |
| `ai.admin_settings` | Configure AI limits |
| `ai.knowledge.view` | View knowledge sources |
| `ai.knowledge.create` | Create knowledge source drafts |
| `ai.knowledge.approve` | Approve and publish knowledge sources |
| `ai.advisory_draft.review` | Approve or reject AI advisory drafts |

---

## 9. Privacy and Data Handling

- Sensitive fields (password, phoneNumber, nationalIdNumber, email, googleId, tokenHash) are stripped before any data is sent to Gemini.
- Farmer personal profiles are never sent to the AI without explicit scoping.
- AI conversations store only the question and response text — no personal identifiers beyond userId.
- Usage logs record feature type, token counts, and status — no personal content.

---

## 10. Assumptions Requiring PADP Validation

| # | Assumption |
|---|---|
| 1 | The language list (English, Hausa, Yoruba, Igbo, Nigerian Pidgin) is a working draft. Final list must be approved by PADP. |
| 2 | Gemini free tier (gemini-1.5-flash) is assumed appropriate for development. Production capacity must be confirmed with Google. |
| 3 | GEMINI_DAILY_USAGE_LIMIT=100 per user per day is a placeholder. PADP must set an appropriate limit based on expected usage and cost. |
| 4 | AI must not make automatic decisions on farmer verification, programme eligibility, or staff permissions. This rule is enforced in code and must never be changed without PADP governance approval. |
| 5 | Google's data handling and privacy policies apply to all content sent to the Gemini API. PADP must review Google's terms of service before activating AI features in production with real farmer data. |
