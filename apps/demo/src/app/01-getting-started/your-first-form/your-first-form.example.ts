import { defineExample } from '../../examples/define-example';

export const yourFirstForm = defineExample({
  path: '/getting-started/your-first-form',
  title: 'Your First Form',
  loadForm: () =>
    import('./your-first-form.form').then((m) => m.YourFirstFormComponent),
  fieldTree: (form) => form.contactForm,
  controls: { errorMode: { default: 'on-touch' } },
  content: {
    purpose:
      'A contact form that shows its errors at the right time, with the ARIA attributes set for you.',
    why: [
      'Angular Signal Forms owns the form state and the validation. It does not decide when a reader sees an error, or connect that error to its input.',
      'This form adds both with the toolkit, and you keep your own HTML, labels and layout.',
    ],
    features: [
      {
        feature: 'formContext',
        use: 'Gives every field in the form one shared error strategy.',
      },
      {
        feature: 'autoAria',
        use: 'Sets `aria-invalid`, `aria-required` and `aria-describedby` on each control.',
      },
      {
        feature: 'fieldError',
        use: 'Renders the messages of one field below its input.',
      },
      {
        feature: 'errorStrategy',
        use: 'Chooses when errors appear: immediately, on touch or on submit.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the first invalid field after a failed submit.',
      },
    ],
    tryThis: [
      {
        action: 'Click the Name field, then press Tab.',
        watchFor: '"Name is required" appears below the field.',
      },
      {
        action: 'Type "A" in Name, then press Tab.',
        watchFor: '"Name must be at least 2 characters" appears.',
      },
      {
        action: 'Type "test" in Email, then press Tab.',
        watchFor: '"Enter a valid email address" appears.',
      },
      {
        action: 'Press Reset, then Send Message.',
        watchFor: 'All errors show at once, and focus moves to Name.',
      },
    ],
    howItsUsed: [
      {
        feature: 'formContext',
        where: 'On the `<form>` element, next to `[formRoot]`.',
      },
      {
        feature: 'fieldError',
        where: 'Below each input, bound to the same field.',
      },
      {
        feature: 'autoAria',
        where:
          'On each control with `[formField]`. The template has no ARIA bindings.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the `submission` options of `form()`, as `onInvalid`.',
      },
    ],
  },
});
