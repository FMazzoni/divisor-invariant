"""
Generate a binary bitmap file for efficient storage of invariant numbers.
Each bit represents whether a number is invariant (1) or not (0).
This is much more efficient than JSON for large ranges.
"""

import json
from pathlib import Path

from divisor_invariant.main import is_divisor_permutation_invariant


def generate_bitmap(max_n: int = 1_000_000, output_dir: Path | None = None) -> None:
    """
    Generate a binary bitmap file where each bit represents if a number is invariant.

    Args:
        max_n: Maximum number to check (exclusive)
        output_dir: Directory to save output files (defaults to docs/data)
    """
    if output_dir is None:
        output_dir = Path("docs/data")
    output_dir.mkdir(parents=True, exist_ok=True)

    # Calculate bytes needed (1 bit per number)
    num_bytes = (max_n + 7) // 8  # Round up to nearest byte

    print(f"Generating bitmap for numbers 0 to {max_n - 1}...")
    print(f"Bitmap size: {num_bytes:,} bytes ({num_bytes / 1024:.1f} KB)")

    bitmap = bytearray(num_bytes)
    count = 0

    # Process in chunks to show progress
    chunk_size = 10_000
    for start in range(0, max_n, chunk_size):
        end = min(start + chunk_size, max_n)

        for n in range(start, end):
            if is_divisor_permutation_invariant(n):
                # Set the bit for this number
                byte_idx = n // 8
                bit_idx = n % 8
                bitmap[byte_idx] |= 1 << bit_idx
                count += 1

        if (start // chunk_size) % 10 == 0:
            print(f"Processed {end:,} numbers, found {count:,} invariants...")

    # Save bitmap
    bitmap_path = output_dir / "divisor_permutation_invariant.bin"
    with open(bitmap_path, "wb") as f:
        _ = f.write(bitmap)

    print(f"\nFound {count:,} divisor-permutation-invariant numbers")
    print(f"Saved bitmap to {bitmap_path} ({num_bytes / 1024:.1f} KB)")

    # Also save metadata
    metadata = {
        "max_number": max_n,
        "count": count,
        "format": "bitmap",
        "description": "Binary bitmap: 1 bit per number, 1 = invariant, 0 = not invariant",
    }
    metadata_path = output_dir / "divisor_permutation_invariant_metadata.json"
    with open(metadata_path, "w") as f:
        json.dump(metadata, f, indent=2)

    print(f"Saved metadata to {metadata_path}")


if __name__ == "__main__":
    import time

    time_start = time.time()
    generate_bitmap()
    time_end = time.time()
    print(f"\nTime taken: {time_end - time_start:.2f} seconds")
