# server.py
import json
import asyncio
import websockets
import time

connected_clients = set()
class Player:
	def __init__(self, id, socket):
		self.id = id
		self.position = [0.0, 2.0, 0.0]
		self.velocity = [0.0, 0.0, 0.0]
		self.socket = socket
players = []

async def send_other_players(player):
		while True:
			current_time_seconds = time.time()
			timestamp_milliseconds = int(current_time_seconds * 1000)
			otherPlayers = []
			for otherplayer in players:
				if otherplayer.id != player.id:
					otherPlayers.append({
											"id": otherplayer.id,
											"position": otherplayer.position,
											"velocity": otherplayer.velocity

										})
			data = {
				"type": "playerdata",
				"players": otherPlayers,
				"ts": timestamp_milliseconds
			}

			try:
				await player.socket.send(json.dumps(data))
			except websockets.exceptions.ConnectionClosed:
				break
			await asyncio.sleep(0.01)


async def handler(websocket):
	connected_clients.add(websocket)
	slot = None


	try:
		async for message in websocket:
			messageIsJSON = True
			try:
				data = json.loads(message)
			except json.decoder.JSONDecodeError:
				messageIsJSON = False

			if messageIsJSON:
				if data.get("type") == "join":
					doneFindingSlot = False
					slot = 20
					slotEmpty = True

					for i in range(20):
						if not doneFindingSlot:
							slotEmpty = True
							for player in players:
								if player.id == i:
									slotEmpty = False
							if slotEmpty == True:
								slot = i
								doneFindingSlot = True
					player = Player(slot, websocket)
					players.append(player)
					print(f"Player {slot} connected")
					playerIdPackage = {
					    "type": "id",
					    "id": slot,
					}

					await websocket.send(json.dumps(playerIdPackage))
					player.send_task = asyncio.create_task(send_other_players(player))
				if data.get("type") == "playerdata":
					player.position = data.get("position")
					player.velocity = data.get("velocity")
	except Exception as e:
		print(f"Error with player {slot}: {e}")

	finally:
		if websocket in connected_clients:
			connected_clients.remove(websocket)
			for player in range(len(players)):
				if players[player].id == slot:
					players.pop(player)
					break
		print(f"Player {slot} disconnected")


	

	


async def main():
    async with websockets.serve(handler, "localhost", 8765):
        print("Server running on ws://localhost:8765")
        await asyncio.Future()  # run forever

asyncio.run(main())
