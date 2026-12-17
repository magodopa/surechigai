import CoreBluetooth
import Testing

struct CardServiceTests {
    @Test func restoredServiceGivesBackCardCharacteristic() {
        let service = makeCardService()
        let char = service.characteristics?.first as? CBMutableCharacteristic
        #expect(char != nil)
        #expect(restoredCardCharacteristic(in: [service]) === char)
    }

    @Test func otherServicesAreIgnored() {
        let other = CBMutableService(type: CBUUID(string: "180D"), primary: true)
        other.characteristics = [
            CBMutableCharacteristic(type: cardUUID, properties: [.write], value: nil, permissions: [.writeable])
        ]
        #expect(restoredCardCharacteristic(in: [other]) == nil)
        #expect(restoredCardCharacteristic(in: []) == nil)
    }
}
