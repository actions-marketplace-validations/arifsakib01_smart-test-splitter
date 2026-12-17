package gotest

import "testing"

func TestFibonacci(t *testing.T) {
	tests := []struct {
		n        int
		expected int
	}{
		{0, 0}, {1, 1}, {2, 1}, {3, 2}, {4, 3}, {5, 5},
		{6, 8}, {7, 13}, {8, 21}, {9, 34}, {10, 55},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("fibonacci(%d)", tt.n), func(t *testing.T) {
			if got := Fibonacci(tt.n); got != tt.expected {
				t.Errorf("Fibonacci(%d) = %d, want %d", tt.n, got, tt.expected)
			}
		})
	}
}

func TestFactorial(t *testing.T) {
	tests := []struct {
		n        int
		expected int
	}{
		{0, 1}, {1, 1}, {2, 2}, {3, 6}, {4, 24}, {5, 120},
		{6, 720}, {7, 5040}, {8, 40320}, {9, 362880}, {10, 3628800},
	}

	for _, tt := range tests {
		t.Run(fmt.Sprintf("factorial(%d)", tt.n), func(t *testing.T) {
			if got := Factorial(tt.n); got != tt.expected {
				t.Errorf("Factorial(%d) = %d, want %d", tt.n, got, tt.expected)
			}
		})
	}
}

func TestIsPrime(t *testing.T) {
	primes := []int{2, 3, 5, 7, 11, 13, 17, 19, 23, 29}
	nonPrimes := []int{0, 1, 4, 6, 8, 9, 10, 12, 14, 15}

	for _, n := range primes {
		t.Run(fmt.Sprintf("isPrime(%d)", n), func(t *testing.T) {
			if !IsPrime(n) {
				t.Errorf("IsPrime(%d) = false, want true", n)
			}
		})
	}

	for _, n := range nonPrimes {
		t.Run(fmt.Sprintf("isPrime(%d)", n), func(t *testing.T) {
			if IsPrime(n) {
				t.Errorf("IsPrime(%d) = true, want false", n)
			}
		})
	}
}