// ============================================
// PIN AUTHENTICATION - ULTRA SIMPLE VERSION
// ============================================

const PIN_STORAGE_KEY = 'attendanceSystemPin';
const PIN_LENGTH = 4;

let loginPin = '';
let setupPin1 = '';
let setupPin2 = '';

// PAGE LOAD
window.addEventListener('load', function() {
    console.log('🔧 PAGE LOADED - Checking PIN status...');
    const storedPin = localStorage.getItem(PIN_STORAGE_KEY);
    console.log('Stored PIN:', storedPin);
    
    if (storedPin) {
        console.log('✅ PIN exists - showing login mode');
        document.getElementById('setupMode').style.display = 'none';
    } else {
        console.log('❌ No PIN - showing setup mode');
        switchMode('setup');
    }
});

// SWITCH MODE
function switchMode(mode) {
    console.log('📍 Switching to:', mode);
    document.querySelectorAll('.form-mode').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.toggle-btn').forEach(el => el.classList.remove('active'));
    
    if (mode === 'login') {
        document.getElementById('loginMode').classList.add('active');
        document.querySelector('[data-mode="login"]').classList.add('active');
        loginPin = '';
        updatePinDisplay('pinDisplay', '');
    } else if (mode === 'setup') {
        document.getElementById('setupMode').classList.add('active');
        document.querySelector('[data-mode="setup"]').classList.add('active');
        setupPin1 = '';
        setupPin2 = '';
        updatePinDisplay('setupPin1Display', '');
        updatePinDisplay('setupPin2Display', '');
    }
}

// ===== LOGIN =====

function appendPin(digit) {
    if (loginPin.length < PIN_LENGTH) {
        loginPin += digit;
        console.log('📌 Login PIN:', loginPin);
        updatePinDisplay('pinDisplay', loginPin);
    }
}

function deletePin() {
    if (loginPin.length > 0) {
        loginPin = loginPin.slice(0, -1);
        updatePinDisplay('pinDisplay', loginPin);
    }
}

function clearPin() {
    loginPin = '';
    updatePinDisplay('pinDisplay', '');
}

function handleLogin(event) {
    event.preventDefault();
    console.log('🔐 LOGIN ATTEMPT');
    console.log('Entered:', loginPin);
    
    const stored = localStorage.getItem(PIN_STORAGE_KEY);
    console.log('Stored:', stored);
    
    if (loginPin === stored) {
        console.log('✅✅✅ SUCCESS - PIN CORRECT');
        alert('✅ Login successful! Redirecting...');
        sessionStorage.setItem('pinAuthenticated', 'true');
        setTimeout(() => window.location.href = 'role-selector.html', 500);
    } else {
        console.log('❌ FAILED - PIN INCORRECT');
        alert('❌ Wrong PIN!');
        loginPin = '';
        updatePinDisplay('pinDisplay', '');
    }
}

function resetPin() {
    if (confirm('Delete PIN?')) {
        localStorage.removeItem(PIN_STORAGE_KEY);
        console.log('🗑️ PIN DELETED');
        alert('PIN deleted. Refresh page.');
        location.reload();
    }
}

// ===== SETUP =====

function appendSetupPin(digit, step) {
    const displayId = step === 'step1' ? 'setupPin1Display' : 'setupPin2Display';
    
    if (step === 'step1') {
        if (setupPin1.length < PIN_LENGTH) {
            setupPin1 += digit;
            console.log('🔹 Setup PIN1:', setupPin1);
            updatePinDisplay(displayId, setupPin1);
        }
    } else {
        if (setupPin2.length < PIN_LENGTH) {
            setupPin2 += digit;
            console.log('🔹 Setup PIN2:', setupPin2);
            updatePinDisplay(displayId, setupPin2);
        }
    }
}

function deleteSetupPin(step) {
    const displayId = step === 'step1' ? 'setupPin1Display' : 'setupPin2Display';
    if (step === 'step1') {
        setupPin1 = setupPin1.slice(0, -1);
        updatePinDisplay(displayId, setupPin1);
    } else {
        setupPin2 = setupPin2.slice(0, -1);
        updatePinDisplay(displayId, setupPin2);
    }
}

function clearSetupPin(step) {
    const displayId = step === 'step1' ? 'setupPin1Display' : 'setupPin2Display';
    if (step === 'step1') {
        setupPin1 = '';
    } else {
        setupPin2 = '';
    }
    updatePinDisplay(displayId, '');
}

function moveToStep2() {
    console.log('➡️ Moving to Step 2');
    if (setupPin1.length !== PIN_LENGTH) {
        alert('Enter 4 digits first!');
        return;
    }
    document.getElementById('setupStep1').classList.remove('active');
    document.getElementById('step1').classList.remove('active');
    document.getElementById('setupStep2').classList.add('active');
    document.getElementById('step2').classList.add('active');
}

function backToStep1() {
    console.log('⬅️ Going back to Step 1');
    document.getElementById('setupStep2').classList.remove('active');
    document.getElementById('step2').classList.remove('active');
    document.getElementById('setupStep1').classList.add('active');
    document.getElementById('step1').classList.add('active');
    setupPin2 = '';
    updatePinDisplay('setupPin2Display', '');
}

function handleSetup(event) {
    event.preventDefault();
    console.log('💾 SETUP SUBMISSION');
    console.log('PIN1:', setupPin1, '| Length:', setupPin1.length);
    console.log('PIN2:', setupPin2, '| Length:', setupPin2.length);
    
    if (setupPin1.length !== PIN_LENGTH) {
        alert('❌ Step 1: Enter 4 digits!');
        return;
    }
    
    if (setupPin2.length !== PIN_LENGTH) {
        alert('❌ Step 2: Enter 4 digits!');
        return;
    }
    
    if (setupPin1 !== setupPin2) {
        alert('❌ PINs do not match!');
        setupPin2 = '';
        updatePinDisplay('setupPin2Display', '');
        return;
    }
    
    console.log('✅✅✅ SAVING PIN:', setupPin1);
    localStorage.setItem(PIN_STORAGE_KEY, setupPin1);
    console.log('✅ PIN SAVED TO STORAGE');
    
    alert('✅ PIN created! Redirecting...');
    sessionStorage.setItem('pinAuthenticated', 'true');
    setTimeout(() => window.location.href = 'role-selector.html', 500);
}

// ===== DISPLAY =====

function updatePinDisplay(displayId, pin) {
    const dots = document.querySelectorAll(`#${displayId} .pin-dot`);
    dots.forEach((dot, index) => {
        if (index < pin.length) {
            dot.classList.add('filled');
        } else {
            dot.classList.remove('filled');
        }
    });
}

console.log(' PIN System Ready');