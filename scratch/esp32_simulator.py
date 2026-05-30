import json
from http.server import HTTPServer, BaseHTTPRequestHandler

class ESP32MockHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Override untuk menonaktifkan spam log request standar di konsol
        return

    def do_POST(self):
        if self.path == '/api/relay':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                data = json.loads(post_data.decode('utf-8'))
                channel = data.get('channel')
                state = data.get('state')
                
                print(f"\n[ESP32 IoT SIMULATOR RECEIVED COMMAND]")
                print(f"Meja / Channel: {channel}")
                print(f"Status Relay:   {state}")
                if state == 'ON':
                    print("🟢 💡 [LAMPU MEJA NYALA] Arus listrik mengalir, meja benderang, pemain mulai bermain!")
                else:
                    print("🔴 🔌 [LAMPU MEJA MATI] Arus diputus, lampu padam. Meja dikunci!")
                print("-" * 55)

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                response = {
                    "status": "success", 
                    "message": f"Channel {channel} successfully changed to {state}"
                }
                self.wfile.write(json.dumps(response).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(str(e).encode('utf-8'))
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        # Penanganan CORS Preflight
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

def run(port=8080):
    server_address = ('', port)
    httpd = HTTPServer(server_address, ESP32MockHandler)
    print(f"==========================================================")
    print(f"      CUEMASTER ESP32 HARDWARE RELAY SIMULATOR (MOCK)")
    print(f"==========================================================")
    print(f" Server simulasi aktif di   : http://localhost:{port}")
    print(f" Target Endpoint POST       : http://localhost:{port}/api/relay")
    print(f" Format Request Payload     : {{\"channel\": 5, \"state\": \"ON\"}}")
    print(f"==========================================================")
    print(f" Menunggu perintah relay lampu meja dari CueMaster POS...")
    print(f" Tekan Ctrl+C untuk mematikan simulator.")
    print(f"==========================================================\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nSimulator IoT dihentikan.")

if __name__ == '__main__':
    run()
