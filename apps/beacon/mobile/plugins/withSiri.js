// Adds "Hey Siri, start Beacon" to the iPhone app. Expo runs this when it creates the ios folder.
// Siri opens Beacon and leaves a time stamp, which src/voice.ts reads to start the countdown.
const { IOSConfig, createRunOncePlugin } = require('expo/config-plugins');

const contents = `import AppIntents
import Foundation

struct StartBeaconIntent: AppIntent {
  static let title: LocalizedStringResource = "Start Beacon"
  static let description = IntentDescription("Opens Beacon and starts the 3 second countdown.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    UserDefaults.standard.set(Date().timeIntervalSince1970 * 1000, forKey: "beaconVoiceStart")
    return .result()
  }
}

struct BeaconShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: StartBeaconIntent(),
      phrases: [
        "Start \\(.applicationName)",
        "Start an alert with \\(.applicationName)",
        "Get help with \\(.applicationName)"
      ],
      shortTitle: "Start Beacon",
      systemImageName: "light.beacon.max.fill"
    )
  }
}
`;

const withSiri = (config) =>
  IOSConfig.XcodeProjectFile.withBuildSourceFile(config, { filePath: 'BeaconSiri.swift', contents, overwrite: true });

module.exports = createRunOncePlugin(withSiri, 'beacon-siri', '1.0.0');
