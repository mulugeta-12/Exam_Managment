from django.contrib import admin
from django.urls import path, include
from django.contrib.auth import views as auth_views
from accounts import views as account_views
from admin_dashboard import views as admin_views  # Imported as admin_views
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    # Django's built-in admin (accessible at /admin/)
    path('django-admin/', admin.site.urls),
    
    # Your custom admin dashboard (accessible at /admin-dashboard/)
    path('admin-dashboard/', admin_views.admin_dashboard, name='admin_dashboard'),  # Changed: myadmin_views → admin_views
    path('admin-dashboard/user-report/', admin_views.admin_user_report, name='admin_user_report'),  # Changed
    path('admin-dashboard/exam-report/', admin_views.admin_exam_report, name='admin_exam_report'),  # Changed
    path('admin-dashboard/system-report/', admin_views.admin_system_report, name='admin_system_report'),  # Changed
    path('admin-dashboard/backup/', admin_views.admin_backup, name='admin_backup'),  # Changed
    path('admin-dashboard/logs/', admin_views.admin_logs, name='admin_logs'),  # Changed
    path('admin-dashboard/settings/', admin_views.admin_settings, name='admin_settings'),  # Changed
    
    # Admin API endpoints
    path('admin/api/dashboard/stats/', admin_views.api_dashboard_stats, name='api_dashboard_stats'),  # Changed
    path('admin/api/notifications/', admin_views.api_notifications, name='api_notifications'),  # Changed
    path('admin/api/bulk/<str:action>/', admin_views.api_bulk_action, name='api_bulk_action'),  # Changed
    path('admin/api/system/health/', admin_views.api_system_health, name='api_system_health'),  # Changed
    path('admin/api/search/', admin_views.api_search, name='api_search'),  # Changed
    
    # Main app URLs
    path('', account_views.home, name='home'),
    path('accounts/', include('accounts.urls')),
    path('courses/', include('courses.urls')),
    path('exams/', include('exams.urls')),
    path('login/', auth_views.LoginView.as_view(template_name='accounts/login.html'), name='login'),
    path('logout/', auth_views.LogoutView.as_view(next_page='home'), name='logout'),
    path('exams/', include('exams.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)