#if os(iOS)
import ActivityKit

struct EncounterAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var count: Int
        var lastName: String?
    }
}
#endif
