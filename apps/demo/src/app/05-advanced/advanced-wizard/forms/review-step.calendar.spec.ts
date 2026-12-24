import { signal } from '@angular/core';
import { Temporal } from 'temporal-polyfill';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createEmptyActivity,
  createEmptyDestination,
  createEmptyTraveler,
} from '../schemas/wizard.schemas';
import { createReviewStepForm } from './review-step.form';

describe('review step calendar dates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Temporal.Now, 'plainDateISO').mockImplementation(() => {
      const now = new Date();
      return Temporal.PlainDate.from({
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        day: now.getDate(),
      });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('shows a date-only value as the calendar day the user entered', () => {
    const destination = {
      ...createEmptyDestination(),
      country: 'Japan',
      city: 'Tokyo',
      arrivalDate: '2031-03-01',
      departureDate: '2031-03-05',
      activities: [
        { ...createEmptyActivity(), name: 'Temple tour', date: '2031-03-02' },
      ],
    };

    const form = createReviewStepForm(
      signal(createEmptyTraveler()),
      signal([destination]),
    );

    expect(form.dateRange()).toBe('Mar 1 - Mar 5, 2031');
    expect(form.destinationsDisplay()[0]?.dates).toBe('Mar 1 - Mar 5, 2031');
    expect(form.destinationsDisplay()[0]?.activities[0]?.date).toBe('Mar 2');
  });

  it('counts the new age from the birthday, not from the day before', () => {
    const traveler = { ...createEmptyTraveler(), dateOfBirth: '2012-06-15' };
    const ageOn = (day: number) => {
      vi.setSystemTime(new Date(2030, 5, day, 12));
      return createReviewStepForm(
        signal(traveler),
        signal([]),
      ).travelerDisplay().age;
    };

    expect(ageOn(14)).toBe(17);
    expect(ageOn(15)).toBe(18);
  });
});
