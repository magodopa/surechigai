#if os(iOS)
import ActivityKit
#endif

// ActivityKit に頼らない型にして、表示の文言を macOS のテストで確かめられるようにする
struct EncounterState: Codable, Hashable {
    var count: Int
    var lastName: String?

    var lastLine: String {
        guard let lastName else { return "まだ誰ともすれ違っていない" }
        return "最後: \(lastName.isEmpty ? "(名前なし)" : lastName)"
    }
}

#if os(iOS)
struct EncounterAttributes: ActivityAttributes {
    typealias ContentState = EncounterState
}
#endif
