# Parent Finance API Contracts (Phase 2C Frozen)

This document defines the frozen API response shapes for the Parent Finance Portal. The mobile application relies on these exact contracts.

All endpoints return a standard wrapper:
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-06-27T00:00:00.000Z"
  }
}
```

Below are the schemas for the `data` object for each endpoint.

---

### 1. Dashboard (`GET /child/:studentId/finance/dashboard?academicYearId=`)
```json
{
  "academicYearId": 1,
  "summary": {
    "totalCharges": 50000,
    "totalConcession": 5000,
    "totalPaid": 20000,
    "outstandingBalance": 25000,
    "overdueAmount": 10000,
    "lateFeeAccrued": 500
  },
  "upcomingInstallment": {
    "name": "Term 2",
    "dueDate": "2026-08-01",
    "remainingAmount": 15000,
    "displayStatus": "UPCOMING"
  },
  "latestReceipt": {
    "id": 123,
    "receiptNumber": "REC/2026-27/000123",
    "date": "2026-06-15"
  },
  "lateFeeVisibility": {
    "lateFeeApplied": true,
    "graceDays": 5,
    "calculationType": "FIXED",
    "rateValue": 100
  },
  "activeConcessions": [
    {
      "name": "Sibling Discount",
      "percentage": 10,
      "amount": 5000
    }
  ],
  "branding": {
    "schoolName": "Global Academy",
    "schoolLogo": "https://example.com/logo.png",
    "schoolPhone": "+1234567890",
    "schoolEmail": "finance@globalacademy.edu"
  },
  "analyticsAvailable": true,
  "analyticsVersion": "1.0"
}
```

---

### 2. Outstanding Summary (`GET /child/:studentId/finance/summary?academicYearId=`)
```json
{
  "totalOutstanding": 25000,
  "overdueAmount": 10000,
  "upcomingAmount": 15000,
  "paidThisYear": 20000,
  "concessionAmount": 5000,
  "lateFeeAmount": 500
}
```

---

### 3. Installments (`GET /child/:studentId/finance/installments?academicYearId=`)
```json
[
  {
    "id": 1,
    "sequence": 1,
    "name": "Term 1",
    "feeHeadName": "Tuition Fee",
    "dueDate": "2026-04-01",
    "plannedAmount": 20000,
    "discountAmount": 2000,
    "netAmount": 18000,
    "paidAmount": 18000,
    "remainingAmount": 0,
    "progress": 100,
    "displayStatus": "PAID",
    "allocations": [
      {
        "amount": 18000,
        "date": "2026-03-25",
        "method": "UPI"
      }
    ]
  }
]
```

---

### 4. Fee Breakdown (`GET /child/:studentId/finance/breakdown?academicYearId=`)
```json
[
  {
    "feeHead": "Tuition Fee",
    "originalAmount": 40000,
    "discount": 4000,
    "paid": 20000,
    "outstanding": 16000,
    "finalAmount": 36000
  }
]
```

---

### 5. Payments History (`GET /child/:studentId/finance/payments?academicYearId=`)
```json
[
  {
    "id": 1,
    "date": "2026-06-15",
    "amount": 20000,
    "method": "UPI",
    "reference": "UPI123456789",
    "collector": "WEB_ADMIN",
    "notes": "Term 1 Payment",
    "status": "COMPLETED",
    "receipt": {
      "id": 123,
      "number": "REC/2026-27/000123",
      "status": "GENERATED"
    },
    "allocations": [
      {
        "installmentId": 1,
        "installmentName": "Term 1",
        "allocatedAmount": 20000
      }
    ]
  }
]
```

---

### 6. Receipts Listing (`GET /child/:studentId/finance/receipts?academicYearId=`)
```json
[
  {
    "id": 123,
    "receiptNumber": "REC/2026-27/000123",
    "date": "2026-06-15",
    "amount": 20000,
    "paymentMethod": "UPI",
    "status": "GENERATED",
    "pdfAvailable": true
  }
]
```

---

### 7. Receipt Metadata (`GET /child/:studentId/finance/receipts/:id`)
```json
{
  "receiptNumber": "REC/2026-27/000123",
  "generatedAt": "2026-06-15T10:00:00.000Z",
  "amount": 20000,
  "status": "GENERATED",
  "paymentMethod": "UPI",
  "pdfAvailable": true
}
```
