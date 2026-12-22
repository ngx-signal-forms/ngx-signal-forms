import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import '@analogjs/vitest-angular/setup-serializers';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import '@testing-library/jest-dom/vitest';
// The guard is test-only and no toolkit entry point exports it.
// oxlint-disable-next-line @nx/enforce-module-boundaries
import { installConsoleGuard } from '../../../packages/toolkit/core/utilities/testing/console-guard';

installConsoleGuard();
setupTestBed();
