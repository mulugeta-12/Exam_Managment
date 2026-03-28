from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Teacher, Student

class TeacherInline(admin.StackedInline):
    model = Teacher
    can_delete = False
    verbose_name_plural = 'Teacher Profile'

class StudentInline(admin.StackedInline):
    model = Student
    can_delete = False
    verbose_name_plural = 'Student Profile'

class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'user_type', 'is_staff', 'date_joined')
    list_filter = ('user_type', 'is_staff', 'is_superuser', 'date_joined')
    fieldsets = UserAdmin.fieldsets + (
        ('Custom Fields', {'fields': ('user_type',)}),
    )
    
    def get_inline_instances(self, request, obj=None):
        if obj:
            if obj.user_type == 'teacher':
                return [TeacherInline(self.model, self.admin_site)]
            elif obj.user_type == 'student':
                return [StudentInline(self.model, self.admin_site)]
        return []

admin.site.register(User, CustomUserAdmin)
admin.site.register(Teacher)
admin.site.register(Student)