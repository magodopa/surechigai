import Foundation

struct Encounter: Identifiable {
    let id: String
    var name: String
    var message: String
    var date: Date
    var count: Int
}

@MainActor
final class AppModel: ObservableObject {
    @Published var name: String {
        didSet { saveProfile() }
    }
    @Published var message: String {
        didSet { saveProfile() }
    }
    @Published private(set) var running = false
    @Published private(set) var encounters: [Encounter] = []
    @Published private(set) var log: [String] = []

    private let engine: Engine
    private let ble: BLEService

    init() {
        let defaults = UserDefaults.standard
        name = defaults.string(forKey: "name") ?? ""
        message = defaults.string(forKey: "message") ?? ""
        guard let engine = try? Engine(secretKey: Keychain.secretKey()) else {
            fatalError("Keychain の署名鍵が壊れている")
        }
        self.engine = engine
        ble = BLEService(engine: engine)
        ble.onReceived = { [weak self] card in Task { @MainActor in self?.handle(card) } }
        ble.onLog = { [weak self] text in Task { @MainActor in self?.append(text) } }
        saveProfile()
        // OS が BLE のイベントでアプリを起動し直したときも、画面を開かずに交換を続けるため
        if defaults.bool(forKey: "running") { start() }
    }

    func start() {
        running = true
        UserDefaults.standard.set(true, forKey: "running")
        ble.start()
    }

    func stop() {
        running = false
        UserDefaults.standard.set(false, forKey: "running")
        ble.stop()
    }

    private func saveProfile() {
        UserDefaults.standard.set(name, forKey: "name")
        UserDefaults.standard.set(message, forKey: "message")
        engine.setProfile(name: name, message: message, icon: Data())
    }

    private func handle(_ card: Received) {
        let id = card.publicKey.map { String(format: "%02x", $0) }.joined()
        let previous = encounters.first { $0.id == id }
        let encounter = Encounter(
            id: id, name: card.name, message: card.message, date: Date(), count: (previous?.count ?? 0) + 1)
        encounters = [encounter] + encounters.filter { $0.id != id }
        append(card.isNew ? "すれ違い: \(card.name)" : "再受信: \(card.name)")
    }

    private func append(_ text: String) {
        log = Array((log + [text]).suffix(50))
    }
}
