import ActivityKit
import SwiftUI
import WidgetKit

@main
struct SurechigaiWidgets: WidgetBundle {
    var body: some Widget {
        EncounterLiveActivity()
    }
}

struct EncounterLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: EncounterAttributes.self) { context in
            HStack(spacing: 12) {
                Image(systemName: "antenna.radiowaves.left.and.right")
                    .font(.title2)
                    .foregroundStyle(.tint)
                VStack(alignment: .leading, spacing: 2) {
                    Text("すれ違い通信中").font(.headline)
                    Text(context.state.lastLine).font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer()
                CountText(count: context.state.count).font(.largeTitle.bold())
            }
            .padding()
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("すれ違い", systemImage: "antenna.radiowaves.left.and.right")
                }
                DynamicIslandExpandedRegion(.trailing) {
                    CountText(count: context.state.count).font(.title2.bold())
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.lastLine).foregroundStyle(.secondary)
                }
            } compactLeading: {
                Image(systemName: "antenna.radiowaves.left.and.right")
            } compactTrailing: {
                CountText(count: context.state.count)
            } minimal: {
                CountText(count: context.state.count)
            }
        }
    }
}

private struct CountText: View {
    let count: Int

    var body: some View {
        Text("\(count)人")
            .monospacedDigit()
            .contentTransition(.numericText(value: Double(count)))
    }
}
