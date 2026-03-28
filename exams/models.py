from django.db import models
from courses.models import Course
from accounts.models import Teacher, Student
from django.utils import timezone
import pytz
class Exam(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    scheduled_date = models.DateTimeField()
    duration_minutes = models.IntegerField()
    created_by = models.ForeignKey(Teacher, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    is_published = models.BooleanField(default=True)
    
    def __str__(self):
        return f"{self.title} - {self.course.course_code}"
    
    def save(self, *args, **kwargs):
        # Ensure scheduled_date is in Ethiopia timezone
        ethiopia_tz = pytz.timezone('Africa/Addis_Ababa')
        
        # If naive datetime (no timezone), localize to Ethiopia
        if timezone.is_naive(self.scheduled_date):
            self.scheduled_date = ethiopia_tz.localize(self.scheduled_date)
        # If has timezone, convert to Ethiopia
        elif self.scheduled_date.tzinfo != ethiopia_tz:
            self.scheduled_date = self.scheduled_date.astimezone(ethiopia_tz)
        
        super().save(*args, **kwargs)
    
    def is_available(self):
        """Check if exam is available based on scheduled date"""
        return self.scheduled_date <= timezone.now()
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['course', 'scheduled_date']),
            models.Index(fields=['created_by']),
        ]

class Question(models.Model):
    QUESTION_TYPES = (
        ('multiple_choice', 'Multiple Choice'),
        ('true_false', 'True/False'),
        ('short_answer', 'Short Answer'),
    )
    
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='questions')
    question_type = models.CharField(max_length=20, choices=QUESTION_TYPES, default='multiple_choice')
    question_text = models.TextField()
    points = models.IntegerField(default=1)
    # ADD THIS FIELD for True/False questions:
    correct_true_false = models.BooleanField(null=True, blank=True)  # True/False answer
    # For short answer, you might want a model_answer field
    model_answer = models.TextField(blank=True)  # For short answer questions
    
    def __str__(self):
        return f"{self.question_text[:50]}..."
    
    def get_correct_answer_display(self):
        """Get the correct answer in display format"""
        if self.question_type == 'multiple_choice':
            correct_choices = self.choices.filter(is_correct=True)
            if correct_choices.exists():
                return ", ".join([c.choice_text for c in correct_choices])
            return "No correct answer set"
        elif self.question_type == 'true_false':
            if self.correct_true_false is None:
                return "Not set"
            return "True" if self.correct_true_false else "False"
        elif self.question_type == 'short_answer':
            return self.model_answer if self.model_answer else "Manual grading required"
        return "Unknown question type"
    
    class Meta:
        ordering = ['id']

class Choice(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='choices')
    choice_text = models.CharField(max_length=200)
    is_correct = models.BooleanField(default=False)
    
    def __str__(self):
        return self.choice_text
    
    class Meta:
        ordering = ['id']

class ExamAttempt(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE)
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE)
    start_time = models.DateTimeField(auto_now_add=True)
    end_time = models.DateTimeField(null=True, blank=True)
    score = models.FloatField(null=True, blank=True)
    
    class Meta:
        unique_together = ['student', 'exam']
        indexes = [
            models.Index(fields=['student', 'exam']),
            models.Index(fields=['end_time']),
            models.Index(fields=['score']),
        ]
    
    def __str__(self):
        return f"{self.student.user.username} - {self.exam.title}"
    
    def is_completed(self):
        return self.end_time is not None
    
    def get_time_remaining(self):
        from django.utils import timezone
        from datetime import timedelta
        if not self.end_time:
            end_time = self.start_time + timedelta(minutes=self.exam.duration_minutes)
            remaining = end_time - timezone.now()
            return max(0, remaining.total_seconds())
        return 0

class Answer(models.Model):
    attempt = models.ForeignKey(ExamAttempt, on_delete=models.CASCADE, related_name='answers')
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    selected_choice = models.ForeignKey(Choice, on_delete=models.CASCADE, null=True, blank=True)
    text_answer = models.TextField(blank=True)
    is_correct = models.BooleanField(default=False)  # Add this field
    points_earned = models.FloatField(default=0)     # Add this field
    
    class Meta:
        unique_together = ['attempt', 'question']
    
    def __str__(self):
        return f"Answer for {self.question}"
    
    def check_correctness(self):
        """Check if answer is correct and update fields"""
        if self.selected_choice:
            # Multiple choice
            self.is_correct = self.selected_choice.is_correct
            if self.is_correct:
                self.points_earned = self.question.points
            else:
                self.points_earned = 0
        elif self.text_answer and self.question.question_type == 'true_false':
            # True/False - you need to store correct answer in Question model
            # For now, we'll handle this in the view
            pass
        elif self.text_answer and self.question.question_type == 'short_answer':
            # Short answer - needs manual grading
            pass
        
        self.save()
        return self.is_correct