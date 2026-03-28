from django.contrib import admin
from .models import Course, Enrollment

class EnrollmentInline(admin.TabularInline):
    model = Enrollment
    extra = 1

@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ('course_code', 'course_name', 'get_teachers')
    filter_horizontal = ('teachers',)
    inlines = [EnrollmentInline]
    
    def get_teachers(self, obj):
        return ", ".join([teacher.user.username for teacher in obj.teachers.all()])
    get_teachers.short_description = 'Teachers'

@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ('student', 'course', 'enrollment_date')
    list_filter = ('course', 'enrollment_date')