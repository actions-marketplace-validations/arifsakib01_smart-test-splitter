import { describe, it, expect } from "vitest";
import { fibonacci, factorial, isPrime } from "./math";

describe("fibonacci", () => {
  it("returns 0 for n=0", () => {
    expect(fibonacci(0)).toBe(0);
  });

  it("returns 1 for n=1", () => {
    expect(fibonacci(1)).toBe(1);
  });

  it("returns 1 for n=2", () => {
    expect(fibonacci(2)).toBe(1);
  });

  it("returns correct values for larger n", () => {
    expect(fibonacci(5)).toBe(5);
    expect(fibonacci(10)).toBe(55);
    expect(fibonacci(15)).toBe(610);
  });
});

describe("factorial", () => {
  it("returns 1 for n=0", () => {
    expect(factorial(0)).toBe(1);
  });

  it("returns 1 for n=1", () => {
    expect(factorial(1)).toBe(1);
  });

  it("calculates correctly", () => {
    expect(factorial(5)).toBe(120);
    expect(factorial(10)).toBe(3628800);
  });
});

describe("isPrime", () => {
  it("returns false for numbers <= 1", () => {
    expect(isPrime(0)).toBe(false);
    expect(isPrime(1)).toBe(false);
    expect(isPrime(-5)).toBe(false);
  });

  it("returns true for primes", () => {
    expect(isPrime(2)).toBe(true);
    expect(isPrime(3)).toBe(true);
    expect(isPrime(5)).toBe(true);
    expect(isPrime(7)).toBe(true);
    expect(isPrime(11)).toBe(true);
    expect(isPrime(13)).toBe(true);
  });

  it("returns false for non-primes", () => {
    expect(isPrime(4)).toBe(false);
    expect(isPrime(6)).toBe(false);
    expect(isPrime(8)).toBe(false);
    expect(isPrime(9)).toBe(false);
    expect(isPrime(10)).toBe(false);
  });
});