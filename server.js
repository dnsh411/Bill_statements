const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { initDatabase, dbRun, dbAll, dbGet } = require('./database');
const { parseCSVFile, parseExcelFile } = require('./parser');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Set up upload directory
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});
const upload = multer({ storage });

// Helper to format/parse dates safely to YYYY-MM-DD
const parseDateString = (dateStr) => {
  if (!dateStr) return new Date().toISOString().split('T')[0];
  const str = dateStr.toString().trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  const parts = str.split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    if (parts[2].length === 4) {
      const p1 = parseInt(parts[0]);
      const p2 = parseInt(parts[1]);
      let d, m;
      if (p1 > 12) {
        d = parts[0].padStart(2, '0');
        m = parts[1].padStart(2, '0');
      } else if (p2 > 12) {
        d = parts[1].padStart(2, '0');
        m = parts[0].padStart(2, '0');
      } else {
        d = parts[0].padStart(2, '0');
        m = parts[1].padStart(2, '0');
      }
      return `${parts[2]}-${m}-${d}`;
    }
  }
  const d = new Date(str);
  return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
};

const getFileHash = (filePath) => {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('error', err => reject(err));
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
};

// Helper: Add item stock to inventory
const addInventoryStock = async (item, vendorName, purchaseDate) => {
  if (item.transaction_only === 1) return; // Skip if it's transaction only
  if (!item.product_name || item.quantity <= 0) return;

  const normDate = parseDateString(purchaseDate);
  const existing = await dbGet(
    'SELECT * FROM inventory WHERE LOWER(product_name) = LOWER(?)',
    [item.product_name.trim()]
  );

  if (existing) {
    const prevQty = existing.quantity;
    const prevAvg = existing.average_price;
    const addedQty = item.quantity;
    const addedPrice = item.base_price;

    const newQty = prevQty + addedQty;
    let newAvg = prevAvg;
    if (newQty > 0) {
      newAvg = (prevQty * prevAvg + addedQty * addedPrice) / newQty;
    }
    const newTotalVal = newQty * newAvg;

    await dbRun(
      `UPDATE inventory 
       SET quantity = ?, 
           average_price = ?, 
           total_stock_value = ?, 
           vendor_name = ?, 
           last_purchase_date = ?, 
           category = ?, 
           unit = ?, 
           is_deleted = 0 
       WHERE id = ?`,
      [newQty, newAvg, newTotalVal, vendorName || existing.vendor_name, normDate, item.category || existing.category, item.unit || existing.unit, existing.id]
    );
  } else {
    const qty = item.quantity;
    const price = item.base_price;
    const totalVal = qty * price;
    await dbRun(
      `INSERT INTO inventory (product_name, category, quantity, unit, vendor_name, last_purchase_date, average_price, total_stock_value, is_deleted) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [item.product_name.trim(), item.category || 'Uncategorized', qty, item.unit || 'pcs', vendorName || 'Unknown Vendor', normDate, price, totalVal]
    );
  }
};

// Helper: Remove item stock from inventory
const removeInventoryStock = async (item) => {
  if (item.transaction_only === 1) return;
  if (!item.product_name || item.quantity <= 0) return;

  const existing = await dbGet(
    'SELECT * FROM inventory WHERE LOWER(product_name) = LOWER(?)',
    [item.product_name.trim()]
  );

  if (existing) {
    const prevQty = existing.quantity;
    const prevAvg = existing.average_price;
    const deletedQty = item.quantity;

    const newQty = Math.max(0, prevQty - deletedQty);
    const newTotalVal = newQty * prevAvg;

    await dbRun(
      'UPDATE inventory SET quantity = ?, total_stock_value = ? WHERE id = ?',
      [newQty, newTotalVal, existing.id]
    );
  }
};

// ==========================================
// API ROUTES
// ==========================================

// 1. FILE UPLOAD API
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const filePath = req.file.path;
  const fileExt = path.extname(req.file.originalname).toLowerCase();
  
  try {
    const fileHash = await getFileHash(filePath);
    const fileSize = req.file.size;

    // Check for duplicate hash
    const duplicateFile = await dbGet('SELECT * FROM uploads WHERE file_hash = ? AND status = "Success"', [fileHash]);
    if (duplicateFile) {
      fs.unlinkSync(filePath);
      return res.status(409).json({ error: 'This file already exists. Please upload a different file.' });
    }

    let result;
    if (fileExt === '.csv') {
      result = await parseCSVFile(filePath);
    } else if (fileExt === '.xlsx' || fileExt === '.xls') {
      result = parseExcelFile(filePath);
    } else {
      fs.unlinkSync(filePath);
      return res.status(400).json({ error: 'Unsupported file type. Use CSV or Excel.' });
    }

    const { rows, mapping } = result;

    if (rows.length === 0) {
      fs.unlinkSync(filePath);
      return res.status(400).json({ error: 'No valid data rows found in sheet.' });
    }

    // Check if hash already exists
    const existingUpload = await dbGet('SELECT * FROM uploads WHERE file_hash = ?', [fileHash]);
    if (existingUpload) {
      fs.unlinkSync(filePath);
      return res.status(409).json({ success: false, message: 'This file already exists' });
    }

    const uploadLog = await dbRun(
      'INSERT INTO uploads (file_name, file_size, file_hash, status, total_rows) VALUES (?, ?, ?, ?, ?)',
      [req.file.originalname, fileSize, fileHash, 'processing', 0]
    );
    const uploadId = uploadLog.id;

    // Group rows by transaction_id to create 'bills' as parent
    const transactionsMap = {};
    rows.forEach(row => {
      const txId = row.transaction_id || ('AUTO-' + Date.now());
      if (!transactionsMap[txId]) {
        transactionsMap[txId] = {
          bill_number: txId,
          bill_date: parseDateString(row.transaction_date),
          vendor_name: row.vendor_name || '',
          gst_number: row.gst_number || '',
          payment_status: row.status || 'Pending',
          notes: row.narration || '',
          total_base_price: 0,
          total_gst_amount: 0,
          total_final_amount: 0,
          items: []
        };
      }
      
      transactionsMap[txId].items.push(row);
      transactionsMap[txId].total_base_price += (row.base_amount || 0) * (row.quantity > 0 ? row.quantity : 1);
      transactionsMap[txId].total_gst_amount += (row.gst_amount || 0);
      transactionsMap[txId].total_final_amount += (row.final_amount || 0);
    });

    // Write to database
    for (const txKey of Object.keys(transactionsMap)) {
      const txGroup = transactionsMap[txKey];

      // Insert new bill (parent)
      const billIns = await dbRun(
        `INSERT INTO bills (bill_number, bill_date, vendor_name, gst_number, total_base_price, total_gst_amount, total_final_amount, payment_status, notes, is_deleted) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [txGroup.bill_number, txGroup.bill_date, txGroup.vendor_name, txGroup.gst_number, txGroup.total_base_price, txGroup.total_gst_amount, txGroup.total_final_amount, txGroup.payment_status, txGroup.notes]
      );
      const billId = billIns.id;

      // Add transaction items and update inventory
      for (const item of txGroup.items) {
        await dbRun(
          `INSERT INTO bill_items (
            bill_id, upload_id, transaction_id, transaction_date, narration, vendor_name, gst_number, 
            debit_amount, credit_amount, balance, payment_mode, reference_number, status, 
            product_name, category, quantity, unit, base_amount, gst_percentage, gst_amount, final_amount, transaction_only, extra_data, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            billId, uploadId, item.transaction_id, parseDateString(item.transaction_date), item.narration, item.vendor_name, item.gst_number,
            item.debit_amount, item.credit_amount, item.balance, item.payment_mode, item.reference_number, item.status,
            item.product_name, item.category, item.quantity, item.unit, item.base_amount, item.gst_percentage, item.gst_amount, item.final_amount, item.transaction_only, item.extra_data
          ]
        );
        
        await addInventoryStock(item, item.vendor_name || txGroup.vendor_name, item.transaction_date || txGroup.bill_date);
      }
    }

    await dbRun(
      'UPDATE uploads SET total_rows = ?, status = ? WHERE id = ?',
      [rows.length, 'success', uploadId]
    );

    res.json({
      success: true,
      upload_id: uploadId,
      total_rows: rows.length
    });

  } catch (error) {
    console.error('File parsing/db insertion error:', error);
    if (uploadId) {
      await dbRun(
        'UPDATE uploads SET total_rows = 0, status = "failed", error_message = ? WHERE id = ?',
        [error.message, uploadId]
      );
    } else {
      await dbRun(
        'INSERT INTO uploads (file_name, file_size, file_hash, status, total_rows, error_message) VALUES (?, ?, ?, ?, 0, ?)',
        [req.file.originalname || 'unknown', req.file ? req.file.size : 0, '', 'failed', error.message]
      );
    }
    res.status(500).json({ success: false, error: 'Failed to process file. ' + error.message });
  } finally {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

// 2. GET TRANSACTIONS REGISTER (Flattened bill_items)
app.get('/api/transactions', async (req, res) => {
  const { upload_id } = req.query;
  try {
    let query;
    const params = [];
    
    if (upload_id && upload_id !== 'all') {
      query = `SELECT * FROM bill_items WHERE CAST(upload_id AS TEXT) = CAST(? AS TEXT) AND COALESCE(is_deleted, 0) = 0 ORDER BY id ASC`;
      params.push(upload_id);
    } else {
      query = `SELECT * FROM bill_items WHERE upload_id IN (SELECT id FROM uploads WHERE status = 'success') AND COALESCE(is_deleted, 0) = 0 ORDER BY id ASC`;
    }
    
    const transactions = await dbAll(query, params);
    res.json({ success: true, data: transactions });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET BILLS (Legacy/Grouped support)
app.get('/api/bills', async (req, res) => {
  try {
    const bills = await dbAll('SELECT * FROM bills WHERE is_deleted = 0 ORDER BY bill_date DESC, id DESC');
    for (const bill of bills) {
      bill.items = await dbAll('SELECT * FROM bill_items WHERE bill_id = ? AND is_deleted = 0', [bill.id]);
    }
    res.json(bills);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. ADD TRANSACTION MANUALLY
app.post('/api/transactions', async (req, res) => {
  const t = req.body;
  if (!t.transaction_id || !t.transaction_date) {
    return res.status(400).json({ error: 'Missing required transaction fields.' });
  }

  try {
    const normDate = parseDateString(t.transaction_date);
    const qty = parseFloat(t.quantity) || 0;
    const base = parseFloat(t.base_amount) || 0;
    const gstPct = parseFloat(t.gst_percentage) || 0;
    const debit = parseFloat(t.debit_amount) || 0;
    const credit = parseFloat(t.credit_amount) || 0;
    
    let gstAmt = parseFloat(t.gst_amount) || 0;
    let finalAmt = parseFloat(t.final_amount) || 0;
    
    if (gstAmt === 0 && base > 0 && gstPct > 0) {
      gstAmt = base * (gstPct / 100);
    }
    if (finalAmt === 0 && base > 0) {
      finalAmt = (qty > 0 ? qty : 1) * base + gstAmt;
    }
    if (finalAmt === 0) {
      finalAmt = debit > 0 ? debit : credit;
    }

    const transaction_only = (!t.product_name || qty <= 0) ? 1 : 0;

    // Create a parent bill header just to keep schema consistent
    const billResult = await dbRun(
      `INSERT INTO bills (bill_number, bill_date, vendor_name, gst_number, total_base_price, total_gst_amount, total_final_amount, payment_status, notes, is_deleted) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [t.transaction_id, normDate, t.vendor_name || '', t.gst_number || '', base * (qty>0?qty:1), gstAmt, finalAmt, t.status || 'Pending', t.narration || '']
    );
    const billId = billResult.id;

    const itemIns = await dbRun(
      `INSERT INTO bill_items (
        bill_id, transaction_id, transaction_date, narration, vendor_name, gst_number, 
        debit_amount, credit_amount, balance, payment_mode, reference_number, status, 
        product_name, category, quantity, unit, base_amount, gst_percentage, gst_amount, final_amount, transaction_only, is_deleted
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        billId, t.transaction_id, normDate, t.narration || '', t.vendor_name || '', t.gst_number || '',
        debit, credit, parseFloat(t.balance)||0, t.payment_mode||'', t.reference_number||'', t.status||'Pending',
        t.product_name||'', t.category||'Uncategorized', qty, t.unit||'pcs', base, gstPct, gstAmt, finalAmt, transaction_only
      ]
    );

    const insertedItem = await dbGet('SELECT * FROM bill_items WHERE id = ?', [itemIns.id]);
    await addInventoryStock(insertedItem, t.vendor_name, normDate);

    res.json({ success: true, transactionId: itemIns.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. EDIT TRANSACTION
app.put('/api/transactions/:id', async (req, res) => {
  const { id } = req.params;
  const t = req.body;

  try {
    const existing = await dbGet('SELECT * FROM bill_items WHERE id = ? AND is_deleted = 0', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const normDate = parseDateString(t.transaction_date || existing.transaction_date);
    
    // We update the item. If it had inventory impact, we should ideally revert old and apply new.
    // For simplicity, we just update the transaction details. If they edit quantity, we'll try to adjust.
    if (existing.transaction_only === 0 && t.quantity !== undefined && parseFloat(t.quantity) !== existing.quantity) {
      // Revert old
      await removeInventoryStock(existing);
    }

    const qty = t.quantity !== undefined ? parseFloat(t.quantity) : existing.quantity;
    const base = t.base_amount !== undefined ? parseFloat(t.base_amount) : existing.base_amount;
    const transaction_only = (!t.product_name && !existing.product_name || qty <= 0) ? 1 : 0;

    await dbRun(
      `UPDATE bill_items 
       SET transaction_id = ?, transaction_date = ?, narration = ?, vendor_name = ?, gst_number = ?, 
           debit_amount = ?, credit_amount = ?, balance = ?, payment_mode = ?, reference_number = ?, status = ?, 
           product_name = ?, category = ?, quantity = ?, unit = ?, base_amount = ?, gst_percentage = ?, gst_amount = ?, final_amount = ?, transaction_only = ?
       WHERE id = ?`,
      [
        t.transaction_id || existing.transaction_id, normDate, t.narration || existing.narration, t.vendor_name || existing.vendor_name, t.gst_number || existing.gst_number,
        t.debit_amount !== undefined ? parseFloat(t.debit_amount) : existing.debit_amount,
        t.credit_amount !== undefined ? parseFloat(t.credit_amount) : existing.credit_amount,
        t.balance !== undefined ? parseFloat(t.balance) : existing.balance,
        t.payment_mode || existing.payment_mode, t.reference_number || existing.reference_number, t.status || existing.status,
        t.product_name || existing.product_name, t.category || existing.category, qty, t.unit || existing.unit, base,
        t.gst_percentage !== undefined ? parseFloat(t.gst_percentage) : existing.gst_percentage,
        t.gst_amount !== undefined ? parseFloat(t.gst_amount) : existing.gst_amount,
        t.final_amount !== undefined ? parseFloat(t.final_amount) : existing.final_amount,
        transaction_only, id
      ]
    );

    const updatedItem = await dbGet('SELECT * FROM bill_items WHERE id = ?', [id]);
    if (updatedItem.transaction_only === 0 && (existing.transaction_only === 1 || parseFloat(t.quantity) !== existing.quantity)) {
      await addInventoryStock(updatedItem, updatedItem.vendor_name, updatedItem.transaction_date);
    }

    res.json({ success: true, message: 'Transaction updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. SOFT DELETE TRANSACTION
app.delete('/api/transactions/:id/delete', async (req, res) => {
  const { id } = req.params;

  try {
    const item = await dbGet('SELECT * FROM bill_items WHERE id = ? AND is_deleted = 0', [id]);
    if (!item) {
      return res.status(404).json({ error: 'Transaction not found or already deleted' });
    }

    await dbRun('UPDATE bill_items SET is_deleted = 1 WHERE id = ?', [id]);

    await removeInventoryStock(item);

    await dbRun(
      `INSERT INTO trash (type, original_id, display_name, details) 
       VALUES ('transaction', ?, ?, ?)`,
      [
        id,
        `Txn #${item.transaction_id || item.id}`,
        `Vendor: ${item.vendor_name}, Amount: ${(item.final_amount||0).toFixed(2)}`
      ]
    );

    res.json({ success: true, message: 'Transaction soft deleted and inventory stocks updated.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rest of APIs (Restore, Inventory, Trash)
app.post('/api/trash/:id/restore', async (req, res) => {
  const { id } = req.params;
  try {
    const trashRecord = await dbGet('SELECT * FROM trash WHERE id = ?', [id]);
    if (!trashRecord) return res.status(404).json({ error: 'Trash record not found' });
    
    if (trashRecord.type === 'transaction') {
      const item = await dbGet('SELECT * FROM bill_items WHERE id = ? AND is_deleted = 1', [trashRecord.original_id]);
      if (item) {
        await dbRun('UPDATE bill_items SET is_deleted = 0 WHERE id = ?', [item.id]);
        await addInventoryStock(item, item.vendor_name, item.transaction_date);
      }
    } else if (trashRecord.type === 'inventory') {
      await dbRun('UPDATE inventory SET is_deleted = 0 WHERE id = ?', [trashRecord.original_id]);
    }

    await dbRun('DELETE FROM trash WHERE id = ?', [id]);
    res.json({ success: true, message: 'Item successfully restored.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET INVENTORY
app.get('/api/inventory', async (req, res) => {
  try {
    const inventory = await dbAll('SELECT * FROM inventory WHERE is_deleted = 0 ORDER BY product_name ASC');
    res.json(inventory);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET TRASH
app.get('/api/trash', async (req, res) => {
  try {
    const trashItems = await dbAll('SELECT * FROM trash ORDER BY deleted_at DESC');
    res.json({ success: true, data: trashItems || [] });
  } catch (error) {
    res.status(500).json({ success: false, data: [] });
  }
});

// HEALTH CHECK
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: "Backend running" });
});

// PERMANENT DELETE FROM TRASH
app.delete('/api/trash/:id/permanent', async (req, res) => {
  const { id } = req.params;
  try {
    const trashRecord = await dbGet('SELECT * FROM trash WHERE id = ?', [id]);
    if (!trashRecord) return res.status(404).json({ error: 'Trash record not found' });
    if (trashRecord.type === 'transaction') {
      await dbRun('DELETE FROM bill_items WHERE id = ?', [trashRecord.original_id]);
    } else if (trashRecord.type === 'inventory') {
      await dbRun('DELETE FROM inventory WHERE id = ?', [trashRecord.original_id]);
    }
    await dbRun('DELETE FROM trash WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET UPLOADS HISTORY
app.get('/api/uploads', async (req, res) => {
  const { all } = req.query;
  try {
    let query = `SELECT * FROM uploads WHERE status = 'success' AND total_rows > 0 ORDER BY id DESC`;
    if (all === 'true') {
      query = `SELECT * FROM uploads ORDER BY id DESC`;
    }
    const uploads = await dbAll(query);
    res.json({ success: true, data: uploads });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE UPLOAD
app.delete('/api/uploads/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // Revert inventory before deleting
    const items = await dbAll('SELECT * FROM bill_items WHERE upload_id = ? AND is_deleted = 0', [id]);
    for (const item of items) {
      await removeInventoryStock(item);
    }

    // Delete transactions
    await dbRun('DELETE FROM bill_items WHERE upload_id = ?', [id]);

    // Check if file_path exists to delete physical file safely
    const uploadRecord = await dbGet('SELECT * FROM uploads WHERE id = ?', [id]);
    if (uploadRecord && uploadRecord.file_name) {
      const fs = require('fs');
      const path = require('path');
      const uploadDir = path.join(__dirname, 'uploads');
      const filePath = path.join(uploadDir, uploadRecord.file_name);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (fileErr) {
          console.warn('Could not delete physical file:', fileErr);
        }
      }
    }

    // Delete upload record
    await dbRun('DELETE FROM uploads WHERE id = ?', [id]);
    
    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete file', error: error.message });
  }
});

// DASHBOARD
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const filesCount = await dbGet('SELECT COUNT(*) as count FROM uploads WHERE status = "success"');
    const txCount = await dbGet('SELECT COUNT(*) as count FROM bill_items WHERE is_deleted = 0');
    
    // Money in = credit, Money out = debit
    const moneyIn = await dbGet('SELECT SUM(credit_amount) as total FROM bill_items WHERE is_deleted = 0 AND credit_amount > 0');
    const moneyOut = await dbGet('SELECT SUM(debit_amount) as total FROM bill_items WHERE is_deleted = 0 AND debit_amount > 0');
    
    const recentUploads = await dbAll('SELECT id, file_name, uploaded_at, status, total_rows as records_count FROM uploads ORDER BY id DESC LIMIT 5');

    const recentBills = await dbAll(
      `SELECT id, transaction_id as bill_number, transaction_date as bill_date, vendor_name, debit_amount, credit_amount, final_amount as total_final_amount, status as payment_status 
       FROM bill_items WHERE is_deleted = 0 
       ORDER BY transaction_date DESC, id DESC LIMIT 5`
    );

    res.json({
      success: true,
      data: {
        totalFiles: filesCount.count || 0,
        totalTransactions: txCount.count || 0,
        totalMoneyIn: moneyIn.total || 0,
        totalMoneyOut: moneyOut.total || 0,
        netCashFlow: (moneyIn.total || 0) - (moneyOut.total || 0),
        recentUploads: recentUploads || [],
        recentTransactions: recentBills || []
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      data: {
        totalFiles: 0,
        totalTransactions: 0,
        totalMoneyIn: 0,
        totalMoneyOut: 0,
        netCashFlow: 0,
        recentUploads: [],
        recentTransactions: []
      },
      error: error.message
    });
  }
});

app.get('/api/analytics', async (req, res) => {
  const { upload_id } = req.query;
  try {
    let baseWhere = 'WHERE COALESCE(is_deleted,0)=0';
    let params = [];
    if (upload_id && upload_id !== 'all') {
      baseWhere += ' AND upload_id = ?';
      params.push(upload_id);
    }

    const txCount = await dbGet(`SELECT COUNT(*) as count FROM bill_items ${baseWhere}`, params);
    
    if (!txCount || txCount.count === 0) {
      return res.json({
        success: true,
        data: {
          summary: { totalCredit: 0, totalDebit: 0, netCashFlow: 0, currentBalance: 0, totalTransactions: 0 },
          monthly: [],
          categories: [],
          vendors: [],
          biggestDebit: null,
          biggestCredit: null,
          explanation: "No transactions uploaded yet."
        }
      });
    }

    const summary = await dbGet(`
      SELECT 
        COALESCE(SUM(credit_amount),0) as totalCredit,
        COALESCE(SUM(debit_amount),0) as totalDebit,
        COUNT(*) as totalTransactions
      FROM bill_items
      ${baseWhere}
    `, params);

    const biggestDebit = await dbGet(`
      SELECT * FROM bill_items ${baseWhere} AND COALESCE(debit_amount,0) > 0 
      ORDER BY debit_amount DESC LIMIT 1
    `, params);

    const biggestCredit = await dbGet(`
      SELECT * FROM bill_items ${baseWhere} AND COALESCE(credit_amount,0) > 0 
      ORDER BY credit_amount DESC LIMIT 1
    `, params);

    const monthlyView = await dbAll(`
      SELECT COALESCE(strftime('%Y-%m', transaction_date), 'Unknown') as month, 
             COALESCE(SUM(credit_amount), 0) as money_in, 
             COALESCE(SUM(debit_amount), 0) as money_out 
      FROM bill_items 
      ${baseWhere} 
      GROUP BY month 
      ORDER BY month ASC LIMIT 12
    `, params);

    const categorySpending = await dbAll(`
      SELECT category, COALESCE(SUM(debit_amount), 0) as amount 
      FROM bill_items 
      ${baseWhere} AND COALESCE(debit_amount,0) > 0 AND COALESCE(category,'') != '' 
      GROUP BY category 
      ORDER BY amount DESC
    `, params);

    const vendorsSpending = await dbAll(`
      SELECT vendor_name, COALESCE(SUM(debit_amount), 0) as amount 
      FROM bill_items 
      ${baseWhere} AND COALESCE(debit_amount,0) > 0 AND COALESCE(vendor_name,'') != '' 
      GROUP BY vendor_name 
      ORDER BY amount DESC
    `, params);

    const totalCredit = summary.totalCredit;
    const totalDebit = summary.totalDebit;
    
    const latestBalanceRow = await dbGet(`SELECT COALESCE(balance,0) as balance FROM bill_items ${baseWhere} ORDER BY id DESC LIMIT 1`, params);
    const currentBalance = latestBalanceRow ? latestBalanceRow.balance : (totalCredit - totalDebit);

    res.json({
      success: true,
      data: {
        summary: {
          totalCredit: totalCredit,
          totalDebit: totalDebit,
          netCashFlow: totalCredit - totalDebit,
          currentBalance: currentBalance,
          totalTransactions: summary.totalTransactions
        },
        monthly: monthlyView.map(m => ({ month: m.month, moneyIn: m.money_in, moneyOut: m.money_out })),
        categories: categorySpending.map(c => ({ category: c.category, amount: c.amount })),
        vendors: vendorsSpending.map(v => ({ vendor_name: v.vendor_name, amount: v.amount })),
        biggestDebit: biggestDebit ? { narration: biggestDebit.narration || biggestDebit.transaction_id, amount: biggestDebit.debit_amount } : null,
        biggestCredit: biggestCredit ? { narration: biggestCredit.narration || biggestCredit.transaction_id, amount: biggestCredit.credit_amount } : null,
        explanation: "Analytics generated based on available data."
      }
    });
  } catch (error) {
    res.json({
      success: true,
      data: {
        summary: { totalCredit: 0, totalDebit: 0, netCashFlow: 0, currentBalance: 0, totalTransactions: 0 },
        monthly: [],
        categories: [],
        vendors: [],
        biggestDebit: null,
        biggestCredit: null,
        explanation: "No transactions uploaded yet."
      }
    });
  }
});

app.delete('/api/dev/reset-data', async (req, res) => {
  try {
    await dbRun('DELETE FROM bill_items');
    await dbRun('DELETE FROM uploads');
    res.json({ success: true, message: 'All transactions and uploads cleared.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Global initialization
const startServer = async () => {
  await initDatabase();
  
  // Orphan cleanup as requested
  try {
    await dbRun(`DELETE FROM bill_items WHERE upload_id IS NULL OR upload_id NOT IN (SELECT id FROM uploads)`);
    console.log("Orphan transactions cleanup completed.");
  } catch (err) {
    console.error("Failed to run orphan cleanup:", err.message);
  }

  app.listen(PORT, () => {
    console.log(`Backend server running at http://localhost:${PORT}`);
  });
};

startServer();
