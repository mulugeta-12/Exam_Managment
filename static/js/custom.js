// Custom JavaScript for Exam Management System

// Document Ready Function
$(document).ready(function() {
    initializeSystem();
});

// Main Initialization Function
function initializeSystem() {
    // Initialize Bootstrap components
    initializeBootstrapComponents();
    
    // Setup form validation
    setupFormValidation();
    
    // Setup auto-save for forms
    setupAutoSave();
    
    // Setup notifications
    setupNotifications();
    
    // Setup dashboard widgets
    setupDashboardWidgets();
    
    // Setup exam timer
    setupExamTimer();
}

// Initialize Bootstrap Components
function initializeBootstrapComponents() {
    // Tooltips
    $('[data-bs-toggle="tooltip"]').tooltip({
        trigger: 'hover',
        placement: 'top'
    });
    
    // Popovers
    $('[data-bs-toggle="popover"]').popover({
        trigger: 'focus',
        html: true
    });
    
    // Auto-dismiss alerts after 5 seconds
    setTimeout(() => {
        $('.alert:not(.alert-permanent)').alert('close');
    }, 5000);
    
    // Enable dropdowns
    $('.dropdown-toggle').dropdown();
}

// Form Validation Setup
function setupFormValidation() {
    $('form.needs-validation').on('submit', function(e) {
        const form = $(this);
        
        if (!form[0].checkValidity()) {
            e.preventDefault();
            e.stopPropagation();
            
            // Add validation styles
            form.addClass('was-validated');
            
            // Scroll to first invalid field
            const firstInvalid = form.find(':invalid').first();
            if (firstInvalid.length) {
                $('html, body').animate({
                    scrollTop: firstInvalid.offset().top - 100
                }, 500);
                firstInvalid.focus();
            }
        }
    });
    
    // Real-time validation for required fields
    $('input[required], textarea[required], select[required]').on('blur', function() {
        validateField($(this));
    });
    
    // Password strength meter
    $('#id_password1').on('input', function() {
        const password = $(this).val();
        const strength = calculatePasswordStrength(password);
        updatePasswordStrengthMeter(strength);
    });
    
    // Confirm password match
    $('#id_password2').on('input', function() {
        const password1 = $('#id_password1').val();
        const password2 = $(this).val();
        
        if (password1 && password2) {
            if (password1 === password2) {
                $(this).removeClass('is-invalid').addClass('is-valid');
                clearFieldError($(this));
            } else {
                $(this).removeClass('is-valid').addClass('is-invalid');
                showFieldError($(this), 'Passwords do not match.');
            }
        }
    });
}

// Field Validation Functions
function validateField(field) {
    if (field.is(':required') && !field.val().trim()) {
        showFieldError(field, 'This field is required.');
        return false;
    }
    
    // Email validation
    if (field.attr('type') === 'email' && field.val()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(field.val())) {
            showFieldError(field, 'Please enter a valid email address.');
            return false;
        }
    }
    
    // Clear any existing errors
    clearFieldError(field);
    field.addClass('is-valid');
    return true;
}

function showFieldError(field, message) {
    field.removeClass('is-valid').addClass('is-invalid');
    
    // Remove existing error message
    field.next('.invalid-feedback').remove();
    
    // Add new error message
    field.after(`<div class="invalid-feedback">${message}</div>`);
}

function clearFieldError(field) {
    field.removeClass('is-invalid');
    field.next('.invalid-feedback').remove();
}

// Password Strength Calculation
function calculatePasswordStrength(password) {
    let strength = 0;
    
    if (!password) return 0;
    
    // Length checks
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    
    // Character variety checks
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;
    
    return Math.min(strength, 5);
}

function updatePasswordStrengthMeter(strength) {
    let meter = $('#password-strength-meter');
    let text = $('#password-strength-text');
    
    if (!meter.length) {
        $('#id_password1').after(`
            <div class="password-strength mt-2">
                <div class="progress" style="height: 6px;">
                    <div id="password-strength-meter" class="progress-bar" 
                         style="width: ${strength * 20}%"></div>
                </div>
                <small id="password-strength-text" class="text-muted"></small>
            </div>
        `);
        meter = $('#password-strength-meter');
        text = $('#password-strength-text');
    }
    
    // Update width
    meter.css('width', `${strength * 20}%`);
    
    // Update text and color
    const strengthData = [
        { text: 'Very Weak', color: '#dc3545', class: 'text-danger' },
        { text: 'Weak', color: '#fd7e14', class: 'text-warning' },
        { text: 'Fair', color: '#ffc107', class: 'text-warning' },
        { text: 'Good', color: '#20c997', class: 'text-success' },
        { text: 'Strong', color: '#198754', class: 'text-success' }
    ];
    
    const data = strengthData[strength] || strengthData[0];
    
    meter.css('background-color', data.color);
    text.text(data.text).removeClass().addClass(data.class);
}

// Auto-save Setup
function setupAutoSave() {
    // Auto-save for exam forms
    if ($('#examForm').length) {
        let autoSaveTimer;
        
        $('#examForm input, #examForm textarea, #examForm select').on('input change', function() {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = setTimeout(saveExamProgress, 2000);
        });
        
        // Save progress every 30 seconds as well
        setInterval(saveExamProgress, 30000);
    }
    
    // Auto-save for other forms
    $('form[data-autosave]').each(function() {
        const form = $(this);
        let autoSaveTimer;
        
        form.find('input, textarea, select').on('input change', function() {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = setTimeout(() => {
                saveFormData(form);
            }, 3000);
        });
    });
}

function saveExamProgress() {
    const formData = {};
    
    $('#examForm').find('input, textarea, select').each(function() {
        const name = $(this).attr('name');
        const value = $(this).val();
        
        if (name && value !== undefined) {
            formData[name] = value;
        }
    });
    
    // Save to localStorage
    localStorage.setItem(`exam_progress_${$('#examForm').data('exam-id')}`, JSON.stringify(formData));
    
    // Show notification
    showNotification('Progress saved automatically.', 'info', 2000);
}

function saveFormData(form) {
    const formData = new FormData(form[0]);
    const data = Object.fromEntries(formData.entries());
    
    // In a real app, you would send this to the server
    console.log('Auto-saving form data:', data);
    
    // Show notification
    showNotification('Form data saved.', 'info', 2000);
}

// Notification System
function setupNotifications() {
    window.showNotification = function(message, type = 'info', duration = 5000) {
        // Remove existing notifications of same type
        $(`.notification-${type}`).remove();
        
        const notification = $(`
            <div class="alert alert-${type} notification-${type} alert-dismissible fade show" role="alert" 
                 style="position: fixed; top: 20px; right: 20px; z-index: 9999; min-width: 300px;">
                <div class="d-flex align-items-center">
                    <i class="bi ${getNotificationIcon(type)} me-2"></i>
                    <div>${message}</div>
                </div>
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `);
        
        $('body').append(notification);
        
        // Auto-dismiss
        if (duration > 0) {
            setTimeout(() => {
                notification.alert('close');
            }, duration);
        }
    };
}

function getNotificationIcon(type) {
    const icons = {
        'success': 'bi-check-circle-fill',
        'info': 'bi-info-circle-fill',
        'warning': 'bi-exclamation-triangle-fill',
        'danger': 'bi-x-circle-fill'
    };
    return icons[type] || 'bi-info-circle-fill';
}

// Dashboard Widgets
function setupDashboardWidgets() {
    if ($('.dashboard-widget').length) {
        // Auto-refresh dashboard every 60 seconds
        setInterval(refreshDashboard, 60000);
        
        // Initialize charts if Chart.js is available
        if (typeof Chart !== 'undefined') {
            initializeDashboardCharts();
        }
    }
}

function refreshDashboard() {
    $.ajax({
        url: '/api/dashboard/stats/',
        method: 'GET',
        success: function(data) {
            updateDashboardStats(data);
        },
        error: function() {
            console.error('Failed to refresh dashboard');
        }
    });
}

function updateDashboardStats(data) {
    // Update stats cards
    for (const [key, value] of Object.entries(data)) {
        $(`#stat-${key}`).text(value);
    }
    
    // Show notification
    showNotification('Dashboard updated', 'info', 2000);
}

function initializeDashboardCharts() {
    // Initialize any charts on the dashboard
    $('.dashboard-chart').each(function() {
        const chartElement = $(this);
        const chartType = chartElement.data('chart-type') || 'line';
        const chartData = chartElement.data('chart-data');
        
        if (chartData) {
            new Chart(chartElement[0], {
                type: chartType,
                data: JSON.parse(chartData),
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    });
}

// Exam Timer
function setupExamTimer() {
    if ($('#examTimer').length) {
        const examTimer = $('#examTimer');
        const timeRemaining = parseInt(examTimer.data('time-remaining')) || 0;
        
        if (timeRemaining > 0) {
            startExamTimer(timeRemaining, examTimer);
        }
    }
}

function startExamTimer(seconds, timerElement) {
    let remaining = seconds;
    
    const timerInterval = setInterval(() => {
        remaining--;
        
        if (remaining <= 0) {
            clearInterval(timerInterval);
            timerElement.html('<i class="bi bi-clock"></i> Time\'s Up!');
            timerElement.addClass('bg-danger');
            
            // Auto-submit the form
            setTimeout(() => {
                $('#examForm').submit();
            }, 1000);
            
            return;
        }
        
        // Update display
        const hours = Math.floor(remaining / 3600);
        const minutes = Math.floor((remaining % 3600) / 60);
        const secs = remaining % 60;
        
        let timeString = '';
        if (hours > 0) {
            timeString += `${hours.toString().padStart(2, '0')}:`;
        }
        timeString += `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        
        timerElement.find('.time-remaining').text(timeString);
        
        // Change color when time is running low
        if (remaining <= 300) { // 5 minutes
            timerElement.removeClass('bg-primary').addClass('bg-warning');
        }
        if (remaining <= 60) { // 1 minute
            timerElement.removeClass('bg-warning').addClass('bg-danger');
        }
    }, 1000);
}

// Utility Functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

// Export for global use
window.ExamSystem = {
    showNotification,
    debounce,
    throttle,
    validateField,
    calculatePasswordStrength
};