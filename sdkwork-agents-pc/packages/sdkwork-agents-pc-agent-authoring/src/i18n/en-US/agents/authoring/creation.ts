/** Shared agent creation flow (en-US). */
export const agentsPcAuthoringCreationEnUs = {
  "agents.authoring.kind.localExecution": "Local execution",
  "agents.authoring.kind.conversation": "Conversation",
  "agents.authoring.flow.saveAgentFailed": "The agent could not be saved",
  "agents.authoring.flow.createAgentFailed": "The agent could not be created",
  "agents.authoring.flow.failureWithDetail": "{{action}}: {{detail}}",
  "agents.authoring.flow.failureRetry": "{{action}}. Try again later.",
  "agents.authoring.flow.saved": "The agent \"{{name}}\" was saved",
  "agents.authoring.flow.avatarSaveFailed":
    "The agent was saved, but its avatar was not. Set it again in the editor.",
  "agents.authoring.flow.packageWriteFailed":
    "The installation package was uploaded, but writing it to the agent failed. Try again.",
  "agents.authoring.flow.defaultPackageLabel": "Catalog installation package",
  "agents.authoring.flow.packageTitle": "{{action}} the \"{{name}}\" package",
  "agents.authoring.flow.packageAction.update": "Update",
  "agents.authoring.flow.packageAction.upload": "Upload",
  "agents.authoring.flow.packageIntro":
    "A local-execution agent is distributed as a zip installation package. After the upload, the platform records the Drive locator and the SHA-256 checksum, and the Harness runtime verifies integrity against them when installing.",
  "agents.authoring.flow.packageIntroCreating":
    "A local-execution agent is distributed as a zip installation package. After the upload, the platform records the Drive locator and the SHA-256 checksum, and the Harness runtime verifies integrity against them when installing. It stays a draft after creation; installation and activation happen in the local Harness client.",
  "agents.authoring.flow.currentPackage": "Current package",
  "agents.authoring.flow.packageUploaded": "Uploaded",
  "agents.authoring.flow.packageCatalogReference": "Catalog reference (not uploaded)",
  "agents.authoring.flow.downloadPackage": "Download the current package",
  "agents.authoring.flow.downloadFailed":
    "The package download URL could not be resolved. Try again later.",
  "agents.authoring.flow.engineChanged":
    "The runtime engine changed. Upload a package that matches the new engine; the current package cannot be reused.",
  "agents.authoring.flow.keepPackage": "Keep the current package and finish",
  "agents.authoring.flow.uploadLater": "Upload later, keep as draft",
  "agents.authoring.flow.nextStep": "Next",
  "agents.authoring.flow.uploadAndUpdate": "Upload and update",
  "agents.authoring.flow.uploadAndFinish": "Upload and finish creating",
  "agents.authoring.flow.updateLocalAgentTitle": "Update local agent",
  "agents.authoring.flow.createAgentTitle": "Create agent",
} as const;
