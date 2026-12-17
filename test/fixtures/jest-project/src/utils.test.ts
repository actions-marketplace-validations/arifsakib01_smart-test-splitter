import { add, multiply, divide, Calculator } from "./utils";

describe("add", () => {
  test("adds two positive numbers", () => {
    expect(add(2, 3)).toBe(5);
  });

  test("adds negative numbers", () => {
    expect(add(-1, -2)).toBe(-3);
  });

  test("adds zero", () => {
    expect(add(5, 0)).toBe(5);
  });
});

describe("multiply", () => {
  test("multiplies two numbers", () => {
    expect(multiply(3, 4)).toBe(12);
  });

  test("multiplies by zero", () => {
    expect(multiply(5, 0)).toBe(0);
  });

  test("multiplies negative numbers", () => {
    expect(multiply(-2, 3)).toBe(-6);
  });
});

describe("divide", () => {
  test("divides two numbers", () => {
    expect(divide(10, 2)).toBe(5);
  });

  test("throws on division by zero", () => {
    expect(() => divide(5, 0)).toThrow("Division by zero");
  });
});

describe("Calculator", () => {
  let calc: Calculator;

  beforeEach(() => {
    calc = new Calculator();
  });

  test("adds numbers and tracks history", () => {
    expect(calc.add(1, 2)).toBe(3);
    expect(calc.add(3, 4)).toBe(7);
    expect(calc.getHistory()).toEqual([3, 7]);
  });

  test("clears history", () => {
    calc.add(1, 1);
    calc.clearHistory();
    expect(calc.getHistory()).toEqual([]);
  });
});