const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'inventory_bills.sqlite');
const db = new sqlite3.Database(dbPath);

// Helper functions wrapping sqlite3 callbacks with Promises
const dbRun = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(query, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

const dbAll = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const dbGet = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// Initialize Database schemas
const initDatabase = async () => {
  try {
    // 1. bills table (Kept for grouped bill analytics compatibility)
    await dbRun(`
      CREATE TABLE IF NOT EXISTS bills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_number TEXT NOT NULL,
        bill_date TEXT NOT NULL,
        vendor_name TEXT NOT NULL,
        gst_number TEXT,
        total_base_price REAL DEFAULT 0,
        total_gst_amount REAL DEFAULT 0,
        total_final_amount REAL DEFAULT 0,
        payment_status TEXT DEFAULT 'Pending',
        notes TEXT,
        is_deleted INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 2. bill_items table (Expanded as Transaction Ledger)
    await dbRun(`
      CREATE TABLE IF NOT EXISTS bill_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bill_id INTEGER NOT NULL,
        upload_id INTEGER,
        
        -- Transaction level fields
        transaction_id TEXT,
        transaction_date TEXT,
        narration TEXT,
        vendor_name TEXT,
        gst_number TEXT,
        
        -- Financial amounts
        debit_amount REAL DEFAULT 0,
        credit_amount REAL DEFAULT 0,
        balance REAL DEFAULT 0,
        
        -- Payment details
        payment_mode TEXT,
        reference_number TEXT,
        status TEXT DEFAULT 'Pending',
        
        -- Inventory details
        product_name TEXT,
        category TEXT,
        quantity REAL DEFAULT 0,
        unit TEXT,
        base_price REAL DEFAULT 0,
        base_amount REAL DEFAULT 0,
        gst_percentage REAL DEFAULT 0,
        gst_amount REAL DEFAULT 0,
        final_amount REAL DEFAULT 0,
        
        transaction_only INTEGER DEFAULT 0,
        extra_data TEXT, -- JSON string for dynamic columns
        is_deleted INTEGER DEFAULT 0,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      )
    `);

    // Add new columns to existing bill_items if they don't exist (for migration)
    const itemsColumns = await dbAll("PRAGMA table_info(bill_items)");
    const itemsColsSet = new Set(itemsColumns.map(c => c.name));
    if (!itemsColsSet.has("transaction_id")) {
      await dbRun("ALTER TABLE bill_items ADD COLUMN transaction_id TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN transaction_date TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN narration TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN vendor_name TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN gst_number TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN debit_amount REAL DEFAULT 0");
      await dbRun("ALTER TABLE bill_items ADD COLUMN credit_amount REAL DEFAULT 0");
      await dbRun("ALTER TABLE bill_items ADD COLUMN balance REAL DEFAULT 0");
      await dbRun("ALTER TABLE bill_items ADD COLUMN payment_mode TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN reference_number TEXT");
      await dbRun("ALTER TABLE bill_items ADD COLUMN status TEXT DEFAULT 'Pending'");
      await dbRun("ALTER TABLE bill_items ADD COLUMN transaction_only INTEGER DEFAULT 0");
    }
    if (!itemsColsSet.has("extra_data")) {
      await dbRun("ALTER TABLE bill_items ADD COLUMN extra_data TEXT");
    }
    if (!itemsColsSet.has("upload_id")) {
      await dbRun("ALTER TABLE bill_items ADD COLUMN upload_id INTEGER");
    }
    if (!itemsColsSet.has("base_amount")) {
      await dbRun("ALTER TABLE bill_items ADD COLUMN base_amount REAL DEFAULT 0");
    }

    // 3. inventory table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_name TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        quantity REAL DEFAULT 0,
        unit TEXT DEFAULT 'pcs',
        vendor_name TEXT NOT NULL,
        last_purchase_date TEXT NOT NULL,
        average_price REAL DEFAULT 0,
        total_stock_value REAL DEFAULT 0,
        is_deleted INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 4. trash table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS trash (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL, -- 'transaction' or 'inventory' or 'bill'
        original_id INTEGER NOT NULL,
        display_name TEXT NOT NULL,
        details TEXT,
        deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 5. uploads table (Updated with hash)
    await dbRun(`
      CREATE TABLE IF NOT EXISTS uploads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT NOT NULL,
        file_size INTEGER DEFAULT 0,
        file_hash TEXT UNIQUE,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'success',
        total_rows INTEGER DEFAULT 0,
        error_message TEXT
      )
    `);

    // Add new columns to existing uploads if they don't exist
    const uploadsColumns = await dbAll("PRAGMA table_info(uploads)");
    const uploadsColsSet = new Set(uploadsColumns.map(c => c.name));
    if (!uploadsColsSet.has("file_hash")) {
      await dbRun("ALTER TABLE uploads ADD COLUMN file_name TEXT");
      await dbRun("ALTER TABLE uploads ADD COLUMN file_size INTEGER DEFAULT 0");
      await dbRun("ALTER TABLE uploads ADD COLUMN file_hash TEXT");
      await dbRun("ALTER TABLE uploads ADD COLUMN uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP");
      // migrate data
      await dbRun("UPDATE uploads SET file_name = filename WHERE file_name IS NULL");
    }
    if (!uploadsColsSet.has("total_rows")) {
      await dbRun("ALTER TABLE uploads ADD COLUMN total_rows INTEGER DEFAULT 0");
      try {
        await dbRun("UPDATE uploads SET total_rows = records_count");
      } catch (e) {
        // records_count might not exist if it's a fresh DB
      }
    }
    if (!uploadsColsSet.has("error_message")) {
      await dbRun("ALTER TABLE uploads ADD COLUMN error_message TEXT");
    }

    console.log('SQLite database tables initialized successfully.');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
};

module.exports = {
  db,
  dbRun,
  dbAll,
  dbGet,
  initDatabase
};
