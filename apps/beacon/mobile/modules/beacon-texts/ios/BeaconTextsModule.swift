// Lets Beacon's screens use BeaconHelp. The other side is src/direct.ts.
import ExpoModulesCore

public class BeaconTextsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BeaconTexts")

    Function("mostPeople") { () -> Int in
      BeaconHelp.mostPeople
    }

    AsyncFunction("ask") { (phones: [String]) async throws -> [String: String] in
      try await BeaconHelp.ask(phones)
    }

    AsyncFunction("status") { (phones: [String]) async throws -> [String: String] in
      try await BeaconHelp.status(phones)
    }

    AsyncFunction("send") { (words: String, phones: [String]) async -> [String: String] in
      await BeaconHelp.send(words, to: phones)
    }

    AsyncFunction("sendWhenAway") { (words: String, phones: [String], seconds: Double) async -> [String: String] in
      await BeaconHelp.sendWhenAway(words, to: phones, seconds: seconds)
    }
  }
}
