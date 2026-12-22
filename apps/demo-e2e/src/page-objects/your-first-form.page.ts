import { DEMO_PATHS } from '@ngx-signal-forms/demo-shared';
import { Locator, Page } from '@playwright/test';
import { ErrorStrategyFormPage } from './base-form.page';
/**
 * Page Object for "Your First Form with Toolkit" demo
 * Route: /getting-started/your-first-form
 */
export class YourFirstFormPage extends ErrorStrategyFormPage {
  /// Form field locators
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly messageInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = this.getInputById('contact-name');
    this.emailInput = this.getInputById('contact-email');
    this.messageInput = this.getTextareaById('contact-message');
    this.submitButton = this.getSubmitButton(/Send Message/iu);
  }

  async goto(): Promise<void> {
    await this.gotoRoute(DEMO_PATHS.yourFirstForm);
  }

  /**
   * Fill the form with valid data
   */
  async fillValidData(data?: {
    name?: string;
    email?: string;
    message?: string;
  }): Promise<void> {
    const defaults = {
      name: 'John Doe',
      email: 'john@example.com',
      message: 'Test message',
    };

    const formData = { ...defaults, ...data };

    await this.nameInput.fill(formData.name);
    await this.emailInput.fill(formData.email);
    await this.messageInput.fill(formData.message);
  }

  /**
   * Submit the form
   */
  async submit(): Promise<void> {
    await this.submitButton.click();
  }
}
