"""
Pyodide-compatible module for divisor permutation invariant calculations.
This module is designed to run in the browser using Pyodide.
"""

from functools import lru_cache
from itertools import permutations


def number_of_divisors(n):
    """
    Calculate the number of divisors of n using prime factorization.
    
    For Pyodide, we use a simple implementation without sympy.
    Formula: If n = p1^e1 * p2^e2 * ... * pk^ek,
    then the number of divisors is (e1+1) * (e2+1) * ... * (ek+1)
    """
    if n == 0:
        return 0
    if n == 1:
        return 1
    
    # Prime factorization without sympy
    factors = {}
    d = 2
    while d * d <= n:
        while n % d == 0:
            factors[d] = factors.get(d, 0) + 1
            n //= d
        d += 1
    if n > 1:
        factors[n] = factors.get(n, 0) + 1
    
    # Calculate number of divisors
    result = 1
    for exponent in factors.values():
        result *= exponent + 1
    return result


@lru_cache(maxsize=10000)
def cached_number_of_divisors(n):
    """Cached version of number_of_divisors for better performance."""
    return number_of_divisors(n)


def is_divisor_permutation_invariant(n):
    """
    Check if a number is divisor-permutation-invariant.
    
    A number is divisor-permutation-invariant if all permutations
    of its digits have the same number of divisors.
    
    Args:
        n: The number to check
        
    Returns:
        True if all permutations have the same divisor count, False otherwise
    """
    digits = str(n)
    
    # If single digit, it's always invariant
    if len(digits) == 1:
        return True
    
    # Get all unique permutations (convert to set to avoid duplicates)
    perm_set = set(permutations(digits))
    
    expected_result = None
    for perm in perm_set:
        perm_num = int("".join(perm))
        n_divisors = cached_number_of_divisors(perm_num)
        
        if expected_result is None:
            expected_result = n_divisors
        elif n_divisors != expected_result:
            return False
    
    return True


def analyze_number(n):
    """
    Analyze a number and return detailed information.
    
    Args:
        n: The number to analyze
        
    Returns:
        Dictionary with analysis results
    """
    num_divisors = cached_number_of_divisors(n)
    is_invariant = is_divisor_permutation_invariant(n)
    
    # Get all permutations and their divisor counts
    digits = str(n)
    perm_set = set(permutations(digits))
    permutations_data = []
    
    for perm in perm_set:
        perm_num = int("".join(perm))
        perm_divisors = cached_number_of_divisors(perm_num)
        permutations_data.append({
            'number': perm_num,
            'divisors': perm_divisors
        })
    
    # Sort by number
    permutations_data.sort(key=lambda x: x['number'])
    
    return {
        'number': n,
        'number_of_divisors': num_divisors,
        'is_divisor_permutation_invariant': is_invariant,
        'permutations': permutations_data,
        'unique_permutation_count': len(permutations_data)
    }

