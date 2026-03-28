from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from .models import Course, Enrollment
from accounts.decorators import student_required
from django.utils import timezone

@login_required
def course_list(request):
    courses = Course.objects.all().prefetch_related('teachers')
    enrolled_courses = []
    
    if hasattr(request.user, 'student'):
        # Get enrolled courses through Enrollment model
        enrollments = Enrollment.objects.filter(student=request.user.student)
        enrolled_courses = [enrollment.course for enrollment in enrollments]
    
    # Get available courses (not enrolled)
    available_courses = [course for course in courses if course not in enrolled_courses]
    
    return render(request, 'courses/course_list.html', {
        'available_courses': available_courses,
        'enrolled_courses': enrolled_courses,
    })

@login_required
def course_detail(request, course_id):
    course = get_object_or_404(Course, id=course_id)
    is_enrolled = False
    
    if hasattr(request.user, 'student'):
        is_enrolled = Enrollment.objects.filter(
            student=request.user.student, 
            course=course
        ).exists()
    
    # Get upcoming exams for this course
    from exams.models import Exam
    upcoming_exams = Exam.objects.filter(
        course=course,
        scheduled_date__gte=timezone.now()
    ).order_by('scheduled_date')[:5]
    
    # Get teachers for this course
    teachers = course.teachers.all()
    
    return render(request, 'courses/course_detail.html', {
        'course': course,
        'is_enrolled': is_enrolled,
        'upcoming_exams': upcoming_exams,
        'teachers': teachers,
    })

@login_required
@student_required
def enroll_course(request, course_id):
    course = get_object_or_404(Course, id=course_id)
    student = request.user.student
    
    # Check if already enrolled
    if Enrollment.objects.filter(student=student, course=course).exists():
        messages.warning(request, f'You are already enrolled in {course.course_name}.')
    else:
        Enrollment.objects.create(student=student, course=course)
        messages.success(request, f'Successfully enrolled in {course.course_name}.')
    
    return redirect('course_list')