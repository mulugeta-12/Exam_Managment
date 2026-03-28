from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register, name='register'),
    path('logout/', views.custom_logout, name='logout'),
    path('teacher/dashboard/', views.teacher_dashboard, name='teacher_dashboard'),
    path('teacher/course/<int:course_id>/students/', views.teacher_course_students, name='teacher_course_students'),
    path('teacher/course/<int:course_id>/results/', views.teacher_course_results, name='teacher_course_results'),
    path('student/dashboard/', views.student_dashboard, name='student_dashboard'),
]