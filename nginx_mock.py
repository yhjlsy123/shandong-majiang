#!/usr/bin/env python3
import http.server
import socketserver
import json
import urllib.request

class NginxMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'status': 'healthy',
                'service': 'nginx',
                'uptime': '1h 30m'
            }).encode())
        else:
            # 代理到后端服务
            try:
                backend_url = f'http://localhost:3000{self.path}'
                response = urllib.request.urlopen(backend_url)
                content = response.read()
                self.send_response(response.getcode())
                for header, value in response.headers.items():
                    if header.lower() not in ['server', 'date', 'connection']:
                        self.send_header(header, value)
                self.end_headers()
                self.wfile.write(content)
            except Exception as e:
                self.send_response(502)
                self.send_header('Content-type', 'text/plain')
                self.end_headers()
                self.wfile.write(f'Bad Gateway: {str(e)}'.encode())

    def log_message(self, format, *args):
        pass

PORT = 80
with socketserver.TCPServer(("", PORT), NginxMockHandler) as httpd:
    print(f"Nginx mock server running on port {PORT}")
    httpd.serve_forever()
