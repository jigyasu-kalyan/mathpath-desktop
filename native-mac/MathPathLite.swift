import AppKit
import Foundation
import UniformTypeIdentifiers
import WebKit

final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let distRoot: URL

    init(distRoot: URL) {
        self.distRoot = distRoot
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "MathPath", code: 400))
            return
        }

        var relPath = url.path
        if relPath.isEmpty || relPath == "/" {
            relPath = "/index.html"
        }
        let cleanRel = relPath.hasPrefix("/") ? String(relPath.dropFirst()) : relPath
        let targetURL = distRoot.appendingPathComponent(cleanRel).standardizedFileURL

        guard targetURL.path.hasPrefix(distRoot.standardizedFileURL.path),
              let data = try? Data(contentsOf: targetURL) else {
            urlSchemeTask.didFailWithError(NSError(domain: "MathPath", code: 404))
            return
        }

        let mime = mimeType(for: targetURL.pathExtension)
        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Access-Control-Allow-Origin": "*"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        default: return "application/octet-stream"
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!
    var webView: WKWebView!

    private var storeURL: URL {
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = appSupport.appendingPathComponent("MathPath", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("mathpath-store.json")
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenu()

        let distRoot = Bundle.main.resourceURL!.appendingPathComponent("dist", isDirectory: true)
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(distRoot: distRoot), forURLScheme: "mathpath")

        let bridgeScript = WKUserScript(
            source: Self.preloadJS,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        config.userContentController.addUserScript(bridgeScript)
        config.userContentController.add(self, name: "mathpathBridge")

        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 1260, height: 820), configuration: config)
        webView.navigationDelegate = self

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1260, height: 820),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.minSize = NSSize(width: 960, height: 640)
        window.title = "MathPath — Personalized Mathematics Roadmap"
        window.center()
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        webView.load(URLRequest(url: URL(string: "mathpath://app/index.html")!))
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let dict = message.body as? [String: Any],
              let id = dict["id"] as? String,
              let action = dict["action"] as? String else { return }

        let payload = dict["payload"] as? [String: Any] ?? [:]

        switch action {
        case "readStore":
            let store = readStoreDict()
            resolve(id: id, result: store)

        case "writeStoreKey":
            if let key = payload["key"] as? String {
                var store = readStoreDict()
                store[key] = payload["value"] ?? NSNull()
                let ok = writeStoreDict(store)
                resolve(id: id, result: ok)
            } else {
                resolve(id: id, result: false)
            }

        case "clearStore":
            let ok = writeStoreDict([:])
            resolve(id: id, result: ok)

        case "pickImage":
            let panel = NSOpenPanel()
            panel.title = "Select Math Diagram or Handwritten Problem"
            panel.allowsMultipleSelection = false
            panel.canChooseDirectories = false
            panel.allowedContentTypes = [.png, .jpeg, .webP, .gif]
            panel.beginSheetModal(for: window) { resp in
                guard resp == .OK, let fileURL = panel.url, let data = try? Data(contentsOf: fileURL) else {
                    self.resolve(id: id, result: ["canceled": true])
                    return
                }
                let ext = fileURL.pathExtension.lowercased()
                let mime = ext == "jpg" ? "jpeg" : (ext.isEmpty ? "png" : ext)
                let dataUrl = "data:image/\(mime);base64,\(data.base64EncodedString())"
                self.resolve(id: id, result: [
                    "canceled": false,
                    "fileName": fileURL.lastPathComponent,
                    "localPath": fileURL.path,
                    "dataUrl": dataUrl
                ])
            }

        case "showNotification":
            let title = (payload["title"] as? String) ?? "MathPath Study Reminder"
            let body = (payload["body"] as? String) ?? "Continue your personalized math roadmap."
            let escapedTitle = title.replacingOccurrences(of: "\"", with: "\\\"")
            let escapedBody = body.replacingOccurrences(of: "\"", with: "\\\"")
            let proc = Process()
            proc.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
            proc.arguments = ["-e", "display notification \"\(escapedBody)\" with title \"\(escapedTitle)\""]
            try? proc.run()
            resolve(id: id, result: ["shown": true])

        case "openExternal":
            if let urlStr = payload["url"] as? String,
               let url = URL(string: urlStr),
               url.scheme == "http" || url.scheme == "https" {
                NSWorkspace.shared.open(url)
                resolve(id: id, result: true)
            } else {
                resolve(id: id, result: false)
            }

        case "getAppInfo":
            resolve(id: id, result: [
                "platform": "darwin",
                "arch": "arm64",
                "electronVersion": "Native macOS WKWebView",
                "appVersion": "1.0.0",
                "storeFile": storeURL.path
            ])

        default:
            resolve(id: id, result: NSNull())
        }
    }

    private func resolve(id: String, result: Any) {
        guard let jsonData = try? JSONSerialization.data(withJSONObject: ["id": id, "result": result]),
              let jsonStr = String(data: jsonData, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            self.webView.evaluateJavaScript("window.__mathpathResolve(\(jsonStr))", completionHandler: nil)
        }
    }

    private func readStoreDict() -> [String: Any] {
        guard let data = try? Data(contentsOf: storeURL),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return [:]
        }
        return obj
    }

    private func writeStoreDict(_ dict: [String: Any]) -> Bool {
        guard let data = try? JSONSerialization.data(withJSONObject: dict, options: [.prettyPrinted]) else {
            return false
        }
        do {
            try data.write(to: storeURL, options: .atomic)
            return true
        } catch {
            return false
        }
    }

    private func setupMenu() {
        let mainMenu = NSMenu()
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Quit MathPath", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu

        let editMenuItem = NSMenuItem()
        mainMenu.addItem(editMenuItem)
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu
        NSApp.mainMenu = mainMenu
    }

    private static let preloadJS = """
    (() => {
      const pending = new Map();
      let seq = 0;
      const deepListeners = new Set();

      window.__mathpathResolve = ({ id, result }) => {
        const entry = pending.get(id);
        if (entry) {
          pending.delete(id);
          entry.resolve(result);
        }
      };

      const call = (action, payload = {}) => new Promise((resolve) => {
        const id = 'cb_' + (++seq);
        pending.set(id, { resolve });
        window.webkit.messageHandlers.mathpathBridge.postMessage({ id, action, payload });
      });

      window.mathpathDesktop = {
        isElectron: true,
        readStore: () => call('readStore'),
        writeStoreKey: (key, value) => call('writeStoreKey', { key, value }),
        clearStore: () => call('clearStore'),
        pickImage: () => call('pickImage'),
        showNotification: (payload) => call('showNotification', payload),
        openExternal: (url) => call('openExternal', { url }),
        getAppInfo: () => call('getAppInfo'),
        onDeepLink: (cb) => {
          deepListeners.add(cb);
          return () => deepListeners.delete(cb);
        }
      };
    })();
    """
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
