Pod::Spec.new do |s|
  s.name           = 'ExcludeFromBackup'
  s.version        = '1.0.0'
  s.summary        = 'Marks files as excluded from iCloud backup'
  s.description    = 'Sets NSURLIsExcludedFromBackupKey on a file URL'
  s.author         = ''
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,swift}'
end
