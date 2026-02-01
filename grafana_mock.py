#!/usr/bin/env python3
import http.server
import socketserver
import json

class GrafanaMockHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/api/health':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({
                'database': 'ok',
                'commit': 'v8.3.0'
            }).encode())
        else:
            self.send_response(200)
            self.send_header('Content-type', 'text/html')
            self.end_headers()
            self.wfile.write(b'''
<!DOCTYPE html>
<html>
<head><title>Grafana Mock</title></head>
<body style="font-family: Arial; text-align: center; margin-top: 100px;">
    <h1>🔍 Grafana 监控面板</h1>
    <p>山东麻将游戏系统监控</p>
    <p><a href="/api/health">健康检查</a></p>
</body>
</html>
            ''')

    def log_message(self, format, *args):
        pass

PORT = 3001
with socketserver.TCPServer(("", PORT), GrafanaMockHandler) as httpd:
    print(f"Grafana mock server running on port {PORT}")
    httpd.serve_forever()
