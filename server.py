#!/usr/bin/env python3
"""
Safety Band Dashboard Server
A simple HTTP server to serve the frontend and proxy API requests to ESP8266
"""

import http.server
import socketserver
import json
import urllib.request
import urllib.error
import threading
import time
from datetime import datetime

# Configuration
PORT = 8000
ESP8266_IP = '172.24.169.130'  # Your ESP8266 IP address
ESP8266_URL = f'http://{ESP8266_IP}'

class SafetyBandHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory='.', **kwargs)
    
    def do_GET(self):
        if self.path == '/':
            self.path = '/index.html'
        elif self.path == '/api/sensors':
            self.handle_sensors_api()
            return
        elif self.path == '/api/health':
            self.handle_health_api()
            return
        elif self.path == '/api/esp8266/status':
            self.handle_esp8266_status()
            return
        elif self.path == '/api/esp8266/heartbeat':
            self.handle_esp8266_heartbeat()
            return
        
        super().do_GET()
    
    def do_POST(self):
        if self.path == '/api/esp8266/config':
            self.handle_esp8266_config()
            return
        
        self.send_error(404, "Not Found")
    
    def handle_sensors_api(self):
        """Fetch data directly from ESP8266 with improved error handling"""
        try:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Fetching data from ESP8266: {ESP8266_URL}")
            
            # Try the API endpoint first
            api_url = f'{ESP8266_URL}/api/sensors'
            req = urllib.request.Request(
                api_url,
                headers={
                    'Content-Type': 'application/json',
                    'Connection': 'keep-alive',
                    'Cache-Control': 'no-cache'
                }
            )
            
            with urllib.request.urlopen(req, timeout=8) as response:
                json_data = response.read().decode('utf-8')
                sensor_data = json.loads(json_data)
                
                print(f"[{datetime.now().strftime('%H:%M:%S')}] ESP8266 API response: {sensor_data}")
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps(sensor_data).encode())
                
        except urllib.error.URLError as e:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] ESP8266 API connection error: {e}")
            
            # Fallback to HTML parsing if API fails
            try:
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Trying HTML fallback...")
                req = urllib.request.Request(
                    ESP8266_URL,
                    headers={'Content-Type': 'text/html'}
                )
                
                with urllib.request.urlopen(req, timeout=8) as response:
                    html_data = response.read().decode('utf-8')
                    sensor_data = self.parse_html_data(html_data)
                    
                    print(f"[{datetime.now().strftime('%H:%M:%S')}] ESP8266 HTML response: {sensor_data}")
                    
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    self.wfile.write(json.dumps(sensor_data).encode())
                    
            except Exception as fallback_error:
                print(f"[{datetime.now().strftime('%H:%M:%S')}] HTML fallback also failed: {fallback_error}")
                self._send_error_response(503, 'ESP8266 not available', 'Unable to connect to safety band device')
                
        except Exception as e:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Unexpected error: {e}")
            self._send_error_response(500, 'Internal server error', 'Something went wrong on the server')
    
    def _send_error_response(self, status_code, error_type, message):
        """Helper method to send error responses"""
        error_response = {
            'error': error_type,
            'message': message,
            'timestamp': int(time.time() * 1000),
            'status': 'error',
            'retryAfter': 2000
        }
        
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(error_response).encode())
    
    def parse_html_data(self, html_content):
        """Parse HTML content to extract sensor data"""
        import re
        
        # Initialize default values
        sensor_data = {
            'heartRate': 0,
            'spo2': 0,
            'temperature': 0,
            'humidity': 0,
            'flameDetected': False,
            'coLevel': 0,
            'timestamp': int(time.time() * 1000),
            'status': 'ok'
        }
        
        try:
            # Extract heart rate
            heart_rate_match = re.search(r'Heart Rate.*?(\d+(?:\.\d+)?)\s*bpm', html_content)
            if heart_rate_match:
                sensor_data['heartRate'] = float(heart_rate_match.group(1))
            
            # Extract SpO2
            spo2_match = re.search(r'SpO2.*?(\d+(?:\.\d+)?)\s*%', html_content)
            if spo2_match:
                sensor_data['spo2'] = float(spo2_match.group(1))
            
            # Extract temperature
            temp_match = re.search(r'Temperature.*?(\d+(?:\.\d+)?)°C', html_content)
            if temp_match:
                sensor_data['temperature'] = float(temp_match.group(1))
            
            # Extract humidity
            humidity_match = re.search(r'Humidity.*?(\d+(?:\.\d+)?)\s*%', html_content)
            if humidity_match:
                sensor_data['humidity'] = float(humidity_match.group(1))
            
            # Extract flame detection
            flame_match = re.search(r'Flame.*?(Detected|No Flame)', html_content)
            if flame_match:
                sensor_data['flameDetected'] = flame_match.group(1) == 'Detected'
            
            # Extract CO level
            co_match = re.search(r'CO Level.*?(\d+)', html_content)
            if co_match:
                sensor_data['coLevel'] = int(co_match.group(1))
                
        except Exception as e:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Error parsing HTML: {e}")
        
        return sensor_data
    
    def handle_health_api(self):
        """Health check endpoint"""
        health_data = {
            'status': 'ok',
            'timestamp': int(time.time() * 1000),
            'server': 'Safety Band Dashboard',
            'version': '1.0.0'
        }
        
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(health_data).encode())
    
    def handle_esp8266_status(self):
        """Check ESP8266 connection status"""
        try:
            req = urllib.request.Request(
                ESP8266_URL,
                headers={'Content-Type': 'text/html'}
            )
            
            with urllib.request.urlopen(req, timeout=3) as response:
                html_data = response.read().decode('utf-8')
                sensor_data = self.parse_html_data(html_data)
                
                status_data = {
                    'status': 'connected',
                    'esp8266_ip': ESP8266_IP,
                    'last_response': sensor_data,
                    'timestamp': int(time.time() * 1000)
                }
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps(status_data).encode())
                
        except Exception as e:
            status_data = {
                'status': 'disconnected',
                'esp8266_ip': ESP8266_IP,
                'error': str(e),
                'timestamp': int(time.time() * 1000)
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(status_data).encode())
    
    def handle_esp8266_config(self):
        """Update ESP8266 IP configuration"""
        try:
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            config_data = json.loads(post_data.decode('utf-8'))
            
            new_ip = config_data.get('ip')
            if not new_ip:
                raise ValueError("IP address not provided")
            
            # Basic IP validation
            parts = new_ip.split('.')
            if len(parts) != 4:
                raise ValueError("Invalid IP format")
            
            for part in parts:
                if not part.isdigit() or int(part) > 255:
                    raise ValueError("Invalid IP address")
            
            # Update global ESP8266_IP (in a real app, save to config file)
            global ESP8266_IP, ESP8266_URL
            ESP8266_IP = new_ip
            ESP8266_URL = f'http://{ESP8266_IP}'
            
            response_data = {
                'status': 'success',
                'message': f'ESP8266 IP updated to {new_ip}',
                'new_ip': new_ip,
                'timestamp': int(time.time() * 1000)
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode())
            
        except Exception as e:
            error_response = {
                'error': 'Invalid configuration',
                'message': str(e),
                'timestamp': int(time.time() * 1000)
            }
            
            self.send_response(400)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(error_response).encode())
    
    def handle_esp8266_heartbeat(self):
        """Check ESP8266 heartbeat for health monitoring"""
        try:
            heartbeat_url = f'{ESP8266_URL}/api/heartbeat'
            req = urllib.request.Request(
                heartbeat_url,
                headers={'Content-Type': 'application/json'}
            )
            
            with urllib.request.urlopen(req, timeout=5) as response:
                json_data = response.read().decode('utf-8')
                heartbeat_data = json.loads(json_data)
                
                status_data = {
                    'status': 'alive',
                    'esp8266_ip': ESP8266_IP,
                    'heartbeat': heartbeat_data,
                    'timestamp': int(time.time() * 1000)
                }
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps(status_data).encode())
                
        except Exception as e:
            status_data = {
                'status': 'dead',
                'esp8266_ip': ESP8266_IP,
                'error': str(e),
                'timestamp': int(time.time() * 1000)
            }
            
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(status_data).encode())

def main():
    print("🚀 Safety Band Dashboard Server Starting...")
    print(f"📡 Server running on: http://localhost:{PORT}")
    print(f"🔗 ESP8266 endpoint: {ESP8266_URL}")
    print(f"📊 Dashboard: http://localhost:{PORT}")
    print(f"🔍 Health check: http://localhost:{PORT}/api/health")
    print(f"📡 ESP8266 status: http://localhost:{PORT}/api/esp8266/status")
    print(f"💓 ESP8266 heartbeat: http://localhost:{PORT}/api/esp8266/heartbeat")
    print("---")
    print("Press Ctrl+C to stop the server")
    print()
    
    try:
        with socketserver.TCPServer(("", PORT), SafetyBandHandler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n🛑 Shutting down Safety Band Dashboard Server...")
        print("Goodbye! 👋")

if __name__ == "__main__":
    main()
