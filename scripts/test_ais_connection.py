
import socket

HOST = "153.44.253.27"
PORT = 5631

print("Connecting to Kystverket AIS server...")

with socket.create_connection((HOST, PORT), timeout=15) as connection:
    print("Connection established!\n")

    with connection.makefile("r", encoding="ascii", errors="replace") as stream:
        for _ in range(10):
            message = stream.readline()

            if not message:
                break

            print(message.strip())

print("\nConnection closed.")
