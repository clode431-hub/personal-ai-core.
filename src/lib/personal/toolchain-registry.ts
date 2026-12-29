export type ToolchainLanguage =
  | "python" | "c" | "cpp" | "java" | "kotlin" | "rust" | "go" | "swift"
  | "objective-c" | "javascript" | "typescript" | "html" | "css" | "php"
  | "ruby" | "csharp" | "sql" | "dart" | "lua" | "perl" | "zig" | "scala"
  | "elixir" | "haskell" | "powershell" | "bash" | "systemverilog" | "vhdl"
  | "r" | "matlab" | "solidity" | "assembly" | "fortran" | "julia" | "ocaml"
  | "clojure" | "erlang" | "fsharp" | "groovy" | "nim" | "crystal" | "ada" | "cobol"
  | "prolog" | "racket" | "scheme";

export type ToolchainCommand = {
  executable: string;
  args: readonly string[];
};

export type ToolchainSpec = {
  language: ToolchainLanguage;
  displayName: string;
  runtime: string;
  minimumVersion: string;
  projectTypes: readonly string[];
  platforms: readonly ("linux" | "macos" | "windows" | "web")[];
  versionCommand: ToolchainCommand;
  syntaxCheck: ToolchainCommand | null;
  build: ToolchainCommand | null;
  test: ToolchainCommand | null;
  notes: readonly string[];
};

const LINUX = ["linux"] as const;
const DESKTOP = ["linux", "macos", "windows"] as const;
const WEB = ["web", "linux", "macos", "windows"] as const;

const SPECS: readonly ToolchainSpec[] = [
  { language: "python", displayName: "Python", runtime: "CPython", minimumVersion: "3.11", projectTypes: ["script", "package", "service"], platforms: DESKTOP, versionCommand: { executable: "python3", args: ["--version"] }, syntaxCheck: { executable: "python3", args: ["-m", "py_compile"] }, build: null, test: { executable: "python3", args: ["-m", "pytest"] }, notes: ["Dependencies must be locked in a project manifest."] },
  { language: "c", displayName: "C", runtime: "GCC or Clang", minimumVersion: "C17", projectTypes: ["library", "cli", "native"], platforms: DESKTOP, versionCommand: { executable: "cc", args: ["--version"] }, syntaxCheck: { executable: "cc", args: ["-fsyntax-only"] }, build: { executable: "cc", args: ["-std=c17", "-Wall", "-Wextra"] }, test: null, notes: ["Use sanitizers in a supported isolated environment."] },
  { language: "cpp", displayName: "C++", runtime: "GCC or Clang", minimumVersion: "C++20", projectTypes: ["library", "cli", "native"], platforms: DESKTOP, versionCommand: { executable: "c++", args: ["--version"] }, syntaxCheck: { executable: "c++", args: ["-std=c++20", "-fsyntax-only"] }, build: { executable: "c++", args: ["-std=c++20", "-Wall", "-Wextra"] }, test: null, notes: ["Compiler standard must match the project configuration."] },
  { language: "java", displayName: "Java", runtime: "JDK", minimumVersion: "17", projectTypes: ["gradle", "maven", "cli", "service"], platforms: DESKTOP, versionCommand: { executable: "java", args: ["-version"] }, syntaxCheck: { executable: "javac", args: ["-version"] }, build: { executable: "gradle", args: ["build"] }, test: { executable: "gradle", args: ["test"] }, notes: ["Maven projects should use their checked-in Maven wrapper."] },
  { language: "kotlin", displayName: "Kotlin", runtime: "Kotlin/JVM", minimumVersion: "2.0", projectTypes: ["gradle", "android", "multiplatform"], platforms: DESKTOP, versionCommand: { executable: "kotlinc", args: ["-version"] }, syntaxCheck: null, build: { executable: "gradle", args: ["build"] }, test: { executable: "gradle", args: ["test"] }, notes: ["Android builds require the Android SDK and Gradle plugin."] },
  { language: "rust", displayName: "Rust", runtime: "rustc and Cargo", minimumVersion: "stable", projectTypes: ["binary", "library", "wasm"], platforms: DESKTOP, versionCommand: { executable: "rustc", args: ["--version"] }, syntaxCheck: { executable: "cargo", args: ["check"] }, build: { executable: "cargo", args: ["build", "--locked"] }, test: { executable: "cargo", args: ["test", "--locked"] }, notes: ["Use Cargo.lock for reproducible application builds."] },
  { language: "go", displayName: "Go", runtime: "Go toolchain", minimumVersion: "1.22", projectTypes: ["module", "cli", "service"], platforms: DESKTOP, versionCommand: { executable: "go", args: ["version"] }, syntaxCheck: { executable: "go", args: ["vet", "./..."] }, build: { executable: "go", args: ["build", "./..."] }, test: { executable: "go", args: ["test", "./..."] }, notes: ["Go modules should pin dependency versions."] },
  { language: "swift", displayName: "Swift", runtime: "Swift toolchain", minimumVersion: "5.9", projectTypes: ["package", "ios", "macos"], platforms: ["linux", "macos"], versionCommand: { executable: "swift", args: ["--version"] }, syntaxCheck: { executable: "swift", args: ["build"] }, build: { executable: "swift", args: ["build", "-c", "release"] }, test: { executable: "swift", args: ["test"] }, notes: ["iOS app packaging requires macOS and Xcode."] },
  { language: "objective-c", displayName: "Objective-C", runtime: "Clang and Apple SDK", minimumVersion: "Clang 15", projectTypes: ["ios", "macos", "native"], platforms: ["macos"], versionCommand: { executable: "clang", args: ["--version"] }, syntaxCheck: { executable: "clang", args: ["-fsyntax-only"] }, build: { executable: "xcodebuild", args: ["-list"] }, test: { executable: "xcodebuild", args: ["test"] }, notes: ["Apple SDK and signing requirements depend on target."] },
  { language: "javascript", displayName: "JavaScript", runtime: "Node.js", minimumVersion: "20", projectTypes: ["node", "web", "cli", "service"], platforms: DESKTOP, versionCommand: { executable: "node", args: ["--version"] }, syntaxCheck: { executable: "node", args: ["--check"] }, build: null, test: { executable: "node", args: ["--test"] }, notes: ["Use package-lock.json or another committed lockfile."] },
  { language: "typescript", displayName: "TypeScript", runtime: "Node.js and TypeScript", minimumVersion: "5.7", projectTypes: ["node", "web", "cli", "service"], platforms: DESKTOP, versionCommand: { executable: "tsc", args: ["--version"] }, syntaxCheck: { executable: "tsc", args: ["--noEmit"] }, build: { executable: "tsc", args: ["--build"] }, test: null, notes: ["A test runner is project-specific and must be declared."] },
  { language: "html", displayName: "HTML", runtime: "Browser", minimumVersion: "HTML Living Standard", projectTypes: ["static-web"], platforms: WEB, versionCommand: { executable: "node", args: ["--version"] }, syntaxCheck: null, build: null, test: null, notes: ["Use an HTML validator and browser tests when configured."] },
  { language: "css", displayName: "CSS", runtime: "Browser", minimumVersion: "CSS Snapshot", projectTypes: ["static-web"], platforms: WEB, versionCommand: { executable: "node", args: ["--version"] }, syntaxCheck: null, build: null, test: null, notes: ["Use stylelint and browser visual tests when configured."] },
  { language: "php", displayName: "PHP", runtime: "PHP CLI", minimumVersion: "8.2", projectTypes: ["composer", "web", "cli"], platforms: DESKTOP, versionCommand: { executable: "php", args: ["--version"] }, syntaxCheck: { executable: "php", args: ["-l"] }, build: null, test: { executable: "vendor/bin/phpunit", args: [] }, notes: ["Install dependencies from composer.lock."] },
  { language: "ruby", displayName: "Ruby", runtime: "Ruby", minimumVersion: "3.2", projectTypes: ["gem", "rails", "cli"], platforms: DESKTOP, versionCommand: { executable: "ruby", args: ["--version"] }, syntaxCheck: { executable: "ruby", args: ["-c"] }, build: null, test: { executable: "bundle", args: ["exec", "rspec"] }, notes: ["Use Gemfile.lock for reproducible dependencies."] },
  { language: "csharp", displayName: "C#", runtime: ".NET SDK", minimumVersion: "8.0", projectTypes: ["console", "web", "library"], platforms: DESKTOP, versionCommand: { executable: "dotnet", args: ["--version"] }, syntaxCheck: { executable: "dotnet", args: ["build", "--no-restore"] }, build: { executable: "dotnet", args: ["build", "--configuration", "Release"] }, test: { executable: "dotnet", args: ["test"] }, notes: ["Pin SDK requirements with global.json."] },
  { language: "sql", displayName: "SQL", runtime: "Database-specific engine", minimumVersion: "Dialect-specific", projectTypes: ["migration", "query", "schema"], platforms: DESKTOP, versionCommand: { executable: "sqlite3", args: ["--version"] }, syntaxCheck: null, build: null, test: null, notes: ["SQL dialect and database engine must be selected explicitly."] },
  { language: "dart", displayName: "Dart", runtime: "Dart SDK", minimumVersion: "3.3", projectTypes: ["cli", "flutter", "web"], platforms: DESKTOP, versionCommand: { executable: "dart", args: ["--version"] }, syntaxCheck: { executable: "dart", args: ["analyze"] }, build: { executable: "dart", args: ["compile", "exe"] }, test: { executable: "dart", args: ["test"] }, notes: ["Flutter projects require a compatible Flutter SDK."] },
  { language: "lua", displayName: "Lua", runtime: "Lua interpreter", minimumVersion: "5.4", projectTypes: ["script", "game"], platforms: DESKTOP, versionCommand: { executable: "lua", args: ["-v"] }, syntaxCheck: { executable: "luac", args: ["-p"] }, build: null, test: { executable: "busted", args: [] }, notes: ["Test framework is optional and project-specific."] },
  { language: "perl", displayName: "Perl", runtime: "Perl interpreter", minimumVersion: "5.36", projectTypes: ["script", "module"], platforms: DESKTOP, versionCommand: { executable: "perl", args: ["-v"] }, syntaxCheck: { executable: "perl", args: ["-c"] }, build: null, test: { executable: "prove", args: [] }, notes: ["Declare CPAN dependencies in a lockable project manifest."] },
  { language: "zig", displayName: "Zig", runtime: "Zig compiler", minimumVersion: "0.13", projectTypes: ["binary", "library"], platforms: DESKTOP, versionCommand: { executable: "zig", args: ["version"] }, syntaxCheck: { executable: "zig", args: ["build"] }, build: { executable: "zig", args: ["build", "-Doptimize=ReleaseFast"] }, test: { executable: "zig", args: ["build", "test"] }, notes: ["Zig command syntax can change between compiler releases."] },
  { language: "scala", displayName: "Scala", runtime: "Scala 3 and JVM", minimumVersion: "3.3", projectTypes: ["sbt", "cli", "service"], platforms: DESKTOP, versionCommand: { executable: "scala", args: ["version"] }, syntaxCheck: { executable: "sbt", args: ["compile"] }, build: { executable: "sbt", args: ["assembly"] }, test: { executable: "sbt", args: ["test"] }, notes: ["Pin Scala, sbt and JDK versions together."] },
  { language: "elixir", displayName: "Elixir", runtime: "BEAM and Mix", minimumVersion: "1.16", projectTypes: ["mix", "phoenix"], platforms: DESKTOP, versionCommand: { executable: "elixir", args: ["--version"] }, syntaxCheck: { executable: "mix", args: ["compile", "--warnings-as-errors"] }, build: { executable: "mix", args: ["release"] }, test: { executable: "mix", args: ["test"] }, notes: ["Erlang/OTP compatibility must be checked."] },
  { language: "haskell", displayName: "Haskell", runtime: "GHC and Cabal", minimumVersion: "9.6", projectTypes: ["cabal", "stack"], platforms: DESKTOP, versionCommand: { executable: "ghc", args: ["--version"] }, syntaxCheck: { executable: "cabal", args: ["check"] }, build: { executable: "cabal", args: ["build", "all"] }, test: { executable: "cabal", args: ["test", "all"] }, notes: ["Use a pinned compiler via the project toolchain file."] },
  { language: "powershell", displayName: "PowerShell", runtime: "PowerShell", minimumVersion: "7.4", projectTypes: ["script", "module", "automation"], platforms: DESKTOP, versionCommand: { executable: "pwsh", args: ["--version"] }, syntaxCheck: { executable: "pwsh", args: ["-NoProfile", "-Command", "Parser"] }, build: null, test: { executable: "Invoke-Pester", args: [] }, notes: ["PowerShell commands must run with a restricted policy and no implicit elevation."] },
  { language: "bash", displayName: "Bash", runtime: "GNU Bash", minimumVersion: "5.1", projectTypes: ["script", "automation"], platforms: LINUX, versionCommand: { executable: "bash", args: ["--version"] }, syntaxCheck: { executable: "bash", args: ["-n"] }, build: null, test: { executable: "bats", args: [] }, notes: ["Never evaluate generated shell text or run destructive commands without approval."] },
  { language: "systemverilog", displayName: "SystemVerilog", runtime: "HDL simulator and synthesis tools", minimumVersion: "IEEE 1800-2017", projectTypes: ["rtl", "testbench", "fpga"], platforms: DESKTOP, versionCommand: { executable: "iverilog", args: ["-V"] }, syntaxCheck: { executable: "iverilog", args: ["-g2012", "-tnull"] }, build: null, test: { executable: "vvp", args: [] }, notes: ["Simulation is not synthesis; synthesis requires a separate supported tool."] },
  { language: "vhdl", displayName: "VHDL", runtime: "GHDL", minimumVersion: "VHDL-2008", projectTypes: ["rtl", "testbench", "fpga"], platforms: DESKTOP, versionCommand: { executable: "ghdl", args: ["--version"] }, syntaxCheck: { executable: "ghdl", args: ["-s", "--std=08"] }, build: { executable: "ghdl", args: ["-a", "--std=08"] }, test: { executable: "ghdl", args: ["-r", "--std=08"] }, notes: ["Elaboration and simulation require explicit top-level selection."] },
  { language: "r", displayName: "R", runtime: "R interpreter", minimumVersion: "4.3", projectTypes: ["analysis", "package"], platforms: DESKTOP, versionCommand: { executable: "Rscript", args: ["--version"] }, syntaxCheck: null, build: { executable: "R", args: ["CMD", "build"] }, test: { executable: "R", args: ["-e", "testthat::test_dir('tests')"] }, notes: ["Record package versions and random seeds for reproducibility."] },
  { language: "matlab", displayName: "MATLAB", runtime: "MATLAB or GNU Octave", minimumVersion: "R2023b", projectTypes: ["analysis", "simulation"], platforms: DESKTOP, versionCommand: { executable: "octave", args: ["--version"] }, syntaxCheck: null, build: null, test: null, notes: ["MATLAB and Octave compatibility is not guaranteed."] },
  { language: "solidity", displayName: "Solidity", runtime: "Solidity compiler", minimumVersion: "0.8.24", projectTypes: ["smart-contract", "foundry", "hardhat"], platforms: DESKTOP, versionCommand: { executable: "solc", args: ["--version"] }, syntaxCheck: { executable: "solc", args: ["--stop-after", "parsing"] }, build: { executable: "forge", args: ["build"] }, test: { executable: "forge", args: ["test"] }, notes: ["Compiler success is not a security audit."] },
  { language: "assembly", displayName: "Assembly", runtime: "Target-specific assembler", minimumVersion: "Target-specific", projectTypes: ["bare-metal", "native"], platforms: DESKTOP, versionCommand: { executable: "as", args: ["--version"] }, syntaxCheck: { executable: "as", args: ["--version"] }, build: null, test: null, notes: ["ISA, ABI, assembler syntax and target OS must be specified."] },
  { language: "fortran", displayName: "Fortran", runtime: "GNU Fortran or Intel Fortran", minimumVersion: "Fortran 2018", projectTypes: ["scientific", "numerical", "library"], platforms: DESKTOP, versionCommand: { executable: "gfortran", args: ["--version"] }, syntaxCheck: { executable: "gfortran", args: ["-fsyntax-only"] }, build: { executable: "gfortran", args: ["-O2", "-Wall"] }, test: null, notes: ["Compiler flags and module paths depend on the target environment."] },
  { language: "julia", displayName: "Julia", runtime: "Julia", minimumVersion: "1.10", projectTypes: ["scientific", "data", "package"], platforms: DESKTOP, versionCommand: { executable: "julia", args: ["--version"] }, syntaxCheck: null, build: null, test: { executable: "julia", args: ["--project", "-e", "using Pkg; Pkg.test()"] }, notes: ["Pin dependencies in Project.toml and Manifest.toml."] },
  { language: "ocaml", displayName: "OCaml", runtime: "OCaml and Dune", minimumVersion: "5.1", projectTypes: ["dune", "library", "cli"], platforms: DESKTOP, versionCommand: { executable: "ocamlc", args: ["-version"] }, syntaxCheck: { executable: "dune", args: ["build", "@check"] }, build: { executable: "dune", args: ["build"] }, test: { executable: "dune", args: ["runtest"] }, notes: ["Use opam switch files to pin compiler and package versions."] },
  { language: "clojure", displayName: "Clojure", runtime: "JVM and Clojure CLI", minimumVersion: "1.11", projectTypes: ["cli", "service", "library"], platforms: DESKTOP, versionCommand: { executable: "clojure", args: ["--version"] }, syntaxCheck: null, build: null, test: { executable: "clojure", args: ["-T:build", "test"] }, notes: ["A deps.edn alias or build tool configuration is required."] },
  { language: "erlang", displayName: "Erlang", runtime: "Erlang/OTP and rebar3", minimumVersion: "26", projectTypes: ["otp-app", "service", "distributed"], platforms: DESKTOP, versionCommand: { executable: "erl", args: ["-noshell", "-eval", "erlang:display(erlang:system_info(otp_release)), halt()."] }, syntaxCheck: { executable: "rebar3", args: ["compile"] }, build: { executable: "rebar3", args: ["release"] }, test: { executable: "rebar3", args: ["eunit"] }, notes: ["OTP release compatibility must be declared for deployable applications."] },
  { language: "fsharp", displayName: "F#", runtime: ".NET SDK", minimumVersion: "8.0", projectTypes: ["console", "web", "library"], platforms: DESKTOP, versionCommand: { executable: "dotnet", args: ["--version"] }, syntaxCheck: { executable: "dotnet", args: ["build", "--no-restore"] }, build: { executable: "dotnet", args: ["build", "--configuration", "Release"] }, test: { executable: "dotnet", args: ["test"] }, notes: ["Pin the SDK with global.json and target framework in the project file."] },
  { language: "groovy", displayName: "Groovy", runtime: "JVM and Groovy", minimumVersion: "4.0", projectTypes: ["gradle", "script", "service"], platforms: DESKTOP, versionCommand: { executable: "groovy", args: ["--version"] }, syntaxCheck: { executable: "groovyc", args: ["-d", "build/classes"] }, build: { executable: "gradle", args: ["build"] }, test: { executable: "gradle", args: ["test"] }, notes: ["JDK compatibility and Gradle wrapper version must be pinned."] },
  { language: "nim", displayName: "Nim", runtime: "Nim compiler", minimumVersion: "2.0", projectTypes: ["binary", "library", "native"], platforms: DESKTOP, versionCommand: { executable: "nim", args: ["--version"] }, syntaxCheck: { executable: "nim", args: ["check"] }, build: { executable: "nim", args: ["c", "-d:release"] }, test: null, notes: ["Target C compiler and linker availability affect native builds."] },
  { language: "crystal", displayName: "Crystal", runtime: "Crystal compiler", minimumVersion: "1.12", projectTypes: ["binary", "library", "web"], platforms: ["linux", "macos"], versionCommand: { executable: "crystal", args: ["--version"] }, syntaxCheck: { executable: "crystal", args: ["build", "--no-codegen"] }, build: { executable: "crystal", args: ["build", "--release"] }, test: { executable: "crystal", args: ["spec"] }, notes: ["Native dependencies and target platform affect deployment."] },
  { language: "ada", displayName: "Ada", runtime: "GNAT toolchain", minimumVersion: "Ada 2012", projectTypes: ["gnat", "cli", "library"], platforms: DESKTOP, versionCommand: { executable: "gnatmake", args: ["--version"] }, syntaxCheck: { executable: "gcc", args: ["-c", "-gnatc"] }, build: { executable: "gprbuild", args: ["-p"] }, test: null, notes: ["Project files and target runtime should be declared for reproducible builds."] },
  { language: "cobol", displayName: "COBOL", runtime: "GnuCOBOL", minimumVersion: "3.2", projectTypes: ["cli", "batch", "legacy"], platforms: DESKTOP, versionCommand: { executable: "cobc", args: ["--version"] }, syntaxCheck: { executable: "cobc", args: ["-fsyntax-only"] }, build: { executable: "cobc", args: ["-x"] }, test: null, notes: ["Compiler dialect and copybook search paths must be configured."] },
  { language: "prolog", displayName: "Prolog", runtime: "SWI-Prolog", minimumVersion: "9.2", projectTypes: ["logic", "cli", "knowledge-base"], platforms: DESKTOP, versionCommand: { executable: "swipl", args: ["--version"] }, syntaxCheck: null, build: null, test: { executable: "swipl", args: ["-q", "-g", "run_tests", "-t", "halt"] }, notes: ["Test execution requires project-defined PlUnit tests and explicit file loading."] },
  { language: "racket", displayName: "Racket", runtime: "Racket", minimumVersion: "8.12", projectTypes: ["script", "package", "web"], platforms: DESKTOP, versionCommand: { executable: "racket", args: ["--version"] }, syntaxCheck: { executable: "raco", args: ["make"] }, build: null, test: { executable: "raco", args: ["test", "."] }, notes: ["Declare package dependencies with the Racket package manager."] },
  { language: "scheme", displayName: "Scheme", runtime: "GNU Guile", minimumVersion: "3.0", projectTypes: ["script", "library", "lisp"], platforms: DESKTOP, versionCommand: { executable: "guile", args: ["--version"] }, syntaxCheck: null, build: null, test: null, notes: ["Scheme dialect and implementation must be selected explicitly."] },
];

const BY_LANGUAGE = new Map<ToolchainLanguage, ToolchainSpec>(SPECS.map((spec) => [spec.language, spec]));

const ALIASES: Readonly<Record<string, ToolchainLanguage>> = {
  "c++": "cpp", cpp: "cpp", "c plus plus": "cpp", "c#": "csharp", csharp: "csharp",
  "objective c": "objective-c", objc: "objective-c", js: "javascript", node: "javascript",
  ts: "typescript", py: "python", golang: "go", ps: "powershell", pwsh: "powershell",
  "system verilog": "systemverilog", verilog: "systemverilog", vhdl: "vhdl",
  "html5": "html", "css3": "css", "solidity": "solidity", asm: "assembly", "f#": "fsharp",
};

export function normalizeToolchainLanguage(value: string): ToolchainLanguage | null {
  const key = value.trim().toLowerCase().replace(/\s+/g, " ");
  const resolved = ALIASES[key] ?? key;
  return BY_LANGUAGE.has(resolved as ToolchainLanguage) ? resolved as ToolchainLanguage : null;
}

export function detectToolchainLanguage(text: string): ToolchainLanguage | null {
  const q = text.toLowerCase();
  const patterns: Array<[RegExp, ToolchainLanguage]> = [
    [/\bobjective[- ]?c\b|objective-c/, "objective-c"],
    [/systemverilog|system verilog|\bverilog\b/, "systemverilog"],
    [/\bvhdl\b/, "vhdl"],
    [/c\+\+|\bcpp\b|си\+\+/, "cpp"],
    [/c#|\bcsharp\b|\.net/, "csharp"],
    [/\btypescript\b|\bts\b|тайпскрипт/, "typescript"],
    [/\bjavascript\b|\bjs\b|node\.js/, "javascript"],
    [/\bpython\b|питон|пайтон/, "python"],
    [/\brust\b|раст/, "rust"],
    [/\bgolang\b|\bgo\b/, "go"],
    [/\bjava\b|джава/, "java"],
    [/\bkotlin\b/, "kotlin"],
    [/\bswift\b/, "swift"],
    [/\bhtml5?\b|\bhtml\b/, "html"],
    [/\bcss3?\b|\bcss\b/, "css"],
    [/\bphp\b/, "php"],
    [/\bruby\b|\brails\b/, "ruby"],
    [/\bdart\b|\bflutter\b/, "dart"],
    [/\bscala\b/, "scala"],
    [/\belixir\b|\bphoenix\b/, "elixir"],
    [/\bhaskell\b/, "haskell"],
    [/\bmatlab\b|\boctave\b/, "matlab"],
    [/\bsolidity\b/, "solidity"],
    [/\bpowershell\b|\bpwsh\b/, "powershell"],
    [/\bbash\b|shell script/, "bash"],
    [/\bsql\b|postgres|sqlite/, "sql"],
    [/\blua\b/, "lua"],
    [/\bperl\b/, "perl"],
    [/\bzig\b/, "zig"],
    [/\bassembly\b|\basm\b|ассемблер/, "assembly"],
    [/\bfortran\b|\bf90\b|\bf95\b/, "fortran"],
    [/\bjulia\b/, "julia"],
    [/\bocaml\b|\bocamlopt\b/, "ocaml"],
    [/\bclojure\b|\bclj\b/, "clojure"],
    [/\berlang\b|\berl\b/, "erlang"],
    [/(?:f#(?![a-z])|\bfsharp\b|\bf sharp\b)/, "fsharp"],
    [/\bgroovy\b/, "groovy"],
    [/\bnim\b/, "nim"],
    [/\bcrystal\b/, "crystal"],
    [/\\bada\\b/, "ada"],
    [/\\bcobol\\b/, "cobol"],
    [/\\bprolog\\b/, "prolog"],
    [/\\bracket\\b|\\bracket-lang\\b/, "racket"],
    [/\\bscheme\\b/, "scheme"],
    [/(^|[^a-z])r([^a-z]|$)|rstudio/, "r"],
  ];
  return patterns.find(([pattern]) => pattern.test(q))?.[1] ?? null;
}

export function getToolchainSpec(language: string): ToolchainSpec | null {
  const normalized = normalizeToolchainLanguage(language);
  const spec = normalized ? BY_LANGUAGE.get(normalized) : undefined;
  return spec ? {
    ...spec,
    projectTypes: [...spec.projectTypes],
    platforms: [...spec.platforms],
    versionCommand: { ...spec.versionCommand, args: [...spec.versionCommand.args] },
    syntaxCheck: spec.syntaxCheck ? { ...spec.syntaxCheck, args: [...spec.syntaxCheck.args] } : null,
    build: spec.build ? { ...spec.build, args: [...spec.build.args] } : null,
    test: spec.test ? { ...spec.test, args: [...spec.test.args] } : null,
    notes: [...spec.notes],
  } : null;
}

export function listToolchainSpecs(): ToolchainSpec[] {
  return SPECS.map((spec) => getToolchainSpec(spec.language)!);
}

export function toolchainCapabilities(language: string) {
  const spec = getToolchainSpec(language);
  if (!spec) return null;
  return {
    language: spec.language,
    canCheckSyntax: spec.syntaxCheck !== null,
    canBuild: spec.build !== null,
    canTest: spec.test !== null,
    requiresProjectConfiguration: ["sql", "assembly", "html", "css", "matlab"].includes(spec.language),
  };
}
