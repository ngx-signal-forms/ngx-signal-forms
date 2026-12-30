import { Component } from '@angular/core';
import { ProfileFormComponent } from './profile-form/profile-form';

/**
 * Root component for the PrimeNG reference demo.
 *
 * Hosts a single representative form (text + select + checkbox + warnings)
 * built on top of `PrimeFormFieldComponent`. The shell adds only the page title
 * above that form. Every toolkit-relevant moving part lives inside
 * `<demo-primeng-profile-form>`; see `apps/demo-primeng/README.md`.
 */
@Component({
  selector: 'ngx-root',

  imports: [ProfileFormComponent],
  template: `
    <main class="shell">
      <header class="shell__header">
        <h1 class="shell__title">PrimeNG profile form</h1>
        <p class="shell__lede">
          Validation, hints and warnings from
          <span class="shell__package">ngx-signal-forms</span>.
        </p>
      </header>

      <demo-primeng-profile-form />
    </main>
  `,
})
export class AppComponent {}
