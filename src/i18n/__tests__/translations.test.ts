import { describe, expect, it } from 'vitest';
import { resolveDonateUrl } from '../../config/appConfig';
import { TRANSLATIONS } from '../translations';

describe('i18n translations parity', () => {
  it('provides full UK and EN translations across every section', () => {
    const ukSections = Object.keys(TRANSLATIONS.uk).sort();
    const enSections = Object.keys(TRANSLATIONS.en).sort();
    expect(enSections).toEqual(ukSections);

    for (const section of ukSections) {
      const ukVal = TRANSLATIONS.uk[section as keyof typeof TRANSLATIONS.uk];
      const enVal = TRANSLATIONS.en[section as keyof typeof TRANSLATIONS.en];
      if (typeof ukVal === 'object' && ukVal !== null) {
        expect(Object.keys(enVal as object).sort()).toEqual(Object.keys(ukVal).sort());
      } else {
        expect(typeof enVal).toBe(typeof ukVal);
      }
    }

    expect(TRANSLATIONS.en.dropzone.presets['accord-2013-verified'].subtitle).toBe(
      '2013–2015 (8" i-MID)',
    );
    expect(TRANSLATIONS.en.dropzone.presets['accord-2016-display'].subtitle).toBe(
      '2016–2017 (7" i-MID)',
    );
  });

  it('resolves language-specific donate URLs and respects overrides cleanly', () => {
    expect(resolveDonateUrl('uk', {})).toBe('https://www.privat24.ua/send/ldgw9');
    expect(resolveDonateUrl('en', {})).toBe('https://donatello.to/accordcover');
    expect(resolveDonateUrl('uk', { VITE_DONATE_URL_UK: '' })).toBeNull();
    expect(resolveDonateUrl('en', { VITE_DONATE_URL_EN: '' })).toBeNull();
    expect(
      resolveDonateUrl('uk', {
        VITE_DONATE_URL_UK: 'https://privat.example/uk',
        VITE_DONATE_URL_EN: 'https://donatello.example/en',
      }),
    ).toBe('https://privat.example/uk');
    expect(
      resolveDonateUrl('en', {
        VITE_DONATE_URL_UK: 'https://privat.example/uk',
        VITE_DONATE_URL_EN: 'https://donatello.example/en',
      }),
    ).toBe('https://donatello.example/en');
  });
});
