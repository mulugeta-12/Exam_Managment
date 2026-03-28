from django.contrib.auth.models import AbstractUser
from django.db import models
import random

class User(AbstractUser):
    USER_TYPE_CHOICES = (
        ('teacher', 'Teacher'),
        ('student', 'Student'),
    )
    user_type = models.CharField(max_length=10, choices=USER_TYPE_CHOICES)
    email = models.EmailField(unique=True)

    def __str__(self):
        return f"{self.username} ({self.user_type})"
    
    class Meta:
        indexes = [
            models.Index(fields=['user_type']),
            models.Index(fields=['email']),
        ]

class Teacher(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='teacher_profile')
    teacher_id = models.CharField(max_length=4, unique=True, blank=True)
    
    def save(self, *args, **kwargs):
        if not self.teacher_id:
            self.teacher_id = self.generate_teacher_id()
        super().save(*args, **kwargs)
    
    def generate_teacher_id(self):
        while True:
            teacher_id = str(random.randint(1000, 9999))
            if not Teacher.objects.filter(teacher_id=teacher_id).exists():
                return teacher_id
    
    def __str__(self):
        return f"{self.user.username} ({self.teacher_id})"

class Student(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student_profile')
    student_id = models.CharField(max_length=6, unique=True, blank=True, null=True)
    
    def save(self, *args, **kwargs):
        # Only generate ID if this is a new student
        if not self.pk:
            if not self.student_id:
                self.student_id = self.generate_student_id()
        super().save(*args, **kwargs)
    
    def generate_student_id(self):
        import random
        for _ in range(100):  # Try 100 times
            student_id = f"STU{random.randint(1000, 9999)}"
            if not Student.objects.filter(student_id=student_id).exists():
                return student_id
        # Fallback: use user ID
        return f"STU{self.user.id:04d}"
    
    def __str__(self):
        if self.student_id:
            return f"{self.user.username} ({self.student_id})"
        return f"{self.user.username}"
    
    @property
    def enrolled_courses(self):
        from courses.models import Enrollment, Course
        return Course.objects.filter(enrollment__student=self)