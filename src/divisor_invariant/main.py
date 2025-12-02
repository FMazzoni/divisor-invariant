# pyright: standard
"""
Any permutation of the numbers digits has the same number of divisors.

These numbers are called "divisor-permutation-invariant" numbers because
all permutations of their digits have the same number of divisors.
"""

import json
import time
from functools import lru_cache
from itertools import permutations
from pathlib import Path
from typing import cast

from sympy.ntheory import factorint


@lru_cache(maxsize=10000)
def number_of_divisors(n: int) -> int:
    """
    Calculate the number of divisors of n.

    Formula: If n = p1^e1 * p2^e2 * ... * pk^ek,
    then the number of divisors is (e1+1) * (e2+1) * ... * (ek+1)
    """
    if n == 0:
        return 0
    if n == 1:
        return 1
    p_factors_dict = factorint(n)
    p_factors_dict = cast(dict[int, int], p_factors_dict)

    result = 1
    for exponent in p_factors_dict.values():
        result *= exponent + 1
    return result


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


def is_divisor_permutation_invariant_and_smallest(n: int) -> bool:
    """
    Check if a number is divisor-permutation-invariant AND the smallest in its permutation group.

    A number passes this check if:
    1. All permutations of its digits have the same number of divisors
    2. The number itself is the smallest number in its permutation group

    Args:
        n: The number to check

    Returns:
        True if both conditions are met, False otherwise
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
        perm_num = int("".join(perm))
        if perm_num < n:
            return False
    return True


def store_divisor_permutation_invariant_numbers(
    max_n: int = 1_000_000, smallest_only: bool = False
) -> None:
    """
    Store divisor-permutation-invariant numbers in a sparse JSON format.

    Args:
        max_n: Maximum number to check (exclusive)
    """
    # Store only the indices where numbers are divisor-permutation-invariant
    invariant_indices: list[int] = []

    for n in range(max_n):
        if is_divisor_permutation_invariant(n):
            invariant_indices.append(n)

    # Save as JSON for easy loading in JavaScript
    output_dir = Path("docs/data")
    output_dir.mkdir(parents=True, exist_ok=True)
    output_file = output_dir / "divisor_permutation_invariant.json"
    with open(output_file, "w") as f:
        json.dump(invariant_indices, f)

    print(f"Found {len(invariant_indices)} divisor-permutation-invariant numbers")
    print(f"Saved to {output_file} ({len(invariant_indices) * 4 / 1024:.1f} KB)")


def store_smallest_divisor_permutation_invariant_numbers(
    max_n: int = 1_000_000,
) -> None:
    """
    Store the smallest divisor-permutation-invariant numbers in a sparse JSON format.

    Args:
        max_n: Maximum number to check (exclusive)
    """
    invariant_indices: list[int] = []

    for n in range(max_n):
        if is_divisor_permutation_invariant_and_smallest(n):
            invariant_indices.append(n)

    # Save as JSON for easy loading in JavaScript
    output_dir = Path("docs/data")
    output_dir.mkdir(parents=True, exist_ok=True)
    output_file = output_dir / "smallest_divisor_permutation_invariant.json"
    with open(output_file, "w") as f:
        json.dump(invariant_indices, f)

    print(
        f"Found {len(invariant_indices)} smallest divisor-permutation-invariant numbers"
    )
    print(f"Saved to {output_file} ({len(invariant_indices) * 4 / 1024:.1f} KB)")


if __name__ == "__main__":
    time_start = time.time()
    store_smallest_divisor_permutation_invariant_numbers()
    time_end = time.time()
    print(f"Time taken: {time_end - time_start:.2f} seconds")
