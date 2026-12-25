import { computed, Signal } from '@angular/core';

import {
  calculateAge,
  Destination,
  isPassportExpired,
  isPassportValidForDeparture,
  lastDepartureDate,
  tryPlainDate,
  Traveler,
} from '../schemas/wizard.schemas';

type ReadonlyRequirement = Readonly<
  Destination['activities'][number]['requirements'][number]
>;
type ReadonlyActivity = Readonly<
  Omit<Destination['activities'][number], 'requirements'>
> & {
  readonly requirements: readonly ReadonlyRequirement[];
};
type ReadonlyDestination = Readonly<Omit<Destination, 'activities'>> & {
  readonly activities: readonly ReadonlyActivity[];
};
type ReadonlyTraveler = Readonly<Traveler>;

// ══════════════════════════════════════════════════════════════════════════════
// DISPLAY DATA TYPES
// ══════════════════════════════════════════════════════════════════════════════

export type ActivityDisplayData = {
  name: string;
  date: string;
  duration: string;
  cost: string;
  requirementCount: number;
};

export type DestinationDisplayData = {
  name: string;
  dates: string;
  accommodation: string;
  activityCount: number;
  activities: ActivityDisplayData[];
};

export type PassportStatus = 'valid' | 'expired' | 'too-close' | 'none';

export type TravelerDisplayData = {
  fullName: string;
  email: string;
  nationality: string;
  age: number | null;
  hasPassport: boolean;
  passportStatus: PassportStatus;
  passportValid: boolean;
};

export type ReviewStepForm = {
  travelerDisplay: Signal<TravelerDisplayData>;
  destinationsDisplay: Signal<DestinationDisplayData[]>;
  totalActivities: Signal<number>;
  totalRequirements: Signal<number>;
  dateRange: Signal<string>;
};

// ══════════════════════════════════════════════════════════════════════════════
// UTILITIES
// ══════════════════════════════════════════════════════════════════════════════

/** A draft can hold a malformed date, so the review shows a label for it. */
function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return (
    tryPlainDate(value)?.toLocaleString('en-US', options) ?? 'Invalid date'
  );
}

function formatDateRange(start: string, end: string): string {
  if (!start || !end) return 'Dates not set';
  const startDate = formatDate(start, { month: 'short', day: 'numeric' });
  const endDate = formatDate(end, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startDate} - ${endDate}`;
}

function getPassportStatus(
  expiry: string,
  lastDeparture: string | null,
): PassportStatus {
  if (!expiry) return 'none';
  if (isPassportExpired(expiry)) return 'expired';
  return isPassportValidForDeparture(expiry, lastDeparture)
    ? 'valid'
    : 'too-close';
}

/**
 * Creates a read-only review form that computes display data from trip summary.
 */
export function createReviewStepForm(
  traveler: Signal<ReadonlyTraveler>,
  destinations: Signal<readonly ReadonlyDestination[]>,
): ReviewStepForm {
  const travelerDisplay = computed<TravelerDisplayData>(() => {
    const t = traveler();
    const age = t.dateOfBirth ? calculateAge(t.dateOfBirth) : null;

    const passportStatus = getPassportStatus(
      t.passportExpiry,
      lastDepartureDate(destinations()),
    );

    return {
      fullName: `${t.firstName} ${t.lastName}`.trim() || 'Not provided',
      email: t.email || 'Not provided',
      nationality: t.nationality || 'Not provided',
      age,
      hasPassport: Boolean(t.passportNumber),
      passportStatus,
      passportValid: passportStatus === 'valid',
    };
  });

  const destinationsDisplay = computed<DestinationDisplayData[]>(() =>
    destinations().map((d: ReadonlyDestination) => ({
      name:
        d.city && d.country ? `${d.city}, ${d.country}` : 'Unnamed destination',
      dates: formatDateRange(d.arrivalDate, d.departureDate),
      accommodation: d.accommodation || 'Not specified',
      activityCount: d.activities.length,
      activities: d.activities.map((a: ReadonlyActivity) => ({
        name: a.name || 'Unnamed activity',
        date: a.date
          ? formatDate(a.date, { month: 'short', day: 'numeric' })
          : 'No date',
        duration: a.duration ? `${a.duration} hours` : 'Not specified',
        cost: (a.cost ?? 0) > 0 ? `$${a.cost}` : 'Free',
        requirementCount: a.requirements.length,
      })),
    })),
  );

  const totalActivities = computed(() =>
    destinations().reduce(
      (sum, d: ReadonlyDestination) => sum + d.activities.length,
      0,
    ),
  );

  const totalRequirements = computed(() =>
    destinations().reduce(
      (sum, d: ReadonlyDestination) =>
        sum +
        d.activities.reduce(
          (aSum, a: ReadonlyActivity) => aSum + a.requirements.length,
          0,
        ),
      0,
    ),
  );

  const dateRange = computed(() => {
    const dests = destinations();
    if (dests.length === 0) return 'No destinations';

    const arrivals = dests
      .map((d: ReadonlyDestination) => d.arrivalDate)
      .filter(Boolean)
      .slice();
    const departures = dests
      .map((d: ReadonlyDestination) => d.departureDate)
      .filter(Boolean)
      .slice();

    arrivals.sort();
    departures.sort();

    const firstArrival = arrivals[0];
    const lastDeparture = departures.at(-1);
    if (firstArrival === undefined || lastDeparture === undefined) {
      return 'Dates incomplete';
    }

    return formatDateRange(firstArrival, lastDeparture);
  });

  return {
    travelerDisplay,
    destinationsDisplay,
    totalActivities,
    totalRequirements,
    dateRange,
  };
}
