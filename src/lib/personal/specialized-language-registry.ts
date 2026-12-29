export type SpecializedLanguageCategory = "shader" | "schema" | "configuration" | "game" | "hardware-design";

export type SpecializedLanguageSpec = {
  id: string;
  name: string;
  category: SpecializedLanguageCategory;
  extensions: readonly string[];
  projectFiles: readonly string[];
  validationTool: string | null;
  purpose: string;
};

const SPECS: readonly SpecializedLanguageSpec[] = [
  { id: "glsl", name: "GLSL", category: "shader", extensions: [".glsl", ".vert", ".frag", ".geom", ".tesc", ".tese"], projectFiles: [], validationTool: "glslangValidator", purpose: "GPU graphics shaders for OpenGL and Vulkan pipelines" },
  { id: "wgsl", name: "WGSL", category: "shader", extensions: [".wgsl"], projectFiles: [], validationTool: "naga", purpose: "WebGPU shader modules" },
  { id: "metal", name: "Metal Shading Language", category: "shader", extensions: [".metal"], projectFiles: [], validationTool: "xcrun metal", purpose: "Apple GPU shaders and compute kernels" },
  { id: "graphql", name: "GraphQL SDL", category: "schema", extensions: [".graphql", ".gql"], projectFiles: ["schema.graphql"], validationTool: "graphql-inspector", purpose: "Typed API schemas and operations" },
  { id: "protobuf", name: "Protocol Buffers", category: "schema", extensions: [".proto"], projectFiles: [], validationTool: "protoc", purpose: "Language-neutral service and data contracts" },
  { id: "openapi", name: "OpenAPI", category: "schema", extensions: [], projectFiles: ["openapi.yaml", "openapi.yml", "openapi.json"], validationTool: "redocly", purpose: "HTTP API contracts and client generation" },
  { id: "nix", name: "Nix", category: "configuration", extensions: [".nix"], projectFiles: ["flake.nix"], validationTool: "nix flake check", purpose: "Reproducible development environments and package definitions" },
  { id: "hcl", name: "HCL", category: "configuration", extensions: [".hcl", ".tf"], projectFiles: [], validationTool: "terraform fmt -check", purpose: "Declarative infrastructure and configuration" },
  { id: "cue", name: "CUE", category: "configuration", extensions: [".cue"], projectFiles: [], validationTool: "cue vet", purpose: "Constraint-based configuration and data validation" },
  { id: "jsonnet", name: "Jsonnet", category: "configuration", extensions: [".jsonnet", ".libsonnet"], projectFiles: [], validationTool: "jsonnet", purpose: "Programmable JSON configuration generation" },
  { id: "gdscript", name: "GDScript", category: "game", extensions: [".gd"], projectFiles: ["project.godot"], validationTool: "godot --headless --editor --quit", purpose: "Godot game logic and tooling" },
  { id: "glsl-openscad", name: "OpenSCAD", category: "hardware-design", extensions: [".scad"], projectFiles: [], validationTool: "openscad", purpose: "Parametric 3D CAD and printable mechanical parts" },
];

export function listSpecializedLanguages(): readonly SpecializedLanguageSpec[] {
  return SPECS;
}

export function getSpecializedLanguage(id: string): SpecializedLanguageSpec | null {
  return SPECS.find((spec) => spec.id === id.toLowerCase()) ?? null;
}

export function detectSpecializedLanguages(input: string): SpecializedLanguageSpec[] {
  const lower = input.toLowerCase();
  const detected = new Set<string>();
  for (const spec of SPECS) {
    if (spec.extensions.some((extension) => lower.includes(extension)) ||
        spec.projectFiles.some((file) => lower.includes(file.toLowerCase())) ||
        lower.includes(spec.name.toLowerCase()) ||
        (spec.id === "protobuf" && /protocol buffers|protobuf|\\bproto\\b/i.test(input)) ||
        (spec.id === "openapi" && /openapi|swagger schema/i.test(input)) ||
        (spec.id === "glsl-openscad" && /openscad|parametric cad/i.test(input))) {
      detected.add(spec.id);
    }
  }
  return [...detected].map((id) => getSpecializedLanguage(id)).filter((item): item is SpecializedLanguageSpec => item !== null);
}
