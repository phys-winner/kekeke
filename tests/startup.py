"""Measure the first screen: python tests/startup.py [DOCS_DIR]. Run from repository root.
Local HTTP/1.1, gzip level 6, cold cache, DevTools Network counters, before a file is chosen."""
import gzip,http.server,sys,threading
from pathlib import Path
from playwright.sync_api import sync_playwright

docs=Path(sys.argv[1] if len(sys.argv)>1 else "docs").resolve()
types={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml"}
class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args): pass
    def do_GET(self):
        path=docs/(self.path.strip("/") or "index.html")
        body=gzip.compress(path.read_bytes(),compresslevel=6)
        self.send_response(200)
        for name,value in [("Content-Type",types[path.suffix]),("Content-Encoding","gzip"),("Content-Length",str(len(body)))]:
            self.send_header(name,value)
        self.end_headers()
        self.wfile.write(body)
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
worst=0
with sync_playwright() as playwright:
    browser=playwright.chromium.launch()
    sizes=sorted(Path(docs,"lang").glob("*.js"),key=lambda f:len(gzip.compress(f.read_bytes(),compresslevel=6)))
    for code in dict.fromkeys(["ru","en",sizes[-1].stem]):
        context=browser.new_context(locale=code)
        page=context.new_page()
        client=context.new_cdp_session(page)
        client.send("Network.enable")
        client.send("Network.setCacheDisabled",{"cacheDisabled":True})
        done=[]
        client.on("Network.loadingFinished",lambda event:done.append(event["encodedDataLength"]))
        page.goto(f"http://127.0.0.1:{server.server_port}/",wait_until="networkidle")
        page.wait_for_selector("#drop:enabled")
        bodies=page.evaluate("""performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource'))
            .reduce((sum,entry)=>sum+entry.encodedBodySize,0)""")
        total=int(sum(done))
        worst=max(worst,total)
        print(f"{code}: {len(done)} requests, bodies {bodies} B, with response headers {total} B")
        context.close()
    browser.close()
assert worst<=14336,worst
