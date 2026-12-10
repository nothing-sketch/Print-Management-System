
# Printora

A web-based print order management system with document upload, order tracking, print settings, and local printer integration.

## Project Overview

Printora allows customers to upload documents and submit print orders.

The Owner can review orders, adjust print settings, select an installed printer and send documents to print through a separate Local Print Service.

## Technology Stack

### Backend
- Node.js
- Express.js
- JavaScript

### Database
- PostgreSQL

### Frontend
- HTML
- CSS
- JavaScript
- PDF.js

### PDF Processing
- pdf-lib

### Local Printing
- Planned: Node.js Local Print Service for Windows.

## Current Features

- PDF upload.
- Server-side PDF validation.
- PDF preview.
- Page count detection.
- All, Odd, Even and Custom page selection.
- Paper size selection.
- Black & White and Color options.
- Single-sided and Double-sided options.
- Estimated price calculation.
- PostgreSQL order storage.
- Admin order dashboard.
- Order status management.
- Temporary PDF storage.
- Automatic PDF cleanup after 24 hours.
- Admin preview of selected PDF pages.

## Planned Features

- Customer order tracking.
- Owner authentication.
- Copies selection.
- Owner-side print setting adjustment.
- Installed printer detection.
- Local Print Service.
- Printer selection.
- Print queue.
- Print job tracking.
- Actual printer integration.
- Printer status reporting.

## Initial Pricing

| Print Mode | Price |
|---|---:|
| Black & White | ৳5/page |
| Color | ৳10/page |

Final pricing rules for duplex and multiple copies are yet to be confirmed.

## Installation

Clone the repository:

```bash
git clone https://github.com/nothing-sketch/Print-Management-System.git
```

Enter the project directory:

```bash
cd Print-Management-System
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the project root:

```env
DB_USER=postgres
DB_HOST=localhost
DB_NAME=printora_db
DB_PORT=5432
DB_PASSWORD=your_database_password
PORT=3000
```

Create the PostgreSQL database and configure the required tables.

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Project Structure

```text
Print-Management-System/
│
├── config/
│   └── db.js
│
├── docs/
│   ├── PRD.md
│   ├── architecture.md
│   ├── design.md
│   ├── memory.md
│   ├── phases.md
│   └── rules.md
│
├── public/
│   ├── index.html
│   ├── script.js
│   ├── style.css
│   ├── admin.html
│   └── admin.js
│
├── temp_uploads/
│
├── server.js
├── package.json
├── package-lock.json
├── .env
└── README.md
```

## Development Roadmap

1. Core order workflow.
2. Document preview and pricing.
3. Local printing integration.
4. Reliability and security.
5. Testing and deployment.

See [Development Phases](docs/phases.md) and [Product Requirements Document](docs/PRD.md) for details.

## Important Notes

- Do not commit `.env` or private uploaded documents.
- Temporary uploaded PDFs are automatically cleaned up after the configured retention period.
- Local printing will require the Owner computer and Local Print Service to be running.
- Microsoft Print to PDF will be used for initial virtual printer testing.
- Physical printer capabilities must be tested with the actual target devices.
