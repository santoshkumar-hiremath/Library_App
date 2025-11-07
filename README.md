Digital Library Management System

This is a single-page web application designed to manage a school or small organization's library inventory, including book cataloging, issuing, and returning physical and digital copies. It features a role-based access control system to differentiate between Librarian and Student users.

🚀 Features

Core Functionality

Book Cataloging: Add new books, specifying physical copies (with location) and/or digital files.

Inventory Tracking: Real-time tracking of available physical copies.

Search Interface: Fast search by title, author, or Book ID.

Role-Based Access Control

The application uses session-based authentication with hardcoded credentials for simplicity:

Role

Password

Access Level

Librarian

admin123

Full access (Add books, Manage Loans, View active borrowers).

Student

student123

Search only (View book details, location, and download digital copies).

Loan Management

Issue Book: Log a new loan transaction by specifying the Book ID and student details.

Return Verification: A two-step process for returns:

Librarian enters the Loan ID and verifies details (Book Title, Student Name, etc.).

Librarian confirms the return to update the inventory.

Key Search Details

All Users can see the Rack and Shelf location for physical books in the search results.

Only Librarians can view the names and Loan IDs of students who currently have books borrowed.

🛠️ Project Structure

The application is split into three main files:

index.html: The single-page interface structure, including all tabs, forms, and the login area.

script.js: Contains all client-side logic, API calls, DOM manipulation, state management (including login/logout and role control), and access checks.

server.py: The Flask backend application that manages the library data (using a JSON file as a simple database) and handles all API routes (/api/books, /api/issue, /api/return, /api/loan, /api/download).

⚙️ Setup and Installation

Prerequisites

Python 3.x

pip (Python package installer)

1. Backend Setup (server.py)

The backend requires Flask and Flask-CORS to run the API:

# Install required Python packages
pip install Flask Flask-CORS


To start the server, run the following command in your terminal from the project directory:

python server.py


The server will typically run on http://127.0.0.1:5000 or http://100.65.0.1:5000.

2. Frontend Access (index.html & script.js)

The frontend (index.html and script.js) communicates with the backend via the hardcoded BASE_URL in script.js.

Ensure the BASE_URL in script.js matches the address where your server.py is running (e.g., http://100.65.0.1:5000/api).

Open the index.html file in any modern web browser to access the application.

3. Login Credentials

When the application loads, select your role and use the corresponding password to log in:

Librarian Password: admin123

Student Password: student123
