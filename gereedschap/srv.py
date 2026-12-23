import http.server,sys
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1])),lambda *a,**k:H(*a,directory='/home/claude',**k)).serve_forever()
