# PERSONAL AI CORE

Native iOS client for the self-hosted PERSONAL AI CORE service.

## Project status

This repository contains the initial SwiftUI application scaffold and a macOS GitHub Actions build workflow. It is not yet a signed IPA.

## Build

Open `ios/PersonalAICore.xcodeproj` in Xcode on macOS, or run the included GitHub Actions workflow.

To produce an installable IPA, Apple signing credentials and a valid provisioning profile must be configured securely in the repository's Actions secrets. Never commit certificates, private keys, passwords, or provisioning profiles.

## Configuration

The app's server URL is configured in the app settings. The backend must be reachable over HTTPS from the iPhone.
