import { email, required, schema, validate } from '@angular/forms/signals';
import type { GlobalConfigModel } from './global-configuration.model';

/**
 * Validation schema for global configuration example
 */
export const globalConfigSchema = schema<GlobalConfigModel>((path) => {
  // Email validation — no explicit message so the component-scoped
  // provideErrorMessages() registry override is visible in the demo.
  required(path.userEmail);
  email(path.userEmail, { message: 'Enter a valid email address' });

  // Phone validation (US format)
  required(path.userPhone, { message: 'Phone number is required' });
  validate(path.userPhone, (ctx) => {
    const value = ctx.value();
    if (value.trim() && !/^\d{3}-\d{3}-\d{4}$/u.test(value)) {
      return {
        kind: 'invalid-phone',
        message: 'Phone must be in format: 123-456-7890',
      };
    }
    return null;
  });

  // Website validation (optional but must be valid)
  validate(path.userWebsite, (ctx) => {
    const value = ctx.value();
    if (value.trim() && !/^[Hh][Tt]{2}[Pp][Ss]?:\/\/.+\..+/u.test(value)) {
      return {
        kind: 'invalid-url',
        message: 'Website must be a valid URL',
      };
    }
    return null;
  });

  // Accept terms validation
  validate(path.acceptTerms, (ctx) => {
    if (!ctx.value()) {
      return {
        kind: 'accept-terms',
        message: 'You must accept the terms of service',
      };
    }
    return null;
  });
});
