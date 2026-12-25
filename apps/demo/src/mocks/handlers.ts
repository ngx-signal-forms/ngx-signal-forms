import { http, HttpResponse } from 'msw/http';
import { delay } from 'msw/utils/delay';

import {
  AUTOSAVE_ENDPOINT,
  AUTOSAVE_FAILURE_MARKER,
} from '../app/05-advanced/autosave/autosave.api';
import type { WizardDraft } from '../app/05-advanced/advanced-wizard/schemas/wizard.schemas';

// ══════════════════════════════════════════════════════════════════════════════
// IN-MEMORY STORAGE (simulates database)
// ══════════════════════════════════════════════════════════════════════════════

type DraftData = WizardDraft;

interface StoredDraft extends DraftData {
  draftId: string;
  savedAt: string;
}

interface StoredBooking {
  bookingId: string;
  confirmationNumber: string;
  status: 'confirmed' | 'pending';
  trip: DraftData;
  createdAt: string;
}

// MSW runs in the page, so module memory is gone after a reload. Keep the
// drafts in `sessionStorage`, the way a real server would keep them, so the
// wizard can resume one after a reload.
const DRAFTS_STORAGE_KEY = 'ngx-demo:mock-wizard-drafts';
const drafts = readStoredDrafts();

// `main.ts` awaits this module before it starts Angular. A bad stored value
// must not stop the demo, so it only costs the stored drafts.
function readStoredDrafts(): Map<string, StoredDraft> {
  try {
    return new Map(
      // Only `persistDrafts` writes this key. A value that is not a list of
      // entries makes `new Map` throw, and the `catch` drops it.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      JSON.parse(sessionStorage.getItem(DRAFTS_STORAGE_KEY) ?? '[]') as [
        string,
        StoredDraft,
      ][],
    );
  } catch {
    return new Map();
  }
}

function persistDrafts(): void {
  sessionStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify([...drafts]));
}

const bookings = new Map<string, StoredBooking>();

// ══════════════════════════════════════════════════════════════════════════════
// UTILITIES
// ══════════════════════════════════════════════════════════════════════════════

function generateId(): string {
  return crypto.randomUUID();
}

function generateConfirmationNumber(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'TRV-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// ══════════════════════════════════════════════════════════════════════════════
// ASYNC VALIDATION DEMO HANDLERS
// ══════════════════════════════════════════════════════════════════════════════

export const asyncValidationHandlers = [
  http.get<{ username: string }>(
    `${import.meta.env.BASE_URL}fake-api/check-user/:username`,
    async ({ params }) => {
      await delay(450);

      const { username } = params;

      return HttpResponse.json({
        username,
        available: username.toLowerCase() !== 'admin',
      });
    },
  ),
];

// ══════════════════════════════════════════════════════════════════════════════
// AUTOSAVE DEMO HANDLERS
// ══════════════════════════════════════════════════════════════════════════════

interface AutosaveProfilePatch {
  displayName?: string;
  bio?: string;
}

export const autosaveHandlers = [
  http.patch<Record<string, never>, AutosaveProfilePatch>(
    AUTOSAVE_ENDPOINT,
    async ({ request }) => {
      await delay(400);

      const patch = await request.json();

      // Demo-only failure trigger: a bio containing the failure marker always
      // rejects, so the failure + retry path is reachable without waiting on a
      // real error.
      if (patch.bio?.includes(AUTOSAVE_FAILURE_MARKER)) {
        return HttpResponse.json(
          { error: 'Could not persist this change.' },
          { status: 500 },
        );
      }

      return HttpResponse.json({ savedAt: new Date().toISOString() });
    },
  ),
];

// ══════════════════════════════════════════════════════════════════════════════
// WIZARD API HANDLERS
// ══════════════════════════════════════════════════════════════════════════════

export const wizardHandlers = [
  // Create new draft
  http.post<Record<string, never>, DraftData>(
    '/api/wizard/draft',
    async ({ request }) => {
      await delay(300); // Simulate network latency

      const data = await request.json();
      const draftId = generateId();
      const savedAt = new Date().toISOString();

      const draft: StoredDraft = {
        ...data,
        draftId,
        savedAt,
      };

      drafts.set(draftId, draft);
      persistDrafts();

      console.log('[MSW] Created draft:', draftId);

      return HttpResponse.json({
        draftId,
        savedAt,
      });
    },
  ),

  // Update existing draft
  http.put<{ draftId: string }, DraftData>(
    '/api/wizard/draft/:draftId',
    async ({ params, request }) => {
      await delay(200);

      const { draftId } = params;
      const data = await request.json();

      if (!drafts.has(draftId)) {
        return HttpResponse.json({ error: 'Draft not found' }, { status: 404 });
      }

      const savedAt = new Date().toISOString();
      const draft: StoredDraft = {
        ...data,
        draftId,
        savedAt,
      };

      drafts.set(draftId, draft);
      persistDrafts();

      console.log('[MSW] Updated draft:', draftId);

      return HttpResponse.json({
        draftId,
        savedAt,
      });
    },
  ),

  // Load draft
  http.get<{ draftId: string }>(
    '/api/wizard/draft/:draftId',
    async ({ params }) => {
      await delay(200);

      const { draftId } = params;
      const draft = drafts.get(draftId);

      if (!draft) {
        return HttpResponse.json({ error: 'Draft not found' }, { status: 404 });
      }

      console.log('[MSW] Loaded draft:', draftId);

      return HttpResponse.json({
        traveler: draft.traveler,
        destinations: draft.destinations,
        inProgress: draft.inProgress,
      });
    },
  ),

  // Delete draft
  http.delete<{ draftId: string }>(
    '/api/wizard/draft/:draftId',
    async ({ params }) => {
      await delay(100);

      const { draftId } = params;

      if (!drafts.has(draftId)) {
        return HttpResponse.json({ error: 'Draft not found' }, { status: 404 });
      }

      drafts.delete(draftId);
      persistDrafts();

      console.log('[MSW] Deleted draft:', draftId);

      return HttpResponse.json({ success: true });
    },
  ),

  // Submit booking
  http.post<Record<string, never>, DraftData>(
    '/api/wizard/booking',
    async ({ request }) => {
      await delay(500); // Simulate longer processing time

      const trip = await request.json();

      // Basic validation
      if (!trip.traveler.firstName || trip.destinations.length === 0) {
        return HttpResponse.json(
          { error: 'Invalid booking data' },
          { status: 400 },
        );
      }

      const bookingId = generateId();
      const confirmationNumber = generateConfirmationNumber();

      const booking: StoredBooking = {
        bookingId,
        confirmationNumber,
        status: 'confirmed',
        trip,
        createdAt: new Date().toISOString(),
      };

      bookings.set(bookingId, booking);

      console.log('[MSW] Created booking:', confirmationNumber);

      return HttpResponse.json({
        bookingId,
        confirmationNumber,
        status: 'confirmed',
      });
    },
  ),

  // Get booking status
  http.get<{ bookingId: string }>(
    '/api/wizard/booking/:bookingId',
    async ({ params }) => {
      await delay(150);

      const { bookingId } = params;
      const booking = bookings.get(bookingId);

      if (!booking) {
        return HttpResponse.json(
          { error: 'Booking not found' },
          { status: 404 },
        );
      }

      return HttpResponse.json(booking);
    },
  ),

  // List user's drafts (for demo purposes)
  http.get('/api/wizard/drafts', async () => {
    await delay(200);

    const draftList = Array.from(drafts.values()).map((draft) => ({
      draftId: draft.draftId,
      savedAt: draft.savedAt,
      travelerName:
        `${draft.traveler.firstName} ${draft.traveler.lastName}`.trim() ||
        'Unnamed',
      destinationCount: draft.destinations.length,
    }));

    return HttpResponse.json(draftList);
  }),
];

// ══════════════════════════════════════════════════════════════════════════════
// EXPORT ALL HANDLERS
// ══════════════════════════════════════════════════════════════════════════════

export const handlers = [
  ...asyncValidationHandlers,
  ...autosaveHandlers,
  ...wizardHandlers,
];
