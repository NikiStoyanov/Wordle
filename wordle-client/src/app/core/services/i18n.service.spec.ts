import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let service: I18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(I18nService);
  });

  it('should provide English keyboard layout by default', () => {
    const layout = service.keyboardLayout();
    expect(layout.language).toBe('en');
    expect(layout.rows[0]).toContain('Q');
    expect(layout.letterPattern.test('A')).toBe(true);
    expect(layout.letterPattern.test('1')).toBe(false);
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
