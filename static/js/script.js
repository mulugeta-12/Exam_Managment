/* ===========================================
   Exam Management System - Main JavaScript
   Version: 2.0
   Author: Exam System Team
   =========================================== */

// IIFE to avoid polluting global namespace
(function() {
    'use strict';
    
    // ===========================================
    // Core System Configuration
    // ===========================================
    const SystemConfig = {
        API_BASE_URL: '/api/',
        DEBUG_MODE: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1',
        AUTO_SAVE_INTERVAL: 30000, // 30 seconds
        EXAM_TIMER_UPDATE_INTERVAL: 1000, // 1 second
        SESSION_TIMEOUT: 3600000, // 1 hour
        MAX_FILE_SIZE: 5242880, // 5MB
        ALLOWED_FILE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf']
    };
    
    // ===========================================
    // State Management
    // ===========================================
    const SystemState = {
        currentExam: null,
        examTimer: null,
        autoSaveTimer: null,
        sessionTimer: null,
        unsavedChanges: false,
        offlineMode: false,
        userPreferences: {
            theme: 'light',
            fontSize: 'medium',
            notifications: true
        },
        examProgress: {},
        navigationHistory: []
    };
    
    // ===========================================
    // DOM Ready Handler
    // ===========================================
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Exam Management System Initializing...');
        
        // Initialize all system modules
        initializeSystem();
        initializeEventListeners();
        initializeUserPreferences();
        initializeSessionManagement();
        initializeOfflineDetection();
        
        // Page-specific initializations
        if (document.querySelector('.exam-page')) {
            initializeExamPage();
        }
        
        if (document.querySelector('.dashboard-page')) {
            initializeDashboard();
        }
        
        if (document.querySelector('.course-page')) {
            initializeCoursePage();
        }
        
        // Show welcome message
        if (!localStorage.getItem('firstVisit')) {
            showNotification('Welcome to Exam Management System!', 'info', 5000);
            localStorage.setItem('firstVisit', 'true');
        }
        
        console.log('System Initialization Complete');
    });
    
    // ===========================================
    // Core System Initialization
    // ===========================================
    function initializeSystem() {
        // Initialize tooltips
        initTooltips();
        
        // Initialize popovers
        initPopovers();
        
        // Initialize form validation
        initFormValidation();
        
        // Initialize modal system
        initModalSystem();
        
        // Initialize AJAX CSRF tokens
        initCSRF();
        
        // Initialize offline storage
        initOfflineStorage();
        
        // Initialize service worker for PWA
        if ('serviceWorker' in navigator) {
            initServiceWorker();
        }
    }
    
    // ===========================================
    // Event Listeners Initialization
    // ===========================================
    function initializeEventListeners() {
        // Form submission
        document.addEventListener('submit', handleFormSubmit);
        
        // Input changes for auto-save
        document.addEventListener('input', debounce(handleAutoSave, 2000));
        
        // Before unload warning
        window.addEventListener('beforeunload', handleBeforeUnload);
        
        // Online/offline detection
        window.addEventListener('online', handleOnlineStatus);
        window.addEventListener('offline', handleOfflineStatus);
        
        // Keyboard shortcuts
        document.addEventListener('keydown', handleKeyboardShortcuts);
        
        // Print functionality
        document.addEventListener('keydown', function(e) {
            if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
                e.preventDefault();
                handlePrint();
            }
        });
    }
    
    // ===========================================
    // Utility Functions
    // ===========================================
    
    // Debounce function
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
    
    // Throttle function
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
    
    // Format date
    function formatDate(date, format = 'datetime') {
        const d = new Date(date);
        const formats = {
            date: d.toLocaleDateString(),
            time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            datetime: d.toLocaleString(),
            relative: getRelativeTime(d)
        };
        return formats[format] || formats.datetime;
    }
    
    // Get relative time
    function getRelativeTime(date) {
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return formatDate(date, 'date');
    }
    
    // ===========================================
    // Notification System
    // ===========================================
    function showNotification(message, type = 'info', duration = 3000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="notification-icon"></i>
                <span class="notification-message">${message}</span>
            </div>
            <button class="notification-close">&times;</button>
        `;
        
        // Add to container
        const container = document.getElementById('notification-container') || createNotificationContainer();
        container.appendChild(notification);
        
        // Animate in
        setTimeout(() => notification.classList.add('show'), 10);
        
        // Auto-remove
        if (duration > 0) {
            setTimeout(() => removeNotification(notification), duration);
        }
        
        // Close button
        notification.querySelector('.notification-close').addEventListener('click', () => {
            removeNotification(notification);
        });
        
        return notification;
    }
    
    function createNotificationContainer() {
        const container = document.createElement('div');
        container.id = 'notification-container';
        container.className = 'notification-container';
        document.body.appendChild(container);
        return container;
    }
    
    function removeNotification(notification) {
        notification.classList.remove('show');
        notification.classList.add('hiding');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }
    
    // ===========================================
    // Modal System
    // ===========================================
    function initModalSystem() {
        // Close modal on escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAllModals();
            }
        });
        
        // Close modal on background click
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                closeModal(e.target);
            }
        });
    }
    
    function showModal(modalId, options = {}) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        
        // Create overlay
        let overlay = modal.previousElementSibling;
        if (!overlay || !overlay.classList.contains('modal-overlay')) {
            overlay = document.createElement('div');
            overlay.className = 'modal-overlay';
            modal.parentNode.insertBefore(overlay, modal);
        }
        
        // Set options
        if (options.backdrop === false) {
            overlay.style.backgroundColor = 'transparent';
        }
        
        if (options.closeOnEsc === false) {
            overlay.dataset.closeOnEsc = 'false';
        }
        
        // Show modal
        overlay.classList.add('show');
        modal.classList.add('show');
        
        // Focus first input
        const firstInput = modal.querySelector('input, textarea, select, button');
        if (firstInput) firstInput.focus();
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    }
    
    function closeModal(modalElement) {
        const modal = modalElement.classList.contains('modal') ? 
            modalElement : modalElement.nextElementSibling;
        const overlay = modal.previousElementSibling;
        
        if (overlay && overlay.classList.contains('modal-overlay')) {
            overlay.classList.remove('show');
        }
        
        modal.classList.remove('show');
        
        // Restore body scroll
        document.body.style.overflow = '';
    }
    
    function closeAllModals() {
        document.querySelectorAll('.modal.show').forEach(closeModal);
    }
    
    // ===========================================
    // Form Handling & Validation
    // ===========================================
    function initFormValidation() {
        // Add real-time validation
        document.querySelectorAll('.form-control').forEach(input => {
            input.addEventListener('blur', validateField);
            input.addEventListener('input', clearFieldError);
        });
        
        // Password strength meter
        const passwordInput = document.getElementById('id_password1');
        if (passwordInput) {
            passwordInput.addEventListener('input', updatePasswordStrength);
        }
    }
    
    function validateField(e) {
        const field = e.target;
        const value = field.value.trim();
        const constraints = field.dataset;
        
        let isValid = true;
        let errorMessage = '';
        
        // Required validation
        if (field.required && !value) {
            isValid = false;
            errorMessage = 'This field is required.';
        }
        
        // Min length validation
        if (isValid && constraints.minLength && value.length < parseInt(constraints.minLength)) {
            isValid = false;
            errorMessage = `Minimum ${constraints.minLength} characters required.`;
        }
        
        // Max length validation
        if (isValid && constraints.maxLength && value.length > parseInt(constraints.maxLength)) {
            isValid = false;
            errorMessage = `Maximum ${constraints.maxLength} characters allowed.`;
        }
        
        // Pattern validation
        if (isValid && constraints.pattern) {
            const pattern = new RegExp(constraints.pattern);
            if (!pattern.test(value)) {
                isValid = false;
                errorMessage = constraints.patternMessage || 'Invalid format.';
            }
        }
        
        // Email validation
        if (isValid && field.type === 'email' && value) {
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailPattern.test(value)) {
                isValid = false;
                errorMessage = 'Please enter a valid email address.';
            }
        }
        
        // Update field state
        updateFieldState(field, isValid, errorMessage);
        
        return isValid;
    }
    
    function updateFieldState(field, isValid, errorMessage = '') {
        field.classList.remove('is-valid', 'is-invalid');
        
        if (isValid && field.value.trim()) {
            field.classList.add('is-valid');
        } else if (!isValid) {
            field.classList.add('is-invalid');
        }
        
        // Update or create feedback element
        let feedback = field.nextElementSibling;
        if (!feedback || !feedback.classList.contains('invalid-feedback')) {
            feedback = document.createElement('div');
            feedback.className = 'invalid-feedback';
            field.parentNode.insertBefore(feedback, field.nextSibling);
        }
        
        feedback.textContent = errorMessage;
    }
    
    function clearFieldError(e) {
        const field = e.target;
        field.classList.remove('is-invalid');
        
        const feedback = field.nextElementSibling;
        if (feedback && feedback.classList.contains('invalid-feedback')) {
            feedback.textContent = '';
        }
    }
    
    function updatePasswordStrength() {
        const password = this.value;
        const strength = calculatePasswordStrength(password);
        const meter = document.getElementById('password-strength-meter') || createPasswordStrengthMeter();
        
        // Update meter width and color
        const width = (strength.score / 5) * 100;
        meter.style.width = `${width}%`;
        meter.style.backgroundColor = strength.color;
        
        // Update text
        const text = document.getElementById('password-strength-text');
        if (text) {
            text.textContent = strength.text;
            text.style.color = strength.color;
        }
    }
    
    function calculatePasswordStrength(password) {
        let score = 0;
        const suggestions = [];
        
        // Length check
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;
        
        // Character variety
        if (/[a-z]/.test(password)) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^a-zA-Z0-9]/.test(password)) score++;
        
        // Common password check (simplified)
        const commonPasswords = ['password', '123456', 'qwerty'];
        if (commonPasswords.includes(password.toLowerCase())) {
            score = 0;
            suggestions.push('Avoid common passwords');
        }
        
        // Determine strength level
        let level, color;
        if (score <= 1) {
            level = 'Very Weak';
            color = '#f72585';
        } else if (score <= 2) {
            level = 'Weak';
            color = '#f8961e';
        } else if (score <= 3) {
            level = 'Fair';
            color = '#4cc9f0';
        } else if (score <= 4) {
            level = 'Good';
            color = '#4895ef';
        } else {
            level = 'Strong';
            color = '#4361ee';
        }
        
        return {
            score,
            text: level,
            color,
            suggestions
        };
    }
    
    function createPasswordStrengthMeter() {
        const container = document.createElement('div');
        container.className = 'password-strength';
        container.innerHTML = `
            <div class="progress mt-2">
                <div id="password-strength-meter" class="progress-bar" style="width: 0%"></div>
            </div>
            <small id="password-strength-text" class="form-text"></small>
        `;
        
        const input = document.getElementById('id_password1');
        input.parentNode.appendChild(container);
        
        return document.getElementById('password-strength-meter');
    }
    
    // ===========================================
    // Exam Page Functions
    // ===========================================
    function initializeExamPage() {
        console.log('Initializing Exam Page...');
        
        // Initialize exam timer
        const timerElement = document.getElementById('exam-timer');
        if (timerElement) {
            initializeExamTimer(timerElement);
        }
        
        // Initialize question navigation
        const questionNav = document.querySelector('.question-nav');
        if (questionNav) {
            initializeQuestionNavigation();
        }
        
        // Initialize auto-save
        startAutoSave();
        
        // Initialize question marking
        initializeQuestionMarking();
        
        // Initialize full-screen mode
        initializeFullScreenMode();
        
        // Initialize keyboard navigation
        initializeKeyboardNavigation();
    }
    
    function initializeExamTimer(timerElement) {
        const timeLimit = parseInt(timerElement.dataset.timeLimit) || 60; // minutes
        const startTime = new Date(timerElement.dataset.startTime || Date.now());
        const endTime = new Date(startTime.getTime() + timeLimit * 60000);
        
        SystemState.examTimer = setInterval(() => {
            const now = new Date();
            const remaining = Math.max(0, endTime - now);
            
            if (remaining <= 0) {
                clearInterval(SystemState.examTimer);
                handleExamTimeUp();
                return;
            }
            
            const minutes = Math.floor(remaining / 60000);
            const seconds = Math.floor((remaining % 60000) / 1000);
            
            // Update timer display
            timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            // Update visual warnings
            if (minutes < 5) {
                timerElement.classList.add('warning');
            }
            if (minutes < 1) {
                timerElement.classList.add('danger');
            }
            
            // Save remaining time to state
            SystemState.examProgress.remainingTime = remaining;
            
        }, SystemConfig.EXAM_TIMER_UPDATE_INTERVAL);
    }
    
    function handleExamTimeUp() {
        showNotification('Exam time is up! Submitting your answers...', 'warning', 5000);
        
        // Disable all inputs
        document.querySelectorAll('input, textarea, select, button').forEach(el => {
            el.disabled = true;
        });
        
        // Auto-submit after delay
        setTimeout(() => {
            const examForm = document.getElementById('exam-form');
            if (examForm) {
                examForm.submit();
            }
        }, 3000);
    }
    
    function initializeQuestionNavigation() {
        const questions = document.querySelectorAll('.question-card');
        const navButtons = document.querySelectorAll('.question-nav-btn');
        
        questions.forEach((question, index) => {
            // Add navigation IDs
            question.id = `question-${index + 1}`;
            
            // Set up navigation buttons
            if (navButtons[index]) {
                navButtons[index].addEventListener('click', () => {
                    scrollToQuestion(index);
                    updateActiveQuestion(index);
                });
            }
        });
        
        // Set first question as active
        updateActiveQuestion(0);
        
        // Initialize scroll spy
        initializeScrollSpy(questions);
    }
    
    function scrollToQuestion(index) {
        const question = document.getElementById(`question-${index + 1}`);
        if (question) {
            question.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Add visual feedback
            question.classList.add('active');
            setTimeout(() => question.classList.remove('active'), 1000);
        }
    }
    
    function updateActiveQuestion(index) {
        // Update nav buttons
        document.querySelectorAll('.question-nav-btn').forEach((btn, i) => {
            btn.classList.toggle('active', i === index);
        });
        
        // Update progress
        SystemState.examProgress.currentQuestion = index;
        saveExamProgress();
    }
    
    function initializeScrollSpy(questions) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const questionId = entry.target.id;
                        const index = parseInt(questionId.split('-')[1]) - 1;
                        updateActiveQuestion(index);
                    }
                });
            },
            {
                threshold: 0.5,
                rootMargin: '-50px 0px -50px 0px'
            }
        );
        
        questions.forEach(question => observer.observe(question));
    }
    
    function initializeQuestionMarking() {
        document.querySelectorAll('.mark-question-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const questionId = this.dataset.questionId;
                const isMarked = this.classList.toggle('marked');
                
                // Update button text and icon
                if (isMarked) {
                    this.innerHTML = '<i class="bi bi-flag-fill"></i> Marked';
                    this.classList.add('btn-warning');
                } else {
                    this.innerHTML = '<i class="bi bi-flag"></i> Mark for Review';
                    this.classList.remove('btn-warning');
                }
                
                // Update nav button
                const navBtn = document.querySelector(`.question-nav-btn[data-question="${questionId}"]`);
                if (navBtn) {
                    navBtn.classList.toggle('marked', isMarked);
                }
                
                // Save to state
                SystemState.examProgress.markedQuestions = SystemState.examProgress.markedQuestions || [];
                if (isMarked) {
                    SystemState.examProgress.markedQuestions.push(questionId);
                } else {
                    SystemState.examProgress.markedQuestions = 
                        SystemState.examProgress.markedQuestions.filter(id => id !== questionId);
                }
                
                saveExamProgress();
            });
        });
    }
    
    function startAutoSave() {
        SystemState.autoSaveTimer = setInterval(() => {
            if (SystemState.unsavedChanges) {
                saveExamProgress();
                showNotification('Progress auto-saved', 'success', 2000);
            }
        }, SystemConfig.AUTO_SAVE_INTERVAL);
    }
    
    function saveExamProgress() {
        if (!SystemState.currentExam) return;
        
        // Collect all answers
        const answers = {};
        document.querySelectorAll('.question-card').forEach((question, index) => {
            const questionId = question.dataset.questionId || `q${index + 1}`;
            const selectedAnswer = getSelectedAnswer(question);
            
            if (selectedAnswer) {
                answers[questionId] = selectedAnswer;
            }
        });
        
        // Save to localStorage and state
        const progress = {
            examId: SystemState.currentExam,
            answers,
            timestamp: new Date().toISOString(),
            markedQuestions: SystemState.examProgress.markedQuestions || [],
            currentQuestion: SystemState.examProgress.currentQuestion || 0
        };
        
        localStorage.setItem(`exam_progress_${SystemState.currentExam}`, JSON.stringify(progress));
        SystemState.examProgress = progress;
        SystemState.unsavedChanges = false;
        
        // If online, also save to server
        if (!SystemState.offlineMode) {
            saveProgressToServer(progress);
        }
    }
    
    function getSelectedAnswer(questionElement) {
        // For multiple choice
        const selectedRadio = questionElement.querySelector('input[type="radio"]:checked');
        if (selectedRadio) {
            return {
                type: 'choice',
                value: selectedRadio.value
            };
        }
        
        // For checkboxes
        const selectedCheckboxes = Array.from(
            questionElement.querySelectorAll('input[type="checkbox"]:checked')
        ).map(cb => cb.value);
        
        if (selectedCheckboxes.length > 0) {
            return {
                type: 'multiple',
                values: selectedCheckboxes
            };
        }
        
        // For text answers
        const textAnswer = questionElement.querySelector('textarea');
        if (textAnswer && textAnswer.value.trim()) {
            return {
                type: 'text',
                value: textAnswer.value
            };
        }
        
        return null;
    }
    
    function saveProgressToServer(progress) {
        // AJAX call to save progress
        fetch(`${SystemConfig.API_BASE_URL}exam/save-progress/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCSRFToken()
            },
            body: JSON.stringify(progress)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log('Progress saved to server');
            }
        })
        .catch(error => {
            console.error('Failed to save progress to server:', error);
            // Store for later sync
            storeForOfflineSync(progress);
        });
    }
    
    // ===========================================
    // Dashboard Functions
    // ===========================================
    function initializeDashboard() {
        console.log('Initializing Dashboard...');
        
        // Load dashboard stats
        loadDashboardStats();
        
        // Initialize charts if needed
        if (typeof Chart !== 'undefined') {
            initializeDashboardCharts();
        }
        
        // Initialize real-time updates
        initializeRealTimeUpdates();
        
        // Initialize quick actions
        initializeQuickActions();
    }
    
    function loadDashboardStats() {
        // Load stats via AJAX
        fetch(`${SystemConfig.API_BASE_URL}dashboard/stats/`)
            .then(response => response.json())
            .then(data => {
                updateDashboardStats(data);
            })
            .catch(error => {
                console.error('Failed to load dashboard stats:', error);
                // Load from cache
                loadCachedStats();
            });
    }
    
    function updateDashboardStats(stats) {
        // Update stats cards
        document.querySelectorAll('.stats-card').forEach(card => {
            const statType = card.dataset.stat;
            if (stats[statType] !== undefined) {
                const valueElement = card.querySelector('.card-value');
                if (valueElement) {
                    valueElement.textContent = stats[statType];
                }
            }
        });
        
        // Cache stats
        localStorage.setItem('dashboard_stats', JSON.stringify(stats));
        localStorage.setItem('dashboard_stats_timestamp', new Date().toISOString());
    }
    
    function loadCachedStats() {
        const cachedStats = localStorage.getItem('dashboard_stats');
        const timestamp = localStorage.getItem('dashboard_stats_timestamp');
        
        if (cachedStats && timestamp) {
            const age = new Date() - new Date(timestamp);
            if (age < 300000) { // 5 minutes
                updateDashboardStats(JSON.parse(cachedStats));
                showNotification('Showing cached data. Some information may be outdated.', 'warning');
            }
        }
    }
    
    function initializeDashboardCharts() {
        // Performance chart
        const performanceCtx = document.getElementById('performanceChart');
        if (performanceCtx) {
            new Chart(performanceCtx.getContext('2d'), {
                type: 'line',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Average Score',
                        data: [65, 70, 75, 80, 85, 90],
                        borderColor: '#4361ee',
                        backgroundColor: 'rgba(67, 97, 238, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100
                        }
                    }
                }
            });
        }
        
        // Course distribution chart
        const courseCtx = document.getElementById('courseDistributionChart');
        if (courseCtx) {
            new Chart(courseCtx.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: ['Mathematics', 'Science', 'History', 'English', 'Programming'],
                    datasets: [{
                        data: [30, 25, 20, 15, 10],
                        backgroundColor: [
                            '#4361ee',
                            '#3a56d4',
                            '#7209b7',
                            '#560bad',
                            '#480ca8'
                        ]
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    }
    
    // ===========================================
    // Course Page Functions
    // ===========================================
    function initializeCoursePage() {
        console.log('Initializing Course Page...');
        
        // Initialize enrollment functionality
        initializeEnrollment();
        
        // Initialize course materials
        initializeCourseMaterials();
        
        // Initialize discussion forum
        initializeDiscussionForum();
        
        // Initialize grade calculator
        initializeGradeCalculator();
    }
    
    function initializeEnrollment() {
        const enrollBtn = document.getElementById('enroll-btn');
        if (enrollBtn) {
            enrollBtn.addEventListener('click', function() {
                const courseId = this.dataset.courseId;
                
                showModal('confirmEnrollModal', {
                    backdrop: true,
                    closeOnEsc: true
                });
                
                // Set up confirmation
                document.getElementById('confirmEnrollBtn').onclick = () => {
                    enrollInCourse(courseId);
                    closeAllModals();
                };
            });
        }
    }
    
    function enrollInCourse(courseId) {
        showLoading(enrollBtn);
        
        fetch(`${SystemConfig.API_BASE_URL}courses/${courseId}/enroll/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showNotification('Successfully enrolled in course!', 'success');
                updateEnrollmentUI(true);
            } else {
                showNotification(data.error || 'Enrollment failed', 'danger');
            }
        })
        .catch(error => {
            console.error('Enrollment error:', error);
            showNotification('Network error. Please try again.', 'danger');
        })
        .finally(() => {
            hideLoading(enrollBtn);
        });
    }
    
    function updateEnrollmentUI(isEnrolled) {
        const enrollBtn = document.getElementById('enroll-btn');
        const enrollmentStatus = document.getElementById('enrollment-status');
        
        if (isEnrolled) {
            enrollBtn.style.display = 'none';
            if (enrollmentStatus) {
                enrollmentStatus.textContent = 'Enrolled';
                enrollmentStatus.className = 'badge badge-success';
            }
        }
    }
    
    // ===========================================
    // File Upload & Management
    // ===========================================
    function initializeFileUpload() {
        const fileInputs = document.querySelectorAll('input[type="file"][data-upload]');
        
        fileInputs.forEach(input => {
            input.addEventListener('change', handleFileUpload);
        });
    }
    
    function handleFileUpload(e) {
        const file = e.target.files[0];
        const previewId = e.target.dataset.preview;
        const maxSize = parseInt(e.target.dataset.maxSize) || SystemConfig.MAX_FILE_SIZE;
        
        if (!file) return;
        
        // Validate file size
        if (file.size > maxSize) {
            showNotification(`File size exceeds ${maxSize / 1024 / 1024}MB limit`, 'danger');
            e.target.value = '';
            return;
        }
        
        // Validate file type
        if (!SystemConfig.ALLOWED_FILE_TYPES.includes(file.type)) {
            showNotification('File type not allowed', 'danger');
            e.target.value = '';
            return;
        }
        
        // Show preview if applicable
        if (previewId && file.type.startsWith('image/')) {
            showImagePreview(file, previewId);
        }
        
        // Upload file
        uploadFile(file, e.target);
    }
    
    function showImagePreview(file, previewId) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById(previewId);
            if (preview) {
                preview.src = e.target.result;
                preview.style.display = 'block';
            }
        };
        reader.readAsDataURL(file);
    }
    
    function uploadFile(file, inputElement) {
        const formData = new FormData();
        formData.append('file', file);
        
        // Add additional data
        if (inputElement.dataset.uploadType) {
            formData.append('type', inputElement.dataset.uploadType);
        }
        
        showLoading(inputElement);
        
        fetch(`${SystemConfig.API_BASE_URL}upload/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken()
            },
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showNotification('File uploaded successfully', 'success');
                
                // Set hidden input value if exists
                const hiddenInput = inputElement.nextElementSibling;
                if (hiddenInput && hiddenInput.type === 'hidden') {
                    hiddenInput.value = data.file_url;
                }
            } else {
                showNotification(data.error || 'Upload failed', 'danger');
                inputElement.value = '';
            }
        })
        .catch(error => {
            console.error('Upload error:', error);
            showNotification('Network error. File saved locally.', 'warning');
            
            // Save file reference for later upload
            saveFileForLater(file, inputElement);
        })
        .finally(() => {
            hideLoading(inputElement);
        });
    }
    
    // ===========================================
    // Offline & Sync Management
    // ===========================================
    function initializeOfflineDetection() {
        SystemState.offlineMode = !navigator.onLine;
        updateOfflineIndicator();
    }
    
    function handleOnlineStatus() {
        SystemState.offlineMode = false;
        updateOfflineIndicator();
        showNotification('You are back online', 'success');
        
        // Sync pending changes
        syncPendingChanges();
    }
    
    function handleOfflineStatus() {
        SystemState.offlineMode = true;
        updateOfflineIndicator();
        showNotification('You are offline. Changes will be saved locally.', 'warning');
    }
    
    function updateOfflineIndicator() {
        const indicator = document.getElementById('offline-indicator');
        if (indicator) {
            indicator.style.display = SystemState.offlineMode ? 'block' : 'none';
        }
    }
    
    function initOfflineStorage() {
        if (!('indexedDB' in window)) {
            console.warn('IndexedDB not supported. Offline features limited.');
            return;
        }
        
        // Initialize IndexedDB
        const request = indexedDB.open('ExamSystemDB', 1);
        
        request.onupgradeneeded = function(e) {
            const db = e.target.result;
            
            // Create object stores
            if (!db.objectStoreNames.contains('exams')) {
                db.createObjectStore('exams', { keyPath: 'id' });
            }
            
            if (!db.objectStoreNames.contains('progress')) {
                db.createObjectStore('progress', { keyPath: ['examId', 'timestamp'] });
            }
            
            if (!db.objectStoreNames.contains('files')) {
                db.createObjectStore('files', { keyPath: 'id', autoIncrement: true });
            }
        };
        
        request.onsuccess = function(e) {
            SystemState.db = e.target.result;
            console.log('IndexedDB initialized');
        };
        
        request.onerror = function(e) {
            console.error('IndexedDB initialization failed:', e.target.error);
        };
    }
    
    function storeForOfflineSync(data, type = 'progress') {
        if (!SystemState.db) return;
        
        const transaction = SystemState.db.transaction([type], 'readwrite');
        const store = transaction.objectStore(type);
        
        store.put({
            ...data,
            syncStatus: 'pending',
            createdAt: new Date().toISOString()
        });
    }
    
    function syncPendingChanges() {
        if (!SystemState.db) return;
        
        // Sync progress
        syncObjectStore('progress', 'exam/sync-progress/');
        
        // Sync files
        syncObjectStore('files', 'upload/sync-files/');
    }
    
    function syncObjectStore(storeName, endpoint) {
        const transaction = SystemState.db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        const pendingItems = [];
        
        store.openCursor().onsuccess = function(e) {
            const cursor = e.target.result;
            if (cursor) {
                if (cursor.value.syncStatus === 'pending') {
                    pendingItems.push(cursor.value);
                }
                cursor.continue();
            } else {
                // Send all pending items
                pendingItems.forEach(item => {
                    fetch(`${SystemConfig.API_BASE_URL}${endpoint}`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRFToken': getCSRFToken()
                        },
                        body: JSON.stringify(item)
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            // Mark as synced
                            markAsSynced(storeName, item);
                        }
                    })
                    .catch(error => {
                        console.error('Sync failed:', error);
                    });
                });
            }
        };
    }
    
    function markAsSynced(storeName, item) {
        const transaction = SystemState.db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        item.syncStatus = 'synced';
        store.put(item);
    }
    
    // ===========================================
    // Session Management
    // ===========================================
    function initializeSessionManagement() {
        // Start session timer
        SystemState.sessionTimer = setTimeout(() => {
            showSessionTimeoutWarning();
        }, SystemConfig.SESSION_TIMEOUT - 60000); // Warn 1 minute before timeout
        
        // Reset timer on user activity
        document.addEventListener('mousemove', resetSessionTimer);
        document.addEventListener('keypress', resetSessionTimer);
        document.addEventListener('click', resetSessionTimer);
    }
    
    function resetSessionTimer() {
        clearTimeout(SystemState.sessionTimer);
        SystemState.sessionTimer = setTimeout(() => {
            showSessionTimeoutWarning();
        }, SystemConfig.SESSION_TIMEOUT - 60000);
    }
    
    function showSessionTimeoutWarning() {
        showModal('sessionTimeoutModal');
        
        // Start countdown
        let timeLeft = 60;
        const countdownElement = document.getElementById('sessionCountdown');
        const countdownInterval = setInterval(() => {
            timeLeft--;
            if (countdownElement) {
                countdownElement.textContent = timeLeft;
            }
            
            if (timeLeft <= 0) {
                clearInterval(countdownInterval);
                logoutUser();
            }
        }, 1000);
        
        // Extend session button
        document.getElementById('extendSessionBtn').onclick = () => {
            clearInterval(countdownInterval);
            closeAllModals();
            resetSessionTimer();
            extendSession();
        };
    }
    
    function extendSession() {
        fetch(`${SystemConfig.API_BASE_URL}session/extend/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showNotification('Session extended', 'success');
            }
        })
        .catch(error => {
            console.error('Failed to extend session:', error);
        });
    }
    
    function logoutUser() {
        // Save any unsaved changes
        if (SystemState.unsavedChanges) {
            saveExamProgress();
        }
        
        // Redirect to logout
        window.location.href = '/accounts/logout/';
    }
    
    // ===========================================
    // User Preferences
    // ===========================================
    function initializeUserPreferences() {
        // Load saved preferences
        const savedPrefs = localStorage.getItem('userPreferences');
        if (savedPrefs) {
            SystemState.userPreferences = { ...SystemState.userPreferences, ...JSON.parse(savedPrefs) };
        }
        
        // Apply preferences
        applyUserPreferences();
        
        // Initialize preference controls
        initializePreferenceControls();
    }
    
    function applyUserPreferences() {
        // Apply theme
        document.documentElement.setAttribute('data-theme', SystemState.userPreferences.theme);
        
        // Apply font size
        document.documentElement.style.fontSize = {
            'small': '14px',
            'medium': '16px',
            'large': '18px'
        }[SystemState.userPreferences.fontSize] || '16px';
        
        // Apply high contrast if needed
        if (SystemState.userPreferences.highContrast) {
            document.documentElement.classList.add('high-contrast');
        }
    }
    
    function initializePreferenceControls() {
        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.checked = SystemState.userPreferences.theme === 'dark';
            themeToggle.addEventListener('change', function() {
                SystemState.userPreferences.theme = this.checked ? 'dark' : 'light';
                saveUserPreferences();
                applyUserPreferences();
            });
        }
        
        // Font size controls
        document.querySelectorAll('.font-size-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                SystemState.userPreferences.fontSize = this.dataset.size;
                saveUserPreferences();
                applyUserPreferences();
                
                // Update active button
                document.querySelectorAll('.font-size-btn').forEach(b => {
                    b.classList.toggle('active', b === this);
                });
            });
        });
    }
    
    function saveUserPreferences() {
        localStorage.setItem('userPreferences', JSON.stringify(SystemState.userPreferences));
    }
    
    // ===========================================
    // Service Worker (PWA Support)
    // ===========================================
    function initServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/static/js/service-worker.js')
                .then(registration => {
                    console.log('ServiceWorker registration successful:', registration.scope);
                    
                    // Check for updates
                    registration.addEventListener('updatefound', () => {
                        const newWorker = registration.installing;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                showUpdateNotification();
                            }
                        });
                    });
                })
                .catch(error => {
                    console.log('ServiceWorker registration failed:', error);
                });
        }
    }
    
    function showUpdateNotification() {
        if (Notification.permission === 'granted') {
            new Notification('New version available', {
                body: 'Refresh to update the application',
                icon: '/static/images/icon-192.png'
            });
        } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    showUpdateNotification();
                }
            });
        }
    }
    
    // ===========================================
    // Keyboard Shortcuts
    // ===========================================
    function handleKeyboardShortcuts(e) {
        // Don't trigger in input fields
        if (e.target.tagName.match(/INPUT|TEXTAREA|SELECT/)) {
            return;
        }
        
        // Exam navigation shortcuts
        if (document.querySelector('.exam-page')) {
            // Next question (Right arrow or N)
            if (e.key === 'ArrowRight' || e.key === 'n') {
                e.preventDefault();
                navigateToNextQuestion();
            }
            
            // Previous question (Left arrow or P)
            if (e.key === 'ArrowLeft' || e.key === 'p') {
                e.preventDefault();
                navigateToPreviousQuestion();
            }
            
            // Mark question (M)
            if (e.key === 'm') {
                e.preventDefault();
                toggleCurrentQuestionMark();
            }
            
            // Save progress (Ctrl+S)
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                saveExamProgress();
                showNotification('Progress saved manually', 'success');
            }
        }
        
        // General shortcuts
        if (e.key === '?') {
            e.preventDefault();
            showKeyboardShortcutsHelp();
        }
        
        // Escape to close modals
        if (e.key === 'Escape') {
            closeAllModals();
        }
    }
    
    function navigateToNextQuestion() {
        const current = SystemState.examProgress.currentQuestion || 0;
        const totalQuestions = document.querySelectorAll('.question-card').length;
        
        if (current < totalQuestions - 1) {
            scrollToQuestion(current + 1);
        }
    }
    
    function navigateToPreviousQuestion() {
        const current = SystemState.examProgress.currentQuestion || 0;
        
        if (current > 0) {
            scrollToQuestion(current - 1);
        }
    }
    
    function toggleCurrentQuestionMark() {
        const current = SystemState.examProgress.currentQuestion || 0;
        const questionId = `question-${current + 1}`;
        const markBtn = document.querySelector(`.mark-question-btn[data-question-id="${questionId}"]`);
        
        if (markBtn) {
            markBtn.click();
        }
    }
    
    function showKeyboardShortcutsHelp() {
        const shortcuts = document.querySelector('.keyboard-shortcuts') || createShortcutsHelp();
        showModal('keyboardShortcutsModal');
    }
    
    function createShortcutsHelp() {
        const modal = document.createElement('div');
        modal.id = 'keyboardShortcutsModal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-overlay"></div>
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Keyboard Shortcuts</h5>
                        <button type="button" class="btn-close" data-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="shortcuts-list">
                            <div class="shortcut-item">
                                <kbd>←</kbd> or <kbd>P</kbd>
                                <span>Previous Question</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>→</kbd> or <kbd>N</kbd>
                                <span>Next Question</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>M</kbd>
                                <span>Mark Question</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>Ctrl+S</kbd>
                                <span>Save Progress</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>Ctrl+P</kbd>
                                <span>Print</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>Esc</kbd>
                                <span>Close Modal</span>
                            </div>
                            <div class="shortcut-item">
                                <kbd>?</kbd>
                                <span>Show Help</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        return modal;
    }
    
    // ===========================================
    // Print Functionality
    // ===========================================
    function handlePrint() {
        const printContent = document.querySelector('.printable-area') || document.body;
        const originalContent = document.body.innerHTML;
        
        // Create print window
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print - ${document.title}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .no-print { display: none; }
                    .print-only { display: block; }
                    @page { margin: 0.5in; }
                    @media print {
                        a { color: black; text-decoration: none; }
                        .page-break { page-break-before: always; }
                    }
                </style>
            </head>
            <body>
                ${printContent.innerHTML}
                <div class="print-only">
                    <hr>
                    <small>Printed from Exam Management System on ${new Date().toLocaleString()}</small>
                </div>
            </body>
            </html>
        `);
        
        printWindow.document.close();
        printWindow.focus();
        
        // Wait for content to load
        printWindow.onload = function() {
            printWindow.print();
            printWindow.close();
        };
    }
    
    // ===========================================
    // Full Screen Mode
    // ===========================================
    function initializeFullScreenMode() {
        const fullscreenBtn = document.getElementById('fullscreen-btn');
        if (fullscreenBtn) {
            fullscreenBtn.addEventListener('click', toggleFullScreen);
        }
        
        // Handle fullscreen change
        document.addEventListener('fullscreenchange', updateFullScreenButton);
        document.addEventListener('webkitfullscreenchange', updateFullScreenButton);
        document.addEventListener('mozfullscreenchange', updateFullScreenButton);
        document.addEventListener('MSFullscreenChange', updateFullScreenButton);
    }
    
    function toggleFullScreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.error(`Error attempting to enable fullscreen: ${err.message}`);
            });
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    }
    
    function updateFullScreenButton() {
        const fullscreenBtn = document.getElementById('fullscreen-btn');
        if (fullscreenBtn) {
            const isFullscreen = document.fullscreenElement || 
                                document.webkitFullscreenElement || 
                                document.mozFullScreenElement || 
                                document.msFullscreenElement;
            
            if (isFullscreen) {
                fullscreenBtn.innerHTML = '<i class="bi bi-fullscreen-exit"></i>';
                fullscreenBtn.title = 'Exit Full Screen';
            } else {
                fullscreenBtn.innerHTML = '<i class="bi bi-fullscreen"></i>';
                fullscreenBtn.title = 'Enter Full Screen';
            }
        }
    }
    
    // ===========================================
    // Real-time Updates
    // ===========================================
    function initializeRealTimeUpdates() {
        // Only initialize if WebSocket is supported
        if ('WebSocket' in window) {
            connectWebSocket();
        }
    }
    
    function connectWebSocket() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/updates/`;
        
        try {
            const socket = new WebSocket(wsUrl);
            
            socket.onopen = function() {
                console.log('WebSocket connected');
                // Subscribe to updates
                socket.send(JSON.stringify({
                    type: 'subscribe',
                    channels: ['notifications', 'exam_updates']
                }));
            };
            
            socket.onmessage = function(event) {
                const data = JSON.parse(event.data);
                handleWebSocketMessage(data);
            };
            
            socket.onclose = function() {
                console.log('WebSocket disconnected');
                // Try to reconnect after delay
                setTimeout(connectWebSocket, 5000);
            };
            
            socket.onerror = function(error) {
                console.error('WebSocket error:', error);
            };
            
            SystemState.websocket = socket;
        } catch (error) {
            console.error('Failed to connect WebSocket:', error);
        }
    }
    
    function handleWebSocketMessage(data) {
        switch (data.type) {
            case 'notification':
                showNotification(data.message, data.level, data.duration);
                break;
                
            case 'exam_update':
                if (SystemState.currentExam === data.exam_id) {
                    handleExamUpdate(data);
                }
                break;
                
            case 'new_message':
                showNewMessageNotification(data);
                break;
        }
    }
    
    function handleExamUpdate(data) {
        switch (data.action) {
            case 'extended':
                showNotification('Exam time has been extended', 'info');
                // Update timer
                if (SystemState.examTimer) {
                    clearInterval(SystemState.examTimer);
                    initializeExamTimer(document.getElementById('exam-timer'));
                }
                break;
                
            case 'paused':
                showNotification('Exam has been paused by instructor', 'warning');
                // Pause timer
                if (SystemState.examTimer) {
                    clearInterval(SystemState.examTimer);
                }
                break;
                
            case 'resumed':
                showNotification('Exam has been resumed', 'success');
                // Resume timer
                if (SystemState.examTimer) {
                    initializeExamTimer(document.getElementById('exam-timer'));
                }
                break;
        }
    }
    
    // ===========================================
    // Helper Functions
    // ===========================================
    function getCSRFToken() {
        return document.querySelector('[name=csrfmiddlewaretoken]')?.value || '';
    }
    
    function showLoading(element) {
        element.classList.add('loading');
        element.disabled = true;
    }
    
    function hideLoading(element) {
        element.classList.remove('loading');
        element.disabled = false;
    }
    
    function initTooltips() {
        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
        tooltipTriggerList.map(function (tooltipTriggerEl) {
            return new bootstrap.Tooltip(tooltipTriggerEl);
        });
    }
    
    function initPopovers() {
        const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'));
        popoverTriggerList.map(function (popoverTriggerEl) {
            return new bootstrap.Popover(popoverTriggerEl);
        });
    }
    
    function initCSRF() {
        // Set up AJAX CSRF token
        const csrftoken = getCSRFToken();
        
        function csrfSafeMethod(method) {
            // These HTTP methods do not require CSRF protection
            return (/^(GET|HEAD|OPTIONS|TRACE)$/.test(method));
        }
        
        $.ajaxSetup({
            beforeSend: function(xhr, settings) {
                if (!csrfSafeMethod(settings.type) && !this.crossDomain) {
                    xhr.setRequestHeader("X-CSRFToken", csrftoken);
                }
            }
        });
    }
    
    function handleFormSubmit(e) {
        const form = e.target;
        
        // Validate form
        if (!validateForm(form)) {
            e.preventDefault();
            return false;
        }
        
        // Show loading state
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
            showLoading(submitBtn);
        }
        
        // Handle async forms
        if (form.classList.contains('ajax-form')) {
            e.preventDefault();
            submitFormAsync(form);
        }
        
        return true;
    }
    
    function validateForm(form) {
        let isValid = true;
        
        // Validate all required fields
        form.querySelectorAll('[required]').forEach(field => {
            if (!validateField({ target: field })) {
                isValid = false;
            }
        });
        
        return isValid;
    }
    
    function submitFormAsync(form) {
        const formData = new FormData(form);
        
        fetch(form.action, {
            method: form.method,
            body: formData,
            headers: {
                'X-CSRFToken': getCSRFToken()
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Handle success
                if (data.redirect) {
                    window.location.href = data.redirect;
                } else {
                    showNotification(data.message || 'Success!', 'success');
                    form.reset();
                }
            } else {
                // Handle errors
                showNotification(data.message || 'An error occurred', 'danger');
                
                // Show field errors
                if (data.errors) {
                    Object.keys(data.errors).forEach(fieldName => {
                        const field = form.querySelector(`[name="${fieldName}"]`);
                        if (field) {
                            updateFieldState(field, false, data.errors[fieldName]);
                        }
                    });
                }
            }
        })
        .catch(error => {
            console.error('Form submission error:', error);
            showNotification('Network error. Please try again.', 'danger');
        })
        .finally(() => {
            // Hide loading
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) {
                hideLoading(submitBtn);
            }
        });
    }
    
    function handleAutoSave() {
        SystemState.unsavedChanges = true;
    }
    
    function handleBeforeUnload(e) {
        if (SystemState.unsavedChanges) {
            e.preventDefault();
            e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        }
    }
    
    // ===========================================
    // Export public API
    // ===========================================
    window.ExamSystem = {
        showNotification,
        showModal,
        closeModal,
        formatDate,
        saveExamProgress,
        toggleFullScreen,
        handlePrint,
        SystemState,
        SystemConfig
    };
    
    // Global error handler
    window.onerror = function(message, source, lineno, colno, error) {
        console.error('Global error:', { message, source, lineno, colno, error });
        
        // Don't show error in production
        if (!SystemConfig.DEBUG_MODE) return;
        
        showNotification(`Error: ${message}`, 'danger', 5000);
    };
    
})();