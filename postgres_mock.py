#!/usr/bin/env python3
import http.server
import socketserver
import json
import threading
import time

class PostgresMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'healthy',
                'database': 'majiang_db',
                'connections': 5
            }).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        # 禁用默认日志
        pass

PORT = 5432
with socketserver.TCPServer(("", PORT), PostgresMockHandler) as httpd:
    print(f"PostgreSQL mock server running on port {PORT}")
    httpd.serve_forever()
