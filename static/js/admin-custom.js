// Admin Custom JavaScript

$(document).ready(function() {
    initializeAdminSystem();
});

function initializeAdminSystem() {
    // Initialize tooltips
    $('[data-bs-toggle="tooltip"]').tooltip();
    
    // Initialize popovers
    $('[data-bs-toggle="popover"]').popover();
    
    // Auto-dismiss alerts
    setTimeout(() => {
        $('.alert:not(.alert-permanent)').alert('close');
    }, 5000);
    
    // Sidebar toggle for mobile
    setupSidebarToggle();
    
    // Setup auto-refresh for dashboard
    setupAutoRefresh();
    
    // Setup real-time notifications
    setupRealTimeNotifications();
    
    // Setup bulk actions
    setupBulkActions();
    
    // Setup export functionality
    setupExportFeatures();
    
    // Setup system monitoring
    setupSystemMonitoring();
}

// Sidebar Toggle
function setupSidebarToggle() {
    const sidebar = $('#sidebar');
    const sidebarToggle = $('[data-bs-target="#sidebar"]');
    
    // Toggle sidebar on mobile
    sidebarToggle.on('click', function() {
        sidebar.toggleClass('show');
    });
    
    // Close sidebar when clicking outside on mobile
    $(document).on('click', function(event) {
        if ($(window).width() < 768) {
            if (!$(event.target).closest('#sidebar, [data-bs-target="#sidebar"]').length) {
                sidebar.removeClass('show');
            }
        }
    });
}

// Auto Refresh
function setupAutoRefresh() {
    if ($('#autoRefresh').is(':checked')) {
        setInterval(() => {
            refreshDashboard();
        }, 30000); // Refresh every 30 seconds
    }
}

function refreshDashboard() {
    $.ajax({
        url: '/admin/api/dashboard/stats/',
        method: 'GET',
        success: function(data) {
            updateDashboard(data);
            showNotification('Dashboard refreshed', 'info', 2000);
        },
        error: function() {
            showNotification('Failed to refresh dashboard', 'danger');
        }
    });
}

function updateDashboard(data) {
    // Update stats cards
    $('#totalUsers').text(data.total_users);
    $('#totalCourses').text(data.total_courses);
    $('#totalExams').text(data.total_exams);
    $('#totalAttempts').text(data.total_attempts);
    
    // Update charts if they exist
    if (window.userActivityChart) {
        userActivityChart.data.datasets[0].data = data.activity_data;
        userActivityChart.update();
    }
}

// Real-time Notifications
function setupRealTimeNotifications() {
    // Poll for new notifications every minute
    setInterval(fetchNotifications, 60000);
    fetchNotifications(); // Initial fetch
}

function fetchNotifications() {
    $.ajax({
        url: '/admin/api/notifications/',
        method: 'GET',
        success: function(data) {
            updateNotificationBadge(data.count);
            
            if (data.notifications.length > 0) {
                showNewNotifications(data.notifications);
            }
        }
    });
}

function updateNotificationBadge(count) {
    const badge = $('#notificationBadge');
    if (count > 0) {
        badge.text(count).show();
    } else {
        badge.hide();
    }
}

function showNewNotifications(notifications) {
    notifications.forEach(notification => {
        showNotification(notification.message, notification.type);
    });
}

// Bulk Actions
function setupBulkActions() {
    // Select all checkbox
    $('#selectAll').on('change', function() {
        const isChecked = $(this).is(':checked');
        $('.select-item').prop('checked', isChecked);
        updateBulkActions();
    });
    
    // Individual checkbox change
    $('.select-item').on('change', function() {
        updateBulkActions();
    });
    
    // Bulk action buttons
    $('#bulkDelete').on('click', function() {
        const selectedIds = getSelectedIds();
        if (selectedIds.length > 0) {
            performBulkAction('delete', selectedIds);
        }
    });
    
    $('#bulkActivate').on('click', function() {
        const selectedIds = getSelectedIds();
        if (selectedIds.length > 0) {
            performBulkAction('activate', selectedIds);
        }
    });
    
    $('#bulkDeactivate').on('click', function() {
        const selectedIds = getSelectedIds();
        if (selectedIds.length > 0) {
            performBulkAction('deactivate', selectedIds);
        }
    });
}

function getSelectedIds() {
    const selectedIds = [];
    $('.select-item:checked').each(function() {
        selectedIds.push($(this).val());
    });
    return selectedIds;
}

function updateBulkActions() {
    const selectedCount = $('.select-item:checked').length;
    const bulkActionButtons = $('.bulk-action-btn');
    
    if (selectedCount > 0) {
        bulkActionButtons.prop('disabled', false);
        $('#selectedCount').text(`${selectedCount} selected`);
    } else {
        bulkActionButtons.prop('disabled', true);
        $('#selectedCount').text('');
    }
}

function performBulkAction(action, ids) {
    if (!confirm(`Are you sure you want to ${action} ${ids.length} items?`)) {
        return;
    }
    
    $.ajax({
        url: `/admin/api/bulk/${action}/`,
        method: 'POST',
        data: {
            ids: ids,
            csrfmiddlewaretoken: getCSRFToken()
        },
        success: function(response) {
            showNotification(response.message, 'success');
            location.reload();
        },
        error: function() {
            showNotification('Failed to perform bulk action', 'danger');
        }
    });
}

// Export Features
function setupExportFeatures() {
    // CSV Export
    $('.export-csv').on('click', function() {
        const tableId = $(this).data('table');
        exportToCSV(tableId);
    });
    
    // PDF Export
    $('.export-pdf').on('click', function() {
        const tableId = $(this).data('table');
        exportToPDF(tableId);
    });
    
    // Excel Export
    $('.export-excel').on('click', function() {
        const tableId = $(this).data('table');
        exportToExcel(tableId);
    });
}

function exportToCSV(tableId) {
    const table = $(`#${tableId}`);
    const rows = table.find('tr');
    let csvContent = "data:text/csv;charset=utf-8,";
    
    rows.each(function() {
        const row = [];
        $(this).find('th, td').each(function() {
            let text = $(this).text().trim();
            text = text.replace(/,/g, ';');
            row.push(text);
        });
        csvContent += row.join(",") + "\n";
    });
    
    downloadFile(csvContent, 'export.csv');
}

function exportToExcel(tableId) {
    // Using CSV as simple Excel alternative
    exportToCSV(tableId);
}

function exportToPDF(tableId) {
    // In production, use jsPDF or make server-side PDF generation
    showNotification('PDF export would be implemented with jsPDF library', 'info');
}

function downloadFile(content, filename) {
    const encodedUri = encodeURI(content);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// System Monitoring
function setupSystemMonitoring() {
    // Monitor system health
    setInterval(checkSystemHealth, 60000); // Check every minute
    checkSystemHealth(); // Initial check
}

function checkSystemHealth() {
    $.ajax({
        url: '/admin/api/system/health/',
        method: 'GET',
        success: function(data) {
            updateSystemStatus(data);
        }
    });
}

function updateSystemStatus(data) {
    // Update status indicators
    $('#dbStatus').removeClass().addClass(`badge bg-${data.database.status}`);
    $('#dbStatus').text(data.database.status.toUpperCase());
    
    $('#storageStatus').removeClass().addClass(`badge bg-${data.storage.status}`);
    $('#storageStatus').text(`${data.storage.usage}%`);
    
    $('#uptimeStatus').removeClass().addClass(`badge bg-${data.uptime.status}`);
    $('#uptimeStatus').text(`${data.uptime.days}d`);
    
    // Show warnings if any
    if (data.warnings.length > 0) {
        data.warnings.forEach(warning => {
            showNotification(warning, 'warning');
        });
    }
}

// Utility Functions
function showNotification(message, type = 'info', duration = 5000) {
    // Remove existing notifications
    $('.notification-toast').remove();
    
    const toast = $(`
        <div class="toast notification-toast fade show" role="alert" 
             style="position: fixed; top: 20px; right: 20px; z-index: 9999;">
            <div class="toast-header bg-${type} text-white">
                <strong class="me-auto">
                    <i class="bi ${getNotificationIcon(type)}"></i> Notification
                </strong>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">
                ${message}
            </div>
        </div>
    `);
    
    $('body').append(toast);
    
    // Auto-dismiss
    if (duration > 0) {
        setTimeout(() => {
            toast.toast('hide');
        }, duration);
    }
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

function getCSRFToken() {
    return $('input[name="csrfmiddlewaretoken"]').val() || 
           $('meta[name="csrf-token"]').attr('content') ||
           document.cookie.match(/csrftoken=([^;]+)/)?.[1];
}

// Search functionality
function setupGlobalSearch() {
    $('#globalSearch').on('keyup', debounce(function() {
        const query = $(this).val();
        if (query.length >= 2) {
            performGlobalSearch(query);
        }
    }, 300));
}

function performGlobalSearch(query) {
    $.ajax({
        url: '/admin/api/search/',
        method: 'GET',
        data: { q: query },
        success: function(results) {
            displaySearchResults(results);
        }
    });
}

function displaySearchResults(results) {
    // Display results in a dropdown
    // Implementation depends on your design
}

// Debounce function for performance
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

// Export for global use
window.AdminSystem = {
    showNotification,
    refreshDashboard,
    exportToCSV,
    performBulkAction
};