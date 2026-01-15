from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from datetime import datetime, timedelta
from io import BytesIO, StringIO
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.units import inch
import csv
import json
app = Flask(__name__)
CORS(app)  
def calculate_streak(tasks):
    """Calculate current streak of consecutive days with completed tasks"""
    if not tasks:
        return 0
    completed_tasks = [t for t in tasks if t.get('completed')]
    if not completed_tasks:
        return 0
    completion_dates = []
    for task in completed_tasks:
        if 'completedDate' in task:
            try:
                date = datetime.fromisoformat(task['completedDate'].replace('Z', '+00:00'))
                completion_dates.append(date.date())
            except:
                pass
    if not completion_dates:
        return 0
    completion_dates = sorted(set(completion_dates), reverse=True)
    today = datetime.now().date()
    streak = 0
    current_date = today
    for date in completion_dates:
        if date == current_date:
            streak += 1
            current_date -= timedelta(days=1)
        elif date < current_date:
            break
    return streak
def get_productivity_data(tasks, days=7):
    """Get tasks completed per day for the last N days"""
    end_date = datetime.now().date()
    start_date = end_date - timedelta(days=days-1)
    productivity = []
    for i in range(days):
        date = start_date + timedelta(days=i)
        productivity.append({
            'date': date.isoformat(),
            'count': 0
        })
    for task in tasks:
        if task.get('completed') and 'completedDate' in task:
            try:
                completion_date = datetime.fromisoformat(task['completedDate'].replace('Z', '+00:00')).date()
                if start_date <= completion_date <= end_date:
                    days_diff = (completion_date - start_date).days
                    if 0 <= days_diff < days:
                        productivity[days_diff]['count'] += 1
            except:
                pass
    return productivity
@app.route('/api/analytics/summary', methods=['POST'])
def analytics_summary():
    """
    Get analytics summary
    Expected JSON body: { "tasks": [...] }
    Returns: { total_tasks, completed_tasks, completion_rate, current_streak }
    """
    try:
        data = request.get_json()
        if not data or 'tasks' not in data:
            return jsonify({'error': 'Missing tasks data'}), 400
        tasks = data['tasks']
        total_tasks = len(tasks)
        completed_tasks = sum(1 for task in tasks if task.get('completed'))
        completion_rate = round((completed_tasks / total_tasks * 100) if total_tasks > 0 else 0, 1)
        current_streak = calculate_streak(tasks)
        return jsonify({
            'total_tasks': total_tasks,
            'completed_tasks': completed_tasks,
            'completion_rate': completion_rate,
            'current_streak': current_streak
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/api/analytics/productivity', methods=['POST'])
def analytics_productivity():
    """
    Get productivity data for the last 7 days
    Expected JSON body: { "tasks": [...] }
    Returns: Array of { date, count } for last 7 days
    """
    try:
        data = request.get_json()
        if not data or 'tasks' not in data:
            return jsonify({'error': 'Missing tasks data'}), 400
        tasks = data['tasks']
        productivity = get_productivity_data(tasks, days=7)
        return jsonify({'productivity': productivity})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/api/export', methods=['POST'])
def export_tasks():
    """
    Export tasks as CSV or PDF
    Expected JSON body: { "tasks": [...] }
    Query param: format=csv or format=pdf (default: csv)
    """
    try:
        data = request.get_json()
        if not data or 'tasks' not in data:
            return jsonify({'error': 'Missing tasks data'}), 400
        tasks = data['tasks']
        export_format = request.args.get('format', 'csv').lower()
        if export_format == 'csv':
            return export_csv(tasks)
        elif export_format == 'pdf':
            return export_pdf(tasks)
        else:
            return jsonify({'error': 'Invalid format. Use csv or pdf'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500
def export_csv(tasks):
    """Export tasks as CSV file"""
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(['Title', 'Description', 'Priority', 'Due Date', 'Category', 'Completed', 'Created Date'])
    for task in tasks:
        writer.writerow([
            task.get('title', ''),
            task.get('description', ''),
            task.get('priority', ''),
            task.get('dueDate', ''),
            task.get('category', ''),
            'Yes' if task.get('completed') else 'No',
            task.get('createdDate', '')
        ])
    output.seek(0)
    byte_output = BytesIO(output.getvalue().encode('utf-8'))
    return send_file(
        byte_output,
        mimetype='text/csv',
        as_attachment=True,
        download_name=f'tasks_export_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv'
    )
def export_pdf(tasks):
    """Export tasks as PDF file"""
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter)
    elements = []
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('
        spaceAfter=30
    )
    title = Paragraph("Task Manager Pro - Tasks Export", title_style)
    elements.append(title)
    elements.append(Spacer(1, 0.2*inch))
    total = len(tasks)
    completed = sum(1 for t in tasks if t.get('completed'))
    summary_text = f"Total Tasks: {total} | Completed: {completed} | Pending: {total - completed}"
    summary = Paragraph(summary_text, styles['Normal'])
    elements.append(summary)
    elements.append(Spacer(1, 0.3*inch))
    table_data = [['Title', 'Priority', 'Due Date', 'Status']]
    for task in tasks:
        table_data.append([
            task.get('title', '')[:40],  
            task.get('priority', '').upper(),
            task.get('dueDate', 'No date'),
            '✓ Done' if task.get('completed') else 'Pending'
        ])
    table = Table(table_data, colWidths=[3*inch, 1*inch, 1.5*inch, 1*inch])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 12),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -1), 10),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey])
    ]))
    elements.append(table)
    doc.build(elements)
    buffer.seek(0)
    return send_file(
        buffer,
        mimetype='application/pdf',
        as_attachment=True,
        download_name=f'tasks_export_{datetime.now().strftime("%Y%m%d_%H%M%S")}.pdf'
    )
@app.route('/api/import', methods=['POST'])
def import_tasks():
    """
    Import tasks from CSV file
    Expected: multipart/form-data with 'file' field
    Returns: { "tasks": [...] }
    """
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        if not file.filename.endswith('.csv'):
            return jsonify({'error': 'File must be a CSV'}), 400
        stream = StringIO(file.stream.read().decode('utf-8'))
        csv_reader = csv.DictReader(stream)
        tasks = []
        for row in csv_reader:
            task = {
                'id': int(datetime.now().timestamp() * 1000),  
                'title': row.get('Title', '').strip(),
                'description': row.get('Description', '').strip(),
                'priority': row.get('Priority', 'medium').lower(),
                'dueDate': row.get('Due Date', '').strip(),
                'category': row.get('Category', '').strip(),
                'completed': row.get('Completed', '').lower() in ['yes', 'true', '1'],
                'createdDate': datetime.now().isoformat()
            }
            if task['title']:
                tasks.append(task)
        return jsonify({
            'tasks': tasks,
            'count': len(tasks)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404
@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500
@app.errorhandler(400)
def bad_request(error):
    return jsonify({'error': 'Bad request'}), 400
if __name__ == '__main__':
    print("🚀 Task Manager Pro API Server")
    print("📍 Running on http://localhost:5001")
    print("📊 Available endpoints:")
    print("   POST /api/analytics/summary")
    print("   POST /api/analytics/productivity")
    print("   POST /api/export?format=csv")
    print("   POST /api/export?format=pdf")
    print("   POST /api/import")
    print("\n✨ CORS enabled for local development\n")
    app.run(debug=True, host='0.0.0.0', port=5001)
