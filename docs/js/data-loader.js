/**
 * Efficient data loader for invariant numbers using binary bitmap format.
 * Loads data in chunks and caches in IndexedDB for faster subsequent loads.
 */

class InvariantDataLoader {
    constructor() {
        this.bitmap = null;
        this.maxNumber = 0;
        this.count = 0;
        this.dbName = 'divisor-invariants';
        this.dbVersion = 1;
        this.db = null;
    }

    /**
     * Initialize IndexedDB for caching
     */
    async initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('bitmap')) {
                    db.createObjectStore('bitmap', { keyPath: 'id' });
                }
            };
        });
    }

    /**
     * Check if bitmap is cached in IndexedDB
     */
    async getCachedBitmap() {
        if (!this.db) await this.initDB();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['bitmap'], 'readonly');
            const store = transaction.objectStore('bitmap');
            const request = store.get('main');
            
            request.onsuccess = () => {
                const result = request.result;
                if (result && result.data) {
                    resolve(new Uint8Array(result.data));
                } else {
                    resolve(null);
                }
            };
            
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Cache bitmap in IndexedDB
     */
    async cacheBitmap(bitmap) {
        if (!this.db) await this.initDB();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['bitmap'], 'readwrite');
            const store = transaction.objectStore('bitmap');
            const request = store.put({
                id: 'main',
                data: Array.from(bitmap),
                timestamp: Date.now()
            });
            
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Load bitmap from file
     */
    async loadBitmapFromFile() {
        const response = await fetch('data/divisor_permutation_invariant.bin');
        if (!response.ok) {
            // Fallback to JSON if bitmap doesn't exist
            console.warn('Bitmap not found, falling back to JSON format');
            return await this.loadFromJSON();
        }
        const arrayBuffer = await response.arrayBuffer();
        return new Uint8Array(arrayBuffer);
    }

    /**
     * Fallback: Load from JSON and convert to bitmap
     */
    async loadFromJSON() {
        const response = await fetch('data/divisor_permutation_invariant.json');
        if (!response.ok) {
            throw new Error(`Failed to load data: HTTP ${response.status}`);
        }
        const data = await response.json();
        
        // Find max number
        const max = Math.max(...data, 0);
        this.maxNumber = max + 1;
        this.count = data.length;
        
        // Create bitmap
        const numBytes = Math.ceil(this.maxNumber / 8);
        const bitmap = new Uint8Array(numBytes);
        
        for (const n of data) {
            const byteIdx = Math.floor(n / 8);
            const bitIdx = n % 8;
            bitmap[byteIdx] |= (1 << bitIdx);
        }
        
        return bitmap;
    }

    /**
     * Load metadata
     */
    async loadMetadata() {
        const response = await fetch('data/divisor_permutation_invariant_metadata.json');
        if (!response.ok) {
            // Fallback: try to determine from bitmap size
            return null;
        }
        return await response.json();
    }

    /**
     * Check if a number is invariant using bitmap
     */
    isInvariant(n) {
        if (!this.bitmap || n < 0 || n >= this.maxNumber) {
            return false;
        }
        const byteIdx = Math.floor(n / 8);
        const bitIdx = n % 8;
        return (this.bitmap[byteIdx] & (1 << bitIdx)) !== 0;
    }

    /**
     * Count invariants in a range (for statistics)
     */
    countInRange(start, end) {
        if (!this.bitmap) return 0;
        let count = 0;
        const max = Math.min(end, this.maxNumber);
        for (let i = start; i < max; i++) {
            if (this.isInvariant(i)) count++;
        }
        return count;
    }

    /**
     * Load data (from cache or file)
     */
    async load() {
        console.log('Loading invariant data...');
        
        // Try cache first
        const cached = await this.getCachedBitmap();
        if (cached) {
            console.log('Loaded from cache');
            this.bitmap = cached;
            // Try to load metadata
            const metadata = await this.loadMetadata();
            if (metadata) {
                this.maxNumber = metadata.max_number;
                this.count = metadata.count;
            } else {
                // Estimate from bitmap size
                this.maxNumber = cached.length * 8;
            }
            return;
        }

        // Load from file
        console.log('Loading from file...');
        this.bitmap = await this.loadBitmapFromFile();
        
        // Load metadata
        const metadata = await this.loadMetadata();
        if (metadata) {
            this.maxNumber = metadata.max_number;
            this.count = metadata.count;
        } else {
            this.maxNumber = this.bitmap.length * 8;
        }

        // Cache it
        await this.cacheBitmap(this.bitmap);
        console.log(`Loaded ${this.count.toLocaleString()} invariant numbers (0-${this.maxNumber-1})`);
    }

}

// Export singleton instance
const invariantDataLoader = new InvariantDataLoader();

// Make available globally
if (typeof window !== 'undefined') {
    window.invariantDataLoader = invariantDataLoader;
}

