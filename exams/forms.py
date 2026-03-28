from django import forms
from django.utils import timezone
from .models import Exam, Question, Choice

# exams/forms.py
class ExamForm(forms.ModelForm):
    class Meta:
        model = Exam
        fields = ['title', 'description', 'scheduled_date', 'duration_minutes', 'is_published']
        widgets = {
            'scheduled_date': forms.DateTimeInput(attrs={'type': 'datetime-local'}),
            'is_published': forms.CheckboxInput(attrs={'class': 'form-check-input'}),
        }
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Make is_published optional and default to True
        self.fields['is_published'].initial = True
        self.fields['is_published'].required = False

class QuestionForm(forms.ModelForm):
    class Meta:
        model = Question
        fields = ['question_type', 'question_text', 'points']
        widgets = {
            'question_type': forms.Select(attrs={'class': 'form-select', 'onchange': 'toggleFields()'}),
            'question_text': forms.Textarea(attrs={'class': 'form-control', 'rows': 3}),
            'points': forms.NumberInput(attrs={'class': 'form-control', 'min': 1}),
        }
    
    # Add fields for correct answers
    correct_true_false = forms.ChoiceField(
        choices=[('', 'Select correct answer'), ('True', 'True'), ('False', 'False')],
        required=False,
        widget=forms.Select(attrs={'class': 'form-select d-none', 'id': 'id_correct_true_false'})
    )
    
    model_answer = forms.CharField(
        required=False,
        widget=forms.Textarea(attrs={'class': 'form-control d-none', 'rows': 2, 'id': 'id_model_answer'})
    )
    
    # Choice fields for multiple choice
    choice_1 = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Choice 1'})
    )
    choice_2 = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Choice 2'})
    )
    choice_3 = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Choice 3'})
    )
    choice_4 = forms.CharField(
        required=False,
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Choice 4'})
    )
    
    # Correct choice checkboxes
    is_correct_1 = forms.BooleanField(required=False, widget=forms.CheckboxInput(attrs={'class': 'form-check-input'}))
    is_correct_2 = forms.BooleanField(required=False, widget=forms.CheckboxInput(attrs={'class': 'form-check-input'}))
    is_correct_3 = forms.BooleanField(required=False, widget=forms.CheckboxInput(attrs={'class': 'form-check-input'}))
    is_correct_4 = forms.BooleanField(required=False, widget=forms.CheckboxInput(attrs={'class': 'form-check-input'}))

class ChoiceForm(forms.ModelForm):
    class Meta:
        model = Choice
        fields = ['choice_text', 'is_correct']
        widgets = {
            'choice_text': forms.TextInput(attrs={'class': 'form-control'}),
            'is_correct': forms.CheckboxInput(attrs={'class': 'form-check-input'}),
        }

class ExamAttemptForm(forms.Form):
    def __init__(self, *args, **kwargs):
        questions = kwargs.pop('questions', [])
        super().__init__(*args, **kwargs)
        
        for question in questions:
            if question.question_type == 'multiple_choice':
                choices = [(choice.id, choice.choice_text) for choice in question.choices.all()]
                self.fields[f'question_{question.id}'] = forms.ChoiceField(
                    choices=choices,
                    widget=forms.RadioSelect,
                    label=question.question_text,
                    required=True
                )
            elif question.question_type == 'true_false':
                self.fields[f'question_{question.id}'] = forms.ChoiceField(
                    choices=[('true', 'True'), ('false', 'False')],
                    widget=forms.RadioSelect,
                    label=question.question_text,
                    required=True
                )
            elif question.question_type == 'short_answer':
                self.fields[f'question_{question.id}'] = forms.CharField(
                    widget=forms.Textarea(attrs={'rows': 3, 'class': 'form-control'}),
                    label=question.question_text,
                    required=True
                )