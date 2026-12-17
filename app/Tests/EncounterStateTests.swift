import Testing

struct EncounterStateTests {
    @Test func noEncounterYet() {
        #expect(EncounterState(count: 0, lastName: nil).lastLine == "まだ誰ともすれ違っていない")
    }

    @Test func showsLastName() {
        #expect(EncounterState(count: 2, lastName: "たろう").lastLine == "最後: たろう")
    }

    @Test func emptyNameIsShownAsNoName() {
        #expect(EncounterState(count: 1, lastName: "").lastLine == "最後: (名前なし)")
    }
}
