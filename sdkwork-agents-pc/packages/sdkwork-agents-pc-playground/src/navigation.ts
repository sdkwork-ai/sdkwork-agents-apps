//! Playground navigation re-exports.
//!
//! A host that owns a router binds this port so every Playground sidebar tab
//! (对话 / 生成 / 灵感 / 资产 / 画布 / Agent) maps to its own URL path, and the
//! 生成 sub-surfaces (`/playground/image`, `/playground/video`,
//! `/playground/music`) pin the composer's creation mode. The port itself is
//! owned by the workbench; this module exists so embedding hosts import it from
//! the Playground package they already depend on rather than reaching into the
//! workbench's internal surface.

export {
  configureAgentsWorkbenchNavigation as configureAgentsPlaygroundNavigation,
  getAgentsWorkbenchNavigation as getAgentsPlaygroundNavigation,
  navigateWorkbenchTab as navigatePlaygroundTab,
  resolveWorkbenchLocationFromUrl as resolvePlaygroundLocationFromUrl,
  resolveWorkbenchTabFromLocation as resolvePlaygroundTabFromLocation,
  type AgentsWorkbenchNavigationPort as AgentsPlaygroundNavigationPort,
  type WorkbenchLocation as PlaygroundLocation,
  type WorkbenchLocationResolver as PlaygroundLocationResolver,
} from '@sdkwork/agents-pc/workbench';
