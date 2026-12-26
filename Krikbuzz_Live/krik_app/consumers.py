from channels.generic.websocket import AsyncJsonWebsocketConsumer


class LiveMatchConsumer(AsyncJsonWebsocketConsumer):

    async def connect(self):
        await self.accept()

        await self.send_json({
            "type": "connection",
            "status": "connected",
            "message": "Live match WebSocket connected successfully"
        })

    async def disconnect(self, close_code):
        pass

    async def receive_json(self, content, **kwargs):
        await self.send_json({
            "type": "response",
            "data": content
        })