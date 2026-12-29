"""Authenticated WebSocket manager for WebRTC signaling and live digital queue updates."""
from collections import defaultdict
from typing import Dict, List, Set

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self.video_rooms: Dict[str, List[WebSocket]] = defaultdict(list)
        self.queue_channels: Dict[str, Set[WebSocket]] = defaultdict(set)

    async def connect_video(self, room_reference: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.video_rooms[room_reference].append(websocket)

    def disconnect_video(self, room_reference: str, websocket: WebSocket) -> None:
        peers = self.video_rooms.get(room_reference)
        if peers and websocket in peers:
            peers.remove(websocket)
        if peers == []:
            self.video_rooms.pop(room_reference, None)

    async def relay_video_signal(self, room_reference: str, sender: WebSocket, payload: dict) -> None:
        for peer in list(self.video_rooms.get(room_reference, [])):
            if peer is not sender:
                await peer.send_json(payload)

    async def connect_queue(self, channel: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.queue_channels[channel].add(websocket)

    def disconnect_queue(self, channel: str, websocket: WebSocket) -> None:
        sockets = self.queue_channels.get(channel)
        if sockets and websocket in sockets:
            sockets.remove(websocket)

    async def broadcast_queue(self, channel: str, payload: dict) -> None:
        for ws in list(self.queue_channels.get(channel, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect_queue(channel, ws)


ws_manager = ConnectionManager()
