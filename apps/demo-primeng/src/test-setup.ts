import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import '@analogjs/vitest-angular/setup-serializers';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
// The guard is test-only and no toolkit entry point exports it.
// oxlint-disable-next-line @nx/enforce-module-boundaries
import {
  allowConsole,
  installConsoleGuard,
} from '../../../packages/toolkit/core/utilities/testing/console-guard';

installConsoleGuard();
// PrimeNG logs this once per page load, in whichever test renders first.
beforeEach(() => {
  allowConsole('warn', 'PrimeUI license is not configured');
});
setupTestBed();
