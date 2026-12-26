from django.urls import path
from .consumers import LiveMatchConsumer

websocket_urlpatterns = [
    path("ws", LiveMatchConsumer.as_asgi()),
]