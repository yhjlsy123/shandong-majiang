#!/usr/bin/env python3
import http.server
import socketserver
import json

class RedisMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ping':
            self.send_response(200)
            self.send_header('Content-type', 'text/plain')
            self.end_headers()
            self.wfile.write(b'PONG')
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass

PORT = 6379
with socketserver.TCPServer(("", PORT), RedisMockHandler) as httpd:
    print(f"Redis mock server running on port {PORT}")
    httpd.serve_forever()
