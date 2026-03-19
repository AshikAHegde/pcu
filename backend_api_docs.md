# Backend API Documentation

This file documents the exact structure of the APIs built for the Scholarship application system, including core routes, expected request payloads, and typical server responses.

---

## 1. Schemes API
Provides information about available scholarships and validation rules.

### 1.1 List All Schemes
- **URL**: `/api/v1/schemes`
- **Method**: `GET`
- **Description**: Retrieves brief info on all schemes.

**Response** (`200 OK`)
```json
{
  "schemes": [
    {
      "scheme_id": "EBC_DTE",
      "scheme_name": "Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti Yojna (EBC)"
    }
  ]
}
```

### 1.2 Get Scheme Details
- **URL**: `/api/v1/schemes/:id` (eg. `/api/v1/schemes/EBC_DTE`)
- **Method**: `GET`
- **Description**: Fetches the complete scheme rules and requirements payload.

**Response** (`200 OK`)
```json
{
  "scheme_id": "EBC_DTE",
  "scheme_name": "Rajarshi Chhatrapati Shahu Maharaj ...",
  "required_fields": { ... },
  "documents_required": [],
  "eligibility_rules": { ... }
}
```

---

## 2. Applications API
Handles creating and updating application states.

### 2.1 Create Application
- **URL**: `/api/v1/applications`
- **Method**: `POST`
- **Description**: Saves a draft application template.

**Request Body Example**
```json
{
  "scheme_id": "EBC_DTE",
  "user_data": {
    "personal": { "full_name": "Test User", "mobile": "1234567890" }
  },
  "documents": { "Bonafide": "Bonafide.pdf" }
}
```

**Response** (`201 Created`)
```json
{
  "application_id": "cdc23925-328f-4ed1-881b-56d8203df3ef",
  "status": "draft"
}
```

### 2.2 List All Applications
- **URL**: `/api/v1/applications`
- **Method**: `GET`
- **Description**: Returns all applications stored in the in-memory cache.

**Response** (`200 OK`)
```json
{
  "applications": [
    {
      "id": "cdc23925-328f-4ed1-881b-56d8203df3ef",
      "scheme_id": "EBC_DTE",
      "user_data": { ... },
      "status": "draft"
    }
  ]
}
```

### 2.3 Get Application
- **URL**: `/api/v1/applications/:id`
- **Method**: `GET`
- **Description**: Read a saved application back.

**Response** (`200 OK`)
```json
{
  "id": "cdc23925-328f-4ed1-881b-56d8203df3ef",
  "scheme_id": "EBC_DTE",
  "user_data": { ... },
  "documents": { ... },
  "status": "draft",
  "created_at": "2026-03-19T14:24:28.000Z"
}
```

---

## 3. Validate API
Evaluates application readiness against scheme conditions.

### 3.1 Validate
- **URL**: `/api/v1/validate`
- **Method**: `POST`

**Request Body**
```json
{
  "application_id": "cdc23925-328f-4ed1-881b-56d8203df3ef"
}
```

**Response** (`200 OK`)
```json
{
  "status": "valid",
  "missing_fields": [],
  "missing_documents": [],
  "eligibility": "pass"
}
```
*(Note: If validation fails, `missing_fields` list what input fields are required/blank on the form.)*
