"""
Any permutation of the numbers digits has the same number of divisors.

These numbers are called "divisor-permutation-invariant" numbers because
all permutations of their digits have the same number of divisors.
"""

import json
from itertools import permutations

from sympy.ntheory import factorint


def number_of_divisors(n: int) -> int:
    """Calculate the number of divisors of n."""
    p_factors_dict = factorint(n)
    n_factors = len(p_factors_dict)
    return n_factors + sum(p_factors_dict.values())


def is_divisor_permutation_invariant(n: int) -> bool:
    """
    Check if a number is divisor-permutation-invariant.

    A number is divisor-permutation-invariant if all permutations
    of its digits have the same number of divisors.

    Args:
        n: The number to check

    Returns:
        True if all permutations have the same divisor count, False otherwise
    """
    digits_gen = (d for d in str(n))
    perm_gen = permutations(digits_gen)

    expected_result = None
    for perm in perm_gen:
        n_divisors = number_of_divisors(int("".join(perm)))
        if expected_result is None:
            expected_result = n_divisors
        if n_divisors != expected_result:
            return False
    return True


def store_divisor_permutation_invariant_numbers(max_n: int = 1_000_000) -> None:
    """
    Store divisor-permutation-invariant numbers in a sparse JSON format.

    Args:
        max_n: Maximum number to check (exclusive)
    """
    # Store only the indices where numbers are divisor-permutation-invariant
    invariant_indices = []

    for n in range(max_n):
        if is_divisor_permutation_invariant(n):
            invariant_indices.append(n)

    # Save as JSON for easy loading in JavaScript
    output_file = "data/divisor_permutation_invariant.json"
    with open(output_file, "w") as f:
        json.dump(invariant_indices, f)

    print(f"Found {len(invariant_indices)} divisor-permutation-invariant numbers")
    print(f"Saved to {output_file} ({len(invariant_indices) * 4 / 1024:.1f} KB)")


if __name__ == "__main__":
    store_divisor_permutation_invariant_numbers()
