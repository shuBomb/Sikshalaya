# Parent Module API Reference

This document serves as the single source of truth for the Parent Module APIs in Sikshalaya. It covers Authentication, Student Dashboard, Notifications, and Parent Profile Management, complete with request/response DTOs, headers, and code examples.

---

## 🔑 Authentication APIs

### 1. Send OTP
* **Route**: `/api/auth/parent/send-otp`
* **Method**: `POST`
* **Authentication**: None
* **Headers**: `Content-Type: application/json`
* **Request Payload**:
  ```json
  {
    "phone": "9999999999"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "OTP sent successfully",
    "otp": "123456" // Returned in development/test environments ONLY
  }
  ```
* **Error Responses**:
  * **400 Bad Request**: Mising phone number or invalid phone format.
  * **404 Not Found**: No active parent/guardian registered with this phone number.

---

### 2. Verify OTP (Login)
* **Route**: `/api/auth/parent/verify-otp`
* **Method**: `POST`
* **Authentication**: None
* **Headers**: `Content-Type: application/json`
* **Request Payload**:
  ```json
  {
    "phone": "9999999999",
    "otp": "123456"
  }
  ```
* **Success Response (200 OK)**:
  * *Sets cookie: `token=jwt_token_value; HttpOnly; Secure; Path=/`*
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 37,
      "name": "Parent A",
      "email": "parenta@test.com",
      "phone": "+919999999999",
      "avatar": null,
      "avatarUrl": null,
      "role": "parent"
    }
  }
  ```
* **Error Responses**:
  * **400 Bad Request**: Invalid/expired OTP code or wrong phone format.
  * **429 Too Many Requests**: Brute-force block triggered. Account locked for 15 minutes.

---

### 3. Get Session Data
* **Route**: `/api/auth/parent/me`
* **Method**: `GET`
* **Authentication**: Required (`protect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "user": {
      "id": 37,
      "name": "Parent A",
      "email": "parenta@test.com",
      "phone": "+919999999999",
      "avatar": "/uploads/profile-images/parent-37-1718100000.png",
      "avatarUrl": "http://localhost:5000/uploads/profile-images/parent-37-1718100000.png",
      "role": "parent"
    }
  }
  ```
* **Error Responses**:
  * **401 Unauthorized**: Missing, expired, or invalid JWT.

---

### 4. Logout parent
* **Route**: `/api/auth/parent/logout`
* **Method**: `POST`
* **Authentication**: Required (`protect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Logged out successfully"
  }
  ```

---

## 📊 Parent Dashboard APIs

### 5. List Linked Children
* **Route**: `/api/parent/children`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentOnly` role verify)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "children": [
      {
        "id": 4,
        "name": "Anjali Nair",
        "rollNumber": "101",
        "classNum": 9,
        "section": "A",
        "schoolName": "Gurugram Branch"
      }
    ]
  }
  ```
* **Error Responses**:
  * **403 Forbidden**: Authenticated user role is not `'parent'`.

---

### 6. Get Child Basic Profile
* **Route**: `/api/parent/child/:studentId`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect` verification)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "child": {
      "id": 4,
      "name": "Anjali Nair",
      "rollNumber": "101",
      "className": "Class 9A",
      "schoolName": "Gurugram Branch",
      "admissionNumber": "ADM-2023-004"
    }
  }
  ```
* **Error Responses**:
  * **403 Forbidden**: Student is not linked to parent, inactive, or not found.

---

### 7. Get Child Dashboard Summary
* **Route**: `/api/parent/child/:studentId/dashboard`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "metrics": {
      "attendanceRate": 94.5,
      "behaviourScore": 12,
      "pendingFeesCount": 1
    },
    "recentAssessments": [
      {
        "id": 15,
        "title": "Unit Test 1 - Real Numbers",
        "type": "unit_test",
        "marksObtained": 22.5,
        "maxMarks": 25,
        "isAbsent": false,
        "scheduledFor": "2026-06-05"
      }
    ],
    "notices": [
      {
        "id": 1,
        "title": "Summer Vacation Schedule",
        "content": "School will remain closed from June 15 to July 15...",
        "date": "2026-06-10"
      }
    ]
  }
  ```

---

### 8. Get Child Attendance Records
* **Route**: `/api/parent/child/:studentId/attendance`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect`)
* **Headers**: `Authorization: Bearer <token>`
* **Query Parameters**:
  * `from`: `YYYY-MM-DD` (Optional date filter)
  * `to`: `YYYY-MM-DD` (Optional date filter)
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "summary": {
      "totalDays": 20,
      "present": 18,
      "absent": 2,
      "rate": 90.0
    },
    "logs": [
      {
        "date": "2026-06-11",
        "status": "present",
        "remarks": ""
      },
      {
        "date": "2026-06-10",
        "status": "absent",
        "remarks": "Sick leave requested"
      }
    ]
  }
  ```

---

### 9. Get Child Fee Summary & Invoices
* **Route**: `/api/parent/child/:studentId/fees`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "summary": {
      "totalDue": 15000,
      "totalPaid": 5000,
      "totalOverdue": 10000
    },
    "invoices": [
      {
        "id": 8,
        "title": "Quarter 1 Tuition Fee",
        "amount": 10000,
        "paidAmount": 0,
        "status": "overdue",
        "dueDate": "2026-05-31"
      },
      {
        "id": 9,
        "title": "Quarter 2 Tuition Fee",
        "amount": 10000,
        "paidAmount": 5000,
        "status": "pending",
        "dueDate": "2026-08-31"
      }
    ]
  }
  ```

---

### 10. Get Child Published Academic Grades
* **Route**: `/api/parent/child/:studentId/assessments`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "assessments": [
      {
        "assessmentId": 14,
        "title": "Class Test - Trigonometry",
        "type": "class_test",
        "chapterNumber": 4,
        "chapterName": "Introduction to Trigonometry",
        "marksObtained": 18,
        "maxMarks": 20,
        "isAbsent": false,
        "passStatus": "pass",
        "date": "2026-06-08"
      }
    ]
  }
  ```

---

### 11. Get Child Behaviour Logs
* **Route**: `/api/parent/child/:studentId/behaviour`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentChildProtect`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "score": 8,
    "logs": [
      {
        "id": 2,
        "weight": -5,
        "category": "Negative Behaviour",
        "reason": "Disruptive classroom conduct",
        "note": "Spoke out of turn during class hours.",
        "date": "2026-06-09"
      },
      {
        "id": 1,
        "weight": 3,
        "category": "Positive Behaviour",
        "reason": "Excellent participation",
        "note": "Answered multiple advanced questions.",
        "date": "2026-06-05"
      }
    ]
  }
  ```

---

## 🔔 Parent Notification APIs

### 12. List Active Notifications
* **Route**: `/api/parent/notifications`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Authorization: Bearer <token>`
* **Query Parameters**:
  * `page`: `1` (Default)
  * `limit`: `20` (Default)
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "count": 1,
    "notifications": [
      {
        "id": 122,
        "title": "Absent Alert",
        "message": "Anjali Nair was marked absent on 2026-06-11",
        "category": "attendance",
        "actionUrl": "/parent/child/4/attendance",
        "isRead": false,
        "createdAt": "2026-06-11T09:12:00.000Z"
      }
    ]
  }
  ```

---

### 13. Get Unread Notifications Count
* **Route**: `/api/parent/notifications/unread-count`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "unreadCount": 1
  }
  ```

---

## 👤 Parent Profile APIs

### 14. Get Parent Profile
* **Route**: `/api/parent/profile`
* **Method**: `GET`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "profile": {
      "id": 37,
      "name": "Parent A",
      "email": "parenta@test.com",
      "phone": "+919999999999",
      "avatar": "/uploads/profile-images/parent-37-1781184574447.jpg",
      "avatarUrl": "http://localhost:5000/uploads/profile-images/parent-37-1781184574447.jpg",
      "profileCompleted": false
    }
  }
  ```
* **Notes**:
  * If the avatar image does not physically exist on the server disk, both `avatar` and `avatarUrl` are automatically returned as `null` to prevent broken references.

---

### 15. Update Parent Profile
* **Route**: `/api/parent/profile`
* **Method**: `PUT`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Content-Type: application/json`, `Authorization: Bearer <token>`
* **Request Payload**:
  ```json
  {
    "name": "Parent A Updated",
    "email": "newemail@test.com"
  }
  ```
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "profile": {
      "id": 37,
      "name": "Parent A Updated",
      "email": "newemail@test.com",
      "phone": "+919999999999",
      "avatar": "/uploads/profile-images/parent-37-1781184574447.jpg",
      "avatarUrl": "http://localhost:5000/uploads/profile-images/parent-37-1781184574447.jpg",
      "profileCompleted": false
    }
  }
  ```
* **Notes**:
  * Trims whitespace and normalizes email casing to lowercase.
  * Updates both the `User` and `Guardian` records inside a single transaction.
  * Email must be globally unique; returns `400` if the email is already registered to another user ID.

---

### 16. Upload/Replace Avatar Image
* **Route**: `/api/parent/profile/avatar`
* **Method**: `POST`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Content-Type: multipart/form-data`, `Authorization: Bearer <token>`
* **Request Payload**:
  * Field key: `avatar`
  * Value: Binary file object (JPEG, JPG, or PNG; maximum size 2MB)
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Avatar uploaded successfully",
    "avatar": "/uploads/profile-images/parent-37-1781184574447.jpg",
    "avatarUrl": "http://localhost:5000/uploads/profile-images/parent-37-1781184574447.jpg"
  }
  ```
* **Error Responses**:
  * **400 Bad Request**: Triggered if the format is invalid (e.g. PDF/DOC) or file exceeds 2MB limit. Returns standardized message:
    ```json
    {
      "success": false,
      "message": "Only PNG and JPG images up to 2MB are allowed"
    }
    ```

---

### 17. Delete Avatar Image
* **Route**: `/api/parent/profile/avatar`
* **Method**: `DELETE`
* **Authentication**: Required (`protect`, `parentOnly`)
* **Headers**: `Authorization: Bearer <token>`
* **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Avatar removed successfully"
  }
  ```
* **Notes**:
  * Removes reference from `User` table (`avatar = null`) and unlinks the corresponding physical image from the server disk.
