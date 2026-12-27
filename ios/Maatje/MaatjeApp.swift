import SwiftUI

@main struct MaatjeApp: App {
    @StateObject private var w = Winkel.deel
    @State private var tab = ProcessInfo.processInfo.arguments.firstIndex(of: "-tab").flatMap { Int(ProcessInfo.processInfo.arguments[$0 + 1]) } ?? 0
    init() { Melder.deel.begin() }
    @Environment(\.scenePhase) private var fase
    var body: some Scene {
        WindowGroup {
            TabView(selection: $tab) {
                PraatView().tabItem { Label("Praat", systemImage: "face.smiling") }.tag(0)
                OverzichtView().tabItem { Label("Overzicht", systemImage: "square.grid.2x2") }.tag(1)
                InstellingenView().tabItem { Label("Instellingen", systemImage: "gearshape") }.tag(2)
            }
            .tint(Color.accent).environmentObject(w).environment(\.locale, Date.nl)
            .sheet(isPresented: .constant(Winkel.demo && tab == 3)) { NavigationStack { LijstView(soort: .werk) }.environmentObject(w) }
            .fullScreenCover(isPresented: $w.klok) { KlokView().environmentObject(w) }
            .onChange(of: fase) { if fase == .active { w.ververs() } }
        }
    }
}
