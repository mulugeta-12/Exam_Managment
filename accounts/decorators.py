from functools import wraps  # ADD THIS IMPORT!
from django.shortcuts import redirect
from django.contrib import messages  # MOVE THIS TO TOP

def teacher_required(function=None):
    def decorator(view_func):
        @wraps(view_func)  # NOW wraps IS DEFINED
        def _wrapped_view(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return redirect('login')
            
            # Check if user is a teacher
            if not hasattr(request.user, 'user_type') or request.user.user_type != 'teacher':
                messages.error(request, 'Only teachers can access this page.')
                return redirect('home')
            
            # Create teacher profile if it doesn't exist
            if not hasattr(request.user, 'teacher'):
                from accounts.models import Teacher
                teacher, created = Teacher.objects.get_or_create(
                    user=request.user,
                    defaults={'teacher_id': f"TCH{request.user.id:04d}"}
                )
                if created:
                    messages.info(request, 'Teacher profile has been created for you.')
            
            return view_func(request, *args, **kwargs)
        return _wrapped_view
    
    if function:
        return decorator(function)
    return decorator

def student_required(function=None):
    def decorator(view_func):
        @wraps(view_func)  # NOW wraps IS DEFINED
        def _wrapped_view(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return redirect('login')
            
            # Check if user is a student
            if not hasattr(request.user, 'user_type') or request.user.user_type != 'student':
                messages.error(request, 'Only students can access this page.')
                return redirect('home')
            
            # Create student profile if it doesn't exist
            if not hasattr(request.user, 'student'):
                from accounts.models import Student
                student, created = Student.objects.get_or_create(
                    user=request.user,
                    defaults={'student_id': f"STU{request.user.id:04d}"}
                )
                if created:
                    messages.info(request, 'Student profile has been created for you.')
            
            return view_func(request, *args, **kwargs)
        return _wrapped_view
    
    if function:
        return decorator(function)
    return decorator