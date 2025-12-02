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
        this.currentDataset = 'all'; // 'all' or 'smallest'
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
    async getCachedBitmap(dataset = 'all') {
        if (!this.db) await this.initDB();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['bitmap'], 'readonly');
            const store = transaction.objectStore('bitmap');
            const request = store.get(dataset);
            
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
    async cacheBitmap(bitmap, dataset = 'all') {
        if (!this.db) await this.initDB();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['bitmap'], 'readwrite');
            const store = transaction.objectStore('bitmap');
            const request = store.put({
                id: dataset,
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
    async loadBitmapFromFile(dataset = 'all') {
        if (dataset === 'smallest') {
            // Smallest dataset only has JSON format
            return await this.loadFromJSON('smallest');
        }
        
        const response = await fetch('data/divisor_permutation_invariant.bin');
        if (!response.ok) {
            // Fallback to JSON if bitmap doesn't exist
            console.warn('Bitmap not found, falling back to JSON format');
            return await this.loadFromJSON('all');
        }
        const arrayBuffer = await response.arrayBuffer();
        return new Uint8Array(arrayBuffer);
    }

    /**
     * Fallback: Load from JSON and convert to bitmap
     */
    async loadFromJSON(dataset = 'all') {
        const filename = dataset === 'smallest' 
            ? 'data/smallest_divisor_permutation_invariant.json'
            : 'data/divisor_permutation_invariant.json';
        
        const response = await fetch(filename);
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
    async loadMetadata(dataset = 'all') {
        // For smallest dataset, we don't have separate metadata, so return null
        if (dataset === 'smallest') {
            return null;
        }
        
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
    async load(dataset = 'all') {
        this.currentDataset = dataset;
        const datasetName = dataset === 'smallest' ? 'smallest' : 'all';
        console.log(`Loading ${datasetName} invariant data...`);
        
        // Try cache first
        const cached = await this.getCachedBitmap(datasetName);
        if (cached) {
            console.log(`Loaded ${datasetName} from cache`);
            this.bitmap = cached;
            // Try to load metadata
            const metadata = await this.loadMetadata(dataset);
            if (metadata) {
                this.maxNumber = metadata.max_number;
                this.count = metadata.count;
            } else {
                // Estimate from bitmap size
                this.maxNumber = cached.length * 8;
                // If we don't have metadata, we need to count bits
                if (dataset === 'smallest') {
                    this.count = this.countBits(cached);
                }
            }
            return;
        }

        // Load from file
        console.log(`Loading ${datasetName} from file...`);
        this.bitmap = await this.loadBitmapFromFile(dataset);
        
        // Load metadata
        const metadata = await this.loadMetadata(dataset);
        if (metadata) {
            this.maxNumber = metadata.max_number;
            this.count = metadata.count;
        } else {
            this.maxNumber = this.bitmap.length * 8;
            // Count bits if no metadata
            this.count = this.countBits(this.bitmap);
        }

        // Cache it
        await this.cacheBitmap(this.bitmap, datasetName);
        console.log(`Loaded ${this.count.toLocaleString()} ${datasetName} invariant numbers (0-${this.maxNumber-1})`);
    }

    /**
     * Count set bits in bitmap (for datasets without metadata)
     */
    countBits(bitmap) {
        let count = 0;
        for (let i = 0; i < bitmap.length; i++) {
            const byte = bitmap[i];
            // Count bits in byte
            for (let j = 0; j < 8; j++) {
                if (byte & (1 << j)) {
                    count++;
                }
            }
        }
        return count;
    }

}

// Export singleton instance
const invariantDataLoader = new InvariantDataLoader();

// Make available globally
if (typeof window !== 'undefined') {
    window.invariantDataLoader = invariantDataLoader;
}

