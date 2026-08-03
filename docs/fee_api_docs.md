# Fee Management System - Phase 1 REST API Specifications

All endpoints require authorization tokens (Principal / Superadmin role) and automatically enforce multi-tenant isolation based on the user's `schoolId`.

---

## 1. Academic Year Management

### A. Create Academic Year
*   **POST** `/api/fees/academic-years`
*   **Request Headers:** `Authorization: Bearer <token>`
*   **Request Body:**
    ```json
    {
      "name": "2026-27",
      "startDate": "2026-04-01",
      "endDate": "2027-03-31",
      "status": "ACTIVE"
    }
    ```
*   **Response (201 Created):**
    ```json
    {
      "success": true,
      "data": {
        "id": 1,
        "schoolId": 1,
        "name": "2026-27",
        "startDate": "2026-04-01",
        "endDate": "2027-03-31",
        "status": "ACTIVE"
      }
    }
    ```

### B. Update Academic Year
*   **PUT** `/api/fees/academic-years/:id`
*   **Request Body:** (Partial updates allowed)
    ```json
    {
      "name": "2026-27 (revised)"
    }
    ```

### C. Activate Academic Year
*   **POST** `/api/fees/academic-years/:id/activate`
*   **Description:** Set status to `ACTIVE`. Automatically closes other active academic years.

### D. Archive Academic Year
*   **POST** `/api/fees/academic-years/:id/archive`
*   **Description:** Archives year. Active academic years cannot be archived.

---

## 2. Financial Settings

### A. Retrieve Settings
*   **GET** `/api/fees/settings`
*   **Response (200 OK):**
    ```json
    {
      "success": true,
      "data": {
        "schoolId": 1,
        "receiptPrefix": "DPS",
        "receiptFormat": "DPS/[YEAR]/[SEQ]",
        "currency": "INR",
        "timezone": "Asia/Kolkata",
        "decimalPrecision": 2
      }
    }
    ```

### B. Update Settings
*   **PUT** `/api/fees/settings`
*   **Request Body:**
    ```json
    {
      "receiptPrefix": "DPS",
      "receiptFormat": "DPS/[YEAR]/[SEQ]",
      "currency": "INR",
      "timezone": "Asia/Kolkata",
      "decimalPrecision": 2
    }
    ```

---

## 3. Fee Heads

### A. Create Fee Head
*   **POST** `/api/fees/heads`
*   **Request Body:**
    ```json
    {
      "name": "Tuition Fee",
      "classification": "MANDATORY",
      "recurrence": "RECURRING",
      "displayOrder": 2
    }
    ```

### B. Update Fee Head
*   **PUT** `/api/fees/heads/:id`

### C. Delete/Archive Fee Head
*   **DELETE** `/api/fees/heads/:id`
*   **Description:** Hard-deletes if never referenced; otherwise soft-archives automatically.

---

## 4. Fee Structures & Builder

### A. Create Fee Structure
*   **POST** `/api/fees/structures`
*   **Request Body:**
    ```json
    {
      "academicYearId": 1,
      "name": "High School Tuition Pack",
      "effectiveFrom": "2026-04-01",
      "effectiveTo": "2027-03-31",
      "installmentSchedule": [
        { "sequence": 1, "name": "Term 1", "percentage": 50, "dueDate": "2026-04-10" },
        { "sequence": 2, "name": "Term 2", "percentage": 50, "dueDate": "2026-10-10" }
      ],
      "items": [
        { "feeHeadId": 1, "amount": 12000.00 },
        { "feeHeadId": 2, "amount": 8000.00 }
      ]
    }
    ```

### B. Duplicate Fee Structure
*   **POST** `/api/fees/structures/:id/duplicate`

### C. Create New Draft Version
*   **POST** `/api/fees/structures/:id/version`

---

## 5. Unified Fee Assignments & Overrides

### A. Assign Structure (Class/Student)
*   **POST** `/api/fees/assignments`
*   **Request Body (Class-level):**
    ```json
    {
      "academicYearId": 1,
      "feeStructureId": 2,
      "assignmentType": "CLASS",
      "classId": 3,
      "remarks": "Assigned standard fee to Class 10"
    }
    ```
*   **Request Body (Student-level Override):**
    ```json
    {
      "academicYearId": 1,
      "feeStructureId": 4,
      "assignmentType": "STUDENT",
      "studentFinancialAccountId": 5,
      "remarks": "Sports discount package override"
    }
    ```

### B. Close Assignment
*   **DELETE** `/api/fees/assignments/:id`
*   **Description:** Soft-closes active assignments, keeping history and records intact.

---

## 6. Accounts & Ledger Retrievals

### A. Get Financial Accounts
*   **GET** `/api/fees/accounts`
*   **Query Params:** `search`, `classId`, `status`

### B. Get Account Details (with Schedules)
*   **GET** `/api/fees/accounts/:id`
*   **Response (200 OK):** Includes permanent installment schedules, student data, and history list.
