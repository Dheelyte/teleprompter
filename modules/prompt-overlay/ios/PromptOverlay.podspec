Pod::Spec.new do |s|
  s.name           = 'PromptOverlay'
  s.version        = '1.0.0'
  s.summary        = 'Floating prompter in a Picture-in-Picture window'
  s.description    = 'Renders the scrolling script into a sample-buffer layer shown in Picture in Picture'
  s.author         = ''
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVKit', 'AVFoundation', 'CoreMedia', 'CoreVideo'
  s.source_files = '**/*.{h,m,swift}'
end
