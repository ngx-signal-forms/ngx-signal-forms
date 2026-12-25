import { installConsoleGuard } from './core/utilities/testing/console-guard';

// No TestBed here. These specs render through `@angular/platform-server`,
// which creates its own platform for each render.
installConsoleGuard();
