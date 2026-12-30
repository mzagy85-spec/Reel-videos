import { describe, expect, it } from 'vitest';
import { PROTOTYPE_PAGES, inBook, parsePrototypePages, resolvePage } from '../src/lib/prototype';

describe('prototype page list', () => {
  it('is off unless the build asks for it', () => {
    expect(PROTOTYPE_PAGES).toBeNull();
    expect(inBook(12)).toBe(true);
    expect(resolvePage(1, 2, 15)).toBe(2);
    expect(resolvePage(15, 16, 15)).toBeNull();
    expect(resolvePage(1, 0, 15)).toBeNull();
  });

  it('parses, de-duplicates and sorts the list, and drops pages that do not exist', () => {
    expect(parsePrototypePages('9, 1,4,7,4', 15)).toEqual([1, 4, 7, 9]);
    expect(parsePrototypePages('0,16,x', 15)).toBeNull();
    expect(parsePrototypePages('', 15)).toBeNull();
    expect(parsePrototypePages(undefined, 15)).toBeNull();
  });

  it('skips pages that are left out, in the direction of travel', () => {
    const list = [1, 4, 7, 9];
    expect(inBook(4, list)).toBe(true);
    expect(inBook(5, list)).toBe(false);
    expect(resolvePage(1, 2, 15, list)).toBe(4); // the cover's Start button asks for page 2
    expect(resolvePage(4, 5, 15, list)).toBe(7);
    expect(resolvePage(7, 6, 15, list)).toBe(4);
    expect(resolvePage(9, 10, 15, list)).toBeNull(); // nothing after the last prototype page
    expect(resolvePage(1, 0, 15, list)).toBeNull();
    expect(resolvePage(4, 9, 15, list)).toBe(9);
  });
});
