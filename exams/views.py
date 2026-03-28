from django.shortcuts import render, get_object_or_404, redirect
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.utils import timezone
from django.db import models
from django.db.models import Avg, Count, Q
from django.http import JsonResponse

from .models import Exam, Question, Choice, ExamAttempt, Answer
from .forms import ExamForm, QuestionForm
from .utils import check_exam_eligibility
from courses.models import Course, Enrollment
from accounts.decorators import teacher_required, student_required


# =============== STUDENT VIEWS ===============

@login_required
def exam_list(request):
    """List all available exams for the user"""
    print(f"\n=== EXAM LIST VIEW CALLED ===")
    print(f"User: {request.user.username}")
    
    if hasattr(request.user, 'student'):
        student = request.user.student
        
        print(f"Student: {student.user.username}")
        
        # Get enrolled courses
        enrollments = Enrollment.objects.filter(student=student)
        enrolled_course_ids = enrollments.values_list('course_id', flat=True)
        
        print(f"Enrolled course IDs: {list(enrolled_course_ids)}")
        
        # Get current time
        now = timezone.now()
        print(f"Current time: {now}")
        
        # Get ALL exams for enrolled courses
        all_exams = Exam.objects.filter(
            course_id__in=enrolled_course_ids,
            is_published=True
        ).select_related('course')
        
        print(f"Total published exams found: {all_exams.count()}")
        
        # Separate by date and filter out exams without questions
        available_exams = []
        upcoming_exams = []
        
        for exam in all_exams:
            question_count = exam.questions.count()
            print(f"Exam {exam.id}: '{exam.title}' - {question_count} questions - Scheduled: {exam.scheduled_date}")
            
            if question_count > 0:  # Only include exams with questions
                if exam.scheduled_date <= now:
                    available_exams.append(exam)
                    print(f"  -> Added to AVAILABLE exams")
                else:
                    upcoming_exams.append(exam)
                    print(f"  -> Added to UPCOMING exams")
            else:
                print(f"  -> SKIPPED (no questions)")
        
        print(f"Final count - Available: {len(available_exams)}, Upcoming: {len(upcoming_exams)}")
        
        # Check attempts for debugging
        for exam in available_exams:
            attempt = ExamAttempt.objects.filter(student=student, exam=exam).first()
            if attempt:
                print(f"Attempt found for exam {exam.id}: Completed={attempt.end_time is not None}")
        
        return render(request, 'exams/exam_list_student.html', {
            'available_exams': available_exams,
            'upcoming_exams': upcoming_exams,
        })
    
    elif hasattr(request.user, 'teacher'):
        teacher = request.user.teacher
        courses = teacher.courses_teaching.all()
        
        exams = Exam.objects.filter(course__in=courses).order_by('-created_at')
        
        return render(request, 'exams/exam_list_teacher.html', {
            'exams': exams,
        })
    
    messages.error(request, 'You must be a student or teacher to view exams.')
    return redirect('home')


@login_required
@student_required
def start_exam(request, exam_id):
    """Start an exam (creates attempt)"""
    exam = get_object_or_404(Exam, id=exam_id)
    student = request.user.student
    
    # Check eligibility
    eligible, message = check_exam_eligibility(student, exam)
    if not eligible:
        messages.error(request, message)
        return redirect('exam_list')
    
    # Create or get attempt
    attempt, created = ExamAttempt.objects.get_or_create(
        student=student,
        exam=exam,
        defaults={'start_time': timezone.now()}
    )
    
    if created:
        messages.success(request, 'Exam started. Good luck!')
    else:
        messages.info(request, 'Resuming previous attempt.')
    
    return redirect('take_exam', exam_id=exam_id)


@login_required
@student_required
def take_exam(request, exam_id):
    """Student takes an exam"""
    exam = get_object_or_404(Exam, id=exam_id)
    student = request.user.student
    
    # Check eligibility
    eligible, message = check_exam_eligibility(student, exam)
    if not eligible:
        messages.error(request, message)
        return redirect('student_dashboard')
    
    # Get or create attempt
    attempt, created = ExamAttempt.objects.get_or_create(
        student=student,
        exam=exam,
        defaults={'start_time': timezone.now()}
    )
    
    if request.method == 'POST':
        print("=" * 50)
        print("EXAM SUBMISSION STARTED")
        print(f"Student: {student.user.username}")
        print(f"Exam: {exam.title}")
        
        # Clear previous answers for this attempt
        Answer.objects.filter(attempt=attempt).delete()
        print("Cleared previous answers")
        
        total_questions = exam.questions.count()
        correct_answers = 0
        
        # Process each question
        for question in exam.questions.all():
            field_name = f'question_{question.id}'
            answer_value = request.POST.get(field_name)
            
            if answer_value and answer_value.strip():
                print(f"\nQuestion {question.id}: {question.question_text[:50]}...")
                print(f"Answer value: {answer_value}")
                
                # Save the answer
                if question.question_type == 'multiple_choice':
                    try:
                        selected_choice = Choice.objects.get(id=int(answer_value))
                        answer = Answer.objects.create(
                            attempt=attempt,
                            question=question,
                            selected_choice=selected_choice
                        )
                        print(f"Saved MC answer: {selected_choice.choice_text}")
                        
                        # Check if correct
                        if selected_choice.is_correct:
                            correct_answers += 1
                            answer.is_correct = True
                            answer.points_earned = question.points
                            print("✅ Correct answer!")
                        else:
                            answer.is_correct = False
                            answer.points_earned = 0
                            print("❌ Wrong answer")
                        answer.save()
                            
                    except (ValueError, Choice.DoesNotExist):
                        print(f"⚠️ Invalid choice ID: {answer_value}")
                        Answer.objects.create(
                            attempt=attempt,
                            question=question,
                            text_answer=answer_value
                        )
                
                elif question.question_type == 'true_false':
                    answer = Answer.objects.create(
                        attempt=attempt,
                        question=question,
                        text_answer=answer_value
                    )
                    print(f"Saved True/False answer: {answer_value}")
                    
                    # Check correctness
                    if question.correct_true_false is not None:
                        student_answer = answer_value.lower() == 'true'
                        if student_answer == question.correct_true_false:
                            correct_answers += 1
                            answer.is_correct = True
                            answer.points_earned = question.points
                            print("✅ Correct answer!")
                        else:
                            answer.is_correct = False
                            answer.points_earned = 0
                            print("❌ Wrong answer")
                        answer.save()
                
                elif question.question_type == 'short_answer':
                    Answer.objects.create(
                        attempt=attempt,
                        question=question,
                        text_answer=answer_value
                    )
                    print(f"Saved Short Answer: {answer_value[:50]}...")
            else:
                print(f"\nQuestion {question.id}: No answer provided")
        
        # Calculate score
        if total_questions > 0:
            score = (correct_answers / total_questions) * 100
        else:
            score = 0
            
        print(f"\nSCORING RESULTS:")
        print(f"Total questions: {total_questions}")
        print(f"Correct answers: {correct_answers}")
        print(f"Score: {score:.2f}%")
        
        # Save attempt
        attempt.score = score
        attempt.end_time = timezone.now()
        attempt.save()
        
        print("Attempt saved with score:", attempt.score)
        print("=" * 50)
        
        messages.success(request, f'Exam completed! Your score: {score:.1f}%')
        return redirect('exam_results', attempt_id=attempt.id)
    
    # GET request - show form
    return render(request, 'exams/take_exam.html', {
        'exam': exam,
        'attempt': attempt,
        'time_remaining': int(attempt.get_time_remaining()),
    })


@login_required
def exam_results(request, attempt_id):
    """View exam results for a specific attempt"""
    attempt = get_object_or_404(ExamAttempt, id=attempt_id)
    
    # Check permissions
    if (hasattr(request.user, 'student') and attempt.student != request.user.student) and \
       (hasattr(request.user, 'teacher') and attempt.exam.created_by != request.user.teacher):
        messages.error(request, 'You cannot view these results.')
        return redirect('home')
    
    # Get answers with related data
    answers = attempt.answers.select_related('question', 'selected_choice')
    
    # Calculate statistics
    total_questions = attempt.exam.questions.count()
    correct_answers = 0
    total_points_possible = 0
    total_points_earned = 0
    
    # Get answer details
    answer_details = []
    for answer in answers:
        correct_answer = None
        student_answer = None
        is_correct = False
        
        if answer.question.question_type == 'multiple_choice':
            student_answer = answer.selected_choice.choice_text if answer.selected_choice else "No answer"
            # Get correct choice(s)
            correct_choices = answer.question.choices.filter(is_correct=True)
            correct_answer = ", ".join([c.choice_text for c in correct_choices])
            is_correct = answer.selected_choice.is_correct if answer.selected_choice else False
        
        elif answer.question.question_type == 'true_false':
            student_answer = answer.text_answer or "No answer"
            correct_answer = "True" if answer.question.correct_true_false else "False"
            # Compare student answer with correct answer
            student_bool = student_answer.lower() == 'true'
            is_correct = student_bool == answer.question.correct_true_false
        
        elif answer.question.question_type == 'short_answer':
            student_answer = answer.text_answer or "No answer"
            correct_answer = answer.question.model_answer or "Manual grading required"
            # For short answer, you might need manual grading
            is_correct = answer.is_correct  # This should be set during grading
        
        if is_correct:
            correct_answers += 1
            points_earned = answer.question.points
        else:
            points_earned = 0
        
        total_points_possible += answer.question.points
        total_points_earned += points_earned
        
        answer_details.append({
            'question': answer.question,
            'student_answer': student_answer,
            'correct_answer': correct_answer,
            'is_correct': is_correct,
            'points_earned': points_earned,
            'points_possible': answer.question.points,
        })
    
    # Calculate score
    if total_points_possible > 0:
        percentage = (total_points_earned / total_points_possible) * 100
    else:
        percentage = 0
    
    # Update attempt score if needed
    if attempt.score != percentage:
        attempt.score = percentage
        attempt.save()
    
    # Calculate grade
    if percentage >= 90:
        grade = 'A'
    elif percentage >= 80:
        grade = 'B'
    elif percentage >= 70:
        grade = 'C'
    elif percentage >= 60:
        grade = 'D'
    else:
        grade = 'F'
    
    return render(request, 'exams/exam_results.html', {
        'attempt': attempt,
        'answers': answers,
        'answer_details': answer_details,
        'total_questions': total_questions,
        'correct_answers': correct_answers,
        'total_points_possible': total_points_possible,
        'total_points_earned': total_points_earned,
        'percentage': round(percentage, 2),
        'grade': grade,
    })


# =============== TEACHER VIEWS ===============

@login_required
@teacher_required
def create_exam(request, course_id):
    """Create a new exam for a course"""
    course = get_object_or_404(Course, id=course_id)
    teacher = request.user.teacher
    
    # Check if teacher teaches this course
    if course not in teacher.courses_teaching.all():
        messages.error(request, 'You can only create exams for courses you teach.')
        return redirect('teacher_dashboard')
    
    if request.method == 'POST':
        form = ExamForm(request.POST)
        if form.is_valid():
            exam = form.save(commit=False)
            exam.course = course
            exam.created_by = teacher
            exam.save()
            
            # Show appropriate message based on publish status
            if exam.is_published:
                messages.success(request, 'Exam created and published successfully! Now add questions.')
            else:
                messages.success(request, 'Exam created as draft. Remember to publish it when ready.')
            
            return redirect('add_questions', exam_id=exam.id)
    else:
        form = ExamForm()
    
    return render(request, 'exams/create_exam.html', {
        'form': form,
        'course': course
    })


@login_required
@teacher_required
def add_questions(request, exam_id):
    """Add questions to an exam"""
    exam = get_object_or_404(Exam, id=exam_id)
    
    # Check if teacher owns this exam
    if exam.created_by != request.user.teacher:
        messages.error(request, 'You can only add questions to your own exams.')
        return redirect('teacher_dashboard')
    
    if request.method == 'POST':
        # Get form data
        question_type = request.POST.get('question_type')
        question_text = request.POST.get('question_text')
        points = request.POST.get('points', 1)
        
        if not all([question_type, question_text]):
            messages.error(request, 'Question type and text are required.')
            return redirect('add_questions', exam_id=exam.id)
        
        # Create the question
        question = Question.objects.create(
            exam=exam,
            question_type=question_type,
            question_text=question_text,
            points=points
        )
        
        # Handle question types
        if question_type == 'multiple_choice':
            for i in range(1, 5):
                choice_text = request.POST.get(f'choice_{i}')
                if choice_text:
                    is_correct = request.POST.get(f'is_correct_{i}') == 'on'
                    Choice.objects.create(
                        question=question,
                        choice_text=choice_text,
                        is_correct=is_correct
                    )
        
        elif question_type == 'true_false':
            correct_tf = request.POST.get('correct_true_false')
            if correct_tf in ['True', 'False']:
                question.correct_true_false = (correct_tf == 'True')
                question.save()
                messages.success(request, f'True/False question added. Correct answer: {correct_tf}')
            else:
                messages.warning(request, 'True/False question added but no correct answer set!')
        
        elif question_type == 'short_answer':
            model_answer = request.POST.get('model_answer', '')
            if model_answer:
                question.model_answer = model_answer
                question.save()
                messages.success(request, 'Short answer question added with model answer.')
            else:
                messages.success(request, 'Short answer question added (manual grading required).')
        
        # AUTO-PUBLISH THE EXAM WHEN FIRST QUESTION IS ADDED
        if not exam.is_published:
            exam.is_published = True
            exam.save()
            messages.info(request, 'Exam has been auto-published and is now visible to students!')
        
        return redirect('add_questions', exam_id=exam.id)
    
    return render(request, 'exams/add_questions.html', {
        'exam': exam,
        'questions': exam.questions.all().prefetch_related('choices')
    })


@login_required
@teacher_required
def exam_analytics(request, exam_id):
    """View detailed analytics for an exam"""
    exam = get_object_or_404(Exam, id=exam_id)
    
    # Check if teacher owns this exam
    if exam.created_by != request.user.teacher:
        messages.error(request, 'You can only view analytics for your own exams.')
        return redirect('teacher_dashboard')
    
    # Get all attempts for this exam
    attempts = ExamAttempt.objects.filter(exam=exam).select_related('student', 'student__user')
    
    # Calculate statistics
    total_attempts = attempts.count()
    completed_attempts = attempts.filter(end_time__isnull=False).count()
    average_score = attempts.filter(score__isnull=False).aggregate(avg=models.Avg('score'))['avg'] or 0
    
    # Get question statistics
    question_stats = []
    for question in exam.questions.all().prefetch_related('choices'):
        answers = Answer.objects.filter(
            attempt__exam=exam,
            question=question
        )
        total_answers = answers.count()
        correct_answers = 0
        
        for answer in answers:
            if answer.question.question_type == 'multiple_choice':
                if answer.selected_choice and answer.selected_choice.is_correct:
                    correct_answers += 1
            elif answer.question.question_type == 'true_false':
                if answer.text_answer and question.correct_true_false is not None:
                    student_bool = answer.text_answer.lower() == 'true'
                    if student_bool == question.correct_true_false:
                        correct_answers += 1
        
        question_stats.append({
            'question': question,
            'total_answers': total_answers,
            'correct_answers': correct_answers,
            'accuracy': round((correct_answers / total_answers * 100) if total_answers > 0 else 0, 2),
        })
    
    # Get student performance
    student_performance = []
    for attempt in attempts.filter(end_time__isnull=False):
        student_performance.append({
            'student': attempt.student,
            'score': attempt.score,
            'completion_time': attempt.end_time - attempt.start_time,
            'grade': 'A' if attempt.score >= 90 else
                    'B' if attempt.score >= 80 else
                    'C' if attempt.score >= 70 else
                    'D' if attempt.score >= 60 else 'F'
        })
    
    # Calculate grade distribution
    grade_distribution = {
        'A': len([s for s in student_performance if s['grade'] == 'A']),
        'B': len([s for s in student_performance if s['grade'] == 'B']),
        'C': len([s for s in student_performance if s['grade'] == 'C']),
        'D': len([s for s in student_performance if s['grade'] == 'D']),
        'F': len([s for s in student_performance if s['grade'] == 'F']),
    }
    
    return render(request, 'exams/exam_analytics.html', {
        'exam': exam,
        'total_attempts': total_attempts,
        'completed_attempts': completed_attempts,
        'average_score': round(average_score, 2),
        'question_stats': question_stats,
        'student_performance': student_performance,
        'grade_distribution': grade_distribution,
    })


@login_required
@teacher_required
def delete_exam(request, exam_id):
    """Delete an exam"""
    exam = get_object_or_404(Exam, id=exam_id)
    
    # Check if teacher owns this exam
    if exam.created_by != request.user.teacher:
        messages.error(request, 'You can only delete your own exams.')
        return redirect('teacher_dashboard')
    
    if request.method == 'POST':
        course_id = exam.course.id
        exam.delete()
        messages.success(request, 'Exam deleted successfully.')
        return redirect('teacher_dashboard')
    
    return render(request, 'exams/delete_exam.html', {'exam': exam})


@login_required
@teacher_required
def preview_exam(request, exam_id):
    """Preview an exam as a teacher"""
    exam = get_object_or_404(Exam, id=exam_id)
    
    # Check if teacher owns this exam
    if exam.created_by != request.user.teacher:
        messages.error(request, 'You can only preview your own exams.')
        return redirect('teacher_dashboard')
    
    return render(request, 'exams/preview_exam.html', {
        'exam': exam,
        'questions': exam.questions.all().prefetch_related('choices')
    })


@login_required
@teacher_required
def toggle_exam_publish(request, exam_id):
    """Toggle exam published status"""
    exam = get_object_or_404(Exam, id=exam_id)
    
    # Check if teacher owns this exam
    if exam.created_by != request.user.teacher:
        messages.error(request, 'You can only modify your own exams.')
        return redirect('teacher_dashboard')
    
    exam.is_published = not exam.is_published
    exam.save()
    
    status = "published" if exam.is_published else "unpublished"
    messages.success(request, f'Exam {status} successfully.')
    
    return redirect('exam_analytics', exam_id=exam_id)


# =============== DEBUG & UTILITY VIEWS ===============

def debug_answers(request, attempt_id):
    """Debug view to check saved answers"""
    attempt = get_object_or_404(ExamAttempt, id=attempt_id)
    
    answers = attempt.answers.select_related('question', 'selected_choice')
    
    debug_info = {
        'attempt': {
            'id': attempt.id,
            'student': attempt.student.user.username,
            'exam': attempt.exam.title,
            'score': attempt.score,
            'start_time': attempt.start_time,
            'end_time': attempt.end_time,
        },
        'answers': [],
        'questions': [],
    }
    
    # Get all questions for this exam
    for question in attempt.exam.questions.all():
        question_info = {
            'id': question.id,
            'text': question.question_text[:50],
            'type': question.question_type,
            'points': question.points,
            'correct_answer': None,
        }
        
        if question.question_type == 'multiple_choice':
            correct_choice = question.choices.filter(is_correct=True).first()
            question_info['correct_answer'] = correct_choice.choice_text if correct_choice else None
        elif question.question_type == 'true_false':
            question_info['correct_answer'] = "True" if question.correct_true_false else "False"
        
        debug_info['questions'].append(question_info)
    
    # Get saved answers
    for answer in answers:
        answer_info = {
            'question_id': answer.question.id,
            'selected_choice': answer.selected_choice.choice_text if answer.selected_choice else None,
            'text_answer': answer.text_answer,
            'is_correct': answer.is_correct,
            'points_earned': answer.points_earned,
        }
        debug_info['answers'].append(answer_info)
    
    return JsonResponse(debug_info)


@login_required
@teacher_required
def debug_exam_visibility(request, student_id):
    """Debug why exams aren't visible to a student"""
    student = get_object_or_404(Student, id=student_id)
    
    debug_info = {
        'student': student,
        'enrollments': [],
        'exams': [],
        'issues': [],
    }
    
    # Get enrollments
    enrollments = Enrollment.objects.filter(student=student)
    
    if not enrollments.exists():
        debug_info['issues'].append('Student is not enrolled in any courses')
    
    for enrollment in enrollments:
        debug_info['enrollments'].append({
            'course': enrollment.course,
            'exams_count': Exam.objects.filter(course=enrollment.course).count(),
        })
    
    # Get all exams for enrolled courses
    enrolled_courses = [e.course for e in enrollments]
    exams = Exam.objects.filter(course__in=enrolled_courses)
    
    for exam in exams:
        exam_info = {
            'exam': exam,
            'is_published': exam.is_published,
            'scheduled_date': exam.scheduled_date,
            'is_available': exam.scheduled_date <= timezone.now(),
            'questions_count': exam.questions.count(),
        }
        
        # Check visibility issues
        if not exam.is_published:
            exam_info['issue'] = 'Not published'
        elif exam.scheduled_date > timezone.now():
            exam_info['issue'] = 'Scheduled for future'
        elif exam.questions.count() == 0:
            exam_info['issue'] = 'No questions added'
        else:
            exam_info['issue'] = 'Should be visible'
        
        debug_info['exams'].append(exam_info)
    
    return render(request, 'exams/debug_exam_visibility.html', {
        'debug_info': debug_info,
        'now': timezone.now(),
    })