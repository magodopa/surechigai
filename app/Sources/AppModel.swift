import Foundation
#if os(iOS)
import ActivityKit
import UIKit
#endif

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
    #if os(iOS)
    // 参照を持つと、ユーザーが消したり期限で終わったりしたものを更新し続けるので、毎回 OS に聞く
    private var activity: Activity<EncounterAttributes>? {
        Activity<EncounterAttributes>.activities.first { $0.activityState == .active }
    }
    #endif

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
        resumeActivity()
    }

    func resumeActivity() {
        #if os(iOS)
        // 履歴はメモリにしかなく起動し直すと空になるので、前回の表示を 0 人で上書きしない
        if running, activity == nil { showActivity() }
        #endif
    }

    func stop() {
        running = false
        UserDefaults.standard.set(false, forKey: "running")
        ble.stop()
        endActivity()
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
        showActivity()
    }

    private func showActivity() {
        #if os(iOS)
        let state = EncounterAttributes.ContentState(count: encounters.count, lastName: encounters.first?.name)
        let content = ActivityContent(state: state, staleDate: nil)
        if let activity {
            Task { await activity.update(content) }
            return
        }
        // 開始できるのはアプリが前面にあるときだけ。バックグラウンドでは次に前面に来たときに resumeActivity で開始する
        guard ActivityAuthorizationInfo().areActivitiesEnabled, UIApplication.shared.applicationState == .active
        else { return }
        do {
            _ = try Activity.request(attributes: EncounterAttributes(), content: content)
        } catch {
            append("Live Activity 開始エラー: \(error.localizedDescription)")
        }
        #endif
    }

    private func endActivity() {
        #if os(iOS)
        let activities = Activity<EncounterAttributes>.activities
        Task {
            for activity in activities { await activity.end(nil, dismissalPolicy: .immediate) }
        }
        #endif
    }

    private func append(_ text: String) {
        log = Array((log + [text]).suffix(50))
    }
}
