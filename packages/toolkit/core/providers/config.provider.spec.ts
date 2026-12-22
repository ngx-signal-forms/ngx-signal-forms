import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NGX_SIGNAL_FORMS_CONFIG,
  NGX_SIGNAL_FORMS_CONFIG,
} from '../tokens';
import {
  provideNgxSignalFormsConfig,
  provideNgxSignalFormsConfigForComponent,
} from './config.provider';

const createInjectorFromEnvProviders = (
  providers: Parameters<typeof createEnvironmentInjector>[0],
  parent: EnvironmentInjector = TestBed.inject(EnvironmentInjector),
) => createEnvironmentInjector(providers, parent);

describe('provideNgxSignalFormsConfig', () => {
  it('should work with partial config', () => {
    const config = {
      errorSummaryAnnouncesAlone: false,
    };

    const providers = provideNgxSignalFormsConfig(config);
    const injector = createInjectorFromEnvProviders([providers]);

    const resolved = injector.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved.errorSummaryAnnouncesAlone).toBe(false);
    expect(resolved.defaultErrorStrategy).toBe(
      DEFAULT_NGX_SIGNAL_FORMS_CONFIG.defaultErrorStrategy,
    );
  });

  it('should work with empty config', () => {
    const providers = provideNgxSignalFormsConfig({});
    const injector = createInjectorFromEnvProviders([providers]);

    const resolved = injector.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved).toEqual({ ...DEFAULT_NGX_SIGNAL_FORMS_CONFIG });
  });
});

describe('provideNgxSignalFormsConfigForComponent', () => {
  it('should provide configured values', () => {
    const config = {
      errorSummaryAnnouncesAlone: false,
    };

    const providers = provideNgxSignalFormsConfigForComponent(config);
    const injector = createInjectorFromEnvProviders(providers);

    const resolved = injector.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved.errorSummaryAnnouncesAlone).toBe(false);
    expect(resolved.defaultErrorStrategy).toBe(
      DEFAULT_NGX_SIGNAL_FORMS_CONFIG.defaultErrorStrategy,
    );
  });

  it('inherits non-overridden values from the parent injector', () => {
    // Parent scope sets defaultErrorStrategy=immediate.
    const parentEnv = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({ defaultErrorStrategy: 'immediate' }),
    ]);

    // Component-level override only changes errorSummaryAnnouncesAlone. The parent
    // `defaultErrorStrategy` MUST bubble down — matches the factory+skipSelf
    // pattern in `provideNgxSignalFormControlPresetsForComponent`.
    const childProviders = provideNgxSignalFormsConfigForComponent({
      errorSummaryAnnouncesAlone: false,
    });
    const childInjector = createInjectorFromEnvProviders(
      childProviders,
      parentEnv,
    );

    const resolved = childInjector.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved.errorSummaryAnnouncesAlone).toBe(false);
    expect(resolved.defaultErrorStrategy).toBe('immediate');
    expect(resolved.defaultFormFieldAppearance).toBe(
      DEFAULT_NGX_SIGNAL_FORMS_CONFIG.defaultFormFieldAppearance,
    );
  });

  it('env-level provider also inherits from parent env', () => {
    const parentEnv = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({ requiredMarker: ' (required)' }),
    ]);

    const childEnv = createInjectorFromEnvProviders(
      [provideNgxSignalFormsConfig({ errorSummaryAnnouncesAlone: false })],
      parentEnv,
    );

    const resolved = childEnv.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved.errorSummaryAnnouncesAlone).toBe(false);
    expect(resolved.requiredMarker).toBe(' (required)');
  });

  it('preserves empty-string requiredMarker override against parent value', () => {
    // Guards the `??`-based merge in `createConfigFactory`: with `||` an
    // explicit `requiredMarker: ''` would silently fall through to the
    // parent's marker. `??` must short-circuit on empty string and drop the
    // visible marker in the child scope.
    const parentEnv = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({ requiredMarker: ' *' }),
    ]);

    const childProviders = provideNgxSignalFormsConfigForComponent({
      requiredMarker: '',
    });
    const childInjector = createInjectorFromEnvProviders(
      childProviders,
      parentEnv,
    );

    const resolved = childInjector.get(NGX_SIGNAL_FORMS_CONFIG);
    expect(resolved.requiredMarker).toBe('');
  });

  it('keeps errorSummaryAnnouncesAlone: false instead of falling back to the true default (issue #522 opt-out)', () => {
    // The opt-out is a falsy value. A `||`-based merge would drop it and
    // silently keep field errors quiet on submit for a consumer who asked
    // for the old behaviour.
    const defaults = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({}),
    ]);
    expect(
      defaults.get(NGX_SIGNAL_FORMS_CONFIG).errorSummaryAnnouncesAlone,
    ).toBe(true);

    const optedOut = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({ errorSummaryAnnouncesAlone: false }),
    ]);
    expect(
      optedOut.get(NGX_SIGNAL_FORMS_CONFIG).errorSummaryAnnouncesAlone,
    ).toBe(false);
  });

  it('defaults hideHintOnError to false and honors an explicit true override (issue #521)', () => {
    const defaults = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({}),
    ]);
    expect(defaults.get(NGX_SIGNAL_FORMS_CONFIG).hideHintOnError).toBe(false);

    const optedIn = createInjectorFromEnvProviders([
      provideNgxSignalFormsConfig({ hideHintOnError: true }),
    ]);
    expect(optedIn.get(NGX_SIGNAL_FORMS_CONFIG).hideHintOnError).toBe(true);
  });
});
