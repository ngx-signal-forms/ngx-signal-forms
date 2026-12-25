/// <reference types="@testing-library/jest-dom/vitest" />

import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import '@analogjs/vitest-angular/setup-serializers';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import { installConsoleGuard } from './core/utilities/testing/console-guard';

// Specs that use the jest-dom matchers import `@testing-library/jest-dom/vitest`
// themselves. Vitest evaluates setup imports again for every spec file, and
// most jsdom specs do not use these matchers. The type reference above costs
// nothing at run time. It stays here because these types must load before the
// ones from `@vitest/browser`, which otherwise replace some matcher signatures.

installConsoleGuard();
setupTestBed();
