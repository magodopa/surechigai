import CoreBluetooth

let serviceUUID = CBUUID(string: "7B2E1A10-5C3D-4E8F-9A61-0D5B7C3E2F44")
let cardUUID = CBUUID(string: "7B2E1A11-5C3D-4E8F-9A61-0D5B7C3E2F44")

func makeCardService() -> CBMutableService {
    let char = CBMutableCharacteristic(
        type: cardUUID, properties: [.write, .notify], value: nil, permissions: [.writeable])
    let service = CBMutableService(type: serviceUUID, primary: true)
    service.characteristics = [char]
    return service
}

func restoredCardCharacteristic(in services: [CBMutableService]) -> CBMutableCharacteristic? {
    services.first { $0.uuid == serviceUUID }?
        .characteristics?.first { $0.uuid == cardUUID } as? CBMutableCharacteristic
}
