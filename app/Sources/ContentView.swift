import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        NavigationStack {
            List {
                Section("プロフィール") {
                    TextField("名前", text: $model.name)
                    TextField("ひとこと", text: $model.message)
                }
                Section {
                    Toggle(
                        "すれ違い通信",
                        isOn: Binding(
                            get: { model.running },
                            set: { $0 ? model.start() : model.stop() }))
                }
                Section("すれ違った人") {
                    if model.encounters.isEmpty {
                        Text("まだ誰ともすれ違っていない").foregroundStyle(.secondary)
                    }
                    ForEach(model.encounters) { encounter in
                        VStack(alignment: .leading, spacing: 2) {
                            HStack {
                                Text(encounter.name.isEmpty ? "(名前なし)" : encounter.name).font(.headline)
                                Spacer()
                                Text(encounter.date, style: .time).foregroundStyle(.secondary)
                            }
                            if !encounter.message.isEmpty {
                                Text(encounter.message).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
                Section("ログ") {
                    ForEach(Array(model.log.enumerated().reversed()), id: \.offset) { _, line in
                        Text(line).font(.caption.monospaced()).foregroundStyle(.secondary)
                    }
                }
            }
            .animation(.easeOut(duration: 0.2), value: model.encounters.map(\.id))
            .navigationTitle("すれ違い")
        }
    }
}
