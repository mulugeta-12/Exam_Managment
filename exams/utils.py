from django.utils import timezone
from datetime import timedelta
from .models import ExamAttempt

def check_exam_eligibility(student, exam):
    """
    Check if a student is eligible to take an exam
    """
    from courses.models import Enrollment
    
    # Check if student is enrolled in the course
    if not Enrollment.objects.filter(student=student, course=exam.course).exists():
        return False, "You must be enrolled in the course to take the exam."
    
    # Check if exam is published
    if not exam.is_published:
        return False, "This exam is not available yet."
    
    # Check if exam has started
    if exam.scheduled_date > timezone.now():
        return False, f"Exam will be available on {exam.scheduled_date.strftime('%Y-%m-%d %H:%M')}"
    
    # Check if already attempted
    attempt = ExamAttempt.objects.filter(student=student, exam=exam).first()
    if attempt and attempt.end_time:
        return False, "You have already completed this exam."
    
    return True, ""

def calculate_score(attempt):
    """Calculate score for an exam attempt"""
    total_points_possible = 0
    total_points_earned = 0
    
    # Get all answers for this attempt
    answers = Answer.objects.filter(attempt=attempt).select_related('question', 'selected_choice')
    
    for answer in answers:
        question = answer.question
        total_points_possible += question.points
        
        # Check answer correctness
        if question.question_type == 'multiple_choice':
            if answer.selected_choice and answer.selected_choice.is_correct:
                total_points_earned += question.points
                answer.is_correct = True
                answer.points_earned = question.points
                answer.save()
        
        elif question.question_type == 'true_false':
            # For True/False, you need to store correct answer in Question
            # Temporary: Assume first attempt is correct (for testing)
            answer.is_correct = True  # Change this based on actual correct answer
            answer.points_earned = question.points
            total_points_earned += question.points
            answer.save()
        
        elif question.question_type == 'short_answer':
            # Short answers need manual grading
            answer.is_correct = False  # Default to False for manual grading
            answer.save()
    
    # Calculate percentage
    if total_points_possible > 0:
        score_percentage = (total_points_earned / total_points_possible) * 100
    else:
        score_percentage = 0
    
    return score_percentage