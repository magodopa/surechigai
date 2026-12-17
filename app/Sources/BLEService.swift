import CoreBluetooth
import Foundation

private let serviceUUID = CBUUID(string: "7B2E1A10-5C3D-4E8F-9A61-0D5B7C3E2F44")
private let cardUUID = CBUUID(string: "7B2E1A11-5C3D-4E8F-9A61-0D5B7C3E2F44")

/// 同じ相手への再接続を試すまでの間隔。重複の判定自体は Engine 側で行う
private let retryInterval: TimeInterval = 30
private let linkTimeout: TimeInterval = 20

/// セントラルとして張った1接続の進行状況
private final class Link {
    let peripheral: CBPeripheral
    var characteristic: CBCharacteristic?
    var pendingWrites: [Data] = []
    var wroteAll = false
    var gotCard = false

    init(_ peripheral: CBPeripheral) { self.peripheral = peripheral }
}

/// 全端末が広告とスキャンを同時に行う。
/// 接続した側(セントラル)が自分のカードを Write で送り、相手のカードは Notify の断片で受け取る
final class BLEService: NSObject {
    var onReceived: ((Received) -> Void)?
    var onLog: ((String) -> Void)?

    private let engine: Engine
    private var central: CBCentralManager?
    private var peripheralManager: CBPeripheralManager?
    private var characteristic: CBMutableCharacteristic?
    private var serviceAdded = false
    private var running = false

    private var links: [UUID: Link] = [:]
    private var lastTried: [UUID: Date] = [:]
    private var notifyQueues: [UUID: (central: CBCentral, chunks: [Data])] = [:]

    init(engine: Engine) {
        self.engine = engine
        super.init()
    }

    func start() {
        running = true
        if central == nil {
            // 生成すると Bluetooth の権限確認が出る。以降の状態は delegate から refresh する
            // 復元 ID を付けると、アプリが終了されても BLE のイベントで OS が起動し直し、willRestoreState が呼ばれる
            central = CBCentralManager(
                delegate: self, queue: nil, options: [CBCentralManagerOptionRestoreIdentifierKey: "surechigai.central"])
            peripheralManager = CBPeripheralManager(
                delegate: self, queue: nil,
                options: [CBPeripheralManagerOptionRestoreIdentifierKey: "surechigai.peripheral"])
        } else {
            refresh()
        }
    }

    func stop() {
        running = false
        links.values.forEach { central?.cancelPeripheralConnection($0.peripheral) }
        refresh()
    }

    private func refresh() {
        if let central, central.state == .poweredOn {
            if running, !central.isScanning {
                central.scanForPeripherals(withServices: [serviceUUID])
            } else if !running {
                central.stopScan()
            }
        }
        guard let peripheralManager, peripheralManager.state == .poweredOn else { return }
        if !running {
            peripheralManager.stopAdvertising()
        } else if !serviceAdded {
            let char = CBMutableCharacteristic(
                type: cardUUID, properties: [.write, .notify], value: nil, permissions: [.writeable])
            let service = CBMutableService(type: serviceUUID, primary: true)
            service.characteristics = [char]
            characteristic = char
            peripheralManager.add(service)
        } else if !peripheralManager.isAdvertising {
            peripheralManager.startAdvertising([CBAdvertisementDataServiceUUIDsKey: [serviceUUID]])
        }
    }

    private func receive(peer: String, chunk: Data) -> Bool {
        do {
            let now = UInt64(Date().timeIntervalSince1970)
            guard let card = try engine.receiveChunk(peer: peer, chunk: chunk, nowSecs: now) else { return false }
            onReceived?(card)
            return true
        } catch {
            onLog?("受信エラー: \(error)")
            return false
        }
    }

    private func finishIfDone(_ link: Link) {
        if link.gotCard && link.wroteAll {
            central?.cancelPeripheralConnection(link.peripheral)
        }
    }

    private func writeNext(_ link: Link) {
        guard let char = link.characteristic else { return }
        if let next = link.pendingWrites.first {
            link.peripheral.writeValue(next, for: char, type: .withResponse)
        } else {
            link.wroteAll = true
            finishIfDone(link)
        }
    }

    private func flushNotifications() {
        guard let characteristic else { return }
        for (id, var queue) in notifyQueues {
            while let first = queue.chunks.first {
                guard peripheralManager?.updateValue(first, for: characteristic, onSubscribedCentrals: [queue.central]) == true
                else { break }
                queue.chunks.removeFirst()
            }
            notifyQueues[id] = queue.chunks.isEmpty ? nil : queue
        }
    }
}

extension BLEService: CBCentralManagerDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        onLog?("Central: \(central.state.rawValue)")
        refresh()
    }

    func centralManager(_ central: CBCentralManager, willRestoreState state: [String: Any]) {
        // 途中の接続は引き継がず、スキャンの再開による再発見でやり直す
        let restored = state[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral] ?? []
        restored.forEach { central.cancelPeripheralConnection($0) }
    }

    func centralManager(
        _ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
        advertisementData: [String: Any], rssi RSSI: NSNumber
    ) {
        let id = peripheral.identifier
        guard links[id] == nil, Date().timeIntervalSince(lastTried[id] ?? .distantPast) >= retryInterval else { return }
        lastTried[id] = Date()
        links[id] = Link(peripheral)
        peripheral.delegate = self
        onLog?("発見: \(id.uuidString.prefix(8)) (RSSI \(RSSI))")
        central.connect(peripheral)
        DispatchQueue.main.asyncAfter(deadline: .now() + linkTimeout) { [weak self] in
            if let link = self?.links[id] { self?.central?.cancelPeripheralConnection(link.peripheral) }
        }
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        peripheral.discoverServices([serviceUUID])
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        links[peripheral.identifier] = nil
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        links[peripheral.identifier] = nil
    }
}

extension BLEService: CBPeripheralDelegate {
    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let service = peripheral.services?.first(where: { $0.uuid == serviceUUID }) else { return }
        peripheral.discoverCharacteristics([cardUUID], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let link = links[peripheral.identifier],
              let char = service.characteristics?.first(where: { $0.uuid == cardUUID })
        else { return }
        link.characteristic = char
        peripheral.setNotifyValue(true, for: char)
        do {
            let mtu = peripheral.maximumWriteValueLength(for: .withResponse)
            link.pendingWrites = try engine.outgoingChunks(mtu: UInt32(mtu))
            writeNext(link)
        } catch {
            onLog?("送信準備エラー: \(error)")
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let link = links[peripheral.identifier] else { return }
        if let error {
            onLog?("書き込みエラー: \(error.localizedDescription)")
            central?.cancelPeripheralConnection(peripheral)
            return
        }
        link.pendingWrites.removeFirst()
        writeNext(link)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let link = links[peripheral.identifier], let value = characteristic.value else { return }
        if receive(peer: "p:\(peripheral.identifier)", chunk: value) {
            link.gotCard = true
            finishIfDone(link)
        }
    }
}

extension BLEService: CBPeripheralManagerDelegate {
    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        onLog?("Peripheral: \(peripheral.state.rawValue)")
        refresh()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, willRestoreState dict: [String: Any]) {
        // 登録済みのサービスをもう一度 add すると重複するので、復元したものを使う
        let services = dict[CBPeripheralManagerRestoredStateServicesKey] as? [CBMutableService] ?? []
        guard let restored = services.first(where: { $0.uuid == serviceUUID }),
              let char = restored.characteristics?.first(where: { $0.uuid == cardUUID }) as? CBMutableCharacteristic
        else { return }
        characteristic = char
        serviceAdded = true
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didAdd service: CBService, error: Error?) {
        if let error {
            onLog?("サービス登録エラー: \(error.localizedDescription)")
            return
        }
        serviceAdded = true
        refresh()
    }

    func peripheralManager(
        _ peripheral: CBPeripheralManager, central: CBCentral, didSubscribeTo characteristic: CBCharacteristic
    ) {
        do {
            let chunks = try engine.outgoingChunks(mtu: UInt32(central.maximumUpdateValueLength))
            notifyQueues[central.identifier] = (central, chunks)
            flushNotifications()
        } catch {
            onLog?("送信準備エラー: \(error)")
        }
    }

    func peripheralManager(
        _ peripheral: CBPeripheralManager, central: CBCentral, didUnsubscribeFrom characteristic: CBCharacteristic
    ) {
        notifyQueues[central.identifier] = nil
    }

    func peripheralManagerIsReady(toUpdateSubscribers peripheral: CBPeripheralManager) {
        flushNotifications()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest]) {
        for request in requests {
            if let value = request.value { _ = receive(peer: "c:\(request.central.identifier)", chunk: value) }
        }
        if let first = requests.first { peripheral.respond(to: first, withResult: .success) }
    }
}
