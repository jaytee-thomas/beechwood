// Adds "Hey Siri, start Beacon" to the iPhone app. Expo runs this when it creates the ios folder.
// Siri opens Beacon and leaves a time stamp, which src/voice.ts reads to start the countdown.
const { IOSConfig, createRunOncePlugin, withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

const contents = `import AppIntents
internal import BeaconTexts
import Foundation

// "Hey Siri, tell Beacon I'm in trouble". The texts go out first, even from a locked phone. Then Beacon opens to record.
struct TellMyPeopleIntent: AppIntent {
  static let title: LocalizedStringResource = "Tell My People I Need Help"
  static let description = IntentDescription("Texts your location to your people, then opens Beacon to record.")
  static let openAppWhenRun: Bool = false
  static let authenticationPolicy: IntentAuthenticationPolicy = .alwaysAllowed

  func perform() async throws -> some IntentResult & OpensIntent & ProvidesDialog {
    let sent = await BeaconHelp.tellEveryone()
    if sent > 0 {
      return .result(opensIntent: AfterTellingIntent(), dialog: "Your text went out.")
    }
    return .result(opensIntent: AfterTellingIntent(), dialog: "Open Beacon to send your alert.")
  }
}

// Opens Beacon. If no text went out, Beacon starts a normal alert instead.
struct AfterTellingIntent: AppIntent {
  static let title: LocalizedStringResource = "Open Beacon After Texting"
  static let openAppWhenRun: Bool = true
  static let isDiscoverable: Bool = false

  @MainActor
  func perform() async throws -> some IntentResult {
    let sent = UserDefaults.standard.string(forKey: "beaconSentTo") ?? ""
    UserDefaults.standard.set(Date().timeIntervalSince1970 * 1000, forKey: sent.isEmpty ? "beaconVoiceStart" : "beaconTextSent")
    return .result()
  }
}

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

// The last step of the person's own shortcut. Their text already went out, so Beacon must not text again.
struct TextSentIntent: AppIntent {
  static let title: LocalizedStringResource = "Text Sent, Open Beacon"
  static let description = IntentDescription("Use this last, after Send Message. Opens Beacon to record and post, without texting again.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    UserDefaults.standard.set(Date().timeIntervalSince1970 * 1000, forKey: "beaconTextSent")
    return .result()
  }
}

// Gives the shortcut the phone numbers saved in Beacon, so there is only one list to keep.
struct GetPeopleIntent: AppIntent {
  static let title: LocalizedStringResource = "Get My Beacon People"
  static let description = IntentDescription("Gives the phone numbers of the people in Beacon, to use as Recipients in Send Message.")
  static let openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ReturnsValue<[String]> {
    let saved = UserDefaults.standard.string(forKey: "beaconPeople") ?? ""
    UserDefaults.standard.set(Date().timeIntervalSince1970 * 1000, forKey: "beaconPeopleUsed")
    return .result(value: saved.split(separator: ",").map(String.init))
  }
}

struct BeaconShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TellMyPeopleIntent(),
      phrases: [
        "Get help with \\(.applicationName)",
        "Use \\(.applicationName) to send my location",
        "Use \\(.applicationName) to get help",
        "Send my location with \\(.applicationName)",
        "Tell \\(.applicationName) I'm in trouble",
        "I'm in trouble, \\(.applicationName)"
      ],
      shortTitle: "I'm in trouble",
      systemImageName: "light.beacon.max.fill"
    )
    AppShortcut(
      intent: StartBeaconIntent(),
      phrases: [
        "Start \\(.applicationName)",
        "Start an alert with \\(.applicationName)"
      ],
      shortTitle: "Start Beacon",
      systemImageName: "light.beacon.max.fill"
    )
  }
}
`;

const withSiri = (config) => {
  // Apple's Critical Messaging: lets Beacon text the people the person allows, with no Send button.
  config = withEntitlementsPlist(config, (c) => {
    c.modResults['com.apple.developer.messages.critical-messaging'] = true;
    return c;
  });
  config = withInfoPlist(config, (c) => {
    c.modResults.NSCriticalMessagingUsageDescription = 'Beacon texts your location to the people you choose when you start an alert, so you do not have to press Send.';
    return c;
  });
  return IOSConfig.XcodeProjectFile.withBuildSourceFile(config, { filePath: 'BeaconSiri.swift', contents, overwrite: true });
};

module.exports = createRunOncePlugin(withSiri, 'beacon-siri', '1.2.0');
