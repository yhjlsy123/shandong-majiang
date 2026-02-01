#!/usr/bin/env python3
import http.server
import socketserver
import json

class PrometheusMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/v1/targets':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'success',
                'data': {
                    'activeTargets': [
                        {'target': 'majiang-backend:3000', 'health': 'up'},
                        {'target': 'nginx:80', 'health': 'up'},
                        {'target': 'postgres:5432', 'health': 'up'},
                        {'target': 'redis:6379', 'health': 'up'}
                    ]
                }
            }).encode())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass

PORT = 9090
with socketserver.TCPServer(("", PORT), PrometheusMockHandler) as httpd:
    print(f"Prometheus mock server running on port {PORT}")
    httpd.serve_forever()
