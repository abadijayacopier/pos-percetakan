const { getActivePool } = require('../server/config/database');

async function seedMasterProducts() {
    try {
        const pool = await getActivePool();
        console.log('Connected to DB');

        // 1. Ensure categories exist: FOTOCOPY, JILID, BANNER
        const categories = [
            { id: 'cat-fotocopy', name: 'Fotocopy', type: 'atk', emoji: '📄' },
            { id: 'cat-jilid', name: 'Jilid', type: 'atk', emoji: '📚' },
            { id: 'cat-banner', name: 'Banner & Spanduk', type: 'atk', emoji: '🖼️' },
        ];

        for (const cat of categories) {
            const [ex] = await pool.query('SELECT id FROM categories WHERE id = ?', [cat.id]);
            if (!ex || ex.length === 0) {
                await pool.query('INSERT INTO categories (id, name, type, emoji) VALUES (?, ?, ?, ?)', [cat.id, cat.name, cat.type, cat.emoji]);
                console.log('Created category:', cat.name);
            }
        }

        // 2. Insert standard master products
        const initialProducts = [
            // FOTOCOPY
            { code: 'FC-A4-1S', name: 'Fotocopy HVS A4 (1 Sisi)', category_id: 'cat-fotocopy', unit: 'lembar', buy_price: 100, sell_price: 250, stock: 9999, min_stock: 100 },
            { code: 'FC-A4-2S', name: 'Fotocopy HVS A4 (Bolak-Balik)', category_id: 'cat-fotocopy', unit: 'lembar', buy_price: 150, sell_price: 400, stock: 9999, min_stock: 100 },
            { code: 'FC-F4-1S', name: 'Fotocopy HVS F4/Folio (1 Sisi)', category_id: 'cat-fotocopy', unit: 'lembar', buy_price: 120, sell_price: 300, stock: 9999, min_stock: 100 },
            { code: 'FC-F4-2S', name: 'Fotocopy HVS F4/Folio (Bolak-Balik)', category_id: 'cat-fotocopy', unit: 'lembar', buy_price: 180, sell_price: 500, stock: 9999, min_stock: 100 },
            { code: 'FC-COL-A4', name: 'Fotocopy Warna A4 HVS', category_id: 'cat-fotocopy', unit: 'lembar', buy_price: 500, sell_price: 1500, stock: 9999, min_stock: 100 },
            
            // JILID
            { code: 'JLD-LAKBAN', name: 'Jilid Lakban Hitam + Mika', category_id: 'cat-jilid', unit: 'buku', buy_price: 1000, sell_price: 3000, stock: 999, min_stock: 10 },
            { code: 'JLD-SPIRAL-P', name: 'Jilid Spiral Plastik + Mika', category_id: 'cat-jilid', unit: 'buku', buy_price: 2500, sell_price: 6000, stock: 999, min_stock: 10 },
            { code: 'JLD-SPIRAL-K', name: 'Jilid Spiral Kawat + Mika', category_id: 'cat-jilid', unit: 'buku', buy_price: 4000, sell_price: 10000, stock: 999, min_stock: 10 },
            { code: 'JLD-HARDCOVER', name: 'Jilid Hardcover Skripsi / Tesis', category_id: 'cat-jilid', unit: 'buku', buy_price: 15000, sell_price: 35000, stock: 999, min_stock: 10 },

            // BANNER / SPANDUK (Satuan m2)
            { code: 'BNR-FLX-280', name: 'Banner Spanduk Flexi Standar 280gr', category_id: 'cat-banner', unit: 'm2', buy_price: 12000, sell_price: 20000, stock: 999, min_stock: 10 },
            { code: 'BNR-FLX-340', name: 'Banner Spanduk Flexi Tebal 340gr', category_id: 'cat-banner', unit: 'm2', buy_price: 16000, sell_price: 25000, stock: 999, min_stock: 10 },
            { code: 'BNR-FLX-KOR', name: 'Banner Spanduk Flexi Korchin 440gr', category_id: 'cat-banner', unit: 'm2', buy_price: 24000, sell_price: 35000, stock: 999, min_stock: 10 },
            { code: 'BNR-ALBATROS', name: 'Banner Albatros Indoor (Roll/X-Banner)', category_id: 'cat-banner', unit: 'm2', buy_price: 35000, sell_price: 55000, stock: 999, min_stock: 10 },
        ];

        for (const item of initialProducts) {
            const [existing] = await pool.query('SELECT id FROM products WHERE code = ?', [item.code]);

            if (!existing || existing.length === 0) {
                const prodId = 'prod-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);
                console.log('Inserting product:', item.name);
                const sql = 'INSERT INTO products (id, code, name, category_id, unit, buy_price, sell_price, stock, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
                const params = [prodId, item.code, item.name, item.category_id, item.unit, item.buy_price, item.sell_price, item.stock, item.min_stock];
                await pool.query(sql, params);
            } else {
                console.log('Already exists:', item.code, '-', item.name);
            }
        }

        console.log('✅ Seed completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('Seed error:', err);
        process.exit(1);
    }
}

seedMasterProducts();
