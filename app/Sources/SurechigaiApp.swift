import SwiftUI

@main
struct SurechigaiApp: App {
    // @StateObject は画面ができるまで作られず、バックグラウンド起動では BLE が始まらないので、App の起動時に作る
    private let model = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ContentView().environmentObject(model)
                .onChange(of: scenePhase) { _, phase in
                    if phase == .active { model.resumeActivity() }
                }
        }
    }
}
