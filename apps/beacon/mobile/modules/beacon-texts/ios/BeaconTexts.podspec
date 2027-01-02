Pod::Spec.new do |s|
  s.name           = 'BeaconTexts'
  s.version        = '1.0.0'
  s.summary        = 'Texts the people in Beacon with no Send button'
  s.description    = 'Uses the Critical Messaging feature in Apple Messages.'
  s.license        = 'UNLICENSED'
  s.author         = 'Beechwood'
  s.homepage       = 'https://beechwood.ai'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'Messages', 'CoreLocation'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
