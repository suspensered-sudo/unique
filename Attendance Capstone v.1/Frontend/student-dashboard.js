// =====================================================
// API CONFIGURATION
// =====================================================
const API_BASE_URL = "http://localhost:7173/api";
// FIX: Read studentId dynamically so it always reflects the current session
// (avoids stale 'STU001' default from module-level evaluation)
function getStudentId() {
    return sessionStorage.getItem('studentId') || localStorage.getItem('studentId') || null;
}
// Keep a module-level reference that gets set properly on init
let STUDENT_ID = getStudentId() || 'STU001';

// =====================================================
// UTILITY FUNCTIONS
// =====================================================
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'error' : ''}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// =====================================================
// API HELPER FUNCTIONS
// =====================================================
async function apiCall(endpoint, method = 'GET', data = null) {
    try {
        const headers = {
            // FIX 1: Backend uses X-Session-Id header for auth, not Authorization Bearer token
            'X-Session-Id': sessionStorage.getItem('sessionId') || 'student-session'
        };

        // FIX 2: Backend reads StudentId from header
        // Only send when we actually have an authenticated student ID.
        if (STUDENT_ID) {
            headers.StudentId = STUDENT_ID;
        }

        if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
            headers['Content-Type'] = 'application/json';
        }

        const options = {
            method: method,
            headers: headers
        };

        if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
            options.body = JSON.stringify(data);
        }

        const response = await fetch(`${API_BASE_URL}${endpoint}`, options);

        if (response.status === 401) {
            window.location.href = 'pin-auth.html';
            return null;
        }

        if (!response.ok) {
            const errorText = await response.text();
            let errorMessage = `API Error: ${response.status}`;
            if (errorText) {
                try {
                    const errorData = JSON.parse(errorText);
                    errorMessage = errorData.message || errorData.title || errorMessage;
                } catch {
                    errorMessage = errorText;
                }
            }
            throw new Error(errorMessage);
        }

        // Handle endpoints that return no JSON body (e.g., 204 No Content).
        if (response.status === 204 || response.status === 205) {
            return { success: true };
        }

        const responseText = await response.text();
        if (!responseText) {
            return { success: true };
        }

        try {
            return JSON.parse(responseText);
        } catch {
            return { success: true, data: responseText };
        }
    } catch (error) {
        console.error('API Error:', error);
        showToast(error.message || 'API request failed', 'error');
        return null;
    }
}

// =====================================================
// INITIALIZATION
// =====================================================
window.addEventListener('DOMContentLoaded', () => {
    initializeStudent();
});

async function initializeStudent() {
    if (!sessionStorage.getItem('pinAuthenticated') || sessionStorage.getItem('userRole') !== 'student') {
        window.location.href = 'pin-auth.html';
        return;
    }

    // FIX: Re-read studentId here (after auth) so STUDENT_ID is always correct
    STUDENT_ID = getStudentId();
    if (!STUDENT_ID) {
        // Student ID not set — return user to role selector modal flow
        window.location.href = 'role-selector.html';
        return;
    }

    if (document.getElementById('classDate')) {
        document.getElementById('classDate').valueAsDate = new Date();
    }

    await loadStudentProfile();
    await loadCourses();
    await calculateStats();
    await loadRecords();

    showToast('Welcome back!', 'success');
}

// =====================================================
// SECTION NAVIGATION
// =====================================================
function switchSection(sectionId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

    const section = document.getElementById(sectionId);
    if (section) section.classList.add('active');

    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    const activeNavItem = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
    if (activeNavItem) activeNavItem.classList.add('active');

    switch(sectionId) {
        case 'records': loadRecords(); break;
        case 'reports': loadReports(); break;
        case 'settings': loadClassesForSettings(); break;
        case 'dashboard': calculateStats(); break;
    }
}

function switchSettingsTab(tabName, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    document.querySelectorAll('.settings-tab').forEach(tab => tab.classList.remove('active'));
    const tab = document.getElementById(`tab-${tabName}`);
    if (tab) tab.classList.add('active');

    document.querySelectorAll('.settings-menu-item').forEach(item => item.classList.remove('active'));
    const activeMenuItem = document.querySelector(`.settings-menu-item[data-tab="${tabName}"]`);
    if (activeMenuItem) activeMenuItem.classList.add('active');

    switch(tabName) {
        case 'classes': loadClassesForSettings(); break;
        case 'notifications': loadNotificationSettings(); break;
        case 'theme': loadThemeSettings(); break;
        case 'security': loadSecuritySettings(); break;
        case 'privacy': loadPrivacySettings(); break;
    }
}

// =====================================================
// STUDENT PROFILE MANAGEMENT
// =====================================================
async function loadStudentProfile() {
    try {
        // FIX 3: Correct endpoint is GET /api/student/{studentId}
        const profile = await apiCall(`/student/${STUDENT_ID}`);

        if (profile) {
            localStorage.setItem('student_profile_data', JSON.stringify(profile));

            document.getElementById('studentName').textContent = profile.fullName || 'Student';
            document.getElementById('profileName').textContent = profile.fullName || 'Not Set';
            document.getElementById('profileEmail').textContent = profile.email || 'Not Set';
            document.getElementById('profileID').textContent = profile.studentId || 'Not Set';

            if (document.getElementById('editName')) {
                document.getElementById('editName').value = profile.fullName || '';
                document.getElementById('editEmail').value = profile.email || '';
                document.getElementById('editStudentID').value = profile.studentId || '';
            }
        }
    } catch (error) {
        console.error('Error loading profile:', error);
        const localProfile = JSON.parse(localStorage.getItem('student_profile_data')) || {};
        if (localProfile.fullName) {
            document.getElementById('studentName').textContent = localProfile.fullName;
            document.getElementById('profileName').textContent = localProfile.fullName;
        }
    }
}

async function updateProfile() {
    const cachedProfile = JSON.parse(localStorage.getItem('student_profile_data') || '{}');
    const profile = {
        fullName: document.getElementById('editName').value,
        email: document.getElementById('editEmail').value,
        studentId: document.getElementById('editStudentID').value,
        // Some backend builds treat non-nullable StudentDTO fields as required.
        // Send program/yearLevel explicitly to avoid 400 validation errors when omitted.
        program: cachedProfile.program || '',
        yearLevel: cachedProfile.yearLevel || ''
    };

    const result = await apiCall(`/student/${STUDENT_ID}`, 'PUT', profile);

    if (result) {
        localStorage.setItem('student_profile_data', JSON.stringify(result));
        await loadStudentProfile();
        showToast('Profile updated successfully!', 'success');
    }
}

// =====================================================
// COURSES MANAGEMENT
// =====================================================
async function loadCourses() {
    try {
        // FIX 4: Correct endpoint is GET /api/courses?studentId=... (CoursesController)
        const courses = await apiCall(`/courses?studentId=${STUDENT_ID}`);

        if (courses && Array.isArray(courses)) {
            localStorage.setItem('student_courses_data', JSON.stringify(courses));
            populateCourseDropdown(courses);
        }
    } catch (error) {
        console.error('Error loading courses:', error);
        const localCourses = JSON.parse(localStorage.getItem('student_courses_data')) || [];
        if (localCourses.length > 0) populateCourseDropdown(localCourses);
    }
}

function populateCourseDropdown(courses) {
    const select = document.getElementById('courseSelect');
    if (!select) return;

    select.innerHTML = '<option value="">-- Select a Course --</option>';

    courses.forEach(course => {
        const option = document.createElement('option');
        option.value = course.id;
        option.textContent = `${course.courseName} (${course.courseCode})`;
        option.dataset.room = course.room || '';
        option.dataset.building = course.building || '';
        select.appendChild(option);
    });
}

function updateCourseInfo() {
    const courseSelect = document.getElementById('courseSelect');
    const selectedOption = courseSelect.options[courseSelect.selectedIndex];
    if (courseSelect.value) {
        document.getElementById('roomNumber').value = selectedOption.dataset.room || '';
        document.getElementById('building').value = selectedOption.dataset.building || '';
    }
}

// =====================================================
// ATTENDANCE MANAGEMENT
// =====================================================
async function saveAttendance() {
    const courseId = document.getElementById('courseSelect').value;
    const date = document.getElementById('classDate').value;
    const time = document.getElementById('classTime').value;
    const room = document.getElementById('roomNumber').value;
    const building = document.getElementById('building').value;
    const status = document.getElementById('statusSelect').value;
    const notes = document.getElementById('notes').value;

    if (!courseId || !date || !status) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    const attendanceRecord = {
        studentId: STUDENT_ID,
        courseId: parseInt(courseId),
        date: date,
        time: time,
        room: room,
        building: building,
        status: status,
        notes: notes,
        timestamp: new Date().toISOString()
    };

    // FIX 5: Correct endpoint is POST /api/student/attendance (StudentController)
    const result = await apiCall('/student/attendance', 'POST', attendanceRecord);

    if (result) {
        showToast('Attendance record saved successfully!', 'success');
        clearForm();
        await calculateStats();
        await loadRecords();
    }
}

function clearForm() {
    document.getElementById('courseSelect').value = '';
    document.getElementById('classDate').valueAsDate = new Date();
    document.getElementById('classTime').value = '';
    document.getElementById('roomNumber').value = '';
    document.getElementById('building').value = '';
    document.getElementById('statusSelect').value = 'Present';
    document.getElementById('notes').value = '';
}

// =====================================================
// ATTENDANCE RECORDS
// =====================================================
async function loadRecords() {
    try {
        // FIX 6: Correct endpoint is GET /api/student/attendance/records (StudentController)
        const records = await apiCall(`/student/attendance/records`);
        const container = document.getElementById('recordsContainer');

        if (!container) return;

        if (!records || records.length === 0) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>No attendance records yet</p></div>';
            return;
        }

        records.sort((a, b) => new Date(b.date) - new Date(a.date));

        container.innerHTML = '';

        records.forEach(record => {
            const statusClass = record.status === 'Present' ? 'status-present' : 'status-absent';

            const recordDiv = document.createElement('div');
            recordDiv.className = 'record-item';
            recordDiv.innerHTML = `
                <div class="record-info">
                    <h4>${record.courseName || 'Course'}</h4>
                    <p>${record.room || ''}, ${record.building || ''} • ${new Date(record.date).toLocaleDateString()} ${record.time || ''}</p>
                    ${record.notes ? `<p style="color: #a0a0a0; font-size: 0.85em;">${record.notes}</p>` : ''}
                </div>
                <div style="display: flex; gap: 10px; align-items: center;">
                    <span class="status-badge ${statusClass}">${record.status}</span>
                    <button onclick="deleteRecord(${record.id}); return false;" style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 1.2em;">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            container.appendChild(recordDiv);
        });
    } catch (error) {
        console.error('Error loading records:', error);
    }
}

async function deleteRecord(recordId) {
    if (!confirm('Are you sure you want to delete this record?')) return;

    // FIX 7: Correct endpoint is DELETE /api/student/attendance/{recordId} (StudentController)
    const result = await apiCall(`/student/attendance/${recordId}`, 'DELETE');

    if (result) {
        showToast('Record deleted successfully!', 'success');
        await calculateStats();
        await loadRecords();
    }
}

// =====================================================
// STATISTICS
// =====================================================
async function calculateStats() {
    try {
        // GET /api/student/stats — this one was already correct
        const stats = await apiCall(`/student/stats`);

        if (stats) {
            const rate = stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0;

            document.getElementById('attendanceRate').textContent = `${rate}%`;
            document.getElementById('rateBar').style.width = `${rate}%`;
            document.getElementById('presentDays').textContent = stats.present || 0;
            document.getElementById('presentPercent').textContent = `${rate}%`;
            document.getElementById('absentDays').textContent = stats.absent || 0;
            document.getElementById('absentPercent').textContent = `${stats.total > 0 ? Math.round((stats.absent / stats.total) * 100) : 0}%`;
            document.getElementById('streak').textContent = stats.streak || 0;
            document.getElementById('streakDays').textContent = stats.streakDays || 0;
        }
    } catch (error) {
        console.error('Error calculating stats:', error);
    }
}

// =====================================================
// REPORTS
// =====================================================
async function loadReports() {
    try {
        // FIX 8: /reports/student/{id} doesn't exist — use the correct backend endpoints
        const [weekly, monthly] = await Promise.all([
            apiCall(`/student/reports/weekly`),
            apiCall(`/student/reports/monthly`)
        ]);

        if (weekly) {
            document.getElementById('weeklyAttendance').textContent = weekly.weeklyAttendance || 0;
            document.getElementById('lastWeekAttendance').textContent = weekly.lastWeekAttendance || 0;
        }
        if (monthly) {
            document.getElementById('monthlyAttendance').textContent = monthly.monthlyAttendance || 0;
            document.getElementById('monthlyRate').textContent = `${monthly.monthlyRate || 0}%`;
        }
    } catch (error) {
        console.error('Error loading reports:', error);
    }
}

// =====================================================
// CLASS MANAGEMENT (SETTINGS)
// =====================================================
async function loadClassesForSettings() {
    try {
        // FIX 9: Correct endpoint is GET /api/courses?studentId=... (CoursesController)
        const courses = await apiCall(`/courses?studentId=${STUDENT_ID}`);
        const tableBody = document.getElementById('classesTableBody');

        if (!tableBody) return;

        if (!courses || courses.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; color: #a0a0a0; padding: 20px;">
                        <i class="fas fa-inbox"></i> No classes added yet
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = '';

        courses.forEach(course => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td style="color: #4ade80; font-weight: 600;">${course.courseCode}</td>
                <td style="color: #e0e0e0;">${course.courseName}</td>
                <td style="color: #a0a0a0;">${course.instructorEmail || 'Not set'}</td>
                <td style="color: #a0a0a0;">${course.schedule || 'Not set'}</td>
                <td style="text-align: center;">
                    <button onclick="editClass(${course.id}); return false;" style="background: none; border: none; color: #60a5fa; cursor: pointer; margin-right: 10px;">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="deleteClass(${course.id}); return false;" style="background: none; border: none; color: #ef4444; cursor: pointer;">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading classes:', error);
    }
}

async function addNewClass() {
    const code = document.getElementById('newCourseCode').value.trim();
    const name = document.getElementById('newCourseName').value.trim();
    const instructorEmail = document.getElementById('newCourseInstructor').value.trim();
    const schedule = document.getElementById('newCourseSchedule').value.trim();

    if (!code || !name || !instructorEmail) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    const newCourse = {
        studentId: STUDENT_ID,
        courseCode: code,
        courseName: name,
        instructorEmail: instructorEmail,
        schedule: schedule,
        // Some backend builds treat non-nullable Course fields as required.
        // Send room/building explicitly even if this form doesn't capture them yet.
        room: '',
        building: ''
    };

    // FIX 10: Correct endpoint is POST /api/courses (CoursesController)
    const result = await apiCall('/courses', 'POST', newCourse);

    if (result) {
        showToast('Class added successfully!', 'success');
        document.getElementById('newCourseCode').value = '';
        document.getElementById('newCourseName').value = '';
        document.getElementById('newCourseInstructor').value = '';
        document.getElementById('newCourseSchedule').value = '';
        await loadClassesForSettings();
        await loadCourses();
    }
}

async function deleteClass(classId) {
    if (!confirm('Are you sure you want to delete this class?')) return;

    // FIX 11: Correct endpoint is DELETE /api/courses/{id} (CoursesController)
    const result = await apiCall(`/courses/${classId}`, 'DELETE');

    if (result) {
        showToast('Class deleted successfully!', 'success');
        await loadClassesForSettings();
        await loadCourses();
    }
}

async function editClass(classId) {
    showToast('Edit functionality coming soon!', 'success');
}

// =====================================================
// NOTIFICATION SETTINGS
// =====================================================
async function loadNotificationSettings() {
    // FIX 12: /settings/notifications endpoint doesn't exist in backend — use local storage fallback
    try {
        const saved = JSON.parse(localStorage.getItem('notification_settings')) || {};
        document.getElementById('notifClass').checked = saved.classReminders !== false;
        document.getElementById('notifAttendance').checked = saved.attendanceAlerts !== false;
        document.getElementById('notifSchedule').checked = saved.scheduleUpdates !== false;
        document.getElementById('notifEmail').checked = saved.emailNotifications !== false;
    } catch (error) {
        console.error('Error loading notification settings:', error);
    }
}

async function saveNotificationSettings() {
    const settings = {
        classReminders: document.getElementById('notifClass').checked,
        attendanceAlerts: document.getElementById('notifAttendance').checked,
        scheduleUpdates: document.getElementById('notifSchedule').checked,
        emailNotifications: document.getElementById('notifEmail').checked
    };
    // Save locally since backend has no settings endpoint
    localStorage.setItem('notification_settings', JSON.stringify(settings));
    showToast('Notification settings saved!', 'success');
}

// =====================================================
// THEME SETTINGS
// =====================================================
function loadThemeSettings() {
    const savedTheme = localStorage.getItem('student_theme') || 'dark';
    const themeElement = document.getElementById(savedTheme + 'Theme');
    if (themeElement) themeElement.checked = true;
}

function setTheme(themeName) {
    localStorage.setItem('student_theme', themeName);
    const darkTheme = document.getElementById('darkTheme');
    const lightTheme = document.getElementById('lightTheme');
    const autoTheme = document.getElementById('autoTheme');
    if (darkTheme) darkTheme.checked = themeName === 'dark';
    if (lightTheme) lightTheme.checked = themeName === 'light';
    if (autoTheme) autoTheme.checked = themeName === 'auto';
    showToast(`Theme changed to ${themeName}!`, 'success');
}

function setAccentColor(color) {
    localStorage.setItem('student_accent_color', color);
    showToast('Accent color updated!', 'success');
}

// =====================================================
// SECURITY SETTINGS
// =====================================================
function loadSecuritySettings() {
    const sessionInfo = document.getElementById('currentSessionInfo');
    if (sessionInfo) sessionInfo.textContent = new Date().toLocaleString();
}

async function changePIN() {
    const currentPin = document.getElementById('currentPin').value;
    const newPin = document.getElementById('newPin').value;
    const confirmPin = document.getElementById('confirmPin').value;

    if (!currentPin || !newPin || !confirmPin) {
        showToast('Please fill in all PIN fields', 'error');
        return;
    }

    if (newPin !== confirmPin) {
        showToast('New PINs do not match', 'error');
        return;
    }

    if (newPin.length !== 4 || !/^\d+$/.test(newPin)) {
        showToast('PIN must be 4 digits', 'error');
        return;
    }

    // FIX 13: /security/pin doesn't exist — use the correct auth endpoint
    const result = await apiCall(`/authentication/setup-pin`, 'POST', {
        userId: STUDENT_ID,
        pin: newPin
    });

    if (result) {
        document.getElementById('currentPin').value = '';
        document.getElementById('newPin').value = '';
        document.getElementById('confirmPin').value = '';
        showToast('PIN changed successfully!', 'success');
    }
}

function logoutAllSessions() {
    if (confirm('This will logout all other sessions. Continue?')) {
        showToast('All other sessions have been logged out!', 'success');
    }
}

// =====================================================
// PRIVACY SETTINGS
// =====================================================
async function loadPrivacySettings() {
    // FIX 14: /settings/privacy endpoint doesn't exist — use local storage fallback
    try {
        const saved = JSON.parse(localStorage.getItem('privacy_settings')) || {};
        document.getElementById('privacyPublic').checked = saved.showPublicly || false;
        document.getElementById('privacyProfile').checked = saved.allowProfile !== false;
        document.getElementById('privacyData').checked = saved.allowDataCollection !== false;
    } catch (error) {
        console.error('Error loading privacy settings:', error);
    }
}

async function savePrivacySettings() {
    const settings = {
        showPublicly: document.getElementById('privacyPublic').checked,
        allowProfile: document.getElementById('privacyProfile').checked,
        allowDataCollection: document.getElementById('privacyData').checked
    };
    // Save locally since backend has no settings endpoint
    localStorage.setItem('privacy_settings', JSON.stringify(settings));
    showToast('Privacy settings saved!', 'success');
}

function requestDataExport() {
    showToast('Data export initiated! You will receive a download link shortly.', 'success');
}

async function deleteAccount() {
    if (!confirm('Are you sure you want to delete your account? This cannot be undone!')) return;
    if (!confirm('This action will permanently delete all your data. Are you absolutely sure?')) return;

    // FIX 15: Use the attendance controller's remove-student endpoint
    const result = await apiCall(`/attendance/remove-student/${STUDENT_ID}`, 'DELETE');

    if (result) {
        localStorage.clear();
        sessionStorage.clear();
        showToast('Account deleted. Redirecting...', 'success');
        setTimeout(() => { window.location.href = 'pin-auth.html'; }, 1500);
    }
}

// =====================================================
// LOGOUT
// =====================================================
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        // FIX 16: Also call the backend logout endpoint to invalidate session
        const sessionId = sessionStorage.getItem('sessionId');
        if (sessionId) {
            apiCall('/authentication/logout', 'POST', { sessionId: sessionId });
        }
        sessionStorage.removeItem('pinAuthenticated');
        sessionStorage.removeItem('userRole');
        sessionStorage.removeItem('sessionId');
        localStorage.removeItem('token');
        window.location.href = 'pin-auth.html';
    }
}