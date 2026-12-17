import { Calculator } from "./utils";

// This is a larger test file to test duration estimation
describe("Complex Calculator Tests", () => {
  let calc: Calculator;

  beforeEach(() => {
    calc = new Calculator();
  });

  // Many tests to simulate a larger test file
  for (let i = 0; i < 50; i++) {
    test(`adds numbers ${i}`, () => {
      const a = Math.floor(Math.random() * 100);
      const b = Math.floor(Math.random() * 100);
      expect(calc.add(a, b)).toBe(a + b);
    });
  }

  for (let i = 0; i < 30; i++) {
    test(`verifies history length ${i}`, () => {
      calc.add(i, i);
      expect(calc.getHistory().length).toBe(i + 1);
    });
  }

  test("handles many operations", () => {
    for (let i = 0; i < 100; i++) {
      calc.add(i, i * 2);
    }
    expect(calc.getHistory().length).toBe(100);
  });

  test("complex chain of operations", () => {
    let result = 0;
    for (let i = 0; i < 50; i++) {
      result = calc.add(result, i);
    }
    expect(result).toBe(1225); // Sum of 0 to 49
  });
});