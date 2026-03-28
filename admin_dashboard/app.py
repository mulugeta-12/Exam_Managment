from django.apps import AppConfig

class AdminConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'admin'
    label = 'custom_admin'  # Change the label to avoid conflict
    verbose_name = 'Custom Admin Dashboard'