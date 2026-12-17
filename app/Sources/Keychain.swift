import Foundation
import Security

enum Keychain {
    private static let base: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "dev.surechigai.app",
        kSecAttrAccount as String: "secret-key",
    ]

    static func secretKey() -> Data {
        var found: CFTypeRef?
        let query = base.merging([kSecReturnData as String: true]) { $1 }
        if SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data {
            return data
        }
        let key = Data(generateSecretKey())
        let add = base.merging([
            kSecValueData as String: key,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock,
        ]) { $1 }
        SecItemAdd(add as CFDictionary, nil)
        return key
    }
}
