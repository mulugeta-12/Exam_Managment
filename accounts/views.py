from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from .forms import UserRegistrationForm
from .models import Teacher, Student
from .decorators import teacher_required, student_required
from courses.models import Course, Enrollment
from exams.models import Exam, ExamAttempt
from django.views.decorators.http import require_http_methods

def home(request):
    return render(request, 'home.html')
def register(request):
    if request.method == 'POST':
        form = UserRegistrationForm(request.POST)
        if form.is_valid():
            try:
                # DEBUG: Print form data
                print(f"DEBUG: Form data - username: {form.cleaned_data['username']}, "
                      f"email: {form.cleaned_data['email']}, "
                      f"user_type: {form.cleaned_data['user_type']}")
                
                # Save the user (this also sets user_type now)
                user = form.save()
                print(f"DEBUG: User created - ID: {user.id}, Type: {user.user_type}")
                
                # Create profile based on user_type
                if user.user_type == 'teacher':
                    print(f"DEBUG: Creating teacher profile for user {user.id}")
                    teacher, created = Teacher.objects.get_or_create(user=user)
                    if created:
                        messages.success(request, 'Teacher account created successfully!')
                    else:
                        messages.info(request, 'Teacher profile already exists.')
                    
                    login(request, user)
                    return redirect('teacher_dashboard')
                    
                elif user.user_type == 'student':
                    print(f"DEBUG: Creating student profile for user {user.id}")
                    student, created = Student.objects.get_or_create(user=user)
                    if created:
                        messages.success(request, 'Student account created successfully!')
                    else:
                        messages.info(request, 'Student profile already exists.')
                    
                    login(request, user)
                    return redirect('student_dashboard')
                    
                else:
                    messages.error(request, 'Invalid user type selected.')
                    return render(request, 'accounts/register.html', {'form': form})
                    
            except Exception as e:
                # Log detailed error
                import traceback
                error_details = traceback.format_exc()
                print(f"REGISTRATION ERROR: {e}\n{error_details}")
                
                # User-friendly error message
                messages.error(request, f'Registration failed: {str(e)}. Please try again.')
                
                # If user was created but profile failed, delete the user
                if 'user' in locals():
                    try:
                        user.delete()
                        print(f"DEBUG: Deleted user {user.id} due to error")
                    except:
                        pass
                
                return render(request, 'accounts/register.html', {'form': form})
        else:
            # Form has errors
            print(f"DEBUG: Form errors: {form.errors}")
            messages.error(request, 'Please correct the errors below.')
    else:
        form = UserRegistrationForm()
    
    return render(request, 'accounts/register.html', {'form': form})
@require_http_methods(["GET", "POST"])
def custom_logout(request):
    logout(request)
    messages.success(request, 'You have been successfully logged out.')
    return redirect('register')  # Change to 'register' to redirect to registration page

@login_required
@teacher_required
def teacher_dashboard(request):
    # FIX: Change from teacher to teacher_profile
    teacher = request.user.teacher_profile  # ← Changed from 'teacher'
    
    courses = teacher.courses_teaching.all()
    
    # Get some stats for the dashboard
    total_students = 0
    total_exams = 0
    for course in courses:
        total_students += course.enrollments.count()
        total_exams += course.exam_set.count()
    
    # Get recent exams
    recent_exams = Exam.objects.filter(course__in=courses).order_by('-created_at')[:5]
    
    return render(request, 'accounts/teacher_dashboard.html', {
        'teacher': teacher,
        'courses': courses,
        'total_students': total_students,
        'total_exams': total_exams,
        'recent_exams': recent_exams,
    })

@login_required
@teacher_required
def teacher_course_students(request, course_id):
    teacher = request.user.teacher
    course = get_object_or_404(Course, id=course_id)
    
    # Check if teacher teaches this course
    if course not in teacher.courses_teaching.all():
        messages.error(request, 'You can only view students for your own courses.')
        return redirect('teacher_dashboard')
    
    # Get enrolled students with enrollment date
    enrollments = Enrollment.objects.filter(course=course).select_related('student', 'student__user')
    
    # Precompute student statistics
    student_stats = []
    for enrollment in enrollments:
        student = enrollment.student
        # Get exam attempts for this student in this course
        student_exam_attempts = ExamAttempt.objects.filter(
            student=student, 
            exam__course=course
        ).order_by('-start_time')
        
        exam_count = student_exam_attempts.count()
        avg_score = None
        
        if exam_count > 0:
            # Calculate average score
            total_score = 0
            valid_attempts = 0
            for attempt in student_exam_attempts:
                if attempt.score is not None:
                    total_score += attempt.score
                    valid_attempts += 1
            
            if valid_attempts > 0:
                avg_score = total_score / valid_attempts
        
        student_stats.append({
            'enrollment': enrollment,
            'student': student,
            'exam_count': exam_count,
            'avg_score': avg_score,
            'latest_attempt': student_exam_attempts.first() if student_exam_attempts.exists() else None,
            'total_attempts': student_exam_attempts.count(),
        })
    
    return render(request, 'accounts/teacher_course_students.html', {
        'teacher': teacher,
        'course': course,
        'student_stats': student_stats,
    })

@login_required
@student_required
def student_dashboard(request):
    # FIX: Use student_profile instead of student
    student = request.user.student_profile  # ← Change this line
    
    # Get enrolled courses through Enrollment model
    enrollments = Enrollment.objects.filter(student=student).select_related('course')
    enrolled_courses = [enrollment.course for enrollment in enrollments]
    
    # Get upcoming exams
    from django.utils import timezone
    upcoming_exams = Exam.objects.filter(
        course__in=enrolled_courses,
        scheduled_date__gte=timezone.now()
    ).order_by('scheduled_date')[:5]
    
    # Get recent exam attempts
    recent_attempts = ExamAttempt.objects.filter(
        student=student
    ).select_related('exam').order_by('-start_time')[:5]
    
    return render(request, 'accounts/student_dashboard.html', {
        'student': student,
        'enrolled_courses': enrolled_courses,
        'upcoming_exams': upcoming_exams,
        'recent_attempts': recent_attempts,
    })

@login_required
@teacher_required
def teacher_course_results(request, course_id):
    teacher = request.user.teacher
    course = get_object_or_404(Course, id=course_id)
    
    # Check if teacher teaches this course
    if course not in teacher.courses_teaching.all():
        messages.error(request, 'You can only view results for your own courses.')
        return redirect('teacher_dashboard')
    
    # Get all exam attempts for this course with related data
    exam_attempts = ExamAttempt.objects.filter(
        exam__course=course
    ).select_related('student', 'student__user', 'exam').order_by('-start_time')
    
    # Calculate grades and statistics
    results_data = []
    student_grades = {}
    
    for attempt in exam_attempts:
        student = attempt.student
        exam = attempt.exam
        
        # Calculate grade based on score
        if attempt.score is not None:
            if attempt.score >= 90:
                grade = 'A'
            elif attempt.score >= 80:
                grade = 'B'
            elif attempt.score >= 70:
                grade = 'C'
            elif attempt.score >= 60:
                grade = 'D'
            else:
                grade = 'F'
        else:
            grade = 'N/A'
        
        results_data.append({
            'student_name': student.user.get_full_name() or student.user.username,
            'student_id': student.student_id,
            'exam_title': exam.title,
            'score': attempt.score,
            'grade': grade,
            'attempt_date': attempt.start_time,
            'status': 'Completed' if attempt.end_time else 'In Progress',
            'duration_minutes': exam.duration_minutes,
        })
        
        # Track student grades for overall performance
        if student.student_id not in student_grades:
            student_grades[student.student_id] = {
                'student_name': student.user.get_full_name() or student.user.username,
                'attempts': 0,
                'total_score': 0,
                'grades': []
            }
        
        if attempt.score is not None:
            student_grades[student.student_id]['attempts'] += 1
            student_grades[student.student_id]['total_score'] += attempt.score
            student_grades[student.student_id]['grades'].append(grade)
    
    # Calculate overall statistics
    total_students = len(student_grades)
    completed_attempts = len([r for r in results_data if r['status'] == 'Completed'])
    average_score = None
    
    if completed_attempts > 0:
        total_score = sum([r['score'] for r in results_data if r['score'] is not None])
        average_score = total_score / completed_attempts
    
    # Convert student_grades to list for template
    student_performance = []
    for student_id, data in student_grades.items():
        if data['attempts'] > 0:
            avg_score = data['total_score'] / data['attempts']
            # Calculate overall grade
            if avg_score >= 90:
                overall_grade = 'A'
            elif avg_score >= 80:
                overall_grade = 'B'
            elif avg_score >= 70:
                overall_grade = 'C'
            elif avg_score >= 60:
                overall_grade = 'D'
            else:
                overall_grade = 'F'
        else:
            avg_score = 0
            overall_grade = 'N/A'
        
        student_performance.append({
            'student_id': student_id,
            'student_name': data['student_name'],
            'attempts': data['attempts'],
            'average_score': round(avg_score, 2),
            'overall_grade': overall_grade,
            'grades': data['grades']
        })
    
    return render(request, 'accounts/teacher_course_results.html', {
        'teacher': teacher,
        'course': course,
        'results_data': results_data,
        'student_performance': student_performance,
        'total_students': total_students,
        'completed_attempts': completed_attempts,
        'average_score': round(average_score, 2) if average_score else None,
        'total_exams': course.exam_set.count(),
    })