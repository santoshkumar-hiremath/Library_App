import sqlite3
import os
from flask import Flask, jsonify, request, send_from_directory
from werkzeug.utils import secure_filename

# --- Configuration ---
app = Flask(__name__, static_url_path='', static_folder='static')
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # Max 16MB file size
DATABASE = 'library.db'

# Ensure the upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# --- Database Initialization Functions ---
def get_db_connection():
    """Establishes a connection to the SQLite database."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row  # Allows accessing columns by name
    return conn

def init_db():
    """Initializes the database structure if it doesn't exist."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Drop existing tables to easily apply new schema (WARNING: Clears all data)
    cursor.execute("DROP TABLE IF EXISTS books")
    cursor.execute("DROP TABLE IF EXISTS issued_books")
        
    # 1. The main 'books' table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            
            -- Physical Book Fields 
            is_physical BOOLEAN NOT NULL DEFAULT 0,
            total_copies INTEGER NOT NULL DEFAULT 0,
            rack_location TEXT DEFAULT NULL,
            shelf_location TEXT DEFAULT NULL,
            
            -- Digital Book Fields 
            is_digital BOOLEAN NOT NULL DEFAULT 0,
            digital_filepath TEXT DEFAULT NULL
        );
    """)

    # 2. UPDATED: Table to track issued books (Added grade and division)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS issued_books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id INTEGER NOT NULL,
            student_name TEXT NOT NULL,
            roll_number TEXT NOT NULL,
            grade TEXT DEFAULT NULL,       -- NEW FIELD
            division TEXT DEFAULT NULL,    -- NEW FIELD
            issue_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            return_date DATETIME DEFAULT NULL, -- NULL means currently borrowed
            FOREIGN KEY (book_id) REFERENCES books (id)
        );
    """)
    conn.commit()
    conn.close()
    print("Database structure updated for loan management (Grade/Division added). (Note: Old data was cleared.)")

# Initialize the database when the server starts
init_db()

# --- Routes (API Endpoints) ---

@app.route('/')
def index():
    """Serves the main HTML page from the static directory."""
    # Assuming index.html is in the static folder for Flask serving
    return send_from_directory('static', 'index.html')

@app.route('/api/books', methods=['GET'])
def get_books():
    """
    API endpoint to retrieve all books and calculate current availability.
    Now includes active loan details for display.
    """
    conn = get_db_connection()
    
    # 1. Get all books
    books_data = conn.execute('SELECT * FROM books ORDER BY title ASC').fetchall()
    
    # 2. Get detailed active loans (only books where return_date IS NULL)
    loan_details = conn.execute("""
        SELECT 
            id AS loan_id, book_id, student_name, roll_number, grade, division, issue_date
        FROM issued_books
        WHERE return_date IS NULL
    """).fetchall()
    
    conn.close()

    # Convert loan_details to a dictionary where key is book_id and value is a list of active loans
    loan_map = {}
    for loan in loan_details:
        loan_dict = dict(loan)
        book_id = loan_dict['book_id']
        if book_id not in loan_map:
            loan_map[book_id] = []
        loan_map[book_id].append(loan_dict)
    
    books_list = []
    for book in books_data:
        book_dict = dict(book)
        book_id = book_dict['id']
        
        active_loans = loan_map.get(book_id, [])
        borrowed = len(active_loans)
        
        # Attach the list of active loans (NEW)
        book_dict['active_loans'] = active_loans
        
        # Calculate available copies
        if book_dict['is_physical']:
            book_dict['borrowed_copies'] = borrowed
            book_dict['available_copies'] = book_dict['total_copies'] - borrowed
        else:
            book_dict['borrowed_copies'] = 0
            book_dict['available_copies'] = 0 # Digital books don't track availability this way
            
        books_list.append(book_dict)
        
    return jsonify(books_list)


@app.route('/api/books', methods=['POST'])
def add_book():
    """API endpoint to handle adding a new book, including file upload."""
    
    # 1. Get Form Data (no changes here)
    title = request.form.get('title')
    author = request.form.get('author')
    book_type = request.form.get('bookType')
    
    if not title or not author or book_type not in ['physical', 'digital', 'both']:
        return jsonify({'message': 'Missing required book details or type'}), 400
    
    is_physical = book_type in ['physical', 'both']
    is_digital = book_type in ['digital', 'both']

    # Physical details
    total_copies = 0
    rack_location = None
    shelf_location = None
    if is_physical:
        try:
            total_copies = int(request.form.get('copies', 0))
        except (TypeError, ValueError):
            total_copies = 0
        rack_location = request.form.get('rackLocation')
        shelf_location = request.form.get('shelfLocation')

    # 2. Handle Digital File Upload (no changes here)
    digital_filepath = None
    if is_digital:
        if 'digitalFile' in request.files and request.files['digitalFile'].filename != '':
            f = request.files['digitalFile']
            filename = secure_filename(f.filename)
            digital_filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            f.save(digital_filepath)
            print(f"Digital file saved to: {digital_filepath}")

    # 3. Save to Database
    try:
        conn = get_db_connection()
        conn.execute(
            """
            INSERT INTO books 
            (title, author, is_physical, total_copies, rack_location, shelf_location, is_digital, digital_filepath) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (title, author, is_physical, total_copies, rack_location, shelf_location, is_digital, digital_filepath)
        )
        conn.commit()
        conn.close()
        return jsonify({'message': 'Book added successfully!'}), 201
    except sqlite3.Error as e:
        print(f"Database error: {e}")
        return jsonify({'message': 'Database error occurred.'}), 500

@app.route('/api/download/<int:book_id>', methods=['GET'])
def download_book(book_id):
    """API endpoint to download the digital file for a given book ID."""
    conn = get_db_connection()
    book = conn.execute('SELECT digital_filepath FROM books WHERE id = ?', (book_id,)).fetchone()
    conn.close()

    if not book or not book['digital_filepath']:
        return jsonify({'message': 'Digital file not found for this book.'}), 404

    # Path sanitization and sending logic 
    directory = os.path.dirname(book['digital_filepath'])
    filename = os.path.basename(book['digital_filepath'])
    
    if directory != app.config['UPLOAD_FOLDER']:
        return jsonify({'message': 'Invalid file path.'}), 500

    return send_from_directory(
        app.config['UPLOAD_FOLDER'], 
        filename, 
        as_attachment=True
    )

@app.route('/api/issue', methods=['POST'])
def issue_book():
    """UPDATED API endpoint to log a book loan (now includes grade/division)."""
    data = request.json
    book_id = data.get('bookId')
    student_name = data.get('studentName')
    roll_number = data.get('rollNumber')
    grade = data.get('grade')        # NEW
    division = data.get('division')  # NEW

    if not book_id or not student_name or not roll_number or not grade or not division:
        return jsonify({'message': 'Missing required fields: book ID, student name, roll number, grade, or division.'}), 400

    try:
        conn = get_db_connection()
        
        # 1. Check book existence and availability (critical step)
        books_data = conn.execute('SELECT total_copies, is_physical FROM books WHERE id = ?', (book_id,)).fetchone()
        
        if not books_data or not books_data['is_physical']:
            conn.close()
            return jsonify({'message': 'Book not found or is not a physical copy.'}), 404
            
        total_copies = books_data['total_copies']
        
        # Get active loan count
        loan_count = conn.execute("""
            SELECT COUNT(id) AS borrowed_count
            FROM issued_books
            WHERE book_id = ? AND return_date IS NULL
        """, (book_id,)).fetchone()['borrowed_count']
        
        available = total_copies - loan_count
        
        if available <= 0:
            conn.close()
            return jsonify({'message': 'All physical copies of this book are currently borrowed.'}), 409 # Conflict
            
        # 2. Log the loan (UPDATED SQL)
        conn.execute(
            "INSERT INTO issued_books (book_id, student_name, roll_number, grade, division) VALUES (?, ?, ?, ?, ?)",
            (book_id, student_name, roll_number, grade, division)
        )
        conn.commit()
        conn.close()
        return jsonify({'message': f'Book ID {book_id} issued successfully to {student_name} ({grade}/{division}).'}), 201
        
    except sqlite3.Error as e:
        print(f"Database error during issue: {e}")
        return jsonify({'message': 'Database error occurred during loan logging.'}), 500

@app.route('/api/loan/<int:loan_id>', methods=['GET'])
def get_loan_details(loan_id):
    """
    NEW: API endpoint to fetch details of a specific active loan for verification.
    """
    conn = get_db_connection()
    loan_info = conn.execute("""
        SELECT 
            ib.id AS loan_id, 
            ib.book_id, 
            ib.student_name, 
            ib.roll_number, 
            ib.grade, 
            ib.division, 
            ib.issue_date,
            b.title,
            b.author
        FROM issued_books ib
        JOIN books b ON ib.book_id = b.id
        WHERE ib.id = ? AND ib.return_date IS NULL
    """, (loan_id,)).fetchone()
    conn.close()

    if loan_info:
        return jsonify(dict(loan_info)), 200
    else:
        return jsonify({'message': 'Active loan not found for this ID.'}), 404


@app.route('/api/return/<int:loan_id>', methods=['POST'])
def return_book(loan_id):
    """API endpoint to mark a book as returned."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Check if the loan exists and is currently open (return_date IS NULL)
        loan = cursor.execute(
            "SELECT book_id FROM issued_books WHERE id = ? AND return_date IS NULL", 
            (loan_id,)
        ).fetchone()
        
        if not loan:
            conn.close()
            return jsonify({'message': 'Loan not found or book already returned.'}), 404
        
        # Update the loan record with the current timestamp
        cursor.execute(
            "UPDATE issued_books SET return_date = CURRENT_TIMESTAMP WHERE id = ?", 
            (loan_id,)
        )
        conn.commit()
        conn.close()
        
        return jsonify({'message': f'Book (Loan ID: {loan_id}) successfully returned.'}), 200
        
    except sqlite3.Error as e:
        print(f"Database error during return: {e}")
        return jsonify({'message': 'Database error occurred during book return.'}), 500

if __name__ == '__main__':
    print("Flask server running. Accessible at http://<your-laptop-ip>:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)