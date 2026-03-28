# exams/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path('create/<int:course_id>/', views.create_exam, name='create_exam'),
    path('add-questions/<int:exam_id>/', views.add_questions, name='add_questions'),
    path('take/<int:exam_id>/', views.take_exam, name='take_exam'),
    path('results/<int:attempt_id>/', views.exam_results, name='exam_results'),
    path('analytics/<int:exam_id>/', views.exam_analytics, name='exam_analytics'),
    path('delete/<int:exam_id>/', views.delete_exam, name='delete_exam'),
    
    # ADD THIS LINE for preview_exam:
    path('preview/<int:exam_id>/', views.preview_exam, name='preview_exam'),
    
    # Add other URLs you have:
    path('', views.exam_list, name='exam_list'),
    path('start/<int:exam_id>/', views.start_exam, name='start_exam'),
    path('toggle-publish/<int:exam_id>/', views.toggle_exam_publish, name='toggle_exam_publish'),
    path('debug-answers/<int:attempt_id>/', views.debug_answers, name='debug_answers'),
    path('debug/<int:student_id>/', views.debug_exam_visibility, name='debug_exam_visibility'),
]