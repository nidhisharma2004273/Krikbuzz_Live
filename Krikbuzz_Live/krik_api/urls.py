from django.urls import path
from krik_api import views


urlpatterns = [
    path(
        'matches/<str:match_id>/balls',
        views.get_match_balls,
        name='get_match_balls'
    ),
    
]