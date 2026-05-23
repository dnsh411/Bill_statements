const xlsx = require('xlsx');
const fs = require('fs');
const { parse } = require('csv-parse/sync');

// Normalize a string to make alias matching robust
const normalizeString = (str) => {
  if (!str) return '';
  return str.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
};

// Aliases mapping standard DB keys to possible column headings
const ALIASES = {
  sno: ['sno', 'slno', 's.no', 'srno', 'serialno', 'serialnumber'],
  transaction_id: ['transactionid', 'txnid', 'utr', 'refno', 'billnumber', 'billno', 'bill_no', 'invoicenumber', 'invoiceno', 'invoice_no'],
  transaction_date: ['date', 'transactiondate', 'txndate', 'billdate', 'invoicedate', 'dated', 'transaction date'],
  narration: ['description', 'narration', 'particulars', 'notes', 'remarks', 'desc'],
  vendor_name: ['vendor', 'party', 'supplier', 'vendorname', 'partyname', 'suppliername', 'merchant'],
  gst_number: ['gstnumber', 'gstno', 'gstin', 'gst_number', 'gst_no', 'taxnumber', 'taxno', 'taxid'],
  product_name: ['productname', 'product', 'itemname', 'item', 'materialname', 'material'],
  category: ['category', 'group', 'productcategory', 'itemcategory', 'type', 'dept', 'department'],
  quantity: ['quantity', 'qty', 'count', 'vol', 'volume', 'stockqty', 'numberofitems'],
  unit: ['unit', 'uom', 'measurement', 'units', 'package'],
  debit_amount: ['debit', 'withdrawal', 'paid', 'debitamount', 'withdrawaldr', 'withdrawal (dr)'],
  credit_amount: ['credit', 'deposit', 'received', 'creditamount', 'depositcr', 'deposit (cr)'],
  balance: ['balance', 'closingbalance', 'bal', 'availablebalance', 'available balance'],
  payment_mode: ['mode', 'paymentmode', 'type', 'paymenttype'],
  reference_number: ['referencenumber', 'refnumber', 'chequeno', 'chequenumber', 'cheque no'],
  base_amount: ['baseprice', 'baseamount', 'unitprice', 'rate', 'price', 'baserate', 'costprice'],
  gst_percentage: ['gst%', 'gstpercent', 'gstpercentage', 'tax%', 'taxpercent', 'taxrate'],
  gst_amount: ['gstamount', 'gstval', 'taxamount', 'taxval', 'cgst', 'sgst', 'igst'],
  final_amount: ['finalamount', 'amount', 'total', 'totalamount', 'netamount', 'grandtotal', 'value'],
  status: ['status', 'paymentstatus', 'state', 'paidstatus']
};

// Find the header row by checking which row has the most matches with our aliases
const findHeaderRowIndex = (rows) => {
  let bestIndex = 0;
  let maxMatches = 0;

  for (let i = 0; i < Math.min(rows.length, 50); i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    
    let matches = 0;
    row.forEach(cell => {
      const normCell = normalizeString(cell);
      if (!normCell) return;
      for (const [field, aliases] of Object.entries(ALIASES)) {
        if (aliases.some(alias => normalizeString(alias) === normCell || normCell.includes(normalizeString(alias)))) {
          matches++;
          break;
        }
      }
    });

    if (matches > maxMatches) {
      maxMatches = matches;
      bestIndex = i;
    }
  }
  
  // If we couldn't find a row with at least 2 matches, just assume row 0
  return maxMatches >= 2 ? bestIndex : 0;
};

// Match headers to standard fields
const getColumnMapping = (headers) => {
  const mapping = {};
  
  Object.keys(ALIASES).forEach(field => {
    mapping[field] = null;
  });

  headers.forEach((header, index) => {
    const normalizedHeader = normalizeString(header);
    if (!normalizedHeader) return;
    
    for (const [field, aliases] of Object.entries(ALIASES)) {
      if (aliases.some(alias => normalizeString(alias) === normalizedHeader || normalizedHeader.includes(normalizeString(alias)))) {
        if (mapping[field] === null) {
          mapping[field] = index;
          break;
        }
      }
    }
  });

  // Fallback for fields not strictly matched (check exact match of key name inside the header)
  headers.forEach((header, index) => {
    const normalizedHeader = normalizeString(header);
    if (!normalizedHeader) return;
    
    Object.keys(ALIASES).forEach(field => {
      if (mapping[field] === null && normalizedHeader.includes(normalizeString(field))) {
        mapping[field] = index;
      }
    });
  });

  return mapping;
};

// Standardize row values
const standardizeRow = (row, mapping, headers, rowIndex) => {
  const getValue = (field) => {
    const colIndex = mapping[field];
    return colIndex !== null && colIndex !== undefined && row[colIndex] !== undefined && row[colIndex] !== null && row[colIndex] !== '' 
           ? row[colIndex].toString().trim() : null;
  };

  const parseNum = (val) => {
    if (val === null || val === undefined || val === '') return 0;
    const num = parseFloat(val.toString().replace(/,/g, ''));
    return isNaN(num) ? 0 : num;
  };

  const sno = getValue('sno') || (rowIndex + 1).toString();
  const transaction_id = getValue('transaction_id') || ('TXN-' + Date.now() + '-' + rowIndex);
  const transaction_date = getValue('transaction_date') || new Date().toISOString().split('T')[0];
  const narration = getValue('narration') || '';
  const vendor_name = getValue('vendor_name') || '';
  const gst_number = getValue('gst_number') || '';
  const product_name = getValue('product_name') || '';
  const category = getValue('category') || '';
  const unit = getValue('unit') || '';
  const payment_mode = getValue('payment_mode') || '';
  const reference_number = getValue('reference_number') || '';
  
  let status = getValue('status') || 'Pending';
  const normStatus = status.toLowerCase();
  if (normStatus.includes('paid') && !normStatus.includes('unpaid')) {
    status = 'Paid';
  } else if (normStatus.includes('unpaid')) {
    status = 'Unpaid';
  }

  const debit_amount = parseNum(getValue('debit_amount'));
  const credit_amount = parseNum(getValue('credit_amount'));
  const balance = parseNum(getValue('balance'));

  const rawQty = getValue('quantity');
  const quantity = parseNum(rawQty);

  const base_amount = parseNum(getValue('base_amount'));
  const gst_percentage = parseNum(getValue('gst_percentage'));
  let gst_amount = parseNum(getValue('gst_amount'));
  let final_amount = parseNum(getValue('final_amount'));

  if (final_amount === 0) {
     if (debit_amount > 0) final_amount = debit_amount;
     else if (credit_amount > 0) final_amount = credit_amount;
  }

  if (base_amount > 0 && gst_amount === 0 && gst_percentage > 0) {
    gst_amount = base_amount * (gst_percentage / 100);
  }

  if (final_amount === 0 && base_amount > 0) {
    final_amount = (quantity > 0 ? quantity : 1) * base_amount + gst_amount;
  }

  const transaction_only = (!product_name || quantity <= 0) ? 1 : 0;

  // Compile unknown columns into extra_data
  const mappedIndices = new Set(Object.values(mapping).filter(i => i !== null && i !== undefined));
  const extra_data_obj = {};
  headers.forEach((header, index) => {
    if (!mappedIndices.has(index)) {
      const val = row[index] !== undefined && row[index] !== null ? row[index].toString().trim() : '';
      if (val && header) {
        extra_data_obj[header.toString().trim()] = val;
      }
    }
  });

  const extra_data = Object.keys(extra_data_obj).length > 0 ? JSON.stringify(extra_data_obj) : null;

  return {
    sno,
    transaction_id,
    transaction_date,
    narration,
    vendor_name,
    category,
    debit_amount,
    credit_amount,
    balance,
    payment_mode,
    reference_number,
    gst_number,
    product_name,
    quantity,
    unit,
    base_amount,
    gst_percentage,
    gst_amount,
    final_amount,
    status,
    transaction_only,
    extra_data
  };
};

const processRawRows = (rows) => {
  if (!rows || rows.length === 0) return { rows: [], mapping: {} };

  const headerRowIndex = findHeaderRowIndex(rows);
  const headers = rows[headerRowIndex] || [];
  const mapping = getColumnMapping(headers);

  const dataRows = rows.slice(headerRowIndex + 1);
  
  const parsedRows = dataRows
    .filter(row => {
      if (!row) return false;
      const values = Object.values(row).join('').trim();
      return values.length > 0;
    })
    .map((row, index) => standardizeRow(row, mapping, headers, index));

  return { rows: parsedRows, mapping };
};

const parseExcelFile = (filePath) => {
  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  // header: 1 returns 2D array of rows
  const rows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
  return processRawRows(rows);
};

const parseCSVFile = (filePath) => {
  return new Promise((resolve, reject) => {
    try {
      const fileContent = fs.readFileSync(filePath, 'utf8');
      // Skip empty lines, return as array of arrays
      const rows = parse(fileContent, {
        skip_empty_lines: true,
        relax_column_count: true
      });
      resolve(processRawRows(rows));
    } catch (error) {
      reject(error);
    }
  });
};

module.exports = {
  parseExcelFile,
  parseCSVFile
};
