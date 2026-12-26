// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "PersonalAI",
    platforms: [.iOS(.v16)],
    products: [
        .executable(name: "PersonalAI", targets: ["PersonalAI"]),
    ],
    targets: [
        .executableTarget(name: "PersonalAI"),
    ]
)
