// Texts the person's people with no Send button, through Apple's Critical Messaging.
// Apple only allows it while the app is not on screen. The person allows each recipient one time.
import CoreLocation
import Foundation
import Messages
import UIKit

public enum BeaconHelp {
  // Filled in by src/direct.ts, so Siri can send without starting the rest of Beacon.
  static let store = UserDefaults.standard

  /// Digits only, with the country code. This is the form Apple's example uses.
  static func plain(_ phone: String) -> String {
    phone.filter { $0.isNumber }
  }

  public static var mostPeople: Int {
    guard #available(iOS 18.2, *) else { return 0 }
    return MSCriticalSMSMessenger().maximumCriticalMessagingRecipients
  }

  /// Shows Apple's question for each person. Asking again replaces the earlier list, so always ask for everyone.
  static func ask(_ phones: [String]) async throws -> [String: String] {
    guard #available(iOS 18.2, *) else { return [:] }
    let answers = try await MSCriticalSMSMessenger().requestAuthorization(for: phones.map { MSRecipient(phoneNumber: plain($0)) })
    return read(answers, phones)
  }

  static func status(_ phones: [String]) async throws -> [String: String] {
    guard #available(iOS 18.2, *) else { return [:] }
    let answers = try await MSCriticalSMSMessenger().checkAuthorizationStatus(for: phones.map { MSRecipient(phoneNumber: plain($0)) })
    return read(answers, phones)
  }

  @available(iOS 18.2, *)
  private static func read(_ answers: [MSRecipient: MSCriticalMessagingAuthorizationStatus], _ phones: [String]) -> [String: String] {
    var out: [String: String] = [:]
    for (who, answer) in answers {
      guard let phone = phones.first(where: { plain($0) == plain(who.phoneNumber) }) else { continue }
      out[phone] = answer == .approved ? "approved" : answer == .denied ? "denied" : "unknown"
    }
    return out
  }

  /// Gives back "sent", "foreground" or the reason it failed, for each phone number.
  static func send(_ words: String, to phones: [String]) async -> [String: String] {
    var out: [String: String] = [:]
    guard #available(iOS 18.2, *) else { return out }
    let messenger = MSCriticalSMSMessenger()
    for phone in phones {
      out[phone] = await sendOne(words, phone, messenger)
    }
    return out
  }

  @available(iOS 18.2, *)
  private static func sendOne(_ words: String, _ phone: String, _ messenger: MSCriticalSMSMessenger) async -> String {
    do {
      let went = try await messenger.send(MSCriticalMessage(messageText: words), to: MSRecipient(phoneNumber: plain(phone)))
      return went ? "sent" : "failed"
    } catch let problem as MSCriticalMessagingError {
      return problem == .notSupported ? "foreground" : "\(problem)"
    } catch {
      return error.localizedDescription
    }
  }

  /// Waits for Beacon to leave the screen, then sends right away.
  @MainActor
  static func sendWhenAway(_ words: String, to phones: [String], seconds: Double) async -> [String: String] {
    let task = UIApplication.shared.beginBackgroundTask(withName: "Beacon texts")
    defer { UIApplication.shared.endBackgroundTask(task) }
    let end = Date().addingTimeInterval(seconds)
    while UIApplication.shared.applicationState != .background {
      if Date() > end { return Dictionary(phones.map { ($0, "foreground") }, uniquingKeysWith: { first, _ in first }) }
      try? await Task.sleep(nanoseconds: 50_000_000)
    }
    return await send(words, to: phones)
  }

  /// Everything "Hey Siri, tell Beacon I'm in trouble" does. Works from a locked phone. Says how many texts went out.
  public static func tellEveryone() async -> Int {
    let phones = (store.string(forKey: "beaconPeople") ?? "").split(separator: ",").map { String($0) }
    let place = await Locator.find(seconds: 8)
    let words = helpWords(place)
    let results = await send(words, to: phones)
    let sent = phones.filter { results[$0] == "sent" }
    store.set(sent.joined(separator: ","), forKey: "beaconSentTo")
    store.set(Date().timeIntervalSince1970 * 1000, forKey: "beaconSentAt")
    let problems = results.values.filter { $0 != "sent" }
    store.set("\(sent.count) of \(phones.count) sent. Location: \(place?.from ?? "none"). \(problems.joined(separator: ", "))", forKey: "beaconSentNote")
    return sent.count
  }

  static func helpWords(_ place: Spot?) -> String {
    let clock = DateFormatter()
    clock.dateStyle = .medium
    clock.timeStyle = .short
    let whereAmI: String
    if let place = place {
      let spot = String(format: "%.6f,%.6f", locale: Locale(identifier: "en_US_POSIX"), place.latitude, place.longitude)
      let minutes = Int(Date().timeIntervalSince(place.at) / 60)
      let lead = minutes >= 2 ? "I was here \(minutes) minutes ago:" : "I am here:"
      let feet = place.meters.map { " (within \(max(1, Int(($0 * 3.281).rounded()))) ft)" } ?? ""
      whereAmI = "\(lead)\nGPS \(spot.replacingOccurrences(of: ",", with: ", "))\(feet)\nhttps://maps.google.com/?q=\(spot)"
    } else {
      whereAmI = "My phone could not find my location."
    }
    let testing = store.double(forKey: "beaconTestUntil") > Date().timeIntervalSince1970 * 1000
    let who = store.string(forKey: "beaconWho") ?? ""
    let notes = store.string(forKey: "beaconNotes") ?? ""
    return (testing ? "THIS IS ONLY A TEST. I am safe.\n" : "")
      + "I need help. \(whereAmI)\n" + (who.isEmpty ? "" : "\(who) ")
      + "Please call me now. Sent \(clock.string(from: Date()))." + (notes.isEmpty ? "" : "\nAbout me: \(notes)")
  }
}

public struct Spot: Sendable {
  let latitude: Double
  let longitude: Double
  let meters: Double?
  let at: Date
  let from: String
}

/// Finds the phone without opening Beacon. Falls back to the last place Beacon saw, and the text says how old it is.
@MainActor
final class Locator: NSObject, CLLocationManagerDelegate {
  private let manager = CLLocationManager()
  private var best: CLLocation?

  // Made on the main thread, because that is where the phone sends the answers.
  static func find(seconds: Double) async -> Spot? {
    let locator = Locator()
    let spot = await locator.search(seconds: seconds)
    // The phone does not hold on to the locator, so Beacon has to, until the search is over.
    withExtendedLifetime(locator) {}
    return spot
  }

  private func search(seconds: Double) async -> Spot? {
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyBest
    best = manager.location
    manager.startUpdatingLocation()
    let end = Date().addingTimeInterval(seconds)
    while !isExact(best) && Date() < end {
      try? await Task.sleep(nanoseconds: 100_000_000)
    }
    manager.stopUpdatingLocation()
    let saved = lastSeen()
    if let found = best, found.timestamp > (saved?.at ?? .distantPast) {
      return Spot(latitude: found.coordinate.latitude, longitude: found.coordinate.longitude, meters: found.horizontalAccuracy, at: found.timestamp, from: isExact(found) ? "exact now" : "iPhone's latest")
    }
    return saved
  }

  private func isExact(_ place: CLLocation?) -> Bool {
    guard let place = place else { return false }
    return place.horizontalAccuracy >= 0 && place.horizontalAccuracy <= 30 && place.timestamp.timeIntervalSinceNow > -20
  }

  private func lastSeen() -> Spot? {
    let parts = (BeaconHelp.store.string(forKey: "beaconPlace") ?? "").split(separator: ",").compactMap { Double($0) }
    guard parts.count == 4 else { return nil }
    return Spot(latitude: parts[0], longitude: parts[1], meters: parts[2] < 0 ? nil : parts[2], at: Date(timeIntervalSince1970: parts[3] / 1000), from: "last seen by Beacon")
  }

  private func keep(_ place: CLLocation) {
    guard place.horizontalAccuracy >= 0 else { return }
    if let now = best, now.timestamp.timeIntervalSinceNow > -20, now.horizontalAccuracy >= 0, now.horizontalAccuracy < place.horizontalAccuracy { return }
    best = place
  }

  nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let newest = locations.last else { return }
    Task { @MainActor in self.keep(newest) }
  }

  nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}
}
