import { describe, expect, it } from 'vitest';
import { baseName, formatTime } from './format';

describe('formatTime', () => {
  it('formats minutes and hours', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(75.4)).toBe('1:15');
    expect(formatTime(3725)).toBe('1:02:05');
    expect(formatTime(-3)).toBe('0:00');
  });
});

describe('baseName', () => {
  it('drops only the last extension', () => {
    expect(baseName('My Song.final.mp3')).toBe('My Song.final');
    expect(baseName('track')).toBe('track');
    expect(baseName('.mp3')).toBe('.mp3');
  });
});
