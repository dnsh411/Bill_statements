# Inventory & Bills Management Project

This is a production-grade, full-stack application for managing supplier invoices/bills, tracking material/product stock levels in an automated inventory ledger, examining expense trends via graphic dashboards, and providing a soft-deletion recycle bin safety network.

## Project Structure

```
inventory-bills-app/
  ├── package.json           # Root project script controls
  ├── README.md              # Setup guidelines and documentation
  │
  ├── backend/               # Node.js + Express API Backend
  │   ├── package.json       # Backend requirements list
  │   ├── server.js          # REST endpoints & middleware
  │   ├── database.js        # SQLite Schema initialize & wrappers
  │   ├── parser.js          # Intelligent Excel/CSV synonyms column mapper
  │   └── uploads/           # Directory for temporary Multer files
  │
  └── frontend/              # Vite + React Client UI SPA
      ├── package.json       # Client node scripts and dependencies
      ├── vite.config.js     # Dev server port config
      ├── index.html         # Google Fonts Outfit loader
      └── src/
          ├── main.jsx       # Mount React entry
          ├── App.jsx        # Parent app UI, toast system and tabs
          ├── index.css      # Style system CSS design variables
          ├── App.css        # Layouts, buttons, glass cards, tables, modals
          └── components/
              ├── Sidebar.jsx           # Sidebar toggle menu
              ├── Dashboard.jsx         # KPI widgets & quick trend charts
              ├── UploadBills.jsx       # Spreadsheet uploader & map viewer
              ├── BillsRegister.jsx     # Invoice logs search table
              ├── AddBillModal.jsx      # Multi-item invoice generator
              ├── EditBillModal.jsx     # Invoice metadata modifier
              ├── BillDetailsModal.jsx  # Invoice visual inspector
              ├── Inventory.jsx         # Stocks list & low levels flags
              ├── Analytics.jsx         # MoM expenses, top products & tax
              └── Trash.jsx             # Recycle recovery folder bin
```

## Technology Stack

* **Frontend**: React (Functional hooks), Vite, Recharts (Responsive Data Visualization charts), Axios, Lucide React (Premium theme icon elements).
* **Backend**: Node.js, Express, Multer (multipart form-data loader).
* **Database**: SQLite (Stored locally as a single file: `backend/inventory_bills.sqlite`).
* **Parsers**: `csv-parser` for comma-separated sheets, `xlsx` for Excel sheets.
* **Layouts**: Vanilla CSS variables, responsive viewport grids, and glassmorphic translucent panels.

---

## Installation & Setup

Ensure you have [Node.js](https://nodejs.org) (v16+ recommended) installed.

1. **Clone or navigate** to the project directory:
   ```bash
   cd c:/Bank_statement/inventory-bills-app
   ```

2. **Install all dependencies** for the root, backend, and frontend at once using the setup script:
   ```bash
   npm run install-all
   ```

3. **Start the applications** simultaneously (frontend starts on port `3000`, backend on port `5000`):
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:3000`.

---

## Core Feature Logic

### 1. Intelligent Column Synonym Mapper
When spreadsheets are uploaded, the parser maps header strings to database attributes (e.g., `Supplier` or `party` maps to `vendor_name`, `invoice_no` maps to `bill_number`). It normalizes case sensitivity and alphanumeric symbols. 

### 2. Weighted Average Price Inventory Update
Uploading an invoice updates product stock. If an item already exists, its quantity increments, and its cost basis is recalculated using a weighted average:
$$\text{Average Price} = \frac{(Q_{prev} \times P_{prev}) + (Q_{new} \times P_{new})}{Q_{prev} + Q_{new}}$$

### 3. Synchronized Soft Deletion Recycle Bin
* **Deleting an invoice**: Decrements inventory stock quantities. The bill is moved to the **Trash** tab.
* **Restoring an invoice**: Re-increments stock counts and returns the invoice to the main list.
* **Deleting a product**: Soft-deletes it directly. Restoring re-adds it to the live stock.
* **Permanent deletion**: Deletes records from SQLite database files permanently.

---

## API Documentation

### UPLOAD
* `POST /api/upload` - Upload Excel/CSV spreadsheet for auto-parsing and database ingest.

### INVOICES
* `GET /api/bills` - Fetch active bills along with their sub-items.
* `POST /api/bills` - Save manual invoices.
* `PUT /api/bills/:id` - Update invoice metadata.
* `DELETE /api/bills/:id/delete` - Soft delete bill, decrement stock, move reference to trash.

### INVENTORY
* `GET /api/inventory` - Fetch active material stocks.
* `PUT /api/inventory/:id` - Adjust product metrics manual stock.
* `DELETE /api/inventory/:id/delete` - Soft delete product.

### DASHBOARD & ANALYTICS
* `GET /api/dashboard/stats` - Fetch core overview metrics and recent list.
* `GET /api/analytics` - Fetch MoM base/GST trends, vendor shares, category bar chart datasets, low stock items, and top products.

### TRASH
* `GET /api/trash` - Fetch deleted items.
* `POST /api/trash/:id/restore` - Restore deleted invoice/item and re-adjust stock levels.
* `DELETE /api/trash/:id/permanent` - Permanent delete from sqlite tables.

### UPLOAD HISTORY LOGS
* `GET /api/uploads` - Fetch upload action logging metadata list.
