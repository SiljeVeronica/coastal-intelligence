import json
from itertools import islice
from pyais.stream import TCPConnection

HOST = "153.44.253.27"
PORT = 5631

print("Connecting to Kystverket AIS stream...\n")

with TCPConnection(HOST, port=PORT) as stream:
    for message in islice(stream, 10):
        decoded = message.decode()
        data = decoded.asdict()

        print(json.dumps(data, indent=2, default=str))
        print("-" * 40)

print("Connection closed.")
