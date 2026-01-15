# Task Manager Pro - Flask Backend API

A Python Flask backend providing analytics and import/export capabilities for Task Manager Pro.

## Features

- 📊 **Analytics Endpoints**: Get task summaries and productivity data
- 📤 **Export**: Export tasks as CSV or PDF
- 📥 **Import**: Import tasks from CSV files
- 🌐 **CORS Enabled**: Ready for local frontend development
- ⚠️ **Error Handling**: Comprehensive error handling for all endpoints

## Installation

### Prerequisites
- Python 3.8 or higher
- pip

### Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Run the server:
```bash
python app.py
```

The server will start on `http://localhost:5000`

## API Endpoints

### 1. Analytics Summary
Get overall task statistics.

**Endpoint:** `POST /api/analytics/summary`

**Request Body:**
```json
{
  "tasks": [
    {
      "id": 1234567890,
      "title": "Sample Task",
      "completed": true,
      "completedDate": "2026-01-14T10:30:00Z"
    }
  ]
}
```

**Response:**
```json
{
  "total_tasks": 10,
  "completed_tasks": 7,
  "completion_rate": 70.0,
  "current_streak": 3
}
```

### 2. Productivity Data
Get tasks completed per day for the last 7 days.

**Endpoint:** `POST /api/analytics/productivity`

**Request Body:**
```json
{
  "tasks": [...]
}
```

**Response:**
```json
{
  "productivity": [
    { "date": "2026-01-08", "count": 2 },
    { "date": "2026-01-09", "count": 3 },
    { "date": "2026-01-10", "count": 1 },
    { "date": "2026-01-11", "count": 0 },
    { "date": "2026-01-12", "count": 4 },
    { "date": "2026-01-13", "count": 2 },
    { "date": "2026-01-14", "count": 1 }
  ]
}
```

### 3. Export Tasks
Export tasks as CSV or PDF.

**Endpoint:** `POST /api/export?format=csv` or `POST /api/export?format=pdf`

**Request Body:**
```json
{
  "tasks": [
    {
      "title": "Complete project",
      "description": "Finish the final report",
      "priority": "high",
      "dueDate": "2026-01-20",
      "category": "Work",
      "completed": false,
      "createdDate": "2026-01-14T10:00:00Z"
    }
  ]
}
```

**Response:** File download (CSV or PDF)

### 4. Import Tasks
Import tasks from a CSV file.

**Endpoint:** `POST /api/import`

**Request:** `multipart/form-data` with a CSV file

**CSV Format:**
```csv
Title,Description,Priority,Due Date,Category,Completed,Created Date
Buy groceries,Get milk and eggs,low,2026-01-15,Personal,No,2026-01-14T10:00:00Z
Finish report,Complete Q4 analysis,high,2026-01-20,Work,No,2026-01-14T11:00:00Z
```

**Response:**
```json
{
  "tasks": [
    {
      "id": 1705227600000,
      "title": "Buy groceries",
      "description": "Get milk and eggs",
      "priority": "low",
      "dueDate": "2026-01-15",
      "category": "Personal",
      "completed": false,
      "createdDate": "2026-01-14T10:30:00Z"
    }
  ],
  "count": 2
}
```

## Testing with cURL

### Test Analytics Summary
```bash
curl -X POST http://localhost:5000/api/analytics/summary \
  -H "Content-Type: application/json" \
  -d '{"tasks": [{"id": 1, "completed": true, "completedDate": "2026-01-14T10:00:00Z"}]}'
```

### Test Productivity
```bash
curl -X POST http://localhost:5000/api/analytics/productivity \
  -H "Content-Type: application/json" \
  -d '{"tasks": [{"id": 1, "completed": true, "completedDate": "2026-01-14T10:00:00Z"}]}'
```

### Test CSV Export
```bash
curl -X POST "http://localhost:5000/api/export?format=csv" \
  -H "Content-Type: application/json" \
  -d '{"tasks": [{"title": "Test", "priority": "high"}]}' \
  --output tasks.csv
```

### Test PDF Export
```bash
curl -X POST "http://localhost:5000/api/export?format=pdf" \
  -H "Content-Type: application/json" \
  -d '{"tasks": [{"title": "Test", "priority": "high"}]}' \
  --output tasks.pdf
```

### Test CSV Import
```bash
curl -X POST http://localhost:5000/api/import \
  -F "file=@tasks.csv"
```

## Error Responses

All endpoints return appropriate HTTP status codes:

- `200 OK`: Successful request
- `400 Bad Request`: Invalid request data
- `404 Not Found`: Endpoint not found
- `500 Internal Server Error`: Server error

Error response format:
```json
{
  "error": "Error message description"
}
```

## CORS Configuration

CORS is enabled for all origins in development mode. For production, update the CORS configuration in `app.py`:

```python
CORS(app, resources={r"/api/*": {"origins": "https://yourdomain.com"}})
```

## Development

The server runs in debug mode by default. To disable debug mode for production:

```python
app.run(debug=False, host='0.0.0.0', port=5000)
```

## License

Part of Task Manager Pro application.
