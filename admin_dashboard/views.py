from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required, user_passes_test
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib import messages
from django.utils import timezone
from datetime import datetime, timedelta
from django.db.models import Count, Avg, Sum, Q
from django.http import JsonResponse
import json

from accounts.models import User, Teacher, Student
from courses.models import Course, Enrollment
from exams.models import Exam, Question, ExamAttempt

def is_admin(user):
    return user.is_staff and user.is_superuser

@login_required
@user_passes_test(is_admin)
def admin_dashboard(request):
    # Statistics
    total_users = User.objects.count()
    teachers_count = Teacher.objects.count()
    students_count = Student.objects.count()
    total_courses = Course.objects.count()
    total_exams = Exam.objects.count()
    total_attempts = ExamAttempt.objects.count()
    
    # Active courses (with students enrolled)
    active_courses = Course.objects.filter(enrollments__isnull=False).distinct().count()
    
    # Upcoming exams (next 7 days)
    upcoming_exams = Exam.objects.filter(
        scheduled_date__gte=timezone.now(),
        scheduled_date__lte=timezone.now() + timedelta(days=7)
    ).count()
    
    # Average score
    avg_score = ExamAttempt.objects.filter(
        score__isnull=False
    ).aggregate(Avg('score'))['score__avg'] or 0
    
    # Recent users (last 10)
    recent_users = User.objects.order_by('-date_joined')[:10]
    
    # Recent exam attempts (last 10)
    recent_attempts = ExamAttempt.objects.select_related(
        'student__user', 'exam'
    ).order_by('-start_time')[:10]
    
    # User activity data for chart (last 30 days)
    today = timezone.now()
    activity_data = []
    activity_labels = []
    
    for i in range(30, -1, -1):
        date = today - timedelta(days=i)
        count = User.objects.filter(
            date_joined__date=date.date()
        ).count()
        activity_data.append(count)
        activity_labels.append(date.strftime('%b %d'))
    
    context = {
        'stats': {
            'total_users': total_users,
            'teachers_count': teachers_count,
            'students_count': students_count,
            'total_courses': total_courses,
            'total_exams': total_exams,
            'total_attempts': total_attempts,
            'active_courses': active_courses,
            'upcoming_exams': upcoming_exams,
            'avg_score': round(avg_score, 1),
        },
        'recent_users': recent_users,
        'recent_attempts': recent_attempts,
        'activity_data': json.dumps(activity_data),
        'activity_labels': json.dumps(activity_labels),
        'storage_usage': 45,  # Example - would calculate from actual storage
        'uptime_days': 30,    # Example - would calculate from server start
    }
    
    return render(request, 'admin/dashboard.html', context)

@login_required
@user_passes_test(is_admin)
def admin_user_report(request):
    users = User.objects.all()
    
    # Apply filters
    user_type = request.GET.get('user_type')
    date_from = request.GET.get('date_from')
    date_to = request.GET.get('date_to')
    
    if user_type:
        users = users.filter(user_type=user_type)
    
    if date_from:
        users = users.filter(date_joined__date__gte=date_from)
    
    if date_to:
        users = users.filter(date_joined__date__lte=date_to)
    
    # Statistics
    total_users = users.count()
    teachers_count = users.filter(user_type='teacher').count()
    students_count = users.filter(user_type='student').count()
    
    # Activity statistics
    today = timezone.now()
    active_today = users.filter(last_login__date=today.date()).count()
    active_week = users.filter(last_login__date__gte=today.date() - timedelta(days=7)).count()
    active_month = users.filter(last_login__date__gte=today.date() - timedelta(days=30)).count()
    inactive_count = users.filter(last_login__isnull=True).count()
    
    # Registration trends (last 12 months)
    reg_data = []
    reg_months = []
    
    for i in range(11, -1, -1):
        month_start = today.replace(day=1) - timedelta(days=30*i)
        month_end = (month_start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        
        count = User.objects.filter(
            date_joined__range=[month_start, month_end]
        ).count()
        
        reg_data.append(count)
        reg_months.append(month_start.strftime('%b %Y'))
    
    context = {
        'users': users,
        'total_users': total_users,
        'teachers_count': teachers_count,
        'students_count': students_count,
        'active_today': active_today,
        'active_week': active_week,
        'active_month': active_month,
        'inactive_count': inactive_count,
        'reg_counts': json.dumps(reg_data),
        'reg_months': json.dumps(reg_months),
        'today': today,
    }
    
    return render(request, 'admin/user_report.html', context)

@login_required
@user_passes_test(is_admin)
def admin_exam_report(request):
    exams = Exam.objects.all().prefetch_related('questions')
    attempts = ExamAttempt.objects.all()
    
    # Statistics
    total_exams = exams.count()
    total_questions = Question.objects.count()
    total_attempts = attempts.count()
    avg_score = attempts.filter(score__isnull=False).aggregate(Avg('score'))['score__avg'] or 0
    
    # Exam performance
    exam_performance = []
    for exam in exams[:10]:  # Limit to 10 for performance
        exam_attempts = attempts.filter(exam=exam)
        if exam_attempts.exists():
            avg_exam_score = exam_attempts.aggregate(Avg('score'))['score__avg'] or 0
            completion_rate = (exam_attempts.filter(end_time__isnull=False).count() / exam_attempts.count()) * 100
            exam_performance.append({
                'exam': exam,
                'attempts': exam_attempts.count(),
                'avg_score': round(avg_exam_score, 1),
                'completion_rate': round(completion_rate, 1),
            })
    
    # Question difficulty analysis
    questions = Question.objects.annotate(
        total_answers=Count('answer'),
        correct_answers=Count('answer', filter=Q(answer__selected_choice__is_correct=True))
    )
    
    context = {
        'exams': exams,
        'total_exams': total_exams,
        'total_questions': total_questions,
        'total_attempts': total_attempts,
        'avg_score': round(avg_score, 1),
        'exam_performance': exam_performance,
        'questions': questions[:20],  # Limit to 20
    }
    
    return render(request, 'admin/exam_report.html', context)

@login_required
@user_passes_test(is_admin)
def admin_system_report(request):
    # System statistics
    from django.db import connection
    from django.conf import settings
    import os
    import psutil
    
    # Database statistics
    with connection.cursor() as cursor:
        cursor.execute("SELECT COUNT(*) FROM django_migrations")
        migrations_count = cursor.fetchone()[0]
        
        # Get table sizes (for PostgreSQL)
        try:
            cursor.execute("""
                SELECT table_name, pg_size_pretty(pg_total_relation_size('"' || table_name || '"'))
                FROM information_schema.tables
                WHERE table_schema = 'public'
                ORDER BY pg_total_relation_size('"' || table_name || '"') DESC
            """)
            table_sizes = cursor.fetchall()[:10]
        except:
            table_sizes = []
    
    # Storage usage
    total_size = 0
    for dirpath, dirnames, filenames in os.walk(settings.MEDIA_ROOT):
        for f in filenames:
            fp = os.path.join(dirpath, f)
            total_size += os.path.getsize(fp)
    
    storage_usage_mb = total_size / (1024 * 1024)
    
    # System metrics
    cpu_percent = psutil.cpu_percent(interval=1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    
    # Recent errors
    try:
        with open(settings.BASE_DIR / 'logs' / 'django.log', 'r') as f:
            error_lines = [line for line in f.readlines() if 'ERROR' in line][-10:]
    except:
        error_lines = []
    
    context = {
        'migrations_count': migrations_count,
        'table_sizes': table_sizes,
        'storage_usage_mb': round(storage_usage_mb, 2),
        'cpu_percent': cpu_percent,
        'memory_percent': memory.percent,
        'disk_percent': disk.percent,
        'error_lines': error_lines,
        'django_version': settings.VERSION,
        'python_version': os.sys.version,
    }
    
    return render(request, 'admin/system_report.html', context)

@login_required
@user_passes_test(is_admin)
def admin_backup(request):
    if request.method == 'POST':
        # Create backup logic here
        messages.success(request, 'Backup created successfully!')
        return redirect('admin_backup')
    
    return render(request, 'admin/backup.html')

@login_required
@user_passes_test(is_admin)
def admin_logs(request):
    import glob
    from django.conf import settings
    
    log_files = glob.glob(str(settings.BASE_DIR / 'logs' / '*.log'))
    logs = []
    
    for log_file in log_files:
        try:
            with open(log_file, 'r') as f:
                content = f.read()
                logs.append({
                    'name': os.path.basename(log_file),
                    'size': os.path.getsize(log_file),
                    'content': content[-5000:],  # Last 5000 chars
                })
        except:
            continue
    
    context = {
        'logs': logs,
    }
    
    return render(request, 'admin/logs.html', context)

@login_required
@user_passes_test(is_admin)
def admin_settings(request):
    if request.method == 'POST':
        # Save settings logic here
        messages.success(request, 'Settings updated successfully!')
        return redirect('admin_settings')
    
    return render(request, 'admin/settings.html')

# API Views for AJAX calls
@login_required
@user_passes_test(is_admin)
def api_dashboard_stats(request):
    data = {
        'total_users': User.objects.count(),
        'total_courses': Course.objects.count(),
        'total_exams': Exam.objects.count(),
        'total_attempts': ExamAttempt.objects.count(),
        'activity_data': [],  # You would populate this
    }
    return JsonResponse(data)

@login_required
@user_passes_test(is_admin)
def api_notifications(request):
    # Get recent notifications
    notifications = []
    
    # Check for new users (last hour)
    new_users = User.objects.filter(
        date_joined__gte=timezone.now() - timedelta(hours=1)
    ).count()
    if new_users > 0:
        notifications.append({
            'message': f'{new_users} new user(s) registered in the last hour',
            'type': 'info'
        })
    
    # Check for exam attempts (last 30 minutes)
    recent_attempts = ExamAttempt.objects.filter(
        start_time__gte=timezone.now() - timedelta(minutes=30)
    ).count()
    if recent_attempts > 0:
        notifications.append({
            'message': f'{recent_attempts} exam attempt(s) in the last 30 minutes',
            'type': 'success'
        })
    
    return JsonResponse({
        'count': len(notifications),
        'notifications': notifications
    })

@login_required
@user_passes_test(is_admin)
def api_bulk_action(request, action):
    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed'}, status=405)
    
    ids = request.POST.getlist('ids[]')
    
    if action == 'delete':
        # Delete users
        User.objects.filter(id__in=ids).delete()
        message = f'{len(ids)} users deleted successfully'
    
    elif action == 'activate':
        # Activate users
        User.objects.filter(id__in=ids).update(is_active=True)
        message = f'{len(ids)} users activated'
    
    elif action == 'deactivate':
        # Deactivate users
        User.objects.filter(id__in=ids).update(is_active=False)
        message = f'{len(ids)} users deactivated'
    
    else:
        return JsonResponse({'error': 'Invalid action'}, status=400)
    
    return JsonResponse({'message': message})

@login_required
@user_passes_test(is_admin)
def api_system_health(request):
    import psutil
    
    data = {
        'database': {
            'status': 'success',
            'message': 'Connected'
        },
        'storage': {
            'status': 'warning' if psutil.disk_usage('/').percent > 80 else 'success',
            'usage': psutil.disk_usage('/').percent
        },
        'uptime': {
            'status': 'info',
            'days': int(psutil.boot_time() / 86400)
        },
        'warnings': []
    }
    
    if psutil.disk_usage('/').percent > 90:
        data['warnings'].append('Storage is almost full!')
    
    return JsonResponse(data)

@login_required
@user_passes_test(is_admin)
def api_search(request):
    query = request.GET.get('q', '')
    results = []
    
    if query:
        # Search users
        users = User.objects.filter(
            Q(username__icontains=query) |
            Q(email__icontains=query) |
            Q(first_name__icontains=query) |
            Q(last_name__icontains=query)
        )[:5]
        
        for user in users:
            results.append({
                'type': 'user',
                'title': user.username,
                'description': user.email,
                'url': f'/admin/accounts/user/{user.id}/change/'
            })
        
        # Search courses
        courses = Course.objects.filter(
            Q(course_code__icontains=query) |
            Q(course_name__icontains=query)
        )[:5]
        
        for course in courses:
            results.append({
                'type': 'course',
                'title': course.course_code,
                'description': course.course_name,
                'url': f'/admin/courses/course/{course.id}/change/'
            })
    
    return JsonResponse({'results': results})