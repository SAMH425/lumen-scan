import UIKit
import WebKit
import Network

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window?.rootViewController = WebVC()
        window?.makeKeyAndVisible()
        return true
    }
}

/// Tiny localhost HTTP server so the page runs in a secure context (camera access needs it).
final class LocalServer {
    let root: URL
    var listener: NWListener?
    private(set) var port: UInt16 = 0
    init(root: URL) { self.root = root }

    func start(ready: @escaping (UInt16) -> Void) {
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: "127.0.0.1", port: .any)
        guard let l = try? NWListener(using: params) else { return }
        listener = l
        l.stateUpdateHandler = { [weak self] st in
            if case .ready = st, let p = l.port?.rawValue { self?.port = p; DispatchQueue.main.async { ready(p) } }
        }
        l.newConnectionHandler = { [weak self] c in self?.handle(c) }
        l.start(queue: .global(qos: .userInitiated))
    }

    private func handle(_ c: NWConnection) {
        c.start(queue: .global(qos: .userInitiated))
        c.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, _, _ in
            guard let self = self, let data = data, let req = String(data: data, encoding: .utf8),
                  let line = req.split(separator: "\r\n").first else { c.cancel(); return }
            let parts = line.split(separator: " ")
            var path = parts.count > 1 ? String(parts[1]) : "/"
            if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
            if path == "/" { path = "/index.html" }
            path = path.removingPercentEncoding ?? path
            let file = self.root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
            var head: String, body = Data()
            if file.path.hasPrefix(self.root.standardizedFileURL.path), let d = try? Data(contentsOf: file) {
                body = d
                head = "HTTP/1.1 200 OK\r\nContent-Type: \(Self.mime(file.pathExtension))\r\nContent-Length: \(d.count)\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n"
            } else {
                head = "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            }
            var out = Data(head.utf8); out.append(body)
            c.send(content: out, completion: .contentProcessed { _ in c.cancel() })
        }
    }

    static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "wasm": return "application/wasm"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "gz": return "application/gzip"
        default: return "application/octet-stream"
        }
    }
}

final class WebVC: UIViewController, WKScriptMessageHandler, WKUIDelegate {
    var web: WKWebView!
    var server: LocalServer!

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 14/255, green: 26/255, blue: 23/255, alpha: 1)
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        let uc = WKUserContentController()
        uc.add(self, name: "native")
        // Same bridge shape as the Android app: window.Android.save / share
        let shim = """
        window.Android = {
          platform: 'ios',
          save: function(b64, name, mime){ window.webkit.messageHandlers.native.postMessage({a:'save', b64:b64, name:name, mime:mime}); return 'ok'; },
          share: function(b64, name, mime){ window.webkit.messageHandlers.native.postMessage({a:'share', b64:b64, name:name, mime:mime}); }
        };
        """
        uc.addUserScript(WKUserScript(source: shim, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        cfg.userContentController = uc
        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.scrollView.backgroundColor = view.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.uiDelegate = self
        view.addSubview(web)

        let root = Bundle.main.resourceURL!.appendingPathComponent("www")
        server = LocalServer(root: root)
        server.start { [weak self] port in
            self?.web.load(URLRequest(url: URL(string: "http://localhost:\(port)/index.html")!))
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let i = view.safeAreaInsets
        web.frame = view.bounds.inset(by: UIEdgeInsets(top: i.top, left: 0, bottom: i.bottom, right: 0))
    }

    // camera permission prompt from getUserMedia
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.grant)
    }

    func userContentController(_ uc: WKUserContentController, didReceive msg: WKScriptMessage) {
        guard let d = msg.body as? [String: Any], let a = d["a"] as? String,
              let b64 = d["b64"] as? String, let name = d["name"] as? String,
              let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters) else { return }
        if a == "save" {
            let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            let url = docs.appendingPathComponent(name)
            try? data.write(to: url)
            web.evaluateJavascript("toast('Guardado en Archivos › Lumen Scan')")
        } else if a == "share" {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            try? data.write(to: url)
            let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            vc.popoverPresentationController?.sourceView = view
            present(vc, animated: true)
        }
    }
}

extension WKWebView {
    func evaluateJavascript(_ js: String) { evaluateJavaScript(js, completionHandler: nil) }
}
