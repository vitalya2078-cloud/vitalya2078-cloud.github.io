# VK Messenger for Android

Native Android client (Kotlin + Jetpack Compose). This project lives in its own directory and is developed on the `feature/vk-messenger-android` branch; existing website files are not part of this change.

## Security
- No access token, client secret, or other credential is stored in source code, Gradle files, resources, or the APK.
- Sign-in will use an explicit VK authorization flow. Tokens will be held in Android Keystore-backed encrypted storage and never written to logs.
- Use only an account you control and conversations you are authorized to access.

## Deleted-message archive
The app will maintain a local cache of messages it has already received. When VK exposes a deletion/update event, the app can mark a cached message as deleted and show the locally preserved copy in the archive. It cannot recover content that was deleted before the app received or cached it, and it cannot bypass VK server-side access controls.

## Planned first test build
1. VK sign-in.
2. Dialog list and chat history.
3. Sending text messages.
4. Message updates through VK Long Poll where supported.
5. Local message cache and deleted-message archive.
6. Basic settings and sign-out.

Attachments, group-chat edge cases, push/notification behavior, and advanced message operations will be added only after verifying current VK API support and required permissions.

## Build
The GitHub Actions workflow builds a debug APK and publishes it as a workflow artifact. The APK is not considered device-tested until installed and checked on a real Android device.
