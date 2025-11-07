// --- Configuration ---
const BASE_URL = 'http://100.65.0.1:5000/api'; 
const API_URL = `${BASE_URL}/books`; 
const ISSUE_URL = `${BASE_URL}/issue`; 
const RETURN_URL = `${BASE_URL}/return`; 
const LOAN_DETAILS_URL = `${BASE_URL}/loan`; 

// --- Credentials ---
const CREDENTIALS = {
    'Librarian': 'admin123', // Hardcoded password for Librarian
    'Student': 'student123'  // Hardcoded password for Student
};

// --- DOM Elements ---
const loginArea = document.getElementById('loginArea');
const mainApp = document.getElementById('mainApp');
const loginForm = document.getElementById('loginForm'); // NEW: Reference to the form
const passwordInput = document.getElementById('passwordInput');
const logoutBtn = document.getElementById('logoutBtn'); 

const bookForm = document.getElementById('bookForm');
const issueForm = document.getElementById('issueForm');
const returnForm = document.getElementById('returnForm'); 
const bookList = document.getElementById('bookList');
const searchBar = document.getElementById('searchBar');
const tabButtons = document.querySelectorAll('.tabs-container .tab-button');
const tabContents = document.querySelectorAll('.tab-content');
const issueMessage = document.getElementById('issueMessage');
const returnMessage = document.getElementById('returnMessage'); 
const loginMessage = document.getElementById('loginMessage');

// Elements for return verification
const returnLoanIdInput = document.getElementById('return_loanId');
const verifyLoanBtn = document.getElementById('verifyLoanBtn');
const loanDetailsDisplay = document.getElementById('loanDetailsDisplay');
const verifiedLoanIdHidden = document.getElementById('verified_loanId_hidden');


// Dynamic field elements for Add Book form
const bookTypeRadios = document.querySelectorAll('input[name="bookType"]');
const physicalFieldsDiv = document.getElementById('physicalFields');
const digitalFieldsDiv = document.getElementById('digitalFields');

const copiesInput = document.getElementById('copies');
const rackLocationInput = document.getElementById('rackLocation');
const shelfLocationInput = document.getElementById('shelfLocation');
const digitalFileInput = document.getElementById('digitalFile');


let library = []; 

// --- Role Management ---

function attemptLogin(role) {
    const enteredPassword = passwordInput.value;
    const requiredPassword = CREDENTIALS[role];

    loginMessage.textContent = ''; 
    loginMessage.classList.remove('error', 'success');
    
    if (enteredPassword === requiredPassword) {
        sessionStorage.setItem('userRole', role);
        sessionStorage.setItem('isAuthenticated', 'true');
        passwordInput.value = ''; // Clear password field
        loginMessage.textContent = `${role} logged in successfully!`;
        loginMessage.classList.add('success');
        checkUserRole();
    } else {
        loginMessage.textContent = `Login failed. The password for the ${role} account is incorrect.`;
        loginMessage.classList.add('error');
    }
}

// Handle the form submission
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const selectedRole = document.querySelector('input[name="userRole"]:checked');
    
    if (!selectedRole) {
        loginMessage.textContent = 'Please select a role (Librarian or Student) before logging in.';
        loginMessage.classList.add('error');
        return;
    }
    
    attemptLogin(selectedRole.value);
});


function getRole() {
    return sessionStorage.getItem('userRole');
}

function applyAccessControl(role) {
    const isLibrarian = role === 'Librarian';

    // Hide/Show tab buttons
    document.querySelector('.tab-button[data-tab="add"]').style.display = isLibrarian ? 'inline-block' : 'none';
    document.querySelector('.tab-button[data-tab="issue"]').style.display = isLibrarian ? 'inline-block' : 'none';
    
    // Show/Hide logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.style.display = 'inline-block';
    }


    // Handle current active tab if it's restricted
    const activeTabElement = document.querySelector('.tab-content.active');
    const activeTab = activeTabElement ? activeTabElement.id : 'search'; 

    if (!isLibrarian && (activeTab === 'add' || activeTab === 'issue')) {
        switchTab('search');
    }
}

function checkUserRole() {
    const role = getRole();
    // CRITICAL FIX: Check for both role AND explicit authentication status
    const isAuthenticated = sessionStorage.getItem('isAuthenticated') === 'true'; 

    if (role && isAuthenticated) {
        loginArea.style.display = 'none';
        mainApp.style.display = 'block';
        applyAccessControl(role);
        switchTab('search'); 
    } else {
        // If not authenticated, force login screen and clear potential stale session
        sessionStorage.removeItem('userRole');
        sessionStorage.removeItem('isAuthenticated'); 
        
        loginArea.style.display = 'block';
        mainApp.style.display = 'none';
        loginMessage.textContent = 'Please choose your access level and enter the password.';
        loginMessage.classList.remove('error', 'success');
        passwordInput.value = '';
        
        // Uncheck all radio buttons on logout/initial load
        document.querySelectorAll('input[name="userRole"]').forEach(radio => radio.checked = false);
    }
}

function logout() {
    sessionStorage.removeItem('userRole');
    sessionStorage.removeItem('isAuthenticated');
    checkUserRole(); // This will reset the UI to the login screen
    loginMessage.textContent = 'You have been successfully logged out.';
    loginMessage.classList.add('success');
}

// Attach logout handler
const potentialLogoutBtn = document.getElementById('logoutBtn');
if (potentialLogoutBtn) {
    potentialLogoutBtn.addEventListener('click', logout);
}

// --- Dynamic Form Handling (Add Book Tab) ---
function toggleBookFields() {
    const selectedType = document.querySelector('input[name="bookType"]:checked').value;
    
    // Reset requirements
    copiesInput.required = false;
    rackLocationInput.required = false;
    shelfLocationInput.required = false;
    
    if (selectedType === 'physical' || selectedType === 'both') {
        physicalFieldsDiv.style.display = 'block';
        copiesInput.required = true;
        rackLocationInput.required = true;
        shelfLocationInput.required = true;
    } else {
        physicalFieldsDiv.style.display = 'none';
        copiesInput.value = 0; 
        rackLocationInput.value = '';
        shelfLocationInput.value = '';
    }

    if (selectedType === 'digital' || selectedType === 'both') {
        digitalFieldsDiv.style.display = 'block';
    } else {
        digitalFieldsDiv.style.display = 'none';
        digitalFileInput.value = '';
    }
}

bookTypeRadios.forEach(radio => {
    radio.addEventListener('change', toggleBookFields);
});


// --- Data Fetching and Initialization ---
async function fetchBooks() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        library = await response.json(); 
        
    } catch (error) {
        console.error("Failed to fetch books:", error);
        bookList.innerHTML = '<p class="text-center p-4 message error">Could not connect to the server or database. Ensure server.py is running.</p>';
    }
}

// --- Tab Switching Logic ---
function switchTab(tabId) {
    tabButtons.forEach(button => button.classList.remove('active'));
    tabContents.forEach(content => content.classList.remove('active'));

    const targetButton = document.querySelector(`.tab-button[data-tab="${tabId}"]`);
    const targetContent = document.getElementById(tabId);

    if (targetButton && targetContent) {
        targetButton.classList.add('active');
        targetContent.classList.add('active');
    }
    
    // Always refresh search tab when switching to it
    if (tabId === 'search') {
        fetchBooks(); 
        searchBar.value = '';
        // Display an introductory prompt instead of the full book list
        bookList.innerHTML = '<p class="text-center p-4 initial-prompt">Enter a title, author, or ID above to search the library inventory.</p>';
    } 
    
    // Clear messages and reset return form state when switching to 'Manage Loans' tab
    if (tabId === 'issue') {
        issueMessage.textContent = '';
        issueMessage.className = 'message';
        returnMessage.textContent = '';
        returnMessage.className = 'message';
        returnLoanIdInput.value = '';
        loanDetailsDisplay.style.display = 'none';
        returnForm.style.display = 'none';
    }
}

tabButtons.forEach(button => {
    button.addEventListener('click', (e) => {
        const tabId = e.currentTarget.getAttribute('data-tab');
        
        // --- Access Control Check ---
        const role = getRole();
        if (role === 'Student' && (tabId === 'add' || tabId === 'issue')) {
            // Using a simple message box instead of alert()
            loginMessage.textContent = 'Access denied. Only Librarians can access this feature.';
            loginMessage.classList.add('error');
            e.preventDefault(); // Prevent tab switch
            return;
        }
        loginMessage.textContent = ''; // Clear error message on successful tab switch
        // --- End Access Control Check ---
        
        switchTab(tabId);
    });
});

// --- 1. Handle Add Book Form Submission ---
bookForm.addEventListener('submit', async function(event) {
    event.preventDefault();
    
    // Client-side access check
    if (getRole() !== 'Librarian') {
        returnMessage.textContent = 'Action denied. You must be a Librarian to add books.';
        returnMessage.classList.add('error');
        return;
    }

    const bookType = document.querySelector('input[name="bookType"]:checked').value;
    const formData = new FormData();
    formData.append('title', document.getElementById('title').value);
    formData.append('author', document.getElementById('author').value);
    formData.append('bookType', bookType);
    
    if (bookType === 'physical' || bookType === 'both') {
        formData.append('copies', copiesInput.value);
        formData.append('rackLocation', rackLocationInput.value);
        formData.append('shelfLocation', shelfLocationInput.value);
    }
    
    if (bookType === 'digital' || bookType === 'both') {
        const digitalFile = digitalFileInput.files[0];
        if (digitalFile) {
            formData.append('digitalFile', digitalFile);
        }
    }
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            body: formData 
        });

        const result = await response.json();
        
        if (!response.ok) {
              returnMessage.textContent = `Error adding book: ${result.message}`;
              returnMessage.classList.add('error');
              return;
        }

        console.log("Server response:", result.message);

        bookForm.reset(); 
        toggleBookFields();
        await fetchBooks(); 
        switchTab('search');
        
    } catch (error) {
        console.error("Failed to add book:", error);
        returnMessage.textContent = 'Error: Could not connect to the server or add book.';
        returnMessage.classList.add('error');
    }
});

// --- 2. Handle Issue Book Form Submission ---
issueForm.addEventListener('submit', async function(event) {
    event.preventDefault();

    // Client-side access check
    if (getRole() !== 'Librarian') {
        issueMessage.textContent = 'Action denied. You must be a Librarian to issue books.';
        issueMessage.classList.add('error');
        return;
    }

    const bookId = document.getElementById('issue_bookId').value;
    const studentName = document.getElementById('studentName').value;
    const rollNumber = document.getElementById('rollNumber').value;
    const grade = document.getElementById('grade').value;      
    const division = document.getElementById('division').value; 
    
    // Clear previous messages
    issueMessage.textContent = '';
    returnMessage.textContent = '';
    
    const payload = {
        bookId: parseInt(bookId),
        studentName: studentName,
        rollNumber: rollNumber,
        grade: grade,
        division: division
    };

    try {
        const response = await fetch(ISSUE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        
        issueMessage.textContent = result.message;
        issueMessage.className = 'message'; // Reset classes
        if (response.ok) {
            issueMessage.classList.add('success');
            issueForm.reset();
            await fetchBooks(); // Re-fetch data to update inventory count on search tab
        } else {
            issueMessage.classList.add('error');
        }
        
    } catch (error) {
        console.error("Failed to issue book:", error);
        issueMessage.textContent = 'A critical error occurred while logging the loan.';
        issueMessage.classList.add('error');
    }
});


// --- 3. Function to Display Books (WITH BORROWER DETAILS) ---
function renderBooks(booksToDisplay) {
    bookList.innerHTML = ''; 
    const role = getRole(); // Get current role
    const isLibrarian = role === 'Librarian'; // Check role once

    if (booksToDisplay.length === 0) {
        // Updated message for when search returns no results
        bookList.innerHTML = '<p class="text-center p-4">No books found matching your search criteria.</p>'; 
        return; 
    }

    booksToDisplay.forEach(book => {
        const card = document.createElement('div');
        card.classList.add('book-card');
        
        let inventoryDetails = '';
        let loanDetails = '';
        let typeIndicator = [];

        // 1. Physical Details 
        if (book.is_physical) {
            typeIndicator.push('Physical');
            
            let statusClass = (book.available_copies > 0) ? 'status-in' : 'status-out';
            let statusText = (book.available_copies > 0) ? 'In Library' : 'Borrowed';
            
            // Location is now shown to all users (Student and Librarian)
            const locationInfo = `
                <br><strong>Location:</strong> Rack ${book.rack_location}, Shelf ${book.shelf_location}
            `;

            inventoryDetails += `
                <p class="physical-info">
                    <strong>Inventory:</strong> ${book.available_copies} / ${book.total_copies}
                    ${locationInfo}<br>
                    <span class="${statusClass}">Status: ${statusText}</span> 
                </p>
            `;
            
            // Display who has borrowed the copies ONLY FOR LIBRARIANS
            if (isLibrarian && book.active_loans && book.active_loans.length > 0) {
                loanDetails += '<hr><p><strong>Currently Borrowed By:</strong></p><ul class="loan-list" style="list-style-type: none; padding-left: 0;">';
                
                book.active_loans.forEach(loan => {
                    loanDetails += `
                        <li style="margin-bottom: 5px; border-left: 3px solid #007bff; padding-left: 8px;">
                            ${loan.student_name} 
                            (Grade: ${loan.grade} / Division: ${loan.division})
                            <br>
                            <small>SCS No: ${loan.roll_number} | Loan ID: ${loan.loan_id} </small>
                        </li>
                    `;
                });
                
                loanDetails += '</ul>';
            }
        }
        
        // 2. Digital Details & Download Button
        if (book.is_digital) {
            typeIndicator.push('Digital');
            
            if (book.digital_filepath) {
                // Students can still download digital books if the link is available
                inventoryDetails += `
                    <button class="digital-btn" data-id="${book.id}">Download eBook</button>
                `;
            } else {
                inventoryDetails += '<span class="no-digital">Digital Copy (File Pending)</span>';
            }
        }
        
        const typeStr = typeIndicator.join(' & ');

        card.innerHTML = `
            <p class="book-id-badge">Book ID: ${book.id}</p>
            <h3>${book.title}</h3>
            <p><strong>Author:</strong> ${book.author}</p>
            <p class="type-badge"><strong>Type:</strong> ${typeStr}</p>
            <hr>
            ${inventoryDetails}
            ${loanDetails} 
        `;
        
        bookList.appendChild(card);
    });
}

// --- 4. Implement Basic Search/Filter ---
searchBar.addEventListener('keyup', (e) => {
    const searchString = e.target.value.toLowerCase().trim(); 
    
    if (searchString === '') {
        // If the search bar is cleared, show the introductory prompt again
        bookList.innerHTML = '<p class="text-center p-4 initial-prompt">Enter a title, author, or ID above to search the library inventory.</p>';
        return; 
    }
    
    const filteredBooks = library.filter((book) => {
        return (
            book.title.toLowerCase().includes(searchString) ||
            book.author.toLowerCase().includes(searchString) ||
            String(book.id).includes(searchString) 
        );
    });

    renderBooks(filteredBooks); 
});


// --- 5. Handle Download Button Clicks ---
bookList.addEventListener('click', (e) => {
    if (e.target.classList.contains('digital-btn')) {
        const bookId = e.target.getAttribute('data-id');
        const downloadUrl = `http://100.65.0.1:5000/api/download/${bookId}`;
        window.open(downloadUrl, '_blank');
    }
});


// --- 6. Handle Loan Verification ---
verifyLoanBtn.addEventListener('click', async () => {
    
    // Client-side access check
    if (getRole() !== 'Librarian') {
        returnMessage.textContent = 'Action denied. You must be a Librarian to verify returns.';
        returnMessage.classList.add('error');
        return;
    }
    
    const loanId = returnLoanIdInput.value.trim();
    
    // Reset state
    returnMessage.textContent = '';
    loanDetailsDisplay.style.display = 'none';
    returnForm.style.display = 'none';
    verifiedLoanIdHidden.value = '';

    if (!loanId) {
        returnMessage.textContent = 'Please enter a Loan ID to verify.';
        returnMessage.className = 'message error';
        return;
    }
    
    returnMessage.textContent = 'Verifying loan...';
    returnMessage.className = 'message';

    try {
        const response = await fetch(`${LOAN_DETAILS_URL}/${loanId}`);
        const details = await response.json();

        if (response.ok) {
            // Success: Display details and show the return button
            document.getElementById('verifiedBookTitle').textContent = details.title;
            document.getElementById('verifiedAuthor').textContent = details.author;
            document.getElementById('verifiedBookId').textContent = details.book_id;
            document.getElementById('verifiedStudentName').textContent = details.student_name;
            document.getElementById('verifiedGrade').textContent = details.grade;
            document.getElementById('verifiedDivision').textContent = details.division;
            
            // Format issue date nicely
            const date = new Date(details.issue_date);
            document.getElementById('verifiedIssueDate').textContent = date.toLocaleDateString();

            loanDetailsDisplay.style.display = 'block';
            returnForm.style.display = 'block';
            verifiedLoanIdHidden.value = loanId; // Store verified ID
            
            returnMessage.textContent = 'Loan verified successfully. Click "Mark as Returned" to confirm.';
            returnMessage.classList.add('success');
            
        } else {
            // Error: Show message from API
            returnMessage.textContent = details.message;
            returnMessage.classList.add('error');
        }

    } catch (error) {
        returnMessage.textContent = 'A network error occurred during verification.';
        returnMessage.classList.add('error');
        console.error('Verification error:', error);
    }
});


// --- 7. Handle Return Book Form Submission ---
returnForm.addEventListener('submit', async function(event) {
    event.preventDefault();
    
    // Client-side access check
    if (getRole() !== 'Librarian') {
        returnMessage.textContent = 'Action denied. You must be a Librarian to process returns.';
        returnMessage.classList.add('error');
        loanDetailsDisplay.style.display = 'none';
        returnForm.style.display = 'none';
        return;
    }

    // Use the Loan ID stored during verification
    const loanId = verifiedLoanIdHidden.value;
    
    // Reset display elements
    loanDetailsDisplay.style.display = 'none';
    returnForm.style.display = 'none';
    
    if (!loanId) {
        returnMessage.textContent = 'Verification error: Please verify the loan ID first.';
        returnMessage.classList.add('error');
        return;
    }

    returnMessage.textContent = 'Processing return...';
    returnMessage.className = 'message';

    try {
        const response = await fetch(`${RETURN_URL}/${loanId}`, {
            method: 'POST'
        });
        
        const result = await response.json();
        
        // Reset the input field after successful return
        if (response.ok) {
            returnLoanIdInput.value = ''; 
        }

        returnMessage.textContent = result.message;
        returnMessage.className = 'message'; // Reset classes
        if (response.ok) {
            returnMessage.classList.add('success');
            await fetchBooks(); // Refresh main book list to update availability
        } else {
            returnMessage.classList.add('error');
        }
    } catch (error) {
        returnMessage.textContent = 'An unexpected network error occurred.';
        returnMessage.classList.add('error');
        console.error('Return submission error:', error);
    }
});


// --- Initialization on Load ---
document.addEventListener('DOMContentLoaded', () => {
    toggleBookFields(); // Initialize Add Book form state
    checkUserRole();    // Check for role/authentication status
});