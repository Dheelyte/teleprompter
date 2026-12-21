import ExpoModulesCore

/// Marks a file or folder so iCloud/iTunes backups skip it (recordings are large
/// and the user saves the ones they want to the photo library).
public class ExcludeFromBackupModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExcludeFromBackup")

    Function("exclude") { (uri: String) -> Bool in
      guard var url = URL(string: uri), url.isFileURL else { return false }
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      do {
        try url.setResourceValues(values)
        return true
      } catch {
        return false
      }
    }
  }
}
