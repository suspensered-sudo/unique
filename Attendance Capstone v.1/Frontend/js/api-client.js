// ============================================
// API CLIENT - OFFLINE COMPATIBLE
// ============================================

class AttendanceAPI {
    constructor(baseURL = null) {
        this.baseURL = baseURL || 'http://localhost:7173/api';
        this.sessionId = null;
        this.sessionToken = null;
        this.userId = 'default_user';
        this.isOnline = true;
        this.checkConnectivity();
    }

    checkConnectivity() {
        fetch(this.baseURL + '/authentication/verify-pin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: '0000', userId: 'test' })
        }).then(() => {
            this.isOnline = true;
        }).catch(() => {
            this.isOnline = false;
            console.warn('⚠️ Backend offline - Using local storage');
        });
    }

    // ============================================
    // AUTHENTICATION METHODS
    // ============================================

    async setupPin(pin) {
        if (!this.isOnline) {
            // Offline mode
            const existing = localStorage.getItem('attendanceSystemPin');
            if (existing) {
                throw new Error('PIN already set');
            }
            localStorage.setItem('attendanceSystemPin', pin);
            return { message: 'PIN setup successfully (offline)' };
        }

        try {
            const response = await fetch(`${this.baseURL}/authentication/setup-pin`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pin: pin, userId: this.userId })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Setup failed');
            return data;
        } catch (error) {
            console.error('Setup PIN Error:', error);
            throw error;
        }
    }

    async loginWithPin(pin) {
        if (!this.isOnline) {
            // Offline mode
            const storedPin = localStorage.getItem('attendanceSystemPin');
            if (!storedPin) {
                throw new Error('No PIN set. Please setup first.');
            }
            if (pin !== storedPin) {
                throw new Error('Invalid PIN');
            }

            this.sessionId = 'offline-session-' + Date.now();
            this.sessionToken = 'offline-token-' + Math.random();

            localStorage.setItem('attendanceSession', JSON.stringify({
                sessionId: this.sessionId,
                sessionToken: this.sessionToken,
                userId: this.userId,
                loginTime: new Date().toISOString(),
                offline: true
            }));

            return {
                message: 'Login successful (offline mode)',
                sessionId: this.sessionId,
                sessionToken: this.sessionToken,
                userId: this.userId,
                loginTime: new Date().toISOString(),
                offline: true
            };
        }

        try {
            const response = await fetch(`${this.baseURL}/authentication/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pin: pin, userId: this.userId })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Login failed');
            }

            const data = await response.json();
            this.sessionId = data.sessionId;
            this.sessionToken = data.sessionToken;

            localStorage.setItem('attendanceSession', JSON.stringify({
                sessionId: this.sessionId,
                sessionToken: this.sessionToken,
                userId: this.userId,
                loginTime: data.loginTime,
                offline: false
            }));

            return data;
        } catch (error) {
            console.error('Login Error:', error);
            throw error;
        }
    }

    async logout() {
        try {
            if (this.isOnline && this.sessionId) {
                await fetch(`${this.baseURL}/authentication/logout`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Session-Id': this.sessionId
                    },
                    body: JSON.stringify({ sessionId: this.sessionId })
                });
            }
            
            localStorage.removeItem('attendanceSession');
            this.sessionId = null;
            this.sessionToken = null;
            return { message: 'Logged out successfully' };
        } catch (error) {
            console.error('Logout Error:', error);
            throw error;
        }
    }

    // ============================================
    // STUDENT METHODS
    // ============================================

    async getStudents() {
        if (!this.isOnline) {
            const students = JSON.parse(localStorage.getItem('students') || '[]');
            return students;
        }

        try {
            const response = await fetch(`${this.baseURL}/attendance/students`, {
                method: 'GET',
                headers: { 'X-Session-Id': this.sessionId }
            });
            return await response.json();
        } catch (error) {
            console.error('Get Students Error:', error);
            throw error;
        }
    }

    async addStudent(id, name) {
        if (!this.isOnline) {
            const students = JSON.parse(localStorage.getItem('students') || '[]');
            const newStudent = { id, name, createdAt: new Date().toISOString() };
            students.push(newStudent);
            localStorage.setItem('students', JSON.stringify(students));
            return { message: 'Student added (offline)', studentId: id };
        }

        try {
            const response = await fetch(`${this.baseURL}/attendance/add-student`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Session-Id': this.sessionId
                },
                body: JSON.stringify({ id: id, name: name })
            });
            return await response.json();
        } catch (error) {
            console.error('Add Student Error:', error);
            throw error;
        }
    }

    async removeStudent(id) {
        if (!this.isOnline) {
            let students = JSON.parse(localStorage.getItem('students') || '[]');
            students = students.filter(s => s.id !== id);
            localStorage.setItem('students', JSON.stringify(students));
            return { message: 'Student removed (offline)' };
        }

        try {
            const response = await fetch(`${this.baseURL}/attendance/remove-student/${id}`, {
                method: 'DELETE',
                headers: { 'X-Session-Id': this.sessionId }
            });
            return await response.json();
        } catch (error) {
            console.error('Remove Student Error:', error);
            throw error;
        }
    }

    // ============================================
    // ATTENDANCE METHODS
    // ============================================

    async markAttendance(studentId, status, date = null) {
        if (!this.isOnline) {
            const attendanceDate = date || new Date().toISOString().split('T')[0];
            const attendances = JSON.parse(localStorage.getItem('attendances') || '[]');
            attendances.push({
                studentId,
                status,
                date: attendanceDate,
                markedAt: new Date().toISOString()
            });
            localStorage.setItem('attendances', JSON.stringify(attendances));
            return { message: 'Attendance marked (offline)', studentId, status, date: attendanceDate };
        }

        try {
            const response = await fetch(`${this.baseURL}/attendance/mark-attendance`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Session-Id': this.sessionId
                },
                body: JSON.stringify({ studentId: studentId, status: status, date: date })
            });
            return await response.json();
        } catch (error) {
            console.error('Mark Attendance Error:', error);
            throw error;
        }
    }

    async getSummary() {
        if (!this.isOnline) {
            const attendances = JSON.parse(localStorage.getItem('attendances') || '[]');
            const present = attendances.filter(a => a.status === 'present').length;
            const absent = attendances.filter(a => a.status === 'absent').length;
            return {
                present,
                absent,
                total: present + absent,
                percentage: present + absent > 0 ? Math.round((present / (present + absent)) * 100) : 0
            };
        }

        try {
            const response = await fetch(`${this.baseURL}/attendance/summary`, {
                method: 'GET',
                headers: { 'X-Session-Id': this.sessionId }
            });
            return await response.json();
        } catch (error) {
            console.error('Get Summary Error:', error);
            throw error;
        }
    }

    // ============================================
    // SESSION MANAGEMENT
    // ============================================

    restoreSession() {
        const session = localStorage.getItem('attendanceSession');
        if (session) {
            try {
                const data = JSON.parse(session);
                this.sessionId = data.sessionId;
                this.sessionToken = data.sessionToken;
                this.userId = data.userId;
                return true;
            } catch (error) {
                console.error('Error restoring session:', error);
                return false;
            }
        }
        return false;
    }

    clearSession() {
        this.sessionId = null;
        this.sessionToken = null;
        localStorage.removeItem('attendanceSession');
    }

    isSessionActive() {
        return this.sessionId !== null && this.sessionToken !== null;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AttendanceAPI;
}