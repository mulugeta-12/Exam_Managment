from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model
from .models import Teacher, Student

User = get_user_model()

@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    if created:
        if instance.user_type == 'teacher':
            Teacher.objects.create(user=instance)
        elif instance.user_type == 'student':
            Student.objects.create(user=instance)

@receiver(post_save, sender=User)
def save_user_profile(sender, instance, **kwargs):
    if hasattr(instance, 'teacher'):
        instance.teacher.save()
    elif hasattr(instance, 'student'):
        instance.student.save()