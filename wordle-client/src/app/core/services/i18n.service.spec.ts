import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let service: I18nService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(I18nService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should provide English keyboard layout by default', () => {
    const layout = service.keyboardLayout();
    expect(layout.language).toBe('en');
    expect(layout.rows[0]).toContain('Q');
    expect(layout.letterPattern.test('A')).toBe(true);
    expect(layout.letterPattern.test('1')).toBe(false);
  });

  it('should switch to Bulgarian translations and 30-letter Cyrillic keyboard layout', () => {
    service.setLanguage('bg');
    const layout = service.keyboardLayout();
    expect(service.language()).toBe('bg');
    expect(layout.language).toBe('bg');
    expect(layout.rows.flat().length).toBe(30);
    expect(layout.letterPattern.test('Я')).toBe(true);
    expect(layout.letterPattern.test('A')).toBe(false);
    expect(
      service.translateError(
        { error: { errorCode: 'WORD_NOT_IN_DICTIONARY', message: 'Not in word list.' } },
        'Fallback'
      )
    ).toBe('Няма такава дума в речника.');
  });

  it('should translate backend errorCode when message is missing and prefer explicit server message', () => {
    expect(service.translateError({ error: { errorCode: 'WORD_NOT_IN_DICTIONARY' } }, 'Fallback'))
      .toBe('Not in word list.');

    expect(service.translateError({ error: { message: '1st letter must be C.' } }, 'Fallback'))
      .toBe('1st letter must be C.');
  });

  it('should format template strings with parameters', () => {
    expect(service.format('Play {{length}}-Letter Word', { length: 6 })).toBe('Play 6-Letter Word');
  });
});
